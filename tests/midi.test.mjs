// The MIDI layer (MIDI in src/editor.html) over the shared midi-core, against a virtual Launchpad X
// (createMockTransport). No hardware: what the real Launchpad does can still differ (see docs/protocol-notes.md).
// Run with: node --test tests/
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { X } from './load.mjs';

const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const ports = (list) => list.flatMap(([id, name]) => [{ id: 'i' + id, name, type: 'input' }, { id: 'o' + id, name, type: 'output' }]);
const LINUX = ports([[1, 'Launchpad X LPX DAW In'], [2, 'Launchpad X LPX MIDI In'], [3, 'Midi Through Port-0']]);
const LINUX_BARE = ports([[1, 'Launchpad X MIDI 1'], [2, 'Launchpad X MIDI 2']]);
const WINDOWS = [
  { id: 'i0', name: 'Other Synth', type: 'input' },
  { id: 'i1', name: 'LPX MIDI', type: 'input' }, { id: 'i2', name: 'MIDIIN2 (LPX MIDI)', type: 'input' },
  { id: 'o1', name: 'LPX MIDI', type: 'output' }, { id: 'o2', name: 'MIDIOUT2 (LPX MIDI)', type: 'output' },
];

/* ---- ports ---- */

test('ports: Linux / ChromeOS names: the MIDI port, never DAW', () => {
  assert.equal(X.pickPort(LINUX.filter((p) => p.type === 'input')).id, 'i2');
  assert.equal(X.pickPort(LINUX.filter((p) => p.type === 'output')).id, 'o2');
  assert.equal(X.pickPort(LINUX_BARE.filter((p) => p.type === 'output')).id, 'o2', 'ALSA without port names: MIDI 2');
});

test('ports: Windows names: MIDIIN2 / MIDIOUT2 (LPX MIDI) is the MIDI port, the plain "LPX MIDI" is DAW', () => {
  assert.equal(X.pickPort(WINDOWS.filter((p) => p.type === 'input')).id, 'i2');
  assert.equal(X.pickPort(WINDOWS.filter((p) => p.type === 'output')).id, 'o2');
});

test('ports: ranks, and nothing picked without a Launchpad X', () => {
  assert.equal(X.portRank('Launchpad X LPX DAW Out'), 0);
  assert.equal(X.portRank('MIDIOUT3 (LPX MIDI)'), 0);
  assert.equal(X.portRank('Launch Control XL 3'), -1);
  assert.equal(X.portRank('LCXL3 1 MIDI'), -1);
  assert.equal(X.pickPort([{ name: 'Other Synth' }, { name: 'Launchpad X LPX DAW In' }]), null);
});

/* ---- a virtual Launchpad X on o2/i2 ---- */

// Writes and reads with slot byte 7F go to the Custom mode it shows (layout 04–0B = Custom 1–8), as Components and
// ncc use it. A Launchpad with firmware before 2.0 (slots: 4) has no layouts 08–0B: it stays where it was.
function fakeLaunchpad({ answerReads = true, ackWrites = true, answerSettings = true, slots = 8, slotByteWorks = false } = {}) {
  const state = { layout: 1, slots: {}, hw: { 4: [1, 100], 8: [90], 0x0a: [1, 0], 0x0b: [0, 1], 0x0d: [1] }, sleep: null, cc: [], ignored: [], noteScale: 0, noteCfg: { 0: [0x7f, 0, 0, 5, 0, 0], 1: [0x7f, 0, 0, 5, 0, 0] } };
  const shown = () => (state.layout >= 4 && state.layout < 4 + slots ? state.layout - 4 : null);
  const onSend = (port, d, mock) => {
    if (port !== 'o2') return;
    const reply = (b) => setTimeout(() => mock.inject('i2', b), 2);
    if ((d[0] & 0xf0) === 0xb0) { state.cc.push([...d]); return; }
    if (d.length === 6 && d[1] === 0x7e && d[3] === 0x06 && d[4] === 0x01) return reply([0xf0, 0x7e, 0x00, 0x06, 0x02, 0x00, 0x20, 0x29, 0x03, 0x01, 0x00, 0x00, 0x00, 0x05, 0x07, 0x01, 0xf7]);
    if (!X.isLpx(d)) return;
    const cmd = d[6], args = [...d.slice(7, -1)];
    if (cmd === 0x00) { if (args.length) { if (args[0] < 4 || args[0] < 4 + slots || args[0] > 0x0b) state.layout = args[0]; } else reply(X.sx(0x00, state.layout)); return; }
    if (cmd === 0x09) { state.sleep = args[0]; return; }
    if (cmd in state.hw) { if (args.length) state.hw[cmd] = args; else if (answerSettings) reply(X.sx(cmd, ...state.hw[cmd])); return; }
    // Note mode (Programmer's Reference): 15h chromatic / scale, 16h <mode> <octave> <transposition> <channel> <width> <type> <scale>
    if (cmd === 0x15) { if (args.length) state.noteScale = args[0]; else reply(X.sx(0x15, state.noteScale)); return; }
    if (cmd === 0x16) {
      if (args.length > 1) { const old = state.noteCfg[args[0]]; state.noteCfg[args[0]] = [...args.slice(1), ...old.slice(args.length - 1)]; }
      else { const m = args.length ? args[0] : state.noteScale; reply(X.sx(0x16, m, ...state.noteCfg[m])); }
      return;
    }
    if (cmd === 0x20 && args[0] === 0x00) {
      const op = args[1], slot = args[3] === 0x7f ? shown() : (op === 0x40 || slotByteWorks) && args[3] >= 4 && args[3] < 4 + slots ? args[3] - 4 : null;
      // Reading takes a layout number: Session (00) and the like answer too, with a mode without a name or pads.
      if (op === 0x40 && slot == null && answerReads) { const m = X.offMode(1); m.name = ''; const r = X.emitSyx(m, args[3]); r[8] = 0x10; return reply(r); }
      if (slot == null) { state.ignored.push(op); return; }   // v1's slot numbers: no effect on the hardware
      if (op === 0x45) { state.slots[slot] = Uint8Array.from(d); if (ackWrites) reply(X.sx(0x20, 0x00, 0x15, 0x40)); }
      if (op === 0x40 && answerReads) { const s = state.slots[slot] || X.emitSyx(X.offMode(slot + 1), 0x7f); const r = Uint8Array.from(s); r[8] = 0x10; r[10] = 4 + slot; reply(r); }
    }
  };
  return { state, onSend };
}
async function connected(opts) {
  const lp = fakeLaunchpad(opts), mock = X.createMockTransport({ ports: LINUX, onSend: lp.onSend });
  const midi = new X.MidiCore({ transport: mock }); await midi.connect();
  const inp = X.pickPort(midi.inputs), out = X.pickPort(midi.outputs);
  midi.listen(inp);
  return { lp, mock, midi, inp, out };
}

test('device inquiry: Launchpad X (00 20 29 13 01) and its firmware version', async () => {
  const { midi, inp, out } = await connected();
  assert.deepEqual(await X.identify(midi, inp, out), { boot: false, version: '0571' });
  assert.equal(X.parseInquiry([0xf0, 0x7e, 0, 6, 2, 0, 0x20, 0x29, 0x14, 1, 0, 0, 0, 0, 0, 0, 0xf7]), null, 'another Novation device');
});

test('layout (00h): select a Custom slot (Follow mode) and read it back', async () => {
  const { lp, midi, inp, out } = await connected();
  assert.equal(await X.askLayoutNow(midi, inp, out), 1, 'starts in Note mode');
  out.send(X.msgLayout(X.layoutOfSlot(3)));
  assert.equal(lp.state.layout, 6);
  assert.equal(X.slotOfLayout(await X.askLayoutNow(midi, inp, out)), 3);
  assert.deepEqual([X.layoutOfSlot(1), X.layoutOfSlot(4), X.slotOfLayout(1), X.slotOfLayout(0x7f)], [4, 7, 0, 0]);
});

test('settings (04h 08h 0Ah 0Bh 0Dh): read back on connect', async () => {
  const { midi, inp, out } = await connected();
  const { hw, missing } = await X.readHardware(midi, inp, out);
  assert.deepEqual(missing, []);
  assert.deepEqual(hw, { curve: 1, fixed: 100, bright: 90, fbInt: true, fbExt: false, atType: 0, atThr: 1, fvel: true });
});

test('settings: set messages, and a silent Launchpad leaves them missing', async () => {
  const h = { ...X.defaultHw(), curve: 3, fixed: 300, bright: 64, fbInt: false, fbExt: true, atType: 2, atThr: 0, fvel: false };
  assert.deepEqual(X.hwSet('vel', h), X.sx(0x04, 3, 127), 'fixed velocity clamped to 127');
  assert.deepEqual(X.hwSet('bright', h), X.sx(0x08, 64));
  assert.deepEqual(X.hwSet('fb', h), X.sx(0x0a, 0, 1));
  assert.deepEqual(X.hwSet('at', h), X.sx(0x0b, 2, 0));
  assert.deepEqual(X.hwSet('fvel', h), X.sx(0x0d, 0));
  assert.deepEqual(X.hwAsk('bright'), [0xf0, 0, 0x20, 0x29, 2, 0x0c, 0x08, 0xf7]);
  assert.equal(X.hwReply(X.sx(0x08)), null, 'an answer without data is not a value');
  const { lp, midi, inp, out } = await connected({ answerSettings: false });
  out.send(X.hwSet('bright', h)); assert.deepEqual(lp.state.hw[8], [64]);
  const r = await X.readHardware(midi, inp, out);
  assert.equal(r.missing.length, 5);
});

test('sleep (09h): 0 sleeps, 1 wakes', async () => {
  const { lp, out } = await connected();
  out.send(X.sleepMsg(true)); assert.equal(lp.state.sleep, 0);
  out.send(X.sleepMsg(false)); assert.equal(lp.state.sleep, 1);
});

test('custom mode: select the slot, write with 7F (the Custom mode shown), read it back', async () => {
  const { lp, midi, inp, out } = await connected();
  const m = X.blankMode(2); X.applyStarter(m, 'drum', 0); m.name = 'Drums';
  out.send(X.msgLayout(X.layoutOfSlot(2)));
  assert.equal(await X.askLayoutNow(midi, inp, out), 5, 'the Launchpad shows Custom 2');
  const reply = await X.writeMode(midi, inp, out, m);
  assert.deepEqual([...reply.slice(6, -1)], [0x20, 0x00, 0x15, 0x40], 'its answer is returned as it came');
  assert.equal(lp.state.slots[1][10], 0x7f, 'sent as Components saves it: slot byte 7F');
  const back = await X.readMode(midi, inp, out, 2, X.NOSLOT);
  assert.equal(back.name, 'Drums');
  assert.equal(X.signature(back), X.signature(m));
});

test('a slot that differs only in its settings is not "the same mode"', async () => {
  const { midi, inp, out } = await connected();
  out.send(X.msgLayout(X.layoutOfSlot(3)));
  const bad = X.blankMode(3); X.setActiveColour(bad, 0); X.setModeArrows(bad, { oct: false, semi: false });
  bad.toks.find((t) => t.t === 'x' && t.b[0] === 0x21).b = Uint8Array.from([0x21, 0x00]);
  await X.writeMode(midi, inp, out, bad);
  const p = await X.readMode(midi, inp, out, 3), old = X.signature(p);
  assert.equal(X.repairSettings(p), true);
  assert.notEqual(X.signature(p), old, 'so it is sent, not skipped');
  await X.writeMode(midi, inp, out, p);
  const again = await X.readMode(midi, inp, out, 3);
  assert.equal(X.signature(again), X.signature(p));
  assert.equal(X.repairSettings(again), false, 'nothing left to repair');
});

test('custom mode: v1’s slot number in the message does not land (as on the hardware)', async () => {
  const { lp, midi, inp, out } = await connected();
  out.send(X.msgLayout(X.layoutOfSlot(1)));
  assert.equal(await X.writeMode(midi, inp, out, X.blankMode(3), 2), null, 'no answer');
  assert.deepEqual(Object.keys(lp.state.slots), [], 'no slot changed');
  assert.deepEqual(lp.state.ignored, [0x45]);
});

test('reading: by layout number, without switching, and never the wrong slot', async () => {
  const { lp, midi, inp, out } = await connected();
  for (let s = 1; s <= 8; s++) { const m = X.blankMode(s); m.name = 'Slot ' + s; lp.state.slots[s - 1] = X.emitSyx(m, null); }
  for (let s = 1; s <= 8; s++) assert.equal((await X.readMode(midi, inp, out, s)).name, 'Slot ' + s);
  assert.equal(lp.state.layout, 1, 'the Launchpad stays in Note mode');
  out.send(X.msgLayout(X.layoutOfSlot(1)));
  await assert.rejects(X.readMode(midi, inp, out, 5, X.NOSLOT, 100), /timeout/, 'it shows Custom 1: not taken for Custom 5');
});

test('custom mode: a Launchpad that neither confirms nor answers reads', async () => {
  const { lp, midi, inp, out } = await connected({ ackWrites: false, answerReads: false });
  out.send(X.msgLayout(X.layoutOfSlot(4)));
  assert.equal(await X.writeMode(midi, inp, out, X.blankMode(4)), null, 'sent, but not answered');
  assert.ok(lp.state.slots[3], 'the mode did go out');
  await assert.rejects(X.readMode(midi, inp, out, 4), /timeout/);
});

test('eight slots: Custom 5–8 by layout 08–0B on firmware 2.0', async () => {
  const { lp, midi, inp, out } = await connected();
  for (let s = 1; s <= 8; s++) {
    out.send(X.msgLayout(X.layoutOfSlot(s)));
    assert.equal(X.slotOfLayout(await X.askLayoutNow(midi, inp, out)), s);
    const m = X.blankMode(s); m.name = 'Slot ' + s;
    assert.ok(await X.writeMode(midi, inp, out, m));
  }
  assert.deepEqual(Object.keys(lp.state.slots).map(Number), [0, 1, 2, 3, 4, 5, 6, 7]);
  out.send(X.msgLayout(X.layoutOfSlot(7)));
  assert.equal((await X.readMode(midi, inp, out, 7, X.NOSLOT)).name, 'Slot 7');
});

test('eight slots: older firmware (four slots) stays put, so lpx64 can tell', async () => {
  const { lp, midi, inp, out } = await connected({ slots: 4 });
  out.send(X.msgLayout(X.layoutOfSlot(3)));
  out.send(X.msgLayout(X.layoutOfSlot(6)));
  const v = await X.askLayoutNow(midi, inp, out);
  assert.notEqual(v, X.layoutOfSlot(6), 'the read-back is not Custom 6');
  assert.equal(X.slotOfLayout(v), 3, 'it still shows Custom 3');
  assert.ok(X.DOC_LAYOUTS.has(v), 'a documented layout: lpx64 does not learn it as Custom 6');
  assert.equal(lp.state.layout, 6);
});

test('note mode: read 15h and 16h, change it, and navigate with octave and transposition only', async () => {
  const { lp, midi, inp, out } = await connected();
  let r = await X.readNoteMode(midi, inp, out);
  assert.equal(r.scale, false);
  assert.deepEqual([r.cfg.scale, r.cfg.oct, r.cfg.trans, r.cfg.ch, r.cfg.width, r.cfg.preset], [false, -1, 0, 0, 5, 0]);
  const c = { ...r.cfg, scale: true, oct: 1, trans: -3, ch: 4, width: 4, preset: 9 };
  midi.send(out, X.noteModeMsg(true)); midi.send(out, X.noteCfgMsg(c)); await sleep(10);
  r = await X.readNoteMode(midi, inp, out);
  assert.deepEqual([r.scale, r.cfg.scale, r.cfg.oct, r.cfg.trans, r.cfg.ch, r.cfg.width, r.cfg.preset], [true, true, 1, -3, 4, 4, 9]);
  midi.send(out, X.noteNavMsg({ ...c, oct: 2, trans: 5 })); await sleep(10);
  r = await X.readNoteMode(midi, inp, out);
  assert.deepEqual([r.cfg.oct, r.cfg.trans, r.cfg.width, r.cfg.preset], [2, 5, 4, 9], 'navigation keeps the rest');
  assert.equal(lp.state.noteCfg[0][0], 0x7f, 'the chromatic settings are separate');
});

test('note mode: no answer gives nulls, not an error', async () => {
  const lp = { onSend: () => {} }, mock = X.createMockTransport({ ports: LINUX, onSend: lp.onSend });
  const midi = new X.MidiCore({ transport: mock }); await midi.connect();
  const inp = X.pickPort(midi.inputs), out = X.pickPort(midi.outputs); midi.listen(inp);
  assert.deepEqual(await X.readNoteMode(midi, inp, out), { scale: null, cfg: null });
});

/* ---- staying connected ---- */

test('poll: backs off after missed answers and recovers by itself', async () => {
  const g = X.makePollGate({ normal: 1500, slow: 5000, maxMiss: 3 });
  let t = 0;
  for (let i = 0; i < 3; i++) { assert.ok(g.due(t)); g.asked(t); g.miss(); t += 1500; }
  assert.ok(g.slowed, 'three misses in a row: slowed down, not stopped');
  assert.equal(g.due(t), false, '1.5 s after the last ask: not yet');
  assert.equal(g.due(t - 1500 + 5000), true, '5 s after the last ask: asks again');
  g.asked(t + 3500); g.miss();
  assert.equal(g.due(t + 4000), false);
  g.hit();                                                   // an answer, or any MIDI from the Launchpad
  assert.equal(g.slowed, false); assert.equal(g.due(t + 4000), true, 'back to every 1.5 s');
  for (let i = 0; i < 5; i++) g.miss();
  g.wake();                                                  // a click in lpx64, a send, the tab shown again
  assert.equal(g.misses, 0); assert.equal(g.due(0), true);

  // against the virtual Launchpad: it stops answering, then answers again; the gate follows
  const { lp, mock, midi, inp, out } = await connected();
  const gate = X.makePollGate({ maxMiss: 3, slow: 50 });
  const silent = (on) => { lp.silent = on; };
  const ask = async () => { gate.asked(Date.now()); try { await X.askLayoutNow(midi, inp, out, 60); gate.hit(); return true; } catch (e) { gate.miss(); return false; } };
  // make the Launchpad deaf by dropping its out port for a while
  const realSend = out.send.bind(out);
  out.send = (d) => { if (!lp.silent) realSend(d); };
  silent(true); for (let i = 0; i < 3; i++) assert.equal(await ask(), false);
  assert.ok(gate.slowed);
  silent(false); await sleep(60);
  assert.ok(gate.due(Date.now()), 'the slow ask comes round');
  assert.equal(await ask(), true); assert.equal(gate.slowed, false, 'recovered without a reconnect');
});

test('rescan: a soft reconnect drops waiting asks and listeners, and works again', async () => {
  const { midi, inp, out } = await connected();
  assert.equal(midi.listeners.size, 1);
  const before = midi.access;
  // an ask that will never be answered (a command the virtual Launchpad ignores)
  const stuck = midi.ask(out, X.sx(0x77), () => null, { timeout: 60000 });
  await sleep(5);
  assert.equal(midi.waiters.size, 1);
  const access = await X.softReconnect(midi);
  await assert.rejects(stuck, /Disconnected/, 'the stuck ask ends at once');
  assert.equal(midi.waiters.size, 0); assert.equal(midi.listeners.size, 0, 'old listeners are gone');
  assert.ok(access && access !== before, 'MIDI access asked for again');
  const inp2 = X.pickPort(midi.inputs), out2 = X.pickPort(midi.outputs); midi.listen(inp2);
  assert.equal(inp2.id, inp.id);
  assert.ok(await X.identify(midi, inp2, out2), 'the Launchpad answers again after the rescan');
});
