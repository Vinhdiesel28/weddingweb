import test from 'node:test';
import assert from 'node:assert/strict';
import { Gesture, consumeScroll, verticalPose, IntentQueue } from './slide-navigation.js';

test('touch flick requires recent speed, not just a long drag', () => {
  const g = new Gesture(6, 400); g.reset(1);
  g.track(0, 0); g.move(150); g.track(150, 120);
  assert.equal(g.releaseFlick(130), 2);
  assert.equal(g.releaseFlick(400), 1);
  g.reset(1); g.track(0, 0); g.move(300); g.track(300, 1200);
  assert.equal(g.releaseFlick(1210), 1);
  g.reset(1); g.track(0, 0); g.move(-120); g.track(-120, 100);
  assert.equal(g.releaseFlick(110), 0);
  g.reset(1); g.track(0, 0); g.move(35); g.track(35, 20);
  assert.equal(g.releaseFlick(25), 1);
});
test('vertical reveal matches the outgoing edge in both directions', () => {
  assert.equal(verticalPose(.5, 1).outgoingY, -50);
  assert.equal(verticalPose(.5, 1).clip, 'inset(50% 0 0 0)');
  assert.equal(verticalPose(.5, -1).outgoingY, 50);
  assert.equal(verticalPose(.5, -1).clip, 'inset(0 0 50% 0)');
  assert.equal(verticalPose(1, 1).contentOpacity, 1);
  assert.equal(verticalPose(1, 1).contentY, 0);
});
test('queue retains one latest intent and drains exactly once', () => {
  const queue = new IntentQueue();
  queue.put({direction:1}); queue.put({direction:-1});
  assert.deepEqual(queue.take(), {direction:-1}); assert.equal(queue.take(), null);
  queue.put({target:4}); queue.clear(); assert.equal(queue.take(), null);
});
test('mobile overflow consumes movement then passes the remainder to navigation', () => {
  assert.deepEqual(consumeScroll(20, 100, 40), {top:60, remainder:0});
  assert.deepEqual(consumeScroll(80, 100, 70), {top:100, remainder:50});
  assert.deepEqual(consumeScroll(20, 100, -70), {top:0, remainder:-50});
  assert.deepEqual(consumeScroll(0, 0, -200), {top:0, remainder:-200});
});
test('last slide can navigate backward after pushing against the end', () => {
  const g = new Gesture(5, 360); g.reset(4);
  g.move(700); assert.equal(g.release(), 4);
  g.reset(4); assert.equal(g.release(), 4); assert.equal(g.progress, 0);
  g.move(-359); assert.equal(g.release(), 4);
  g.move(-360); assert.equal(g.release(), 3);
});
test('short drag previews but returns to current slide', () => {
  const g = new Gesture(5); g.reset(2);
  const state = g.move(70);
  assert.equal(state.target, 3); assert.ok(state.progress > 0 && state.progress < 1);
  assert.equal(g.release(), 2);
});
test('threshold commits exactly one slide in either direction', () => {
  const g = new Gesture(5); g.reset(2); g.move(150); assert.equal(g.release(), 3);
  g.move(-150); assert.equal(g.release(), 1);
  g.move(10000); assert.equal(g.release(), 3);
});
test('reversing below threshold cancels a previously long drag', () => {
  const g = new Gesture(5); g.reset(2); g.move(200); g.move(25); assert.equal(g.release(), 2);
  g.move(-160); assert.equal(g.release(), 1);
});
test('boundaries never wrap or reveal a nonexistent slide', () => {
  const g = new Gesture(5); g.move(-200); assert.equal(g.release(), 0); assert.equal(g.progress, 0);
  g.reset(4); g.move(200); assert.equal(g.release(), 4); assert.equal(g.progress, 0);
});
