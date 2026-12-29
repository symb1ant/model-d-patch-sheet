# Model D patch sheet

An interactive patch sheet for Model D style analog synthesizers. Set the on-screen panel to match your synth, save the patch, and use it later to get the same sound back. It replaces printed sheets and scribbled notes.

It runs in the browser on a tablet, phone or computer. There is no account and no server, and it works offline once it has been opened from a website.

## What it does

- **Panel:** every knob, switch and selector. A tablet shows the whole panel, and a phone shows one section at a time.
- **Patch cables:** optional. Each cable is drawn between its two jacks in its own colour, with a matching number at both ends.
- **Patches:** save with a title, number, date, author and notes, then search, open, duplicate or delete.
- **Recreate:** a read-only view that shows every setting and lets you tick each one off as you set the synth.
- **Sharing:** export one patch or back up all of them as a file, and import that file on another device. Importing never overwrites a patch you already have.
- **Picture:** save the filled-in sheet as a PNG.

Attack and decay times between the printed marks are estimates.

## Using it

- Drag a knob up or right to turn it up, or tap a mark to point it there. The − and + buttons make fine changes.
- Tap a switch to flip it. The coloured block shows the side of the rocker that is pressed in.
- With a keyboard, use Tab to reach a control, the arrow keys to turn it, and Space to flip a switch.

## Your patches

Patches are stored in the browser on your device and are never uploaded. Clearing the browser's site data deletes them, so use **Back up all** now and then. The author field is optional and is included in anything you export.

## Running it

There is nothing to build or install. Open `index.html`, or serve the folder with any web server:

    python3 -m http.server

Offline use needs the app to be served over HTTPS or from `localhost`.

## Files

| File | Purpose |
| --- | --- |
| `controls.js` | Every control: its position, scale and options |
| `panel.js` | Draws the panel and turns values into readable settings |
| `library.js` | Saved patches and the export format |
| `picture.js` | Draws the PNG sheet |
| `app.js` | The page: turning, saving, the patch list and the recreate view |
| `sw.js` | Offline support |

## Licence

The code is under the [MIT licence](LICENSE). The fonts are under the SIL Open Font License: [Inter](fonts/OFL-Inter.txt), [Space Grotesk](fonts/OFL-SpaceGrotesk.txt) and [JetBrains Mono](fonts/OFL-JetBrainsMono.txt). The colours, fonts and name in the top bar are those of [symbiant.studio](https://symbiant.studio). If you fork this, please swap in your own name.

This is an independent project. It is not affiliated with or endorsed by any synthesizer manufacturer.
