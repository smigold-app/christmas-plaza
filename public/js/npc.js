/* 눈사람 NPC: 광장을 어슬렁거리다가 인사하고, 눈덩이에 맞으면 쿵 쓰러집니다. */

import * as THREE from '../vendor/three.module.js';
import { buildAvatar, animateAvatar, makeBubble, attachSnowmanHat } from './avatars.js';
import { disposeSprite, damp, shortAngle } from './utils.js';

const GREETINGS = [
  '메리 크리스마스! 🎄',
  '오늘 눈이 참 많이 와요 ☃️',
  '트리 꾸미러 오셨어요?',
  '소원 빌고 가세요 ✨',
  '산타 할아버지가 보고 있어요!',
  '손 흔들어 봐요 👋',
  '여기 트리 정말 예쁘죠?',
  '따뜻하게 입고 다니세요 🧣',
];

const NAMES = ['보들', '뭉치', '코코', '송이', '눈보라'];

export class SnowmanNPC {
  constructor(scene, { x, z, name, scale = 1, wanderRadius = 5, onKnock = null }) {
    this.avatar = buildAvatar('snowman');
    this.group = this.avatar.group;
    this.group.position.set(x, 0, z);
    this.group.scale.setScalar(scale);
    this.name = name || '눈사람';
    this.onKnock = onKnock;
    scene.add(this.group);

    this.home = new THREE.Vector2(x, z);
    this.wanderRadius = wanderRadius;
    this.target = new THREE.Vector2(x, z);
    this.speed = 0.45 + Math.random() * 0.35;
    this.yaw = Math.random() * Math.PI * 2;
    this.group.rotation.y = this.yaw;
    this.mode = 'idle';
    this.timer = 1 + Math.random() * 3;
    this.cooldown = 4 + Math.random() * 8;
    this.bubble = null;
    this.bubbleLife = 0;
    this.moving = false;
    this.anim = 'idle';
    this.animTime = 0;

    // knocked down state
    this.knockState = 'up'; // up | falling | down | rising
    this.knockT = 0;
    this.downFor = 0;
    this.tilt = Math.random() < 0.5 ? -1 : 1;
    this.danceUntil = 0;
  }

  _pickTarget() {
    const angle = Math.random() * Math.PI * 2;
    const radius = 2 + Math.random() * this.wanderRadius;
    const x = this.home.x + Math.cos(angle) * radius;
    const z = this.home.z + Math.sin(angle) * radius;
    const clamped = Math.hypot(x, z);
    const limit = 13.6;
    if (clamped > limit) {
      this.target.set((x / clamped) * limit, (z / clamped) * limit);
    } else {
      this.target.set(x, z);
    }
    this.mode = 'walk';
  }

  say(text, duration = 4.5) {
    if (this.bubble) {
      this.group.remove(this.bubble);
      disposeSprite(this.bubble);
      this.bubble = null;
    }
    if (this.knockState !== 'up') return;
    const bubble = makeBubble(text);
    bubble.position.set(0, this.avatar.height + 0.55, 0);
    bubble.material.opacity = 0;
    this.group.add(bubble);
    this.bubble = bubble;
    this.bubbleLife = duration;
    if (this.danceUntil < 1) {
      this.anim = 'wave';
      this.animTime = 0;
    }
    this.timer = Math.max(this.timer, 1.6);
    this.mode = 'idle';
  }

  /** Hit by a snowball or bumped into. */
  knock() {
    if (this.knockState !== 'up') return false;
    this.knockState = 'falling';
    this.knockT = 0;
    this.downFor = 5 + Math.random() * 3;
    this.tilt = Math.random() < 0.5 ? -1 : 1;
    this.anim = 'idle';
    this.mode = 'idle';
    this.moving = false;
    this.danceUntil = 0;
    this.downFor = 5 + Math.random() * 3;
    attachSnowmanHat(this.avatar);
    if (this.bubble) {
      this.group.remove(this.bubble);
      disposeSprite(this.bubble);
      this.bubble = null;
    }
    this.sayKnocked();
    if (this.onKnock) this.onKnock(this);
    return true;
  }

  sayKnocked() {
    const bubble = makeBubble('으악! 💥');
    bubble.position.set(0, this.avatar.height + 0.4, 0);
    this.group.add(bubble);
    this.bubble = bubble;
    this.bubbleLife = 2.4;
  }

  joinDance(seconds = 5) {
    if (this.knockState !== 'up') return;
    this.danceUntil = seconds;
    this.anim = 'dance';
    this.animTime = 0;
    this.mode = 'idle';
    this.timer = Math.max(this.timer, seconds);
  }

  update(dt, time, playerPos) {
    this.timer -= dt;
    this.cooldown -= dt;
    this.animTime += dt;
    if (this.danceUntil > 0) this.danceUntil -= dt;

    // ----- knocked down -----
    if (this.knockState !== 'up') {
      this.knockT += dt;
      if (this.knockState === 'falling') {
        const k = Math.min(1, this.knockT / 0.5);
        const ease = 1 - Math.pow(1 - k, 3);
        this.group.rotation.z = this.tilt * (Math.PI / 2) * ease;
        this.group.position.y = -0.08 * ease;
        if (k >= 1) {
          this.knockState = 'down';
          this.knockT = 0;
        }
      } else if (this.knockState === 'down') {
        // tiny settle wobble
        const wobble = Math.sin(this.knockT * 7) * 0.03 * Math.exp(-this.knockT * 3);
        this.group.rotation.z = this.tilt * (Math.PI / 2 + wobble);
        if (this.knockT >= this.downFor) {
          this.knockState = 'rising';
          this.knockT = 0;
        }
      } else {
        const k = Math.min(1, this.knockT / 0.6);
        const ease = 1 - Math.pow(1 - k, 2);
        this.group.rotation.z = this.tilt * (Math.PI / 2) * (1 - ease);
        this.group.position.y = -0.08 * (1 - ease) + Math.sin(k * Math.PI) * 0.18;
        if (k >= 1) {
          this.knockState = 'up';
          this.group.rotation.z = 0;
          this.group.position.y = 0;
          this.knockT = 0;
          this.anim = 'idle';
        }
      }
      if (this.bubble) {
        this.bubbleLife -= dt;
        this.bubble.material.opacity = damp(this.bubble.material.opacity, 1, 8, dt);
        if (this.bubbleLife <= 0) {
          this.group.remove(this.bubble);
          disposeSprite(this.bubble);
          this.bubble = null;
        }
      }
      return;
    }

    const dxp = playerPos.x - this.group.position.x;
    const dzp = playerPos.z - this.group.position.z;
    const distToPlayer = Math.hypot(dxp, dzp);

    if (distToPlayer < 3.4 && this.cooldown <= 0 && !this.bubble && this.danceUntil <= 0) {
      const text = GREETINGS[Math.floor(Math.random() * GREETINGS.length)];
      this.say(text);
      this.cooldown = 18 + Math.random() * 12;
    }

    if (this.danceUntil > 0) {
      this.anim = 'dance';
      this.moving = false;
    } else if (this.mode === 'walk') {
      const dx = this.target.x - this.group.position.x;
      const dz = this.target.y - this.group.position.z;
      const dist = Math.hypot(dx, dz);
      if (dist < 0.35) {
        this.mode = 'idle';
        this.timer = 2 + Math.random() * 4;
        this.moving = false;
      } else {
        const step = Math.min(dist, this.speed * dt);
        this.group.position.x += (dx / dist) * step;
        this.group.position.z += (dz / dist) * step;
        const targetYaw = Math.atan2(dx, dz);
        this.yaw += shortAngle(this.yaw, targetYaw) * Math.min(1, dt * 6);
        this.group.rotation.y = this.yaw;
        this.moving = true;
        if (this.anim !== 'wave') this.anim = 'walk';
      }
      const r = Math.hypot(this.group.position.x, this.group.position.z);
      if (r < 4.2) {
        const k = 4.2 / (r || 1);
        this.group.position.x *= k;
        this.group.position.z *= k;
      }
    } else {
      this.moving = false;
      if (this.timer <= 0) this._pickTarget();
      if (this.anim === 'wave' && this.animTime > 2.2) this.anim = 'idle';
    }

    animateAvatar(this.avatar, dt, {
      anim: this.anim,
      moving: this.moving,
      speed: this.speed,
      animT: this.animTime,
    });

    if (this.bubble) {
      this.bubbleLife -= dt;
      const targetOpacity = this.bubbleLife > 0.4 ? 1 : 0;
      this.bubble.material.opacity = damp(this.bubble.material.opacity, targetOpacity, 8, dt);
      if (this.bubbleLife <= 0) {
        this.group.remove(this.bubble);
        disposeSprite(this.bubble);
        this.bubble = null;
      }
    }
  }

  dispose() {
    if (this.bubble) disposeSprite(this.bubble);
    if (this.group.parent) this.group.parent.remove(this.group);
    this.group.traverse((o) => {
      if (o.isMesh) {
        o.geometry?.dispose?.();
        o.material?.dispose?.();
      }
    });
  }
}

export function createNPCs(scene, onKnock) {
  const spots = [
    { x: 5.5, z: 4.2, scale: 1.0 },
    { x: -6.3, z: 3.4, scale: 1.08 },
    { x: 2.4, z: -6.8, scale: 0.94 },
    { x: -4.2, z: -6.2, scale: 1.02 },
    { x: 8.4, z: -2.2, scale: 0.9 },
  ];
  return spots.map((spot, i) =>
    new SnowmanNPC(scene, {
      x: spot.x,
      z: spot.z,
      name: NAMES[i % NAMES.length],
      scale: spot.scale,
      wanderRadius: 4.5,
      onKnock,
    })
  );
}
