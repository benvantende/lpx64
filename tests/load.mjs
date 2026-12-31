// Loads the parts of src/editor.html that don't touch the page, so the tests run them under Node as they are:
// <script id="midi-core">, /*CORE-START*/…/*CORE-END*/ and /*MIDI-START*/…/*MIDI-END*/.
import { readFile } from 'node:fs/promises';

export const html = await readFile(new URL('../src/editor.html', import.meta.url), 'utf8');
const part = (re, what) => { const m = html.match(re); if (!m) throw new Error(`${what} not found in src/editor.html`); return m[1]; };
const midiCore = part(/<script id="midi-core">\n([\s\S]*?)\n<\/script>/, '<script id="midi-core">');
const core = part(/\/\*CORE-START\*\/([\s\S]*?)\/\*CORE-END\*\//, 'CORE');
const midiPart = part(/\/\*MIDI-START\*\/([\s\S]*?)\/\*MIDI-END\*\//, 'MIDI');

const names = `MidiCore, createPacer, createMockTransport,
  PRE, CM, HEAD, WRITE, READ, REPLY, ACK, PART, NOSLOT, PADS, NCTL, isFader, parseSyx, emitSyx, findCtl, ctl, setB, view, newPayload,
  TOGGLE, AFTERTOUCH, GLOBAL, FIXVEL, setNum, setChannel, setBit, activeColour, setActiveColour,
  NSLOTS, fitSlots, SCALES, inScale, replaceColour, noteRange, transposeNotes, modeArrows, setModeArrows, isReadBack, repairSettings, padKey, liveKeys, OCT_LO, OCT_HI, noteOf, splitNote, WIDGETS, footprint, freeCC, widgetRecords, stampWidget, ARROW_CC,
  COL_ROOT, COL_SCALE, COL_DIM, SEQ_WIDTH, seqWidth, isSeq, keepSeq, NOTE_OCT0, s7, u7, decodeScaleDef, encodeScaleDef, matchPreset, defaultNoteCfg, noteModeMsg, noteCfgMsg, noteNavMsg, parseNoteMode, parseNoteCfg, scaleIv, noteBase, noteGrid,
  LIB_V, libName, setRecord, modeRecord, checkRecord, makeLibrary, readNoteMode, FILL_DIRS, seqOrder, seqValues, eqBytes, makeHistory, gridAt, navStep, DOC_LAYOUTS,
  vertical, setVertical, faderPads, activeFaders, covered, padNo, signature, offMode, blankMode, STARTERS, applyStarter, makeZip, readZip,
  PAL, palRgb, modeUsed, modeMapSVG, OTHER_TYPE, padWidgetName, widgetLabel, faderGroups, keepBlocks, detectBlocks, layoutGroups, scaleAt, scaleGroups, syncScales, widgetGroups, placeBlock, starterBlocks, defaultSettings, normSettings,
  sx, isLpx, INQUIRY, parseInquiry, LAYOUT, layoutOfSlot, slotOfLayout, msgLayout, askLayout, parseLayout,
  HWCMD, defaultHw, hwSet, hwAsk, hwReply, sleepMsg, hex,
  portRank, pickPort, fromLpx, identify, askLayoutNow, readSetting, readHardware, readMode, writeMode, makePollGate, softReconnect`;
// offMode (every pad and fader off) is a test fixture only: the page itself has no use for it.
const fixtures = 'const offMode = (n) => shell("Custom " + n, () => null, false);';
export const X = new Function(`${midiCore}\n${core}\n${fixtures}\n${midiPart}\nreturn { ${names} };`)();

// A mode file in the shape Novation Components saves (header, name, 21 record, 72 records, settings pairs).
export function componentsFile({ name = 'Test', slot = 0x7f, cmd = 0x45, rec21 = [0x00], pairs = [[0, 0x15], [1, 0x15], [2, 0], [6, 0], [7, 0], [8, 0], [5, 0], [4, 0x42]], ctl = () => [] } = {}) {
  const o = [0xf0, 0x00, 0x20, 0x29, 0x02, 0x0c, 0x20, 0x00, cmd, 0x40, slot, 0x20, name.length, ...[...name].map((c) => c.charCodeAt(0)), 0x21, rec21.length, ...rec21];
  for (let id = 0; id < 72; id++) { const p = ctl(id); o.push(0x40 + p.length, id, ...p); }
  for (const [k, v] of pairs) o.push(k, v);
  o.push(0xf7);
  return Uint8Array.from(o);
}
