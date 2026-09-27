export function consumeScroll(top, max, delta) {
  const next = Math.max(0, Math.min(max, top + delta));
  return { top: next, remainder: delta - (next - top) };
}
export function verticalPose(progress, direction) {
  const p = Math.max(0, Math.min(1, progress));
  const t = Math.max(0, Math.min(1, (p - .12) / .76));
  return {
    outgoingY: -direction * p * 100,
    clip: direction > 0 ? `inset(${(1 - p) * 100}% 0 0 0)` : `inset(0 0 ${(1 - p) * 100}% 0)`,
    contentY: direction * (1 - p) * 36,
    contentOpacity: .25 + .75 * t * t * (3 - 2 * t),
  };
}
export class IntentQueue {
  put(intent) { this.pending = intent; }
  take() { const intent = this.pending; this.pending = null; return intent; }
  clear() { this.pending = null; }
}
export class Gesture {
  constructor(count, threshold = 150) { this.count = count; this.threshold = threshold; this.reset(0); }
  reset(index) { this.index = index; this.target = index; this.distance = 0; this.progress = 0; }
  move(distance) {
    this.distance = distance;
    const direction = Math.sign(distance);
    this.target = Math.max(0, Math.min(this.count - 1, this.index + direction));
    this.progress = this.target === this.index ? 0 : Math.min(.94, Math.abs(distance) / this.threshold * .78);
    return { target: this.target, progress: this.progress, direction };
  }
  release() { return Math.abs(this.distance) >= this.threshold && this.target !== this.index ? this.target : this.index; }
}
