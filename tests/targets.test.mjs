// What a CC drives: MPC project (.xpj) > MIDI Learn map (.xmm) Q-Link > OP-Z > Minilogue XD (CORE in src/editor.html).
// Run with: node --test tests/
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { X } from './load.mjs';

// A tiny MPC project: CC 7 on channel 1 drives the volume of track "Bass"; Q-Link 3 drives its pan.
const project = {
  tracks: [{ name: 'Bass', program: {} }],
  midiLearnSettings: { controls: [
    { mapping: { channel: 1, data1: 7 }, control: { name: 'Bass (Volume)', controlValue: 0.5, targetData: [{ track: 'Bass', parameter: 7 }] } },
    { mapping: { channel: 0, data1: 9 }, control: { name: 'not learned', targetData: [{ track: 'Bass', parameter: 7 }] } },
  ] },
  qlinkMode: 'Project',
  qlinkProjectModeAssignments: { controlGroupData: [null, null, { controlValue: 0.25, targetData: [{ track: 'Bass', parameter: 10 }] }] },
};
const xmm = X.parseXmm(`<pairing Target_control="26" Mapping_type="2" Mapping_channel="5" Mapping_data1="3"/>
<pairing>Target_control="26" Mapping_type="2" Mapping_channel="5" Mapping_data1="3"</pairing>
<pairing>Target_control="120" Mapping_type="2" Mapping_channel="0" Mapping_data1="1"</pairing>
<pairing>Target_control="24" Mapping_type="2" Mapping_channel="9" Mapping_data1="43"</pairing>`);

test('MPC project: MIDI Learn targets with their saved values, not-learned entries left out', () => {
  const t = X.projectTargets(project);
  assert.deepEqual(Object.keys(t), ['1:7']);
  assert.equal(t['1:7'][0].s, 'Bass · Volume');
  assert.equal(t['1:7'][0].v, 0.5);
  const q = X.projectQLinks(project);
  assert.equal(X.qlinkText(3, q), 'Q-Link 3 · Project bank 1: Bass · Pan — 32');
});

test('.xmm: Q-Links 1–16 from learned pairings; the most assignments wins unless the active one is named', () => {
  assert.deepEqual(xmm.qlinks, { '5:3': 3, '9:43': 1 });
  assert.equal(xmm.assigned, 2);
  const a = { name: 'a.xmm', xmm: { qlinks: {}, assigned: 1 }, lastModified: 2 }, b = { name: 'b.xmm', xmm: { qlinks: {}, assigned: 5 }, lastModified: 1 };
  assert.equal(X.chooseXmm([a, b], '').name, 'b.xmm');
  assert.equal(X.chooseXmm([a, b], 'a.xmm').name, 'a.xmm');
  assert.equal(X.chooseXmm([{ name: 'c', xmm: { qlinks: {}, assigned: 0 } }], ''), null);
});

test('built-in maps: OP-Z on channels 1–8 (CC 1–18), Minilogue XD on channel 9', () => {
  assert.equal(X.opzLabel(1, 3), 'OP-Z Kick (Ch 1) · Filter Cutoff');
  assert.equal(X.opzLabel(4, 18), 'OP-Z Sample (Ch 4) · Note Style');
  assert.equal(X.opzLabel(8, 16), 'OP-Z Chord (Ch 8) · Level');
  assert.equal(X.opzLabel(9, 3), null);
  assert.equal(X.opzLabel(5, 19), null);
  assert.equal(X.xdLabel(9, 43), 'Minilogue XD (Ch 9) · Cutoff');
  assert.equal(X.xdLabel(8, 43), null);
});

test('lookup priority: MPC project > .xmm Q-Link > OP-Z > Minilogue XD', () => {
  const targets = X.projectTargets(project), q = X.projectQLinks(project);
  assert.equal(X.ccTarget(targets, 1, 7, xmm.qlinks, q).from, 'mpc');
  assert.equal(X.ccTarget({ '5:3': [{ s: 'x', v: 0 }] }, 5, 3, xmm.qlinks, q).from, 'mpc', 'the project beats the map');
  assert.equal(X.ccTarget(targets, 5, 3, xmm.qlinks, q).from, 'qlink', 'the map beats the OP-Z');
  assert.equal(X.ccTarget(targets, 5, 4, xmm.qlinks, q).from, 'opz');
  assert.equal(X.ccTarget(targets, 9, 43, xmm.qlinks, q).from, 'qlink', 'the map beats the Minilogue XD');
  assert.equal(X.ccTarget(targets, 9, 44, {}, null).from, 'xd');
  assert.equal(X.ccTarget(targets, 12, 44, xmm.qlinks, q), null);
});

test('settings: defaults, and damaged values fall back', () => {
  assert.deepEqual(X.normSettings({ follow: false, autoSleep: 'yes', slots8: false }), { v: 1, follow: false, autoSleep: true, slots8: false, slotByte: false, c3names: false, nmOn: 0x15, nmRoot: 53, nmScale: 37, nmOut: 0 });
  assert.deepEqual(X.normSettings(null), X.defaultSettings());
});
