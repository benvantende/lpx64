# Protocol notes

What lpx64 relies on, and where each fact comes from. There are four kinds of source:

- **Reference**: Novation's *Launchpad X Programmer's Reference Manual* (the PDF on Novation's site, checked 18 December 2026) and the *Launchpad X User Guide* version 2.0 (firmware 2.0).
- **ncc**: [taylordotfish/ncc](https://github.com/taylordotfish/ncc), an open-source compiler for Custom modes on Novation devices (AGPL; nothing of its code is in lpx64, only what its source says about the bytes). Its author reports it working on a Launchpad X with firmware 2.0.1. Read 18 December 2026: `src/launchpad/common.rs`, `src/controls/def.rs`, `doc/alsa.md` and its compiled `tests/syx-data/launchpad-x/example.syx`.
- **Samples**: five Custom Mode files saved by Novation Components and decoded byte by byte (December 2026). Every one of them is read and written back byte for byte (`tests/core.test.mjs`).
- **Guess**: inferred by analogy with the Launch Control XL 3 (see the xl3mode protocol notes) or from the samples, and **not yet confirmed on a Launchpad X**.

## What the hardware test of v1 showed (December 2026)

Sending modes from lpx64 v1 changed nothing: Custom 1–3 kept their factory contents (Drum Rack, Keys, the blank Lighting mode). v1 sent each mode with its slot number (`00`–`03`) in the place where a file has `7F`. ncc and Components send the file **as it is, with `7F`, while the Launchpad shows the Custom mode to overwrite** (ncc's instructions: "make sure the device is in custom mode … select the mode that you want to overwrite", then send, then read the device's answer). lpx64 v2 does the same: it switches the Launchpad to the slot with the layout command, checks the layout read-back, and only then sends with `7F`.

Treat everything as observed behaviour, not a specification.

## Ports

The Launchpad X shows two USB MIDI ports. **DAW** is for Ableton Live and similar. **MIDI** carries Custom Mode notes and CCs, and lpx64 also uses it for all SysEx.

| System | DAW port | MIDI port (lpx64's default) |
|---|---|---|
| Linux / ChromeOS (ALSA, with port names) | `Launchpad X LPX DAW In/Out` | `Launchpad X LPX MIDI In/Out` |
| Linux (ALSA, without port names) | `Launchpad X MIDI 1` | `Launchpad X MIDI 2` |
| Windows | `LPX MIDI` (the first port) | `MIDIIN2 (LPX MIDI)` / `MIDIOUT2 (LPX MIDI)` |

Source: guess, from how these systems name a two-port USB device. Check this on the hardware: the editor's gear panel shows the real names, and they can be chosen by hand.

## Custom Mode files (samples)

A mode is one SysEx message:

```
F0 00 20 29 02 0C        Novation, Launchpad X
20 00                    custom mode data
45 40 7F                 45 = write, 40 = part, 7F = the Custom mode shown now (as in every file)
20 <len> <name>          the mode name, ASCII, at most 16 characters
21 <len> <bytes>         layout record (see below)
40+n <id> <n bytes>      one record for each of the 72 controls
<key> <value> …          8 settings pairs
F7
```

- **Controls:** ids `00`–`3F` are the 64 pads, row by row from the **top left** (pad 81 in Novation's 11–88 numbering is id 0, pad 11 is id 56). Ids `40`–`47` are the 8 fader slots. All 72 records are always there. `40 <id>` with no data bytes means **Off**.
- **Record bytes** (samples, and ncc, which writes them field by field):

| byte | Note (`48`, 8 bytes) | CC (`49`, 9 bytes) | Program change (`49`, 9 bytes) | Fader (`48`, 8 bytes) |
|---|---|---|---|---|
| 0 | `01` Note | `02` CC | `03` Program change | `02` CC |
| 1 | colour (palette 0–127) | colour | colour | colour |
| 2 | `00` | `00` | `00` | `00` |
| 3 | channel − 1, `+10` aftertouch, `+20` toggle | channel − 1, `+20` toggle | channel − 1, `+20` (ncc always sets toggle) | channel − 1 |
| 4 | `+40` global channel, `+04` fixed velocity | `+40` global channel | `+40` global channel | `08` unipolar, `09` bipolar, `+40` global channel |
| 5 | `00` | `00` | `00` | `00` |
| 6 | fixed velocity (`00` = as played) | CC number | `00` | CC number |
| 7 | note number | value when on | program | maximum (`7F`) |
| 8 | | value when off | program again | minimum (left out when 0) |

- **Confirmed by the owner's Components exports TEST A and TEST B (2026-12-30):** lpx64 builds the same records byte for byte for a note with Toggle on channel 5 (`34` = aftertouch, toggle, channel 5), a note on the global channel, a CC Trigger (`20`, `7F 7F`), a CC Toggle (`20`, `7F 00`), a program change (`20`; only program 0, so bytes 7 and 8 are not proven), a vertical bipolar fader, horizontal unipolar and bipolar faders, and a scale keyboard. This is about the files; how the Launchpad plays them is a separate check.
- **Byte 3** (ncc): the low 4 bits are the channel; `10` is aftertouch, which ncc sets on every Launchpad X note pad (every Components sample has it too); `20` is Toggle. A CC toggle whose on and off values are the same acts as a trigger (ncc's example says so): lpx64 shows that as "Trigger". v1 guessed "behaviour << 4" with `2` = Trigger: wrong, `20` is Toggle.
- **Byte 4** (ncc): `40` makes the pad use the Launchpad's own (global) channel, and then the channel bits are 0; lpx64 shows it as channel "Global" (`GLB` on the pad). `04` turns on the fixed velocity in byte 6. `08` marks a fader, `09` a bipolar one (bit 0: confirmed by ncc, and by *Bass Performer*'s fader with `09`).
- **Program change** (ncc): the program number is in bytes 7 and 8, not 6. v1 put it in byte 6.
- **Byte 2** is `00` in every sample and in everything ncc writes. lpx64 no longer offers it as a "colour when on" (see pairs `00`/`01`), but keeps any value it finds.
- **Keystroke pads** (firmware 2.0, type `0C`, ncc): two bytes, a USB HID key code with Ctrl/Shift/Alt in byte 3. lpx64 shows them as "Type 12 (kept as is)" and keeps them unchanged.
- **Samples:** byte 3 is `10` on every Note pad, except all OP-Z notes, which have `1E` (aftertouch, channel 15). On CC pads it is `00` (momentary, a sustain-like CC 67 with `7F 00`) or `20` (toggle: CC 7 with `40 40`, which is a trigger, and CCs 35–42 with `7F 7F`).
- **Faders (samples + guess):** a fader takes a whole column (vertical) or a whole row (horizontal), so its slot number is its position. Settings pair `05` looks like the direction for the whole mode: `01` in *FADERS VERT* (8 vertical faders) and `00` in *Bass Performer*, whose faders 2 and 5 sit on two rows that are completely empty. The pads under a fader are Off in both files.
  - **Positions:** no request for the current fader positions is known; lpx64 learns one only when a fader moves (its CC). On the owner's Launchpad X, 8 vertical faders stood at their minimum when lpx64 opened the mode (2026-12-30), so an unknown position is drawn at the minimum. A bipolar fader is drawn in the middle (a guess).
  - Horizontal slot 0 is the top row (ncc numbers pads from the top left and puts horizontal fader i on pads 8i…8i+7), and `09` in byte 4 is bipolar (ncc).
- **Read-backs (seen 2026-12-18):** the owner's modes read back from the Launchpad had `21 00` and settings pairs that were not the mode's: `00 00 01 00 … 07 00 … 04 40` (pressed colour off, arrows off), once `02 15 06 01 07 44 08 03`. Sent back like that, played pads stopped lighting and the arrows stopped working. lpx64 replaces such settings with Novation's (`repairSettings`): `21 01 00`, `00 15 01 15 02 00 06 00 07 64 08 00 05 <dir> 04 42`. **Explained on 2026-12-30:** those came from reading the wrong layouts (see Read below). A mode sent back that way can still be in a slot, so the repair stays.
- **Layout record `21`:** `21 01 00` in most files. In the factory mode it lists rectangles in 11–88 numbering: `04 33 54` is pads 51 to 84, the top-left 4×4 block, and so on, twice. A scale keyboard gives `00 09 <pad> <scale>`: `09` = scale keyboard, the pad number of its left end (11–88 numbering), and the scale's number. *TEST B* has `09 3D 09` (pad 61, 9 = Minor pentatonic) and *Bass Performer* `09 51 02` (pad 81, 2 = Dorian, which its notes are). Both numbers match the order of lpx64's `SCALES`; whether 0 is Natural minor and 1 Major is not shown by these files. These are probably groups for how Components draws the mode; what the Launchpad does with them is not known. lpx64 reads and writes the `09` groups since 2026-12-30 (`scaleGroups`, `syncScales`): only while the row really plays that scale. Components shows a scale keyboard written by lpx64 as one, also several in a mode (checked 2026-12-30). **Colours:** it draws a scale keyboard grey when its colours are 53 / 37, though it shows those colours on loose pads; 94 / 36 (its own) are drawn. Which other colours it draws in a scale keyboard is not known. lpx64 keeps the other groups unchanged and writes `21 01 00` in new modes.
- **Scale keyboard, short scale (*TEST B*):** Minor pentatonic is 6 notes, root to root, and the last two pads are Off, as lpx64 does it.
- **Settings pairs:** `00=15 01=15 02=00 06=00 07=xx 08=00 05=xx 04=42` in every sample. From ncc:
  - `00` and `01`: the **pressed colour** of the whole mode (ncc's `active-color`, the colour a pad shows while pressed or toggled on). lpx64 edits it as "Colour when pressed (whole mode)".
  - `07`: octave transposition with the arrow buttons, `64` on, `00` off. The sample *Bass Performer* has `33`: meaning unknown.
  - `04`: semitone transposition, `42` on, `40` off.
  - `05`: fader direction, `01` vertical, `00` horizontal or no faders.
  - `02`, `06`, `08`: always `00`.
  lpx64 keeps all of them, and changes only `00`/`01` and `05`.

## Eight Custom slots (firmware 2.0)

Launchpad X firmware 2.0 (June 2022) has **eight** Custom modes instead of four: press Custom, then one of the eight Scene Launch buttons (User Guide 2.0, page 10; Novation's announcement). It also added keystroke pads. The Programmer's Reference still lists only layouts `04`–`07` (Custom 1–4); no public document gives the layout numbers of Custom 5–8.

- Custom 5–8 are layouts **`08`–`0B`**: confirmed on the owner's Launchpad X (firmware 0422, 2026-12-30), by selecting them, by the layout it reports, and by reading them.
- Before every write it asks for the layout (`00` without data) and compares. When the Launchpad doesn't show the slot, lpx64 asks you to select it by hand (Custom, then Scene Launch button n). If the Launchpad then reports a number that isn't a documented layout, lpx64 **learns** it for that slot (`localStorage` `lpx64-layouts`, shown in the gear panel). If it reports another documented layout (for example still Custom 3), nothing is sent.
- A Launchpad with firmware before 2.0 has only Custom 1–4: switch **Eight Custom slots** off in the gear panel, so Read all and Send all use 1–4. The editor always keeps eight modes; a `.zip` or a saved session with four gets Custom 5–8 as new plain modes.

## Sending and reading slots

| Action | Message | Answer |
|---|---|---|
| Select Custom n | `F0 00 20 29 02 0C 00 <layout> F7` (04–07 reference, 08–0B found on the hardware) | none; read back with `… 00 F7` |
| Write | the file as Components saves it, with `7F`, while the Launchpad shows the slot (ncc, Components) | ncc reads one answer and says the change may not take effect without that; lpx64 waits 800 ms for any `… 20 00 …` message and shows its bytes |
| Read | `F0 00 20 29 02 0C 20 00 40 40 <layout 04–0B> F7`, or after selecting the slot `… 40 40 7F F7` | the mode: `… 20 00 10 40 <layout> 20 …`, zeros at the end of a record left out |

- **Write:** lpx64 switches the Launchpad to the slot, checks the read-back (see above), then sends with `7F`. A missing answer is reported as "sent", not as an error. The gear panel's **Write with the slot number** puts the layout number (`04`–`0B`) in that place instead. Not tested; v1 put `00`–`03` there, which did not land.
- **Read:** not documented by Novation; found on the owner's Launchpad X (2026-12-30). The number is the **layout**, not the slot: `00` and `01` answer too (Session and Note mode: no name, `21 00`, and for Note mode settings such as `02 15 06 01 07 14 08 03`). Until that day lpx64 sent `00`–`07`, so it read Session, Note mode and two empty ones for Custom 1–4, and Custom 1–4 for 5–8. All eight answer without switching the Launchpad. lpx64 takes only an answer with the right layout number. It tries the layout number first, then `7F` after selecting the slot, and remembers which worked for the connection. When neither answers, Read is switched off for that connection.
- **Undo send** uses a read-back when there is one, or else the mode lpx64 itself last sent to that slot.
- **Trace:** the gear panel's **Copy MIDI trace** copies the first 14 bytes of every SysEx message to and from the Launchpad (`MidiCore.traceText()`), with the firmware, the ports, the last layout read-back, the learned layouts and the read form.

## Commands (reference)

All are `F0 00 20 29 02 0C <cmd> <data> F7`. Sending a command without data asks for its current value, and the answer comes back with the same command.

| Cmd | Purpose | Data | In lpx64 |
|---|---|---|---|
| `00` | Layout | `00` Session, `01` Note, `04`–`07` Custom 1–4 (`08`–`0B` Custom 5–8: guess), `0D` DAW faders, `7F` Programmer | Follow mode; asked every 1.5 s to follow the Launchpad (after 3 unanswered asks every 5 s, back to 1.5 s at the first answer or any MIDI from it); checked before every write |
| `04` | Velocity curve | curve (0 Low, 1 Medium, 2 High, 3 Fixed), fixed velocity 1–127 | gear panel |
| `08` | LED brightness | 0–127 | gear panel |
| `09` | LED sleep | 0 sleep, 1 wake | Sleep / Wake, Auto sleep |
| `0A` | LED feedback | internal 0/1, external 0/1 | gear panel |
| `0B` | Aftertouch | type (0 Polyphonic, 1 Channel, 2 Off), threshold (0 Low, 1 Medium, 2 High) | gear panel |
| `0D` | Fader velocity | 0/1 | gear panel |
| `0E` | Programmer / Live | 0 Live, 1 Programmer | not used: lpx64 neither asks nor sets it (Programmer mode is not in the interface) |
| `15` | Note mode: chromatic or scale | 0 chromatic, 1 scale | Note mode panel (Layout); read on connect |
| `16` | Note mode settings | see below | Note mode panel; read on connect, and again while Note mode is shown on both |

**Note mode (`16`), reference:** `16 <mode> <octave> <transposition> <channel> <width> <scale type> <scale>`.

- `<mode>` 0 sets the chromatic layout's settings, 1 the scale layout's. They are kept apart; most values are shared, the width is not.
- Octave and transposition are signed 7-bit numbers (`40h` and up are negative). **Octave 0 starts on note 36 (found on the hardware, 2026-12-18).** lpx64 first read the reference's "C2" as note 48; the owner's Launchpad X then sent 12 semitones lower than lpx64's grid for every pad. So the bottom-left pad plays 36 + 12 × octave + transposition (`NOTE_OCT0`). Below octave −3 the bottom rows fall under note 0.
- Transposition runs from −12 to +12 and is also the root of the scale: Left / Right on the Launchpad.
- Width is the number of pads in a row that don't repeat the row below: 2–5 fingers. **Sequential** (not documented) is the number of notes in the scale: the owner's Launchpad answered `07` in a 7-note scale (2026-12-30), so each row starts an octave higher. In a 5-note scale it is the same as 5 fingers. In the chromatic layout lpx64 uses 8, still a guess. The width is taken literally: with `08`, sent by lpx64, in C# Major the bottom row played 37 39 41 42 44 46 48 49 and the next rows started on 51 and 65 (8 scale steps apart).
- Scale type 0 is followed by one byte, a preset 0–15. Scale type 1 is followed by 11 bytes.
- **Seen on the owner's Launchpad X (trace, 2026-12-18):** `15` answers `F0 00 20 29 02 0C 15 00 F7` (9 bytes). `16` answers in **25 bytes**: `F0 00 20 29 02 0C 16 00 7E 00 00 04 01 00 … F7`, that is mode 0, octave `7E` = −2 (C0 in Novation's names, note 24), transposition 0, channel 1, width 4, **scale type 1** and 11 scale bytes, even with a preset scale. The trace stopped after the first scale byte (`00`), so what the 11 bytes hold is not yet seen: either a flag for each note 1–11 semitones above the root, or the scale's steps from the root (0, 2, 3 …) with padding. lpx64 reads both (`decodeScaleDef`: all bytes 0 or 1 = flags), matches the scale to the 16 presets so the Scale list shows its name, and once the Launchpad has answered in this form, sends scales back in the same form (`noteCfgMsg` with `fmt`). The trace now keeps 32 bytes of each message, so the next trace shows all 25: **to check**.
- Owner's trace, 2026-12-18 (firmware 0422): the reply `16 01 00 00 00 04 01 00 01 01 00 01 00 01 01 00 01 00` = Scale, octave 0, root C, channel 1, 4 fingers, scale type 1 and eleven **flags** for the semitones 1–11 above the root (`00 01 01 00 01 00 01 01 00 01 00` = Natural minor): the mask reading is confirmed.
- Writing `15` works on the hardware: the owner switched Layout to Chromatic in lpx64 and the Launchpad then answered `15 00` and `16 00 …` (it had `15 01`). A full `16` change (root, octave, scale, overlap, channel) is still to see in a trace. The Note mode pad colours are fixed in the firmware: no message changes them.
- `00 00` (Session) outside DAW mode is refused: the Launchpad answers a layout write with the layout it shows (`00 01`) and stays there.
- With only octave and transposition (`16 <mode> <oct> <trans>`), the rest stays: lpx64's Up / Down / Left / Right in Note mode send this.
- Reading: `16` without data answers for the layout in use, `16 <mode>` for that one.
- **Preset order (to check):** lpx64 follows the Scale Select pads in the User Guide 2.0 (page 20): Natural minor, Major, Dorian, Phrygian, Mixolydian, Melodic minor (ascending), Harmonic minor, Bebop Dorian, Blues, Minor pentatonic, Hungarian minor, Ukrainian Dorian, Marva, Todi, Whole tone, Hirajoshi. The guide says the default is C minor, which fits Natural minor as preset 0. But the Programmer's Reference example calls preset 0 "Major scale". Reading the Launchpad after picking a scale on it settles this.

**Arrow buttons (CC 91–94, guess):** in Programmer mode, the top row sends CC 91 (Up), 92 (Down), 93 (Left) and 94 (Right). **A Custom mode sends nothing for them**, on neither the MIDI nor the DAW port (recorded 2026-12-30, Custom 1 with `07 64` and `04 42`), so lpx64 can't follow them there. In that recording the pad stored as note 48 played 47 throughout: a semitone shift from an earlier arrow press, which stayed after selecting the mode again. Pressing Up did not change the note at all, though `07` was `64`. That mode is a drum layout (4×4 banks); in a mode with a scale Up and Down do work (the owner, 2026-12-30). So the Launchpad seems to leave a drum layout alone; how it tells is not known.
- Note mode: when lpx64 gets one, it reads `16` again. It also reads `16` in every 1.5 s poll while both the editor and the Launchpad show Note mode, so it keeps up either way.
- A Custom mode: lpx64 shifts the notes it *shows* when that mode's arrows are on (pairs `07`/`04`). This is only on screen; the mode itself isn't changed. A CC pad of the mode that uses the same CC wins.

**Device Inquiry:** `F0 7E 7F 06 01 F7` is answered with `F0 7E <id> 06 02 00 20 29 03 01 00 00 <4 version digits> F7` (17 bytes). **Confirmed:** the owner's Launchpad X answers `03 01` (2026-12-18). lpx64 expected `13 01` before (which is likely the Launchpad Mini MK3's), so the firmware wasn't shown; both are accepted now. `… 11` in the second byte means the bootloader.

**Palette:** the 128 colours on screen are a common approximation of the LED palette, with dim colours lifted a little so they stay visible.

## To confirm on the hardware

In order of importance. Until a point is checked, read "guess" as "may not work". After each test, **Copy MIDI trace** in the gear panel and keep it with a note of what you did.

1. **Send mode (v2 write):** confirmed by the owner on 2026-12-18: the mode lands in the chosen slot. Still worth noting: which bytes the Launchpad answers with (the message says "the Launchpad X answered …").
2. **Custom 5–8:** layouts, reading and sending confirmed by the owner (2026-12-30).
3. **Ports:** the names Chrome shows (gear panel), on Linux, the Chromebook and Windows. Does lpx64 pick the MIDI port by itself?
4. **Device Inquiry and settings:** does the bar say "Launchpad X (firmware …)"? Which digits does firmware 2.0 report? Does the gear panel say "Read from the Launchpad"?
5. **Read slot:** confirmed for all eight slots (2026-12-30).
6. **Behaviour (recorded on the owner's Launchpad X, 2026-12-30, mode TEST A):** Note Toggle confirmed (note on and note off on alternate presses, on channel 5); CC Trigger confirmed (127 at each of 4 presses, nothing at release). CC Toggle confirmed with a CC number of its own (127, 0, 127, 0). When it shared CC 0 with the Trigger pad, it sent 0 after a Trigger press: the Launchpad may keep one state per CC number (not proven).
7. **Pressed colour** (pairs `00`/`01`): confirmed (2026-12-30): the lights change to it. When it is the same as a pad's own colour, a Toggle pad shows no difference between on and off.
8. **Fixed velocity** (byte 6 with `04` in byte 4). The **Global** channel (`40` in byte 4) is confirmed: the pad played on channel 1 (2026-12-30).
9. **Program change** (bytes 7 and 8): sends program 0 at every press (2026-12-30); a number other than 0 is still to check.
10. **Sleep / Wake (`09`):** confirmed (2026-12-30): 0 turns the lights off, and they come back when a pad is pressed (lpx64 was connected and wakes it too, so whether the Launchpad does that by itself is not known).
11. **Note mode (`15`/`16`):**
    - Does the panel show what the Launchpad shows?
    - On the Launchpad, pick Major in Scale Select and click **Read from the Launchpad**. Does lpx64 say Major? If it says Natural minor, the preset order is the Reference's (Major first) and SCALES has to be reordered.
    - Is the bottom-left note right?
    - Sequential in a scale: confirmed, the number of notes in the scale (2026-12-30). In the chromatic layout: still to read. Major picked on the Launchpad reads as Major too; that comes from the eleven flags, so it says nothing about the preset order, which only counts when lpx64 has to send a scale as a preset number (it has not read the Launchpad yet).
12. **Arrow buttons:** in Note mode and in a Custom mode (with **Up / Down shift octaves** on), press Up on the Launchpad. In a Custom mode nothing is sent, so the screen can't follow (2026-12-30). Up and Down work in a scale mode, not in a drum layout (2026-12-30).

Exports from Components that would confirm 6–9 at once:

- one pad as Note on channel 5, Toggle, fixed velocity 100;
- one pad as CC, Trigger;
- one pad as Program change 15;
- one pad on the global channel;
- a mode with another pressed colour.

Put them in `div/sample-syx/` (outside the repository).
