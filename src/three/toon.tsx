import React, { useEffect, useMemo } from "react";
import * as THREE from "three";
import { mergeVertices } from "three/examples/jsm/utils/BufferGeometryUtils.js";
import { useCurrentFrame, useVideoConfig } from "remotion";

/**
 * Cartoon ("toon") look used by every 3D object in the series:
 * flat colour bands from a 3-step gradient + a dark ink outline (inverted hull).
 */

export type V3 = [number, number, number];

let gradientMap: THREE.DataTexture | null = null;
const getGradient = () => {
  if (!gradientMap) {
    const data = new Uint8Array([105, 180, 255]);
    gradientMap = new THREE.DataTexture(data, data.length, 1, THREE.RedFormat);
    gradientMap.minFilter = THREE.NearestFilter;
    gradientMap.magFilter = THREE.NearestFilter;
    gradientMap.generateMipmaps = false;
    gradientMap.needsUpdate = true;
  }
  return gradientMap;
};

const INK = new THREE.Color("#1c2230");
const outlineMaterials = new Map<number, THREE.ShaderMaterial>();
const getOutline = (thickness: number) => {
  let m = outlineMaterials.get(thickness);
  if (!m) {
    m = new THREE.ShaderMaterial({
      uniforms: THREE.UniformsUtils.merge([
        THREE.UniformsLib.fog,
        { thickness: { value: thickness }, ink: { value: INK } },
      ]),
      vertexShader: /* glsl */ `
        uniform float thickness;
        #include <fog_pars_vertex>
        void main() {
          vec3 transformed = position + normal * thickness;
          vec4 mvPosition = modelViewMatrix * vec4(transformed, 1.0);
          gl_Position = projectionMatrix * mvPosition;
          #include <fog_vertex>
        }`,
      fragmentShader: /* glsl */ `
        uniform vec3 ink;
        #include <fog_pars_fragment>
        void main() {
          gl_FragColor = vec4(ink, 1.0);
          #include <fog_fragment>
        }`,
      side: THREE.BackSide,
      fog: true,
    });
    outlineMaterials.set(thickness, m);
  }
  return m;
};

export type Shape = "box" | "cylinder" | "sphere" | "cone";

const makeGeometry = (shape: Shape, a: number[]): THREE.BufferGeometry => {
  switch (shape) {
    case "box":
      return new THREE.BoxGeometry(a[0], a[1], a[2]);
    case "cylinder":
      return new THREE.CylinderGeometry(a[0], a[1], a[2], a[3] ?? 20);
    case "sphere":
      return new THREE.SphereGeometry(a[0], a[1] ?? 20, a[2] ?? 14);
    case "cone":
      return new THREE.ConeGeometry(a[0], a[1], a[2] ?? 20);
  }
};

const geometryCache = new Map<string, { geo: THREE.BufferGeometry; hull: THREE.BufferGeometry }>();
const getGeometry = (shape: Shape, args: number[]) => {
  const key = `${shape}:${args.join(",")}`;
  let entry = geometryCache.get(key);
  if (!entry) {
    const geo = makeGeometry(shape, args);
    // Welded copy with averaged normals, so the outline wraps corners without gaps.
    const welded = geo.clone();
    welded.deleteAttribute("uv");
    welded.deleteAttribute("normal");
    const hull = mergeVertices(welded);
    hull.computeVertexNormals();
    entry = { geo, hull };
    geometryCache.set(key, entry);
  }
  return entry;
};

export type PartProps = {
  shape: Shape;
  args: number[];
  color: string;
  position?: V3;
  rotation?: V3;
  scale?: number | V3;
  outline?: number;
  emissive?: string;
  emissiveIntensity?: number;
  opacity?: number;
  shadow?: boolean;
  /** Unlit flat colour (lamps, screens, sparks). */
  basic?: boolean;
  fog?: boolean;
  /** Optional texture (screens, panel cells). */
  map?: THREE.Texture;
};

/** One toon-shaded primitive with an ink outline. */
export const Part: React.FC<PartProps> = ({
  shape,
  args,
  color,
  position,
  rotation,
  scale,
  outline = 0.03,
  emissive,
  emissiveIntensity = 1,
  opacity = 1,
  shadow = true,
  basic = false,
  fog = true,
  map,
}) => {
  const { geo, hull } = getGeometry(shape, args);
  const transparent = opacity < 1;
  return (
    <group position={position} rotation={rotation} scale={scale}>
      <mesh geometry={geo} castShadow={shadow && !transparent} receiveShadow={shadow}>
        {basic ? (
          <meshBasicMaterial color={color} map={map ?? null} transparent={transparent} opacity={opacity} toneMapped={false} fog={fog} />
        ) : (
          <meshToonMaterial
            color={color}
            map={map ?? null}
            gradientMap={getGradient()}
            emissive={emissive ?? "#000000"}
            emissiveIntensity={emissiveIntensity}
            transparent={transparent}
            opacity={opacity}
            fog={fog}
          />
        )}
      </mesh>
      {outline > 0 && !transparent ? <mesh geometry={hull} material={getOutline(outline)} /> : null}
    </group>
  );
};

const toCurve = (points: V3[]) =>
  new THREE.CatmullRomCurve3(points.map((p) => new THREE.Vector3(p[0], p[1], p[2])));

/** A cable that can "grow" along its path (draw 0 → 1). */
export const Cable: React.FC<{ points: V3[]; draw?: number; radius?: number; color?: string }> = ({
  points,
  draw = 1,
  radius = 0.045,
  color = "#1f2633",
}) => {
  const key = JSON.stringify(points);
  const curve = useMemo(() => toCurve(points), [key]); // eslint-disable-line react-hooks/exhaustive-deps
  const steps = Math.round(Math.max(0, Math.min(1, draw)) * 64);
  const geo = useMemo(() => {
    if (steps < 2) return null;
    const pts = curve.getSpacedPoints(64).slice(0, steps + 1);
    return new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts), Math.max(steps, 4), radius, 8, false);
  }, [curve, steps, radius]);
  useEffect(() => () => geo?.dispose(), [geo]);
  if (!geo) return null;
  return (
    <mesh geometry={geo} castShadow>
      <meshToonMaterial color={color} gradientMap={getGradient()} />
    </mesh>
  );
};

/** Glowing dots travelling along a cable to show current. */
export const Flow: React.FC<{
  points: V3[];
  amount: number;
  color: string;
  count?: number;
  speed?: number;
  reverse?: boolean;
  size?: number;
  /** "ac": dots rock back and forth instead of travelling one way. */
  mode?: "dc" | "ac";
}> = ({ points, amount, color, count = 7, speed = 0.45, reverse = false, size = 0.075, mode = "dc" }) => {
  const frame = useCurrentFrame();
  const { fps } = useVideoConfig();
  const key = JSON.stringify(points);
  const curve = useMemo(() => toCurve(points), [key]); // eslint-disable-line react-hooks/exhaustive-deps
  if (amount <= 0.01) return null;
  return (
    <group>
      {new Array(count).fill(0).map((_, i) => {
        const t =
          mode === "ac"
            ? Math.min(0.999, Math.max(0.001, (i + 0.5) / count + Math.sin((frame / fps) * Math.PI * 2 * 1.5) * (0.45 / count)))
            : (i / count + (frame / fps) * speed) % 1;
        const p = curve.getPointAt(reverse ? 1 - t : t);
        return (
          <Part
            key={i}
            shape="sphere"
            args={[1, 12, 10]}
            basic
            color={color}
            outline={0}
            shadow={false}
            position={[p.x, p.y, p.z]}
            scale={size * Math.min(1, amount)}
          />
        );
      })}
    </group>
  );
};
