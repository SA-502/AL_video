// 3D Tactical Military & Environmental Assets for Battle of Yarmouk
// Deterministic, high-contrast, crisp beveled formations (no flat circles or stick blobs!)
import * as THREE from 'three';

export const COL = {
  muslim: 0x10b981,
  muslimDark: 0x065f46,
  muslimGold: 0xf5c542,
  byz: 0xdc2626,
  byzDark: 0x7f1d1d,
  byzSilver: 0xe2e8f0,
  amber: 0xffa63d,
  amberCore: 0xffd27a,
  torch: 0xff9b38,
  dust: 0xc99a63
};

// Shared beveled geometries for crisp specular rim lighting
const baseGeo = new THREE.BoxGeometry(1, 0.24, 0.56);
const shieldGeo = new THREE.BoxGeometry(0.92, 0.06, 0.48);
const stripeGeo = new THREE.BoxGeometry(0.98, 0.09, 0.09);
const poleGeo = new THREE.CylinderGeometry(0.022, 0.028, 0.95, 6);
const flagGeo = new THREE.PlaneGeometry(0.46, 0.24, 5, 1);
flagGeo.translate(0.23, 0, 0);
const shadowGeo = new THREE.PlaneGeometry(1.38, 0.92);
shadowGeo.rotateX(-Math.PI / 2);

const shadowMat = new THREE.MeshBasicMaterial({
  color: 0x000000,
  transparent: true,
  opacity: 0.42,
  depthWrite: false
});

// Create a crisp, high-visibility 3D tactical army block with banner & shield emblem
export function makeRegiment(faction, scaleX = 1.0, scaleZ = 1.0, role = 'inf', label = '') {
  const isM = faction === 'M';
  const mainCol = isM ? COL.muslim : COL.byz;
  const darkCol = isM ? COL.muslimDark : COL.byzDark;
  const trimCol = isM ? COL.muslimGold : COL.byzSilver;

  const g = new THREE.Group();
  const bodyMat = new THREE.MeshStandardMaterial({
    color: mainCol,
    emissive: darkCol,
    emissiveIntensity: 0.55,
    roughness: 0.36,
    metalness: 0.25,
    transparent: true,
    opacity: 1
  });
  const topMat = new THREE.MeshStandardMaterial({
    color: trimCol,
    emissive: isM ? 0x996d10 : 0x475569,
    emissiveIntensity: 0.45,
    roughness: 0.25,
    metalness: 0.65,
    transparent: true,
    opacity: 1
  });
  const flagMat = new THREE.MeshBasicMaterial({
    color: isM ? 0x22e39a : 0xff5a5a,
    side: THREE.DoubleSide,
    transparent: true,
    opacity: 0.95,
    toneMapped: false
  });
  const poleMat = new THREE.MeshBasicMaterial({
    color: trimCol,
    transparent: true,
    opacity: 0.95
  });

  // Grounded shadow pad
  const sh = new THREE.Mesh(shadowGeo, shadowMat.clone());
  sh.position.y = 0.015;
  sh.scale.set(scaleX, 1, scaleZ);
  g.add(sh);

  // Lower beveled troop block
  const body = new THREE.Mesh(baseGeo, bodyMat);
  body.position.y = 0.14;
  body.scale.set(scaleX, role === 'cav' ? 0.92 : 1.05, scaleZ);
  g.add(body);

  // Top metallic tactical plate
  const top = new THREE.Mesh(shieldGeo, topMat);
  top.position.y = role === 'cav' ? 0.27 : 0.295;
  top.scale.set(scaleX, 1, scaleZ);
  g.add(top);

  // Cavalry chevron stripe / elite glow bar on front edge
  const bar = new THREE.Mesh(stripeGeo, new THREE.MeshBasicMaterial({
    color: trimCol,
    transparent: true,
    opacity: 1,
    toneMapped: false
  }));
  bar.position.set(0, role === 'cav' ? 0.29 : 0.31, 0.24 * scaleZ);
  bar.scale.set(scaleX, 1, 1);
  g.add(bar);

  // Tall fluttering banner for cavalry/elite leaders (makes Khalid & Dirar unmistakable!)
  let flag = null;
  let pole = null;
  if (role === 'cav' || role === 'hero') {
    const fg = role === 'hero' ? 1.38 : 1.05;
    pole = new THREE.Mesh(poleGeo, poleMat);
    pole.position.set(-0.28 * scaleX, 0.48 * fg, 0);
    pole.scale.set(1, fg, 1);
    g.add(pole);

    flag = new THREE.Mesh(flagGeo.clone(), flagMat);
    flag.position.set(-0.28 * scaleX, 0.86 * fg, 0);
    flag.scale.set(fg, fg, 1);
    g.add(flag);
  }

  g.userData = {
    faction, role, label,
    mats: [bodyMat, topMat, flagMat, poleMat, bar.material, sh.material],
    baseFlagPos: flag ? flag.geometry.attributes.position.array.slice() : null,
    flag
  };
  return g;
}

export function setRegimentOpacity(reg, op) {
  op = Math.max(0, Math.min(1, op));
  reg.visible = op > 0.01;
  if (!reg.visible) return;
  for (let i = 0; i < reg.userData.mats.length; i++) {
    const m = reg.userData.mats[i];
    m.opacity = i === 5 ? op * 0.42 : op;
  }
}

export function animateFlag(reg, t, speed = 7.0) {
  const f = reg.userData.flag;
  const base = reg.userData.baseFlagPos;
  if (!f || !base) return;
  const pos = f.geometry.attributes.position;
  for (let i = 0; i < pos.count; i++) {
    const bx = base[i * 3];
    const amp = Math.max(0, bx / 0.46);
    pos.setZ(i, Math.sin(bx * 12.0 - t * speed + reg.id * 0.7) * 0.08 * amp);
    pos.setY(i, base[i * 3 + 1] + Math.sin(bx * 8.0 - t * speed * 0.6) * 0.015 * amp);
  }
  pos.needsUpdate = true;
}

// 3D Stone Arch Bridge across Wadi al-Ruqqad (the choke point of the entire battle!)
export function makeBridge() {
  const g = new THREE.Group();
  const stoneMat = new THREE.MeshStandardMaterial({
    color: 0xd6c3a3,
    roughness: 0.72,
    metalness: 0.08
  });
  const glowMat = new THREE.MeshBasicMaterial({
    color: COL.amberCore,
    transparent: true,
    opacity: 0.85,
    toneMapped: false
  });
  const deck = new THREE.Mesh(new THREE.BoxGeometry(1.75, 0.12, 0.46), stoneMat);
  deck.position.y = 0.06;
  g.add(deck);
  for (const sz of [-0.22, 0.22]) {
    const wall = new THREE.Mesh(new THREE.BoxGeometry(1.75, 0.18, 0.05), stoneMat);
    wall.position.set(0, 0.14, sz);
    g.add(wall);
  }
  for (const sx of [-0.62, 0, 0.62]) {
    const pier = new THREE.Mesh(new THREE.BoxGeometry(0.22, 1.3, 0.42), stoneMat);
    pier.position.set(sx, -0.58, 0);
    g.add(pier);
  }
  // Glowing tactical strip along bridge deck so viewers spot the choke point immediately
  const strip = new THREE.Mesh(new THREE.BoxGeometry(1.88, 0.03, 0.14), glowMat);
  strip.position.y = 0.135;
  g.add(strip);
  g.userData = { glowMat };
  return g;
}

// 3D Stacked Data Comparison Pillar (emerald Muslims vs crimson Byzantines)
export function makePillar(colorHex, edgeHex, slabs = 10, width = 1.6) {
  const g = new THREE.Group();
  const slabH = 0.21;
  const gap = 0.05;
  const meshes = [];
  for (let i = 0; i < slabs; i++) {
    const sg = new THREE.BoxGeometry(width, slabH, width);
    const sm = new THREE.MeshStandardMaterial({
      color: colorHex,
      emissive: colorHex,
      emissiveIntensity: 0.42,
      roughness: 0.28,
      metalness: 0.35,
      transparent: true,
      opacity: 0.94,
      toneMapped: false
    });
    const m = new THREE.Mesh(sg, sm);
    m.position.y = i * (slabH + gap) + slabH / 2;
    const rim = new THREE.LineSegments(
      new THREE.EdgesGeometry(sg),
      new THREE.LineBasicMaterial({ color: edgeHex, transparent: true, opacity: 0.85, toneMapped: false })
    );
    m.add(rim);
    g.add(m);
    meshes.push(m);
  }
  g.userData = { meshes, slabH, gap, totalH: slabs * (slabH + gap) };
  return g;
}

export function setPillarProgress(pillar, p) {
  const { meshes } = pillar.userData;
  const n = meshes.length;
  for (let i = 0; i < n; i++) {
    const v = Math.max(0, Math.min(1, p * n - i));
    meshes[i].visible = v > 0.02;
    if (meshes[i].visible) {
      const e = 1 - (1 - v) * (1 - v);
      meshes[i].scale.set(1, e, 1);
      meshes[i].material.opacity = 0.94 * e;
      meshes[i].children[0].material.opacity = 0.85 * e;
    }
  }
}

// Soft radial glow sprite texture (deterministic canvas, used for torches, city beacons, clash bursts!)
export function makeGlowTex(inner = 'rgba(255,220,140,1)', mid = 'rgba(255,140,40,0.45)', outer = 'rgba(255,100,20,0)') {
  const c = document.createElement('canvas');
  c.width = c.height = 128;
  const ctx = c.getContext('2d');
  const gr = ctx.createRadialGradient(64, 64, 2, 64, 64, 62);
  gr.addColorStop(0, inner);
  gr.addColorStop(0.32, mid);
  gr.addColorStop(1, outer);
  ctx.fillStyle = gr;
  ctx.fillRect(0, 0, 128, 128);
  return new THREE.CanvasTexture(c);
}

// Deterministic dust cloud billboard texture for Day 6 sandstorm
export function makeDustTex() {
  const c = document.createElement('canvas');
  c.width = c.height = 256;
  const ctx = c.getContext('2d');
  ctx.clearRect(0, 0, 256, 256);
  // Layered soft lobes (pure deterministic math)
  for (let i = 0; i < 18; i++) {
    const a = i * 2.39996;
    const rad = 28 + (i % 5) * 14;
    const x = 128 + Math.cos(a) * (12 + (i % 4) * 16);
    const y = 128 + Math.sin(a) * (8 + (i % 3) * 14);
    const gr = ctx.createRadialGradient(x, y, 4, x, y, rad * 1.65);
    gr.addColorStop(0, 'rgba(214, 162, 98, 0.24)');
    gr.addColorStop(0.55, 'rgba(182, 128, 72, 0.11)');
    gr.addColorStop(1, 'rgba(155, 102, 52, 0)');
    ctx.fillStyle = gr;
    ctx.beginPath();
    ctx.arc(x, y, rad * 1.65, 0, Math.PI * 2);
    ctx.fill();
  }
  return new THREE.CanvasTexture(c);
}

// 3D Arrow Volley arcs (Day 4 "يوم العَوَر")
export function makeArrowVolley(fromPts, toPts, count = 48) {
  const mat = new THREE.LineBasicMaterial({
    color: 0xffd7a0,
    transparent: true,
    opacity: 0.8,
    blending: THREE.AdditiveBlending,
    toneMapped: false
  });
  const arrows = [];
  for (let i = 0; i < count; i++) {
    const s = (i * 0.6180339887) % 1;
    const s2 = ((i * 0.381966) + 0.17) % 1;
    const a = fromPts[0].clone().lerp(fromPts[1], s);
    const b = toPts[0].clone().lerp(toPts[1], s2);
    const apex = a.clone().lerp(b, 0.5);
    apex.y += 2.8 + (i % 5) * 0.55;
    const curve = new THREE.QuadraticBezierCurve3(a, apex, b);
    const pts = curve.getPoints(20);
    const g = new THREE.BufferGeometry().setFromPoints(pts);
    const line = new THREE.Line(g, mat.clone());
    line.visible = false;
    arrows.push({ line, phase: (i * 0.17) % 1.0, total: pts.length });
  }
  return arrows;
}

export function updateArrows(arrows, t, activeAmt) {
  for (const ar of arrows) {
    if (activeAmt <= 0.01) { ar.line.visible = false; continue; }
    const u = (t * 0.72 + ar.phase) % 1.0;
    const head = Math.floor(u * ar.total);
    const start = Math.max(0, head - 5);
    const cnt = Math.max(0, head - start);
    if (cnt < 2) { ar.line.visible = false; continue; }
    ar.line.visible = true;
    ar.line.geometry.setDrawRange(start, cnt);
    ar.line.material.opacity = activeAmt * Math.sin(u * Math.PI) * 0.92;
  }
}
