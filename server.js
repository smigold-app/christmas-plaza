'use strict';

/**
 * 산타 광장 (Christmas Plaza) server
 * - Express: static files + tree storage API
 * - ws: room based realtime sync of avatars, gestures, snowballs and trees
 *
 * Node 18+ / 20+ compatible. No database required: trees are stored in
 * data/trees.json (override with DATA_DIR). Set DATA_DIR to a Render disk
 * to keep trees after restarts.
 */

const path = require('path');
const fs = require('fs');
const http = require('http');
const express = require('express');
const { WebSocketServer } = require('ws');

const PORT = Number(process.env.PORT) || 3000;
const DATA_DIR = process.env.DATA_DIR || path.join(__dirname, 'data');
const TREES_FILE = path.join(DATA_DIR, 'trees.json');
const PUBLIC_DIR = path.join(__dirname, 'public');

const MAX_PLAYERS_PER_ROOM = 60;
const MAX_TREES_PER_ROOM = 400;
const TREE_MAX_BYTES = 4096;
const MOVE_MIN_INTERVAL_MS = 40; // ~25 updates/sec per client

/* ------------------------------------------------------------------ */
/* Small helpers                                                      */
/* ------------------------------------------------------------------ */

const LIMITS = { name: 24, message: 120, room: 24, costume: 16, id: 64 };

function clampStr(value, max) {
  if (typeof value !== 'string') return '';
  return value.replace(/[\u0000-\u001f\u007f]/g, ' ').trim().slice(0, max);
}

const NAME_MAX = 16;
const RENAME_MIN_INTERVAL_MS = 800;

/**
 * Nicknames changed in the plaza: 1~16 characters, whitespace stripped.
 * Falls back to the previous name when nothing usable is left.
 */
function cleanName(value, fallback) {
  const cleaned = clampStr(value, NAME_MAX)
    .replace(/\s+/g, '')
    .slice(0, NAME_MAX);
  return cleaned || fallback || '익명의 눈사람';
}

function num(value, min, max, fallback) {
  const n = typeof value === 'number' ? value : parseFloat(value);
  if (!Number.isFinite(n)) return fallback;
  return Math.min(max, Math.max(min, n));
}

function hexColor(value, fallback) {
  if (typeof value !== 'string') return fallback;
  const v = value.trim();
  if (/^#[0-9a-fA-F]{6}$/.test(v)) return v.toLowerCase();
  if (/^#[0-9a-fA-F]{3}$/.test(v)) {
    return ('#' + v[1] + v[1] + v[2] + v[2] + v[3] + v[3]).toLowerCase();
  }
  return fallback;
}

function oneOf(value, allowed, fallback) {
  return allowed.includes(value) ? value : fallback;
}

/* ------------------------------------------------------------------ */
/* Tree store                                                         */
/* ------------------------------------------------------------------ */

const TREE_STYLES = ['classic', 'snow', 'pink', 'gold', 'mint', 'candy'];
const TREE_TOPPERS = ['star', 'bow', 'angel', 'candle'];
const LIGHT_PALETTES = ['rainbow', 'warm', 'cool', 'red', 'pink', 'gold'];
const LIGHT_PATTERNS = ['steady', 'twinkle', 'chase', 'blink'];
const ORNAMENT_KINDS = ['ball', 'star', 'heart', 'bell', 'candy', 'snow'];
const COSTUME_IDS = ['snowman', 'santa', 'rudolph', 'elf', 'ginger', 'karina-santa'];
const ANIMATIONS = ['idle', 'walk', 'wave', 'dance', 'jump', 'throw'];

function emptyStore() {
  return { version: 1, rooms: {} };
}

function loadStore() {
  try {
    const raw = fs.readFileSync(TREES_FILE, 'utf8');
    const parsed = JSON.parse(raw);
    if (!parsed || typeof parsed !== 'object' || !parsed.rooms) return emptyStore();
    return parsed;
  } catch (err) {
    return emptyStore();
  }
}

let store = loadStore();
let saveTimer = null;
let saving = false;

function scheduleSave() {
  if (saveTimer) return;
  saveTimer = setTimeout(() => {
    saveTimer = null;
    persistStore();
  }, 600);
}

function persistStore() {
  if (saving) {
    scheduleSave();
    return;
  }
  saving = true;
  try {
    fs.mkdirSync(DATA_DIR, { recursive: true });
    const tmp = TREES_FILE + '.tmp';
    fs.writeFileSync(tmp, JSON.stringify(store));
    fs.renameSync(tmp, TREES_FILE);
  } catch (err) {
    console.warn('[trees] save failed:', err.message);
  } finally {
    saving = false;
  }
}

function roomTrees(room) {
  const r = store.rooms[room];
  if (!r || !r.trees) return [];
  return Object.values(r.trees).sort((a, b) => (a.created || 0) - (b.created || 0));
}

function roomWishes(room) {
  const r = store.rooms[room];
  if (!r || !Array.isArray(r.wishes)) return [];
  return r.wishes.slice(0, 60);
}

function addWish(room, text) {
  const clean = clampStr(text, 80);
  if (!clean) return null;
  if (!store.rooms[room]) store.rooms[room] = { trees: {}, wishes: [] };
  const r = store.rooms[room];
  if (!Array.isArray(r.wishes)) r.wishes = [];
  const wish = { id: newId(), text: clean, at: Date.now() };
  r.wishes.unshift(wish);
  if (r.wishes.length > 200) r.wishes.length = 200;
  scheduleSave();
  return wish;
}

/** Whitelist and clamp an incoming tree design. Never trust the client. */
function sanitizeTree(raw, room) {
  if (!raw || typeof raw !== 'object') return null;

  const id = clampStr(raw.id, LIMITS.id) || 'tree-' + Math.random().toString(36).slice(2, 10);
  const ornaments = [];
  if (Array.isArray(raw.ornaments)) {
    for (const o of raw.ornaments.slice(0, 40)) {
      if (!o || typeof o !== 'object') continue;
      const slot = Math.round(num(o.slot, 0, 35, -1));
      if (slot < 0) continue;
      ornaments.push({
        slot,
        kind: oneOf(o.kind, ORNAMENT_KINDS, 'ball'),
        color: hexColor(o.color, '#ff3b3b'),
      });
    }
  }

  const lights = raw.lights && typeof raw.lights === 'object' ? raw.lights : {};
  const design = {
    id,
    room,
    owner: clampStr(raw.owner, LIMITS.name) || '이름없는 눈사람',
    message: clampStr(raw.message, LIMITS.message),
    style: oneOf(raw.style, TREE_STYLES, 'classic'),
    topper: oneOf(raw.topper, TREE_TOPPERS, 'star'),
    lights: {
      palette: oneOf(lights.palette, LIGHT_PALETTES, 'rainbow'),
      pattern: oneOf(lights.pattern, LIGHT_PATTERNS, 'twinkle'),
      speed: num(lights.speed, 0.2, 3, 1),
    },
    ornaments,
    created: Number(raw.created) || Date.now(),
    updated: Date.now(),
  };

  if (JSON.stringify(design).length > TREE_MAX_BYTES) {
    design.ornaments = design.ornaments.slice(0, 20);
    design.message = design.message.slice(0, 60);
  }
  if (JSON.stringify(design).length > TREE_MAX_BYTES) return null;
  return design;
}

function upsertTree(room, design) {
  if (!store.rooms[room]) store.rooms[room] = { trees: {} };
  const roomObj = store.rooms[room];
  const list = Object.keys(roomObj.trees);
  if (!roomObj.trees[design.id] && list.length >= MAX_TREES_PER_ROOM) {
    // Replace the oldest tree so the plaza never grows without bound.
    let oldestId = null;
    let oldest = Infinity;
    for (const tid of list) {
      const t = roomObj.trees[tid];
      if ((t.updated || 0) < oldest) {
        oldest = t.updated || 0;
        oldestId = tid;
      }
    }
    if (oldestId) delete roomObj.trees[oldestId];
  }
  const prev = roomObj.trees[design.id];
  design.created = prev && prev.created ? prev.created : design.created;
  roomObj.trees[design.id] = design;
  scheduleSave();
  return design;
}

/* ------------------------------------------------------------------ */
/* Express app                                                        */
/* ------------------------------------------------------------------ */

const app = express();
app.disable('x-powered-by');
app.use(express.json({ limit: '64kb' }));

app.get('/api/health', (req, res) => {
  let players = 0;
  for (const clients of rooms.values()) players += clients.size;
  res.json({
    ok: true,
    uptime: Math.round(process.uptime()),
    rooms: rooms.size,
    players,
    trees: Object.keys(store.rooms).reduce(
      (sum, r) => sum + Object.keys(store.rooms[r].trees || {}).length,
      0
    ),
    wishes: Object.keys(store.rooms).reduce(
      (sum, r) => sum + (Array.isArray(store.rooms[r].wishes) ? store.rooms[r].wishes.length : 0),
      0
    ),
  });
});

app.get('/api/trees', (req, res) => {
  const room = clampStr(req.query.room, LIMITS.room) || 'square';
  res.json({ ok: true, room, trees: roomTrees(room) });
});

app.get('/api/wishes', (req, res) => {
  const room = clampStr(req.query.room, LIMITS.room) || 'square';
  res.json({ ok: true, room, wishes: roomWishes(room) });
});

app.post('/api/wishes', (req, res) => {
  const body = req.body || {};
  const room = clampStr(body.room, LIMITS.room) || 'square';
  const wish = addWish(room, body.text);
  if (!wish) return res.status(400).json({ ok: false, error: 'empty_wish' });
  broadcast(room, { t: 'wish', wish });
  res.json({ ok: true, wish });
});

app.get('/api/tree/:id', (req, res) => {
  const id = clampStr(req.params.id, LIMITS.id);
  for (const roomName of Object.keys(store.rooms)) {
    const found = store.rooms[roomName].trees[id];
    if (found) return res.json({ ok: true, tree: found, room: roomName });
  }
  res.status(404).json({ ok: false, error: 'tree_not_found' });
});

app.post('/api/trees', (req, res) => {
  const body = req.body || {};
  const room = clampStr(body.room, LIMITS.room) || 'square';
  const design = sanitizeTree(body.tree, room);
  if (!design) return res.status(400).json({ ok: false, error: 'invalid_tree' });
  upsertTree(room, design);
  broadcast(room, { t: 'tree', tree: design });
  res.json({ ok: true, id: design.id, tree: design });
});

app.use(
  express.static(PUBLIC_DIR, {
    maxAge: process.env.NODE_ENV === 'production' ? '1h' : 0,
    index: false,
    setHeaders(res, filePath) {
      if (filePath.endsWith('three.module.js')) {
        res.setHeader('Cache-Control', 'public, max-age=604800, immutable');
      }
    },
  })
);

// Single page app: everything else renders the plaza.
app.get('*', (req, res) => {
  res.sendFile(path.join(PUBLIC_DIR, 'index.html'));
});

/* ------------------------------------------------------------------ */
/* HTTP + WebSocket                                                   */
/* ------------------------------------------------------------------ */

const server = http.createServer(app);
const wss = new WebSocketServer({ server, path: '/ws', maxPayload: 32 * 1024 });

/** roomName -> Map<clientId, client> */
const rooms = new Map();

function newId() {
  return Math.random().toString(36).slice(2, 10);
}

function roomOf(client) {
  return client.room || 'square';
}

function broadcast(room, message, exceptId) {
  const clients = rooms.get(room);
  if (!clients) return;
  const data = JSON.stringify(message);
  for (const [id, client] of clients) {
    if (id === exceptId) continue;
    send(client, data);
  }
}

function send(client, data) {
  if (!client || client.socket.readyState !== 1) return;
  try {
    client.socket.send(typeof data === 'string' ? data : JSON.stringify(data));
  } catch (err) {
    /* ignore broken pipe */
  }
}

function publicPlayer(client) {
  return {
    id: client.id,
    name: client.name,
    costume: client.costume,
    x: client.x,
    z: client.z,
    ry: client.ry,
    anim: client.anim,
    treeId: client.treeId,
  };
}

function joinRoom(client, room) {
  client.room = room;
  if (!rooms.has(room)) rooms.set(room, new Map());
  const members = rooms.get(room);

  if (members.size >= MAX_PLAYERS_PER_ROOM) {
    send(client, { t: 'error', code: 'room_full' });
    try {
      client.socket.close(4001, 'room full');
    } catch (err) {}
    return;
  }

  // Strip any characters that could confuse the protocol.
  client.name = clampStr(client.name, LIMITS.name) || '익명의 눈사람';
  client.costume = oneOf(client.costume, COSTUME_IDS, 'snowman');

  const others = [];
  for (const [id, other] of members) {
    if (id === client.id) continue;
    others.push(publicPlayer(other));
  }
  members.set(client.id, client);

  send(client, {
    t: 'welcome',
    id: client.id,
    room,
    players: others,
    trees: roomTrees(room),
    wishes: roomWishes(room),
    count: members.size,
  });
  broadcast(room, { t: 'join', player: publicPlayer(client), count: members.size }, client.id);
}

wss.on('connection', (socket, req) => {
  const client = {
    id: newId(),
    socket,
    room: null,
    name: '',
    costume: 'snowman',
    x: 0,
    z: 12,
    ry: 0,
    anim: 'idle',
    treeId: null,
    joined: false,
    lastMove: 0,
    lastSay: 0,
    lastRename: 0,
    alive: true,
  };

  let queryRoom = 'square';
  try {
    const url = new URL(req.url, 'http://localhost');
    queryRoom = clampStr(url.searchParams.get('room'), LIMITS.room) || 'square';
  } catch (err) {}

  socket.on('pong', () => {
    client.alive = true;
  });

  socket.on('message', (raw) => {
    let msg;
    try {
      msg = JSON.parse(raw.toString());
    } catch (err) {
      return;
    }
    if (!msg || typeof msg !== 'object') return;
    const type = typeof msg.t === 'string' ? msg.t : typeof msg.type === 'string' ? msg.type : '';
    if (!type) return;

    switch (type) {
      case 'hello': {
        if (client.joined) return;
        client.name = clampStr(msg.name, LIMITS.name) || '익명의 눈사람';
        client.costume = oneOf(msg.costume, COSTUME_IDS, 'snowman');
        client.treeId = clampStr(msg.treeId, LIMITS.id) || null;
        client.joined = true;
        joinRoom(client, queryRoom);
        break;
      }
      case 'move': {
        if (!client.joined) return;
        const now = Date.now();
        if (now - client.lastMove < MOVE_MIN_INTERVAL_MS) return;
        client.lastMove = now;
        client.x = num(msg.x, -40, 40, client.x);
        client.z = num(msg.z, -40, 40, client.z);
        client.ry = num(msg.ry, -Math.PI * 4, Math.PI * 4, client.ry);
        client.anim = oneOf(msg.anim, ANIMATIONS, 'idle');
        if (msg.costume) {
          client.costume = oneOf(msg.costume, COSTUME_IDS, client.costume);
        }
        broadcast(
          roomOf(client),
          {
            t: 'state',
            id: client.id,
            x: client.x,
            z: client.z,
            ry: client.ry,
            anim: client.anim,
            costume: client.costume,
          },
          client.id
        );
        break;
      }
      case 'rename': {
        if (!client.joined) return;
        const now = Date.now();
        if (now - client.lastRename < RENAME_MIN_INTERVAL_MS) return;
        client.lastRename = now;
        const name = cleanName(msg.name, client.name);
        if (!name) return;
        client.name = name;
        // Broadcast to everyone including the sender so every screen shows
        // the canonical name the server accepted.
        broadcast(roomOf(client), {
          t: 'player_renamed',
          type: 'player_renamed',
          id: client.id,
          name: client.name,
        });
        break;
      }
      case 'say': {
        if (!client.joined) return;
        const now = Date.now();
        if (now - client.lastSay < 700) return;
        client.lastSay = now;
        const text = clampStr(msg.text, 60);
        if (!text) return;
        broadcast(roomOf(client), { t: 'say', id: client.id, name: client.name, text }, client.id);
        break;
      }
      case 'throw': {
        if (!client.joined) return;
        broadcast(
          roomOf(client),
          {
            t: 'throw',
            id: client.id,
            x: num(msg.x, -40, 40, client.x),
            z: num(msg.z, -40, 40, client.z),
            dx: num(msg.dx, -1, 1, 0),
            dz: num(msg.dz, -1, 1, 0),
            power: num(msg.power, 0, 1.4, 0.7),
          },
          client.id
        );
        break;
      }
      case 'dance': {
        if (!client.joined) return;
        broadcast(
          roomOf(client),
          { t: 'dance', id: client.id, x: client.x, z: client.z },
          client.id
        );
        break;
      }
      case 'hit': {
        if (!client.joined) return;
        const target = rooms.get(roomOf(client))?.get(clampStr(msg.id, LIMITS.id));
        if (!target) return;
        broadcast(
          roomOf(client),
          { t: 'hit', id: target.id, by: client.id, power: num(msg.power, 0, 1, 0.6) },
          client.id
        );
        send(target, { t: 'hit', id: target.id, by: client.id, power: num(msg.power, 0, 1, 0.6) });
        break;
      }
      case 'wish': {
        if (!client.joined) return;
        const wish = addWish(roomOf(client), msg.text);
        if (!wish) return;
        broadcast(roomOf(client), { t: 'wish', wish });
        break;
      }
      case 'tree': {
        if (!client.joined) return;
        const design = sanitizeTree(msg.tree, roomOf(client));
        if (!design) return;
        design.id = client.treeId || design.id || 'tree-' + client.id;
        design.owner = design.owner || client.name;
        upsertTree(roomOf(client), design);
        client.treeId = design.id;
        broadcast(roomOf(client), { t: 'tree', tree: design }, client.id);
        send(client, { t: 'tree_saved', tree: design });
        break;
      }
      case 'ping': {
        send(client, { t: 'pong', time: msg.time || 0 });
        break;
      }
      default:
        break;
    }
  });

  socket.on('close', () => {
    const room = roomOf(client);
    const members = rooms.get(room);
    if (members && members.get(client.id) === client) {
      members.delete(client.id);
      broadcast(room, { t: 'leave', id: client.id, count: members.size });
      if (members.size === 0) rooms.delete(room);
    }
  });

  socket.on('error', () => {
    try {
      socket.close();
    } catch (err) {}
  });
});

const heartbeat = setInterval(() => {
  for (const socket of wss.clients) {
    if (socket.readyState !== 1) continue;
    if (socket.isAlive === false) {
      socket.terminate();
      continue;
    }
    socket.isAlive = false;
    try {
      socket.ping();
    } catch (err) {}
  }
}, 30000);
heartbeat.unref();

wss.on('connection', (socket) => {
  // second listener only marks liveness (the main handler above does the work)
  socket.isAlive = true;
  socket.on('pong', () => {
    socket.isAlive = true;
  });
});

/* ------------------------------------------------------------------ */
/* Start                                                              */
/* ------------------------------------------------------------------ */

server.listen(PORT, () => {
  console.log(`🎄 산타 광장 ready → http://localhost:${PORT}`);
  console.log(`   data: ${TREES_FILE}`);
});

function shutdown(signal) {
  console.log(`\n[${signal}] closing…`);
  clearInterval(heartbeat);
  wss.close();
  server.close(() => process.exit(0));
  setTimeout(() => process.exit(0), 3000).unref();
}
process.on('SIGINT', () => shutdown('SIGINT'));
process.on('SIGTERM', () => shutdown('SIGTERM'));
