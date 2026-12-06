'use strict';
const { test } = require('node:test');
const assert = require('node:assert/strict');
const G = require('../src/scoring');

const perfect = (target, category, severity) => ({ target, label: target, category, severity, note: 'A clear description of the problem' });

test('data: every bug has a unique id, a valid severity and at least one target', () => {
  const ids = new Set(G.BUGS.map((b) => b.id));
  assert.equal(ids.size, G.BUGS.length);
  for (const b of G.BUGS) {
    assert.ok(['major', 'medium', 'minor'].includes(b.severity), b.id);
    assert.ok(b.targets.length >= 1, b.id);
    assert.ok(G.CATEGORIES.includes(b.category), b.id);
  }
});

test('data: no target belongs to two bugs', () => {
  const all = G.BUGS.flatMap((b) => b.targets);
  assert.equal(new Set(all).size, all.length);
});

test('a perfect report scores base plus all three bonuses', () => {
  const s = G.newState();
  const r = G.submitReport(s, perfect('voucher', 'Calculation', 'Major'));
  assert.equal(r.result, 'confirmed');
  assert.equal(r.points, 20 + 4 + 4 + 2);
  assert.deepEqual(s.found, ['voucher']);
});

test('the wrong category loses the category bonus only', () => {
  const s = G.newState();
  const r = G.submitReport(s, perfect('voucher', 'Content', 'Major'));
  assert.equal(r.points, 20 + 4 + 2);
});

test('the wrong severity loses the severity bonus only', () => {
  const s = G.newState();
  const r = G.submitReport(s, perfect('legend', 'Content', 'Major'));
  assert.equal(r.points, 6 + 4 + 2);
});

test('a missing or short note loses the description bonus', () => {
  const s = G.newState();
  const r = G.submitReport(s, { target: 'email', category: 'Validation', severity: 'Medium', note: 'bad' });
  assert.equal(r.points, 12 + 4 + 4);
});

test('reporting a non-bug costs 3 points', () => {
  const s = G.newState();
  const r = G.submitReport(s, perfect('logo', 'Content', 'Minor'));
  assert.equal(r.result, 'not-a-bug');
  assert.equal(r.points, -3);
  assert.equal(s.score, -3);
});

test('reporting the same bug twice gives nothing the second time', () => {
  const s = G.newState();
  G.submitReport(s, perfect('legend', 'Content', 'Minor'));
  const before = s.score;
  const again = G.submitReport(s, perfect('legend', 'Content', 'Minor'));
  assert.equal(again.result, 'duplicate');
  assert.equal(s.score, before);
  assert.equal(s.found.length, 1);
});

test('either target of a bug counts as finding it', () => {
  const a = G.newState(); const b = G.newState();
  assert.equal(G.submitReport(a, perfect('voucher', 'Calculation', 'Major')).bugId, 'voucher');
  assert.equal(G.submitReport(b, perfect('total', 'Calculation', 'Major')).bugId, 'voucher');
});

test('a hint costs 3 points and points at the most serious bug left', () => {
  const s = G.newState();
  const hint = G.useHint(s);
  assert.equal(hint, G.BUGS.find((b) => b.id === 'voucher').hint);
  assert.equal(s.score, -3);
  assert.equal(s.hintsUsed, 1);
});

test('no hint is left once every bug is found', () => {
  const s = G.newState();
  for (const b of G.BUGS) G.submitReport(s, perfect(b.targets[0], b.category, b.severity[0].toUpperCase() + b.severity.slice(1)));
  assert.ok(G.isComplete(s));
  assert.equal(G.useHint(s), null);
});

test('a flawless run reaches the maximum score and the top rank', () => {
  const s = G.newState();
  for (const b of G.BUGS) G.submitReport(s, perfect(b.targets[0], b.category, b.severity[0].toUpperCase() + b.severity.slice(1)));
  const sum = G.summary(s);
  assert.equal(sum.score, G.maxScore());
  assert.equal(sum.percent, 100);
  assert.equal(sum.rank, 'Bug Whisperer');
  assert.equal(sum.traits.precision, 100);
});

test('the score shown never goes below zero', () => {
  const s = G.newState();
  G.submitReport(s, perfect('logo', 'Content', 'Minor'));
  assert.equal(G.summary(s).score, 0);
});

test('rank thresholds', () => {
  assert.equal(G.rank(0), 'Apprentice');
  assert.equal(G.rank(35), 'Detective');
  assert.equal(G.rank(60), 'Lead QA');
  assert.equal(G.rank(85), 'Bug Whisperer');
});

test('precision reflects false reports', () => {
  const s = G.newState();
  G.submitReport(s, perfect('legend', 'Content', 'Minor'));
  G.submitReport(s, perfect('logo', 'Content', 'Minor'));
  assert.equal(G.summary(s).traits.precision, 50);
});
