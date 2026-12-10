/* Third person camera + input: drag to orbit, wheel/pinch zoom,
   WASD/arrows, tap-to-walk, virtual joystick. */

import * as THREE from '../vendor/three.module.js';
import { clamp, damp, shortAngle } from './utils.js';

const GROUND_PLANE = new THREE.Plane(new THREE.Vector3(0, 1, 0), 0);

export class CameraRig {
  constructor(camera, canvas) {
    this.camera = camera;
    this.canvas = canvas;

    this.yaw = 0;
    this.pitch = 0.26;
    this.dist = 7.4;
    this.targetDist = 7.4;

    this.minDist = 2.8;
    this.maxDist = 16;
    this.minPitch = 0.02;
    this.maxPitch = 1.05;

    this.camPos = new THREE.Vector3(0, 4, 12);
    this.lookAt = new THREE.Vector3(0, 1.2, 0);
    this.focusPoint = null;

    this.keys = new Set();
    this.joystick = { x: 0, y: 0 };
    this.onTap = null;
    this.onHotkey = null;

    this._pointers = new Map();
    this._dragMoved = 0;
    this._dragStart = 0;
    this._pinchDistance = 0;
    this._raycaster = new THREE.Raycaster();
    this._ndc = new THREE.Vector2();
    this._groundHit = new THREE.Vector3();

    this._bind();
  }

  _bind() {
    const canvas = this.canvas;

    canvas.addEventListener('pointerdown', (e) => {
      canvas.setPointerCapture?.(e.pointerId);
      this._pointers.set(e.pointerId, { x: e.clientX, y: e.clientY, sx: e.clientX, sy: e.clientY });
      if (this._pointers.size === 1) {
        this._dragMoved = 0;
        this._dragStart = performance.now();
      } else if (this._pointers.size === 2) {
        const pts = [...this._pointers.values()];
        this._pinchDistance = Math.hypot(pts[0].x - pts[1].x, pts[0].y - pts[1].y);
      }
    });

    canvas.addEventListener('pointermove', (e) => {
      const p = this._pointers.get(e.pointerId);
      if (!p) return;
      const dx = e.clientX - p.x;
      const dy = e.clientY - p.y;
      p.x = e.clientX;
      p.y = e.clientY;

      if (this._pointers.size === 1) {
        this._dragMoved += Math.abs(dx) + Math.abs(dy);
        if (this._dragMoved > 4) {
          this.yaw -= dx * 0.0055;
          this.pitch = clamp(this.pitch + dy * 0.0038, this.minPitch, this.maxPitch);
          this.focusPoint = null; // free look ends any tree focus
        }
      } else if (this._pointers.size === 2) {
        const pts = [...this._pointers.values()];
        const distance = Math.hypot(pts[0].x - pts[1].x, pts[0].y - pts[1].y);
        if (this._pinchDistance > 0) {
          const ratio = this._pinchDistance / Math.max(1, distance);
          this.targetDist = clamp(this.targetDist * ratio, this.minDist, this.maxDist);
        }
        this._pinchDistance = distance;
      }
    });

    const endPointer = (e) => {
      const p = this._pointers.get(e.pointerId);
      this._pointers.delete(e.pointerId);
      if (!p) return;
      const elapsed = performance.now() - this._dragStart;
      const moved = Math.hypot(e.clientX - p.sx, e.clientY - p.sy);
      if (this._pointers.size === 0 && moved < 9 && elapsed < 480 && this.onTap) {
        this.onTap(e.clientX, e.clientY);
      }
      if (this._pointers.size < 2) this._pinchDistance = 0;
    };
    canvas.addEventListener('pointerup', endPointer);
    canvas.addEventListener('pointercancel', endPointer);

    canvas.addEventListener(
      'wheel',
      (e) => {
        e.preventDefault();
        this.targetDist = clamp(this.targetDist * Math.exp(e.deltaY * 0.0012), this.minDist, this.maxDist);
      },
      { passive: false }
    );

    window.addEventListener('keydown', (e) => {
      const tag = (e.target && e.target.tagName) || '';
      if (tag === 'INPUT' || tag === 'TEXTAREA' || e.target?.isContentEditable) return;
      const key = e.key.toLowerCase();
      if (['w', 'a', 's', 'd', 'arrowup', 'arrowdown', 'arrowleft', 'arrowright'].includes(key)) {
        this.keys.add(key);
        e.preventDefault();
      }
      if (this.onHotkey && !e.metaKey && !e.ctrlKey && !e.altKey) this.onHotkey(key, e);
    });

    window.addEventListener('keyup', (e) => {
      const key = e.key.toLowerCase();
      this.keys.delete(key);
    });

    window.addEventListener('blur', () => this.keys.clear());
  }

  setOrbit(yaw, pitch, dist) {
    this.yaw = yaw;
    this.pitch = clamp(pitch, this.minPitch, this.maxPitch);
    this.dist = clamp(dist, this.minDist, this.maxDist);
    this.targetDist = this.dist;
  }

  setFocus(point) {
    this.focusPoint = point ? point.clone() : null;
  }

  getMoveVector() {
    let forward = 0;
    let right = 0;
    if (this.keys.has('w') || this.keys.has('arrowup')) forward += 1;
    if (this.keys.has('s') || this.keys.has('arrowdown')) forward -= 1;
    if (this.keys.has('d') || this.keys.has('arrowright')) right += 1;
    if (this.keys.has('a') || this.keys.has('arrowleft')) right -= 1;

    forward += this.joystick.y;
    right += this.joystick.x;

    const length = Math.hypot(forward, right);
    if (length > 1) {
      forward /= length;
      right /= length;
    }
    if (Math.abs(forward) < 0.06 && Math.abs(right) < 0.06) return { x: 0, z: 0, mag: 0 };

    const sin = Math.sin(this.yaw);
    const cos = Math.cos(this.yaw);
    // camera sits at +offset; forward = -offset horizontal
    const dirX = -sin * forward + cos * right;
    const dirZ = -cos * forward - sin * right;
    const mag = Math.min(1, Math.hypot(dirX, dirZ));
    return { x: dirX, z: dirZ, mag };
  }

  pointerToGround(clientX, clientY, out = new THREE.Vector3()) {
    const rect = this.canvas.getBoundingClientRect();
    this._ndc.x = ((clientX - rect.left) / rect.width) * 2 - 1;
    this._ndc.y = -((clientY - rect.top) / rect.height) * 2 + 1;
    this._raycaster.setFromCamera(this._ndc, this.camera);
    const hit = this._raycaster.ray.intersectPlane(GROUND_PLANE, out);
    return hit ? out : null;
  }

  getRaycaster(clientX, clientY) {
    const rect = this.canvas.getBoundingClientRect();
    this._ndc.x = ((clientX - rect.left) / rect.width) * 2 - 1;
    this._ndc.y = -((clientY - rect.top) / rect.height) * 2 + 1;
    this._raycaster.setFromCamera(this._ndc, this.camera);
    return this._raycaster;
  }

  update(dt, playerPos) {
    const k = 1 - Math.exp(-10 * dt);
    this.dist += (this.targetDist - this.dist) * k;

    const target = this.focusPoint
      ? this.focusPoint
      : new THREE.Vector3(playerPos.x, playerPos.y + 1.15, playerPos.z);

    const cosPitch = Math.cos(this.pitch);
    const offset = new THREE.Vector3(
      Math.sin(this.yaw) * cosPitch * this.dist,
      Math.sin(this.pitch) * this.dist + 0.6,
      Math.cos(this.yaw) * cosPitch * this.dist
    );
    const desired = target.clone().add(offset);

    const smooth = this.focusPoint ? 2.6 : 7.5;
    const s = 1 - Math.exp(-smooth * dt);
    this.camPos.lerp(desired, s);
    this.lookAt.lerp(target, 1 - Math.exp(-9 * dt));

    if (this.camPos.y < 0.45) this.camPos.y = 0.45;
    this.camera.position.copy(this.camPos);
    this.camera.lookAt(this.lookAt);
  }
}
