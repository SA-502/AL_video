// Lightweight, artifact-free post pipeline adapted from Lemo-Opuscar map-explainer/post.js
// Scene -> (MSAA + depth) -> selective bloom (glowing ribbons/torches/banners) -> warm grade/vignette -> ACES output
// Optimized for crisp quality AND fast parallel rendering on GitHub CPU/SwiftShader runners (and GPU locally).
import * as THREE from 'three';
import { EffectComposer } from 'three/addons/postprocessing/EffectComposer.js';
import { Pass, FullScreenQuad } from 'three/addons/postprocessing/Pass.js';
import { UnrealBloomPass } from 'three/addons/postprocessing/UnrealBloomPass.js';
import { OutputPass } from 'three/addons/postprocessing/OutputPass.js';
import { ShaderPass } from 'three/addons/postprocessing/ShaderPass.js';

const cocShader = {
  uniforms: {
    tColor: { value: null },
    tDepth: { value: null },
    focus: { value: 40 },
    aper: { value: 0 },
    maxCoc: { value: 0 },
    near: { value: 0.2 },
    far: { value: 1800 }
  },
  vertexShader: `varying vec2 vUv; void main(){ vUv = uv; gl_Position = vec4(position.xy, 0., 1.); }`,
  fragmentShader: `
    #include <packing>
    varying vec2 vUv; uniform sampler2D tColor, tDepth; uniform float focus, aper, maxCoc, near, far;
    void main(){
      float d = texture2D(tDepth, vUv).x;
      float z = -perspectiveDepthToViewZ(d, near, far);
      float c = maxCoc > 0.5 ? clamp(aper * (1.0 / max(focus, 0.5) - 1.0 / max(z, 0.5)), -maxCoc, maxCoc) : 0.0;
      gl_FragColor = vec4(texture2D(tColor, vUv).rgb, c);
    }`
};

const gatherShader = {
  uniforms: { tIn: { value: null }, res: { value: new THREE.Vector2(1920, 1080) }, maxCoc: { value: 0 } },
  vertexShader: cocShader.vertexShader,
  fragmentShader: `
    varying vec2 vUv; uniform sampler2D tIn; uniform vec2 res; uniform float maxCoc;
    void main(){
      vec4 c0 = texture2D(tIn, vUv);
      if (maxCoc < 0.5 || abs(c0.a) < 0.35) { gl_FragColor = vec4(c0.rgb, 1.); return; }
      float a0 = abs(c0.a);
      vec3 acc = c0.rgb / (a0 * a0 + 1.);
      float wsum = 1. / (a0 * a0 + 1.);
      const int N = 24;
      for (int i = 0; i < N; i++) {
        float r = maxCoc * sqrt((float(i) + 0.5) / float(N));
        float th = float(i) * 2.39996;
        vec2 off = vec2(cos(th), sin(th)) * r / res;
        vec4 s = texture2D(tIn, vUv + off);
        float sa = abs(s.a);
        if (s.a > c0.a) sa = min(sa, max(a0, 0.));
        float w = smoothstep(r - 1.5, r + 0.5, sa) / (sa * sa + 1.);
        acc += s.rgb * w;
        wsum += w;
      }
      gl_FragColor = vec4(acc / wsum, 1.);
    }`
};

class DofScenePass extends Pass {
  constructor(scene, camera, w, h, s = 1) {
    super();
    this.scene = scene;
    this.camera = camera;
    this.needsSwap = true;
    this.s = s;
    this.rt = new THREE.WebGLRenderTarget(w, h, {
      samples: 2,
      type: THREE.HalfFloatType,
      depthTexture: new THREE.DepthTexture(w, h, THREE.FloatType)
    });
    this.rtC = new THREE.WebGLRenderTarget(w, h, { type: THREE.HalfFloatType });
    this.coc = new FullScreenQuad(new THREE.ShaderMaterial(cocShader));
    this.gat = new FullScreenQuad(new THREE.ShaderMaterial(gatherShader));
    this.gat.material.uniforms.res.value.set(w, h);
    this.focus = 40;
    this.aper = 0;
    this.maxCoc = 0;
  }
  render(renderer, writeBuffer) {
    renderer.setRenderTarget(this.rt);
    renderer.clear();
    renderer.render(this.scene, this.camera);
    const u = this.coc.material.uniforms;
    u.tColor.value = this.rt.texture;
    u.tDepth.value = this.rt.depthTexture;
    u.focus.value = this.focus;
    u.aper.value = this.aper * this.s;
    u.maxCoc.value = this.maxCoc * this.s;
    u.near.value = this.camera.near;
    u.far.value = this.camera.far;
    renderer.setRenderTarget(this.rtC);
    this.coc.render(renderer);
    const g = this.gat.material.uniforms;
    g.tIn.value = this.rtC.texture;
    g.maxCoc.value = this.maxCoc * this.s;
    renderer.setRenderTarget(this.renderToScreen ? null : writeBuffer);
    this.gat.render(renderer);
  }
}

const gradeShader = {
  uniforms: {
    tDiffuse: { value: null },
    amt: { value: 0.36 },
    fade: { value: 1.0 },
    warm: { value: 0.25 },
    night: { value: 0.0 },
    storm: { value: 0.0 },
    contrast: { value: 0.14 },
    sat: { value: 1.06 }
  },
  vertexShader: `varying vec2 vUv; void main(){ vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.); }`,
  fragmentShader: `
    varying vec2 vUv; uniform sampler2D tDiffuse;
    uniform float amt, fade, warm, night, storm, contrast, sat;
    void main(){
      vec4 c = texture2D(tDiffuse, vUv);
      vec2 d = vUv - 0.5;
      d.x *= 1.25;
      float v = 1.0 - amt * smoothstep(0.28, 0.90, length(d));
      c.rgb *= v * fade;
      // Dynamic time-of-day cinematic tint
      vec3 warmTint = mix(vec3(1.0), vec3(1.08, 0.99, 0.86), warm);
      vec3 nightTint = mix(vec3(1.0), vec3(0.68, 0.78, 1.18), night);
      vec3 stormTint = mix(vec3(1.0), vec3(1.16, 0.94, 0.68), storm);
      c.rgb *= warmTint * nightTint * stormTint;
      float l = dot(c.rgb, vec3(0.2126, 0.7152, 0.0722));
      c.rgb = mix(vec3(l), c.rgb, sat * (1.0 - storm * 0.22));
      c.rgb = c.rgb * (1.0 + contrast) / (1.0 + contrast * c.rgb / (c.rgb + 0.6));
      gl_FragColor = c;
    }`
};

export function makePost(renderer, scene, camera, w, h, o = {}) {
  const s = o.ssaa || 1;
  const W = Math.round(w * s), H = Math.round(h * s);
  const composer = new EffectComposer(renderer, new THREE.WebGLRenderTarget(W, H, { type: THREE.HalfFloatType }));
  const dof = new DofScenePass(scene, camera, W, H, s);
  const bloom = new UnrealBloomPass(new THREE.Vector2(W, H), o.bloomStrength ?? 0.28, 0.45, 1.25);
  const grade = new ShaderPass(gradeShader);
  const out = new OutputPass();
  composer.addPass(dof);
  composer.addPass(bloom);
  composer.addPass(grade);
  composer.addPass(out);
  return { composer, dof, bloom, grade };
}
