/* WebSocket client: room presence, avatar state, gestures, snowballs, trees. */

export class Network {
  constructor(handlers = {}) {
    this.handlers = handlers;
    this.socket = null;
    this.id = null;
    this.room = 'square';
    this.connected = false;
    this.reconnectAttempt = 0;
    this._hello = null;
    this._lastSent = 0;
    this._lastState = null;
    this._closedByUs = false;
    this._reconnectTimer = null;
  }

  connect({ room, name, costume, treeId }) {
    this.room = room || 'square';
    this._hello = { name, costume, treeId: treeId || null };
    this._closedByUs = false;
    this._open();
  }

  _open() {
    if (this.socket) {
      try {
        this.socket.close();
      } catch (err) {}
      this.socket = null;
    }
    const proto = location.protocol === 'https:' ? 'wss:' : 'ws:';
    const url = `${proto}//${location.host}/ws?room=${encodeURIComponent(this.room)}`;
    let socket;
    try {
      socket = new WebSocket(url);
    } catch (err) {
      this._scheduleReconnect();
      return;
    }
    this.socket = socket;
    this.handlers.onStatus?.('connecting');

    socket.addEventListener('open', () => {
      this.connected = true;
      this.reconnectAttempt = 0;
      this.handlers.onStatus?.('online');
      this._raw({ t: 'hello', ...this._hello });
    });

    socket.addEventListener('message', (event) => {
      let msg;
      try {
        msg = JSON.parse(event.data);
      } catch (err) {
        return;
      }
      this._handle(msg);
    });

    socket.addEventListener('close', () => {
      this.connected = false;
      this.handlers.onStatus?.('offline');
      if (!this._closedByUs) this._scheduleReconnect();
    });

    socket.addEventListener('error', () => {
      this.handlers.onStatus?.('offline');
    });
  }

  _scheduleReconnect() {
    if (this._reconnectTimer) return;
    const delay = Math.min(12000, 800 * Math.pow(1.7, this.reconnectAttempt++));
    this._reconnectTimer = setTimeout(() => {
      this._reconnectTimer = null;
      if (!this._closedByUs) this._open();
    }, delay);
  }

  _handle(msg) {
    switch (msg.t) {
      case 'welcome':
        this.id = msg.id;
        this.handlers.onWelcome?.(msg);
        break;
      case 'join':
        this.handlers.onJoin?.(msg.player, msg.count);
        break;
      case 'leave':
        this.handlers.onLeave?.(msg.id, msg.count);
        break;
      case 'state':
        this.handlers.onState?.(msg);
        break;
      case 'say':
        this.handlers.onSay?.(msg);
        break;
      case 'throw':
        this.handlers.onThrow?.(msg);
        break;
      case 'tree':
        this.handlers.onTree?.(msg.tree);
        break;
      case 'wish':
        this.handlers.onWish?.(msg.wish);
        break;
      case 'dance':
        this.handlers.onDance?.(msg);
        break;
      case 'hit':
        this.handlers.onHit?.(msg);
        break;
      case 'player_renamed':
        this.handlers.onPlayerRenamed?.(msg.id, msg.name);
        break;
      case 'tree_saved':
        this.handlers.onTreeSaved?.(msg.tree);
        break;
      case 'error':
        this.handlers.onError?.(msg);
        break;
      case 'pong':
        break;
      default:
        break;
    }
  }

  _raw(obj) {
    if (!this.socket || this.socket.readyState !== 1) return;
    try {
      this.socket.send(JSON.stringify(obj));
    } catch (err) {}
  }

  sendMove(x, z, ry, anim, costume) {
    if (!this.connected) return;
    const now = performance.now();
    const rounded = [x.toFixed(2), z.toFixed(2), ry.toFixed(2), anim, costume].join('|');
    if (rounded === this._lastState) return;
    if (now - this._lastSent < 90) return;
    this._lastSent = now;
    this._lastState = rounded;
    this._raw({ t: 'move', x, z, ry, anim, costume });
  }

  say(text) {
    this._raw({ t: 'say', text });
  }

  throwSnowball({ x, z, dx, dz, power }) {
    this._raw({ t: 'throw', x, z, dx, dz, power });
  }

  sendDance(x, z) {
    this._raw({ t: 'dance', x, z });
  }

  sendHit(id, power = 0.6) {
    this._raw({ t: 'hit', id, power });
  }

  sendWish(text) {
    this._raw({ t: 'wish', text });
  }

  sendRename(name) {
    if (this._hello) this._hello.name = name;
    this._raw({ t: 'rename', name });
  }

  sendTree(tree) {
    this._raw({ t: 'tree', tree });
  }

  updateHello(partial) {
    this._hello = { ...this._hello, ...partial };
  }

  disconnect() {
    this._closedByUs = true;
    if (this._reconnectTimer) {
      clearTimeout(this._reconnectTimer);
      this._reconnectTimer = null;
    }
    if (this.socket) {
      try {
        this.socket.close();
      } catch (err) {}
      this.socket = null;
    }
    this.connected = false;
  }
}
