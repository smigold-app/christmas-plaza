/* Extras: particle bursts, gift rain, 100 test snowmen, santa's sleigh,
   wish notes on the great tree, and the hot chocolate cafe. */

import * as THREE from '../vendor/three.module.js';
import { makeDotTexture, makeGlowTexture, makeTextSprite, disposeSprite, seededRandom } from './utils.js';

/* ------------------------------------------------------------------ */
/* particles                                                           */
/* ------------------------------------------------------------------ */

export class ParticleBursts {
  constructor(scene) {
    this.scene = scene;
    this.items = [];
    this.texture = makeDotTexture(64);
  }

  burst(x, y, z, opts = {}) {
    const {
      count = 24,
      speed = 2.6,
      gravity = 9,
      life = 0.9,
      size = 0.18,
      color = '#ffffff',
      colors = null,
      spread = 1,
      up = 2.4,
    } = opts;

    const positions = new Float32Array(count * 3);
    const velocities = [];
    const colorArray = new Float32Array(count * 3);
    const c = new THREE.Color();

    for (let i = 0; i < count; i++) {
      positions[i * 3] = x + (Math.random() - 0.5) * 0.3 * spread;
      positions[i * 3 + 1] = y + (Math.random() - 0.5) * 0.3 * spread;
      positions[i * 3 + 2] = z + (Math.random() - 0.5) * 0.3 * spread;
      const theta = Math.random() * Math.PI * 2;
      const phi = Math.random() * Math.PI * 0.5;
      const s = speed * (0.4 + Math.random() * 0.8);
      velocities.push(
        Math.cos(theta) * Math.cos(phi) * s,
        Math.sin(phi) * s + up * Math.random(),
        Math.sin(theta) * Math.cos(phi) * s
      );
      c.set(colors ? colors[Math.floor(Math.random() * colors.length)] : color);
      colorArray[i * 3] = c.r;
      colorArray[i * 3 + 1] = c.g;
      colorArray[i * 3 + 2] = c.b;
    }

    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.BufferAttribute(positions, 3));
    geo.setAttribute('color', new THREE.BufferAttribute(colorArray, 3));

    const material = new THREE.PointsMaterial({
      size,
      map: this.texture,
      vertexColors: true,
      transparent: true,
      opacity: 1,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
      toneMapped: false,
      sizeAttenuation: true,
    });
    const points = new THREE.Points(geo, material);
    points.frustumCulled = false;
    this.scene.add(points);
    this.items.push({ points, velocities, age: 0, life, gravity });
    return points;
  }

  update(dt) {
    for (let i = this.items.length - 1; i >= 0; i--) {
      const item = this.items[i];
      item.age += dt;
      const pos = item.points.geometry.attributes.position;
      for (let p = 0; p < pos.count; p++) {
        item.velocities[p * 3 + 1] -= item.gravity * dt;
        pos.array[p * 3] += item.velocities[p * 3] * dt;
        pos.array[p * 3 + 1] += item.velocities[p * 3 + 1] * dt;
        pos.array[p * 3 + 2] += item.velocities[p * 3 + 2] * dt;
      }
      pos.needsUpdate = true;
      item.points.material.opacity = Math.max(0, 1 - item.age / item.life);
      if (item.age >= item.life) {
        this.scene.remove(item.points);
        item.points.geometry.dispose();
        item.points.material.dispose();
        this.items.splice(i, 1);
      }
    }
  }
}

/* ------------------------------------------------------------------ */
/* gift rain                                                           */
/* ------------------------------------------------------------------ */

export const GIFT_REWARDS = [
  { id: 'golden-hat', name: '황금 산타모자', emoji: '👑' },
  { id: 'sparkle-aura', name: '반짝이 오라', emoji: '✨' },
  { id: 'rudolph-nose', name: '루돌프 코', emoji: '🔴' },
];

const GIFT_COLORS = ['#d8333d', '#2f9e63', '#f2c14e', '#3b7dd8', '#c084fc', '#f7f7fb'];

let giftSeq = 0;

export class GiftRain {
  constructor(scene, { onLand } = {}) {
    this.scene = scene;
    this.gifts = [];
    this.onLand = onLand;
    this.group = new THREE.Group();
    this.scene.add(this.group);
    this.geometry = new THREE.BoxGeometry(1, 1, 1);
  }

  _makeGift(x, z, rewardIndex) {
    const id = 'gift-' + ++giftSeq;
    const group = new THREE.Group();
    const size = 0.5 + Math.random() * 0.28;
    const color = GIFT_COLORS[rewardIndex % GIFT_COLORS.length];
    const boxMat = new THREE.MeshStandardMaterial({ color, roughness: 0.55 });
    const box = new THREE.Mesh(this.geometry, boxMat);
    box.scale.set(size, size * 0.9, size);
    box.castShadow = true;
    group.add(box);

    const ribbonMat = new THREE.MeshStandardMaterial({
      color: '#ffe9b0',
      metalness: 0.45,
      roughness: 0.35,
      emissive: '#7a5a10',
      emissiveIntensity: 0.2,
    });
    const r1 = new THREE.Mesh(this.geometry, ribbonMat);
    r1.scale.set(size * 0.16, size * 0.94, size * 1.02);
    group.add(r1);
    const r2 = new THREE.Mesh(this.geometry, ribbonMat);
    r2.scale.set(size * 1.02, size * 0.94, size * 0.16);
    group.add(r2);

    const glow = new THREE.Sprite(
      new THREE.SpriteMaterial({
        map: makeGlowTexture(128, 'rgba(255,230,170,0.85)', 'rgba(255,190,90,0)'),
        transparent: true,
        depthWrite: false,
        blending: THREE.AdditiveBlending,
        toneMapped: false,
      })
    );
    glow.scale.set(2.4, 2.4, 1);
    glow.position.y = 0.1;
    group.add(glow);

    group.position.set(x, 22, z);
    group.userData.gift = { id, group, landed: false, vy: 0, reward: GIFT_REWARDS[rewardIndex % GIFT_REWARDS.length], spin: Math.random() * 2 + 1 };
    this.group.add(group);
    this.gifts.push(group.userData.gift);
    return group.userData.gift;
  }

  drop(count = 4, center = { x: 0, z: 0 }) {
    const created = [];
    for (let i = 0; i < count; i++) {
      const angle = Math.random() * Math.PI * 2;
      const radius = 4 + Math.random() * 8;
      const x = center.x + Math.cos(angle) * radius;
      const z = center.z + Math.sin(angle) * radius;
      const gift = this._makeGift(x, z, Math.floor(Math.random() * GIFT_REWARDS.length));
      // stagger the fall a little
      gift.group.position.y = 20 + Math.random() * 10;
      created.push(gift);
    }
    return created;
  }

  update(dt, time) {
    for (let i = this.gifts.length - 1; i >= 0; i--) {
      const gift = this.gifts[i];
      const g = gift.group;
      if (!gift.landed) {
        gift.vy -= 11 * dt;
        g.position.y += gift.vy * dt;
        g.rotation.y += gift.spin * dt;
        g.rotation.x = Math.sin(time * 2 + gift.spin) * 0.15;
        if (g.position.y <= 0.34) {
          g.position.y = 0.34;
          gift.landed = true;
          if (this.onLand) this.onLand(gift);
        }
      } else {
        g.position.y = 0.34 + Math.sin(time * 2 + gift.spin * 3) * 0.06;
        g.rotation.y += dt * 0.6;
      }
      gift.age = (gift.age || 0) + dt;
      if (gift.age > 120) {
        this.group.remove(g);
        this.gifts.splice(i, 1);
      }
    }
  }

  pick(raycaster) {
    const meshes = [];
    for (const gift of this.gifts) gift.group.traverse((o) => o.isMesh && meshes.push(o));
    const hits = raycaster.intersectObjects(meshes, false);
    if (!hits.length) return null;
    let node = hits[0].object;
    while (node && !node.userData.gift) node = node.parent;
    return node ? node.userData.gift : null;
  }

  open(gift) {
    const index = this.gifts.indexOf(gift);
    if (index >= 0) {
      this.group.remove(gift.group);
      this.gifts.splice(index, 1);
    }
    return gift.reward;
  }

  clear() {
    for (const gift of this.gifts) this.group.remove(gift.group);
    this.gifts.length = 0;
  }
}

/* ------------------------------------------------------------------ */
/* 100 test snowmen (instanced, 3 draw calls)                          */
/* ------------------------------------------------------------------ */

export class TestCrowd {
  constructor(scene) {
    this.scene = scene;
    this.count = 100;
    this.active = false;
    this.group = new THREE.Group();
    this.group.visible = false;
    this.scene.add(this.group);

    const snow = new THREE.MeshStandardMaterial({ color: '#f2f8ff', roughness: 0.95, flatShading: true });
    const coal = new THREE.MeshStandardMaterial({ color: '#23262e', roughness: 0.8 });
    const scarf = new THREE.MeshStandardMaterial({ color: '#d8333d', roughness: 0.8 });

    const bodyGeo = new THREE.SphereGeometry(0.4, 8, 6);
    const headGeo = new THREE.SphereGeometry(0.26, 8, 6);
    const hatGeo = new THREE.CylinderGeometry(0.24, 0.24, 0.1, 8);
    const scarfGeo = new THREE.TorusGeometry(0.3, 0.07, 5, 10);

    this.parts = [
      { mesh: new THREE.InstancedMesh(bodyGeo, snow, this.count), y: 0.42, s: 1 },
      { mesh: new THREE.InstancedMesh(headGeo, snow, this.count), y: 1.28, s: 1 },
      { mesh: new THREE.InstancedMesh(hatGeo, coal, this.count), y: 1.56, s: 1 },
      { mesh: new THREE.InstancedMesh(scarfGeo, scarf, this.count), y: 1.02, s: 1 },
    ];
    for (const part of this.parts) {
      part.mesh.castShadow = true;
      part.mesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
      this.group.add(part.mesh);
    }

    const rand = seededRandom(777);
    this.bots = [];
    const rings = [
      { radius: 4.3, count: 28 },
      { radius: 6.0, count: 32 },
      { radius: 7.8, count: 40 },
    ];
    let index = 0;
    for (const ring of rings) {
      for (let i = 0; i < ring.count; i++) {
        const angle = (i / ring.count) * Math.PI * 2 + rand() * 0.1;
        const radius = ring.radius + (rand() - 0.5) * 0.5;
        this.bots.push({
          x: Math.cos(angle) * radius,
          z: Math.sin(angle) * radius,
          phase: rand() * Math.PI * 2,
          scale: 0.85 + rand() * 0.3,
          ry: -angle + Math.PI / 2,
        });
        index++;
      }
    }

    this.dummy = new THREE.Object3D();
    this.cheer = 0;
    this._writeMatrices(0);
  }

  spawn() {
    this.active = true;
    this.group.visible = true;
    this.cheer = 1;
  }

  dismiss() {
    this.active = false;
    this.group.visible = false;
  }

  toggle() {
    if (this.active) this.dismiss();
    else this.spawn();
    return this.active;
  }

  update(dt, time) {
    if (!this.active) return;
    if (this.cheer > 0) this.cheer = Math.max(0, this.cheer - dt * 0.25);
    this._writeMatrices(time);
  }

  _writeMatrices(time) {
    const dummy = this.dummy;
    for (let i = 0; i < this.bots.length; i++) {
      const bot = this.bots[i];
      const hop = this.cheer > 0 ? Math.abs(Math.sin(time * 5 + bot.phase)) * 0.55 * this.cheer : 0;
      const bob = Math.sin(time * 1.6 + bot.phase) * 0.02;
      for (const part of this.parts) {
        dummy.position.set(bot.x, part.y * bot.scale + hop + bob, bot.z);
        dummy.rotation.set(0, bot.ry, 0);
        dummy.scale.setScalar(bot.scale * part.s);
        dummy.updateMatrix();
        part.mesh.setMatrixAt(i, dummy.matrix);
      }
    }
    for (const part of this.parts) part.mesh.instanceMatrix.needsUpdate = true;
  }

  nearCount(radius = 8.6) {
    if (!this.active) return 0;
    let n = 0;
    for (const bot of this.bots) {
      if (Math.hypot(bot.x, bot.z) <= radius) n++;
    }
    return n;
  }

  dispose() {
    this.scene.remove(this.group);
    for (const part of this.parts) {
      part.mesh.geometry.dispose();
      part.mesh.material.dispose();
    }
  }
}

/* ------------------------------------------------------------------ */
/* santa's sleigh                                                      */
/* ------------------------------------------------------------------ */

export class Sleigh {
  constructor(scene) {
    this.scene = scene;
    this.group = new THREE.Group();
    this.angle = 0;
    this.radius = 12.5;
    this.height = 11.5;
    scene.add(this.group);

    const red = new THREE.MeshStandardMaterial({ color: '#b3122b', roughness: 0.5 });
    const gold = new THREE.MeshStandardMaterial({ color: '#f2c14e', metalness: 0.7, roughness: 0.3 });
    const wood = new THREE.MeshStandardMaterial({ color: '#6b4a33', roughness: 0.8 });
    const dark = new THREE.MeshStandardMaterial({ color: '#2b2118', roughness: 0.7 });
    const fur = new THREE.MeshStandardMaterial({ color: '#f7f2e8', roughness: 0.9 });

    // sleigh body
    const body = new THREE.Mesh(new THREE.BoxGeometry(1.5, 0.7, 0.9), red);
    body.position.y = 0.35;
    body.castShadow = true;
    this.group.add(body);
    const back = new THREE.Mesh(new THREE.BoxGeometry(0.25, 0.9, 0.9), red);
    back.position.set(-0.65, 0.7, 0);
    this.group.add(back);
    const front = new THREE.Mesh(new THREE.BoxGeometry(0.5, 0.45, 0.9), red);
    front.position.set(0.75, 0.55, 0);
    front.rotation.z = 0.35;
    this.group.add(front);
    const trim = new THREE.Mesh(new THREE.BoxGeometry(1.6, 0.12, 1.0), gold);
    trim.position.y = 0.72;
    trim.rotation.z = 0.02;
    this.group.add(trim);

    // runners
    for (const side of [-0.55, 0.55]) {
      const runner = new THREE.Mesh(new THREE.BoxGeometry(2.3, 0.1, 0.1), gold);
      runner.position.set(0.1, -0.05, side);
      this.group.add(runner);
      const curve = new THREE.Mesh(new THREE.TorusGeometry(0.3, 0.05, 5, 10, Math.PI), gold);
      curve.position.set(-1.05, 0.15, side);
      curve.rotation.y = Math.PI / 2;
      this.group.add(curve);
      for (const x of [-0.6, 0.5]) {
        const post = new THREE.Mesh(new THREE.CylinderGeometry(0.05, 0.05, 0.42, 6), gold);
        post.position.set(x, 0.2, side);
        this.group.add(post);
      }
    }

    // gifts in the back
    for (let i = 0; i < 3; i++) {
      const gift = new THREE.Mesh(
        new THREE.BoxGeometry(0.28, 0.28, 0.28),
        new THREE.MeshStandardMaterial({ color: ['#d8333d', '#2f9e63', '#f2c14e'][i], roughness: 0.6 })
      );
      gift.position.set(-0.35 + i * 0.18, 0.95, -0.2 + (i % 2) * 0.35);
      this.group.add(gift);
    }

    // santa driver (simple)
    const santa = new THREE.Group();
    santa.position.set(-0.25, 0.7, 0);
    const coat = new THREE.Mesh(new THREE.CylinderGeometry(0.26, 0.3, 0.55, 8), red);
    coat.position.y = 0.3;
    santa.add(coat);
    const head = new THREE.Mesh(new THREE.SphereGeometry(0.17, 8, 6), new THREE.MeshStandardMaterial({ color: '#f6c9a4' }));
    head.position.y = 0.72;
    santa.add(head);
    const beard = new THREE.Mesh(new THREE.SphereGeometry(0.16, 7, 6), fur);
    beard.position.set(0, 0.64, 0.08);
    beard.scale.set(1, 1.1, 0.8);
    santa.add(beard);
    const hat = new THREE.Mesh(new THREE.ConeGeometry(0.17, 0.32, 8), red);
    hat.position.set(0.02, 0.94, 0);
    hat.rotation.z = -0.15;
    santa.add(hat);
    this.group.add(santa);

    // reindeer pulling
    this.reindeer = new THREE.Group();
    this.reindeer.position.set(1.7, 0.45, 0);
    const deerMat = new THREE.MeshStandardMaterial({ color: '#8a5a33', roughness: 0.85 });
    const deerBody = new THREE.Mesh(new THREE.CylinderGeometry(0.22, 0.26, 0.9, 7), deerMat);
    deerBody.rotation.z = Math.PI / 2;
    this.reindeer.add(deerBody);
    const deerHead = new THREE.Mesh(new THREE.SphereGeometry(0.2, 8, 6), deerMat);
    deerHead.position.set(0.55, 0.28, 0);
    this.reindeer.add(deerHead);
    const nose = new THREE.Mesh(
      new THREE.SphereGeometry(0.06, 6, 5),
      new THREE.MeshStandardMaterial({ color: '#ff2d2d', emissive: '#ff1a1a', emissiveIntensity: 2 })
    );
    nose.position.set(0.74, 0.24, 0);
    this.reindeer.add(nose);
    for (const side of [-1, 1]) {
      for (const x of [-0.28, 0.25]) {
        const leg = new THREE.Mesh(new THREE.CylinderGeometry(0.055, 0.05, 0.52, 5), deerMat);
        leg.position.set(x, -0.3, side * 0.15);
        leg.rotation.x = side * 0.18;
        this.reindeer.add(leg);
      }
      const antler = new THREE.Mesh(new THREE.CylinderGeometry(0.02, 0.03, 0.3, 4), gold);
      antler.position.set(0.55, 0.48, side * 0.07);
      antler.rotation.z = side * 0.3;
      this.reindeer.add(antler);
    }
    this.group.add(this.reindeer);

    // reins
    const rein = new THREE.Mesh(new THREE.CylinderGeometry(0.012, 0.012, 1.0, 3), dark);
    rein.rotation.z = Math.PI / 2;
    rein.position.set(1.1, 0.55, 0);
    this.group.add(rein);

    this.seat = new THREE.Object3D();
    this.seat.position.set(0.1, 1.0, 0);
    this.group.add(this.seat);

    this.group.visible = false;
  }

  update(dt, time) {
    this.angle += dt * 0.16;
    const x = Math.cos(this.angle) * this.radius;
    const z = Math.sin(this.angle) * this.radius;
    this.group.position.set(x, this.height + Math.sin(time * 0.8) * 0.6, z);
    // face the direction of travel
    this.group.rotation.y = -this.angle + Math.PI / 2;
    this.group.rotation.z = Math.sin(time * 0.7) * 0.04;
  }

  getSeatWorld(out) {
    this.group.updateMatrixWorld(true);
    this.seat.getWorldPosition(out);
    return out;
  }

  show(value = true) {
    this.group.visible = value;
  }
}

/* ------------------------------------------------------------------ */
/* wish notes on the great tree                                        */
/* ------------------------------------------------------------------ */

const NOTE_COLORS = ['#ffe9b0', '#ffd0d8', '#cfe8ff', '#d8ffe0', '#f2d8ff', '#ffffff'];

export class WishNotes {
  constructor(bigTree, { max = 16 } = {}) {
    this.max = max;
    this.group = new THREE.Group();
    bigTree.add(this.group);
    this.notes = [];
    this.wishes = [];
    this._build();
  }

  _build() {
    const geo = new THREE.PlaneGeometry(0.62, 0.4);
    for (let i = 0; i < this.max; i++) {
      const angle = (i / this.max) * Math.PI * 2 + 0.35;
      const radius = 2.6 + (i % 4) * 0.55;
      const y = 2.4 + (i % 7) * 0.72;
      const material = new THREE.MeshStandardMaterial({
        color: NOTE_COLORS[i % NOTE_COLORS.length],
        emissive: NOTE_COLORS[i % NOTE_COLORS.length],
        emissiveIntensity: 0.28,
        side: THREE.DoubleSide,
        roughness: 0.8,
      });
      const note = new THREE.Mesh(geo, material);
      note.position.set(Math.cos(angle) * radius, y, Math.sin(angle) * radius);
      note.rotation.y = -angle + Math.PI / 2;
      note.rotation.z = (Math.random() - 0.5) * 0.18;
      note.userData.wishIndex = i;
      note.userData.baseY = y;
      note.userData.phase = Math.random() * Math.PI * 2;
      this.group.add(note);
      this.notes.push(note);
    }
  }

  setWishes(wishes) {
    this.wishes = (wishes || []).slice(0, this.max);
    this.notes.forEach((note, i) => {
      note.visible = i < this.wishes.length;
      if (note.visible) note.userData.wish = this.wishes[i];
    });
  }

  addWish(wish) {
    this.wishes.unshift(wish);
    this.wishes = this.wishes.slice(0, this.max);
    this.setWishes(this.wishes);
  }

  pick(raycaster) {
    const hits = raycaster.intersectObjects(this.notes.filter((n) => n.visible), false);
    if (!hits.length) return null;
    return hits[0].object.userData.wish || null;
  }

  update(dt, time) {
    this.notes.forEach((note) => {
      note.position.y = note.userData.baseY + Math.sin(time * 1.2 + note.userData.phase) * 0.06;
      note.rotation.z = Math.sin(time * 0.9 + note.userData.phase) * 0.06;
    });
  }
}

/* ------------------------------------------------------------------ */
/* hot chocolate cafe                                                  */
/* ------------------------------------------------------------------ */

export class Cafe {
  constructor(scene, position = new THREE.Vector3(-9.9, 0, 9.4)) {
    this.scene = scene;
    this.position = position.clone();
    this.group = new THREE.Group();
    this.group.position.copy(position);
    this.group.rotation.y = Math.atan2(-position.x, -position.z); // face the tree
    scene.add(this.group);

    const wood = new THREE.MeshStandardMaterial({ color: '#6b4a33', roughness: 0.85 });
    const woodDark = new THREE.MeshStandardMaterial({ color: '#4a3222', roughness: 0.9 });
    const red = new THREE.MeshStandardMaterial({ color: '#c0283a', roughness: 0.75 });
    const cream = new THREE.MeshStandardMaterial({ color: '#fff3df', roughness: 0.8 });
    const warm = new THREE.MeshStandardMaterial({
      color: '#ffe0a3',
      emissive: '#ffb85c',
      emissiveIntensity: 2.2,
      toneMapped: false,
    });

    // counter
    const counter = new THREE.Mesh(new THREE.BoxGeometry(2.4, 0.95, 0.7), wood);
    counter.position.y = 0.48;
    counter.castShadow = true;
    counter.receiveShadow = true;
    this.group.add(counter);
    const top = new THREE.Mesh(new THREE.BoxGeometry(2.55, 0.1, 0.82), woodDark);
    top.position.y = 1.0;
    this.group.add(top);

    // posts + roof
    for (const x of [-1.15, 1.15]) {
      const post = new THREE.Mesh(new THREE.CylinderGeometry(0.07, 0.08, 2.5, 6), woodDark);
      post.position.set(x, 1.25, -0.45);
      post.castShadow = true;
      this.group.add(post);
    }
    const roof = new THREE.Mesh(new THREE.BoxGeometry(2.9, 0.12, 1.5), woodDark);
    roof.position.set(0, 2.55, -0.15);
    roof.rotation.x = -0.08;
    this.group.add(roof);
    // striped awning
    for (let i = 0; i < 7; i++) {
      const stripe = new THREE.Mesh(new THREE.BoxGeometry(0.4, 0.06, 0.9), i % 2 ? cream : red);
      stripe.position.set(-1.2 + i * 0.4, 2.38, 0.42);
      stripe.rotation.x = 0.18;
      this.group.add(stripe);
    }
    const snowRoof = new THREE.Mesh(new THREE.BoxGeometry(2.95, 0.08, 1.55), new THREE.MeshStandardMaterial({ color: '#f3f9ff', roughness: 0.95 }));
    snowRoof.position.set(0, 2.64, -0.15);
    this.group.add(snowRoof);

    // sign
    const sign = makeTextSprite('☕ HOT COCOA', {
      fontSize: 40,
      color: '#fff3d6',
      background: 'rgba(74, 34, 24, 0.92)',
      border: 'rgba(255, 212, 121, 0.6)',
      padding: 16,
      radius: 16,
      worldHeight: 0.42,
    });
    sign.position.set(0, 2.9, 0.55);
    this.group.add(sign);

    // cups on the counter + steam
    for (let i = 0; i < 3; i++) {
      const cup = new THREE.Group();
      const mug = new THREE.Mesh(new THREE.CylinderGeometry(0.09, 0.08, 0.16, 8), red);
      cup.add(mug);
      const cocoa = new THREE.Mesh(new THREE.CylinderGeometry(0.075, 0.075, 0.02, 8), new THREE.MeshStandardMaterial({ color: '#5b3218' }));
      cocoa.position.y = 0.08;
      cup.add(cocoa);
      cup.position.set(-0.7 + i * 0.5, 1.1, 0.22);
      this.group.add(cup);
    }
    this.steam = new THREE.Sprite(
      new THREE.SpriteMaterial({
        map: makeGlowTexture(128, 'rgba(255,255,255,0.55)', 'rgba(255,255,255,0)'),
        transparent: true,
        depthWrite: false,
      })
    );
    this.steam.position.set(0, 1.75, 0.2);
    this.steam.scale.set(1.1, 1.6, 1);
    this.group.add(this.steam);

    // string lights
    for (let i = 0; i < 9; i++) {
      const bulb = new THREE.Mesh(new THREE.SphereGeometry(0.045, 6, 5), warm);
      bulb.position.set(-1.3 + i * 0.325, 2.28 + Math.sin(i * 0.9) * 0.08, 0.4);
      this.group.add(bulb);
    }

    const light = new THREE.PointLight('#ffb066', 26, 9, 2);
    light.position.set(0, 1.9, 0.5);
    this.group.add(light);
    this.light = light;

    // stools
    for (const x of [-0.75, 0.75]) {
      const stool = new THREE.Mesh(new THREE.CylinderGeometry(0.22, 0.2, 0.45, 8), wood);
      stool.position.set(x, 0.22, 0.85);
      stool.castShadow = true;
      this.group.add(stool);
    }

    this.group.updateMatrixWorld(true);
    this.worldPos = new THREE.Vector3();
    this.group.getWorldPosition(this.worldPos);
  }

  isNear(pos, radius = 3.2) {
    return Math.hypot(pos.x - this.worldPos.x, pos.z - this.worldPos.z) < radius;
  }

  update(dt, time) {
    this.steam.material.opacity = 0.28 + Math.sin(time * 1.4) * 0.1;
    this.steam.position.y = 1.75 + Math.sin(time * 0.8) * 0.08;
    this.light.intensity = 24 + Math.sin(time * 2.1) * 4;
  }
}

export { NOTE_COLORS };
