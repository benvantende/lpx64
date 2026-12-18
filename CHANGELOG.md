# Changelog

## Unreleased: v2.1, Note mode, library and editing (December 2026)

**Send mode to LPX** (v2's write with `7F`) is confirmed working on the hardware.

Saving, in three clear places:

- **Library (in this browser):** the set's name shows above the mode list.
  - **Save set** keeps the eight modes under that name, and asks for one the first time.
  - **Save as…** saves a copy under a new name.
  - **Save mode** keeps the selected mode on its own, to reuse in any set.
  - **Library…** opens or deletes saved sets and modes.
  - The modes are kept in IndexedDB. The storage layer (`makeLibrary`) is written so xl3mode can take it over.
- **Files:** **Open / Import (.syx or .zip)**, **Export mode (.syx)** and **Export set (.zip)**.
- **Launchpad X:** **Send mode to LPX** and **Send set to LPX** (were Send mode / Send all; "Send", so "Save" only ever means the library). **Undo send** is unchanged.
- A mode counts as edited until it is saved in the library or exported. Revert mode goes back to the version last opened or saved.

Note mode:

- The Launchpad's own Note mode can now be edited: chromatic or scale layout, root, octave, one of the 16 scales, overlap (Sequential or 2–5 fingers) and MIDI channel. It uses commands `15h`/`16h` from Novation's Programmer's Reference.
  - lpx64 reads it when the Launchpad connects and sends every change at once.
  - While Note mode is shown in both places, lpx64 keeps up with the Launchpad.
- The grid shows the real layout, with the root in purple and the scale in blue.
- **Sound preview** (the note button above the pads): clicking a pad, or playing one on the Launchpad (held as long as the pad), plays its note in the browser (Web Audio). It is off by default. The sound is a warm analog-style pluck:
  - two detuned saws and a sub, through a filter that opens and closes;
  - a soft reverb.

Editing:

- **Up / Down / Left / Right** above the pads work:
  - In Note mode they move it by an octave or a semitone, as on the Launchpad.
  - In a Custom mode they transpose every note pad, within 0–127 and as one undo step. When the Launchpad shows that mode, it gets the transposed mode a moment later, so both play the same notes.
  - They work only where the Launchpad's own arrows do: the mode's arrow settings decide. Drum racks (the drum and hybrid starters) have them off.
  - When the Launchpad's own arrows shift a Custom mode (CC 91–94, if it sends them), the notes on screen follow.
  - New checkboxes per mode turn the Launchpad's arrow buttons on or off (settings pairs `07` and `04`).
- The round button of the Custom mode shown (V1–V8 on the right) lights up as on the Launchpad: a teal edge with a soft glow outside.
- **Rename in place:** the mode name above the pads is plain text, 16 characters wide. Double-click it, hold it, or press Enter on it to rename, and nothing moves. Mode names in the list rename the same way.
- **Channel chip** (`CH 01`, `GLB`): click it to choose 1–16 or Global, or turn the mouse wheel over it. It replaces both the channel list in the side panel and Move to channel. A burst of turning is one undo step.
- **Compact number fields:**
  - Note and its name, channel and Vel on one row.
  - CC with On / Off, or Max / Min.
- **More starters:**
  - Scale grid, in fourths, with a root, a scale and the notes outside it dim, off or left out.
  - 8 horizontal faders.
  - Drum banks on the left with 4 faders on the right.
- **All with this colour:** next to *Used in this mode*. When it's on, a new colour goes to every pad and fader that has the selected one's colour, as one undo step.
- **Note names as on the MPC:** note 60 is now C4 (was C3, as in Components and Ableton), so every name reads one octave higher; the notes themselves don't change.
- **Repaired read-backs.** Modes read back from the Launchpad came with their settings zeroed or garbled (pressed colour off, arrow buttons off, odd values; layout record `21 00`). Sent back, the pads no longer lit when played (nor the other pads with the same note), and the arrows did nothing. Such modes, and any mode whose pressed colour is off, now get Novation's own settings as they come in (from a file, the library, the saved session or a read), with a message saying so; send them again.
- **Top row like the Launchpad:** H1–H4 show triangles; Up / Down are edge-lit blue and Left / Right violet when the mode allows them, the mode shown (Note or Custom) teal, Session and the other mode button a soft white edge.
- **Load MPC project** and its two buttons (latest project, projects folder) are removed from the top bar. Drop an `.xpj` or `.xmm` file on the page instead; the OP-Z and Minilogue XD maps stay.
- Anything done in the editor counts as activity. Auto sleep waits again, and sleeping lights come back on quietly.

## v2: protocol fixes and editing (December 2026)

Sending to the Launchpad X:

- **Send mode now writes the way Novation Components and ncc do:** lpx64 switches the Launchpad to the slot, checks with the layout read-back that it is there, and sends the mode with `7F` ("the Custom mode shown now"). v1 put the slot number in the message, and on the hardware the slots kept their factory modes. If the Launchpad doesn't switch, lpx64 asks you to select the slot by hand (or skip it) instead of writing into the wrong mode.
- **Eight Custom modes** (Launchpad X firmware 2.0): the mode list, Open, `.zip` sets, Save all, Read all, Send all and the saved session all have Custom 1–8. Older sets of four get Custom 5–8 as new plain modes. Custom 5–8 use layout `08`–`0B` (a guess; lpx64 learns the real number when you select the slot by hand). **Eight Custom slots** in the gear panel switches Read all and Send all to 1–4 for older firmware.
- Read slot tries the slot number, then `7F` after selecting the slot. Any answer the Launchpad sends to a write is shown in the message.
- Gear panel: **Custom slots & diagnostics**, with **Copy SysEx trace** (every SysEx message, the firmware, ports, last layout read-back and learned layouts), and **Write with the slot number** (v1's way, for experiments only).

Record bytes, now as ncc (an open-source Components replacement) writes them; see `docs/protocol-notes.md`:

- Toggle is bit `20` of the channel byte; aftertouch bit `10` (note pads) is a separate checkbox. "Trigger" is a CC toggle with the same on and off value (v1 wrote `20` as "Trigger").
- Program change: the program is in bytes 7 and 8 (was byte 6).
- Fixed velocity sets flag `04` in byte 4; channel **Global** (the Launchpad's own channel, flag `40`, shown as `GLB`).
- **Colour when pressed** is one colour for the whole mode (settings pairs `00`/`01`), no longer the per-pad byte 2.

Editing:

- **Undo / redo** per mode (up to 50 steps): Ctrl+Z, Ctrl+Shift+Z or Ctrl+Y, and two buttons in the mode toolbar. Every edit counts: pad and fader settings, several at once, Fill sequential, paste, Delete, Clear, starter layouts, Move to channel, the name and Revert mode.
- **Fill sequential:** with 2 or more Note or CC pads selected, give them rising (or falling) numbers from Start by Step, left to right top-down or bottom-up, top to bottom, or by 4×4 bank (as a drum rack). Numbers stop at 0 and 127.
- **Keyboard:** arrow keys move the selection (one step crosses a whole fader), Shift+arrows select a rectangle, Ctrl+C / Ctrl+V copy and paste a pad or fader, Delete / Backspace set the selection to Off.
- **Used in this mode:** a row of the colours the mode already uses, above the palette.
- "Colour (pad unlit)" is now **Pad colour**.

Fixes and polish:

- The mode toolbar stays on one row at 1200 px (shorter "Starter…" and "Channel…", narrower name field).
- Faders 7 and 8 of the "8 vertical faders" starter are orange (palette 9) instead of nearly black (palette 1).
- Live CCs and notes from the Launchpad update only the pads and faders they concern, in place: a fader sweep is smooth and an open tooltip stays.
- Full screen is removed.
- Long jobs (Read all, Send all) show a thin progress bar in the message bar.

## Unreleased: first version (December 2026)

- Single-file editor `lpx64.html`, built from `src/editor.html`, plus an installable web app (`tools/build-site.mjs`). Modelled on xl3mode.
- Four Custom modes and a Note mode preview. 8×8 pad grid in the Novation palette, with note names or `CC07·CH05`.
- Select with click, Shift-click or drag. Edit message (Note, CC, Program change, faders), channel, behaviour, velocity, values and colours (full 128-colour palette).
- Vertical and horizontal faders, unipolar and bipolar, drawn as strips with their live value and MPC target.
- Starter layouts: drum rack, chromatic keys, 8 vertical faders. Also Move to channel, Revert, Move up/down and Clear mode.
- Opens and saves Components `.syx` files and `.zip` sets, byte for byte. Shared file picker (`lpx64-syx`) that remembers its folder.
- MPC project (`.xpj`) and MIDI Learn map (`.xmm`) lookup, OP-Z (channels 1–8) and Minilogue XD (channel 9) maps; sends the project's values to the Launchpad.
- Web MIDI: picks the Launchpad X's MIDI port on Linux, ChromeOS and Windows. Device Inquiry, Follow mode (layout `00`), Send mode, Send all, Undo send. Read slot / Read all if the Launchpad answers.
- Gear panel: MIDI ports, Follow mode, Auto sleep, and the Launchpad's LED brightness, LED feedback, velocity curve, aftertouch and fader velocity (read on connect, sent on change).
- Sleep / Wake and Auto sleep (5 minutes), Full screen.
- Logo mark: a 5 × 5 pad grid with an X of lit pads in the brand colour (was the template placeholder); app icons and favicon made from it.
- The installed web app and its window are named just "lpx64" (manifest name and page title).
- Tests: codec, files, MIDI against a virtual Launchpad X, MPC / OP-Z / Minilogue lookups.
