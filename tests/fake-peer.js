// Stands in for PeerJS: the TV and the phones in the same test talk to each other directly.
// Messages are copied like over a real connection, and every message a phone gets is kept in conn.log.
class Emitter {
  constructor() {
    this.on_ = {};
  }
  on(name, fn) {
    (this.on_[name] ??= []).push(fn);
    return this;
  }
  off(name, fn) {
    this.on_[name] = (this.on_[name] ?? []).filter((f) => f !== fn);
  }
  emit(name, arg) {
    [...(this.on_[name] ?? [])].forEach((f) => f(arg));
  }
}
const peers = new Map();
let n = 0;
// The phones' ends of every connection in this test, in the order they joined.
export const lines = [];

class Conn extends Emitter {
  constructor(id) {
    super();
    this.connectionId = id;
    this.open = false;
    this.log = [];
  }
  send(msg) {
    const copy = JSON.parse(JSON.stringify(msg));
    setTimeout(() => {
      if (!this.other.open) return;
      this.other.log.push(copy);
      this.other.emit('data', copy);
    }, 0);
  }
  close() {
    if (!this.open) return;
    this.open = this.other.open = false;
    setTimeout(() => {
      this.emit('close');
      this.other.emit('close');
    }, 0);
  }
}

export class FakePeer extends Emitter {
  constructor(id) {
    super();
    this.id = id ?? `phone-${++n}`;
    peers.set(this.id, this);
    setTimeout(() => this.emit('open', this.id), 0);
  }
  connect(to) {
    const id = `c${++n}`;
    const mine = new Conn(id);
    const theirs = new Conn(id);
    mine.other = theirs;
    theirs.other = mine;
    lines.push(mine);
    setTimeout(() => {
      const tv = peers.get(to);
      if (!tv) return this.emit('error', { type: 'peer-unavailable' });
      tv.emit('connection', theirs);
      mine.open = theirs.open = true;
      theirs.emit('open');
      mine.emit('open');
    }, 0);
    return mine;
  }
  reconnect() {}
  disconnect() {}
  destroy() {
    this.destroyed = true;
    if (peers.get(this.id) === this) peers.delete(this.id);
  }
}
