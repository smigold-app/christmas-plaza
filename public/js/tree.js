/* 나만의 트리: design → 3D model, ornament slots, topper, lights, name tag. */

import * as THREE from '../vendor/three.module.js';
import { TREE_STYLES, LIGHT_PALETTES, ORNAMENT_KINDS } from './config.js';
import { makeStarGeometry, makeTextSprite, disposeSprite, hashString } from './utils.js';

export const TREE_SLOTS = 24;

const TIERS = [
  { y: 1.08, radius: 1.03 },
  { y: 2.02, radius: 0.76 },
  { y: 2.9, radius: 0.47 },
];

const PATTERN_INDEX = { twinkle: 0, steady: 1, chase: 2, blink: 3 };

const _geoCache = {};

function heartGeometry(size = 0.1) {
  if (_geoCache.heart) return _geoCache.heart;
  const w = size;
  const h = size * 2;
  const shape = new THREE.Shape();
  shape.moveTo(0, h * 0.25);
  shape.bezierCurveTo(0, h * 0.6, -w, h * 0.6, -w, h * 0.15);
  shape.bezierCurveTo(-w, -h * 0.3, 0, -h * 0.5, 0, -h * 0.8);
  shape.bezierCurveTo(0, -h * 0.5, w, -h * 0.3, w, h * 0.15);
  shape.bezierCurveTo(w, h * 0.6, 0, h * 0.6, 0, h * 0.25);
  const geo = new THREE.ExtrudeGeometry(shape, {
    depth: size * 0.5,
    bevelEnabled: true,
    bevelThickness: size * 0.12,
    bevelSize: size * 0.12,
    bevelSegments: 1,
    steps: 1,
  });
  geo.center();
  _geoCache.heart = geo;
  return geo;
}

function starGeometry(size = 0.1) {
  if (!_geoCache.star) _geoCache.star = makeStarGeometry(0.12, 0.052, 0.04);
  return _geoCache.star;
}

function ballGeometry(size = 0.1) {
  if (!_geoCache.ball) _geoCache.ball = new THREE.SphereGeometry(0.1, 9, 7);
  return _geoCache.ball;
}

function bellGeometry() {
  if (!_geoCache.bell) {
    const g = new THREE.ConeGeometry(0.075, 0.15, 7, 1, true);
    g.translate(0, 0.02, 0);
    _geoCache.bell = g;
  }
  return _geoCache.bell;
}

function candyGeometry() {
  if (!_geoCache.candy) {
    const g = new THREE.CylinderGeometry(0.05, 0.05, 0.19, 7);
    g.rotateZ(Math.PI / 2);
    _geoCache.candy = g;
  }
  return _geoCache.candy;
}

function snowGeometry() {
  if (!_geoCache.snow) _geoCache.snow = new THREE.IcosahedronGeometry(0.095, 0);
  return _geoCache.snow;
}

export function slotPosition(index) {
  const tier = Math.floor(index / 8) % TIERS.length;
  const angle = ((index % 8) / 8) * Math.PI * 2 + tier * 0.38;
  const { y, radius } = TIERS[tier];
  return {
    x: Math.cos(angle) * radius,
    y,
    z: Math.sin(angle) * radius,
    angle,
    tier,
  };
}

export function defaultDesign(overrides = {}) {
  return normalizeDesign({
    id: null,
    owner: '',
    message: '메리 크리스마스! 🎄',
    style: 'classic',
    topper: 'star',
    lights: { palette: 'gold', pattern: 'twinkle', speed: 1 },
    ornaments: [],
    ...overrides,
  });
}

export function normalizeDesign(raw) {
  const d = raw && typeof raw === 'object' ? raw : {};
  const style = TREE_STYLES.some((s) => s.id === d.style) ? d.style : 'classic';
  const topper = ['star', 'bow', 'angel', 'candle'].includes(d.topper) ? d.topper : 'star';
  const palette = LIGHT_PALETTES.some((p) => p.id === (d.lights && d.lights.palette))
    ? d.lights.palette
    : 'rainbow';
  const pattern = ['twinkle', 'steady', 'chase', 'blink'].includes(d.lights && d.lights.pattern)
    ? d.lights.pattern
    : 'twinkle';
  const speed = Math.min(3, Math.max(0.2, Number(d.lights && d.lights.speed) || 1));
  const ornaments = Array.isArray(d.ornaments)
    ? d.ornaments
        .filter((o) => o && Number.isInteger(o.slot) && o.slot >= 0 && o.slot < TREE_SLOTS)
        .slice(0, TREE_SLOTS)
        .map((o) => ({
          slot: o.slot,
          kind: ORNAMENT_KINDS.some((k) => k.id === o.kind) ? o.kind : 'ball',
          color: /^#[0-9a-fA-F]{6}$/.test(o.color || '') ? String(o.color).toLowerCase() : '#ff3b3b',
        }))
    : [];

  return {
    id: typeof d.id === 'string' ? d.id.slice(0, 64) : null,
    owner: typeof d.owner === 'string' ? d.owner.slice(0, 24) : '',
    message: typeof d.message === 'string' ? d.message.slice(0, 120) : '',
    style,
    topper,
    lights: { palette, pattern, speed },
    ornaments,
    created: Number(d.created) || Date.now(),
    updated: Number(d.updated) || Date.now(),
  };
}

function styleOf(id) {
  return TREE_STYLES.find((s) => s.id === id) || TREE_STYLES[0];
}

function paletteOf(id) {
  return LIGHT_PALETTES.find((p) => p.id === id) || LIGHT_PALETTES[0];
}

/* ------------------------------------------------------------------ */

function buildTopper(kind) {
  const group = new THREE.Group();
  if (kind === 'star') {
    const star = new THREE.Mesh(
      makeStarGeometry(0.34, 0.15, 0.1),
      new THREE.MeshStandardMaterial({
        color: '#ffd86b',
        emissive: '#ffb12e',
        emissiveIntensity: 2.4,
        metalness: 0.7,
        roughness: 0.25,
        toneMapped: false,
      })
    );
    group.add(star);
    const glow = new THREE.Sprite(
      new THREE.SpriteMaterial({
        map: makeGlow(0.9),
        transparent: true,
        depthWrite: false,
        blending: THREE.AdditiveBlending,
        toneMapped: false,
      })
    );
    glow.scale.set(1.9, 1.9, 1);
    group.add(glow);
  } else if (kind === 'bow') {
    const mat = new THREE.MeshStandardMaterial({ color: '#e0343f', roughness: 0.5, metalness: 0.1 });
    const knot = new THREE.Mesh(new THREE.SphereGeometry(0.1, 8, 6), mat);
    group.add(knot);
    for (const side of [-1, 1]) {
      const loop = new THREE.Mesh(new THREE.ConeGeometry(0.14, 0.3, 5), mat);
      loop.position.set(side * 0.19, 0.02, 0);
      loop.rotation.z = side * -Math.PI / 2;
      group.add(loop);
      const tail = new THREE.Mesh(new THREE.ConeGeometry(0.09, 0.26, 4), mat);
      tail.position.set(side * 0.08, -0.19, 0.02);
      tail.rotation.z = side * 0.35;
      group.add(tail);
    }
  } else if (kind === 'angel') {
    const white = new THREE.MeshStandardMaterial({ color: '#f8fbff', roughness: 0.6, emissive: '#bcd4ff', emissiveIntensity: 0.25 });
    const skin = new THREE.MeshStandardMaterial({ color: '#f7cda9', roughness: 0.7 });
    const dress = new THREE.Mesh(new THREE.ConeGeometry(0.2, 0.42, 8), white);
    dress.position.y = -0.1;
    group.add(dress);
    const head = new THREE.Mesh(new THREE.SphereGeometry(0.11, 10, 8), skin);
    head.position.y = 0.2;
    group.add(head);
    for (const side of [-1, 1]) {
      const wing = new THREE.Mesh(new THREE.ConeGeometry(0.09, 0.34, 4), white);
      wing.position.set(side * 0.17, 0.04, -0.06);
      wing.rotation.z = side * 1.1;
      wing.rotation.y = side * 0.4;
      group.add(wing);
    }
    const halo = new THREE.Mesh(
      new THREE.TorusGeometry(0.1, 0.015, 5, 14),
      new THREE.MeshStandardMaterial({ color: '#ffd479', emissive: '#ffb12e', emissiveIntensity: 1.4 })
    );
    halo.position.y = 0.36;
    halo.rotation.x = Math.PI / 2;
    group.add(halo);
  } else {
    // candle
    const candle = new THREE.Mesh(
      new THREE.CylinderGeometry(0.06, 0.07, 0.34, 8),
      new THREE.MeshStandardMaterial({ color: '#fff1dc', roughness: 0.8 })
    );
    group.add(candle);
    const flame = new THREE.Mesh(
      new THREE.ConeGeometry(0.05, 0.16, 6),
      new THREE.MeshStandardMaterial({ color: '#ffd479', emissive: '#ff8a1e', emissiveIntensity: 3, toneMapped: false })
    );
    flame.position.y = 0.26;
    group.add(flame);
    const glow = new THREE.Sprite(
      new THREE.SpriteMaterial({
        map: makeGlow(0.9, 'rgba(255,200,120,0.95)', 'rgba(255,120,30,0)'),
        transparent: true,
        depthWrite: false,
        blending: THREE.AdditiveBlending,
        toneMapped: false,
      })
    );
    glow.position.y = 0.27;
    glow.scale.set(0.9, 0.9, 1);
    group.add(glow);
  }
  return group;
}

let _glowTex = null;
function makeGlow(scale, inner, outer) {
  if (!_glowTex) {
    const canvas = document.createElement('canvas');
    canvas.width = canvas.height = 128;
    const ctx = canvas.getContext('2d');
    const g = ctx.createRadialGradient(64, 64, 0, 64, 64, 64);
    g.addColorStop(0, inner || 'rgba(255,236,180,1)');
    g.addColorStop(0.3, inner || 'rgba(255,220,150,0.6)');
    g.addColorStop(1, outer || 'rgba(255,170,60,0)');
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, 128, 128);
    _glowTex = new THREE.CanvasTexture(canvas);
    _glowTex.colorSpace = THREE.SRGBColorSpace;
  }
  return _glowTex;
}

function buildOrnamentMesh(ornament) {
  let geo;
  switch (ornament.kind) {
    case 'star':
      geo = starGeometry(0.12);
      break;
    case 'heart':
      geo = heartGeometry(0.1);
      break;
    case 'bell':
      geo = bellGeometry();
      break;
    case 'candy':
      geo = candyGeometry();
      break;
    case 'snow':
      geo = snowGeometry();
      break;
    default:
      geo = ballGeometry(0.1);
  }
  const material = new THREE.MeshStandardMaterial({
    color: ornament.color,
    roughness: 0.28,
    metalness: ornament.kind === 'ball' ? 0.7 : 0.35,
    emissive: ornament.color,
    emissiveIntensity: 0.14,
    flatShading: true,
  });
  const mesh = new THREE.Mesh(geo, material);
  mesh.castShadow = true;
  mesh.userData.ornament = true;
  return mesh;
}

/* ------------------------------------------------------------------ */

export class TreePlot {
  /**
   * @param {object} design normalized design
   * @param {{mine?: boolean, position?: THREE.Vector3, label?: string}} opts
   */
  constructor(design, opts = {}) {
    this.design = normalizeDesign(design);
    this.mine = !!opts.mine;
    this.group = new THREE.Group();
    this.group.name = 'tree-plot';
    if (opts.position) this.group.position.copy(opts.position);

    this.treeGroup = new THREE.Group();
    this.group.add(this.treeGroup);
    this.lightsGroup = null;
    this.ornamentsGroup = new THREE.Group();
    this.markersGroup = new THREE.Group();
    this.markersGroup.visible = false;
    this.markers = [];

    this.nameSprite = null;
    this.messageSprite = null;
    this.markerMaterial = new THREE.MeshBasicMaterial({
      color: '#ffd479',
      transparent: true,
      opacity: 0.75,
      side: THREE.DoubleSide,
      depthWrite: false,
    });

    this._buildBase();
    this._buildMarkers();
    this.applyDesign(this.design, { keepPosition: true });
    this._buildLabels(opts.label);
  }

  _buildBase() {
    // trunk
    const trunk = new THREE.Mesh(
      new THREE.CylinderGeometry(0.17, 0.26, 0.7, 8),
      new THREE.MeshStandardMaterial({ color: '#5b3a24', roughness: 0.95, flatShading: true })
    );
    trunk.position.y = 0.33;
    trunk.castShadow = true;
    this.trunkMesh = trunk;
    this.group.add(trunk);

    // snow collar
    const collar = new THREE.Mesh(
      new THREE.CylinderGeometry(0.95, 1.15, 0.14, 20),
      new THREE.MeshStandardMaterial({ color: '#f3f9ff', roughness: 0.95 })
    );
    collar.position.y = 0.05;
    collar.receiveShadow = true;
    this.group.add(collar);

    // layer cones are created on demand in applyDesign (colors change)
    this.layerMeshes = [];
    const layerDefs = [
      { y: 0.72, h: 1.55, r: 1.32 },
      { y: 1.55, h: 1.45, r: 1.0 },
      { y: 2.35, h: 1.4, r: 0.67 },
    ];
    for (const def of layerDefs) {
      const geo = new THREE.ConeGeometry(def.r, def.h, 10, 1);
      const material = new THREE.MeshStandardMaterial({
        color: '#14532d',
        roughness: 0.9,
        flatShading: true,
      });
      const cone = new THREE.Mesh(geo, material);
      cone.position.y = def.y + def.h / 2;
      cone.castShadow = true;
      cone.receiveShadow = true;
      this.group.add(cone);
      this.layerMeshes.push(cone);
    }

    this.topperGroup = new THREE.Group();
    this.topperGroup.position.y = 3.95;
    this.group.add(this.topperGroup);

    this.group.add(this.ornamentsGroup);
    this.group.add(this.markersGroup);
  }

  _buildMarkers() {
    const ringGeo = new THREE.RingGeometry(0.1, 0.145, 16);
    for (let i = 0; i < TREE_SLOTS; i++) {
      const p = slotPosition(i);
      const marker = new THREE.Mesh(ringGeo, this.markerMaterial);
      marker.position.set(p.x, p.y, p.z);
      marker.rotation.y = -p.angle + Math.PI / 2;
      marker.userData.slot = i;
      marker.renderOrder = 2;
      this.markers.push(marker);
      this.markersGroup.add(marker);
    }
  }

  _buildLabels(fallbackLabel) {
    const owner = this.design.owner || fallbackLabel || '누군가';
    const label = this.mine ? '내 트리' : `${owner}님의 트리`;
    const sprite = makeTextSprite(label, {
      fontSize: 38,
      color: this.mine ? '#fff3cf' : '#ffffff',
      background: this.mine ? 'rgba(186, 32, 54, 0.88)' : 'rgba(10, 17, 36, 0.82)',
      border: this.mine ? 'rgba(255, 212, 121, 0.8)' : 'rgba(255,255,255,0.16)',
      padding: 16,
      radius: 20,
      maxTextWidth: 320,
      worldHeight: 0.34,
    });
    sprite.position.y = 4.75;
    this.group.add(sprite);
    this.nameSprite = sprite;

    if (this.design.message) {
      const msg = makeTextSprite(this.design.message, {
        fontSize: 34,
        color: '#fff8e6',
        background: 'rgba(12, 20, 42, 0.9)',
        border: 'rgba(255, 212, 121, 0.45)',
        padding: 16,
        radius: 18,
        maxTextWidth: 380,
        worldHeight: 0.4,
      });
      msg.position.y = 4.18;
      msg.visible = false;
      this.group.add(msg);
      this.messageSprite = msg;
    }
  }

  applyDesign(design, opts = {}) {
    this.design = normalizeDesign(design);
    const style = styleOf(this.design.style);
    this.layerMeshes.forEach((cone, i) => {
      cone.material.color.set(style.layers[i % style.layers.length]);
      cone.material.needsUpdate = true;
    });
    // trunk color per style
    if (this.trunkMesh) {
      this.trunkMesh.material.color.set(style.trunk);
      this.trunkMesh.material.needsUpdate = true;
    }

    this._rebuildTopper();
    this._rebuildOrnaments();
    this._rebuildLights();
    this._updateLabel();
  }

  _updateLabel() {
    if (this.nameSprite) {
      this.group.remove(this.nameSprite);
      disposeSprite(this.nameSprite);
      this.nameSprite = null;
    }
    if (this.messageSprite) {
      this.group.remove(this.messageSprite);
      disposeSprite(this.messageSprite);
      this.messageSprite = null;
    }
    this._buildLabels();
  }

  _rebuildTopper() {
    while (this.topperGroup.children.length) {
      const child = this.topperGroup.children.pop();
      child.traverse?.((o) => {
        if (o.isMesh) {
          o.geometry.dispose?.();
          o.material.dispose?.();
        }
        if (o.isSprite) disposeSprite(o);
      });
    }
    this.topperGroup.add(buildTopper(this.design.topper));
  }

  _rebuildOrnaments() {
    while (this.ornamentsGroup.children.length) {
      const child = this.ornamentsGroup.children.pop();
      // shared geometry cache stays alive; only per-plot materials are disposed
      child.material?.dispose?.();
    }
    for (const orn of this.design.ornaments) {
      const p = slotPosition(orn.slot);
      const mesh = buildOrnamentMesh(orn);
      mesh.position.set(p.x * 1.03, p.y, p.z * 1.03);
      mesh.rotation.y = -p.angle + Math.PI / 2;
      this.ornamentsGroup.add(mesh);
    }
  }

  _rebuildLights() {
    if (this.lightsGroup) {
      this.group.remove(this.lightsGroup);
      this.lightsGroup.geometry?.dispose?.();
      this.lightsGroup.material?.dispose?.();
      this.lightsGroup = null;
    }
    if (this._lightMat) {
      this._lightMat.dispose();
      this._lightMat = null;
    }

    const palette = paletteOf(this.design.lights.palette).colors;
    const count = 110;
    const positions = new Float32Array(count * 3);
    const colors = new Float32Array(count * 3);
    const phases = new Float32Array(count);
    const sizes = new Float32Array(count);
    const c = new THREE.Color();
    for (let i = 0; i < count; i++) {
      const t = i / count;
      const y = 0.85 + t * 3.0;
      const radius = 1.3 * (1 - t) + 0.12;
      const angle = t * Math.PI * 2 * 4.2;
      positions[i * 3] = Math.cos(angle) * radius;
      positions[i * 3 + 1] = y;
      positions[i * 3 + 2] = Math.sin(angle) * radius;
      c.set(palette[i % palette.length]);
      colors[i * 3] = c.r;
      colors[i * 3 + 1] = c.g;
      colors[i * 3 + 2] = c.b;
      phases[i] = (i % 8) / 8 + Math.random() * 0.1;
      sizes[i] = 0.5 + Math.random() * 0.4;
    }
    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.BufferAttribute(positions, 3));
    geo.setAttribute('aColor', new THREE.BufferAttribute(colors, 3));
    geo.setAttribute('aPhase', new THREE.BufferAttribute(phases, 1));
    geo.setAttribute('aSize', new THREE.BufferAttribute(sizes, 1));

    const material = new THREE.ShaderMaterial({
      transparent: true,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
      fog: false,
      toneMapped: false,
      uniforms: {
        uTime: { value: 0 },
        uPhase: { value: PATTERN_INDEX[this.design.lights.pattern] || 0 },
        uSpeed: { value: this.design.lights.speed },
        uPixelRatio: { value: Math.min(window.devicePixelRatio || 1, 2) },
      },
      vertexShader: /* glsl */ `
        attribute vec3 aColor; attribute float aPhase; attribute float aSize;
        uniform float uTime; uniform float uSpeed; uniform float uPixelRatio;
        uniform int uPhase;
        varying vec3 vColor; varying float vAlpha;
        void main() {
          vColor = aColor;
          float t = uTime * uSpeed;
          float tw;
          if (uPhase == 0) {
            tw = 0.3 + 0.7 * pow(0.5 + 0.5 * sin(t * 2.4 + aPhase * 6.283), 1.4);
          } else if (uPhase == 1) {
            tw = 0.95;
          } else if (uPhase == 2) {
            tw = 0.25 + 0.75 * pow(max(0.0, sin(t * 1.4 - aPhase * 6.283)), 3.0);
          } else {
            tw = step(0.5, fract(t * 0.9 + aPhase * 2.0)) * 0.85 + 0.15;
          }
          vAlpha = tw;
          vec4 mv = modelViewMatrix * vec4(position, 1.0);
          gl_PointSize = aSize * uPixelRatio * 240.0 / -mv.z * (0.75 + tw * 0.5);
          gl_Position = projectionMatrix * mv;
        }
      `,
      fragmentShader: /* glsl */ `
        varying vec3 vColor; varying float vAlpha;
        void main() {
          float d = length(gl_PointCoord - 0.5);
          float a = smoothstep(0.5, 0.0, d);
          a = pow(a, 1.6);
          gl_FragColor = vec4(vColor * 1.4, a * vAlpha);
        }
      `,
    });

    const points = new THREE.Points(geo, material);
    points.renderOrder = 1;
    this.group.add(points);
    this.lightsGroup = points;
    this._lightMat = material;
  }

  setMarkersVisible(visible) {
    this.markersGroup.visible = !!visible;
  }

  hitSlot(object) {
    let node = object;
    while (node) {
      if (node.userData && typeof node.userData.slot === 'number') return node.userData.slot;
      node = node.parent;
    }
    return null;
  }

  setMessageVisible(visible) {
    if (this.messageSprite) this.messageSprite.visible = !!visible;
  }

  update(dt, time) {
    if (this._lightMat) this._lightMat.uniforms.uTime.value = time;
    if (this.topperGroup) {
      const star = this.topperGroup.children[0];
      if (star && this.design.topper === 'star') star.rotation.y = Math.sin(time * 0.8) * 0.4;
    }
  }

  placeAt(x, z, rotation = 0) {
    this.group.position.set(x, 0, z);
    this.group.rotation.y = rotation;
  }

  dispose() {
    this.group.traverse((o) => {
      if (o.isMesh) {
        if (Array.isArray(o.material)) o.material.forEach((m) => m.dispose());
        else o.material?.dispose?.();
      }
      if (o.isSprite) disposeSprite(o);
    });
    if (this.group.parent) this.group.parent.remove(this.group);
  }
}

/** Deterministic plaza position for a tree id, so everyone sees it in the same spot. */
export function plotPositionForId(id, index = 0, total = 1) {
  const hash = hashString(String(id || 'tree'));
  const slots = 22;
  const slot = (hash + index) % slots;
  const angle = (slot / slots) * Math.PI * 2 + 0.15;
  const ring = total > slots ? 1 : 0;
  const radius = ring ? 10.3 : 12.7;
  return { x: Math.cos(angle) * radius, z: Math.sin(angle) * radius, rotation: -angle + Math.PI };
}
