# Notes for Claude

Context for working on this repository. The user-facing text is in `README.md`. What is known about the Launchpad X protocol, and how sure each point is, is in `docs/protocol-notes.md`: read it before changing behaviour.

## What this is

A single-file, dependency-free browser editor (`lpx64.html`) for the eight Custom Modes (firmware 2.0; four before) and the hardware settings of a Novation Launchpad X, used with an Akai MPC. It is a standalone setup editor and librarian: make and edit modes, send them to the Launchpad, disconnect. It is modelled on the owner's xl3mode (Launch Control XL 3 editor): the same layout, house style, file handling and shared MIDI core, but none of xl3mode's live-companion parts (no MPC project, MIDI Learn map, OP-Z or Minilogue lookups, no sending CC values: removed 2026-12-19, keep them out). The owner runs it in Chrome on a Chromebook (default window about 1200 px wide) and on a Linux PC.

## Working on the code

- Edit `src/editor.html`. Never edit `lpx64.html` by hand: it is built by `node tools/build.mjs`. Every build stamps `version YYYY-MM-DD HH:MM` into the info icon's tooltip and fills `<meta name="app-version">`.
- Web app: `node tools/build-site.mjs` builds `site/` (index.html, manifest.webmanifest, icons, brand/logo-mark.svg, `sw.js` named after the build, `.nojekyll`). `./serve.sh` builds it and serves it on http://localhost:8309. `site/` is not committed: GitHub Pages builds it with `.github/workflows/pages.yml` on every push to main (https://benvantende.github.io/lpx64/).
- Tests: `node --test` (Node 18+, no packages). `tests/load.mjs` loads the parts below out of `src/editor.html`.
- The code between `/*CORE-START*/` and `/*CORE-END*/` (codec, starters, palette and the Mode map's `modeMapSVG`, Launchpad SysEx helpers) and between `/*MIDI-START*/` and `/*MIDI-END*/` (port choice, slot and settings traffic) must stay free of the page (`document`, `window`). `/*FILES-START*/…/*FILES-END*/` uses only `window`, `document`, `say` and `idb`.
- `<script id="icons">` (Lucide) and `<script id="midi-core">` are copied in by `sync-icons.sh` and `sync-midi.sh` in the owner's Claude folder: never edit them here. A new icon goes into the master first.
- The owner's personal build, with his own Components files built in as the example set: `div/build-my-lpx64.sh` in the project folder (outside this repo), which makes `div/my-lpx64.html`. The sync scripts run it after a sync. His Custom modes never go into this repository.
- No frameworks, no npm packages, no external scripts. The only external resource is the Google Fonts stylesheet, with system fonts as fallback.
- Check the layout at 1200 px wide (about 1185 px of page): no sideways scrolling, and the mode toolbar on one line.

## Testing without the Launchpad

There is no hardware here. `tests/midi.test.mjs` has a virtual Launchpad X: it answers the Device Inquiry, layout (`00`), settings (`04 08 0A 0B 0D`), Note mode (`15`, `16`), and writes and reads of custom modes with `7F` into the Custom mode it shows (slot numbers in the message are ignored, as on the hardware); `slots: 4` makes it an older one without Custom 5–8. In headless Chrome, replace `navigator.requestMIDIAccess` before clicking Connect with a fake that does the same, with ports named like "Launchpad X LPX MIDI In/Out" and "… DAW …". Real behaviour can differ: say so, and ask the owner to check it on the hardware (the list is at the end of `docs/protocol-notes.md`).

## Conventions the owner has asked for

- Brand: logo mark + word mark **lpx64** ("64" in the brand colour `#e0843a`, Montserrat), then "Launchpad X Mode Editor" as tagline, top left. Tooltip edge colour `--tip: #ffbf35`.
- Say "mode", not "page". A set always has exactly eight Custom modes (`NSLOTS`), plus Note mode (the Launchpad's own, edited live with `15`/`16`); "Eight Custom slots" off makes Read all / Send set to LPX use 1–4. There is "Clear mode", no "Remove".
- Every edit of a mode calls `snap(p)` first (undo / redo, `makeHistory`), once per user action. A mouse-wheel burst is one step (`snapWheel`).
- Three kinds of saving, with their own words:
  - **Save** = the browser's library (IndexedDB "lpx64" version 2, stores `sets` and `modes`, through `makeLibrary(store)`, which is page-free and tested with a Map).
  - **Export / Open / Import** = files.
  - **Send … to LPX** = the hardware. Never "Save" for the hardware: the owner found two kinds of Save confusing.
  - `p.dirty` means "not saved yet" (by Save set or by an export). `p.orig` is what Revert mode goes back to: the version last opened or saved in the library.
- The set name is a sidebar header (`.setname`: SET label + name; `renameSet` renames a saved set in the library, or saves a new one). The mode name is a bold title on its own line above the toolbar (`.mtitle`: "1 · name"; `.mname`, 17ch wide). It is renamed in place with `inlineEdit` (double-click, hold for `HOLD_MS`, or Enter / F2), and the field has the same size, so nothing moves.
- The arrows above the pads follow the mode's own arrow settings (`navAllowed`, pairs 07/04); drum racks have them off. When the Launchpad shows the mode, a transposition is sent to it (`queueFollowSend`). There is no chord preview (removed at the owner's request).
- The side panel has two tabs: **Widgets** (`WIDGETS`, `footprint`, `stampWidget` in CORE; placing by click or drag with the dashed `#fpbox` preview) and **Edit**. Placed blocks are remembered per mode in `blocksOf`, kept in the session (`w` per page) and in library records (optional `widgets`), never in the `.syx` bytes (except scale keyboards, see below). `widgetGroups(p, blocks)` in CORE gives the outlines on the grid (`.wbox`, `drawGroups`): faders from records 64–71, stored blocks while every pad still sends, and recognised 4×4 drum grids / 8×2 piano rows (`detectBlocks`); `placeBlock` updates the list after a placement, `starterBlocks` after a starter. A first click selects a whole widget (`pickWidget`, `wsel`, `wholeSel`; a recognised one becomes a stored block so `blockBox` works), a click inside it, Alt-click or double-click one pad. Pads show their note / CC / channel text by default (the owner's choice); **Labels** off (`labelsOn`, in the session) gives clean colour squares. There is no Custom Keystroke widget (the owner's choice); unknown record types (above 3) are shown as `OTHER_TYPE` and kept byte for byte. The On colour is the swatch below the grid (`renderGridbar`, `colPop`). Note pads are edited as note + octave (`noteOf` / `splitNote`, octaves −1 to 9).
- Anything done in the page counts as activity (`activity()`): Auto sleep waits again, and sleeping lights wake.
- Captions read `CC07·CH05` (no spaces, two digits); notes read `C4` for note 60 by default (60 = C4, as on the MPC, the owner's choice); the setting *Note names: 60 = C3* switches to Novation's names. Pads are numbered 1–64: 1 bottom left, left to right and up, 64 top right (`padNo`, the owner's choice, not Novation's 11–88). The round buttons: H1–H8 on top, V1–V8 on the right (top to bottom).
- Anything that replaces the whole set asks first, with Cancel as the default.
- Icon-only buttons get a `title` and an `aria-label`. Titles show in the page's own tooltip card, never the browser's. No emoji or Unicode symbols as icons.
- Messages go to `#status` with the calm gold glow (errors soft red).
- **Mode map** (`Mode map…` in the header, `#mapDlg`): `modeMapSVG(items, {theme, set, noteName})` in CORE draws one mode as a card or several as an overview sheet, only from the mode's own bytes (no labels of its own: the owner asked for none). The page turns it into SVG and PNG (canvas at 2×) downloads, and prints it through `#printArea` with `body.printmap` and `@media print`. A PNG can't use the web fonts (an SVG drawn as an image loads none), so pad text must still fit in a wider fallback font.
- Every change also updates `README.md` where it describes it, `CHANGELOG.md`, and `docs/protocol-notes.md` when it touches the protocol.

## Known facts and open points

- Custom mode files: one SysEx message. 72 records (64 pads from the top left, 8 fader slots). The codec keeps every byte it doesn't edit; the owner's Components files round-trip byte for byte (`tests/core.test.mjs` checks them when `../div/sample-syx` exists).
- v1's write (slot number in the message) did not land on the hardware. v2 writes with `7F` after selecting the slot, as Components and ncc do. Record bytes and settings pairs now follow ncc (github.com/taylordotfish/ncc).
- Send mode (the v2 write with `7F`) is confirmed on the hardware by the owner (2026-12-18).
- Note mode `15`/`16` is from the Programmer's Reference.
  - The preset order follows the User Guide's picture (Natural minor first), but the Reference's example calls preset 0 Major: to check.
  - Octave 0 starts on note 36 (`NOTE_OCT0`): found on the hardware (48 was off by an octave). Sequential = width 8 is a guess.
  - Note names follow the setting `S.c3names` (gear panel, default off = 60 = C4 as on the MPC): `noteName`, `octShift`, `MIDC`. Notes never change with it.
  - Confirmed by the owner's trace (2026-12-18): Device Inquiry `03 01` (not `13 01`); `16` is answered in 25 bytes with scale type 1 and eleven scale bytes, matched to the presets by `decodeScaleDef` / `matchPreset` (flags or steps: still to see in full). `NM.fmt` remembers that form so scales are sent back the same way. The trace keeps 32 bytes per message through a page wrapper around `midi.note` (the shared MidiCore keeps 14; never edit it here).
  - Arrow CCs 91–94 from the Launchpad outside Programmer mode are not confirmed. The owner reports that the editor and the Launchpad didn't follow each other's arrows (2026-12-18): Note mode now sends the full `16` message, and a Custom mode is sent after a transposition; to check again.
- Confirmed on hardware (2026-12-30): Custom 5–8 (layouts `08`–`0B`, reading and sending). Reading takes the layout number, never the slot number.
- Not confirmed on hardware: fixed velocity, Sleep (`09`), and the port names on each system. See the protocol notes.
- Read-backs from the Launchpad come with broken settings pairs (`21 00`, pressed colour 0, arrows off): `repairSettings` gives them Novation's settings on every way in (`repaired()` in `mk`, `tryRead`, session, library). The top row is drawn as on the hardware: arrows edge-lit blue / violet, the current mode teal.
- The connection light (`#bLight`) disconnects and connects: `disconnect()` stops the poll and timers, drops every ask and closes the ports, so Components can have the Launchpad. `lpx64-disconnected` in localStorage keeps the web app from connecting by itself (`isOff`) until the next connect.
- The Scale Keyboard widget is one row (8×1), root to root, as in Components (owner, 2026-12-30). A scale of fewer than 7 notes stops at the next root, the last pads are Off: the same in Components (its export TEST B).
- Scale keyboards live in the mode's bytes too (record `21`, group `09 <pad> <scale>`): `scaleGroups` reads them, `syncScales` writes them after every edit (`touch()` calls `syncBlocks`). The pads decide; a new kind of edit must go through `touch()` or call `syncBlocks(p)`.
- Following the Launchpad: the layout poll goes through `makePollGate` (MIDI region, tested): it slows to 5 s after 3 misses and never stops; `pollGate.hit()` on any input, `wake()` on clicks, sends and the tab coming back. **Rescan** (the Connect button once connected) is `softReconnect`: `midi.disconnect()` + a new access, `busy` reset, ports bound again, `hello()`.
- Pressed pads light on the Launchpad only with its Internal LED feedback on (0Ah); the owner's had it off (2026-12-18), which was why the On colour never showed. A red "Pads don't light: turn on" button below the grid appears when `HW.fbInt` is read as off. Clicked pads in lpx64 are sent to the Launchpad (`pressOnLpx`, needs External LED feedback).
- Live keys: a fixed-channel note pad is `ch:num`, a GLB pad `g:num` (`padKey`); incoming MIDI sets both `ch:num` and `g:num` (`liveKeys`), so GLB pads light from any channel. CC pads and faders use `cch:num` / `cg:num` (`liveKeys(ch, n, true)` for CCs): with one shared key, a fader sending CC 7 made the G-1 pads (note 7) flash (owner, 2026-12-19). **Copy MIDI trace** lists the last 80 channel messages too (`chanLog`), with their port. `repairSettings` also adds any missing settings pair from `TAIL` (the owner's Components files have them all).
- Note mode: the 11 scale bytes are flags for semitones 1–11 (confirmed, owner's trace 2026-12-18). Writing `15` (Chromatic / Scale) is confirmed on the hardware (owner, 2026-12-18); `16` changes are still to see. The Launchpad's Note mode pad colours are fixed in its firmware. Session (`00 00`) can't be selected outside DAW mode: the Launchpad answers with the layout it keeps.
- Note mode has no colour settings (removed at the owner's request): the Launchpad's Note mode colours are fixed in its firmware. On screen: root `COL_ROOT`, scale `COL_SCALE`, pressed `NM_ON` (green, also the velocity of pads clicked in lpx64, `noteOnLpx`). Note mode has nothing below the grid: it is a live preview, and the panel's changes go to the Launchpad at once.
- Never commit or push without the owner's yes.
