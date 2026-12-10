/* Small helpers shared by the 3D modules: canvas textures, sprites, math. */

import * as THREE from '../vendor/three.module.js';

export const FONT_STACK =
  '"Pretendard", "Apple SD Gothic Neo", "Malgun Gothic", -apple-system, sans-serif';

export function clamp(value, min, max) {
  return Math.min(max, Math.max(min, value));
}

export function lerp(a, b, t) {
  return a + (b - a) * t;
}

/** Frame rate independent smoothing factor. */
export function damp(current, target, lambda, dt) {
  return lerp(current, target, 1 - Math.exp(-lambda * dt));
}

export function shortAngle(a, b) {
  let d = (b - a) % (Math.PI * 2);
  if (d > Math.PI) d -= Math.PI * 2;
  if (d < -Math.PI) d += Math.PI * 2;
  return d;
}

/** Soft round dot used for snowflakes and glow points. */
export function makeDotTexture(size = 64, hardness = 1.6) {
  const canvas = document.createElement('canvas');
  canvas.width = canvas.height = size;
  const ctx = canvas.getContext('2d');
  const g = ctx.createRadialGradient(size / 2, size / 2, 0, size / 2, size / 2, size / 2);
  g.addColorStop(0, 'rgba(255,255,255,1)');
  g.addColorStop(0.4, 'rgba(255,255,255,0.9)');
  g.addColorStop(1, 'rgba(255,255,255,0)');
  ctx.fillStyle = g;
  ctx.beginPath();
  ctx.arc(size / 2, size / 2, size / 2, 0, Math.PI * 2);
  ctx.fill();
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = 2;
  return tex;
}

/** Radial glow for lamp posts, moon, tree star. */
export function makeGlowTexture(size = 128, inner = 'rgba(255,236,180,1)', outer = 'rgba(255,180,80,0)') {
  const canvas = document.createElement('canvas');
  canvas.width = canvas.height = size;
  const ctx = canvas.getContext('2d');
  const g = ctx.createRadialGradient(size / 2, size / 2, 0, size / 2, size / 2, size / 2);
  g.addColorStop(0, inner);
  g.addColorStop(0.25, inner.replace(/[\d.]+\)$/, '0.55)'));
  g.addColorStop(1, outer);
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, size, size);
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

function roundRect(ctx, x, y, w, h, r) {
  const radius = Math.min(r, w / 2, h / 2);
  ctx.beginPath();
  ctx.moveTo(x + radius, y);
  ctx.arcTo(x + w, y, x + w, y + h, radius);
  ctx.arcTo(x + w, y + h, x, y + h, radius);
  ctx.arcTo(x, y + h, x, y, radius);
  ctx.arcTo(x, y, x + w, y, radius);
  ctx.closePath();
}

function wrapLines(ctx, text, maxWidth) {
  const paragraphs = String(text).split('\n');
  const lines = [];
  for (const para of paragraphs) {
    const words = para.split(/\s+/).filter(Boolean);
    if (!words.length) {
      lines.push('');
      continue;
    }
    let line = '';
    for (const word of words) {
      const test = line ? line + ' ' + word : word;
      if (ctx.measureText(test).width > maxWidth && line) {
        lines.push(line);
        line = word;
      } else {
        line = test;
      }
    }
    if (line) lines.push(line);
  }
  return lines.length ? lines : [''];
}

/**
 * A crisp canvas label rendered as a sprite.
 * Used for nicknames, NPC speech bubbles and tree messages.
 */
export function makeTextSprite(text, opts = {}) {
  const {
    fontSize = 44,
    color = '#ffffff',
    background = 'rgba(9, 15, 32, 0.86)',
    border = 'rgba(255, 255, 255, 0.18)',
    accent = null,
    padding = 22,
    radius = 26,
    maxTextWidth = 460,
    tail = false,
    worldHeight = 0.42,
    weight = 700,
  } = opts;

  const measure = document.createElement('canvas').getContext('2d');
  const font = `${weight} ${fontSize}px ${FONT_STACK}`;
  measure.font = font;
  const lines = wrapLines(measure, text, maxTextWidth);
  const lineHeight = Math.round(fontSize * 1.3);
  let textWidth = 24;
  for (const line of lines) textWidth = Math.max(textWidth, measure.measureText(line).width);

  const padX = padding;
  const padY = Math.round(padding * 0.72);
  const tailH = tail ? Math.round(fontSize * 0.5) : 0;
  const width = Math.ceil(textWidth + padX * 2);
  const height = Math.ceil(lines.length * lineHeight + padY * 2 - (lineHeight - fontSize)) + tailH;

  const canvas = document.createElement('canvas');
  canvas.width = width;
  canvas.height = height;
  const ctx = canvas.getContext('2d');

  if (background) {
    ctx.fillStyle = background;
    ctx.strokeStyle = border;
    ctx.lineWidth = 3;
    roundRect(ctx, 2, 2, width - 4, height - tailH - 4, radius);
    ctx.fill();
    ctx.stroke();
    if (tail) {
      ctx.beginPath();
      const cx = width / 2;
      const top = height - tailH - 2;
      ctx.moveTo(cx - 13, top);
      ctx.lineTo(cx, height - 3);
      ctx.lineTo(cx + 13, top);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
    }
    if (accent) {
      ctx.fillStyle = accent;
      roundRect(ctx, padX * 0.45, 8, 4, height - tailH - 16, 2);
      ctx.fill();
    }
  }

  ctx.font = font;
  ctx.fillStyle = color;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  const startY = padY + fontSize / 2;
  lines.forEach((line, i) => {
    ctx.fillText(line, width / 2, startY + i * lineHeight);
  });

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = 4;
  tex.minFilter = THREE.LinearFilter;
  tex.needsUpdate = true;

  const material = new THREE.SpriteMaterial({
    map: tex,
    transparent: true,
    depthWrite: false,
    depthTest: true,
    toneMapped: false,
  });
  const sprite = new THREE.Sprite(material);
  const h = worldHeight;
  const w = (h * width) / height;
  sprite.scale.set(w, h, 1);
  sprite.userData.aspect = width / height;
  sprite.userData.dispose = () => {
    tex.dispose();
    material.dispose();
  };
  return sprite;
}

export function disposeSprite(sprite) {
  if (sprite && sprite.userData && sprite.userData.dispose) sprite.userData.dispose();
}

export function hexToColor(hex) {
  return new THREE.Color(hex);
}

export function shade(hex, amount) {
  const c = new THREE.Color(hex);
  const hsl = {};
  c.getHSL(hsl);
  c.setHSL(hsl.h, hsl.s, clamp(hsl.l + amount, 0, 1));
  return c;
}

export function makeStarGeometry(outer = 0.5, inner = 0.22, depth = 0.12) {
  const shape = new THREE.Shape();
  for (let i = 0; i < 10; i++) {
    const r = i % 2 === 0 ? outer : inner;
    const a = (i / 10) * Math.PI * 2 + Math.PI / 2;
    const x = Math.cos(a) * r;
    const y = Math.sin(a) * r;
    if (i === 0) shape.moveTo(x, y);
    else shape.lineTo(x, y);
  }
  shape.closePath();
  const geo = new THREE.ExtrudeGeometry(shape, {
    depth,
    bevelEnabled: true,
    bevelThickness: depth * 0.3,
    bevelSize: depth * 0.3,
    bevelSegments: 1,
    steps: 1,
  });
  geo.center();
  return geo;
}

export function seededRandom(seed) {
  let s = seed >>> 0;
  return function () {
    s = (s * 1664525 + 1013904223) >>> 0;
    return s / 4294967296;
  };
}

export function hashString(str) {
  let h = 2166136261;
  for (let i = 0; i < str.length; i++) {
    h ^= str.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return h >>> 0;
}
