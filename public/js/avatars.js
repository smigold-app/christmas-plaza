/* Low-poly cute avatars: 눈사람 / 산타 / 루돌프 / 엘프 / 진저브레드 */

import * as THREE from '../vendor/three.module.js';
import { makeTextSprite, disposeSprite, makeDotTexture } from './utils.js';

function mat(color, opts = {}) {
  return new THREE.MeshStandardMaterial({
    color,
    roughness: 0.85,
    metalness: 0.04,
    flatShading: true,
    ...opts,
  });
}

function mesh(geo, material, x = 0, y = 0, z = 0) {
  const m = new THREE.Mesh(geo, material);
  m.position.set(x, y, z);
  m.castShadow = true;
  m.receiveShadow = false;
  return m;
}

function pivot(parent, x = 0, y = 0, z = 0) {
  const g = new THREE.Group();
  g.position.set(x, y, z);
  parent.add(g);
  return g;
}

function limb(parent, side, y, length, radius, material, opts = {}) {
  const group = new THREE.Group();
  group.position.set(side * (opts.x || 0.32), y, 0);
  const part = mesh(
    new THREE.CylinderGeometry(radius, radius * 0.92, length, 7),
    material,
    0,
    -length / 2,
    0
  );
  group.add(part);
  parent.add(group);
  return group;
}

function finalize(group, parts, height, extra = {}) {
  group.traverse((o) => {
    if (o.isMesh) {
      o.castShadow = true;
      o.frustumCulled = true;
    }
  });
  return {
    group,
    parts,
    height,
    rest: {
      armLZ: extra.armLZ != null ? extra.armLZ : 0.1,
      armRZ: extra.armRZ != null ? extra.armRZ : -0.1,
    },
    time: 0,
  };
}

/* ------------------------------------------------------------------ */
/* ⛄ 눈사람                                                           */
/* ------------------------------------------------------------------ */
function buildSnowman() {
  const root = new THREE.Group();
  const body = new THREE.Group();
  root.add(body);

  const snow = mat('#f4f9ff', { roughness: 0.95 });
  const shade = mat('#dfeeff', { roughness: 0.95 });
  const coal = mat('#22262f');
  const scarfColor = mat('#d92b3a');

  const base = mesh(new THREE.SphereGeometry(0.44, 12, 10), shade, 0, 0.42, 0);
  base.scale.set(1, 0.9, 1);
  body.add(base);

  const mid = mesh(new THREE.SphereGeometry(0.33, 12, 10), snow, 0, 1.0, 0);
  body.add(mid);

  const head = pivot(body, 0, 1.47, 0);
  head.add(mesh(new THREE.SphereGeometry(0.27, 12, 10), snow));
  for (const sx of [-0.1, 0.1]) {
    head.add(mesh(new THREE.SphereGeometry(0.036, 6, 5), coal, sx, 0.07, 0.235));
  }
  const carrot = mesh(new THREE.ConeGeometry(0.05, 0.28, 7), mat('#f08a24'), 0, -0.02, 0.37);
  carrot.rotation.x = Math.PI / 2;
  head.add(carrot);
  for (const sx of [-0.1, -0.035, 0.035, 0.1]) {
    head.add(mesh(new THREE.SphereGeometry(0.018, 5, 4), coal, sx, -0.12 - Math.abs(sx) * 0.25, 0.235));
  }

  for (let i = 0; i < 3; i++) {
    body.add(mesh(new THREE.SphereGeometry(0.032, 6, 5), coal, 0, 1.02 - i * 0.14, 0.3 - i * 0.012));
  }

  // scarf
  const scarf = mesh(new THREE.CylinderGeometry(0.285, 0.31, 0.14, 12), scarfColor, 0, 1.24, 0);
  body.add(scarf);
  const tail = mesh(new THREE.BoxGeometry(0.13, 0.36, 0.06), mat('#c41f2e'), 0.18, 1.06, 0.2);
  tail.rotation.z = 0.2;
  body.add(tail);

  // top hat
  const hatBrim = mesh(new THREE.CylinderGeometry(0.31, 0.31, 0.05, 14), coal, 0, 0.23, 0);
  head.add(hatBrim);
  const hatTop = mesh(new THREE.CylinderGeometry(0.19, 0.2, 0.28, 12), coal, 0, 0.39, 0);
  head.add(hatTop);
  const hatBand = mesh(new THREE.CylinderGeometry(0.205, 0.205, 0.06, 12), mat('#c41f2e'), 0, 0.29, 0);
  head.add(hatBand);

  // twig arms
  const stickMat = mat('#6b4a2f');
  const armL = pivot(body, -0.28, 1.06, 0);
  const stickL = mesh(new THREE.CylinderGeometry(0.022, 0.028, 0.62, 5), stickMat, -0.18, -0.2, 0);
  stickL.rotation.z = 1.0;
  armL.add(stickL);
  const twigL = mesh(new THREE.CylinderGeometry(0.014, 0.02, 0.22, 4), stickMat, -0.36, -0.06, 0);
  twigL.rotation.z = 0.5;
  armL.add(twigL);

  const armR = pivot(body, 0.28, 1.06, 0);
  const stickR = mesh(new THREE.CylinderGeometry(0.022, 0.028, 0.62, 5), stickMat, 0.18, -0.2, 0);
  stickR.rotation.z = -1.0;
  armR.add(stickR);
  const twigR = mesh(new THREE.CylinderGeometry(0.014, 0.02, 0.22, 4), stickMat, 0.36, -0.06, 0);
  twigR.rotation.z = -0.5;
  armR.add(twigR);

  return finalize(root, { body, head, armL, armR, legL: null, legR: null }, 2.0, {
    armLZ: 0,
    armRZ: 0,
  });
}

/* ------------------------------------------------------------------ */
/* 🎅 산타                                                            */
/* ------------------------------------------------------------------ */
function buildSanta() {
  const root = new THREE.Group();
  const body = new THREE.Group();
  root.add(body);

  const red = mat('#d8333d');
  const redDark = mat('#b0212c');
  const white = mat('#f7f7fb', { roughness: 0.95 });
  const black = mat('#24262c');
  const skin = mat('#f6c9a4');
  const gold = mat('#f2c14e', { metalness: 0.5, roughness: 0.4 });

  const legL = pivot(root, -0.15, 0.6, 0);
  const legR = pivot(root, 0.15, 0.6, 0);
  for (const leg of [legL, legR]) {
    leg.add(mesh(new THREE.CylinderGeometry(0.1, 0.095, 0.46, 7), black, 0, -0.24, 0));
    leg.add(mesh(new THREE.BoxGeometry(0.19, 0.15, 0.3), black, 0, -0.5, 0.05));
  }

  body.add(mesh(new THREE.CylinderGeometry(0.34, 0.44, 0.86, 10), red, 0, 1.03, 0));
  body.add(mesh(new THREE.CylinderGeometry(0.45, 0.45, 0.09, 12), white, 0, 0.62, 0));
  const belt = mesh(new THREE.CylinderGeometry(0.405, 0.42, 0.11, 12), black, 0, 0.93, 0);
  body.add(belt);
  body.add(mesh(new THREE.BoxGeometry(0.16, 0.13, 0.04), gold, 0, 0.93, 0.4));
  body.add(mesh(new THREE.CylinderGeometry(0.12, 0.12, 0.05, 8), white, 0, 1.28, 0.32));

  const armL = pivot(body, -0.37, 1.29, 0);
  const armR = pivot(body, 0.37, 1.29, 0);
  for (const [arm, side] of [
    [armL, -1],
    [armR, 1],
  ]) {
    arm.add(mesh(new THREE.CylinderGeometry(0.095, 0.09, 0.44, 7), red, 0, -0.22, 0));
    arm.add(mesh(new THREE.CylinderGeometry(0.105, 0.105, 0.1, 8), white, 0, -0.44, 0));
    arm.add(mesh(new THREE.SphereGeometry(0.1, 8, 6), redDark, 0, -0.52, 0.02));
    arm.rotation.z = side * -0.12;
  }

  const head = pivot(body, 0, 1.62, 0);
  head.add(mesh(new THREE.SphereGeometry(0.25, 12, 10), skin));
  const beard = mesh(new THREE.SphereGeometry(0.24, 10, 8), white, 0, -0.12, 0.09);
  beard.scale.set(1.05, 1.15, 0.8);
  head.add(beard);
  for (const sx of [-0.09, 0.09]) {
    head.add(mesh(new THREE.SphereGeometry(0.035, 6, 5), black, sx, 0.06, 0.22));
    head.add(mesh(new THREE.SphereGeometry(0.05, 6, 5), mat('#ff9a9a'), sx * 1.7, -0.05, 0.19));
  }
  const nose = mesh(new THREE.SphereGeometry(0.05, 7, 6), mat('#f0a07a'), 0, -0.02, 0.25);
  head.add(nose);
  for (const sx of [-0.07, 0.07]) {
    const m = mesh(new THREE.SphereGeometry(0.055, 6, 5), white, sx, -0.09, 0.21);
    m.scale.set(1.2, 0.7, 0.7);
    head.add(m);
  }

  const hatBrim = mesh(new THREE.CylinderGeometry(0.27, 0.28, 0.1, 12), white, 0, 0.22, 0);
  head.add(hatBrim);
  const hat = mesh(new THREE.ConeGeometry(0.25, 0.46, 10), red, 0.05, 0.42, -0.02);
  hat.rotation.z = -0.18;
  head.add(hat);
  const pom = mesh(new THREE.SphereGeometry(0.095, 8, 6), white, 0.17, 0.66, -0.02);
  head.add(pom);

  return finalize(root, { body, head, armL, armR, legL, legR }, 2.15);
}

/* ------------------------------------------------------------------ */
/* 🦌 루돌프                                                          */
/* ------------------------------------------------------------------ */
function buildRudolph() {
  const root = new THREE.Group();
  const body = new THREE.Group();
  root.add(body);

  const fur = mat('#93603a');
  const furLight = mat('#c99b6c');
  const dark = mat('#4a3222');
  const cream = mat('#f3e3cf');
  const redNose = mat('#ff2d2d', { emissive: '#ff1a1a', emissiveIntensity: 1.4 });

  const legL = pivot(root, -0.16, 0.56, 0);
  const legR = pivot(root, 0.16, 0.56, 0);
  for (const leg of [legL, legR]) {
    leg.add(mesh(new THREE.CylinderGeometry(0.085, 0.075, 0.44, 7), fur, 0, -0.23, 0));
    leg.add(mesh(new THREE.CylinderGeometry(0.09, 0.085, 0.12, 7), dark, 0, -0.47, 0));
  }

  const torso = mesh(new THREE.CylinderGeometry(0.28, 0.34, 0.72, 9), fur, 0, 1.02, 0);
  body.add(torso);
  const belly = mesh(new THREE.SphereGeometry(0.27, 10, 8), cream, 0, 0.99, 0.1);
  belly.scale.set(0.85, 1.05, 0.75);
  body.add(belly);
  // little tail
  body.add(mesh(new THREE.SphereGeometry(0.09, 7, 6), cream, 0, 0.78, -0.32));

  const armL = pivot(body, -0.31, 1.24, 0);
  const armR = pivot(body, 0.31, 1.24, 0);
  for (const arm of [armL, armR]) {
    arm.add(mesh(new THREE.CylinderGeometry(0.07, 0.06, 0.42, 7), fur, 0, -0.21, 0));
    arm.add(mesh(new THREE.SphereGeometry(0.075, 7, 6), dark, 0, -0.42, 0));
    arm.rotation.z = arm === armL ? 0.1 : -0.1;
  }

  const head = pivot(body, 0, 1.56, 0);
  head.add(mesh(new THREE.SphereGeometry(0.25, 11, 9), fur));
  const snout = mesh(new THREE.SphereGeometry(0.15, 9, 7), furLight, 0, -0.09, 0.19);
  snout.scale.set(0.9, 0.8, 1.15);
  head.add(snout);
  head.add(mesh(new THREE.SphereGeometry(0.075, 8, 7), redNose, 0, -0.07, 0.36));
  for (const sx of [-0.11, 0.11]) {
    head.add(mesh(new THREE.SphereGeometry(0.034, 6, 5), dark, sx, 0.08, 0.21));
    const ear = mesh(new THREE.ConeGeometry(0.07, 0.17, 6), fur, sx * 1.55, 0.2, 0.02);
    ear.rotation.z = sx > 0 ? -0.9 : 0.9;
    head.add(ear);
  }

  // antlers
  const antlerMat = mat('#dcc7a4');
  for (const side of [-1, 1]) {
    const antler = pivot(head, side * 0.13, 0.2, -0.02);
    const main = mesh(new THREE.CylinderGeometry(0.022, 0.03, 0.36, 5), antlerMat, side * 0.05, 0.18, 0);
    main.rotation.z = side * -0.35;
    antler.add(main);
    const branch1 = mesh(new THREE.CylinderGeometry(0.016, 0.022, 0.2, 5), antlerMat, side * 0.16, 0.3, 0.02);
    branch1.rotation.z = side * -0.9;
    antler.add(branch1);
    const branch2 = mesh(new THREE.CylinderGeometry(0.014, 0.02, 0.16, 5), antlerMat, side * 0.02, 0.36, -0.08);
    branch2.rotation.x = 0.5;
    branch2.rotation.z = side * 0.2;
    antler.add(branch2);
  }

  // scarf
  body.add(mesh(new THREE.CylinderGeometry(0.24, 0.26, 0.12, 10), mat('#2f9e6b'), 0, 1.38, 0));

  return finalize(root, { body, head, armL, armR, legL, legR }, 2.0);
}

/* ------------------------------------------------------------------ */
/* 🧝 엘프                                                            */
/* ------------------------------------------------------------------ */
function buildElf() {
  const root = new THREE.Group();
  const body = new THREE.Group();
  root.add(body);

  const green = mat('#2f9e63');
  const greenDark = mat('#1f7a4a');
  const red = mat('#d8333d');
  const white = mat('#f6f8fb');
  const skin = mat('#f7cda9');
  const gold = mat('#f2c14e', { metalness: 0.5, roughness: 0.4 });
  const black = mat('#26282f');

  const legL = pivot(root, -0.13, 0.58, 0);
  const legR = pivot(root, 0.13, 0.58, 0);
  for (const leg of [legL, legR]) {
    leg.add(mesh(new THREE.CylinderGeometry(0.075, 0.07, 0.36, 7), red, 0, -0.18, 0));
    leg.add(mesh(new THREE.CylinderGeometry(0.078, 0.072, 0.16, 7), white, 0, -0.36, 0));
    leg.add(mesh(new THREE.BoxGeometry(0.15, 0.1, 0.24), greenDark, 0, -0.47, 0.06));
  }

  const tunic = mesh(new THREE.CylinderGeometry(0.26, 0.36, 0.66, 9), green, 0, 1.0, 0);
  body.add(tunic);
  body.add(mesh(new THREE.CylinderGeometry(0.3, 0.38, 0.06, 10), white, 0, 0.68, 0));
  body.add(mesh(new THREE.CylinderGeometry(0.3, 0.32, 0.09, 10), black, 0, 0.94, 0));
  body.add(mesh(new THREE.BoxGeometry(0.12, 0.1, 0.04), gold, 0, 0.94, 0.31));
  // collar
  const collar = mesh(new THREE.ConeGeometry(0.2, 0.16, 9), white, 0, 1.32, 0);
  collar.rotation.x = Math.PI;
  body.add(collar);

  const armL = pivot(body, -0.3, 1.22, 0);
  const armR = pivot(body, 0.3, 1.22, 0);
  for (const arm of [armL, armR]) {
    arm.add(mesh(new THREE.CylinderGeometry(0.072, 0.066, 0.4, 7), green, 0, -0.2, 0));
    arm.add(mesh(new THREE.CylinderGeometry(0.08, 0.08, 0.08, 8), white, 0, -0.39, 0));
    arm.add(mesh(new THREE.SphereGeometry(0.078, 8, 6), skin, 0, -0.46, 0.01));
    arm.rotation.z = arm === armL ? 0.12 : -0.12;
  }

  const head = pivot(body, 0, 1.55, 0);
  head.add(mesh(new THREE.SphereGeometry(0.24, 12, 10), skin));
  for (const sx of [-0.09, 0.09]) {
    head.add(mesh(new THREE.SphereGeometry(0.033, 6, 5), black, sx, 0.05, 0.215));
    head.add(mesh(new THREE.SphereGeometry(0.045, 6, 5), mat('#ff9a9a'), sx * 1.6, -0.07, 0.19));
    const ear = mesh(new THREE.ConeGeometry(0.055, 0.18, 5), skin, sx * 1.35, 0.03, 0);
    ear.rotation.z = sx > 0 ? -1.5 : 1.5;
    head.add(ear);
  }
  head.add(mesh(new THREE.SphereGeometry(0.035, 6, 5), mat('#e79a86'), 0, -0.01, 0.24));

  const hatBrim = mesh(new THREE.CylinderGeometry(0.25, 0.26, 0.09, 12), greenDark, 0, 0.2, 0);
  head.add(hatBrim);
  const hat = mesh(new THREE.ConeGeometry(0.23, 0.5, 9), green, 0.06, 0.44, 0);
  hat.rotation.z = -0.22;
  head.add(hat);
  head.add(mesh(new THREE.SphereGeometry(0.06, 7, 6), gold, 0.18, 0.68, 0));

  return finalize(root, { body, head, armL, armR, legL, legR }, 2.15);
}

/* ------------------------------------------------------------------ */
/* 🍪 진저브레드                                                       */
/* ------------------------------------------------------------------ */
function buildGinger() {
  const root = new THREE.Group();
  const body = new THREE.Group();
  root.add(body);

  const dough = mat('#b06a35', { roughness: 0.9 });
  const doughDark = mat('#8f5128');
  const icing = mat('#fff6ea', { roughness: 0.7 });
  const red = mat('#e04545');
  const dark = mat('#3b2417');

  const legL = pivot(root, -0.16, 0.52, 0);
  const legR = pivot(root, 0.16, 0.52, 0);
  for (const leg of [legL, legR]) {
    leg.add(mesh(new THREE.BoxGeometry(0.18, 0.34, 0.16), dough, 0, -0.17, 0));
    leg.add(mesh(new THREE.BoxGeometry(0.2, 0.08, 0.19), icing, 0, -0.35, 0));
  }

  const torso = mesh(new THREE.BoxGeometry(0.56, 0.62, 0.3), dough, 0, 0.92, 0);
  body.add(torso);
  // icing trim on torso
  const icingTop = mesh(new THREE.BoxGeometry(0.58, 0.07, 0.32), icing, 0, 1.2, 0);
  body.add(icingTop);
  const icingBottom = mesh(new THREE.BoxGeometry(0.58, 0.06, 0.32), icing, 0, 0.64, 0);
  body.add(icingBottom);
  for (let i = 0; i < 3; i++) {
    body.add(mesh(new THREE.SphereGeometry(0.038, 6, 5), red, 0, 1.05 - i * 0.13, 0.17));
  }
  // bow tie
  const bowL = mesh(new THREE.ConeGeometry(0.07, 0.12, 4), red, -0.07, 1.24, 0.17);
  bowL.rotation.z = Math.PI / 2;
  body.add(bowL);
  const bowR = mesh(new THREE.ConeGeometry(0.07, 0.12, 4), red, 0.07, 1.24, 0.17);
  bowR.rotation.z = -Math.PI / 2;
  body.add(bowR);
  body.add(mesh(new THREE.SphereGeometry(0.04, 6, 5), red, 0, 1.24, 0.18));

  const armL = pivot(body, -0.32, 1.14, 0);
  const armR = pivot(body, 0.32, 1.14, 0);
  for (const arm of [armL, armR]) {
    arm.add(mesh(new THREE.BoxGeometry(0.15, 0.38, 0.15), dough, 0, -0.19, 0));
    arm.add(mesh(new THREE.BoxGeometry(0.17, 0.07, 0.17), icing, 0, -0.37, 0));
    arm.rotation.z = arm === armL ? 0.16 : -0.16;
  }

  const head = pivot(body, 0, 1.52, 0);
  head.add(mesh(new THREE.BoxGeometry(0.46, 0.42, 0.26), dough));
  head.add(mesh(new THREE.BoxGeometry(0.48, 0.06, 0.28), icing, 0, 0.2, 0));
  for (const sx of [-0.1, 0.1]) {
    head.add(mesh(new THREE.SphereGeometry(0.035, 6, 5), dark, sx, 0.05, 0.14));
    head.add(mesh(new THREE.SphereGeometry(0.035, 6, 5), red, sx * 1.7, -0.04, 0.14));
  }
  // smile
  for (const [sx, sy] of [
    [-0.07, -0.09],
    [0, -0.12],
    [0.07, -0.09],
  ]) {
    head.add(mesh(new THREE.SphereGeometry(0.018, 5, 4), dark, sx, sy, 0.14));
  }

  return finalize(root, { body, head, armL, armR, legL, legR }, 1.85);
}

/* ------------------------------------------------------------------ */
/* 🎀 카리나 산타                                                      */
/* ------------------------------------------------------------------ */
function buildKarinaSanta() {
  const root = new THREE.Group();
  const body = new THREE.Group();
  root.add(body);

  const velvet = mat('#b3122b', { roughness: 0.5 });
  const velvetDark = mat('#8b0d20', { roughness: 0.55 });
  const fur = mat('#fbf6ef', { roughness: 0.95 });
  const skin = mat('#f7cba7');
  const hair = mat('#221917', { roughness: 0.55 });
  const black = mat('#191a20', { roughness: 0.45 });
  const gold = mat('#f2c14e', { metalness: 0.65, roughness: 0.3 });

  const legL = pivot(root, -0.13, 0.68, 0);
  const legR = pivot(root, 0.13, 0.68, 0);
  for (const leg of [legL, legR]) {
    leg.add(mesh(new THREE.CylinderGeometry(0.085, 0.075, 0.5, 8), black, 0, -0.27, 0));
    leg.add(mesh(new THREE.CylinderGeometry(0.105, 0.105, 0.11, 10), fur, 0, -0.01, 0));
    leg.add(mesh(new THREE.BoxGeometry(0.16, 0.11, 0.27), black, 0, -0.52, 0.05));
    leg.add(mesh(new THREE.CylinderGeometry(0.095, 0.095, 0.05, 8), fur, 0, -0.5, 0.03));
  }

  // red velvet mini dress
  body.add(mesh(new THREE.CylinderGeometry(0.24, 0.38, 0.62, 14), velvet, 0, 1.04, 0));
  body.add(mesh(new THREE.CylinderGeometry(0.395, 0.4, 0.1, 16), fur, 0, 0.75, 0));
  body.add(mesh(new THREE.CylinderGeometry(0.245, 0.255, 0.26, 12), velvetDark, 0, 1.42, 0));
  body.add(mesh(new THREE.CylinderGeometry(0.27, 0.26, 0.08, 14), fur, 0, 1.55, 0));
  body.add(mesh(new THREE.CylinderGeometry(0.25, 0.255, 0.07, 12), black, 0, 1.17, 0));
  body.add(mesh(new THREE.BoxGeometry(0.11, 0.1, 0.03), gold, 0, 1.17, 0.245));
  for (let i = 0; i < 4; i++) {
    const a = (i / 4) * Math.PI * 2 + 0.5;
    body.add(mesh(new THREE.SphereGeometry(0.038, 6, 5), fur, Math.cos(a) * 0.35, 0.85, Math.sin(a) * 0.35));
  }

  const armL = pivot(body, -0.28, 1.45, 0);
  const armR = pivot(body, 0.28, 1.45, 0);
  for (const arm of [armL, armR]) {
    arm.add(mesh(new THREE.CylinderGeometry(0.07, 0.062, 0.44, 8), velvet, 0, -0.22, 0));
    arm.add(mesh(new THREE.CylinderGeometry(0.078, 0.078, 0.08, 8), fur, 0, -0.45, 0));
    arm.add(mesh(new THREE.SphereGeometry(0.062, 7, 6), skin, 0, -0.51, 0.01));
    arm.rotation.z = arm === armL ? 0.1 : -0.1;
  }

  const head = pivot(body, 0, 1.73, 0);
  head.add(mesh(new THREE.SphereGeometry(0.235, 14, 12), skin));

  // long straight hair: cap, back sheet and face-framing strands
  const cap = mesh(new THREE.SphereGeometry(0.252, 14, 12), hair, 0, 0.035, -0.055);
  cap.scale.set(1.02, 0.98, 0.95);
  head.add(cap);
  const back = mesh(new THREE.BoxGeometry(0.36, 1.0, 0.16), hair, 0, -0.42, -0.16);
  head.add(back);
  const backEnd = mesh(new THREE.BoxGeometry(0.3, 0.16, 0.15), hair, 0, -0.94, -0.16);
  head.add(backEnd);
  for (const sx of [-1, 1]) {
    const strand = mesh(new THREE.BoxGeometry(0.09, 0.62, 0.12), hair, sx * 0.2, -0.22, 0.04);
    head.add(strand);
  }

  for (const sx of [-0.085, 0.085]) {
    head.add(mesh(new THREE.SphereGeometry(0.03, 6, 5), black, sx, 0.045, 0.218));
    head.add(mesh(new THREE.SphereGeometry(0.042, 6, 5), mat('#ff9d9d'), sx * 1.65, -0.06, 0.19));
  }
  head.add(mesh(new THREE.SphereGeometry(0.045, 7, 6), mat('#c8322f'), 0, -0.11, 0.22));

  // santa hat with fur brim, white pom-pom and ribbon
  head.add(mesh(new THREE.CylinderGeometry(0.255, 0.265, 0.1, 14), fur, 0, 0.21, 0));
  const hat = mesh(new THREE.ConeGeometry(0.235, 0.46, 12), velvet, 0.05, 0.43, -0.01);
  hat.rotation.z = -0.16;
  head.add(hat);
  head.add(mesh(new THREE.SphereGeometry(0.085, 8, 6), fur, 0.17, 0.64, -0.01));
  const ribbonL = mesh(new THREE.ConeGeometry(0.055, 0.1, 4), fur, -0.06, 0.19, 0.235);
  ribbonL.rotation.z = 1.55;
  head.add(ribbonL);
  const ribbonR = mesh(new THREE.ConeGeometry(0.055, 0.1, 4), fur, 0.06, 0.19, 0.235);
  ribbonR.rotation.z = -1.55;
  head.add(ribbonR);
  head.add(mesh(new THREE.SphereGeometry(0.035, 6, 5), fur, 0, 0.19, 0.25));

  return finalize(root, { body, head, armL, armR, legL, legR }, 2.05);
}

/* ------------------------------------------------------------------ */

const BUILDERS = {
  snowman: buildSnowman,
  santa: buildSanta,
  rudolph: buildRudolph,
  elf: buildElf,
  ginger: buildGinger,
  'karina-santa': buildKarinaSanta,
};

export function buildAvatar(costumeId) {
  const builder = BUILDERS[costumeId] || BUILDERS.snowman;
  const avatar = builder();
  avatar.costume = costumeId in BUILDERS ? costumeId : 'snowman';
  return avatar;
}

export function disposeAvatar(avatar) {
  if (!avatar || !avatar.group) return;
  avatar.group.traverse((o) => {
    if (o.isMesh) {
      if (o.geometry) o.geometry.dispose();
      if (o.material) {
        if (Array.isArray(o.material)) o.material.forEach((m) => m.dispose());
        else o.material.dispose();
      }
    }
    if (o.isSprite) disposeSprite(o);
  });
}

/** Nickname tag (canvas sprite) that always faces the camera. */
export function makeNameTag(name, { mine = false } = {}) {
  const sprite = makeTextSprite(name, {
    fontSize: 40,
    color: mine ? '#fff5d6' : '#ffffff',
    background: mine ? 'rgba(196, 30, 58, 0.86)' : 'rgba(9, 15, 32, 0.78)',
    border: mine ? 'rgba(255, 212, 121, 0.75)' : 'rgba(255, 255, 255, 0.14)',
    padding: 18,
    radius: 22,
    maxTextWidth: 320,
    worldHeight: 0.24,
  });
  return sprite;
}

/**
 * Redraw an avatar's nickname tag with a new name.
 * The tag sprite lives on the outer player group (so it survives costume
 * swaps); we keep `avatar.nameTag` pointing at it and put the fresh sprite
 * back in the same place, retiring the old one.
 */
export function setAvatarName(avatar, newName, { mine = false } = {}) {
  if (!avatar) return null;
  const label = String(newName || '').trim() || (mine ? '나' : '눈사람');
  const previous = avatar.nameTag || null;
  const tag = makeNameTag(label, { mine });
  if (previous) {
    tag.position.copy(previous.position);
    tag.visible = previous.visible;
    if (previous.parent) {
      previous.parent.add(tag);
      previous.parent.remove(previous);
    }
    disposeSprite(previous);
  }
  avatar.nameTag = tag;
  return tag;
}

/** Speech bubble above the head. */
export function makeBubble(text) {
  const sprite = makeTextSprite(text, {
    fontSize: 38,
    color: '#ffffff',
    background: 'rgba(12, 20, 42, 0.92)',
    border: 'rgba(255, 212, 121, 0.55)',
    padding: 20,
    radius: 24,
    maxTextWidth: 420,
    tail: true,
    worldHeight: 0.5,
  });
  return sprite;
}

const _v = new THREE.Vector3();

/**
 * Pose an avatar. state = { anim, moving, speed, animT }
 * anim: idle | walk | wave | dance | jump | throw
 */
export function animateAvatar(avatar, dt, state = {}) {
  const p = avatar.parts;
  avatar.time += dt;
  const t = avatar.time;
  const anim = state.anim || 'idle';
  const moving = !!state.moving;
  const speed = state.speed || 0;
  const animT = state.animT || 0;

  if (p.armL) p.armL.rotation.set(0, 0, avatar.rest.armLZ);
  if (p.armR) p.armR.rotation.set(0, 0, avatar.rest.armRZ);
  if (p.legL) p.legL.rotation.set(0, 0, 0);
  if (p.legR) p.legR.rotation.set(0, 0, 0);
  if (p.head) p.head.rotation.set(0, 0, 0);
  if (p.body) {
    p.body.position.y = 0;
    p.body.rotation.set(0, 0, 0);
  }

  let bob = Math.sin(t * 2.0) * 0.018;
  let sway = Math.sin(t * 1.1) * 0.02;

  if (anim === 'walk' || (moving && anim !== 'dance' && anim !== 'jump')) {
    const stride = 7.5 + Math.min(speed, 5.5) * 0.9;
    const s = Math.sin(t * stride);
    const amp = Math.min(1, 0.55 + speed * 0.12);
    if (p.legL) p.legL.rotation.x = s * 0.6 * amp;
    if (p.legR) p.legR.rotation.x = -s * 0.6 * amp;
    if (p.armL) p.armL.rotation.x = -s * 0.5 * amp;
    if (p.armR) p.armR.rotation.x = s * 0.5 * amp;
    bob = Math.abs(Math.cos(t * stride)) * 0.055 + 0.01;
    sway = Math.sin(t * stride) * 0.03;
  }

  if (anim === 'wave') {
    if (p.armR) {
      p.armR.rotation.z = -2.25 + Math.sin(t * 9) * 0.28;
      p.armR.rotation.x = -0.15;
    }
    if (p.armL) p.armL.rotation.z = 0.2;
    if (p.head) p.head.rotation.z = Math.sin(t * 5) * 0.05;
    bob = Math.abs(Math.sin(t * 4)) * 0.03;
  }

  if (anim === 'dance') {
    const s = Math.sin(t * 6);
    if (p.armL) {
      p.armL.rotation.z = 2.0 + s * 0.35;
      p.armL.rotation.x = s * 0.2;
    }
    if (p.armR) {
      p.armR.rotation.z = -2.0 - s * 0.35;
      p.armR.rotation.x = -s * 0.2;
    }
    if (p.body) {
      p.body.rotation.y = Math.sin(t * 3) * 0.55;
      p.body.rotation.z = Math.sin(t * 6) * 0.08;
    }
    if (p.head) p.head.rotation.z = -Math.sin(t * 6) * 0.12;
    if (p.legL) p.legL.rotation.x = s * 0.2;
    if (p.legR) p.legR.rotation.x = -s * 0.2;
    bob = Math.abs(Math.sin(t * 6)) * 0.14;
  }

  if (anim === 'jump') {
    if (p.armL) p.armL.rotation.z = 2.3;
    if (p.armR) p.armR.rotation.z = -2.3;
    if (p.legL) p.legL.rotation.x = 0.35;
    if (p.legR) p.legR.rotation.x = -0.2;
    bob = 0.04;
  }

  if (anim === 'throw') {
    // 0 → 0.25 wind up, 0.25 → 0.55 release, then recover
    const k = Math.min(1, animT / 0.55);
    let angle;
    if (k < 0.4) angle = -2.4 * (k / 0.4);
    else if (k < 0.7) angle = -2.4 + 3.4 * ((k - 0.4) / 0.3);
    else angle = 1.0 - 1.0 * ((k - 0.7) / 0.3);
    if (p.armR) {
      p.armR.rotation.x = angle * 0.7;
      p.armR.rotation.z = -0.9;
    }
    if (p.body) p.body.rotation.y = Math.sin(k * Math.PI) * -0.35;
    if (p.head) p.head.rotation.y = Math.sin(k * Math.PI) * -0.15;
  }

  if (p.body) {
    p.body.position.y = bob;
    p.body.position.x = sway * 0.5;
  }
  if (p.head) p.head.rotation.y += Math.sin(t * 0.7) * 0.04;
}

export function faceDirection(group, ry) {
  group.rotation.y = ry;
}

/* ------------------------------------------------------------------ */
/* cosmetics & props                                                   */
/* ------------------------------------------------------------------ */

let _auraTexture = null;

/** Add a cosmetic attachment to an avatar (idempotent). */
export function applyCosmetic(avatar, id) {
  if (!avatar || !avatar.parts || !avatar.parts.head) return;
  avatar.cosmetics = avatar.cosmetics || new Set();
  if (avatar.cosmetics.has(id)) return;
  avatar.cosmetics.add(id);
  const head = avatar.parts.head;
  const lift = avatar.costume === 'snowman' ? 0.5 : 0.24;

  if (id === 'golden-hat') {
    const goldMat = new THREE.MeshStandardMaterial({
      color: '#ffcf5c',
      metalness: 0.85,
      roughness: 0.22,
      emissive: '#a97b12',
      emissiveIntensity: 0.4,
    });
    const furMat = new THREE.MeshStandardMaterial({ color: '#fff8e6', roughness: 0.9 });
    const brim = mesh(new THREE.CylinderGeometry(0.285, 0.295, 0.09, 14), furMat, 0, lift, 0);
    const cone = mesh(new THREE.ConeGeometry(0.255, 0.46, 12), goldMat, 0.04, lift + 0.2, 0);
    cone.rotation.z = -0.14;
    const pom = mesh(new THREE.SphereGeometry(0.09, 8, 6), furMat, 0.16, lift + 0.42, 0);
    const group = new THREE.Group();
    group.add(brim, cone, pom);
    group.userData.cosmetic = id;
    head.add(group);
    avatar.cosmeticGroups = avatar.cosmeticGroups || {};
    avatar.cosmeticGroups[id] = group;
  } else if (id === 'rudolph-nose') {
    const nose = mesh(
      new THREE.SphereGeometry(0.055, 8, 6),
      new THREE.MeshStandardMaterial({
        color: '#ff2d2d',
        emissive: '#ff1a1a',
        emissiveIntensity: 2.4,
        roughness: 0.3,
      }),
      0,
      -0.02,
      0.26
    );
    head.add(nose);
    avatar.cosmeticGroups = avatar.cosmeticGroups || {};
    avatar.cosmeticGroups[id] = nose;
  } else if (id === 'sparkle-aura') {
    if (!_auraTexture) _auraTexture = makeDotTexture(64);
    const count = 54;
    const positions = new Float32Array(count * 3);
    for (let i = 0; i < count; i++) {
      const angle = (i / count) * Math.PI * 2 + Math.random() * 0.4;
      const radius = 0.55 + Math.random() * 0.42;
      positions[i * 3] = Math.cos(angle) * radius;
      positions[i * 3 + 1] = 0.15 + Math.random() * 1.9;
      positions[i * 3 + 2] = Math.sin(angle) * radius;
    }
    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.BufferAttribute(positions, 3));
    const material = new THREE.PointsMaterial({
      size: 0.11,
      map: _auraTexture,
      color: '#ffe9a8',
      transparent: true,
      opacity: 0.85,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
      toneMapped: false,
    });
    const points = new THREE.Points(geo, material);
    points.userData.aura = true;
    avatar.group.add(points);
    avatar.aura = points;
  }
}

export function updateCosmetics(avatar, dt, time) {
  if (!avatar) return;
  if (avatar.aura) {
    avatar.aura.rotation.y += dt * 0.9;
    avatar.aura.material.opacity = 0.65 + Math.sin(time * 2.4) * 0.25;
  }
}

/** A tiny snowman head worn as a hat after being hit by a snowball. */
export function attachSnowmanHat(avatar) {
  if (!avatar || !avatar.parts || !avatar.parts.head || avatar.snowHat) return;
  const head = avatar.parts.head;
  const group = new THREE.Group();
  group.position.y = avatar.costume === 'snowman' ? 0.66 : 0.36;
  const snow = new THREE.MeshStandardMaterial({ color: '#f6fbff', roughness: 0.95, flatShading: true });
  const coal = new THREE.MeshStandardMaterial({ color: '#23262e', roughness: 0.8 });
  const ball = mesh(new THREE.SphereGeometry(0.17, 10, 8), snow, 0, 0.02, 0);
  group.add(ball);
  for (const sx of [-0.06, 0.06]) group.add(mesh(new THREE.SphereGeometry(0.022, 5, 4), coal, sx, 0.05, 0.15));
  const carrot = mesh(new THREE.ConeGeometry(0.03, 0.14, 6), new THREE.MeshStandardMaterial({ color: '#f08a24' }), 0, 0.01, 0.22);
  carrot.rotation.x = Math.PI / 2;
  group.add(carrot);
  group.add(mesh(new THREE.CylinderGeometry(0.13, 0.13, 0.025, 10), coal, 0, 0.16, 0));
  group.add(mesh(new THREE.CylinderGeometry(0.085, 0.09, 0.12, 8), coal, 0, 0.23, 0));
  group.add(mesh(new THREE.TorusGeometry(0.15, 0.028, 5, 12), new THREE.MeshStandardMaterial({ color: '#d92b3a' }), 0, -0.09, 0));
  head.add(group);
  avatar.snowHat = group;
}

export function detachSnowmanHat(avatar) {
  if (!avatar || !avatar.snowHat) return;
  avatar.parts.head.remove(avatar.snowHat);
  avatar.snowHat.traverse((o) => {
    if (o.isMesh) {
      o.geometry?.dispose?.();
      o.material?.dispose?.();
    }
  });
  avatar.snowHat = null;
}

/** Hot chocolate mug held in the right hand. */
export function setMug(avatar, on) {
  if (!avatar || !avatar.parts || !avatar.parts.armR) return;
  if (on && !avatar.mug) {
    const group = new THREE.Group();
    group.position.set(0.02, -0.52, 0.1);
    const mugMat = new THREE.MeshStandardMaterial({ color: '#d93b3b', roughness: 0.5 });
    const body = mesh(new THREE.CylinderGeometry(0.07, 0.06, 0.13, 10), mugMat, 0, 0, 0);
    group.add(body);
    const handle = mesh(new THREE.TorusGeometry(0.045, 0.012, 5, 10), mugMat, 0.08, 0, 0);
    handle.rotation.y = Math.PI / 2;
    group.add(handle);
    const cocoa = mesh(
      new THREE.CylinderGeometry(0.058, 0.058, 0.012, 10),
      new THREE.MeshStandardMaterial({ color: '#5b3218', roughness: 0.4 }),
      0,
      0.062,
      0
    );
    group.add(cocoa);
    const steam = new THREE.Sprite(
      new THREE.SpriteMaterial({
        map: _auraTexture || makeDotTexture(64),
        color: '#ffffff',
        transparent: true,
        opacity: 0.5,
        depthWrite: false,
        blending: THREE.AdditiveBlending,
      })
    );
    steam.position.set(0, 0.16, 0);
    steam.scale.set(0.16, 0.22, 1);
    group.add(steam);
    avatar.parts.armR.add(group);
    avatar.mug = group;
    avatar.parts.armR.rotation.x = -0.55;
  } else if (!on && avatar.mug) {
    avatar.parts.armR.remove(avatar.mug);
    avatar.mug.traverse((o) => {
      if (o.isMesh) {
        o.geometry?.dispose?.();
        o.material?.dispose?.();
      }
    });
    avatar.mug = null;
  }
}

export { _v };
