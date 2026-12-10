/* The plaza itself: night sky, snow, the great tree, fence, lamps, benches,
   gift boxes, pine forest, snowfall and the low-poly snowman NPCs' spots. */

import * as THREE from '../vendor/three.module.js';
import {
  makeDotTexture,
  makeGlowTexture,
  makeStarGeometry,
  seededRandom,
} from './utils.js';

const PLAZA_RADIUS = 16;
const WALK_RADIUS = 15.2;

export function buildWorld(scene, renderer, opts = {}) {
  const lowPower =
    opts.lowPower != null
      ? opts.lowPower
      : /Android|iPhone|iPad|Mobile/i.test(navigator.userAgent) ||
        (navigator.hardwareConcurrency || 8) <= 4;

  const root = new THREE.Group();
  root.name = 'world';
  scene.add(root);

  const obstacles = [];
  const rand = seededRandom(20251225);

  /* ---------------- atmosphere ---------------- */
  scene.background = new THREE.Color('#080f26');
  scene.fog = new THREE.Fog('#0a1330', 46, 190);

  const hemi = new THREE.HemisphereLight('#a8c6ff', '#233456', 0.75);
  scene.add(hemi);

  const moonLight = new THREE.DirectionalLight('#c8dcff', 1.55);
  moonLight.position.set(-26, 42, 20);
  moonLight.castShadow = true;
  moonLight.shadow.mapSize.set(lowPower ? 1024 : 2048, lowPower ? 1024 : 2048);
  moonLight.shadow.camera.left = -34;
  moonLight.shadow.camera.right = 34;
  moonLight.shadow.camera.top = 34;
  moonLight.shadow.camera.bottom = -34;
  moonLight.shadow.camera.near = 1;
  moonLight.shadow.camera.far = 120;
  moonLight.shadow.bias = -0.0008;
  moonLight.shadow.normalBias = 0.04;
  scene.add(moonLight);
  scene.add(moonLight.target);

  const fill = new THREE.PointLight('#ffcf8a', 30, 36, 2);
  fill.position.set(0, 7, 3);
  scene.add(fill);

  // soft warm bounce from the snow
  const bounce = new THREE.AmbientLight('#3f5480', 0.55);
  scene.add(bounce);

  /* ---------------- sky dome ---------------- */
  const skyGeo = new THREE.SphereGeometry(380, 32, 20);
  const skyMat = new THREE.ShaderMaterial({
    side: THREE.BackSide,
    depthWrite: false,
    fog: false,
    toneMapped: false,
    uniforms: {
      uTop: { value: new THREE.Color('#03081c') },
      uMid: { value: new THREE.Color('#0d1a44') },
      uLow: { value: new THREE.Color('#233a6e') },
      uGlow: { value: new THREE.Color('#5b3a63') },
    },
    vertexShader: /* glsl */ `
      varying vec3 vDir;
      void main() {
        vDir = normalize(position);
        gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
      }
    `,
    fragmentShader: /* glsl */ `
      uniform vec3 uTop; uniform vec3 uMid; uniform vec3 uLow; uniform vec3 uGlow;
      varying vec3 vDir;
      void main() {
        float h = clamp(vDir.y * 0.5 + 0.5, 0.0, 1.0);
        vec3 col = mix(uLow, uMid, smoothstep(0.42, 0.62, h));
        col = mix(col, uTop, smoothstep(0.6, 0.95, h));
        float horizon = pow(1.0 - abs(vDir.y), 8.0);
        col += uGlow * horizon * 0.35;
        gl_FragColor = vec4(col, 1.0);
      }
    `,
  });
  const sky = new THREE.Mesh(skyGeo, skyMat);
  sky.frustumCulled = false;
  root.add(sky);

  /* stars */
  const starCount = lowPower ? 700 : 1400;
  const starPos = new Float32Array(starCount * 3);
  const starCol = new Float32Array(starCount * 3);
  const starSize = new Float32Array(starCount);
  const colorTmp = new THREE.Color();
  for (let i = 0; i < starCount; i++) {
    const theta = Math.random() * Math.PI * 2;
    const phi = Math.acos(Math.random() * 0.92 + 0.06);
    const r = 320;
    starPos[i * 3] = Math.sin(phi) * Math.cos(theta) * r;
    starPos[i * 3 + 1] = Math.abs(Math.cos(phi)) * r * 0.9 + 12;
    starPos[i * 3 + 2] = Math.sin(phi) * Math.sin(theta) * r;
    colorTmp.setHSL(0.55 + Math.random() * 0.12, 0.4, 0.72 + Math.random() * 0.25);
    starCol[i * 3] = colorTmp.r;
    starCol[i * 3 + 1] = colorTmp.g;
    starCol[i * 3 + 2] = colorTmp.b;
    starSize[i] = 1.2 + Math.random() * 2.6;
  }
  const starGeo = new THREE.BufferGeometry();
  starGeo.setAttribute('position', new THREE.BufferAttribute(starPos, 3));
  starGeo.setAttribute('aColor', new THREE.BufferAttribute(starCol, 3));
  starGeo.setAttribute('aSize', new THREE.BufferAttribute(starSize, 1));
  const starMat = new THREE.ShaderMaterial({
    transparent: true,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
    fog: false,
    toneMapped: false,
    uniforms: { uPixelRatio: { value: Math.min(window.devicePixelRatio || 1, 2) }, uTime: { value: 0 } },
    vertexShader: /* glsl */ `
      attribute vec3 aColor; attribute float aSize;
      uniform float uPixelRatio; uniform float uTime;
      varying vec3 vColor; varying float vTw;
      void main() {
        vColor = aColor;
        vTw = 0.6 + 0.4 * sin(uTime * 1.5 + position.x * 0.1 + position.z * 0.07);
        vec4 mv = modelViewMatrix * vec4(position, 1.0);
        gl_PointSize = aSize * uPixelRatio * 2.2;
        gl_Position = projectionMatrix * mv;
      }
    `,
    fragmentShader: /* glsl */ `
      varying vec3 vColor; varying float vTw;
      void main() {
        float d = length(gl_PointCoord - 0.5);
        float a = smoothstep(0.5, 0.05, d);
        gl_FragColor = vec4(vColor, a * vTw);
      }
    `,
  });
  const stars = new THREE.Points(starGeo, starMat);
  stars.frustumCulled = false;
  root.add(stars);

  /* moon */
  const moonGroup = new THREE.Group();
  moonGroup.position.set(-95, 78, -150);
  const moon = new THREE.Mesh(
    new THREE.SphereGeometry(7.5, 24, 18),
    new THREE.MeshBasicMaterial({ color: '#fff6df', fog: false, toneMapped: false })
  );
  moonGroup.add(moon);
  const moonGlow = new THREE.Sprite(
    new THREE.SpriteMaterial({
      map: makeGlowTexture(160, 'rgba(255,246,220,0.95)', 'rgba(190,210,255,0)'),
      transparent: true,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
      fog: false,
      toneMapped: false,
    })
  );
  moonGlow.scale.set(64, 64, 1);
  moonGroup.add(moonGlow);
  root.add(moonGroup);

  /* distant mountains */
  const mountainMat = new THREE.MeshStandardMaterial({
    color: '#16244a',
    roughness: 1,
    flatShading: true,
  });
  const snowCapMat = new THREE.MeshStandardMaterial({
    color: '#c8d9f2',
    roughness: 0.9,
    flatShading: true,
  });
  for (let i = 0; i < 14; i++) {
    const a = (i / 14) * Math.PI * 2 + rand() * 0.2;
    const dist = 105 + rand() * 55;
    const h = 26 + rand() * 38;
    const r = 26 + rand() * 26;
    const m = new THREE.Mesh(new THREE.ConeGeometry(r, h, 5 + Math.floor(rand() * 3)), mountainMat);
    m.position.set(Math.cos(a) * dist, h / 2 - 2, Math.sin(a) * dist);
    m.rotation.y = rand() * Math.PI;
    root.add(m);
    const cap = new THREE.Mesh(new THREE.ConeGeometry(r * 0.34, h * 0.32, 5), snowCapMat);
    cap.position.set(m.position.x, h - h * 0.16 - 2, m.position.z);
    cap.rotation.y = m.rotation.y;
    root.add(cap);
  }

  /* ---------------- ground ---------------- */
  const snowMat = new THREE.MeshStandardMaterial({
    color: '#e6effb',
    roughness: 0.92,
    metalness: 0,
  });
  const ground = new THREE.Mesh(new THREE.CircleGeometry(150, 72), snowMat);
  ground.rotation.x = -Math.PI / 2;
  ground.receiveShadow = true;
  root.add(ground);

  const plazaMat = new THREE.MeshStandardMaterial({
    color: '#eef5ff',
    roughness: 0.86,
    metalness: 0,
  });
  const plaza = new THREE.Mesh(new THREE.CircleGeometry(PLAZA_RADIUS + 0.4, 64), plazaMat);
  plaza.rotation.x = -Math.PI / 2;
  plaza.position.y = 0.012;
  plaza.receiveShadow = true;
  root.add(plaza);

  const ringMat = new THREE.MeshStandardMaterial({
    color: '#c6d8ee',
    roughness: 0.7,
    transparent: true,
    opacity: 0.55,
  });
  for (const r of [5.6, 8.6, 11.4, 14.2]) {
    const ring = new THREE.Mesh(new THREE.RingGeometry(r, r + 0.09, 96), ringMat);
    ring.rotation.x = -Math.PI / 2;
    ring.position.y = 0.02;
    root.add(ring);
  }

  // pavement wedges radiating from the tree
  const wedgeMat = new THREE.MeshStandardMaterial({
    color: '#dbe7f6',
    roughness: 0.8,
    transparent: true,
    opacity: 0.75,
  });
  for (let i = 0; i < 8; i++) {
    const a = (i / 8) * Math.PI * 2;
    const shape = new THREE.Shape();
    shape.moveTo(0, 3.2);
    shape.lineTo(Math.cos(a - 0.13) * 15.6, Math.sin(a - 0.13) * 15.6);
    shape.lineTo(Math.cos(a + 0.13) * 15.6, Math.sin(a + 0.13) * 15.6);
    shape.closePath();
    const geo = new THREE.ShapeGeometry(shape);
    const mesh = new THREE.Mesh(geo, wedgeMat);
    mesh.rotation.x = -Math.PI / 2;
    mesh.position.y = 0.018;
    mesh.receiveShadow = true;
    root.add(mesh);
  }

  /* snow mounds around the plaza edge and in the field */
  // warm champagne gold pool of light on the plaza floor
  const groundGlow = new THREE.Mesh(
    new THREE.PlaneGeometry(30, 30),
    new THREE.MeshBasicMaterial({
      map: makeGlowTexture(256, 'rgba(255,214,150,0.5)', 'rgba(255,190,110,0)'),
      transparent: true,
      opacity: 0.5,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
      toneMapped: false,
    })
  );
  groundGlow.rotation.x = -Math.PI / 2;
  groundGlow.position.y = 0.04;
  root.add(groundGlow);

  const moundMat = new THREE.MeshStandardMaterial({
    color: '#f2f8ff',
    roughness: 0.95,
    flatShading: true,
  });
  for (let i = 0; i < 46; i++) {
    const a = rand() * Math.PI * 2;
    const r = 17 + rand() * 34;
    const size = 1.2 + rand() * 2.6;
    const mound = new THREE.Mesh(new THREE.SphereGeometry(size, 9, 6), moundMat);
    mound.position.set(Math.cos(a) * r, -size * 0.55 + 0.1, Math.sin(a) * r);
    mound.scale.y = 0.42;
    mound.castShadow = false;
    mound.receiveShadow = true;
    root.add(mound);
  }

  /* ---------------- the great tree ---------------- */
  const bigTree = new THREE.Group();
  root.add(bigTree);

  const trunkMat = new THREE.MeshStandardMaterial({ color: '#4a2f1d', roughness: 0.95, flatShading: true });
  const trunk = new THREE.Mesh(new THREE.CylinderGeometry(0.55, 1.05, 3.4, 10), trunkMat);
  trunk.position.y = 1.7;
  trunk.castShadow = true;
  trunk.receiveShadow = true;
  bigTree.add(trunk);

  const layerColors = ['#0d4a2b', '#116b3a', '#14884a', '#0f5c33', '#136f40', '#0e5733'];
  const layerInfo = [];
  for (let i = 0; i < 6; i++) {
    const radius = 5.3 - i * 0.74;
    const height = 3.6 - i * 0.22;
    const y = 2.55 + i * 1.52;
    const geo = new THREE.ConeGeometry(radius, height, 9 + (i % 2), 1);
    const material = new THREE.MeshStandardMaterial({
      color: layerColors[i],
      roughness: 0.9,
      flatShading: true,
    });
    const cone = new THREE.Mesh(geo, material);
    cone.position.y = y + height / 2;
    cone.rotation.y = i * 0.5;
    cone.castShadow = true;
    cone.receiveShadow = true;
    bigTree.add(cone);
    layerInfo.push({ radius, height, y, top: y + height });

    // snow clumps on the branches
    const clumps = i < 2 ? 16 : 10;
    for (let c = 0; c < clumps; c++) {
      const ang = rand() * Math.PI * 2;
      const rr = radius * (0.55 + rand() * 0.42);
      const yy = y + height * (0.1 + rand() * 0.55);
      const s = 0.22 + rand() * 0.4;
      const clump = new THREE.Mesh(new THREE.SphereGeometry(s, 6, 5), moundMat);
      clump.position.set(Math.cos(ang) * rr, yy, Math.sin(ang) * rr);
      clump.scale.set(1.25, 0.4, 0.9);
      clump.rotation.y = ang;
      bigTree.add(clump);
    }
  }
  const treeTop = layerInfo[layerInfo.length - 1].top;

  // garland spiral
  const garlandPoints = [];
  const turns = 7;
  const samples = 420;
  for (let i = 0; i < samples; i++) {
    const t = i / samples;
    const y = 3.1 + t * (treeTop - 4.2);
    const radius = (5.25 - t * 4.05) * 1.02;
    const angle = t * Math.PI * 2 * turns;
    garlandPoints.push(new THREE.Vector3(Math.cos(angle) * radius, y, Math.sin(angle) * radius));
  }
  const garlandCurve = new THREE.CatmullRomCurve3(garlandPoints);
  const garland = new THREE.Mesh(
    new THREE.TubeGeometry(garlandCurve, 420, 0.045, 4, false),
    new THREE.MeshStandardMaterial({
      color: '#f7d27a',
      emissive: '#c9962c',
      emissiveIntensity: 0.7,
      metalness: 0.7,
      roughness: 0.3,
    })
  );
  bigTree.add(garland);

  // twinkling lights
  const lightCount = lowPower ? 380 : 700;
  const lightPositions = new Float32Array(lightCount * 3);
  const lightColors = new Float32Array(lightCount * 3);
  const lightPhases = new Float32Array(lightCount);
  const lightSizes = new Float32Array(lightCount);
  const lightReveal = new Float32Array(lightCount);
  const palette = ['#ffd479', '#fff4d6', '#ffe6a6', '#ffffff', '#f6cf86', '#ffcf7a'];
  for (let i = 0; i < lightCount; i++) {
    const t = i / lightCount;
    const y = 3.0 + t * (treeTop - 4.0);
    const radius = (5.3 - t * 4.05) * 1.05;
    const angle = t * Math.PI * 2 * 9 + (i % 3) * 0.3;
    lightPositions[i * 3] = Math.cos(angle) * radius;
    lightPositions[i * 3 + 1] = y;
    lightPositions[i * 3 + 2] = Math.sin(angle) * radius;
    colorTmp.set(palette[i % palette.length]);
    lightColors[i * 3] = colorTmp.r;
    lightColors[i * 3 + 1] = colorTmp.g;
    lightColors[i * 3 + 2] = colorTmp.b;
    lightPhases[i] = Math.random();
    lightSizes[i] = 0.55 + Math.random() * 0.8;
    lightReveal[i] = t;
  }
  const bigLightGeo = new THREE.BufferGeometry();
  bigLightGeo.setAttribute('position', new THREE.BufferAttribute(lightPositions, 3));
  bigLightGeo.setAttribute('aColor', new THREE.BufferAttribute(lightColors, 3));
  bigLightGeo.setAttribute('aPhase', new THREE.BufferAttribute(lightPhases, 1));
  bigLightGeo.setAttribute('aSize', new THREE.BufferAttribute(lightSizes, 1));
  bigLightGeo.setAttribute('aReveal', new THREE.BufferAttribute(lightReveal, 1));
  const bigLightMat = new THREE.ShaderMaterial({
    transparent: true,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
    fog: false,
    toneMapped: false,
    uniforms: {
      uTime: { value: 0 },
      uReveal: { value: 1 },
      uPixelRatio: { value: Math.min(window.devicePixelRatio || 1, 2) },
    },
    vertexShader: /* glsl */ `
      attribute vec3 aColor; attribute float aPhase; attribute float aSize; attribute float aReveal;
      uniform float uTime; uniform float uPixelRatio; uniform float uReveal;
      varying vec3 vColor; varying float vAlpha;
      void main() {
        vColor = aColor;
        float tw = 0.35 + 0.65 * pow(0.5 + 0.5 * sin(uTime * 2.0 + aPhase * 6.283), 1.6);
        vAlpha = tw;
        if (aReveal > uReveal) vAlpha = 0.0;
        vec4 mv = modelViewMatrix * vec4(position, 1.0);
        gl_PointSize = aSize * uPixelRatio * 320.0 / -mv.z * (0.7 + tw * 0.6);
        gl_Position = projectionMatrix * mv;
      }
    `,
    fragmentShader: /* glsl */ `
      varying vec3 vColor; varying float vAlpha;
      void main() {
        float d = length(gl_PointCoord - 0.5);
        float a = smoothstep(0.5, 0.0, d);
        a = pow(a, 1.7);
        gl_FragColor = vec4(vColor * 1.35, a * vAlpha);
      }
    `,
  });
  const bigLights = new THREE.Points(bigLightGeo, bigLightMat);
  bigTree.add(bigLights);

  // ornaments on the great tree
  // champagne gold + pearl ornaments
  const ornamentPalette = ['#ffd479', '#fff6dc', '#f2c14e', '#ffffff', '#e8d3a2', '#c9a227'];
  for (let i = 0; i < 46; i++) {
    const t = 0.05 + rand() * 0.85;
    const y = 3.2 + t * (treeTop - 4.6);
    const radius = (5.2 - t * 4.0) * 1.04;
    const angle = rand() * Math.PI * 2;
    const s = 0.13 + rand() * 0.1;
    const ball = new THREE.Mesh(
      new THREE.SphereGeometry(s, 8, 6),
      new THREE.MeshStandardMaterial({
        color: ornamentPalette[i % ornamentPalette.length],
        metalness: 0.65,
        roughness: 0.18,
        emissive: ornamentPalette[i % ornamentPalette.length],
        emissiveIntensity: 0.18,
      })
    );
    ball.position.set(Math.cos(angle) * radius, y, Math.sin(angle) * radius);
    ball.castShadow = true;
    bigTree.add(ball);
  }

  // star on top
  const starMesh = new THREE.Mesh(
    makeStarGeometry(1.0, 0.44, 0.26),
    new THREE.MeshStandardMaterial({
      color: '#ffd86b',
      emissive: '#ffb12e',
      emissiveIntensity: 2.2,
      metalness: 0.8,
      roughness: 0.25,
    })
  );
  starMesh.position.y = treeTop + 0.85;
  starMesh.castShadow = true;
  bigTree.add(starMesh);
  const starGlow = new THREE.Sprite(
    new THREE.SpriteMaterial({
      map: makeGlowTexture(160, 'rgba(255,240,200,0.95)', 'rgba(255,190,80,0)'),
      transparent: true,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
      toneMapped: false,
      fog: false,
    })
  );
  starGlow.position.copy(starMesh.position);
  starGlow.scale.set(6.5, 6.5, 1);
  bigTree.add(starGlow);

  const starLight = new THREE.PointLight('#ffe3a3', 42, 40, 2);
  starLight.position.copy(starMesh.position);
  bigTree.add(starLight);

  // gifts around the trunk
  const giftColors = ['#d8333d', '#2f9e63', '#f2c14e', '#3b7dd8', '#c084fc', '#f7f7fb'];
  for (let i = 0; i < 14; i++) {
    const a = (i / 14) * Math.PI * 2 + rand() * 0.18;
    const dist = 6.0 + rand() * 1.7;
    const w = 0.55 + rand() * 0.45;
    const h = 0.45 + rand() * 0.5;
    const d = 0.55 + rand() * 0.4;
    const color = giftColors[i % giftColors.length];
    const gift = new THREE.Group();
    const box = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), new THREE.MeshStandardMaterial({ color, roughness: 0.65 }));
    box.position.y = h / 2;
    box.castShadow = true;
    box.receiveShadow = true;
    gift.add(box);
    const ribbonMat = new THREE.MeshStandardMaterial({ color: '#ffe9b0', roughness: 0.4, metalness: 0.3 });
    const ribbon1 = new THREE.Mesh(new THREE.BoxGeometry(w * 0.16, h * 1.02, d * 1.02), ribbonMat);
    ribbon1.position.y = h / 2;
    gift.add(ribbon1);
    const ribbon2 = new THREE.Mesh(new THREE.BoxGeometry(w * 1.02, h * 1.02, d * 0.16), ribbonMat);
    ribbon2.position.y = h / 2;
    gift.add(ribbon2);
    const bow = new THREE.Mesh(new THREE.TorusGeometry(w * 0.16, w * 0.045, 5, 10), ribbonMat);
    bow.position.y = h;
    bow.rotation.x = Math.PI / 2;
    gift.add(bow);
    gift.position.set(Math.cos(a) * dist, 0, Math.sin(a) * dist);
    gift.rotation.y = rand() * Math.PI;
    bigTree.add(gift);
  }

  // snow ring at tree base
  const baseRing = new THREE.Mesh(
    new THREE.CylinderGeometry(3.1, 3.5, 0.25, 24),
    new THREE.MeshStandardMaterial({ color: '#f4faff', roughness: 0.95 })
  );
  baseRing.position.y = 0.1;
  baseRing.receiveShadow = true;
  bigTree.add(baseRing);

  obstacles.push({ x: 0, z: 0, r: 3.4 });

  /* ---------------- fence ---------------- */
  const fenceGroup = new THREE.Group();
  root.add(fenceGroup);
  const postMat = new THREE.MeshStandardMaterial({ color: '#6b4a33', roughness: 0.9, flatShading: true });
  const railMat = new THREE.MeshStandardMaterial({ color: '#7d5a3f', roughness: 0.9 });
  const postGeo = new THREE.CylinderGeometry(0.075, 0.095, 1.15, 6);
  const capGeo = new THREE.SphereGeometry(0.1, 6, 5);
  const postCount = lowPower ? 44 : 60;
  const fenceRadius = PLAZA_RADIUS + 0.6;
  const gapAngles = [0, Math.PI / 2, Math.PI, (Math.PI * 3) / 2];
  const gapHalf = 0.16;
  const posts = [];
  for (let i = 0; i < postCount; i++) {
    const a = (i / postCount) * Math.PI * 2;
    const inGap = gapAngles.some((g) => Math.abs(Math.atan2(Math.sin(a - g), Math.cos(a - g))) < gapHalf);
    if (inGap) continue;
    const x = Math.cos(a) * fenceRadius;
    const z = Math.sin(a) * fenceRadius;
    const post = new THREE.Mesh(postGeo, postMat);
    post.position.set(x, 0.57, z);
    post.castShadow = true;
    post.receiveShadow = true;
    fenceGroup.add(post);
    const cap = new THREE.Mesh(capGeo, snowMat);
    cap.position.set(x, 1.16, z);
    cap.scale.y = 0.6;
    fenceGroup.add(cap);
    posts.push({ x, z, a });
  }
  for (let i = 0; i < posts.length; i++) {
    const p1 = posts[i];
    const p2 = posts[(i + 1) % posts.length];
    let da = Math.abs(p2.a - p1.a);
    if (da > Math.PI) da = Math.PI * 2 - da;
    if (da > (Math.PI * 2) / postCount * 1.6) continue;
    const dx = p2.x - p1.x;
    const dz = p2.z - p1.z;
    const len = Math.hypot(dx, dz);
    const mid = new THREE.Vector3((p1.x + p2.x) / 2, 0, (p1.z + p2.z) / 2);
    const angle = Math.atan2(dz, dx);
    for (const y of [0.42, 0.86]) {
      const rail = new THREE.Mesh(new THREE.BoxGeometry(len, 0.075, 0.05), railMat);
      rail.position.set(mid.x, y, mid.z);
      rail.rotation.y = -angle;
      rail.castShadow = true;
      fenceGroup.add(rail);
    }
    const snowRail = new THREE.Mesh(new THREE.BoxGeometry(len, 0.035, 0.08), snowMat);
    snowRail.position.set(mid.x, 0.92, mid.z);
    snowRail.rotation.y = -angle;
    fenceGroup.add(snowRail);
  }

  /* ---------------- lamp posts ---------------- */
  const lampMat = new THREE.MeshStandardMaterial({ color: '#20242e', roughness: 0.6, metalness: 0.55 });
  const lampGlowMat = new THREE.MeshStandardMaterial({
    color: '#ffe0a3',
    emissive: '#ffb85c',
    emissiveIntensity: 2.4,
    toneMapped: false,
  });
  const lampLights = [];
  const lampCount = 8;
  for (let i = 0; i < lampCount; i++) {
    const a = (i / lampCount) * Math.PI * 2 + Math.PI / lampCount;
    const x = Math.cos(a) * (PLAZA_RADIUS - 1.6);
    const z = Math.sin(a) * (PLAZA_RADIUS - 1.6);
    const lamp = new THREE.Group();
    lamp.position.set(x, 0, z);
    const pole = new THREE.Mesh(new THREE.CylinderGeometry(0.07, 0.1, 4.2, 7), lampMat);
    pole.position.y = 2.1;
    pole.castShadow = true;
    lamp.add(pole);
    const foot = new THREE.Mesh(new THREE.CylinderGeometry(0.18, 0.22, 0.22, 8), lampMat);
    foot.position.y = 0.11;
    lamp.add(foot);
    const arm = new THREE.Mesh(new THREE.BoxGeometry(0.7, 0.08, 0.08), lampMat);
    arm.position.set(0, 4.1, 0);
    lamp.add(arm);
    const head = new THREE.Mesh(new THREE.BoxGeometry(0.36, 0.44, 0.36), lampGlowMat);
    head.position.set(0, 3.92, 0);
    lamp.add(head);
    const cage = new THREE.Mesh(new THREE.BoxGeometry(0.44, 0.1, 0.44), lampMat);
    cage.position.set(0, 4.18, 0);
    lamp.add(cage);
    const glow = new THREE.Sprite(
      new THREE.SpriteMaterial({
        map: makeGlowTexture(128, 'rgba(255,220,150,0.9)', 'rgba(255,170,60,0)'),
        transparent: true,
        depthWrite: false,
        blending: THREE.AdditiveBlending,
        toneMapped: false,
      })
    );
    glow.position.set(0, 3.92, 0);
    glow.scale.set(3.6, 3.6, 1);
    lamp.add(glow);
    const light = new THREE.PointLight('#ffc078', 22, 15, 2);
    light.position.set(0, 3.95, 0);
    lamp.add(light);
    lampLights.push(light);
    root.add(lamp);
    obstacles.push({ x, z, r: 0.55 });
  }

  /* ---------------- benches ---------------- */
  const benchMat = new THREE.MeshStandardMaterial({ color: '#6f4b32', roughness: 0.85 });
  const benchSnow = new THREE.MeshStandardMaterial({ color: '#f3f9ff', roughness: 0.95 });
  for (let i = 0; i < 4; i++) {
    const a = (i / 4) * Math.PI * 2 + Math.PI / 4;
    const x = Math.cos(a) * 9.6;
    const z = Math.sin(a) * 9.6;
    const bench = new THREE.Group();
    bench.position.set(x, 0, z);
    bench.rotation.y = -a + Math.PI / 2;
    const seat = new THREE.Mesh(new THREE.BoxGeometry(2.0, 0.12, 0.6), benchMat);
    seat.position.y = 0.52;
    seat.castShadow = true;
    seat.receiveShadow = true;
    bench.add(seat);
    const snowSeat = new THREE.Mesh(new THREE.BoxGeometry(2.0, 0.06, 0.6), benchSnow);
    snowSeat.position.y = 0.6;
    bench.add(snowSeat);
    const back = new THREE.Mesh(new THREE.BoxGeometry(2.0, 0.42, 0.1), benchMat);
    back.position.set(0, 0.85, -0.27);
    back.rotation.x = 0.12;
    back.castShadow = true;
    bench.add(back);
    const snowBack = new THREE.Mesh(new THREE.BoxGeometry(2.0, 0.05, 0.12), benchSnow);
    snowBack.position.set(0, 1.06, -0.29);
    bench.add(snowBack);
    for (const sx of [-0.82, 0.82]) {
      for (const sz of [-0.22, 0.22]) {
        const leg = new THREE.Mesh(new THREE.BoxGeometry(0.1, 0.52, 0.1), benchMat);
        leg.position.set(sx, 0.26, sz);
        leg.castShadow = true;
        bench.add(leg);
      }
    }
    root.add(bench);
    obstacles.push({ x, z, r: 1.15 });
  }

  /* ---------------- pine forest ---------------- */
  const pineTrunkMat = new THREE.MeshStandardMaterial({ color: '#3f2a1c', roughness: 0.95 });
  const pineMats = [
    new THREE.MeshStandardMaterial({ color: '#0c3b26', roughness: 0.9, flatShading: true }),
    new THREE.MeshStandardMaterial({ color: '#0f4a2e', roughness: 0.9, flatShading: true }),
    new THREE.MeshStandardMaterial({ color: '#123f2a', roughness: 0.9, flatShading: true }),
  ];
  for (let i = 0; i < 26; i++) {
    const a = rand() * Math.PI * 2;
    const r = 21 + rand() * 26;
    const x = Math.cos(a) * r;
    const z = Math.sin(a) * r;
    const scale = 0.8 + rand() * 1.5;
    const pine = new THREE.Group();
    pine.position.set(x, 0, z);
    pine.rotation.y = rand() * Math.PI;
    const trunk = new THREE.Mesh(new THREE.CylinderGeometry(0.16 * scale, 0.24 * scale, 1.4 * scale, 6), pineTrunkMat);
    trunk.position.y = 0.7 * scale;
    pine.add(trunk);
    const layers = 3;
    for (let l = 0; l < layers; l++) {
      const lr = (1.5 - l * 0.38) * scale;
      const lh = (2.0 - l * 0.25) * scale;
      const cone = new THREE.Mesh(new THREE.ConeGeometry(lr, lh, 7), pineMats[i % pineMats.length]);
      cone.position.y = (1.2 + l * 1.15) * scale;
      cone.castShadow = true;
      cone.receiveShadow = true;
      pine.add(cone);
      const cap = new THREE.Mesh(new THREE.ConeGeometry(lr * 0.72, lh * 0.36, 7), snowMat);
      cap.position.y = cone.position.y + lh * 0.34;
      pine.add(cap);
    }
    root.add(pine);
    if (r < 24) obstacles.push({ x, z, r: 0.7 * scale });
  }

  /* ---------------- snowfall ---------------- */
  const snowCount = lowPower ? 1300 : 2400;
  const snowGeo = new THREE.BufferGeometry();
  const snowPositions = new Float32Array(snowCount * 3);
  const snowPhases = new Float32Array(snowCount);
  const snowSizes = new Float32Array(snowCount);
  const snowSpeeds = new Float32Array(snowCount);
  for (let i = 0; i < snowCount; i++) {
    const radius = Math.sqrt(Math.random()) * 46;
    const angle = Math.random() * Math.PI * 2;
    snowPositions[i * 3] = Math.cos(angle) * radius;
    snowPositions[i * 3 + 1] = Math.random() * 34;
    snowPositions[i * 3 + 2] = Math.sin(angle) * radius;
    snowPhases[i] = Math.random();
    snowSizes[i] = 0.5 + Math.random() * 1.1;
    snowSpeeds[i] = 0.5 + Math.random() * 0.9;
  }
  snowGeo.setAttribute('position', new THREE.BufferAttribute(snowPositions, 3));
  snowGeo.setAttribute('aPhase', new THREE.BufferAttribute(snowPhases, 1));
  snowGeo.setAttribute('aSize', new THREE.BufferAttribute(snowSizes, 1));
  snowGeo.setAttribute('aSpeed', new THREE.BufferAttribute(snowSpeeds, 1));
  const snowMatPoints = new THREE.ShaderMaterial({
    transparent: true,
    depthWrite: false,
    fog: false,
    uniforms: {
      uTime: { value: 0 },
      uPixelRatio: { value: Math.min(window.devicePixelRatio || 1, 2) },
    },
    vertexShader: /* glsl */ `
      attribute float aPhase; attribute float aSize; attribute float aSpeed;
      uniform float uTime; uniform float uPixelRatio;
      varying float vAlpha;
      void main() {
        vec3 p = position;
        float fall = mod(uTime * aSpeed * 1.8 + aPhase * 34.0, 34.0);
        p.y = 34.0 - fall;
        p.x += sin(uTime * 0.55 + aPhase * 12.0) * 1.6;
        p.z += cos(uTime * 0.4 + aPhase * 9.0) * 1.2;
        vec4 mv = modelViewMatrix * vec4(p, 1.0);
        gl_PointSize = aSize * uPixelRatio * 280.0 / -mv.z;
        gl_Position = projectionMatrix * mv;
        vAlpha = 0.45 + 0.4 * sin(uTime * 1.2 + aPhase * 20.0);
      }
    `,
    fragmentShader: /* glsl */ `
      varying float vAlpha;
      void main() {
        float d = length(gl_PointCoord - 0.5);
        float a = smoothstep(0.5, 0.1, d);
        gl_FragColor = vec4(1.0, 1.0, 1.0, a * vAlpha);
      }
    `,
  });
  const snowfall = new THREE.Points(snowGeo, snowMatPoints);
  snowfall.frustumCulled = false;
  root.add(snowfall);

  /* ---------------- update ---------------- */
  const tmpColor = new THREE.Color();
  function update(dt, time) {
    bigLightMat.uniforms.uTime.value = time;
    snowMatPoints.uniforms.uTime.value = time;
    starMat.uniforms.uTime.value = time;
    const pulse = 2.0 + Math.sin(time * 2.2) * 0.5;
    starMesh.material.emissiveIntensity = pulse;
    starMesh.rotation.y = Math.sin(time * 0.6) * 0.3;
    starGlow.scale.setScalar(6.2 + Math.sin(time * 2.2) * 0.5);
    starLight.intensity = 38 + Math.sin(time * 2.2) * 8;
    garland.material.emissiveIntensity = 0.55 + Math.sin(time * 1.6) * 0.25;
  }

  return {
    root,
    update,
    obstacles,
    plazaRadius: PLAZA_RADIUS,
    walkRadius: WALK_RADIUS,
    treeTop,
    lowPower,
    moonLight,
    groundY: 0,
    bigTree,
    bigLights,
    bigLightMat,
    starMesh,
    starLight,
    garland,
    lampLights,
    fillLight: fill,
    setReveal(value) {
      bigLightMat.uniforms.uReveal.value = value;
    },
  };
}

export { PLAZA_RADIUS, WALK_RADIUS };
