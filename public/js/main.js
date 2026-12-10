/* 산타 광장 — main app.
   Scene bootstrap, player, multiplayer, decorating, snowballs, gifts,
   the 100-wish great tree event, sleigh, cafe, photo booth and advent. */

import * as THREE from '../vendor/three.module.js';
import { buildWorld } from './world.js';
import {
  buildAvatar,
  disposeAvatar,
  animateAvatar,
  setAvatarName,
  makeBubble,
  applyCosmetic,
  updateCosmetics,
  attachSnowmanHat,
  detachSnowmanHat,
  setMug,
} from './avatars.js';
import { TreePlot, defaultDesign, normalizeDesign, plotPositionForId } from './tree.js';
import { createNPCs } from './npc.js';
import { SoundEngine } from './audio.js';
import { Network } from './network.js';
import { CameraRig } from './controls.js';
import { PlazaUI } from './ui.js';
import {
  ParticleBursts,
  GiftRain,
  TestCrowd,
  Sleigh,
  WishNotes,
  Cafe,
  GIFT_REWARDS,
} from './extras.js';
import { clamp, damp, shortAngle, disposeSprite, FONT_STACK } from './utils.js';

/* ------------------------------------------------------------------ */
/* renderer / scene                                                    */
/* ------------------------------------------------------------------ */

const canvas = document.getElementById('scene');
const renderer = new THREE.WebGLRenderer({
  canvas,
  antialias: true,
  preserveDrawingBuffer: true,
  powerPreference: 'high-performance',
});
renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
renderer.setSize(window.innerWidth, window.innerHeight);
renderer.shadowMap.enabled = true;
renderer.shadowMap.type = THREE.PCFSoftShadowMap;
renderer.outputColorSpace = THREE.SRGBColorSpace;
renderer.toneMapping = THREE.ACESFilmicToneMapping;
renderer.toneMappingExposure = 1.05;

const scene = new THREE.Scene();
const camera = new THREE.PerspectiveCamera(52, window.innerWidth / window.innerHeight, 0.1, 650);

const world = buildWorld(scene, renderer);
const rig = new CameraRig(camera, canvas);
const audio = new SoundEngine();

const LOCAL_TREE_KEY = 'xmasplaza.tree.v1';
const LOCAL_NAME_KEY = 'xmasplaza.name.v1';
const LOCAL_COSTUME_KEY = 'xmasplaza.costume.v1';
const LOCAL_COSMETICS_KEY = 'xmasplaza.cosmetics.v1';
const LOCAL_ADVENT_KEY = 'xmasplaza.advent.v1';
const LOCAL_LIGHT_KEY = 'xmasplaza.lightdate.v1';

const params = new URLSearchParams(location.search);
const room = (params.get('room') || 'square').trim().slice(0, 20) || 'square';
const treeParam = params.get('tree');

const WISH_NEED = 100;
const TREE_ZONE = 8.6;

let entered = false;
let riding = false;
let myTreeId = null;
let playerName = '';
let time = 0;
let treeSaveTimer = null;
let lastNearCheck = 0;
let focusedTreeId = null;
let photoMode = false;

let player = null;
let ui = null;
let net = null;

/* ------------------------------------------------------------------ */
/* extras                                                             */
/* ------------------------------------------------------------------ */

const puffs = new ParticleBursts(scene);
const gifts = new GiftRain(scene, {
  onLand: (gift) => {
    const d = Math.hypot(gift.group.position.x - player.position.x, gift.group.position.z - player.position.z);
    if (d < 12) audio.bell();
  },
});
const bots = new TestCrowd(scene);
const sleigh = new Sleigh(scene);
const cafe = new Cafe(scene, new THREE.Vector3(-9.9, 0, 9.4));
const wishNotes = new WishNotes(world.bigTree);

/* ------------------------------------------------------------------ */
/* player                                                             */
/* ------------------------------------------------------------------ */

class Player {
  constructor({ costume, name }) {
    this.group = new THREE.Group();
    this.group.position.set(0, 0, 14.2);
    scene.add(this.group);

    this.avatar = null;
    this.nameTag = null;
    this.name = name;
    this.costume = costume;
    this.yaw = Math.PI;
    this.group.rotation.y = this.yaw;
    this.destination = null;
    this.moving = false;
    this.speed = 0;
    this.velocityY = 0;
    this.onGround = true;
    this.anim = 'idle';
    this.animTimer = 0;
    this.footTimer = 0;
    this.stagger = 0;
    this.snowHat = 0;
    this.mug = false;
    this.cosmetics = new Set();

    // rolling snowball
    this.rolling = false;
    this.snowballSize = 0;
    this.snowballMesh = null;
    this.bigBallGeo = new THREE.SphereGeometry(1, 14, 12);
    this.bigBallMat = new THREE.MeshStandardMaterial({
      color: '#f7fbff',
      roughness: 0.9,
      emissive: '#cfe4ff',
      emissiveIntensity: 0.08,
    });

    this.setCostume(costume);
    this.setName(name);
  }

  setCostume(id) {
    if (this.avatar) {
      this.group.remove(this.avatar.group);
      disposeAvatar(this.avatar);
    }
    this.avatar = buildAvatar(id);
    this.group.add(this.avatar.group);
    this.costume = this.avatar.costume;
    if (this.nameTag) {
      this.nameTag.position.y = this.avatar.height + 0.58;
      this.avatar.nameTag = this.nameTag;
    }
    this.avatar.cosmetics = new Set();
    for (const c of this.cosmetics) applyCosmetic(this.avatar, c);
    if (this.snowHat > 0) attachSnowmanHat(this.avatar);
    if (this.mug) setMug(this.avatar, true);
  }

  setName(name) {
    this.name = name;
    const tag = setAvatarName(this.avatar, name || '나', { mine: true });
    if (!tag) return;
    tag.position.y = this.avatar.height + 0.58;
    if (!tag.parent) this.group.add(tag);
    this.nameTag = tag;
  }

  get position() {
    return this.group.position;
  }

  addCosmetic(id) {
    this.cosmetics.add(id);
    applyCosmetic(this.avatar, id);
    localStorage.setItem(LOCAL_COSMETICS_KEY, JSON.stringify([...this.cosmetics]));
  }

  playGesture(anim, duration, network = true) {
    this.anim = anim;
    this.animTimer = duration;
    if (network && net && net.connected) {
      net.sendMove(this.position.x, this.position.z, this.yaw, anim, this.costume);
    }
  }

  wave() {
    this.playGesture('wave', 2.6);
    audio.bell();
  }

  dance() {
    this.playGesture('dance', 5.5);
    audio.celebrate();
    if (net && net.connected) net.sendDance(this.position.x, this.position.z);
  }

  jump() {
    if (!this.onGround) return;
    this.velocityY = 4.6;
    this.onGround = false;
    this.playGesture('jump', 0.9);
    audio.jump();
  }

  throwSnowball() {
    if (this.rolling) {
      this.throwBigSnowball();
      return;
    }
    const dx = Math.sin(this.yaw);
    const dz = Math.cos(this.yaw);
    this.playGesture('throw', 0.75);
    spawnSnowball({
      x: this.position.x + dx * 0.5,
      y: 1.25,
      z: this.position.z + dz * 0.5,
      dx,
      dz,
      power: 1,
      mine: true,
    });
    audio.throwSnowball();
    if (net && net.connected) {
      net.throwSnowball({ x: this.position.x, z: this.position.z, dx, dz, power: 1 });
    }
  }

  toggleSnowball() {
    if (riding) return;
    this.rolling = !this.rolling;
    if (this.rolling) {
      this.snowballSize = Math.max(0.28, this.snowballSize);
      this._ensureSnowballMesh();
      ui.toast('⛄ 눈덩이를 굴려 보세요. 걸을수록 커져요! (3번으로 던지기)', { duration: 3200 });
    } else {
      this._clearSnowball();
    }
  }

  _ensureSnowballMesh() {
    if (this.snowballMesh) return;
    this.snowballMesh = new THREE.Mesh(this.bigBallGeo, this.bigBallMat);
    this.snowballMesh.castShadow = true;
    scene.add(this.snowballMesh);
  }

  _clearSnowball() {
    this.rolling = false;
    this.snowballSize = 0;
    if (this.snowballMesh) {
      scene.remove(this.snowballMesh);
      this.snowballMesh = null;
    }
  }

  throwBigSnowball() {
    if (this.snowballSize < 0.34) {
      ui.toast('눈덩이가 아직 작아요. 조금 더 굴려 주세요!');
      return;
    }
    const size = this.snowballSize;
    const dx = Math.sin(this.yaw);
    const dz = Math.cos(this.yaw);
    spawnBigSnowball({
      x: this.position.x + dx * 0.9,
      z: this.position.z + dz * 0.9,
      dx,
      dz,
      size,
      mine: true,
    });
    this.playGesture('throw', 0.75);
    audio.throwSnowball();
    this._clearSnowball();
    ui.toast(size > 1.2 ? '우와, 커다란 눈덩이를 굴렸어요! ❄️' : '눈덩이를 굴렸어요! ❄️', { duration: 2000 });
  }

  applySnowHat(seconds = 6) {
    this.snowHat = Math.max(this.snowHat, seconds);
    attachSnowmanHat(this.avatar);
  }

  hit(power = 0.6) {
    this.stagger = Math.max(this.stagger, 0.9 + power * 0.4);
    this.applySnowHat(6 + Math.random() * 4);
    ui.toast('눈덩이에 맞았어요! ⛄ 잠깐 눈사람 모자가 씌워졌어요', { duration: 2200 });
    puffs.burst(this.position.x, 1.2, this.position.z, {
      count: 20,
      color: '#ffffff',
      speed: 2.2,
      life: 0.7,
      size: 0.14,
    });
    audio.snowHit();
  }

  toggleMug() {
    this.mug = !this.mug;
    setMug(this.avatar, this.mug);
    return this.mug;
  }

  update(dt, input, obstacles) {
    if (this.stagger > 0) {
      this.stagger -= dt;
      this.moving = false;
      this.group.rotation.z = -0.55 * Math.sin((1 - Math.max(0, this.stagger) / 1.2) * Math.PI);
      animateAvatar(this.avatar, dt, { anim: 'jump', moving: false, speed: 0 });
      if (this.stagger <= 0) this.group.rotation.z = 0;
      if (this.snowHat > 0) {
        this.snowHat -= dt;
        if (this.snowHat <= 0) detachSnowmanHat(this.avatar);
      }
      return;
    }
    this.group.rotation.z = 0;

    this.animTimer = Math.max(0, this.animTimer - dt);
    if (this.snowHat > 0) {
      this.snowHat -= dt;
      if (this.snowHat <= 0) detachSnowmanHat(this.avatar);
    }

    let dirX = 0;
    let dirZ = 0;
    let speedTarget = 0;

    if (input.mag > 0.04) {
      this.destination = null;
      dirX = input.x;
      dirZ = input.z;
      speedTarget = 3.4 * Math.min(1, input.mag + 0.15);
    } else if (this.destination) {
      const dx = this.destination.x - this.position.x;
      const dz = this.destination.z - this.position.z;
      const dist = Math.hypot(dx, dz);
      if (dist < 0.3) {
        this.destination = null;
      } else {
        dirX = dx / dist;
        dirZ = dz / dist;
        speedTarget = 3.1;
      }
    }

    if (this.rolling) speedTarget *= 1 - Math.min(0.4, this.snowballSize * 0.16);

    this.moving = speedTarget > 0.01;
    this.speed = damp(this.speed, this.moving ? speedTarget : 0, 9, dt);
    if (this.moving) {
      const targetYaw = Math.atan2(dirX, dirZ);
      this.yaw += shortAngle(this.yaw, targetYaw) * Math.min(1, dt * 11);
      this.position.x += dirX * this.speed * dt;
      this.position.z += dirZ * this.speed * dt;
    }
    this.group.rotation.y = this.yaw;

    const radius = Math.hypot(this.position.x, this.position.z);
    const limit = world.walkRadius;
    if (radius > limit) {
      this.position.x = (this.position.x / radius) * limit;
      this.position.z = (this.position.z / radius) * limit;
    }

    for (const ob of obstacles) {
      const dx = this.position.x - ob.x;
      const dz = this.position.z - ob.z;
      const dist = Math.hypot(dx, dz);
      const min = ob.r + 0.42;
      if (dist < min && dist > 0.0001) {
        const push = (min - dist) / dist;
        this.position.x += dx * push;
        this.position.z += dz * push;
      }
    }

    if (!this.onGround) {
      this.velocityY -= 11.5 * dt;
      this.position.y += this.velocityY * dt;
      if (this.position.y <= 0) {
        this.position.y = 0;
        this.velocityY = 0;
        this.onGround = true;
      }
    }

    // rolling snowball follows the feet and grows with distance walked
    if (this.rolling) {
      this._ensureSnowballMesh();
      if (this.moving) {
        this.snowballSize = Math.min(1.7, this.snowballSize + dt * (0.1 + this.speed * 0.12));
      }
      const forward = 0.55 + this.snowballSize * 0.5;
      const fx = Math.sin(this.yaw);
      const fz = Math.cos(this.yaw);
      this.snowballMesh.position.set(
        this.position.x + fx * forward,
        this.snowballSize * 0.48,
        this.position.z + fz * forward
      );
      this.snowballMesh.scale.setScalar(this.snowballSize * 0.5);
      this.snowballMesh.rotation.x += this.speed * dt * 0.8;
      this.snowballMesh.rotation.z += this.speed * dt * 0.4;
    }

    let anim = this.moving ? 'walk' : 'idle';
    if (!this.onGround) anim = 'jump';
    if (this.animTimer > 0 && this.anim !== 'idle') anim = this.anim;
    if (this.animTimer === 0 && this.anim !== 'idle') this.anim = 'idle';
    this.anim = anim;

    animateAvatar(this.avatar, dt, {
      anim,
      moving: this.moving,
      speed: this.speed,
      animT: Math.max(0, 0.75 - this.animTimer),
    });
    updateCosmetics(this.avatar, dt, time);

    if (this.moving && this.onGround) {
      this.footTimer -= dt;
      if (this.footTimer <= 0) {
        audio.footstep();
        this.footTimer = this.speed > 2.6 ? 0.36 : 0.46;
      }
    } else {
      this.footTimer = 0.1;
    }
  }
}

/* ------------------------------------------------------------------ */
/* other people                                                        */
/* ------------------------------------------------------------------ */

class RemotePlayer {
  constructor(id, data) {
    this.id = id;
    this.group = new THREE.Group();
    this.target = new THREE.Vector3(data.x || 0, 0, data.z || 0);
    this.group.position.copy(this.target);
    this.yaw = data.ry || 0;
    this.targetYaw = this.yaw;
    this.group.rotation.y = this.yaw;
    this.name = data.name || '눈사람';
    this.costume = data.costume || 'snowman';
    this.anim = 'idle';
    this.animTimer = 0;
    this.speed = 0;
    this.danceUntil = 0;
    this.hitT = 0;
    this.snowHatT = 0;

    this.avatar = buildAvatar(this.costume);
    this.group.add(this.avatar.group);
    scene.add(this.group);

    this.nameTag = null;
    this.setName(this.name);

    this.bubble = null;
    this.bubbleLife = 0;
  }

  setName(name) {
    this.name = name || '눈사람';
    const tag = setAvatarName(this.avatar, this.name);
    if (!tag) return;
    tag.position.y = this.avatar.height + 0.58;
    if (!tag.parent) this.group.add(tag);
    this.nameTag = tag;
  }

  setCostume(id) {
    if (this.costume === id) return;
    this.costume = id;
    this.group.remove(this.avatar.group);
    disposeAvatar(this.avatar);
    this.avatar = buildAvatar(id);
    this.group.add(this.avatar.group);
    if (this.nameTag) {
      this.nameTag.position.y = this.avatar.height + 0.58;
      this.avatar.nameTag = this.nameTag;
    }
  }

  applyState(msg) {
    this.target.set(msg.x, 0, msg.z);
    this.targetYaw = msg.ry || 0;
    if (msg.costume) this.setCostume(msg.costume);
    if (msg.anim && msg.anim !== this.anim) {
      this.anim = msg.anim;
      this.animTimer = msg.anim === 'dance' ? 5.5 : msg.anim === 'wave' ? 2.6 : 0.8;
    }
  }

  hit(power = 0.6) {
    this.hitT = 1.3 + power * 0.5;
    this.applySnowHat(6);
    puffs.burst(this.group.position.x, 1.2, this.group.position.z, {
      count: 18,
      color: '#ffffff',
      speed: 2,
      life: 0.7,
      size: 0.13,
    });
  }

  applySnowHat(seconds) {
    this.snowHatT = Math.max(this.snowHatT, seconds);
    attachSnowmanHat(this.avatar);
  }

  joinDance(seconds) {
    this.danceUntil = seconds;
  }

  say(text) {
    if (this.bubble) {
      this.group.remove(this.bubble);
      disposeSprite(this.bubble);
    }
    const bubble = makeBubble(text);
    bubble.position.y = this.avatar.height + 0.6;
    this.group.add(bubble);
    this.bubble = bubble;
    this.bubbleLife = 5;
  }

  update(dt) {
    const before = this.group.position.clone();
    this.group.position.x = damp(this.group.position.x, this.target.x, 9, dt);
    this.group.position.z = damp(this.group.position.z, this.target.z, 9, dt);
    const moved = Math.hypot(this.group.position.x - before.x, this.group.position.z - before.z);
    this.speed = damp(this.speed, moved / Math.max(dt, 0.001), 6, dt);

    this.yaw += shortAngle(this.yaw, this.targetYaw) * Math.min(1, dt * 9);
    this.group.rotation.y = this.yaw;

    if (this.hitT > 0) {
      this.hitT -= dt;
      this.group.rotation.z = -0.95 * Math.sin((1 - Math.max(0, this.hitT) / 1.3) * Math.PI);
    } else {
      this.group.rotation.z = 0;
    }
    if (this.snowHatT > 0) {
      this.snowHatT -= dt;
      if (this.snowHatT <= 0) detachSnowmanHat(this.avatar);
    }

    this.animTimer = Math.max(0, this.animTimer - dt);
    if (this.danceUntil > 0) this.danceUntil -= dt;

    let anim;
    if (this.danceUntil > 0) anim = 'dance';
    else if (this.animTimer > 0) anim = this.anim;
    else anim = this.speed > 0.25 ? 'walk' : 'idle';

    animateAvatar(this.avatar, dt, {
      anim,
      moving: this.speed > 0.25,
      speed: this.speed,
      animT: 0.4,
    });
    updateCosmetics(this.avatar, dt, time);

    if (this.bubble) {
      this.bubbleLife -= dt;
      const target = this.bubbleLife > 0.6 ? 1 : 0;
      this.bubble.material.opacity = damp(this.bubble.material.opacity, target, 7, dt);
      if (this.bubbleLife <= 0) {
        this.group.remove(this.bubble);
        disposeSprite(this.bubble);
        this.bubble = null;
      }
    }
  }

  dispose() {
    if (this.bubble) disposeSprite(this.bubble);
    scene.remove(this.group);
    disposeAvatar(this.avatar);
    if (this.nameTag) disposeSprite(this.nameTag);
  }
}

/* ------------------------------------------------------------------ */
/* trees                                                               */
/* ------------------------------------------------------------------ */

const treePlots = new Map();
let myPlot = null;
let treeObstacles = [];

function loadLocalDesign() {
  try {
    const raw = localStorage.getItem(LOCAL_TREE_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw);
    if (!parsed || typeof parsed !== 'object') return null;
    return normalizeDesign(parsed);
  } catch (err) {
    return null;
  }
}

function saveLocalDesign(design) {
  try {
    localStorage.setItem(LOCAL_TREE_KEY, JSON.stringify(design));
  } catch (err) {}
}

function newTreeId() {
  if (window.crypto && crypto.randomUUID) return crypto.randomUUID();
  return 'tree-' + Math.random().toString(36).slice(2, 10);
}

function upsertTree(designRaw, { mine = false } = {}) {
  const design = normalizeDesign(designRaw);
  if (!design.id) design.id = newTreeId();
  const existing = treePlots.get(design.id);
  if (existing) {
    existing.design = design;
    existing.applyDesign(design);
    if (mine) myPlot = existing;
    return existing;
  }
  const plot = new TreePlot(design, { mine });
  plot.group.userData.plotId = design.id;
  plot.group.userData.isMine = mine;
  scene.add(plot.group);
  treePlots.set(design.id, plot);
  if (mine) myPlot = plot;
  layoutTrees();
  ui.setTrees(treePlots.size);
  return plot;
}

function layoutTrees() {
  const plots = [...treePlots.values()];
  const total = plots.length;
  plots.forEach((plot, index) => {
    const pos = plotPositionForId(plot.design.id, index, total);
    plot.placeAt(pos.x, pos.z, pos.rotation);
  });
  treeObstacles = plots.map((plot) => ({
    x: plot.group.position.x,
    z: plot.group.position.z,
    r: 0.75,
  }));
}

function initMyTree() {
  const local = loadLocalDesign();
  myTreeId = (local && local.id) || newTreeId();
  const design = local
    ? { ...local, id: myTreeId }
    : defaultDesign({ id: myTreeId, message: '메리 크리스마스! 🎄' });
  design.id = myTreeId;
  const plot = upsertTree(design, { mine: true });
  myPlot = plot;
  saveLocalDesign(design);
  ui.setDesign(design);
  return design;
}

function scheduleTreeBroadcast(design) {
  saveLocalDesign(design);
  if (net && net.connected) {
    clearTimeout(treeSaveTimer);
    treeSaveTimer = setTimeout(() => net.sendTree(design), 500);
  }
}

async function saveTreeToServer(design, { quiet = false } = {}) {
  try {
    const payload = {
      room,
      tree: {
        ...design,
        id: myTreeId,
        owner: design.owner || playerName,
        created: design.created || Date.now(),
      },
    };
    const res = await fetch('/api/trees', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(payload),
    });
    const data = await res.json();
    if (data.ok) {
      myTreeId = data.id;
      design.id = data.id;
      saveLocalDesign(design);
      if (!quiet) {
        ui.setTreeStatus('저장됐어요 ✓');
        ui.toast('트리를 저장했어요 🌟', { type: 'good' });
        audio.bell();
      }
      if (myPlot) myPlot.group.userData.plotId = data.id;
      return true;
    }
  } catch (err) {
    if (!quiet) ui.toast('저장에 실패했어요. 연결을 확인해 주세요.');
  }
  return false;
}

async function fetchTrees() {
  try {
    const res = await fetch(`/api/trees?room=${encodeURIComponent(room)}`);
    if (!res.ok) return;
    const data = await res.json();
    if (!data || !Array.isArray(data.trees)) return;
    for (const tree of data.trees) {
      if (!tree || !tree.id) continue;
      if (myPlot && tree.id === myPlot.design.id) continue;
      if (treePlots.has(tree.id)) continue;
      upsertTree(tree);
    }
    ui.setTrees(treePlots.size);
    focusRequestedTree();
  } catch (err) {}
}

async function fetchWishes() {
  try {
    const res = await fetch(`/api/wishes?room=${encodeURIComponent(room)}`);
    if (!res.ok) return;
    const data = await res.json();
    if (data && Array.isArray(data.wishes)) {
      wishNotes.setWishes(data.wishes);
      ui.renderWishes(data.wishes);
    }
  } catch (err) {}
}

function focusRequestedTree() {
  if (!treeParam) return;
  const plot = treePlots.get(treeParam);
  if (!plot) {
    fetch(`/api/tree/${encodeURIComponent(treeParam)}`)
      .then((res) => (res.ok ? res.json() : null))
      .then((data) => {
        if (data && data.tree) {
          upsertTree(data.tree);
          focusRequestedTree();
          ui.setTrees(treePlots.size);
        }
      })
      .catch(() => {});
    return;
  }
  if (focusedTreeId === treeParam) return;
  focusedTreeId = treeParam;
  rig.setFocus(new THREE.Vector3(plot.group.position.x, 2.2, plot.group.position.z));
  const angle = Math.atan2(plot.group.position.z, plot.group.position.x);
  rig.setOrbit(Math.PI / 2 - angle, 0.2, 7);
  ui.showTreeCard({
    owner: plot.design.owner,
    message: plot.design.message,
    mine: plot === myPlot,
  });
}

/* ------------------------------------------------------------------ */
/* snowballs                                                           */
/* ------------------------------------------------------------------ */

const snowballs = [];
const snowballGeo = new THREE.SphereGeometry(0.13, 8, 6);
const snowballMat = new THREE.MeshStandardMaterial({
  color: '#ffffff',
  roughness: 0.85,
  emissive: '#dbeaff',
  emissiveIntensity: 0.18,
});

const bigSnowballs = [];
const bigBallGeo = new THREE.SphereGeometry(1, 14, 12);
const bigBallMat = new THREE.MeshStandardMaterial({
  color: '#f9fcff',
  roughness: 0.9,
  emissive: '#cfe4ff',
  emissiveIntensity: 0.1,
});

function spawnSnowball({ x, y, z, dx, dz, power = 1, mine = false }) {
  const mesh = new THREE.Mesh(snowballGeo, snowballMat);
  mesh.position.set(x, y, z);
  mesh.castShadow = true;
  scene.add(mesh);
  snowballs.push({
    mesh,
    vx: dx * 7.5 * power,
    vy: 4.6 * power,
    vz: dz * 7.5 * power,
    life: 3,
    mine,
  });
}

function spawnBigSnowball({ x, z, dx, dz, size, mine }) {
  const mesh = new THREE.Mesh(bigBallGeo, bigBallMat);
  mesh.scale.setScalar(size * 0.5);
  mesh.position.set(x, size * 0.5, z);
  mesh.castShadow = true;
  scene.add(mesh);
  bigSnowballs.push({
    mesh,
    x,
    z,
    vx: dx * (7 - size * 1.4),
    vz: dz * (7 - size * 1.4),
    radius: size * 0.5,
    life: 4,
    hit: new Set(),
    mine,
  });
}

function targetsNear(x, z, radius) {
  const targets = [];
  for (const npc of npcs) {
    if (npc.knockState !== 'up') continue;
    if (Math.hypot(npc.group.position.x - x, npc.group.position.z - z) < radius) {
      targets.push({ type: 'npc', npc });
    }
  }
  for (const remote of remotePlayers.values()) {
    if (Math.hypot(remote.group.position.x - x, remote.group.position.z - z) < radius) {
      targets.push({ type: 'remote', remote });
    }
  }
  if (entered && Math.hypot(player.position.x - x, player.position.z - z) < radius) {
    targets.push({ type: 'me' });
  }
  return targets;
}

function hitTarget(target, power = 0.6) {
  if (target.type === 'npc') {
    if (target.npc.knock()) {
      puffs.burst(target.npc.group.position.x, 1.1, target.npc.group.position.z, {
        count: 26,
        color: '#ffffff',
        speed: 2.6,
        life: 0.9,
        size: 0.16,
      });
      audio.snowHit();
    }
  } else if (target.type === 'remote') {
    target.remote.hit(power);
    if (net && net.connected) net.sendHit(target.remote.id, power);
  } else if (target.type === 'me') {
    player.hit(power);
  }
}

function updateSnowballs(dt) {
  for (let i = snowballs.length - 1; i >= 0; i--) {
    const s = snowballs[i];
    s.vy -= 14 * dt;
    s.mesh.position.x += s.vx * dt;
    s.mesh.position.y += s.vy * dt;
    s.mesh.position.z += s.vz * dt;
    s.mesh.rotation.x += dt * 6;
    s.mesh.rotation.z += dt * 4;
    s.life -= dt;

    let consumed = false;
    if (s.mesh.position.y < 2.1) {
      const targets = targetsNear(s.mesh.position.x, s.mesh.position.z, 0.75);
      for (const target of targets) {
        // do not hit yourself with your own throw
        if (target.type === 'me' && s.mine) continue;
        hitTarget(target, 0.6);
        consumed = true;
        break;
      }
    }

    if (consumed || s.mesh.position.y <= 0.1 || s.life <= 0) {
      if (!consumed && s.mesh.position.y <= 0.1) {
        const d = camera.position.distanceTo(s.mesh.position);
        if (d < 22) audio.snowHit();
        puffs.burst(s.mesh.position.x, 0.1, s.mesh.position.z, {
          count: 10,
          color: '#ffffff',
          speed: 1.4,
          life: 0.5,
          size: 0.1,
        });
      }
      scene.remove(s.mesh);
      snowballs.splice(i, 1);
    }
  }

  for (let i = bigSnowballs.length - 1; i >= 0; i--) {
    const b = bigSnowballs[i];
    b.life -= dt;
    b.x += b.vx * dt;
    b.z += b.vz * dt;
    b.vx *= 0.99;
    b.vz *= 0.99;
    b.mesh.position.set(b.x, b.radius, b.z);
    b.mesh.rotation.x += Math.abs(b.vx) * dt * 1.4;
    b.mesh.rotation.z += Math.abs(b.vz) * dt * 1.4;

    let consumed = false;
    const targets = targetsNear(b.x, b.z, b.radius + 0.55);
    for (const target of targets) {
      if (target.type === 'me' && b.mine) continue;
      hitTarget(target, 0.9);
      consumed = true;
      break;
    }
    if (consumed || b.life <= 0 || Math.hypot(b.x, b.z) > 16) {
      puffs.burst(b.x, b.radius, b.z, {
        count: 30,
        color: '#ffffff',
        speed: 3.2,
        life: 0.9,
        size: 0.2,
      });
      audio.snowHit();
      scene.remove(b.mesh);
      bigSnowballs.splice(i, 1);
    }
  }
}

/* ------------------------------------------------------------------ */
/* trees near / interactions                                          */
/* ------------------------------------------------------------------ */

function checkNearbyTrees(dt) {
  if (riding) return;
  lastNearCheck -= dt;
  if (lastNearCheck > 0) return;
  lastNearCheck = 0.25;
  let nearest = null;
  let nearestDist = Infinity;
  for (const plot of treePlots.values()) {
    const dx = plot.group.position.x - player.position.x;
    const dz = plot.group.position.z - player.position.z;
    const dist = Math.hypot(dx, dz);
    plot.setMessageVisible(dist < 3.6);
    if (dist < nearestDist) {
      nearestDist = dist;
      nearest = plot;
    }
  }
  if (nearest && nearestDist < 2.6 && nearest !== myPlot && !ui.decorateMode) {
    const card = document.getElementById('treeCard');
    if (card && card.classList.contains('hidden')) {
      ui.showTreeCard({ owner: nearest.design.owner, message: nearest.design.message });
    }
  }
}

/* ------------------------------------------------------------------ */
/* UI wiring                                                           */
/* ------------------------------------------------------------------ */

player = new Player({
  costume: localStorage.getItem(LOCAL_COSTUME_KEY) || 'snowman',
  name: localStorage.getItem(LOCAL_NAME_KEY) || '',
});

try {
  const saved = JSON.parse(localStorage.getItem(LOCAL_COSMETICS_KEY) || '[]');
  if (Array.isArray(saved)) saved.forEach((id) => player.cosmetics.add(id));
  for (const id of player.cosmetics) applyCosmetic(player.avatar, id);
} catch (err) {}

ui = new PlazaUI({
  onEnter: ({ name, room: newRoom, costume }) => enterPlaza({ name, room: newRoom, costume }),
  onPreviewCostume: (id) => player.setCostume(id),
  onCostume: (id) => {
    player.setCostume(id);
    localStorage.setItem(LOCAL_COSTUME_KEY, id);
    ui.setCostume(id);
    if (net && net.connected) {
      net.sendMove(player.position.x, player.position.z, player.yaw, 'idle', id);
      net.updateHello({ costume: id });
    }
  },
  onGesture: (gesture) => doGesture(gesture),
  onVolume: (bus, value) => {
    audio.setVolume(bus, value);
    localStorage.setItem('xmasplaza.vol.' + bus, String(value));
  },
  onCarol: (id) => {
    if (id) {
      audio.playCarol(id);
      ui.setCarol(id);
    } else {
      audio.stopCarol();
      ui.setCarol(null);
    }
  },
  onTreeDesignChange: (design, opts) => {
    if (myPlot) myPlot.applyDesign(design);
    ui.setDecorateMode(true);
    if (!opts.silent) ui.setTreeStatus('자동 저장 중…');
    scheduleTreeBroadcast(design);
    if (!opts.silent) scheduleServerSave(design);
  },
  onTreeCommit: (design) => {
    if (!design) return;
    saveTreeToServer({ ...design, owner: design.owner || playerName }, { quiet: true });
  },
  onTreeSave: (design) => {
    if (!design) return;
    saveTreeToServer({ ...design, owner: design.owner || playerName });
  },
  onShare: () => shareLink(),
  onShareTree: () => shareTreeLink(),
  onPanelOpen: (name) => {
    audio.click();
    if (name === 'tree') enterDecorateMode();
    if (name === 'costume') ui.setNickname(playerName);
    if (name === 'wish') {
      ui.renderWishes(wishNotes.wishes);
    }
    if (name === 'advent') renderAdvent();
    rig.keys.clear();
  },
  onPanelClose: (name) => {
    if (name === 'tree' && ui.decorateMode) exitDecorateMode();
  },
  onCloseDecorate: () => exitDecorateMode(),
  onDecorateOwnTree: () => {
    ui.hideTreeCard();
    ui.open('tree');
  },
  onSound: (name) => {
    if (name === 'click') audio.click();
    if (name === 'bell') audio.bell();
  },
  onJoystick: ({ x, y }) => {
    rig.joystick.x = x;
    rig.joystick.y = y;
  },
  onSummonBots: () => {
    const active = bots.toggle();
    ui.setSummonActive(active);
    ui.toast(active ? '테스트용 눈사람 100명이 모였어요!' : '테스트 눈사람을 돌려보냈어요', {
      duration: 2400,
    });
    if (active) audio.celebrate();
    updateGauge();
  },
  onWishSend: (text) => sendWish(text),
  onRename: (rawName) => renamePlayer(rawName),
  onAdventOpen: (day) => openAdventDay(day),
  onAdventPick: (item) => {
    ui.setOrnament(item);
    ui.open('tree');
    ui.toast(`🎁 ${item.name} 오너먼트를 골랐어요. 트리에 달아 보세요!`, { duration: 3000 });
  },
  onPhoto: () => takePhoto(),
  onLighting: () => toggleLighting(),
  onContext: () => runContextAction(),
  onRideExit: () => exitSleigh(),
});

ui.init();
ui.setRoom(room);
ui.setCostume(player.costume);
ui.setConnection('connecting');
ui.setLoadingText('광장을 짓는 중…');
ui.setGauge({ count: 0, need: WISH_NEED, state: 'idle' });

sleigh.show(true);
world.obstacles.push({ x: cafe.worldPos.x, z: cafe.worldPos.z, r: 1.7 });

['master', 'ambient', 'music', 'sfx'].forEach((bus) => {
  const saved = localStorage.getItem('xmasplaza.vol.' + bus);
  if (saved != null) {
    const value = clamp(parseFloat(saved), 0, 1);
    audio.volumes[bus] = value;
    const input = document.getElementById('vol-' + bus);
    const out = document.getElementById('out-' + bus);
    if (input) input.value = String(Math.round(value * 100));
    if (out) out.textContent = Math.round(value * 100) + '%';
  }
});

function displayCosmeticBadges() {
  if (!player.cosmetics.size) return;
  const names = [...player.cosmetics].map((id) => {
    const reward = GIFT_REWARDS.find((r) => r.id === id);
    return reward ? reward.emoji : '🎁';
  });
  setTimeout(() => ui.toast(`소지한 코스튬: ${names.join(' ')}`, { duration: 3200 }), 2200);
}

/* ------------------------------------------------------------------ */
/* network                                                             */
/* ------------------------------------------------------------------ */

const remotePlayers = new Map();

net = new Network({
  onStatus: (status) => ui.setConnection(status),
  onWelcome: (msg) => {
    ui.setPeople(msg.count || 1);
    for (const p of msg.players || []) addRemote(p);
    for (const tree of msg.trees || []) {
      if (!tree || !tree.id) continue;
      if (myPlot && tree.id === myPlot.design.id) continue;
      upsertTree(tree);
    }
    if (Array.isArray(msg.wishes)) {
      wishNotes.setWishes(msg.wishes);
      ui.renderWishes(msg.wishes);
    }
    ui.setTrees(treePlots.size);
    if (msg.count > 1) ui.toast(`${msg.count}명이 광장에 있어요`);
  },
  onJoin: (p, count) => {
    addRemote(p);
    ui.setPeople(count || remotePlayers.size + 1);
    if (entered) ui.toast(`${p.name}님이 들어왔어요 👋`, { duration: 2000 });
  },
  onLeave: (id, count) => {
    removeRemote(id);
    ui.setPeople(count != null ? count : remotePlayers.size + 1);
  },
  onState: (msg) => {
    const remote = remotePlayers.get(msg.id);
    if (remote) remote.applyState(msg);
  },
  onSay: (msg) => {
    const remote = remotePlayers.get(msg.id);
    if (remote) remote.say(msg.text);
  },
  onThrow: (msg) => {
    spawnSnowball({
      x: msg.x,
      y: 1.2,
      z: msg.z,
      dx: msg.dx,
      dz: msg.dz,
      power: msg.power || 0.8,
      mine: false,
    });
    audio.throwSnowball();
  },
  onHit: (msg) => {
    if (net && msg.id === net.id) {
      player.hit(msg.power || 0.6);
      return;
    }
    const remote = remotePlayers.get(msg.id);
    if (remote) remote.hit(msg.power || 0.6);
  },
  onPlayerRenamed: (id, name) => {
    if (!name) return;
    if (net && id === net.id) {
      // Server's canonical name (also catches a rename made from another tab).
      playerName = name;
      player.setName(name);
      localStorage.setItem(LOCAL_NAME_KEY, name);
      ui.setNickname(name);
      return;
    }
    const remote = remotePlayers.get(id);
    if (remote) remote.setName(name);
  },
  onDance: (msg) => triggerGroupDance(msg.x, msg.z),
  onWish: (wish) => {
    if (!wish) return;
    wishNotes.addWish(wish);
    ui.renderWishes(wishNotes.wishes);
    if (entered) ui.toast('💌 새로운 소원이 트리에 달렸어요', { duration: 2600 });
    audio.bell();
  },
  onTree: (tree) => {
    if (!tree || !tree.id) return;
    if (myPlot && tree.id === myPlot.design.id) return;
    upsertTree(tree);
    ui.setTrees(treePlots.size);
  },
  onTreeSaved: (tree) => {
    if (tree && tree.id === myTreeId) ui.setTreeStatus('저장됐어요 ✓');
  },
  onError: (msg) => {
    if (msg.code === 'room_full') ui.toast('이 광장은 가득 찼어요. 다른 방 이름으로 들어와 주세요.');
  },
});

function addRemote(data) {
  if (!data || !data.id || remotePlayers.has(data.id)) return;
  const remote = new RemotePlayer(data.id, data);
  remotePlayers.set(data.id, remote);
  ui.setPeople(remotePlayers.size + 1);
}

function removeRemote(id) {
  const remote = remotePlayers.get(id);
  if (!remote) return;
  remote.dispose();
  remotePlayers.delete(id);
}

function sendState(anim) {
  if (!entered || !net || !net.connected) return;
  net.sendMove(player.position.x, player.position.z, player.yaw, anim || player.anim, player.costume);
}

/* ------------------------------------------------------------------ */
/* entry / flow                                                        */
/* ------------------------------------------------------------------ */

function enterPlaza({ name, room: newRoom, costume }) {
  playerName = name;
  player.setName(name);
  player.setCostume(costume);
  localStorage.setItem(LOCAL_NAME_KEY, name);
  localStorage.setItem(LOCAL_COSTUME_KEY, costume);
  ui.setCostume(costume);
  ui.setNickname(name);
  ui.hideEntry();

  audio.init().then(() => {
    audio.playCarol('jingle');
    ui.setCarol('jingle');
  });

  entered = true;
  if (newRoom !== room) {
    const url = new URL(location.href);
    url.searchParams.set('room', newRoom);
    location.href = url.toString();
    return;
  }

  net.connect({ room, name, costume, treeId: myTreeId });
  ui.hint('바닥을 <b>클릭</b>하면 걸어가요 · <b>1~4</b> 제스처 · <b>5</b> 눈덩이 · <b>드래그</b>로 시점', 9000);
  setTimeout(() => {
    if (entered) ui.hint('가까이 가면 눈사람들이 인사해요 ☃️ · 대왕 트리에 소원 쪽지를 달아 보세요', 6000);
  }, 10000);
  setTimeout(() => announceLighting(), 2500);
}

/** 1~16자, 공백 없는 닉네임으로 정리한다(서버 cleanName과 같은 규칙). */
function cleanNickname(raw) {
  return String(raw || '')
    .replace(/[\u0000-\u001f\u007f]/g, '')
    .replace(/\s+/g, '')
    .slice(0, 16);
}

/** 광장 안에서 닉네임을 바꾸고, 내 이름표·저장값·서버에 모두 반영한다. */
function renamePlayer(rawName) {
  if (!entered) {
    ui.toast('광장에 들어간 뒤에 닉네임을 바꿀 수 있어요.');
    return false;
  }
  const name = cleanNickname(rawName);
  if (!name) {
    ui.toast('닉네임을 1~16자로 입력해 주세요. (공백은 쓸 수 없어요)');
    return false;
  }
  if (name === playerName) {
    ui.toast('지금 쓰고 있는 닉네임이에요.');
    ui.setNickname(name);
    return false;
  }

  playerName = name;
  player.setName(name);
  localStorage.setItem(LOCAL_NAME_KEY, name);
  ui.setNickname(name);
  if (net && net.connected) net.sendRename(name);
  ui.toast(`닉네임을 "${name}"(으)로 바꿨어요 ✏️`, { type: 'good' });
  audio.bell();
  return true;
}

function doGesture(gesture) {
  if (!entered) return;
  if (gesture === 'wave') player.wave();
  else if (gesture === 'dance') player.dance();
  else if (gesture === 'throw') player.throwSnowball();
  else if (gesture === 'jump') player.jump();
  else if (gesture === 'snowball') player.toggleSnowball();
  else if (gesture === 'sleigh') toggleSleigh();
  sendState(player.anim);
}

async function shareLink() {
  const url = new URL(location.href);
  url.searchParams.set('room', room);
  url.hash = '';
  const text = `${playerName ? playerName + '님의 ' : ''}산타 광장에 놀러 오세요 🎄`;
  await copyOrShare(url.toString(), text);
  bindShareToast();
}

async function shareTreeLink() {
  if (!myTreeId) {
    ui.toast('먼저 트리를 저장해 주세요.');
    return;
  }
  await saveTreeToServer({ ...(ui.getDesign() || {}), owner: playerName }, { quiet: true });
  const url = new URL(location.href);
  url.searchParams.set('room', room);
  url.searchParams.set('tree', myTreeId);
  await copyOrShare(url.toString(), '내 크리스마스 트리 구경하러 와요 🎄');
  ui.toast('트리 링크를 복사했어요 🔗', { type: 'good' });
}

async function copyOrShare(url, text) {
  try {
    if (navigator.share) {
      await navigator.share({ title: '산타 광장', text, url });
      return;
    }
  } catch (err) {
    if (err && err.name === 'AbortError') return;
  }
  try {
    await navigator.clipboard.writeText(url);
  } catch (err) {
    ui.toast(url, { duration: 5000 });
  }
}

function bindShareToast() {}

function scheduleServerSave(design) {
  clearTimeout(scheduleServerSave._timer);
  scheduleServerSave._timer = setTimeout(() => {
    if (!entered) return;
    saveTreeToServer(design, { quiet: true });
  }, 3000);
}

/* ------------------------------------------------------------------ */
/* decorate mode                                                       */
/* ------------------------------------------------------------------ */

function enterDecorateMode() {
  if (!myPlot) return;
  ui.setDecorateMode(true);
  myPlot.setMarkersVisible(true);
  rig.setFocus(new THREE.Vector3(myPlot.group.position.x, 1.95, myPlot.group.position.z));
  const angle = Math.atan2(myPlot.group.position.z, myPlot.group.position.x);
  rig.setOrbit(Math.PI / 2 - angle, 0.2, 7.4);
  ui.hint('트리의 점선 동그라미를 눌러 장식을 달아 보세요', 5000);
}

function exitDecorateMode() {
  ui.setDecorateMode(false);
  if (myPlot) myPlot.setMarkersVisible(false);
  rig.setFocus(null);
  ui.closePanels();
  ui.hideHint();
}

/* ------------------------------------------------------------------ */
/* picking                                                             */
/* ------------------------------------------------------------------ */

const bigTreeMeshes = [];
world.bigTree.traverse((o) => o.isMesh && bigTreeMeshes.push(o));

let contextType = null;

function handleTap(clientX, clientY) {
  if (!entered || photoMode) return;
  const ray = rig.getRaycaster(clientX, clientY);

  // decoration slots
  if (myPlot && myPlot.markersGroup.visible) {
    const markerHits = ray.intersectObjects(myPlot.markers, false);
    if (markerHits.length) {
      const slot = myPlot.hitSlot(markerHits[0].object);
      if (slot != null) toggleOrnament(slot);
      return;
    }
  }

  // gifts
  const gift = gifts.pick(ray);
  if (gift) {
    const dist = Math.hypot(gift.group.position.x - player.position.x, gift.group.position.z - player.position.z);
    if (dist < 3.2) openGift(gift);
    else ui.toast('선물에 조금 더 가까이 가세요 🎁');
    return;
  }

  // wish notes on the great tree
  const wish = wishNotes.pick(ray);
  if (wish) {
    ui.open('wish');
    ui.toast(`💌 ${wish.text}`, { duration: 4200 });
    return;
  }

  // trees
  const groups = [...treePlots.values()].map((p) => p.group);
  if (groups.length) {
    const hits = ray.intersectObjects(groups, true);
    if (hits.length) {
      let node = hits[0].object;
      while (node && !node.userData.plotId) node = node.parent;
      if (node && node.userData.plotId) {
        const plot = treePlots.get(node.userData.plotId);
        if (plot && node.userData.isMine) {
          ui.open('tree');
          return;
        }
        if (plot) {
          ui.showTreeCard({ owner: plot.design.owner, message: plot.design.message });
          rig.setFocus(new THREE.Vector3(plot.group.position.x, 2.1, plot.group.position.z));
          return;
        }
      }
    }
  }

  // the great tree → wish notes
  const treeHits = ray.intersectObjects(bigTreeMeshes, false);
  if (treeHits.length && treeHits[0].distance < 26) {
    ui.open('wish');
    return;
  }

  // ground → walk
  const point = rig.pointerToGround(clientX, clientY, new THREE.Vector3());
  if (point) {
    const dist = Math.hypot(point.x, point.z);
    if (dist > world.walkRadius) {
      const k = world.walkRadius / dist;
      point.x *= k;
      point.z *= k;
    }
    player.destination = new THREE.Vector3(point.x, 0, point.z);
    if (!ui.decorateMode) rig.setFocus(null);
    ui.hideTreeCard();
  }
}

rig.onTap = handleTap;

function toggleOrnament(slot) {
  if (!myPlot) return;
  const design = ui.getDesign() || myPlot.design;
  const ornaments = [...design.ornaments];
  const index = ornaments.findIndex((o) => o.slot === slot);
  if (index >= 0) {
    ornaments.splice(index, 1);
    audio.click();
  } else {
    const picked = ui.getOrnament();
    ornaments.push({ slot, kind: picked.kind, color: picked.color });
    audio.bell();
  }
  ui.design = { ...design, ornaments };
  myPlot.applyDesign(ui.design);
  ui.syncTreePanel();
  saveLocalDesign(ui.design);
  scheduleTreeBroadcast(ui.design);
  scheduleServerSave(ui.design);
}

/* ------------------------------------------------------------------ */
/* gifts                                                               */
/* ------------------------------------------------------------------ */

function openGift(gift) {
  const reward = gifts.open(gift);
  if (!reward) return;
  player.addCosmetic(reward.id);
  puffs.burst(gift.group.position.x, 0.9, gift.group.position.z, {
    count: 34,
    colors: ['#ffd479', '#ff8a8a', '#9be7ff', '#ffffff'],
    speed: 3.2,
    life: 1.1,
    size: 0.18,
  });
  audio.celebrate();
  ui.toast(`🎁 ${reward.name} 획득! 지금 바로 착용했어요 ${reward.emoji}`, {
    type: 'good',
    duration: 3600,
  });
}


/* ------------------------------------------------------------------ */
/* wish notes                                                          */
/* ------------------------------------------------------------------ */

function sendWish(text) {
  const clean = String(text || '').trim().slice(0, 80);
  if (!clean) return;
  if (net && net.connected) {
    net.sendWish(clean);
  } else {
    const wish = { id: 'local-' + Date.now(), text: clean, at: Date.now() };
    wishNotes.addWish(wish);
    ui.renderWishes(wishNotes.wishes);
    fetch('/api/wishes', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ room, text: clean }),
    }).catch(() => {});
  }
  audio.bell();
  ui.toast('💌 소원 쪽지를 달았어요', { type: 'good' });
  puffs.burst(player.position.x, 2.2, player.position.z, {
    count: 18,
    colors: ['#ffe9b0', '#ffffff', '#ffd0d8'],
    speed: 1.6,
    life: 0.9,
    size: 0.14,
  });
}

/* ------------------------------------------------------------------ */
/* group dance                                                         */
/* ------------------------------------------------------------------ */

function triggerGroupDance(x, z) {
  let joined = 0;
  for (const npc of npcs) {
    if (npc.knockState !== 'up') continue;
    if (Math.hypot(npc.group.position.x - x, npc.group.position.z - z) < 8) {
      npc.joinDance(4.5);
      joined++;
    }
  }
  for (const remote of remotePlayers.values()) {
    if (Math.hypot(remote.group.position.x - x, remote.group.position.z - z) < 8) {
      remote.joinDance(4.5);
      joined++;
    }
  }
  if (joined > 0 && entered) {
    ui.toast(`🎵 단체 댄스! ${joined}명이 함께 춤춰요`, { duration: 2600 });
  }
}

/* ------------------------------------------------------------------ */
/* the great tree: 100 wishes + lighting                              */
/* ------------------------------------------------------------------ */

const treeEvent = { state: 'idle', t: 0, charge: 0, shake: 0, autoDone: false };
const lighting = { reveal: 1, on: true, animating: 0, target: 1 };

const FORTUNES = [
  '💰 금전운 상승! 생각지 못한 곳에서 기쁜 소식이 찾아옵니다',
  '🍀 대길! 오늘 빌었던 소원이 현실로 이어집니다',
  '✨ 귀인의 기운이 함께해요. 먼저 건네는 인사가 행운을 부릅니다',
  '🚀 막혀 있던 일이 술술 풀립니다. 오늘의 결단이 1년을 바꿔요',
  '💖 마음이 따뜻해지는 인연이 찾아옵니다. 그 사람이 올해의 귀인이에요',
  '🎄 트리가 쓰러질 만큼 큰 행운이 왔어요. 오늘의 감사를 잊지 마세요',
];

function countNearTree() {
  let count = 0;
  const inside = (x, z) => Math.hypot(x, z) <= TREE_ZONE;
  if (entered && inside(player.position.x, player.position.z) && !riding) count++;
  for (const remote of remotePlayers.values()) {
    if (inside(remote.group.position.x, remote.group.position.z)) count++;
  }
  for (const npc of npcs) {
    if (npc.knockState === 'up' && inside(npc.group.position.x, npc.group.position.z)) count++;
  }
  count += bots.nearCount(TREE_ZONE);
  return count;
}

function updateGauge(force = false) {
  const count = countNearTree();
  ui.setGauge({
    count,
    need: WISH_NEED,
    charge: treeEvent.charge,
    state: treeEvent.state,
    extra: lightingCountdown(),
  });
  if (treeEvent.state === 'idle' && (count >= WISH_NEED || force)) startWishEvent();
  return count;
}

function startWishEvent() {
  if (treeEvent.state !== 'idle') return;
  treeEvent.state = 'charging';
  treeEvent.t = 0;
  treeEvent.charge = 0;
  ui.toast('✨ 100명의 소원이 모이고 있어요!', { duration: 2800 });
  audio.warning();
  if (navigator.vibrate) navigator.vibrate(60);
}

function updateTreeEvent(dt) {
  const e = treeEvent;
  const tree = world.bigTree;
  if (e.shake > 0) e.shake = Math.max(0, e.shake - dt);

  if (e.state === 'charging') {
    e.t += dt;
    e.charge = Math.min(1, e.charge + dt / 3.2);
    if (Math.floor(e.t * 2) !== Math.floor((e.t - dt) * 2)) audio.warning();
    if (e.charge >= 1) {
      e.state = 'falling';
      e.t = 0;
      e.shake = 1.5;
      audio.treeFall();
      if (navigator.vibrate) navigator.vibrate([180, 90, 260]);
      ui.toast('쿠우우웅—! 대왕 트리가 쓰러져요! 🎄💥', { duration: 3200 });
      spawnTreeChaos();
    }
  } else if (e.state === 'falling') {
    e.t += dt;
    const k = Math.min(1, e.t / 1.3);
    const ease = k * k * (0.6 + 0.4 * k);
    tree.rotation.z = -1.45 * ease;
    tree.position.y = -0.3 * ease;
    if (k >= 1) {
      e.state = 'down';
      e.t = 0;
      grantWishBonus();
      gifts.drop(8, { x: 0, z: 0 });
      const fortune = FORTUNES[Math.floor(Math.random() * FORTUNES.length)];
      ui.showBlessing(fortune);
      ui.toast('🎉 100명의 기운이 모여 소원이 성취됐어요!', {
        type: 'good',
        duration: 5200,
      });
      puffs.burst(0, 4, 0, {
        count: 80,
        colors: ['#ffd479', '#fff6d0', '#ffb347', '#ffffff'],
        speed: 7,
        life: 1.8,
        size: 0.28,
        gravity: 5,
        up: 4,
      });
      audio.celebrate();
    }
  } else if (e.state === 'down') {
    e.t += dt;
    if (e.t > 2.6) {
      e.state = 'sinking';
      e.t = 0;
      audio.magic();
    }
  } else if (e.state === 'sinking') {
    e.t += dt;
    const k = Math.min(1, e.t / 1.4);
    tree.position.y = -0.3 - k * 15;
    if (k >= 1) {
      e.state = 'gone';
      e.t = 0;
      tree.visible = false;
    }
  } else if (e.state === 'gone') {
    e.t += dt;
    if (e.t > 8) {
      e.state = 'rising';
      e.t = 0;
      tree.visible = true;
      tree.position.y = -15;
      audio.magicRise();
    }
  } else if (e.state === 'rising') {
    e.t += dt;
    const k = Math.min(1, e.t / 2.4);
    const ease = 1 - Math.pow(1 - k, 2.2);
    tree.position.y = -15 * (1 - ease);
    tree.rotation.z = -1.45 * (1 - ease);
    if (Math.random() < dt * 8) {
      puffs.burst((Math.random() - 0.5) * 6, 1 + Math.random() * 8, (Math.random() - 0.5) * 6, {
        count: 8,
        colors: ['#ffe9b0', '#ffffff'],
        speed: 1.2,
        life: 1,
        size: 0.16,
      });
    }
    if (k >= 1) {
      tree.position.y = 0;
      tree.rotation.z = 0;
      e.state = 'idle';
      e.charge = 0;
      e.t = 0;
      ui.toast('🌟 대왕 트리가 다시 반짝이며 솟아올랐어요!', { duration: 3200 });
      runLightingCeremony();
    }
  }
}

function spawnTreeChaos() {
  for (let i = 0; i < 6; i++) {
    const a = (i / 6) * Math.PI * 2;
    puffs.burst(Math.cos(a) * 6, 9, Math.sin(a) * 6, {
      count: 30,
      colors: ['#ffd479', '#ffffff', '#ff8a8a', '#9be7ff'],
      speed: 5,
      life: 1.6,
      size: 0.24,
      gravity: 4,
      up: 3,
    });
  }
  for (let i = 0; i < 8; i++) {
    gifts.drop(1);
  }
}

function grantWishBonus() {
  player.addCosmetic('sparkle-aura');
  player.addCosmetic('golden-hat');
  applyLightingOn();
}

/* ---- lighting ---- */
function applyLightingOn() {
  world.setReveal(1);
  world.starLight.intensity = 42;
  world.starMesh.visible = true;
  lighting.on = true;
  lighting.reveal = 1;
}

function runLightingCeremony() {
  lighting.animating = 1;
  lighting.reveal = 0;
  world.setReveal(0);
  world.starLight.intensity = 0;
  lighting.on = true;
  ui.toast('✨ 대왕 트리 점등식! 하나, 둘, 셋—', { duration: 2600 });
  audio.magicRise();
  if (navigator.vibrate) navigator.vibrate([40, 60, 40, 60, 120]);
}

function updateLighting(dt) {
  if (!lighting.animating) return;
  lighting.reveal = Math.min(1, lighting.reveal + dt / 2.6);
  world.setReveal(lighting.reveal);
  world.starLight.intensity = 42 * Math.min(1, lighting.reveal * 1.6);
  world.garland.material.emissiveIntensity = 0.3 + lighting.reveal * 0.6;
  if (Math.random() < dt * 14) {
    puffs.burst((Math.random() - 0.5) * 8, 3 + Math.random() * 9, (Math.random() - 0.5) * 8, {
      count: 6,
      colors: ['#ffe9b0', '#ffffff', '#ffd479'],
      speed: 1.1,
      life: 0.9,
      size: 0.14,
    });
  }
  if (lighting.reveal >= 1) {
    lighting.animating = 0;
    ui.toast('🌟 대왕 트리에 불이 들어왔어요!', { duration: 2600 });
  }
}

function toggleLighting() {
  if (lighting.animating) return;
  if (lighting.on) {
    lighting.on = false;
    world.setReveal(0);
    world.starLight.intensity = 0;
    ui.toast('대왕 트리 불을 잠시 껐어요. ✨ 다시 누르면 점등식이 시작돼요');
    audio.click();
  } else {
    runLightingCeremony();
  }
}

function lightingCountdown() {
  const now = new Date();
  const kst = new Date(now.getTime() + 9 * 3600 * 1000);
  const h = kst.getUTCHours();
  const m = kst.getUTCMinutes();
  let minutes = (18 - h) * 60 - m;
  if (minutes <= 0) minutes += 24 * 60;
  return `점등식 ${Math.floor(minutes / 60)}:${String(minutes % 60).padStart(2, '0')} 전`;
}

function announceLighting() {
  ui.toast('✨ 매일 18시, 대왕 트리 점등식이 열려요', { duration: 3200 });
}

function checkAutoLighting() {
  if (!entered) return;
  const kst = new Date(Date.now() + 9 * 3600 * 1000);
  const h = kst.getUTCHours();
  const m = kst.getUTCMinutes();
  const dayKey = kst.toISOString().slice(0, 10);
  if (h === 18 && m < 5) {
    if (localStorage.getItem(LOCAL_LIGHT_KEY) !== dayKey) {
      localStorage.setItem(LOCAL_LIGHT_KEY, dayKey);
      runLightingCeremony();
    }
  }
}

/* ------------------------------------------------------------------ */
/* sleigh                                                              */
/* ------------------------------------------------------------------ */

const seatWorld = new THREE.Vector3();

function toggleSleigh() {
  if (riding) exitSleigh();
  else rideSleigh();
}

function rideSleigh() {
  if (riding) return;
  riding = true;
  if (player.rolling) player.toggleSnowball();
  player.destination = null;
  if (player.nameTag) player.nameTag.visible = false;
  ui.setRiding(true);
  rig.setFocus(new THREE.Vector3(0, 4, 0));
  rig.setOrbit(rig.yaw, 0.55, 18);
  ui.toast('🛷 산타 썰매에 올라탔어요! 광장을 내려다보세요', { duration: 3000 });
  audio.jump();
  sleigh.show(true);
}

function exitSleigh() {
  if (!riding) return;
  riding = false;
  if (player.nameTag) player.nameTag.visible = true;
  const x = player.position.x;
  const z = player.position.z;
  const radius = Math.hypot(x, z) || 1;
  const limit = Math.min(radius, 13.5);
  player.group.position.set((x / radius) * limit, 0, (z / radius) * limit);
  player.group.rotation.z = 0;
  rig.setFocus(null);
  rig.setOrbit(rig.yaw, 0.24, 8);
  ui.setRiding(false);
  ui.toast('🛷 광장으로 내려왔어요');
}

function updateSleigh(dt) {
  sleigh.update(dt, time);
  if (riding) {
    sleigh.getSeatWorld(seatWorld);
    player.group.position.copy(seatWorld);
    player.group.position.y += 0.25;
    player.group.rotation.y = sleigh.group.rotation.y;
    player.group.rotation.x = 0;
    if (rig.focusPoint) rig.focusPoint.set(seatWorld.x, seatWorld.y + 1, seatWorld.z);
    animateAvatar(player.avatar, dt, { anim: 'idle', moving: false, speed: 0 });
    updateCosmetics(player.avatar, dt, time);
  }
}

/* ------------------------------------------------------------------ */
/* cafe & context action                                              */
/* ------------------------------------------------------------------ */

function updateContextAction() {
  if (!entered || riding || photoMode) {
    ui.hideContext();
    contextType = null;
    return;
  }
  let nearestGift = null;
  let nearestDist = 3.2;
  for (const gift of gifts.gifts) {
    const dist = Math.hypot(
      gift.group.position.x - player.position.x,
      gift.group.position.z - player.position.z
    );
    if (gift.landed && dist < nearestDist) {
      nearestDist = dist;
      nearestGift = gift;
    }
  }
  if (nearestGift) {
    contextType = { type: 'gift', gift: nearestGift };
    ui.showContext('🎁 선물 열기');
    return;
  }
  if (cafe.isNear(player.position)) {
    contextType = { type: 'cafe' };
    ui.showContext(player.mug ? '☕ 핫초코 건네기 / 마시기' : '☕ 핫초코 한 잔 만들기');
    return;
  }
  contextType = null;
  ui.hideContext();
}

function runContextAction() {
  if (!contextType) return;
  if (contextType.type === 'gift') {
    openGift(contextType.gift);
    updateContextAction();
    return;
  }
  if (contextType.type === 'cafe') {
    if (!player.mug) {
      player.toggleMug();
      audio.bell();
      ui.toast('☕ 따끈한 핫초코를 만들었어요! 친구에게 건네 보세요', { duration: 2800 });
      return;
    }
    // hand it to a nearby person, or sip it
    let nearest = null;
    let nearestDist = 4;
    for (const remote of remotePlayers.values()) {
      const dist = Math.hypot(
        remote.group.position.x - player.position.x,
        remote.group.position.z - player.position.z
      );
      if (dist < nearestDist) {
        nearestDist = dist;
        nearest = remote;
      }
    }
    if (nearest) {
      const text = `${nearest.name}님, 핫초코 받으세요! ☕`;
      if (net && net.connected) net.say(text);
      puffs.burst(
        (nearest.group.position.x + player.position.x) / 2,
        1.6,
        (nearest.group.position.z + player.position.z) / 2,
        { count: 22, colors: ['#ff9aa8', '#ffd479', '#ffffff'], speed: 1.8, life: 1.1, size: 0.16 }
      );
      audio.celebrate();
      ui.toast(`☕ ${nearest.name}님에게 핫초코를 건넸어요! 인사 미션 보너스 ✨`, {
        type: 'good',
        duration: 3000,
      });
      player.toggleMug();
    } else {
      player.toggleMug();
      ui.toast('☕ 따뜻한 핫초코를 마셨어요. 후우—', { duration: 2400 });
      audio.bell();
    }
  }
}

/* ------------------------------------------------------------------ */
/* advent calendar                                                     */
/* ------------------------------------------------------------------ */

const ADVENT_NAMES = [
  '루비 공', '황금 별', '민트 하트', '은빛 방울', '딸기 사탕',
  '눈송이', '코랄 공', '금빛 방울', '하늘 하트', '복숭아 별',
  '백설 공', '자주 사탕', '초록 별', '핑크 방울', '노을 하트',
  '은하 눈송이', '루비 하트', '황금 사탕', '민트 공', '별빛 방울',
  '장미 별', '겨울 눈송이', '코코아 공', '무지개 사탕', '크리스마스 스타',
];
const ADVENT_KINDS = ['ball', 'star', 'heart', 'bell', 'candy', 'snow'];
const ADVENT_COLORS = ['#ff3b3b', '#ffd166', '#4ade80', '#60a5fa', '#f472b6', '#ffffff', '#c084fc', '#fb923c'];

function adventItem(day) {
  return {
    day,
    name: ADVENT_NAMES[(day - 1) % ADVENT_NAMES.length],
    kind: ADVENT_KINDS[(day - 1) % ADVENT_KINDS.length],
    color: ADVENT_COLORS[(day + 1) % ADVENT_COLORS.length],
    emoji: ['🔴', '⭐', '❤️', '🔔', '🍬', '❄️'][(day - 1) % 6],
  };
}

function adventToday() {
  const kst = new Date(Date.now() + 9 * 3600 * 1000);
  const month = kst.getUTCMonth() + 1;
  if (month !== 12) return 25; // outside December: unlock everything for demo
  return Math.min(25, kst.getUTCDate());
}

function loadAdvent() {
  try {
    const raw = JSON.parse(localStorage.getItem(LOCAL_ADVENT_KEY) || '{}');
    return {
      opened: Array.isArray(raw.opened) ? raw.opened.filter((d) => d >= 1 && d <= 25) : [],
      collection: Array.isArray(raw.collection) ? raw.collection : [],
    };
  } catch (err) {
    return { opened: [], collection: [] };
  }
}

let advent = loadAdvent();

function initAdvent() {
  const saved = advent;
  for (const item of saved.collection) ui.setOrnament(item);
  ui.renderAdvent({ today: adventToday(), opened: saved.opened, collection: saved.collection });
}

function renderAdvent() {
  ui.renderAdvent({ today: adventToday(), opened: advent.opened, collection: advent.collection });
}

function openAdventDay(day) {
  const today = adventToday();
  if (day > today) {
    ui.toast('아직 열 수 없는 날이에요. 12월 ' + day + '일에 열려요!');
    return;
  }
  if (advent.opened.includes(day)) return;
  const item = adventItem(day);
  advent.opened.push(day);
  advent.collection.push(item);
  try {
    localStorage.setItem(LOCAL_ADVENT_KEY, JSON.stringify(advent));
  } catch (err) {}
  renderAdvent();
  ui.setOrnament(item);
  audio.bell();
  puffs.burst(player.position.x, 2, player.position.z, {
    count: 26,
    colors: ['#ffd479', '#ffffff', '#ff9aa8', '#9be7ff'],
    speed: 2.4,
    life: 1.1,
    size: 0.16,
  });
  ui.toast(`🎁 ${day}일 오너먼트 «${item.name}» 획득! 트리 꾸미기에 쓸 수 있어요`, {
    type: 'good',
    duration: 3600,
  });
}

/* ------------------------------------------------------------------ */
/* photo booth                                                         */
/* ------------------------------------------------------------------ */

async function takePhoto() {
  if (photoMode) return;
  photoMode = true;
  ui.closePanels();
  document.getElementById('hud').classList.add('hidden');
  if (player.rolling) player.toggleSnowball();
  if (player.nameTag) player.nameTag.visible = true;

  const angle = Math.atan2(player.position.x, player.position.z);
  rig.setFocus(null);
  rig.setOrbit(angle, 0.16, 6.4);
  ui.hideTreeCard();

  await new Promise((r) => setTimeout(r, 650));
  renderer.render(scene, camera);
  ui.flash();
  await new Promise((r) => setTimeout(r, 120));

  const source = renderer.domElement;
  const w = source.width;
  const h = source.height;
  const out = document.createElement('canvas');
  out.width = w;
  out.height = h;
  const ctx = out.getContext('2d');
  ctx.drawImage(source, 0, 0);

  const pad = Math.round(Math.min(w, h) * 0.035);
  const radius = Math.round(pad * 1.4);
  // golden frame
  ctx.strokeStyle = 'rgba(255, 232, 180, 0.95)';
  ctx.lineWidth = Math.max(6, Math.round(pad * 0.35));
  ctx.beginPath();
  roundedRect(ctx, pad, pad, w - pad * 2, h - pad * 2, radius);
  ctx.stroke();
  ctx.strokeStyle = 'rgba(255, 255, 255, 0.35)';
  ctx.lineWidth = Math.max(2, Math.round(pad * 0.1));
  ctx.beginPath();
  roundedRect(ctx, pad * 1.7, pad * 1.7, w - pad * 3.4, h - pad * 3.4, radius * 0.7);
  ctx.stroke();

  // dark gradient at the bottom for the caption
  const grad = ctx.createLinearGradient(0, h * 0.72, 0, h);
  grad.addColorStop(0, 'rgba(6, 10, 24, 0)');
  grad.addColorStop(1, 'rgba(6, 10, 24, 0.75)');
  ctx.fillStyle = grad;
  ctx.fillRect(0, h * 0.7, w, h * 0.3);

  const now = new Date(Date.now() + 9 * 3600 * 1000);
  const dateText = `${now.getUTCFullYear()}.${String(now.getUTCMonth() + 1).padStart(2, '0')}.${String(now.getUTCDate()).padStart(2, '0')}`;
  const titleSize = Math.round(w * 0.036);
  ctx.textAlign = 'center';
  ctx.fillStyle = '#fff6dd';
  ctx.font = `800 ${titleSize}px ${FONT_STACK}`;
  ctx.fillText('산타 광장 · Christmas Plaza', w / 2, h - pad * 3.4);
  ctx.fillStyle = 'rgba(255, 240, 205, 0.85)';
  ctx.font = `600 ${Math.round(titleSize * 0.55)}px ${FONT_STACK}`;
  ctx.fillText(dateText, w / 2, h - pad * 2.2);

  // snowflake corners
  ctx.font = `${Math.round(titleSize * 1.1)}px ${FONT_STACK}`;
  ctx.fillStyle = 'rgba(255,255,255,0.85)';
  const corners = [
    [pad * 2.2, pad * 2.2],
    [w - pad * 2.2, pad * 2.2],
    [pad * 2.2, h - pad * 2.2],
    [w - pad * 2.2, h - pad * 2.2],
  ];
  for (const [cx, cy] of corners) ctx.fillText('❄', cx, cy);

  const dataUrl = out.toDataURL('image/png');
  const link = document.createElement('a');
  link.href = dataUrl;
  link.download = `santa-plaza-${dateText.replace(/\./g, '-')}.png`;
  document.body.appendChild(link);
  link.click();
  link.remove();

  ui.toast('📸 사진을 저장했어요! 다운로드 폴더를 확인해 주세요', { type: 'good', duration: 3400 });
  audio.bell();

  document.getElementById('hud').classList.remove('hidden');
  photoMode = false;
}

function roundedRect(ctx, x, y, w, h, r) {
  const radius = Math.min(r, w / 2, h / 2);
  ctx.moveTo(x + radius, y);
  ctx.arcTo(x + w, y, x + w, y + h, radius);
  ctx.arcTo(x + w, y + h, x, y + h, radius);
  ctx.arcTo(x, y + h, x, y, radius);
  ctx.arcTo(x, y, x + w, y, radius);
  ctx.closePath();
}

/* ------------------------------------------------------------------ */
/* hotkeys                                                             */
/* ------------------------------------------------------------------ */

rig.onHotkey = (key) => {
  if (!entered) return;
  if (key === '1') doGesture('wave');
  else if (key === '2') doGesture('dance');
  else if (key === '3') doGesture('throw');
  else if (key === '4') doGesture('jump');
  else if (key === '5' || key === 'g') doGesture('snowball');
  else if (key === '6') doGesture('sleigh');
  else if (key === 'c') ui.toggle('costume');
  else if (key === 't') ui.toggle('tree');
  else if (key === 'm') ui.toggle('sound');
  else if (key === 'e') runContextAction();
  else if (key === 'p') takePhoto();
  else if (key === 'escape') {
    if (ui.openPanel === 'tree') exitDecorateMode();
    else ui.closePanels();
    ui.hideTreeCard();
    if (riding) exitSleigh();
  }
};

/* ------------------------------------------------------------------ */
/* npcs                                                                */
/* ------------------------------------------------------------------ */

const npcs = createNPCs(scene, (npc) => {
  audio.snowHit();
});

// bump into a snowman while walking → it topples
function checkNPCBump() {
  if (!entered || riding) return;
  if (player.speed < 1.4) return;
  for (const npc of npcs) {
    if (npc.knockState !== 'up') continue;
    const dx = npc.group.position.x - player.position.x;
    const dz = npc.group.position.z - player.position.z;
    if (Math.hypot(dx, dz) < 0.95) {
      npc.knock();
      puffs.burst(npc.group.position.x, 1, npc.group.position.z, {
        count: 24,
        color: '#ffffff',
        speed: 2.4,
        life: 0.9,
        size: 0.15,
      });
    }
  }
}

/* ------------------------------------------------------------------ */
/* loop                                                                */
/* ------------------------------------------------------------------ */

const clock = new THREE.Clock();
let gaugeTimer = 0;
let giftTimer = 25;
let autoLightTimer = 0;

function animate() {
  requestAnimationFrame(animate);
  const dt = Math.min(0.05, clock.getDelta());
  time += dt;

  world.update(dt, time);
  npcs.forEach((npc) => npc.update(dt, time, player.position));
  cafe.update(dt, time);
  wishNotes.update(dt, time);
  bots.update(dt, time);
  gifts.update(dt, time);
  puffs.update(dt);
  updateTreeEvent(dt);
  updateLighting(dt);
  updateSleigh(dt);

  if (entered) {
    if (riding) {
      // position handled by updateSleigh
    } else if (photoMode) {
      animateAvatar(player.avatar, dt, { anim: 'idle', moving: false });
    } else {
      const input = rig.getMoveVector();
      if (ui.decorateMode && input.mag > 0.04) exitDecorateMode();
      if (input.mag > 0.04 && rig.focusPoint && !riding) rig.setFocus(null);
      player.update(dt, input, [...world.obstacles, ...treeObstacles]);
      checkNPCBump();
      sendState();
    }
  } else {
    animateAvatar(player.avatar, dt, { anim: 'idle', moving: false });
    rig.yaw += dt * 0.035;
  }

  remotePlayers.forEach((remote) => remote.update(dt));
  treePlots.forEach((plot) => plot.update(dt, time));
  updateSnowballs(dt);

  if (entered) {
    checkNearbyTrees(dt);
    updateContextAction();

    gaugeTimer -= dt;
    if (gaugeTimer <= 0) {
      gaugeTimer = 0.3;
      updateGauge();
    }

    giftTimer -= dt;
    if (giftTimer <= 0) {
      giftTimer = 45 + Math.random() * 30;
      if (gifts.gifts.length < 8) {
        gifts.drop(3);
        ui.toast('🎁 하늘에서 선물이 내려와요!', { duration: 2600 });
      }
    }

    autoLightTimer -= dt;
    if (autoLightTimer <= 0) {
      autoLightTimer = 25;
      checkAutoLighting();
    }
  }

  rig.update(dt, player.position);

  if (treeEvent.shake > 0) {
    const s = treeEvent.shake * 0.06;
    camera.position.x += (Math.random() - 0.5) * s * 3;
    camera.position.y += (Math.random() - 0.5) * s * 3;
    camera.position.z += (Math.random() - 0.5) * s * 2;
  }

  renderer.render(scene, camera);
}

/* ------------------------------------------------------------------ */
/* boot                                                                */
/* ------------------------------------------------------------------ */

window.addEventListener('resize', () => {
  camera.aspect = window.innerWidth / window.innerHeight;
  camera.updateProjectionMatrix();
  renderer.setSize(window.innerWidth, window.innerHeight);
  renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
});

rig.setOrbit(0, 0.2, 9.6);
initMyTree();
ui.setLoadingText('트리를 세우는 중…');
initAdvent();
displayCosmeticBadges();

// debug handle (used by automated checks; harmless in production)
window.__plaza = {
  player,
  ui,
  world,
  bots,
  gifts,
  sleigh,
  cafe,
  wishNotes,
  treeEvent,
  lighting,
  scene,
  camera,
  renderer,
  rig,
  npcs,
  get net() {
    return net;
  },
  get remotePlayers() {
    return remotePlayers;
  },
};

fetchTrees().then(() => {
  ui.setLoadingDone();
});
fetchWishes();
setTimeout(() => ui.setLoadingDone(), 4500);

animate();

setInterval(() => {
  if (!entered) return;
  ui.setPeople(remotePlayers.size + 1);
}, 5000);

window.addEventListener('beforeunload', () => {
  if (net) net.disconnect();
});
