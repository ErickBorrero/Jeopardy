// Moves from the phones, shown evenly on the TV. When the Wi-Fi is busy some messages come in late, a few at once. A
// player who's shown the moment they arrive would stop halfway a step and then hurry. So the TV shows everybody a
// fraction of a second later than their messages come in: as long as their latest ones have been late.

// How late the messages of one phone are.
export class Trips {
  // at: the phone's clock when it sent this one. Returns how much later than its quickest ones it got here, in ms.
  // The phone's clock may be minutes off from the TV's. Only the difference counts.
  late(at, now = Date.now()) {
    if (!Number.isFinite(at)) return 0;
    const trip = now - at;
    // Only the last 10 to 20 seconds count, because clocks get set and connections change.
    if (!this.recent || now - this.recent.from > 10000) {
      this.before = this.recent;
      this.recent = { from: now, quickest: trip, worst: 0 };
    }
    this.recent.quickest = Math.min(this.recent.quickest, trip);
    const late = trip - Math.min(this.recent.quickest, this.before?.quickest ?? Infinity);
    this.recent.worst = Math.max(this.recent.worst, late);
    return late;
  }
  get worst() {
    return Math.max(this.recent?.worst ?? 0, this.before?.worst ?? 0);
  }
}

// How long to hold a player's moves back. Bad moments are forgotten slowly.
const FORGET = 30000; // ms
export class Cushion {
  // least, most: in ms
  constructor({ least = 40, most = 300 } = {}) {
    Object.assign(this, { least, most, size: least, late: 0, at: 0 });
  }
  // late: from onPlayer(). Returns how much longer to wait with this move, in ms.
  hold(late, now = Date.now()) {
    this.late = Math.max(late, this.late * Math.exp(Math.min(0, this.at - now) / FORGET));
    this.at = now;
    this.size = Math.min(this.most, Math.max(this.least, this.late + 20));
    return Math.max(0, this.size - late);
  }
}
