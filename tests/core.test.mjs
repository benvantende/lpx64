// The Launchpad X mode codec, pad and fader edits, starter layouts and zip files (CORE in src/editor.html).
// Run with: node --test tests/
import { test } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { X, componentsFile } from './load.mjs';

const same = (a, b) => Buffer.compare(Buffer.from(a), Buffer.from(b)) === 0;
// A mode like "Bass Performer": notes on the top row, CC pads (9 bytes), two horizontal faders (8 bytes, trailing 0 left out)
const bassLike = () => componentsFile({
  name: 'Bass Like', rec21: [0x00, 0x09, 0x51, 0x02], pairs: [[0, 0x15], [1, 0x15], [2, 0], [6, 0], [7, 0x64], [8, 0], [5, 0], [4, 0x42]],
  ctl: (id) => id < 8 ? [1, 0x28, 0, 0x10, 0, 0, 0, 0x41 + id]
    : id === 15 ? [2, 0x2d, 0, 0x00, 0, 0, 0x43, 0x7f, 0]
    : id === 24 ? [2, 0x0c, 0, 0x20, 0, 0, 7, 0x40, 0x40]
    : id === 66 ? [2, 0x3d, 0, 0, 9, 0, 7, 0x7f]
    : id === 69 ? [2, 0x72, 0, 0, 8, 0, 8, 0x7f] : [],
});

test('codec: a Components-style file comes back byte for byte', () => {
  const bytes = bassLike(), pg = X.parseSyx(bytes);
  assert.equal(pg.name, 'Bass Like');
  assert.ok(same(X.emitSyx(pg), bytes));
  assert.equal(pg.toks.filter((t) => t.t === 'ctl').length, 72);
});

test('codec: what the records mean', () => {
  const pg = X.parseSyx(bassLike()), v = (id) => X.view(X.findCtl(pg, id).p);
  // byte 3: 10h = aftertouch (every note pad), 20h = toggle; a CC toggle with on = off acts as a trigger
  assert.deepEqual([v(0).type, v(0).num, v(0).ch, v(0).col, v(0).at, v(0).tog, v(0).vel], [1, 0x41, 1, 0x28, true, false, 0]);
  assert.deepEqual([v(15).type, v(15).num, v(15).hi, v(15).lo, v(15).tog, v(15).trig], [2, 0x43, 0x7f, 0, false, false]);
  assert.deepEqual([v(24).hi, v(24).lo, v(24).tog, v(24).trig], [0x40, 0x40, true, true]);
  assert.equal(v(8).type, 0, 'no bytes = Off');
  // faders: 8 bytes, the missing minimum reads as 0; bit 0 of byte 4 is bipolar
  assert.deepEqual([v(66).num, v(66).hi, v(66).lo, v(66).bip, v(69).bip], [7, 0x7f, 0, true, false]);
});

test('codec: faders: slot = column (vertical) or row from the top (horizontal), from settings pair 05', () => {
  const pg = X.parseSyx(bassLike());
  assert.equal(X.vertical(pg), false);
  assert.deepEqual(X.activeFaders(pg), [2, 5]);
  const cov = X.covered(pg);
  assert.equal(Object.keys(cov).length, 16);
  assert.equal(cov[16], 2); assert.equal(cov[47], 5); assert.equal(cov[0], undefined);
  X.setVertical(pg, true);
  assert.equal(X.covered(pg)[2], 2); assert.equal(X.covered(pg)[58], 2);
  assert.ok(!same(X.emitSyx(pg), bassLike()), 'the direction is saved');
});

test('codec: the slot byte, and broken or foreign files are refused', () => {
  const pg = X.parseSyx(bassLike());
  assert.equal(X.emitSyx(pg)[10], 0x7f);
  assert.equal(X.emitSyx(pg, 2)[10], 2);
  assert.throws(() => X.parseSyx(Uint8Array.from([0xf0, 1, 2, 3])), /not terminated/);
  assert.throws(() => X.parseSyx(Uint8Array.from([0xf0, 0, 0x20, 0x29, 2, 0x15, 5, 0, 0x45, 0, 0, 0x20, 0, 0xf7])), /not a Launchpad X/);
  assert.throws(() => X.parseSyx(Uint8Array.from([...bassLike(), ...bassLike()])), /one SysEx message/);
  assert.throws(() => X.parseSyx(componentsFile({ cmd: 0x33 })), /command 0x33/);
  assert.doesNotThrow(() => X.parseSyx(componentsFile({ cmd: 0x10 })), 'a read-back answer (10) is a mode too');
});

test('codec: the name is cut to 16 characters and odd characters become ?', () => {
  const pg = X.parseSyx(bassLike()); pg.name = 'Ünïcode name that is long';
  const back = X.parseSyx(X.emitSyx(pg));
  assert.equal(back.name, '?n?code name tha');
});

test('edits: setB lengthens a record; ctl adds a missing record in order', () => {
  const pg = X.parseSyx(bassLike()), f = X.findCtl(pg, 66);
  X.setB(f, 8, 12); assert.equal(f.p.length, 9); assert.equal(X.view(f.p).lo, 12);
  X.setB(f, 7, 300); assert.equal(f.p[7], 127, 'clamped to 7 bits');
  pg.toks = pg.toks.filter((t) => !(t.t === 'ctl' && t.id === 10));
  const t = X.ctl(pg, 10);
  const ids = pg.toks.filter((x) => x.t === 'ctl').map((x) => x.id);
  assert.equal(ids.indexOf(10), 10); assert.equal(t.p.length, 0);
});

test('edits: newPayload keeps colour, channel and number', () => {
  const old = Uint8Array.from([1, 13, 5, 0x13, 0, 0, 0, 64]);
  assert.deepEqual([...X.newPayload(0, 2, old)], [2, 13, 5, 3, 0, 0, 64, 127, 0]);
  assert.deepEqual([...X.newPayload(0, 3, old)], [3, 13, 5, 0x23, 0, 0, 0, 64, 64], 'Program change: number in bytes 7 and 8, toggle (as ncc writes it)');
  assert.deepEqual([...X.newPayload(0, 1, X.newPayload(0, 2, old))], [1, 13, 5, 0x13, 0, 0, 0, 64]);
  assert.deepEqual([...X.newPayload(64 + 3, 2, null, true)], [2, 21, 0, 0, 9, 0, 4, 127], 'a new bipolar fader, CC = slot + 1');
  assert.equal(X.newPayload(5, 0, old).length, 0);
});

test('starters: drum rack, keys, 8 faders and Off', () => {
  const pg = X.blankMode(1);
  X.applyStarter(pg, 'drum', 9);
  const v = (id) => X.view(X.findCtl(pg, id).p);
  assert.deepEqual([v(56).num, v(59).num, v(60).num, v(32).num, v(3).num, v(7).num], [36, 39, 52, 48, 83, 99]);
  assert.equal(v(0).ch, 10);
  X.applyStarter(pg, 'keys', 0);
  assert.deepEqual([v(56).num, v(57).num, v(63).num, v(49).num, v(48).type], [36, 38, 48, 37, 0]);
  X.applyStarter(pg, 'faders', 0);
  assert.equal(X.vertical(pg), true);
  assert.deepEqual(X.activeFaders(pg), [0, 1, 2, 3, 4, 5, 6, 7]);
  assert.deepEqual([...X.findCtl(pg, 64).p], [2, 0x15, 0, 0, 8, 0, 1, 0x7f], 'as Components saves a vertical fader');
  X.applyStarter(pg, 'off', 0);
  assert.equal(pg.toks.filter((t) => t.t === 'ctl' && t.p.length).length, 0);
});

test('new modes: blank (chromatic) and off, both valid files', () => {
  const b = X.blankMode(2), o = X.offMode(3);
  assert.equal(b.name, 'Custom 2');
  assert.equal(X.view(X.findCtl(b, 56).p).num, 36);
  assert.equal(X.view(X.findCtl(b, 7).p).num, 99);
  for (const m of [b, o]) { const bytes = X.emitSyx(m); assert.ok(same(X.emitSyx(X.parseSyx(bytes)), bytes)); }
});

test('signature: trailing zero bytes do not count, real changes do', () => {
  const a = X.parseSyx(bassLike()), b = X.parseSyx(bassLike());
  X.setB(X.findCtl(b, 69), 8, 0);
  assert.equal(X.signature(a), X.signature(b));
  X.findCtl(b, 0).p[1] = 5;
  assert.notEqual(X.signature(a), X.signature(b));
});

test('pad numbers 1–64: 1 bottom left, left to right and up, 64 top right', () => {
  assert.deepEqual([X.padNo(56), X.padNo(63), X.padNo(48), X.padNo(0), X.padNo(7)], [1, 8, 9, 57, 64]);
});

test('zip: a set of four survives makeZip → readZip', async () => {
  const files = [1, 2, 3, 4].map((n) => ({ name: `${n}-Custom ${n}.syx`, data: X.emitSyx(X.blankMode(n)) }));
  const back = await X.readZip(X.makeZip(files));
  assert.deepEqual(back.map((f) => f.name), files.map((f) => f.name));
  for (let i = 0; i < 4; i++) assert.ok(same(back[i].data, files[i].data));
});

// The owner's own Components exports (div/sample-syx, outside the repo): every one must come back byte for byte.
const sampleDir = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../../div/sample-syx');
const samples = fs.existsSync(sampleDir) ? fs.readdirSync(sampleDir).filter((f) => f.endsWith('.syx')) : [];
test('real Components files: their scale keyboards are recognised, and an edit elsewhere keeps the record', { skip: samples.length ? false : 'no div/sample-syx here' }, () => {
  for (const [name, r, scale] of [['Bass Performer.syx', 0, 2], ['TEST B.syx', 2, 9]]) {
    const f = path.join(sampleDir, name); if (!fs.existsSync(f)) continue;
    const p = X.parseSyx(new Uint8Array(fs.readFileSync(f))), g = X.widgetGroups(p).filter((x) => x.key === 'scalekb');
    assert.deepEqual(g.map((x) => [x.r, x.opts.scale]), [[r, scale]], name);
    const was = X.emitSyx(p); X.syncScales(p, []); assert.deepEqual(X.emitSyx(p), was, name + ' unchanged by a sync');
  }
});

test('real Components files round-trip unchanged', { skip: samples.length ? false : 'no div/sample-syx here' }, () => {
  for (const f of samples) {
    const bytes = new Uint8Array(fs.readFileSync(path.join(sampleDir, f))), pg = X.parseSyx(bytes);
    assert.ok(same(X.emitSyx(pg), bytes), f);
    assert.equal(pg.toks.filter((t) => t.t === 'ctl').length, 72, f);
  }
  const get = (f) => X.parseSyx(new Uint8Array(fs.readFileSync(path.join(sampleDir, f))));
  if (samples.includes('[6] FADERS VERT.syx')) { const p = get('[6] FADERS VERT.syx'); assert.equal(X.vertical(p), true); assert.equal(X.activeFaders(p).length, 8); }
  if (samples.includes('Bass Performer.syx')) { const p = get('Bass Performer.syx'); assert.equal(X.vertical(p), false); assert.deepEqual(X.activeFaders(p), [2, 5]);
    for (const id of Object.keys(X.covered(p))) assert.equal(X.findCtl(p, +id).p.length, 0, 'pads under a fader are Off'); }
  if (samples.includes('[7] OP-Z.syx')) { const v = X.view(X.findCtl(get('[7] OP-Z.syx'), 1).p); assert.deepEqual([v.type, v.num, v.ch], [1, 73, 15]); }
});

/* ---- v2: record bytes as Novation Components and ncc write them ---- */

test('records: ncc’s Launchpad X example decodes as ncc meant it', () => {
  // records from ncc's tests/syx-data/launchpad-x/example.syx (pad 1 global-channel note, pad 3 note on ch 16,
  // pad 4 toggle note, pad 10 CC on ch 7, pad 11 toggle CC, pad 13 Program change 15, a bipolar fader on the global channel)
  const rec = {
    0: [1, 5, 0, 0x10, 0x40, 0, 0, 0x3c], 2: [1, 0x54, 0, 0x1f, 0, 0, 0, 0x3f], 3: [1, 0x6c, 0, 0x30, 0x40, 0, 0, 0x41],
    9: [2, 0x10, 0, 0x06, 0, 0, 0x1e, 0x14, 0x5a], 10: [2, 0x58, 0, 0x20, 0x40, 0, 0x1f, 0x4b, 0x19],
    12: [3, 0x72, 0, 0x20, 0x40, 0, 0, 0x0f, 0x0f], 70: [2, 0x2d, 0, 0, 0x49, 0, 0x65, 0x7f],
  };
  const pg = X.parseSyx(componentsFile({ ctl: (id) => rec[id] || [] })), v = (id) => X.view(X.findCtl(pg, id).p);
  assert.deepEqual([v(0).glob, v(0).num, v(0).at, v(0).tog], [true, 60, true, false]);
  assert.deepEqual([v(2).glob, v(2).ch], [false, 16]);
  assert.equal(v(3).tog, true);
  assert.deepEqual([v(9).ch, v(9).num, v(9).hi, v(9).lo, v(9).tog], [7, 30, 20, 90, false]);
  assert.deepEqual([v(10).tog, v(10).trig], [true, false]);
  assert.deepEqual([v(12).type, v(12).num, v(12).glob], [3, 15, true]);
  assert.deepEqual([v(70).bip, v(70).glob, v(70).num], [true, true, 0x65]);
});

test('records: number, channel, toggle and fixed-velocity edits', () => {
  const t = { p: X.newPayload(0, 3, null) };
  X.setNum(t, 42); assert.deepEqual([t.p[7], t.p[8]], [42, 42], 'Program change in both bytes');
  const n = { p: X.newPayload(0, 1, null) };
  X.setNum(n, 61); assert.equal(X.view(n.p).num, 61);
  X.setChannel(n, 'g'); assert.deepEqual([X.view(n.p).glob, X.view(n.p).ch], [true, 1]);
  X.setChannel(n, 10); assert.deepEqual([X.view(n.p).glob, X.view(n.p).ch], [false, 10]);
  X.setBit(n, 3, X.TOGGLE, true); assert.equal(X.view(n.p).tog, true); assert.equal(X.view(n.p).at, true, 'aftertouch bit kept');
  X.setB(n, 6, 100); X.setBit(n, 4, X.FIXVEL, true); assert.deepEqual([X.view(n.p).vel, X.view(n.p).fixv], [100, true]);
  const g = { p: X.newPayload(0, 2, n.p) }; assert.equal(X.view(g.p).ch, 10, 'a new type keeps the channel');
});

test('mode settings: the pressed colour is pairs 00 and 01', () => {
  const pg = X.blankMode(1);
  assert.equal(X.activeColour(pg), 0x15);
  X.setActiveColour(pg, 56);
  const back = X.parseSyx(X.emitSyx(pg));
  assert.equal(X.activeColour(back), 56);
  const pairs = back.toks.filter((t) => t.t === 'x' && t.b.length === 2).map((t) => [...t.b]);
  assert.deepEqual(pairs.filter((b) => b[0] <= 1), [[0, 56], [1, 56]]);
});

/* ---- v2: eight Custom slots ---- */

test('slots: eight, with documented layouts 04–07 and guessed 08–0B, learned values win', () => {
  assert.equal(X.NSLOTS, 8);
  assert.deepEqual([1, 4, 5, 8].map((s) => X.layoutOfSlot(s)), [4, 7, 8, 0x0b]);
  assert.deepEqual([4, 7, 8, 0x0b, 0x0c, 1, 0x7f].map((v) => X.slotOfLayout(v)), [1, 4, 5, 8, 0, 0, 0]);
  const learn = { 5: 0x0c };
  assert.equal(X.layoutOfSlot(5, learn), 0x0c);
  assert.equal(X.slotOfLayout(0x0c, learn), 5);
  assert.equal(X.layoutOfSlot(6, learn), 9, 'other slots keep the guess');
  assert.ok(X.DOC_LAYOUTS.has(0x07) && !X.DOC_LAYOUTS.has(0x08));
});

test('slots: a set of four is filled up to eight, a longer one cut, and emitSyx writes slots 0–7', () => {
  const four = [1, 2, 3, 4].map((n) => X.blankMode(n));
  const eight = X.fitSlots(four, 8, (n) => X.offMode(n));
  assert.equal(eight.length, 8);
  assert.equal(eight[3], four[3], 'the first four stay as they were');
  assert.deepEqual(eight.slice(4).map((p) => p.name), ['Custom 5', 'Custom 6', 'Custom 7', 'Custom 8']);
  assert.equal(X.fitSlots([...eight, ...four], 8, () => null).length, 8);
  assert.equal(X.emitSyx(eight[7], 7)[10], 7);
  assert.equal(X.emitSyx(eight[7], X.NOSLOT)[10], 0x7f);
});

test('zip: a set of eight survives makeZip → readZip', async () => {
  const files = [...Array(8)].map((_, i) => ({ name: `${i + 1}-Custom ${i + 1}.syx`, data: X.emitSyx(X.blankMode(i + 1)) }));
  const back = await X.readZip(X.makeZip(files));
  assert.equal(back.length, 8);
  assert.deepEqual(back.map((f) => X.parseSyx(f.data).name), files.map((f, i) => `Custom ${i + 1}`));
});

/* ---- v2: fill sequential ---- */

test('fill sequential: the four directions over a 4×2 block', () => {
  // rows 6–7 (the two bottom rows), columns 0–3: top-left id 48, bottom-left id 56
  const ids = [48, 49, 50, 51, 56, 57, 58, 59];
  assert.deepEqual(X.seqOrder(ids, 'lr-td'), [48, 49, 50, 51, 56, 57, 58, 59]);
  assert.deepEqual(X.seqOrder(ids, 'lr-bu'), [56, 57, 58, 59, 48, 49, 50, 51]);
  assert.deepEqual(X.seqOrder(ids, 'tb'), [48, 56, 49, 57, 50, 58, 51, 59]);
  assert.deepEqual(X.seqValues(ids, 36, 1, 'lr-bu').slice(0, 5), [[56, 36], [57, 37], [58, 38], [59, 39], [48, 40]]);
});

test('fill sequential: 4×4 banks number like the drum rack starter', () => {
  const all = [...Array(64).keys()], vals = new Map(X.seqValues(all, 36, 1, 'bank'));
  const drum = X.blankMode(1); X.applyStarter(drum, 'drum', 0);
  for (const id of all) assert.equal(vals.get(id), Math.min(127, X.view(X.findCtl(drum, id).p).num), 'pad ' + id);
});

test('fill sequential: steps, counting down, and clamping at 0 and 127', () => {
  const row = [56, 57, 58, 59];
  assert.deepEqual(X.seqValues(row, 60, 2, 'lr-td').map((x) => x[1]), [60, 62, 64, 66]);
  assert.deepEqual(X.seqValues(row, 2, -1, 'lr-td').map((x) => x[1]), [2, 1, 0, 0]);
  assert.deepEqual(X.seqValues(row, 120, 4, 'lr-td').map((x) => x[1]), [120, 124, 127, 127]);
  assert.deepEqual(X.seqValues([...row, 64], 0, 1, 'lr-td').length, 4, 'faders are left out');
  assert.equal(Object.keys(X.FILL_DIRS).length, 4);
});

/* ---- v2: undo / redo ---- */

test('undo / redo: snapshots, the redo line, no doubles, and the 50-step limit', () => {
  const h = X.makeHistory(50), b = (n) => Uint8Array.from([n]);
  assert.equal(h.undo(b(0)), null);
  h.push(b(1)); h.push(b(2));
  assert.equal(h.push(b(2)), false, 'the same snapshot twice is one step');
  assert.deepEqual([...h.undo(b(3))], [2]);
  assert.deepEqual([...h.undo(b(2))], [1]);
  assert.equal(h.canUndo, false);
  assert.deepEqual([...h.redo(b(1))], [2]);
  assert.deepEqual([...h.redo(b(2))], [3]);
  assert.equal(h.redo(b(3)), null);
  h.undo(b(3)); h.push(b(9)); assert.equal(h.canRedo, false, 'a new edit drops the redo line');
  const big = X.makeHistory(50); for (let i = 0; i < 60; i++) big.push(b(i));
  assert.equal(big.size, 50);
  let last; while (big.canUndo) last = big.undo(b(99)); assert.deepEqual([...last], [10], 'the oldest ten are gone');
});

test('undo: a mode goes back byte for byte', () => {
  const pg = X.blankMode(1), h = X.makeHistory(), before = X.emitSyx(pg);
  h.push(X.emitSyx(pg)); X.applyStarter(pg, 'faders', 3);
  const back = X.parseSyx(h.undo(X.emitSyx(pg)));
  assert.ok(X.eqBytes(X.emitSyx(back), before));
});

/* ---- v2: arrow keys ---- */

test('arrow keys: one step per control, a fader strip is crossed in one step', () => {
  const pg = X.blankMode(1);
  assert.deepEqual(X.navStep({}, 0, 0, 0, 1), { r: 0, c: 1, id: 1 });
  assert.equal(X.navStep({}, 0, 0, -1, 0), null, 'top edge');
  // vertical fader in column 2: from column 1 → the fader → column 3
  X.applyStarter(pg, 'off', 0); X.setVertical(pg, true);
  X.ctl(pg, 66).p = X.newPayload(66, 2, null);
  const cov = X.covered(pg);
  assert.deepEqual(X.navStep(cov, 3, 1, 0, 1), { r: 3, c: 2, id: 66 });
  assert.deepEqual(X.navStep(cov, 3, 2, 0, 1), { r: 3, c: 3, id: 27 });
  assert.equal(X.navStep(cov, 3, 2, 1, 0), null, 'up and down along a vertical fader stays on it');
  assert.equal(X.gridAt(cov, 7, 2), 66);
});

/* ---- v2.1: transposing, colours, starters, Note mode, chords, the library ---- */
const notesOf = (pg, ids) => ids.map((id) => X.view(X.findCtl(pg, id).p).num);

test('transpose: octaves and semitones move every note pad; CC pads stay', () => {
  const pg = X.blankMode(1);                          // notes 36 (bottom left) to 99 (top right)
  X.findCtl(pg, 0).p = Uint8Array.from([2, 5, 0, 0, 0, 0, 20, 127, 0]);   // a CC pad
  assert.equal(X.transposeNotes(pg, 12), 12);
  assert.deepEqual(notesOf(pg, [56, 7]), [48, 111]);
  assert.equal(X.view(X.findCtl(pg, 0).p).num, 20, 'the CC pad keeps its number');
  assert.equal(X.transposeNotes(pg, -1), -1);
  assert.deepEqual(notesOf(pg, [56, 7]), [47, 110]);
  assert.deepEqual(X.noteRange(pg), { lo: 47, hi: 110 });
});

test('transpose: clamped at 0–127 so the layout keeps its shape; ids limit it', () => {
  const pg = X.blankMode(1);
  assert.equal(X.transposeNotes(pg, 12), 12);
  assert.equal(X.transposeNotes(pg, 12), 12);
  assert.equal(X.transposeNotes(pg, 12), 4, 'only 4 semitones left before 127');
  assert.deepEqual(X.noteRange(pg), { lo: 64, hi: 127 });
  assert.equal(X.transposeNotes(pg, 1), 0, 'at the top: nothing moves');
  const q = X.blankMode(2);
  assert.equal(X.transposeNotes(q, -12, [56, 57]), -12);
  assert.deepEqual(notesOf(q, [56, 57, 58]), [24, 25, 38]);
  assert.equal(X.transposeNotes(X.offMode(3), 12), 0, 'no note pads');
});

test('mode arrows: pairs 07 (64h / 00h) and 04 (42h / 40h)', () => {
  const pg = X.offMode(1);                            // Novation's tail: 07 = 00, 04 = 42h
  assert.deepEqual(X.modeArrows(pg), { oct: false, semi: true });
  assert.deepEqual(X.modeArrows(X.blankMode(1)), { oct: true, semi: true }, 'a new chromatic mode: both on');
  assert.deepEqual(X.modeArrows(X.applyStarter(X.blankMode(1), 'drum', 0)), { oct: false, semi: false }, 'drum rack: arrows off');
  assert.deepEqual(X.modeArrows(X.applyStarter(X.offMode(1), 'scale', 0, {})), { oct: true, semi: true });
  assert.deepEqual(X.modeArrows(X.applyStarter(X.blankMode(1), 'hybrid', 0)), { oct: false, semi: false });
  X.setModeArrows(pg, { oct: true, semi: false });
  assert.deepEqual(X.modeArrows(pg), { oct: true, semi: false });
  const b = X.emitSyx(pg); assert.ok(b.join(',').includes([0x07, 0x64].join(',')) && b.join(',').includes([0x04, 0x40].join(',')));
  assert.deepEqual(X.ARROW_CC, { 91: 12, 92: -12, 93: -1, 94: 1 });
});

test('replace colour: every pad and fader with the old colour, nothing else', () => {
  const pg = X.applyStarter(X.blankMode(1), 'drum', 9);   // banks in 13, 40, 56, 16
  assert.equal(X.replaceColour(pg, 13, 5), 16);
  const cols = (c) => pg.toks.filter((t) => t.t === 'ctl' && t.p.length && t.p[1] === c).length;
  assert.deepEqual([cols(13), cols(5), cols(40)], [0, 16, 16]);
  assert.equal(X.replaceColour(pg, [40, 56], 5), 32);
  assert.equal(cols(5), 48);
  assert.equal(X.replaceColour(pg, 5, 5), 0, 'same colour: nothing to do');
});

test('starters: scale grid in fourths, with root, scale and the other notes dim, off or left out', () => {
  const pg = X.blankMode(1), v = (id) => X.view(X.findCtl(pg, id).p);
  X.applyStarter(pg, 'scale', 0, { root: 2, scale: 1, out: 'dim' });    // D major
  assert.deepEqual([v(56).num, v(57).num, v(48).num], [38, 39, 43], 'rows a fourth (5 semitones) apart');
  assert.deepEqual([v(56).col, v(57).col, v(58).col], [X.COL_ROOT, X.COL_DIM, X.COL_SCALE]);
  X.applyStarter(pg, 'scale', 0, { root: 2, scale: 1, out: 'off' });
  assert.equal(v(57).type, 0, 'D#: not in D major, off');
  X.applyStarter(pg, 'scale', 3, { root: 0, scale: 9, out: 'omit' });   // C minor pentatonic, only its notes
  assert.deepEqual(notesOf(pg, [56, 57, 58, 59, 60, 61]), [36, 39, 41, 43, 46, 48]);
  assert.equal(v(61).col, X.COL_ROOT, 'the octave is a root too');
  assert.equal(v(48).num, 43, 'the next row starts three scale steps up');
  assert.equal(v(56).ch, 4);
});

test('starters: horizontal faders, and drum banks left with four faders right', () => {
  const pg = X.blankMode(1);
  X.applyStarter(pg, 'hfaders', 0);
  assert.equal(X.vertical(pg), false);
  assert.deepEqual(X.activeFaders(pg), [0, 1, 2, 3, 4, 5, 6, 7]);
  assert.equal(X.view(X.findCtl(pg, 64).p).num, 1);
  X.applyStarter(pg, 'hybrid', 1);
  assert.equal(X.vertical(pg), true);
  assert.deepEqual(X.activeFaders(pg), [4, 5, 6, 7]);
  assert.deepEqual([4, 5, 6, 7].map((i) => X.view(X.findCtl(pg, 64 + i).p).num), [1, 2, 3, 4]);
  assert.deepEqual(notesOf(pg, [56, 59, 32, 24, 3]), [36, 39, 48, 52, 67]);
  assert.equal(X.view(X.findCtl(pg, 56).p).ch, 2);
  for (const k of Object.keys(X.STARTERS)) { const q = X.applyStarter(X.blankMode(1), k, 0, { root: 0, scale: 0 }); const b = X.emitSyx(q); assert.ok(same(X.emitSyx(X.parseSyx(b)), b), k); }
});

test('note mode: messages as in the Programmer’s Reference example', () => {
  // F0 00 20 29 02 0C 16 01 7F 02 04 05 00 00 F7: scale mode, octave −1, transposition +2, channel 5, 5 fingers, preset 0
  const c = { ...X.defaultNoteCfg(), scale: true, oct: -1, trans: 2, ch: 4, width: 5, preset: 0 };
  assert.deepEqual(X.noteCfgMsg(c), [0xf0, 0, 0x20, 0x29, 2, 0x0c, 0x16, 1, 0x7f, 2, 4, 5, 0, 0, 0xf7]);
  assert.deepEqual(X.noteModeMsg(true), [0xf0, 0, 0x20, 0x29, 2, 0x0c, 0x15, 1, 0xf7]);
  assert.deepEqual(X.noteNavMsg({ ...c, oct: -2, trans: -12 }), [0xf0, 0, 0x20, 0x29, 2, 0x0c, 0x16, 1, 0x7e, 0x74, 0xf7]);
  const back = X.parseNoteCfg(X.noteCfgMsg(c));
  assert.deepEqual([back.scale, back.oct, back.trans, back.ch, back.width, back.preset, back.custom], [true, -1, 2, 4, 5, 0, null]);
  // a custom scale: eleven in / out bytes for the notes above the root
  const cs = { ...c, custom: [false, true, false, false, true, false, true, false, false, false, false] };
  const m = X.noteCfgMsg(cs); assert.equal(m.length, 7 + 6 + 11 + 1);
  assert.deepEqual(X.scaleIv(X.parseNoteCfg(m)), [0, 2, 5, 7]);
  assert.equal(X.parseNoteMode(X.sx(0x15, 0)), false);
  assert.equal(X.parseNoteCfg(X.sx(0x08, 1)), null);
  assert.equal(X.SCALES.length, 16);
  assert.equal(X.SCALES[0][0], 'Natural minor');
});

test('note mode: the grid, chromatic and scale, rows by width, sequential', () => {
  const c = { ...X.defaultNoteCfg(), oct: 0, trans: 0, width: 5, preset: 1 };   // C major, octave 0: bottom left note 36
  let g = X.noteGrid(c);
  assert.deepEqual([g[56].n, g[57].n, g[48].n, g[7].n], [36, 37, 41, 78]);
  assert.deepEqual([g[56].root, g[57].in, g[58].in], [true, false, true]);
  g = X.noteGrid({ ...c, width: X.SEQ_WIDTH });
  assert.deepEqual([g[56].n, g[48].n], [36, 44], 'sequential chromatic: rows 8 apart');
  g = X.noteGrid({ ...c, scale: true });
  assert.deepEqual([56, 57, 58, 59, 60, 61, 62, 63].map((id) => g[id].n), [36, 38, 40, 41, 43, 45, 47, 48]);
  assert.equal(g[48].n, 45, 'next row: 5 scale steps up (A)');
  assert.ok(g.every((x) => x && x.in), 'scale mode shows only scale notes');
  // Sequential in a scale: as many steps as the scale has notes (the owner's Launchpad gives 7 in a 7-note scale)
  const seq = (o) => X.seqWidth({ ...c, scale: true, ...o });
  assert.deepEqual([seq({}), seq({ preset: 9 }), seq({ preset: 7 }), X.seqWidth(c)], [7, 5, 8, X.SEQ_WIDTH]);
  g = X.noteGrid({ ...c, scale: true, width: 7 });
  assert.deepEqual([g[56].n, g[48].n, g[40].n], [36, 48, 60], 'every row starts an octave higher');
  assert.equal(X.keepSeq({ ...c, scale: true, width: 7 }, { ...c, scale: true, width: 7, preset: 9 }).width, 5, 'another scale: still sequential');
  assert.equal(X.keepSeq({ ...c, scale: true, width: 4 }, { ...c, scale: true, width: 4, preset: 9 }).width, 4, 'fingers stay');
  // Recorded on the owner's Launchpad X (2026-12-30): C# Major with width 8 (sent by lpx64). Bottom row, then the first pad of rows 2 and 3.
  g = X.noteGrid({ ...c, scale: true, trans: 1, preset: 1, width: 8 });
  assert.deepEqual([56, 57, 58, 59, 60, 61, 62, 63, 48, 40].map((i) => g[i].n), [37, 39, 41, 42, 44, 46, 48, 49, 51, 65]);
  g = X.noteGrid({ ...c, oct: 5, trans: 12 });
  assert.equal(g[0], null, 'past 127: no note');
});

test('library: sets and modes saved, listed, read back byte for byte and deleted (any key/value store)', async () => {
  const db = { sets: new Map(), modes: new Map() };
  const store = { get: async (st, k) => db[st].get(k), put: async (st, k, v) => { db[st].set(k, structuredClone(v)); }, del: async (st, k) => { db[st].delete(k); }, all: async (st) => [...db[st].values()] };
  const lib = X.makeLibrary(store);
  const modes = [1, 2, 3, 4, 5, 6, 7, 8].map((n) => X.emitSyx(X.blankMode(n)));
  modes[2] = X.emitSyx(X.applyStarter(X.blankMode(3), 'drum', 9));
  await lib.saveSet('  Live   set ', modes, '2026-12-18 10.00.00');
  await lib.saveSet('Older', modes.slice(0, 4), '2026-12-01 10.00.00');
  assert.deepEqual(await lib.listSets(), [{ name: 'Live set', when: '2026-12-18 10.00.00', count: 8 }, { name: 'Older', when: '2026-12-01 10.00.00', count: 4 }]);
  const back = await lib.getSet('Live set');
  assert.ok(back.modes.every((m, i) => same(m, modes[i])));
  await lib.saveMode('Drums', modes[2], 'w');
  assert.ok(same((await lib.getMode('Drums')).data, modes[2]));
  assert.deepEqual((await lib.listModes()).map((m) => m.name), ['Drums']);
  await lib.deleteSet('Older'); assert.equal((await lib.listSets()).length, 1);
  assert.equal(await lib.getSet('Older'), null);
  await assert.rejects(lib.saveSet('   ', modes), /name/);
  db.sets.set('Bad', { v: 1, kind: 'set', name: 'Bad', modes: [Uint8Array.from([1, 2, 3])] });
  await assert.rejects(lib.getSet('Bad'), /SysEx/, 'a damaged record is refused');
  assert.throws(() => X.checkRecord({ v: 1, kind: 'mode', name: 'x', data: modes[0] }, 'set'));
  assert.equal(X.libName('a\n  b'), 'a b');
});

test('a mode read back from the Launchpad gets working settings', () => {
  // Shaped like the owner's read-backs (2026-12-18): "21 00", pressed colour 0, arrows off, odd 02 / 06 / 08.
  const m = X.blankMode(1);
  const set = (k, v) => { const t = m.toks.find(t => t.t === 'x' && t.b[0] === k); t.b[1] = v; };
  m.toks.find(t => t.t === 'x' && t.b[0] === 0x21).b = Uint8Array.from([0x21, 0x00]);
  set(0x00, 0); set(0x01, 0); set(0x02, 0x15); set(0x06, 1); set(0x07, 0x44); set(0x08, 3); set(0x04, 0x40);
  const pads = JSON.stringify(m.toks.filter(t => t.t === 'ctl').map(t => [...t.p]));
  assert.ok(X.isReadBack(m));
  assert.equal(X.repairSettings(m), true);
  const back = X.parseSyx(X.emitSyx(m));
  assert.ok(!X.isReadBack(back));
  assert.deepEqual(back.toks.filter(t => t.t === 'x').map(t => X.hex(t.b)),
    ['21 01 00', '00 15', '01 15', '02 00', '06 00', '07 64', '08 00', '05 00', '04 42']);
  assert.equal(JSON.stringify(back.toks.filter(t => t.t === 'ctl').map(t => [...t.p])), pads, 'pads untouched');
  assert.equal(X.repairSettings(X.blankMode(2)), false, 'lpx64 and Novation files are left alone');
  const dark = X.blankMode(3); X.setActiveColour(dark, 0);
  assert.equal(X.repairSettings(dark), true, 'pressed colour off is repaired too');
  assert.equal(X.activeColour(dark), 0x15);
});

test('note + octave and MIDI numbers (60 = C4)', () => {
  assert.equal(X.noteOf(0, 4), 60);
  assert.equal(X.noteOf(1, 4), 61);
  assert.equal(X.noteOf(0, -1), 0);
  assert.equal(X.noteOf(7, 9), 127);
  assert.equal(X.noteOf(11, 9), 127, 'above G9 is held at 127');
  assert.equal(X.noteOf(0, -5), 0, 'octave below −1 is held at −1');
  assert.equal(X.noteOf(13, 4), 61, 'note classes wrap');
  assert.deepEqual(X.splitNote(61), { pc: 1, oct: 4 });
  assert.deepEqual(X.splitNote(0), { pc: 0, oct: -1 });
  assert.deepEqual(X.splitNote(200), { pc: 7, oct: 9 }, 'clamped to 127');
  for (let n = 0; n < 128; n++) { const s = X.splitNote(n); assert.equal(X.noteOf(s.pc, s.oct), n); }
});

test('widget footprints stay on the grid', () => {
  const d = X.footprint('drum', 6, 7);                     // aimed at the bottom-right corner
  assert.deepEqual([d.r, d.c, d.w, d.h], [4, 4, 4, 4]);
  assert.deepEqual(d.ids, [36, 37, 38, 39, 44, 45, 46, 47, 52, 53, 54, 55, 60, 61, 62, 63]);
  const k = X.footprint('chrom', 7, 3);
  assert.deepEqual([k.r, k.c, k.w, k.h], [6, 0, 8, 2]);
  assert.equal(k.ids.length, 16); assert.equal(k.ids[0], 48);
  assert.deepEqual(X.footprint('scalekb', -3, -2).ids.slice(0, 2), [0, 1]);
  assert.deepEqual(X.footprint('vfader', 5, 2).ids, [2, 10, 18, 26, 34, 42, 50, 58]);
  assert.equal(X.footprint('vfader', 5, 2).slot, 2);
  assert.deepEqual(X.footprint('hfader', 3, 6).ids, [24, 25, 26, 27, 28, 29, 30, 31]);
  assert.deepEqual(X.footprint('note', 9, 9).ids, [63]);
  assert.equal(X.footprint('nope', 0, 0), null);
});

test('widget records: drum grid, keyboards', () => {
  const v = (rec) => X.view(Uint8Array.from(rec));
  const d = X.widgetRecords('drum', X.footprint('drum', 4, 0), { start: 36, ch: 9 });
  assert.equal(v(d[56]).num, 36, 'bottom left is the start');
  assert.equal(v(d[59]).num, 39);
  assert.equal(v(d[32]).num, 48, 'top left of the block');
  assert.equal(v(d[35]).num, 51, 'top right');
  assert.equal(v(d[56]).ch, 10);
  const k = X.widgetRecords('chrom', X.footprint('chrom', 6, 0), { start: 48 });
  assert.deepEqual([56, 57, 58, 59, 60, 61, 62, 63].map((id) => v(k[id]).num), [48, 50, 52, 53, 55, 57, 59, 60], 'white keys');
  assert.deepEqual([48, 49, 50, 51, 52, 53, 54, 55].map((id) => k[id].length ? v(k[id]).num : null), [null, 49, 51, null, 54, 56, 58, null], 'black keys');
  const s = X.widgetRecords('scalekb', X.footprint('scalekb', 6, 0), { start: 48, root: 0, scale: 1 });   // C major, one row as in Components
  assert.equal(X.footprint('scalekb', 6, 0).h, 1);
  assert.deepEqual([48, 49, 50, 51, 52, 53, 54, 55].map((id) => v(s[id]).num), [48, 50, 52, 53, 55, 57, 59, 60]);
  assert.equal(Object.keys(s).length, 8, 'only its own row');
  assert.deepEqual([s[48], s[49], s[55]].map((p) => v(p).col), [94, 36, 94], 'the colours Components uses');
  const penta = X.SCALES.findIndex(([n]) => n === 'Minor pentatonic'), q = X.widgetRecords('scalekb', X.footprint('scalekb', 7, 0), { start: 45, root: 9, scale: penta });
  assert.deepEqual([56, 57, 58, 59, 60, 61, 62, 63].map((id) => q[id].length ? v(q[id]).num : null), [45, 48, 50, 52, 55, 57, null, null], 'a short scale stops at the next root');
});

test('scale keyboards are kept in record 21, as Components does', () => {
  const rec = (p) => [...p.toks.find((t) => t.t === 'x' && t.b[0] === 0x21).b], again = (p) => X.parseSyx(X.emitSyx(p));
  const penta = 9, pg = X.offMode(1), o = { start: 60, root: 0, scale: penta }, r = X.stampWidget(pg, 'scalekb', 2, 0, o);
  let list = X.placeBlock([], 'scalekb', r.fp, r.ids.filter((id) => X.findCtl(pg, id).p.length), o);
  list = X.syncScales(pg, list);
  assert.deepEqual(rec(pg), [0x21, 0x04, 0x00, 0x09, 0x3d, 0x09], 'the bytes of the Components export TEST B');
  let g = X.widgetGroups(again(pg));
  assert.deepEqual(g.map((x) => [x.key, x.r, x.ids.length, x.opts.root, x.opts.scale, x.opts.start]), [['scalekb', 2, 6, 0, penta, 60]], 'read back without stored blocks');
  // a second one; both stay
  const o2 = { start: 50, root: 2, scale: 1 }, r2 = X.stampWidget(pg, 'scalekb', 7, 0, o2);
  list = X.syncScales(pg, X.placeBlock(list, 'scalekb', r2.fp, r2.ids, o2));
  assert.deepEqual(rec(pg), [0x21, 0x07, 0x00, 0x09, 0x3d, 0x09, 0x09, 0x0b, 0x01]);
  // transposed: the same scale from a new root
  X.transposeNotes(pg, 3); list = X.syncScales(pg, list);
  assert.deepEqual(list.map((b) => [b.r, b.opts.root, b.opts.start]), [[2, 3, 63], [7, 5, 53]]);
  // one note changed: that row is no scale keyboard any more
  X.setNum(X.ctl(pg, 57), 1); list = X.syncScales(pg, list);
  assert.deepEqual(rec(pg), [0x21, 0x04, 0x00, 0x09, 0x3d, 0x09]);
  assert.deepEqual(list.map((b) => b.r), [2]);
  // all gone: the plain record again
  X.applyStarter(pg, 'off', 0); assert.deepEqual(X.syncScales(pg, []), []); assert.deepEqual(rec(pg), [0x21, 0x01, 0x00]);
});

test('a new scale keyboard has the colours Components draws; one saved with the v2.2 colours still opens as a block', () => {
  const make = (o) => { const p = X.offMode(1), r = X.stampWidget(p, 'scalekb', 2, 0, o); X.syncScales(p, X.placeBlock([], 'scalekb', r.fp, r.ids, o)); return X.scaleGroups(X.parseSyx(X.emitSyx(p)))[0].opts; };
  const o = { start: 60, root: 0, scale: 1 }, n = make(o), old = make({ ...o, rootCol: 53, col: 37 });
  assert.deepEqual([n.rootCol, n.col], [94, 36]);
  assert.deepEqual([old.rootCol, old.col, old.scale], [53, 37, 1], 'its own colours are kept');
});

test('record 21: other groups stay, unknown forms are never touched, false claims are ignored', () => {
  const rec = (p) => [...p.toks.find((t) => t.t === 'x' && t.b[0] === 0x21).b];
  const withRec = (b) => { const p = X.offMode(1); p.toks.find((t) => t.t === 'x' && t.b[0] === 0x21).b = Uint8Array.from(b); return p; };
  const o = { start: 60, root: 0, scale: 2 }, b = [{ key: 'scalekb', r: 0, c: 0, opts: o, ids: [0, 1, 2, 3, 4, 5, 6, 7] }];
  const p = withRec([0x21, 4, 0, 4, 0x33, 0x54]); X.stampWidget(p, 'scalekb', 0, 0, o); X.syncScales(p, b);
  assert.deepEqual(rec(p), [0x21, 7, 0, 4, 0x33, 0x54, 9, 0x51, 2]);
  const q = withRec([0x21, 3, 7, 1, 2]); X.stampWidget(q, 'scalekb', 0, 0, o); X.syncScales(q, b);
  assert.deepEqual(rec(q), [0x21, 3, 7, 1, 2], 'an unknown form');
  assert.deepEqual(X.scaleGroups(withRec([0x21, 10, 0, 9, 0x51, 2, 9, 0x5a, 1, 9, 0x51, 99])), [], 'rows that are Off, a wrong pad, an unknown scale');
});

test('stamping widgets onto a blank and a filled mode', () => {
  const m = X.offMode(1);
  const r = X.stampWidget(m, 'drum', 4, 0, { start: 36 });
  assert.ok(r.ok); assert.equal(r.ids.length, 16);
  const used = () => m.toks.filter((t) => t.t === 'ctl' && t.p.length).map((t) => t.id);
  assert.equal(used().length, 16);
  X.stampWidget(m, 'note', 0, 7, { start: 72 });
  assert.equal(used().length, 17);
  assert.equal(X.view(X.findCtl(m, 7).p).num, 72);
  assert.equal(X.view(X.findCtl(m, 56).p).num, 36, 'the drum grid is untouched');
  // onto a full chromatic grid: only the footprint changes
  const b = X.blankMode(1), before = X.blankMode(1);
  X.stampWidget(b, 'cc', 0, 0);
  for (let id = 1; id < 64; id++) assert.deepEqual([...X.findCtl(b, id).p], [...X.findCtl(before, id).p]);
  const c = X.view(X.findCtl(b, 0).p); assert.equal(c.type, 2); assert.equal(c.num, 20, 'first free CC from 20');
  X.stampWidget(b, 'pc', 0, 1); assert.equal(X.view(X.findCtl(b, 1).p).type, 3);
  // the round trip keeps it
  assert.deepEqual([...X.emitSyx(X.parseSyx(X.emitSyx(b)))], [...X.emitSyx(b)]);
});

test('stamping faders: one direction per mode', () => {
  const m = X.blankMode(1);
  const r = X.stampWidget(m, 'vfader', 0, 3);
  assert.ok(r.ok); assert.deepEqual(r.ids, [67]); assert.ok(X.vertical(m));
  assert.deepEqual(X.activeFaders(m), [3]);
  for (const id of X.faderPads(3, true)) assert.equal(X.findCtl(m, id).p.length, 0, 'pads under the fader are Off');
  assert.equal(X.findCtl(m, 2).p.length > 0, true, 'other pads stay');
  const no = X.stampWidget(m, 'hfader', 2, 0);
  assert.equal(no.ok, false); assert.equal(no.conflict, 'v');
  X.stampWidget(m, 'vfaderb', 0, 5);
  assert.deepEqual(X.activeFaders(m), [3, 5]); assert.ok(X.view(X.findCtl(m, 69).p).bip);
  // a pad widget over a fader's column takes the fader off
  const d = X.stampWidget(m, 'drum', 0, 2);
  assert.deepEqual(d.removed, [3, 5]); assert.deepEqual(X.activeFaders(m), []);
  // with no faders left, the direction may change
  assert.ok(X.stampWidget(m, 'hfader', 7, 0).ok); assert.equal(X.vertical(m), false);
});

test('Device Inquiry: the Launchpad X answers 03 01 (13 01 also accepted)', () => {
  const real = [0xf0, 0x7e, 0x00, 0x06, 0x02, 0x00, 0x20, 0x29, 0x03, 0x01, 0x00, 0x00, 0x00, 0x04, 0x05, 0x02, 0xf7];   // from the owner's trace
  assert.deepEqual(X.parseInquiry(real), { boot: false, version: '0452' });
  const old = real.slice(); old[8] = 0x13;
  assert.deepEqual(X.parseInquiry(old), { boot: false, version: '0452' });
  const boot = real.slice(); boot[9] = 0x11;
  assert.equal(X.parseInquiry(boot).boot, true);
  const other = real.slice(); other[8] = 0x14;
  assert.equal(X.parseInquiry(other), null);
  assert.equal(X.parseInquiry(real.slice(0, 12)), null);
});

test('7-bit signed numbers (two’s complement)', () => {
  assert.equal(X.s7(0x7e), -2); assert.equal(X.s7(0x7f), -1); assert.equal(X.s7(0), 0); assert.equal(X.s7(2), 2);
  assert.equal(X.s7(0x40), -64); assert.equal(X.s7(0x3f), 63);
  assert.equal(X.u7(-1), 0x7f); assert.equal(X.u7(-2), 0x7e); assert.equal(X.u7(0), 0); assert.equal(X.u7(2), 2); assert.equal(X.u7(-12), 0x74);
  for (let v = -64; v < 64; v++) assert.equal(X.s7(X.u7(v)), v);
  const m = X.noteCfgMsg({ ...X.defaultNoteCfg(), oct: -2, trans: -12, ch: 15, width: 8 });
  assert.ok(m.slice(1, -1).every((b) => b >= 0 && b <= 0x7f), 'every data byte is 7-bit');
});

test('note mode: the real 25-byte 16h answer, and scales matched to the presets', () => {
  // 16 00 7E 00 00 04 01 + eleven bytes: chromatic, octave −2 (C0 in Novation's names, note 24), no transposition,
  // channel 1, 4 fingers, scale type 1. The trace cut it after the first scale byte; both readings are tested.
  const head = [0xf0, 0x00, 0x20, 0x29, 0x02, 0x0c, 0x16, 0x00, 0x7e, 0x00, 0x00, 0x04, 0x01];
  const minorMask = [0, 1, 1, 0, 1, 0, 1, 1, 0, 1, 0];        // flags for 1–11 semitones above the root: natural minor
  const f = [...head, ...minorMask, 0xf7];
  assert.equal(f.length, 25);
  const c = X.parseNoteCfg(f);
  assert.deepEqual([c.scale, c.oct, c.trans, c.ch, c.width], [false, -2, 0, 0, 4]);
  assert.equal(X.noteBase(c), 12, 'octave −2 starts on note 12 (36 − 24), not 126 octaves up');
  assert.equal(c.preset, 0); assert.equal(c.custom, null, 'a preset, not "Custom scale"');
  const g = X.noteGrid(c);
  assert.equal(g[56].n, 12, 'bottom left'); assert.equal(g[7].n, 12 + 7 * 4 + 7, 'top right: no clipping');
  // the other reading: steps from the root, padded
  const steps = [0, 2, 4, 5, 7, 9, 11, 0, 0, 0, 0];             // major
  const c2 = X.parseNoteCfg([...head, ...steps, 0xf7]);
  assert.equal(X.SCALES[c2.preset][0], 'Major'); assert.equal(c2.custom, null);
  const blues = X.parseNoteCfg([...head, ...[0, 3, 5, 6, 7, 10, 0x7f, 0x7f, 0x7f, 0x7f, 0x7f], 0xf7]);
  assert.equal(X.SCALES[blues.preset][0], 'Blues');
  // a scale that is no preset stays custom
  const odd = X.parseNoteCfg([...head, ...[1, 0, 0, 0, 0, 0, 0, 0, 0, 0, 1], 0xf7]);
  assert.equal(odd.custom.join(), '0,1,11');
  // every preset survives both forms
  for (let i = 0; i < 16; i++) {
    const iv = X.SCALES[i][1];
    assert.equal(X.matchPreset(X.decodeScaleDef(X.encodeScaleDef(iv)).iv), i, 'mask ' + i);
    assert.equal(X.matchPreset(X.decodeScaleDef(X.encodeScaleDef(iv, { kind: 'steps', pad: 0 })).iv), i, 'steps ' + i);
  }
  // after such an answer, a chosen preset goes back in the Launchpad's own eleven-byte form
  const back = X.noteCfgMsg({ ...c, preset: 1 });               // major, in the flag form the Launchpad used
  assert.equal(back.length, 25);
  assert.deepEqual(back.slice(7, 13), [0x00, 0x7e, 0x00, 0x00, 0x04, 0x01]);
  assert.deepEqual(back.slice(13, 24), [0, 1, 0, 1, 1, 0, 1, 0, 1, 0, 1]);
  assert.equal(X.SCALES[X.parseNoteCfg(back).preset][0], 'Major');
  // without such an answer: type 0 and a preset number, as in the Reference
  assert.deepEqual(X.noteCfgMsg({ ...X.defaultNoteCfg(), preset: 8 }).slice(12, 14), [0, 8]);
});

test('note mode: octave 0 starts on note 36, as the Launchpad X plays it', () => {
  // The owner's Launchpad sent 12 semitones lower than lpx64's grid with octave 0 = 48 (the Reference's "C2" guess).
  assert.equal(X.NOTE_OCT0, 36);
  assert.equal(X.noteBase({ ...X.defaultNoteCfg(), oct: 0 }), 36);
  assert.equal(X.noteBase({ ...X.defaultNoteCfg(), oct: 1, trans: 2 }), 50);
  const g = X.noteGrid({ ...X.defaultNoteCfg(), oct: -2, width: 4 });
  assert.equal(g[56].n, 12, 'octave −2: bottom left note 12');
  assert.equal(g[1].n, 12 + 7 * 4 + 1, 'top row (row 7 from the bottom), column 1 (from 0)');
  const low = X.noteGrid({ ...X.defaultNoteCfg(), oct: -4, width: 4 });
  assert.equal(low[56], null, 'octave −4: the bottom rows are below note 0 and play nothing');
  assert.equal(low[1].n, 17, 'top row, column 1: note 17');
});

test('settings pairs: a mode missing some gets them, valid values kept', () => {
  const p = X.blankMode(1), pair = (k) => p.toks.find((t) => t.t === 'x' && t.b.length === 2 && t.b[0] === k);
  p.toks = p.toks.filter((t) => !(t.t === 'x' && t.b.length === 2 && [0x02, 0x06, 0x08].includes(t.b[0])));
  X.setActiveColour(p, 45);
  assert.equal(X.repairSettings(p), true, 'missing pairs repaired');
  for (const k of [0x00, 0x01, 0x02, 0x04, 0x05, 0x06, 0x07, 0x08]) assert.ok(pair(k), 'pair ' + k.toString(16) + ' present');
  assert.equal(X.activeColour(p), 45, 'a valid On colour is kept');
  assert.equal(X.repairSettings(p), false, 'nothing left to repair');
  X.setActiveColour(p, 0);
  assert.equal(X.repairSettings(p), true); assert.equal(X.activeColour(p), 0x15, 'pressed colour 0 becomes 15h');
});

test('read-back repair keeps the fader direction of the mode\'s faders', () => {
  const m = X.blankMode(1);
  X.stampWidget(m, 'vfader', 0, 0, {});
  assert.equal(X.vertical(m), true);
  m.toks.find((t) => t.t === 'x' && t.b[0] === 0x21).b = Uint8Array.from([0x21, 0x00]);
  X.setActiveColour(m, 0);
  assert.equal(X.repairSettings(m), true);
  assert.equal(X.vertical(m), true, 'vertical faders stay vertical');
  assert.equal(X.activeColour(m), 0x15);
});

test('GLB pads: lit by a note or CC from the Launchpad on any channel', () => {
  const fixed = { glob: false, ch: 5 }, glob = { glob: true, ch: 1 };
  assert.equal(X.padKey(fixed, 36), '5:36');
  assert.equal(X.padKey(glob, 36), 'g:36');
  for (const ch of [1, 5, 16]) {
    const ks = X.liveKeys(ch, 36);
    assert.ok(ks.includes(X.padKey(glob, 36)), 'GLB pad matches channel ' + ch);
    assert.equal(ks.includes(X.padKey(fixed, 36)), ch === 5, 'a CH05 pad only on channel 5');
  }
});

test('live keys: CC 7 lights CC pads and faders with number 7, never the pads of note 7 (G-1)', () => {
  const note = { type: 1, glob: false, ch: 1 }, cc = { type: 2, glob: false, ch: 1 }, ccg = { type: 2, glob: true, ch: 1 };
  assert.equal(X.padKey(note, 7), '1:7');
  assert.equal(X.padKey(cc, 7), 'c1:7');
  const fromCC = X.liveKeys(1, 7, true), fromNote = X.liveKeys(1, 7);
  assert.ok(fromCC.includes(X.padKey(cc, 7)) && fromCC.includes(X.padKey(ccg, 7)), 'a CC reaches CC pads (fixed and GLB)');
  assert.ok(!fromCC.includes(X.padKey(note, 7)), 'a CC does not light a note pad');
  assert.ok(fromNote.includes(X.padKey(note, 7)) && !fromNote.includes(X.padKey(cc, 7)), 'a note does not light a CC pad');
});

// Mode map (modeMapSVG): a printable card drawn only from the mode's own bytes.
// A small well-formedness check: every tag closes in order, attributes are quoted, text has no bare < or &.
function wellFormed(svg) {
  const stack = []; const re = /<(\/?)([a-zA-Z][\w:-]*)((?:\s+[\w:-]+="[^"<]*")*)\s*(\/?)>|<!--[\s\S]*?-->|([^<]+)|(<)/g; let m;
  while ((m = re.exec(svg))) {
    if (m[6]) return 'a < that starts no tag at ' + m.index;
    if (m[5] != null) { if (/&(?!(amp|lt|gt|quot|#\d+);)/.test(m[5])) return 'a bare & in text: ' + m[5]; continue; }
    if (!m[2]) continue;
    if (m[1]) { if (stack.pop() !== m[2]) return 'unbalanced </' + m[2] + '>'; }
    else if (!m[4]) stack.push(m[2]);
  }
  return stack.length ? 'unclosed <' + stack.join('><') + '>' : true;
}
const countOf = (s, x) => s.split(x).length - 1;

test('mode map: one mode as a valid SVG card with its name, slot, notes, CCs, programs and faders', () => {
  const pg = X.applyStarter(X.blankMode(3), 'hybrid', 0);   // drum banks left, 4 vertical faders right (CC 1–4)
  pg.name = 'Beats & Bass';
  X.ctl(pg, 0).p = Uint8Array.from([2, 5, 0, 4 | X.TOGGLE, 0, 0, 20, 127]);   // top left: CC 20, channel 5, toggle
  X.ctl(pg, 1).p = Uint8Array.from([3, 9, 0, 1, 0, 0, 0, 7]);                  // PC 7, channel 2
  const f = X.findCtl(pg, X.PADS + 5); f.p[4] |= 1;                            // fader 6 bipolar
  const svg = X.modeMapSVG([{ p: pg, slot: 3 }], { set: 'Live <set>' });
  assert.equal(wellFormed(svg), true);
  assert.match(svg, /^<svg xmlns="http:\/\/www\.w3\.org\/2000\/svg" viewBox="0 0 \d+ \d+"/);
  assert.ok(svg.endsWith('</svg>'));
  assert.ok(svg.includes('Beats &amp; Bass'), 'the mode name, escaped');
  assert.ok(svg.includes('LIVE &lt;SET&gt;  ·  CUSTOM 3'), 'the set name and the slot');
  assert.ok(svg.includes('data-slot="3"'));
  assert.ok(svg.includes('>C2<') && svg.includes('>36 · CH01<'), 'note 36 is C2 (60 = C4), with its number and channel');
  assert.ok(svg.includes('>CC20<') && svg.includes('>CH05<') && svg.includes('>TOG<'), 'a CC pad with channel and toggle mark');
  assert.ok(svg.includes('>PC07<') && svg.includes('>CH02<'), 'a program change pad');
  assert.equal(countOf(svg, '<g class="pad'), 32, 'the four fader columns cover their pads');
  assert.equal(countOf(svg, '<g class="fader"'), 4, 'four fader strips');
  for (const cc of ['CC01', 'CC02', 'CC03', 'CC04']) assert.ok(svg.includes('>' + cc + '<'), cc);
  assert.ok(svg.includes('>0–127<'), 'the fader range');
  assert.equal(countOf(svg, 'class="centre"'), 1, 'a centre line on the bipolar fader only');
  assert.ok(svg.includes('>On colour<') && svg.includes('>' + X.activeColour(pg) + '<'), 'the On colour');
  assert.ok(!/label|<foreignObject/i.test(svg.replace(/aria-label/g, '')), 'no custom labels, plain SVG');
});

test('mode map: horizontal faders, other note names, light theme for print, and the set overview', () => {
  const h = X.applyStarter(X.blankMode(2), 'hfaders', 3);
  const svg = X.modeMapSVG([{ p: h, slot: 2 }], { theme: 'light', noteName: (n) => 'n' + n });
  assert.equal(wellFormed(svg), true);
  assert.equal(countOf(svg, '<g class="fader"'), 8);
  assert.equal(countOf(svg, '<g class="pad'), 0, 'every row is a fader');
  assert.ok(svg.includes('>CC01 · CH04<'), 'a horizontal strip names CC and channel on one line');
  assert.ok(svg.includes('fill="#ffffff"') && !svg.includes('#15171a'), 'white paper, no dark background');
  const k = X.modeMapSVG([{ p: X.blankMode(1), slot: 1 }], { noteName: (n) => 'n' + n });
  assert.ok(k.includes('>n36<'), 'the page passes its own note names (setting 60 = C3)');

  const set = [X.blankMode(1), X.offMode(2), h, X.applyStarter(X.blankMode(4), 'drum', 9)];
  assert.deepEqual(set.map(X.modeUsed), [true, false, true, true], 'an all-off mode is not in use');
  const items = set.map((p, i) => ({ p, slot: i + 1 })).filter((x) => X.modeUsed(x.p));
  const sheet = X.modeMapSVG(items, { set: 'Gig', theme: 'dark' });
  assert.equal(wellFormed(sheet), true);
  assert.equal(countOf(sheet, '<g class="card"'), 3);
  assert.ok(sheet.includes('set map · Gig') && sheet.includes('>3 Custom modes<'));
  assert.ok(!sheet.includes('data-slot="2"'), 'the empty mode is left out');
  const size = (s) => /viewBox="0 0 (\d+) (\d+)"/.exec(s).slice(1).map(Number);
  const [w, hh] = size(sheet);
  assert.ok(w < hh, 'up to four modes: two columns, a portrait sheet');
  const all = X.modeMapSVG([1, 2, 3, 4, 5].map((n) => ({ p: X.blankMode(n), slot: n })), {});
  const [w5, h5] = size(all);
  assert.equal(countOf(all, '<g class="card"'), 5);
  assert.ok(w5 > h5, 'five to eight modes: four columns, a landscape sheet');
});

// Widget groups on the grid (widgetGroups): faders, placed blocks, and blocks recognised in imported .syx data.
const reread = (pg) => X.parseSyx(X.emitSyx(pg));   // as a file: only the bytes come back
const keysOf = (gs) => gs.map((g) => g.key + '@' + g.r + ',' + g.c).sort();

test('widgets: faders come from records 64–71, with their direction and bipolar flag', () => {
  const v = X.applyStarter(X.blankMode(1), 'faders', 0); X.findCtl(v, X.PADS + 2).p[4] |= 1;
  const gv = X.widgetGroups(reread(v));
  assert.equal(gv.length, 8);
  assert.deepEqual([gv[0].key, gv[2].key], ['vfader', 'vfaderb']);
  assert.deepEqual({ r: gv[2].r, c: gv[2].c, w: gv[2].w, h: gv[2].h, ids: gv[2].ids }, { r: 0, c: 2, w: 1, h: 8, ids: [X.PADS + 2] });
  assert.equal(X.widgetLabel(gv[2]), 'Vertical Bipolar Fader');
  const h = X.widgetGroups(reread(X.applyStarter(X.blankMode(1), 'hfaders', 0)));
  assert.deepEqual([h[0].key, h[0].w, h[0].h, h[5].r], ['hfader', 8, 1, 5]);
});

test('widgets: 4×4 drum grids and 8×2 piano rows are recognised in .syx data', () => {
  const drum = X.widgetGroups(reread(X.applyStarter(X.blankMode(1), 'drum', 9)));
  assert.deepEqual(keysOf(drum), ['drum@0,0', 'drum@0,4', 'drum@4,0', 'drum@4,4']);
  const bl = drum.find((g) => g.r === 4 && g.c === 0);
  assert.deepEqual(bl.opts, { start: 36, col: 13, ch: 9 });
  assert.equal(bl.ids.length, 16); assert.equal(X.widgetLabel(bl), 'Drum Grid (4×4)');
  const keys = X.widgetGroups(reread(X.applyStarter(X.blankMode(1), 'keys', 0)));
  assert.deepEqual(keysOf(keys), ['chrom@0,0', 'chrom@2,0', 'chrom@4,0', 'chrom@6,0']);
  const k = keys.find((g) => g.r === 6);
  assert.deepEqual(k.opts, { start: 36, col: 2, rootCol: 9, sharpCol: 45, ch: 0 });
  assert.equal(k.ids.length, 13, '8 white keys and 5 black keys');
  const hy = X.widgetGroups(reread(X.applyStarter(X.blankMode(1), 'hybrid', 0)));
  assert.deepEqual(keysOf(hy), ['drum@0,0', 'drum@4,0', 'vfader@0,4', 'vfader@0,5', 'vfader@0,6', 'vfader@0,7']);
  // not recognised: a plain chromatic grid, a broken keyboard, a drum grid with one pad on another channel
  assert.deepEqual(X.widgetGroups(X.blankMode(1)), []);
  const broken = X.applyStarter(X.blankMode(1), 'keys', 0); X.ctl(broken, 57).p = new Uint8Array(0);   // a white key of the bottom row off
  assert.deepEqual(keysOf(X.widgetGroups(reread(broken))), ['chrom@0,0', 'chrom@2,0', 'chrom@4,0']);
  const d2 = X.applyStarter(X.blankMode(1), 'drum', 0); X.setChannel(X.ctl(d2, 56), 5);
  assert.equal(X.widgetGroups(reread(d2)).length, 3);
});

test('widgets: placed blocks are tracked on placement and dropped when an edit breaks them', () => {
  const pg = X.applyStarter(X.blankMode(1), 'off', 0);
  let list = [];
  const place = (key, r, c, o = {}) => { const res = X.stampWidget(pg, key, r, c, o); const live = res.ids.filter((id) => X.findCtl(pg, id).p.length); list = X.placeBlock(list, key, res.fp, live, o); return res; };
  place('scalekb', 1, 0, { root: 2, scale: 1, start: 50 });
  place('drum', 4, 4);
  place('note', 7, 0);   // one pad: no block of its own
  assert.deepEqual(list.map((b) => b.key), ['scalekb', 'drum']);
  let gs = X.widgetGroups(pg, list);
  assert.deepEqual(keysOf(gs), ['drum@4,4', 'scalekb@1,0']);
  assert.equal(gs.find((g) => g.key === 'scalekb').auto, false, 'a placed scale keyboard is remembered, not guessed');
  place('chrom', 1, 0);   // overlaps the scale keyboard: it goes
  assert.deepEqual(list.map((b) => b.key), ['drum', 'chrom']);
  X.ctl(pg, 63).p = new Uint8Array(0);   // a pad of the drum grid set to Off
  gs = X.widgetGroups(pg, list);
  assert.deepEqual(keysOf(gs), ['chrom@1,0'], 'the drum grid is no longer whole');
  assert.equal(X.keepBlocks(pg, list).length, 1);
  assert.deepEqual(X.keepBlocks(pg, [{ key: 'nope', r: 0, c: 0, ids: [1, 2] }, null]), [], 'unknown entries are ignored');
  const sb = X.starterBlocks(X.applyStarter(X.blankMode(1), 'drum', 0));
  assert.deepEqual(sb.map((b) => b.key), ['drum', 'drum', 'drum', 'drum']);
});

test('widgets: single pads are named by type; an unknown type is kept byte for byte', () => {
  assert.deepEqual([1, 2, 3, 0].map((type) => X.padWidgetName({ type })), ['MIDI Note', 'CC Button', 'Program Change', '']);
  assert.equal(X.padWidgetName({ type: 5 }), 'Other (kept as is)');
  const f = componentsFile({ ctl: (id) => (id === 9 ? [5, 21, 0, 0, 1, 2, 3, 4, 5] : []) });
  const pg = X.parseSyx(f);
  assert.equal(X.view(X.findCtl(pg, 9).p).type, 5);
  assert.deepEqual(X.widgetGroups(pg), []);
  assert.deepEqual([...X.emitSyx(pg)], [...f], 'the unknown record comes back as it was');
  assert.ok(!Object.values(X.WIDGETS).some((w) => /keystroke/i.test(w.name)), 'no Custom Keystroke widget');
});
