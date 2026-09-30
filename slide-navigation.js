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
  reset(index) { this.index = index; this.target = index; this.distance = 0; this.progress = 0; this.samples = []; }
  track(distance, time) {
    this.samples.push({ distance, time });
    while (this.samples.length > 2 && this.samples[1].time < time - 120) this.samples.shift();
  }
  releaseFlick(time) {
    const last = this.samples.at(-1), first = this.samples[0];
    if (!last || !first || time - last.time > 120 || Math.abs(this.distance) < 72) return this.index;
    const velocity = (last.distance - first.distance) / Math.max(16, time - first.time);
    return Math.abs(velocity) >= .65 && Math.sign(velocity) === Math.sign(this.distance) ? this.target : this.index;
  }
  move(distance) {
    this.distance = distance;
    const direction = Math.sign(distance);
    this.target = Math.max(0, Math.min(this.count - 1, this.index + direction));
    this.progress = this.target === this.index ? 0 : Math.min(.96, Math.abs(distance) / this.threshold * .84);
    return { target: this.target, progress: this.progress, direction };
  }
  release() { return Math.abs(this.distance) >= this.threshold && this.target !== this.index ? this.target : this.index; }
}
