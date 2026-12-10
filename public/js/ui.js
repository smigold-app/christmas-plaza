/* All DOM UI: entry card, HUD, panels, costumed selection, tree decorator. */

import {
  COSTUMES,
  TREE_STYLES,
  LIGHT_PALETTES,
  LIGHT_PATTERNS,
  TOPPERS,
  ORNAMENT_KINDS,
  ORNAMENT_COLORS,
  CAROLS,
  randomNickname,
  DEFAULT_ROOM,
} from './config.js';

const $ = (sel, root = document) => root.querySelector(sel);
const $$ = (sel, root = document) => [...root.querySelectorAll(sel)];

function el(tag, className, html) {
  const node = document.createElement(tag);
  if (className) node.className = className;
  if (html != null) node.innerHTML = html;
  return node;
}

function escapeHtml(text) {
  return String(text)
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}

function timeAgo(timestamp) {
  const diff = Math.max(0, Date.now() - (Number(timestamp) || Date.now()));
  const minutes = Math.floor(diff / 60000);
  if (minutes < 1) return '방금';
  if (minutes < 60) return minutes + '분 전';
  const hours = Math.floor(minutes / 60);
  if (hours < 24) return hours + '시간 전';
  return Math.floor(hours / 24) + '일 전';
}

export class PlazaUI {
  constructor(callbacks = {}) {
    this.cb = callbacks;
    this.selectedCostume = 'snowman';
    this.design = null;
    this.ornament = { kind: 'ball', color: ORNAMENT_COLORS[0] };
    this.decorateMode = false;
    this.openPanel = null;
    this._toastTimer = null;
    this._hintTimer = null;

    if ('ontouchstart' in window || window.matchMedia('(pointer: coarse)').matches) {
      document.body.classList.add('touch');
    }
  }

  init() {
    this._buildEntry();
    this._buildCostumePanel();
    this._buildSoundPanel();
    this._buildTreePanel();
    this._buildWishPanel();
    this._buildAdventPanel();
    this._buildGauge();
    this._wirePanels();
    this._wireActions();
    this._wireJoystick();
  }

  /* ---------------- gauge, photo, lighting ---------------- */
  _buildGauge() {
    const summon = $('#gaugeSummon');
    summon?.addEventListener('click', () => this.cb.onSummonBots?.());
    $('#photoBtn')?.addEventListener('click', () => this.cb.onPhoto?.());
    $('#lightBtn')?.addEventListener('click', () => this.cb.onLighting?.());
    $('#contextAction')?.addEventListener('click', () => this.cb.onContext?.());
    $('#rideExit')?.addEventListener('click', () => this.cb.onRideExit?.());
  }

  setGauge({ count = 0, need = 100, charge = 0, state = 'idle', extra = '' } = {}) {
    const gauge = $('#treeGauge');
    if (!gauge) return;
    $('#gaugeCount').textContent = String(count);
    const fill = state === 'charging' ? charge * 100 : Math.min(100, (count / need) * 100);
    $('#gaugeFill').style.width = Math.max(0, Math.min(100, fill)) + '%';
    gauge.classList.toggle('active', state === 'charging');
    gauge.classList.toggle('charged', state === 'fallen' || state === 'down' || state === 'gone' || state === 'rising');
    let msg = '대왕 트리 소원 성취까지 100명의 기운을 모아 보세요';
    if (state === 'charging') msg = '✨ 100명의 기운이 모이고 있어요… 잠시 후 대왕 트리가 쓰러져요!';
    else if (state === 'falling') msg = '쿠우웅—! 대왕 트리가 쓰러지고 있어요';
    else if (state === 'down') msg = '🎉 100명의 기운이 모여 소원이 성취됐어요!';
    else if (state === 'sinking') msg = '🎉 소원 성취! 금빛 별가루가 내려요';
    else if (state === 'gone') msg = '마법에 걸린 트리… 곧 다시 솟아올라요';
    else if (state === 'rising') msg = '🌟 대왕 트리가 다시 반짝이며 솟아오르고 있어요';
    else if (count > 0) msg = `지금 ${count}명의 기운이 트리 주변에 모였어요`;
    if (extra) msg += ` · ${extra}`;
    const msgNode = $('#gaugeMsg');
    if (msgNode) msgNode.textContent = msg;
  }

  setSummonActive(active) {
    const btn = $('#gaugeSummon');
    if (btn) btn.textContent = active ? '테스트 NPC 해제' : '테스트 NPC';
  }

  showContext(label) {
    const btn = $('#contextAction');
    if (!btn) return;
    btn.textContent = label;
    btn.classList.remove('hidden');
  }

  hideContext() {
    $('#contextAction')?.classList.add('hidden');
  }

  setRiding(riding) {
    $('#rideExit')?.classList.toggle('hidden', !riding);
    if (riding) $('#contextAction')?.classList.add('hidden');
  }

  flash() {
    const node = $('#flash');
    if (!node) return;
    node.classList.add('on');
    setTimeout(() => node.classList.remove('on'), 90);
  }

  /* ---------------- wish notes ---------------- */
  _buildWishPanel() {
    $('#wishSend')?.addEventListener('click', () => {
      const input = $('#wishInput');
      const text = (input.value || '').trim().slice(0, 80);
      if (!text) return;
      input.value = '';
      this.cb.onWishSend?.(text);
    });

    const suggestions = [
      ['💰', '올해 돈복 터지게 해주세요'],
      ['🍀', '하는 일마다 술술 풀리게'],
      ['✨', '좋은 인연·건강 가득'],
      ['🚀', '대박 나게 해주세요'],
    ];
    const chips = $('#wishChips');
    if (chips) {
      for (const [emoji, text] of suggestions) {
        const btn = el('button', '', `${emoji} ${text}`);
        btn.type = 'button';
        btn.addEventListener('click', () => {
          const input = $('#wishInput');
          if (input) input.value = text;
          this.cb.onWishSend?.(text);
          if (input) input.value = '';
        });
        chips.appendChild(btn);
      }
    }

    $('#blessingClose')?.addEventListener('click', () => this.hideBlessing());
    const blessing = $('#blessing');
    blessing?.addEventListener('click', (e) => {
      if (e.target === blessing) this.hideBlessing();
    });
  }

  showBlessing(fortune) {
    const card = $('#blessing');
    if (!card) return;
    $('#blessingFortune').textContent = fortune;
    card.classList.remove('hidden');
    clearTimeout(this._blessingTimer);
    this._blessingTimer = setTimeout(() => this.hideBlessing(), 14000);
  }

  hideBlessing() {
    $('#blessing')?.classList.add('hidden');
    clearTimeout(this._blessingTimer);
  }

  renderWishes(wishes = []) {
    const list = $('#wishList');
    if (!list) return;
    list.innerHTML = '';
    $('#wishCount').textContent = String(wishes.length);
    if (!wishes.length) {
      list.appendChild(el('p', 'tiny', '아직 소원이 없어요. 첫 번째 소원을 달아 보세요!'));
      return;
    }
    for (const wish of wishes.slice(0, 50)) {
      const item = el('div', 'wish-item', `${escapeHtml(wish.text)}<span>${timeAgo(wish.at)}</span>`);
      list.appendChild(item);
    }
  }

  /* ---------------- advent calendar ---------------- */
  _buildAdventPanel() {
    this.advent = { today: 0, opened: [], collection: [] };
  }

  renderAdvent(state) {
    this.advent = state;
    const grid = $('#adventGrid');
    if (!grid) return;
    grid.innerHTML = '';
    for (let day = 1; day <= 25; day++) {
      const btn = el('button', 'advent-day', String(day));
      btn.type = 'button';
      if (state.opened.includes(day)) btn.classList.add('opened');
      if (day > state.today) btn.classList.add('locked');
      if (day === state.today) btn.classList.add('today');
      btn.addEventListener('click', () => {
        if (day <= state.today && !state.opened.includes(day)) this.cb.onAdventOpen?.(day);
      });
      grid.appendChild(btn);
    }
    const coll = $('#adventCollection');
    coll.innerHTML = '';
    if (!state.collection.length) {
      coll.appendChild(el('p', 'tiny', '아직 모은 오너먼트가 없어요.'));
    }
    state.collection.forEach((item) => {
      const btn = el('button', '', `${item.emoji || '🎄'} ${item.name}`);
      btn.type = 'button';
      btn.dataset.day = String(item.day);
      btn.addEventListener('click', () => this.cb.onAdventPick?.(item));
      coll.appendChild(btn);
    });
    const count = $('#adventCount');
    if (count) count.textContent = `${state.collection.length} / 25`;
  }

  setOrnament(item) {
    this.ornament = { kind: item.kind, color: item.color };
    this.syncTreePanel();
  }

  /* ---------------- entry ---------------- */
  _buildEntry() {
    const nickname = $('#nickname');
    nickname.value = randomNickname();

    const grid = $('#entryCostumes');
    COSTUMES.forEach((c) => {
      const btn = el('button', c.id === this.selectedCostume ? 'on' : '', `<i>${c.emoji}</i>${c.name}`);
      btn.type = 'button';
      btn.dataset.costume = c.id;
      btn.addEventListener('click', () => {
        this.selectedCostume = c.id;
        $$('#entryCostumes button').forEach((b) => b.classList.toggle('on', b.dataset.costume === c.id));
        this.cb.onPreviewCostume?.(c.id);
        this.cb.onSound?.('click');
      });
      grid.appendChild(btn);
    });

    const params = new URLSearchParams(location.search);
    const roomInput = $('#roomInput');
    roomInput.value = (params.get('room') || DEFAULT_ROOM).slice(0, 20);

    $('#enterBtn').addEventListener('click', () => {
      const name = (nickname.value || '').trim().slice(0, 16) || randomNickname();
      nickname.value = name;
      const room = (roomInput.value || DEFAULT_ROOM).trim().replace(/[^\w가-힣-]/g, '').slice(0, 20) || DEFAULT_ROOM;
      this.cb.onEnter?.({ name, room, costume: this.selectedCostume });
    });

    nickname.addEventListener('keydown', (e) => {
      if (e.key === 'Enter') $('#enterBtn').click();
    });
    roomInput.addEventListener('keydown', (e) => {
      if (e.key === 'Enter') $('#enterBtn').click();
    });
  }

  hideEntry() {
    const entry = $('#entry');
    entry.classList.add('gone');
    setTimeout(() => entry.classList.add('hidden'), 500);
    $('#hud').classList.remove('hidden');
  }

  /* ---------------- costume panel ---------------- */
  _buildCostumePanel() {
    const list = $('#costumeList');
    COSTUMES.forEach((c) => {
      const btn = el('button', '', `<i>${c.emoji}</i><span>${c.name}</span>`);
      btn.type = 'button';
      btn.dataset.costume = c.id;
      btn.addEventListener('click', () => {
        this.setCostume(c.id);
        this.cb.onCostume?.(c.id);
        this.cb.onSound?.('click');
      });
      list.appendChild(btn);
    });

    const input = $('#renameInput');
    const submit = () => {
      const raw = input ? input.value : '';
      this.cb.onRename?.(raw);
    };
    $('#renameBtn')?.addEventListener('click', submit);
    input?.addEventListener('keydown', (e) => {
      if (e.key === 'Enter') {
        e.preventDefault();
        submit();
      }
    });
  }

  /** Keep the rename field showing the nickname in use right now. */
  setNickname(name) {
    const input = $('#renameInput');
    if (input && name) input.value = name;
  }

  setCostume(id) {
    this.selectedCostume = id;
    $$('#costumeList button').forEach((b) => b.classList.toggle('on', b.dataset.costume === id));
    $$('#entryCostumes button').forEach((b) => b.classList.toggle('on', b.dataset.costume === id));
  }

  /* ---------------- sound panel ---------------- */
  _buildSoundPanel() {
    const map = [
      ['master', 'vol-master', 'out-master'],
      ['ambient', 'vol-ambient', 'out-ambient'],
      ['music', 'vol-music', 'out-music'],
      ['sfx', 'vol-sfx', 'out-sfx'],
    ];
    map.forEach(([bus, inputId, outId]) => {
      const input = $('#' + inputId);
      const out = $('#' + outId);
      input.addEventListener('input', () => {
        const value = Number(input.value) / 100;
        out.textContent = input.value + '%';
        this.cb.onVolume?.(bus, value);
      });
    });

    const list = $('#carolList');
    CAROLS.forEach((c) => {
      const btn = el('button', '', c.name);
      btn.type = 'button';
      btn.dataset.carol = c.id;
      btn.addEventListener('click', () => {
        this.cb.onCarol?.(c.id);
        $$('#carolList button').forEach((b) => b.classList.toggle('on', b.dataset.carol === c.id));
      });
      list.appendChild(btn);
    });
    $('#carolStop').addEventListener('click', () => {
      this.cb.onCarol?.(null);
      $$('#carolList button').forEach((b) => b.classList.remove('on'));
    });
  }

  setCarol(id) {
    $$('#carolList button').forEach((b) => b.classList.toggle('on', b.dataset.carol === id));
  }

  /* ---------------- tree panel ---------------- */
  _buildTreePanel() {
    const styleList = $('#styleList');
    TREE_STYLES.forEach((s) => {
      const btn = el('button', '', `<span>${s.name}</span>`);
      btn.type = 'button';
      btn.dataset.style = s.id;
      btn.style.background = `linear-gradient(160deg, ${s.layers[0]}, ${s.layers[1]} 55%, ${s.layers[2]})`;
      btn.style.color = s.id === 'snow' ? '#2a3a55' : '#fff';
      btn.addEventListener('click', () => this._changeDesign({ style: s.id }));
      styleList.appendChild(btn);
    });

    const paletteList = $('#paletteList');
    LIGHT_PALETTES.forEach((p) => {
      const btn = el('button', p.name ? '' : '');
      btn.type = 'button';
      btn.dataset.palette = p.id;
      btn.title = p.name;
      btn.innerHTML = `<span>${p.name}</span>`;
      btn.style.background = `linear-gradient(135deg, ${p.colors.join(',')})`;
      btn.style.textShadow = '0 1px 3px rgba(0,0,0,.75)';
      btn.style.fontSize = '9.5px';
      btn.addEventListener('click', () => this._changeDesign({ lights: { palette: p.id } }));
      paletteList.appendChild(btn);
    });

    const patternList = $('#patternList');
    LIGHT_PATTERNS.forEach((p) => {
      const btn = el('button', '', p.name);
      btn.type = 'button';
      btn.dataset.pattern = p.id;
      btn.addEventListener('click', () => this._changeDesign({ lights: { pattern: p.id } }));
      patternList.appendChild(btn);
    });

    const speed = $('#lightSpeed');
    speed.addEventListener('input', () => {
      const value = Number(speed.value) / 100;
      $('#out-speed').textContent = value.toFixed(1) + 'x';
      this._changeDesign({ lights: { speed: value } }, { silent: true });
    });
    speed.addEventListener('change', () => this.cb.onTreeCommit?.(this.getDesign()));

    const kinds = $('#ornamentKindList');
    ORNAMENT_KINDS.forEach((k) => {
      const btn = el('button', k.id === this.ornament.kind ? 'on' : '', `${k.emoji} ${k.name}`);
      btn.type = 'button';
      btn.dataset.kind = k.id;
      btn.addEventListener('click', () => {
        this.ornament.kind = k.id;
        $$('#ornamentKindList button').forEach((b) => b.classList.toggle('on', b.dataset.kind === k.id));
        this.cb.onSound?.('click');
      });
      kinds.appendChild(btn);
    });

    const colors = $('#ornamentColorList');
    ORNAMENT_COLORS.forEach((color, i) => {
      const btn = el('button', i === 0 ? 'on' : '');
      btn.type = 'button';
      btn.dataset.color = color;
      btn.style.background = color;
      btn.addEventListener('click', () => {
        this.ornament.color = color;
        $$('#ornamentColorList button').forEach((b) => b.classList.toggle('on', b.dataset.color === color));
      });
      colors.appendChild(btn);
    });

    $('#autoDecorate').addEventListener('click', () => {
      const slots = Array.from({ length: 24 }, (_, i) => i).sort(() => Math.random() - 0.5);
      const count = 8 + Math.floor(Math.random() * 6);
      const ornaments = slots.slice(0, count).map((slot, i) => ({
        slot,
        kind: ORNAMENT_KINDS[(i + Math.floor(Math.random() * 3)) % ORNAMENT_KINDS.length].id,
        color: ORNAMENT_COLORS[Math.floor(Math.random() * ORNAMENT_COLORS.length)],
      }));
      this._changeDesign({ ornaments });
      this.cb.onSound?.('bell');
    });

    $('#clearOrnaments').addEventListener('click', () => {
      this._changeDesign({ ornaments: [] });
      this.cb.onSound?.('click');
    });

    const toppers = $('#topperList');
    TOPPERS.forEach((t) => {
      const btn = el('button', '', `<span>${t.emoji}</span>${t.name}`);
      btn.type = 'button';
      btn.dataset.topper = t.id;
      btn.addEventListener('click', () => this._changeDesign({ topper: t.id }));
      toppers.appendChild(btn);
    });

    $$('#treeTabs button').forEach((tab) => {
      tab.addEventListener('click', () => {
        $$('#treeTabs button').forEach((b) => b.classList.toggle('on', b === tab));
        $$('.tab-body').forEach((body) =>
          body.classList.toggle('hidden', body.dataset.tabBody !== tab.dataset.tab)
        );
      });
    });

    const ownerInput = $('#treeOwner');
    const messageInput = $('#treeMessage');
    let nameTimer = null;
    const pushName = () => {
      this._changeDesign(
        { owner: ownerInput.value.trim().slice(0, 24), message: messageInput.value.trim().slice(0, 120) },
        { silent: true }
      );
    };
    const commitName = () => {
      clearTimeout(nameTimer);
      nameTimer = setTimeout(pushName, 400);
    };
    ownerInput.addEventListener('input', commitName);
    messageInput.addEventListener('input', commitName);

    $('#saveTree').addEventListener('click', () => {
      clearTimeout(nameTimer);
      pushName();
      this.cb.onTreeSave?.(this.getDesign());
    });
    $('#shareTree').addEventListener('click', () => this.cb.onShareTree?.());
    $('#treeDone').addEventListener('click', () => {
      this.cb.onTreeCommit?.(this.getDesign());
      this.cb.onCloseDecorate?.();
    });
  }

  _changeDesign(patch, opts = {}) {
    if (!this.design) return;
    const next = { ...this.design };
    if (patch.style) next.style = patch.style;
    if (patch.topper) next.topper = patch.topper;
    if (patch.ornaments) next.ornaments = patch.ornaments;
    if (patch.owner !== undefined) next.owner = patch.owner;
    if (patch.message !== undefined) next.message = patch.message;
    if (patch.lights) next.lights = { ...next.lights, ...patch.lights };
    this.design = next;
    this.syncTreePanel();
    this.cb.onTreeDesignChange?.(this.getDesign(), opts);
    if (!opts.silent) this.cb.onSound?.('click');
  }

  setDesign(design, { decorate = this.decorateMode } = {}) {
    this.design = design;
    this.decorateMode = decorate;
    if (!design) return;
    $('#treeOwner').value = design.owner || '';
    $('#treeMessage').value = design.message || '';
    $('#lightSpeed').value = Math.round((design.lights.speed || 1) * 100);
    $('#out-speed').textContent = (design.lights.speed || 1).toFixed(1) + 'x';
    this.syncTreePanel();
  }

  syncTreePanel() {
    const d = this.design;
    if (!d) return;
    $$('#styleList button').forEach((b) => b.classList.toggle('on', b.dataset.style === d.style));
    $$('#paletteList button').forEach((b) => b.classList.toggle('on', b.dataset.palette === d.lights.palette));
    $$('#patternList button').forEach((b) => b.classList.toggle('on', b.dataset.pattern === d.lights.pattern));
    $$('#topperList button').forEach((b) => b.classList.toggle('on', b.dataset.topper === d.topper));
    $$('#ornamentKindList button').forEach((b) => b.classList.toggle('on', b.dataset.kind === this.ornament.kind));
    $$('#ornamentColorList button').forEach((b) => b.classList.toggle('on', b.dataset.color === this.ornament.color));
    $('#ornCount').textContent = `${d.ornaments.length} / 24`;
    if (this.decorateMode) {
      $('#decorTip').innerHTML = '트리 위 <b>점선 동그라미</b>를 눌러 장식을 달아 보세요. 단 장식을 다시 누르면 빠져요.';
    }
  }

  getDesign() {
    return this.design ? { ...this.design, lights: { ...this.design.lights }, ornaments: [...this.design.ornaments] } : null;
  }

  getOrnament() {
    return { ...this.ornament };
  }

  setDecorateMode(on) {
    this.decorateMode = on;
    this.setDesign(this.design, { decorate: on });
  }

  setTreeStatus(text) {
    const node = $('#treeStatus');
    if (node) node.textContent = text;
  }

  /* ---------------- panels ---------------- */
  _wirePanels() {
    $$('[data-panel]').forEach((btn) => {
      btn.addEventListener('click', () => {
        const name = btn.dataset.panel;
        if (this.openPanel === name) this.closePanels();
        else this.open(name);
        this.cb.onSound?.('click');
      });
    });
    $$('.panel [data-close]').forEach((btn) => {
      btn.addEventListener('click', () => this.closePanels());
    });
    $$('.panel').forEach((panel) => {
      panel.addEventListener('pointerdown', (e) => e.stopPropagation());
    });
  }

  open(name) {
    this.closePanels({ keep: name });
    const panel = $('#panel-' + name);
    if (!panel) return;
    panel.classList.add('open');
    this.openPanel = name;
    $$('[data-panel]').forEach((b) => b.classList.toggle('on', b.dataset.panel === name));
    this.cb.onPanelOpen?.(name);
  }

  closePanels(opts = {}) {
    $$('.panel').forEach((panel) => {
      if (opts.keep && panel.id === 'panel-' + opts.keep) return;
      if (panel.classList.contains('open')) {
        panel.classList.remove('open');
        this.cb.onPanelClose?.(panel.id.replace('panel-', ''));
      }
    });
    if (!opts.keep) {
      this.openPanel = null;
      $$('[data-panel]').forEach((b) => b.classList.remove('on'));
    }
  }

  toggle(name) {
    if (this.openPanel === name) this.closePanels();
    else this.open(name);
  }

  /* ---------------- HUD ---------------- */
  _wireActions() {
    $$('#actionBar [data-gesture]').forEach((btn) => {
      btn.addEventListener('click', () => {
        this.cb.onGesture?.(btn.dataset.gesture);
        btn.classList.add('flash');
        setTimeout(() => btn.classList.remove('flash'), 180);
      });
    });
    $('#shareBtn').addEventListener('click', () => this.cb.onShare?.());
    $('#treeCardClose').addEventListener('click', () => this.hideTreeCard());
    $('#treeCardDecorate').addEventListener('click', () => this.cb.onDecorateOwnTree?.());
  }

  setPeople(count) {
    const node = $('#peopleCount');
    if (node) node.textContent = String(Math.max(1, count));
  }

  setTrees(count) {
    const node = $('#treeCount');
    if (node) node.textContent = String(count);
    const badge = $('#treeCountBadge');
    if (badge) badge.style.display = count > 0 ? '' : 'none';
  }

  setRoom(room) {
    const node = $('#roomLabel');
    if (node) node.textContent = room;
  }

  setConnection(status) {
    const badge = $('#roomBadge');
    if (!badge) return;
    const dot = badge.querySelector('.dot');
    if (!dot) return;
    if (status === 'online') {
      dot.style.background = '#34d399';
      dot.style.boxShadow = '0 0 10px #34d399';
    } else if (status === 'connecting') {
      dot.style.background = '#ffd479';
      dot.style.boxShadow = '0 0 10px #ffd479';
    } else {
      dot.style.background = '#f0484f';
      dot.style.boxShadow = '0 0 10px #f0484f';
    }
  }

  toast(text, { type = '', duration = 2600 } = {}) {
    const layer = $('#toastLayer');
    if (!layer) return;
    const node = el('div', 'toast ' + type, text);
    layer.appendChild(node);
    setTimeout(() => {
      node.classList.add('out');
      setTimeout(() => node.remove(), 320);
    }, duration);
  }

  hint(text, duration = 6000) {
    const layer = $('#hintLayer');
    if (!layer) return;
    layer.innerHTML = text;
    layer.classList.add('show');
    clearTimeout(this._hintTimer);
    if (duration > 0) {
      this._hintTimer = setTimeout(() => layer.classList.remove('show'), duration);
    }
  }

  hideHint() {
    $('#hintLayer')?.classList.remove('show');
  }

  showTreeCard({ owner, message, mine = false }) {
    const card = $('#treeCard');
    if (!card) return;
    $('#treeCardOwner').textContent = mine ? '내 트리' : `${owner || '누군가'}님의 트리`;
    $('#treeCardMsg').textContent = message || '아직 메시지가 없어요.';
    $('#treeCardDecorate').style.display = mine ? 'none' : '';
    card.classList.remove('hidden');
  }

  hideTreeCard() {
    $('#treeCard')?.classList.add('hidden');
  }

  /* ---------------- joystick ---------------- */
  _wireJoystick() {
    const stick = $('#joystick');
    if (!stick) return;
    const knob = stick.querySelector('i');
    let active = false;
    let id = null;
    const radius = 42;

    const update = (e) => {
      const rect = stick.getBoundingClientRect();
      const cx = rect.left + rect.width / 2;
      const cy = rect.top + rect.height / 2;
      let dx = e.clientX - cx;
      let dy = e.clientY - cy;
      const len = Math.hypot(dx, dy);
      if (len > radius) {
        dx = (dx / len) * radius;
        dy = (dy / len) * radius;
      }
      knob.style.transform = `translate(${dx}px, ${dy}px)`;
      const nx = dx / radius;
      const ny = dy / radius;
      const dead = Math.hypot(nx, ny) < 0.16;
      this.cb.onJoystick?.({ x: dead ? 0 : nx, y: dead ? 0 : -ny });
    };

    stick.addEventListener('pointerdown', (e) => {
      active = true;
      id = e.pointerId;
      stick.setPointerCapture?.(e.pointerId);
      update(e);
    });
    stick.addEventListener('pointermove', (e) => {
      if (!active || e.pointerId !== id) return;
      update(e);
    });
    const release = (e) => {
      if (!active || (e && e.pointerId !== id)) return;
      active = false;
      id = null;
      knob.style.transform = 'translate(0,0)';
      this.cb.onJoystick?.({ x: 0, y: 0 });
    };
    stick.addEventListener('pointerup', release);
    stick.addEventListener('pointercancel', release);
  }

  setLoadingDone() {
    const node = $('#loading');
    if (!node) return;
    node.classList.add('done');
    setTimeout(() => node.classList.add('hidden'), 700);
  }

  setLoadingText(text) {
    const node = $('#loadText');
    if (node) node.textContent = text;
  }
}
