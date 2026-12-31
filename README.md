<h1><img alt="lpx64" src="brand/word-mark.svg" height="48"></h1>

**Launchpad X Mode Editor**

**lpx64** edits the eight Custom Modes of a Novation Launchpad X (four on firmware before 2.0) in the browser: pads, faders, colours and channels. It also reads and changes the Launchpad's own settings, and prints a map of each mode for your desk. It is a single page with nothing to install, and nothing is uploaded.

> [!WARNING]
> **Very early beta.** lpx64 is work in progress and much of it is tested only against a virtual Launchpad X, not the real one. Things may not work, may change, or may send something your Launchpad doesn't expect. Keep a backup of your Custom modes (export them from Novation Components) before sending anything, and please report what goes wrong, with a **Copy MIDI trace**, in the issues.

## Highlights

- **All 64 pads on screen**, in the Launchpad's own colours (the 128-colour Novation palette), with note names (`C4` = note 60, as on the MPC) or `CC07·CH05`. The **Labels** button (tag icon) above the grid turns the text off for clean colour pads, as in Components.
- **Widgets on the grid:** each fader, keyboard and drum grid has a faint outline; hover shows a crisp frame and its name (*Horizontal Bipolar Fader*, *Drum Grid (4×4)*, *Chromatic Keyboard*, *CC Button* …). A click selects the whole widget, and a second click (or Alt-click, or a double-click) picks one pad inside it. Faders, 4×4 drum grids and piano rows are recognised in imported `.syx` files too; placed widgets are kept with the session and the library. Scale keyboards are also kept in the `.syx` file, as Components does. A pad type lpx64 doesn't know shows as *Other (kept as is)*, and its bytes stay untouched.
- **Widgets, as in Novation Components:** the side panel's **Widgets** tab has faders (vertical or horizontal, unipolar or bipolar), a chromatic keyboard, a scale keyboard (one row, root to root), a 4×4 drum grid, and single Note, CC and Program Change pads. Click one and then a pad, or drag it onto the grid: a dashed outline shows where it lands. It replaces only the pads it covers, so you can build a mode from an empty grid or add to a starter. Afterwards the **Edit** tab shows the whole block: its start note, root and scale, and colours.
- **Notes as note + octave** (`C#` `4`), with the MIDI number beside them.
- **V1–V8 beside the grid open Custom 1–8**, the same as Mode Select on the left.
- **Pads play like keys, in every mode:** click a pad to play it (and edit it in the Edit tab), or hold the mouse button and slide across the pads to play them one after another; with the sound preview on you hear them, and the Launchpad lights them when it shows the mode.
- **On colour** below the grid: the colour every pad of the mode shows while pressed (one per mode on the Launchpad X).
- **Quick colours:** the picker shows 30 clear colours and Off; **All 128 colours** opens the whole palette.
- **Edit several pads at once:** Shift-click, Shift-drag a rectangle (or Shift+arrow keys); change message, channel, behaviour or colour for all of them, or number them in one go with **Fill sequential**.
- **Undo and redo** every edit (Ctrl+Z, Ctrl+Shift+Z), copy and paste a pad (Ctrl+C, Ctrl+V), Delete sets it to Off.
- **Compact side panel:** short number fields and a channel chip (`CH 01`, or `GLB`): click it for 1–16, or turn the mouse wheel over it.
- **Rename a mode in place:** double-click or hold its name in the list (or press F2).
- **Recolour all at once:** tick **Apply to all pads with this colour** under *Used in this mode*, then pick a colour. Every pad with the old colour changes, for example all the root notes or a whole drum bank.
- **Transpose:** Up / Down / Left / Right above the pads move every note pad of the mode by an octave or a semitone, and the Launchpad follows. This works only where the mode's own arrow buttons are on (**Mode settings**, the sliders button above the grid). Starters set them: on for keys and scales, off for drum racks, faders and Blank grid.
- **Faders:** make a column or row into a vertical or horizontal fader, unipolar or bipolar.
- **Starter layouts:**
  - drum rack (four 4×4 banks);
  - chromatic keys;
  - a scale grid in fourths, with the root and scale you choose;
  - 8 vertical or 8 horizontal faders;
  - drum banks with four faders.
- **Note mode:** the Launchpad's own keyboard (chromatic or scale, root, octave, scale, overlap, channel) is read from it and changed on it.
- **Sound preview:** click a pad, or play the Launchpad, to hear its notes in the browser, as a soft pluck with reverb.
- **Pad numbers** (in the hover text and the side panel): the pads are numbered 1 (bottom left) to 64 (top right), the top row of edge buttons H1–H8, the right column V1–V8.
- **Three places to keep your modes, each with its own buttons:**
  - **Save set**, **Save as…**, **Save mode** and **Library…** keep named sets and single modes in this browser.
  - **Open / Import** and **Export mode / Export set** read and write `.syx` and `.zip` files on any drive. Components opens these `.syx` files too, and unknown bytes are kept, so a file comes back byte for byte.
  - **Send mode** and **Send set** write to the Launchpad itself; **Undo send** takes that back.
- **Launchpad X settings:** LED brightness, LED feedback, velocity curve, aftertouch and fader velocity, read when it connects.
- **Disconnect** by clicking the connection light, so Components or another program can use the Launchpad; click it again to connect.
- **Sleep / Wake** and Auto sleep (anything you do in the editor wakes the lights), and **Follow mode**: the Launchpad shows the mode you click.
- **Message bar** on or off (the speech bubble next to Sleep); problems still show.
- **Mode map:** a reference card of the 8×8 grid, taken from the mode itself: every pad's colour, note (with its number), CC or program, channel and Toggle / Trigger mark, and the faders as strips with CC, channel, range and the centre line of a bipolar fader. One mode as a large card, or every Custom mode in use on one overview sheet; **Dark** for a screen or tablet, **Light (print)** for paper. **Download SVG**, **Download PNG** (twice the size, sharp on any screen) or **Print**.

## Getting started

1. Download `lpx64.html` and open it in Chrome (or another Chromium browser). That's all. It also works from Google Drive on a Chromebook.
2. Click **Connect** and allow MIDI with SysEx.
3. Click a Custom mode on the left, edit its pads, then click **Send mode**.
4. Click **Save set** to keep the set in the browser, or **Export set (.zip)** for a file.

Or use the web app at **https://benvantende.github.io/lpx64/** (or `./serve.sh` on http://localhost:8309), and install it from Chrome's address bar: it works offline and offers **Update now** when there is a new version.

## Good to know

Novation has not published the Custom Mode format. lpx64 decodes it from files saved by Components and from the open-source [ncc](https://github.com/taylordotfish/ncc); see [docs/protocol-notes.md](docs/protocol-notes.md) for what is confirmed and what is still a guess. lpx64 sends a mode the way Components does: it switches the Launchpad to that Custom mode first, then sends. Keep a copy of your modes (**Save set**, or **Export set**) before writing to the Launchpad. When something doesn't work, **Copy MIDI trace** in the settings (gear) copies what went to and from the Launchpad.

## For developers

- Edit `src/editor.html`, never `lpx64.html` (it is built): `node tools/build.mjs`.
- Web app: `node tools/build-site.mjs` builds `site/` (page, manifest, icons, service worker).
- Tests: `node --test` (Node 18+, no packages).

## Licence

**MIT**: see [LICENSE](LICENSE). Icons: [Lucide](https://lucide.dev) (ISC).
