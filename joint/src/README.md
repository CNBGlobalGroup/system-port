# Joint app source

`index.html` and `sw.js` one folder up are built from here. Do not edit them by hand.

1. Edit `body.html`, `style.css`, `fx.css`, `app.js`, `glass.js`, `fx.js` or `shell.js`.
2. Copy `../f` and `../silk-*.webp` next to `build.py`, run `python3 build.py`, and copy `out/joint/` over the live folder.
3. `dashboard.html`, made by the same run, is the spare page kept in Apps Script.

The build gives `sw.js` a new version by itself, so phones fetch the new app on their next opening.
Figures and access keys are never stored in this repository.
