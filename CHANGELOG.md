# Changelog

## v2.3 (31 December 2026)

- **Message bar on or off:** the speech bubble next to Sleep shows or hides the bar with messages. The button is lit while the bar is shown, and lpx64 remembers your choice. With the bar hidden, problems (red) still show, until the next message. There is also less space around the bar.
- **The Launchpad on screen looks like the real one:** a square black controller, square pads and buttons, the tilted square in the middle, the lpx64 word mark in greys in the top right corner, and pads lit from behind (a bright middle, a milky edge). Off pads are grey rubber. The page behind it is slate grey, so the Launchpad and the coloured areas stand out.
- **A colour for each area:** Files blue, Launchpad and Read teal, Send orange, Mode Select violet, Library yellow, the mode tools and the side panel green. Each area is a tinted box, most with a name, and its main button is solid. The "not saved" dot is now yellow, like the Library; the "not sent" arrow is orange, like Send. The buttons in the top bar are shorter: **Open / Import**, **Export mode**, **Export set**.
- **Fixed: Sequential in Note mode with a scale.** lpx64 sent 8 for it, but the Launchpad uses the number of notes in the scale, so every row starts an octave higher with the root on the left. The list now follows the scale, and the screen draws exactly the overlap the Launchpad reports.
- **No mode name above the grid any more:** Mode Select already shows it, and the pads move up. Rename a mode in Mode Select: double-click it, hold it, or press F2.
- **Shorter tooltip in Mode Select:** only the number and the name of the mode. The manual explains the marks.
- **Clearer widget cards:** white names and brighter icons on near-black cards. A fader that runs the other way than the mode's faders has a dashed grey card instead of a faded one.
- **Fields and drop-down lists in the house style**, as in 80smaster: our own list instead of the browser's, with "Type to find" in long lists. The mouse wheel changes a list only after you clicked it.
- **Launchpad bar:** Read slot now comes before Read all, a line separates reading from sending, and the buttons are called **Send mode** and **Send set** (was "Send mode to LPX" and "Send set to LPX").
- **"Not sent" arrow in Mode Select:** an orange up arrow beside a mode that differs from what lpx64 last sent to or read from that slot. It goes away when the mode is sent, or when the slot is read. The dot still means "not saved". A slot lpx64 never sent to or read shows no arrow; **Read all** fills that in.

## v2.2.1 (30 December 2026)

- **New Scale Keyboards are pink and cyan (94 and 36), as in Components.** With the old colours (53 and 37) Components showed the row grey, although it did recognise the Scale Keyboard. Saved modes keep their colours; on the Launchpad both light.

## v2.2, widgets (30 December 2026)

- **Read slot and Read all read the right mode.** They asked with the slot number, but the Launchpad expects its layout number (`04`–`0B` for Custom 1–8). So Custom 5–8 came back as Custom 1–4, and Custom 1–4 as other, empty or built-in modes. **Undo send** and the check after sending used the same reading. An answer that belongs to another slot is now refused.
- **Sending no longer skips a mode when only its settings differ** (colour when pressed, arrow buttons, scale of a Scale Keyboard). lpx64 said the slot already held the mode, and nothing was sent. The check after sending now compares the settings too.
- **Scale Keyboards are kept in the `.syx` file, the way Components does it** (record `21`: the pad it starts on and the scale number). One from a Components file opens as a whole block with its root, scale and octave, and one placed in lpx64 is written the same way. The pads decide: when a note in the row is changed so it no longer plays the scale, it becomes loose pads and its entry goes. Other entries in that record are left as they are. A transposed Scale Keyboard now shows its new root.
- **Disconnect:** the connection light (the green dot with "Launchpad X") is a button: click it to disconnect, so Novation Components or another program can use the Launchpad; click it again (or **Connect**) to connect. While disconnected nothing is asked or sent and the MIDI ports are closed. It is remembered: the web app doesn't connect by itself until you connect again.
- **Scale Keyboard is one row, as in Components** (was two): up to 8 notes from the root to the next root, so rows of different octaves line up. A scale with fewer than 7 notes stops at the next root and leaves the last pads Off (the same as a Components export).
- **Fixed: faders shown at maximum when a mode opens.** The Launchpad can't be asked where its faders are, and lpx64 lit all 8 pads until the first value came in, while on the hardware they were at their minimum. A fader whose position isn't known yet is now drawn at rest: at its minimum, or in the middle for a bipolar one. Changing Note mode no longer makes lpx64 forget the fader positions it knows.
- **Fixed: note pads flashing by themselves.** A CC from the Launchpad (a fader moving, CC 7) also lit the pads of the note with the same number (G-1 = note 7), because notes and CCs shared one key; they fade out again, so they kept flashing. A CC now lights only CC pads and faders, and a note only note pads.
- **Copy MIDI trace** also lists the last 80 notes, CCs and pressure messages, sent and received, each with its port (the trace kept SysEx only, so a pad that lit by itself left no clue where its note came from).
- **Widgets on the grid, as in Novation Components:**
  - **Labels:** the pads keep their note, CC and channel text by default. The **Labels** button (tag icon) above the grid turns it off for plain colour squares, as in Components; clicking a pad shows all its values in the Edit tab as before.
  - **Outlines:** each widget has a faint rounded outline. Faders are drawn as their 8 pads in the fader's colour inside one outline (instead of a solid bar); when the Launchpad sends a value, they light up to it (a bipolar fader from the middle).
  - **Hover:** a crisp frame around the whole widget and its name floating on top: *Vertical / Horizontal Unipolar / Bipolar Fader*, *Drum Grid (4×4)*, *Chromatic Keyboard*, *Scale Keyboard*, or for a single pad *MIDI Note*, *CC Button*, *Program Change*.
  - **Selecting:** a click selects the whole widget and keeps it framed (the Edit tab shows the whole-block controls); a click on a pad inside the selected widget, an Alt-click or a double-click picks just that pad. Shift-click and Shift-drag work as before.
  - **Remembered:** widgets placed from the Widgets tab or made by a starter are kept with the mode in the session and in the library (Save set, Save mode), not in the `.syx` file (except Scale Keyboards, see above). A widget is dropped when one of its pads is set to Off or another widget is placed over it.
  - **Recognised in imported files:** faders, 4×4 drum grids (16 notes counting up from the bottom left, one channel) and 8×2 piano rows (white keys from a C, the black keys above) get their outlines too, and their whole-block controls.
  - No Custom Keystroke widget. A pad type lpx64 doesn't know is shown as **Other (kept as is)**, and its bytes are kept exactly.
- **Mode map…** (in the header, beside Export): a desk reference card for when the Launchpad is unplugged, drawn only from the mode itself (no labels of its own).
  - **Current mode:** a large 8×8 card with the set name, slot, mode name and On colour. **Full set overview:** every Custom mode that has pads or faders, on one sheet.
  - Each pad: its palette colour with readable text, note name and number (or CC / PC number), channel (or GLB), pad number, and a **TOG** or **TRG** mark. Faders are strips across their column or row, with CC, channel, range and a dashed centre line when bipolar. The footer names the mode's arrow buttons.
  - **Dark** for a screen or tablet, **Light (print)** for paper: white, crisp outlines, the colour as a band on each pad, so it saves ink. **Download SVG**, **Download PNG** (twice the size) and **Print** (only the map is printed, portrait or landscape to fit). The last choices are remembered.
- **lpx64 is a standalone setup editor and librarian now: everything left over from xl3mode's live companion is gone.**
  - No MPC projects (`.xpj`) or MIDI Learn maps (`.xmm`): no dropping them on the page, no "what this CC drives" in the side panel and hover texts, no white target dots on pads, no project marks on faders, and no sending of project values to the Launchpad.
  - No built-in OP-Z or Minilogue XD maps.
  - lpx64 no longer asks the Launchpad for its Programmer / Live setting (`0Eh`) on connecting: nothing in lpx64 uses it.
  - A saved session from an earlier version still opens; the project details it holds are ignored and dropped at the next save.
  - `tools/build.mjs` keeps `--example` and `--out`; `--project` and `--xmm` are gone, and with them `tests/targets.test.mjs`.
- **Widgets and Edit tabs** in the side panel, as in Novation Components. Widgets: Vertical / Horizontal Unipolar / Bipolar Fader, Chromatic Keyboard (8×2, white keys below, black keys above), Scale Keyboard (8×1, up to 8 notes of the scale, roots in their own colour), Drum Grid (4×4, 16 notes from the bottom left), MIDI Note, CC Button (first free CC from 20) and Program Change. The × in the Edit header goes back to Widgets; clicking a pad opens Edit.
- **Placing:** click a widget and then a pad (its top-left corner; the block is kept on the grid), or drag it onto the grid. A dashed outline shows the footprint while you aim; red when a fader would run the other way than the mode's faders (a Launchpad X mode has one fader direction), and placing is then refused with a message. Esc or a second click on the widget cancels. A placement is one Ctrl+Z step; a fader under a new block is removed. The starters stay as full-grid presets.
- **Block controls:** with a placed keyboard, scale keyboard or drum grid selected, the Edit tab re-lays the whole block: start note (note + octave), or root, scale and octave, and its pad, root and black-key colours. Channel, behaviour and aftertouch apply to all its pads. lpx64 remembers the blocks until the page is closed (a .syx file has no blocks, only pads).
- **Note + octave** instead of a number for note pads (60 = C4), the MIDI number shown beside them; with several pads, changing the note keeps each pad's octave and the other way round.
- **On colour** (the pressed colour of the whole mode) moved from the side panel to a swatch button below the grid, with its own picker.
- **Quick colours:** colour pickers open with 30 swatches (Off, white, each colour family bright and light), with **All 128 colours** one click away; "Used in this mode" and **Apply to all pads with this colour** stay.
- **On colour and arrow buttons go to the Launchpad by themselves** when it shows the mode being edited (as transpositions do); otherwise Send mode to LPX.
- **Launchpad arrow buttons** (Up / Down: octaves, Left / Right: semitones) are whole-mode settings: they sit in **Mode settings** (the sliders button above the grid), so they stay when a pad is removed and don't clutter the grid. Starters set them: on for keys and scales, off for drum racks, faders and Blank grid (also Clear mode). Below the grid only the On colour remains.
- **Remove** at the bottom of the Edit tab sets the selection to Off (as Delete / Backspace).
- **Note mode with the real Launchpad X (from the owner's trace):**
  - The Device Inquiry answer `03 01` is recognised, so the bar shows the firmware again (lpx64 expected `13 01`).
  - The Launchpad answers `16h` in 25 bytes, with its scale as eleven bytes (type 1) even for a preset. lpx64 now matches those eleven bytes to the 16 presets, so the Scale list shows *Major*, *Natural minor*, *Blues* … instead of jumping back to "Custom scale", and after such an answer it sends a chosen scale back in that same form.
  - Octave and transposition are 7-bit signed numbers both ways (`7E` = −2, −1 = `7F`); every byte sent is checked to be 0–127, and the octave list also shows octaves outside −4 to +5 when the Launchpad reports them.
  - Up / Down / Left / Right pressed on the Launchpad in Note mode send no CC; lpx64 keeps reading `15h`/`16h` every 1.5 s while both show Note mode, and now waits 2.5 s after a change made in lpx64 (and drops an answer that was underway) so it doesn't undo it.
  - **Octave offset fixed:** Note mode's octave 0 starts on note 36, not 48. The Launchpad sent every pad 12 semitones lower than lpx64 showed, so a played pad lit the pad an octave down on screen; now the pad you press lights on screen.
  - **Note names setting** in the gear panel: *Note names: 60 = C3* (as Novation and Ableton) or off: 60 = C4 (as on the MPC, the default). Only the names change, never the notes.
  - **Copy MIDI trace** keeps up to 32 bytes of each message (was 14), and adds the Note mode settings.
- **Note and Custom above the grid are clickable:** H6 (Note) opens Note mode and H7 (Custom) the last Custom mode, as in Mode Select; the Launchpad follows.
- **Note mode pads clicked in lpx64 light on the Launchpad** (when it shows Note mode): the note goes out on the Note mode channel, and the note off on release.
- **Note mode is a live preview:** no button below the grid; changes in the Note mode panel go to the Launchpad at once (layout confirmed on the hardware).
- **Blank grid** is the first choice under **Starter…**: every pad off, to build a mode from widgets (the same as Clear mode).
- **Tidier names and sidebar:** the set name is a sidebar header (a small SET label, the name below it; double-click or hold to rename a saved set in the library, or to save a new one). The mode name is a bold title on a slim line of its own above the grid ("1 · name", renamed in place), so a 16-character name never squeezes the toolbar and **Starter…** stays readable. The sidebar's library buttons sit on an even grid under a divider, **New empty set** across the full width.
- **Note mode colours:** pressed pads show green on screen, and pads clicked in lpx64 light green on the Launchpad. There are no colour settings for Note mode: the Launchpad's Note mode pad colours are fixed in its firmware.
- Confirmed on the hardware: Layout (Chromatic / Scale) set in lpx64 reaches the Launchpad. Its Note mode pad colours can't be changed (firmware).
- **Pads play like keys, the same in Custom modes as in Note mode:** a click plays the pad and lights it (and the same notes), and holding the mouse button (or a finger) while moving across the pads plays each one you reach and releases the one you leave, with or without the sound preview. The clicked pad is still the one the Edit tab shows, but without a frame: the white selection frame only shows for several pads (Shift-click, or Shift-drag for a rectangle; plain dragging no longer selects) and after moving with the arrow keys.
- **One press behaviour for every mode:** Note mode and Custom modes now light and fade pressed pads the same way, from one setting (`PRESS`: fade 1.2 s, CC pads lit 0.6 s). A fade no longer stops when the grid is redrawn (Note mode redrew it every 1.5 s, which cut its fades short), and CC pads fade out too instead of going dark at once.
- The connection line says just "Launchpad X", without the firmware number (still in Copy MIDI trace).
- **GLB pads light when played:** a pad set to the Launchpad's global channel (GLB) now lights on screen whichever channel its note or CC arrives on (the global channel can't be read from the Launchpad).
- **Missing settings repaired:** a mode that lacks one of the settings pairs (00, 01, 02, 04, 05, 06, 07, 08) gets Novation's value for it when it is opened or read, keeping the values it has; the message says so and the mode shows as edited.
- **Same notes light together:** a pad pressed in lpx64 lights every other pad with the same note and channel too, as on the Launchpad, and they fade out together.
- **V1–V8 open Custom 1–8:** the round buttons beside the grid work like Mode Select on the left (the Launchpad follows).
- **Warning when the Launchpad won't light pressed pads:** if it reports its Internal LED feedback off, its pads don't light when pressed (whatever the On colour). lpx64 says so on connecting and shows a **Pads don't light: turn on** button below the grid that switches it on.
- **Clicked pads light on the Launchpad too:** while the Launchpad shows the mode being edited, clicking a note or CC pad in lpx64 sends that pad's note (or CC) to the Launchpad with the On colour as velocity, and the release on mouse-up, so the same pad lights there (with External LED feedback on). GLB pads use channel 1.
- **Pressed pads show the On colour** on screen, as on the Launchpad: a pad played there, or clicked in lpx64 with the sound preview on, turns the mode's On colour and fades back to its own colour when let go.
- **Clicked pads fade out too:** with the sound preview on, a pad clicked in lpx64 keeps its outline while the mouse button is down, then fades it out over 1.2 seconds; a click on another pad turns it off at once.
- **Played pads fade out:** a pad let go on the Launchpad fades out on screen over 1.2 seconds; the next note played turns any fading pad off at once.
- **Staying connected without unplugging:**
  - Following the Launchpad no longer stops for good after 3 unanswered layout asks: it slows down to one ask every 5 seconds and goes back to every 1.5 seconds at the first answer, at any MIDI from the Launchpad, at any click or key in lpx64, and when the tab comes back.
  - **Rescan** is a soft reconnect: every request still waiting for an answer is dropped, the listeners go, a job that hung is ended, MIDI access is asked for again and the ports are bound afresh; then lpx64 reads the Launchpad's firmware, settings, layout and Note mode again.
  - After a mode is sent, played-pad highlights from before are cleared; after a Note mode change, lpx64 reads it back from the Launchpad 0.7 seconds later, so the screen shows what it took.
- **Waking:** any click or key in lpx64 now wakes the Launchpad's lights, also when lpx64 didn't put it to sleep itself or was reloaded since (at most once every 10 seconds).
- **Copy MIDI trace** (was Copy SysEx trace) now sits at the top of the settings panel.

## v2.1, Note mode, library and editing (December 2026)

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

## First version (December 2026)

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
