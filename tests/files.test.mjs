// Tests saving and opening mode files (/*FILES-START*/…/*FILES-END*/ in src/editor.html) with stand-ins for
// Chrome's file pickers, the page and IndexedDB. Run with: node --test tests/
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';

const html = await readFile(new URL('../src/editor.html', import.meta.url), 'utf8');
const m = html.match(/\/\*FILES-START\*\/([\s\S]*?)\/\*FILES-END\*\//);
if (!m) throw new Error('FILES block not found in src/editor.html');

// A fresh copy of the block per test: its own remembered file, messages, downloads and stored handles.
function load(win = {}) {
  const said = [], clicks = [], stored = {}, inputClicks = [];
  const document = {
    body: { appendChild() {} },
    createElement: () => ({ click() { clicks.push({ name: this.download, href: this.href }); }, remove() {} }),
    getElementById: (id) => ({ click: () => inputClicks.push(id) }),
  };
  const say = (msg, err) => said.push({ msg, err: !!err });
  const idb = (mode, fn) => { fn({ put: (v, k) => { stored[k] = v; } }); return Promise.resolve(); };
  const X = new Function('window', 'document', 'say', 'idb',
    `${m[1]}\nreturn { saveSyxFile, openSyxFile, get syxHandle(){ return syxHandle; } };`)(win, document, say, idb);
  return { X, said, clicks, stored, inputClicks };
}
const abort = () => Object.assign(new Error('The user aborted a request.'), { name: 'AbortError' });
const bytes = new Uint8Array([0xf0, 0x00, 0x20, 0x29, 0xf7]);

function fakeFile(name) {
  const written = [], h = { name, closed: false, written,
    async createWritable() { return { write: async (b) => written.push(b), close: async () => { h.closed = true; }, abort: async () => {} }; },
    async getFile() { return { name }; } };
  return h;
}

test('save: with showSaveFilePicker the bytes are written to the chosen file and the folder is remembered', async () => {
  const calls = [], file = fakeFile('3-Drums.syx');
  const { X, said, clicks, stored } = load({ showSaveFilePicker: async (o) => { calls.push(o); return file; } });
  assert.equal(await X.saveSyxFile(bytes, '3-Drums.syx'), '3-Drums.syx');
  assert.equal(calls[0].id, 'lpx64-syx');
  assert.equal(calls[0].suggestedName, '3-Drums.syx');
  assert.deepEqual(calls[0].types[0].accept, { 'application/octet-stream': ['.syx'] });
  assert.equal(calls[0].startIn, undefined, 'no startIn before anything was saved');
  assert.deepEqual(file.written, [bytes]);
  assert.ok(file.closed, 'the stream is closed');
  assert.deepEqual(said, [{ msg: 'Saved 3-Drums.syx.', err: false }]);
  assert.equal(clicks.length, 0, 'no download');
  assert.equal(stored.syxHandle, file, 'handle kept in IndexedDB');

  await X.saveSyxFile(bytes, 'LPX modes 2026-12-16.zip');
  assert.equal(calls[1].startIn, file, 'the next save starts in the same folder');
  assert.deepEqual(calls[1].types[0].accept, { 'application/zip': ['.zip'] });
});

test('save: cancelling the dialog returns null, says nothing and downloads nothing', async () => {
  const { X, said, clicks } = load({ showSaveFilePicker: async () => { throw abort(); } });
  assert.equal(await X.saveSyxFile(bytes, '1-Mode.syx'), null);
  assert.deepEqual(said, []);
  assert.equal(clicks.length, 0);
});

test('save: without showSaveFilePicker (file://, other browsers) the file is downloaded', async () => {
  const { X, said, clicks } = load({});
  assert.equal(await X.saveSyxFile(bytes, '2-Bass.syx'), '2-Bass.syx');
  assert.equal(clicks.length, 1);
  assert.equal(clicks[0].name, '2-Bass.syx');
  assert.match(clicks[0].href, /^blob:/);
  assert.deepEqual(said, [{ msg: 'Saved 2-Bass.syx.', err: false }]);
});

test('save: a picker that is not allowed (not a cancel) falls back to a download', async () => {
  const { X, clicks } = load({ showSaveFilePicker: async () => { throw Object.assign(new Error('blocked'), { name: 'SecurityError' }); } });
  assert.equal(await X.saveSyxFile(bytes, '4-Keys.syx'), '4-Keys.syx');
  assert.equal(clicks.length, 1);
});

test('save: a remembered file that is gone is dropped, and the picker opens without it', async () => {
  const first = fakeFile('1-A.syx'), second = fakeFile('1-A.syx'), calls = [];
  let n = 0;
  const { X } = load({ showSaveFilePicker: async (o) => { calls.push(o); n++;
    if (n === 1) return first; if (n === 2) throw Object.assign(new Error('gone'), { name: 'NotFoundError' }); return second; } });
  await X.saveSyxFile(bytes, '1-A.syx');
  assert.equal(await X.saveSyxFile(bytes, '1-A.syx'), '1-A.syx');
  assert.equal(calls[1].startIn, first);
  assert.equal(calls[2].startIn, undefined);
  assert.deepEqual(second.written, [bytes]);
});

test('open: showOpenFilePicker shares the id, returns the files and sets the folder for the next save', async () => {
  const opened = fakeFile('5-Lead.syx'), saved = fakeFile('5-Lead.syx'), calls = [];
  const { X, inputClicks } = load({
    showOpenFilePicker: async (o) => { calls.push(o); return [opened]; },
    showSaveFilePicker: async (o) => { calls.push(o); return saved; },
  });
  const files = await X.openSyxFile();
  assert.deepEqual(files.map((f) => f.name), ['5-Lead.syx']);
  assert.equal(calls[0].id, 'lpx64-syx');
  assert.ok(calls[0].types[0].accept['application/octet-stream'].includes('.syx'));
  assert.equal(inputClicks.length, 0);
  await X.saveSyxFile(bytes, '5-Lead.syx');
  assert.equal(calls[1].id, 'lpx64-syx');
  assert.equal(calls[1].startIn, opened);
});

test('open: cancel returns no files; without the picker the file input opens', async () => {
  const a = load({ showOpenFilePicker: async () => { throw abort(); } });
  assert.deepEqual(await a.X.openSyxFile(), []);
  assert.equal(a.inputClicks.length, 0);
  const b = load({});
  assert.equal(await b.X.openSyxFile(), null);
  assert.deepEqual(b.inputClicks, ['fSyx']);
});
