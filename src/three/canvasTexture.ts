import { useEffect, useMemo } from "react";
import * as THREE from "three";

/**
 * A texture drawn with the 2D canvas API (screens, meter digits, panel cells).
 * `key` must change whenever the drawing changes, so the texture is redrawn only then.
 */
export const useCanvasTexture = (
  w: number,
  h: number,
  key: string,
  draw: (ctx: CanvasRenderingContext2D, w: number, h: number) => void,
) => {
  const canvas = useMemo(() => {
    const c = document.createElement("canvas");
    c.width = w;
    c.height = h;
    return c;
  }, [w, h]);
  const texture = useMemo(() => {
    const t = new THREE.CanvasTexture(canvas);
    t.colorSpace = THREE.SRGBColorSpace;
    t.anisotropy = 4;
    return t;
  }, [canvas]);
  useMemo(() => {
    const ctx = canvas.getContext("2d");
    if (!ctx) return;
    ctx.clearRect(0, 0, w, h);
    draw(ctx, w, h);
    texture.needsUpdate = true;
  }, [key]); // eslint-disable-line react-hooks/exhaustive-deps
  useEffect(() => () => texture.dispose(), [texture]);
  return texture;
};

let panelFace: THREE.CanvasTexture | null = null;
/** Shared solar-panel face: 6 × 10 blue cells with silver gaps and a soft glare. */
export const getPanelFaceTexture = () => {
  if (panelFace) return panelFace;
  const W = 300;
  const H = 500;
  const c = document.createElement("canvas");
  c.width = W;
  c.height = H;
  const ctx = c.getContext("2d")!;
  ctx.fillStyle = "#E3E8F0";
  ctx.fillRect(0, 0, W, H);
  const cols = 6;
  const rows = 10;
  const pad = 10;
  const gap = 4;
  const cw = (W - pad * 2 - gap * (cols - 1)) / cols;
  const ch = (H - pad * 2 - gap * (rows - 1)) / rows;
  for (let i = 0; i < cols; i++) {
    for (let j = 0; j < rows; j++) {
      const x = pad + i * (cw + gap);
      const y = pad + j * (ch + gap);
      ctx.fillStyle = (i + j) % 2 ? "#1D5FC4" : "#1B58B8";
      ctx.fillRect(x, y, cw, ch);
      ctx.fillStyle = "rgba(160,205,255,0.55)";
      ctx.fillRect(x + cw / 2 - 1, y + 3, 2, ch - 6);
    }
  }
  const g = ctx.createLinearGradient(0, 0, W, H);
  g.addColorStop(0, "rgba(255,255,255,0)");
  g.addColorStop(0.42, "rgba(255,255,255,0)");
  g.addColorStop(0.5, "rgba(210,235,255,0.35)");
  g.addColorStop(0.58, "rgba(255,255,255,0)");
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, W, H);
  panelFace = new THREE.CanvasTexture(c);
  panelFace.colorSpace = THREE.SRGBColorSpace;
  panelFace.anisotropy = 8;
  return panelFace;
};
