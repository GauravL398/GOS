# GOS

A private, offline-first life OS: quests, projects, time tracking, habit "dungeons", daily challenges, a journal with photos/videos/links, levels, stats and titles. Plain HTML/CSS/JavaScript modules: **no build step, no server, no framework**.

**First time? Read [SETUP.md](SETUP.md).**

## How it works

- **Hosting:** GitHub Pages serves the static files in this repo.
- **Offline:** `sw.js` (a service worker) caches every app file, so GOS opens with no internet.
- **Storage:** each device keeps everything in the browser's IndexedDB (`js/db.js`).
- **Sync (optional):** `js/sync.js` encrypts data with AES-256-GCM using a key derived from your passphrase (PBKDF2-SHA256, 310,000 rounds), then reads and writes it in a **private** GitHub repo through the GitHub API. GitHub only stores ciphertext.

## Project layout

```
index.html              page shell
sw.js                   offline cache: bump VERSION on every release
manifest.webmanifest    install / home-screen info
css/app.css             all styles (themes are CSS variables)
icons/                  app icons
js/
  main.js               start-up, setup/lock screens, navigation, event wiring, sync triggers
  app.js                shared hub (render, go, syncNow…) to avoid circular imports
  config.js             game rules: XP values, ranks, attributes, themes
  util.js               dates, formatting, base64, PIN hashing
  db.js                 IndexedDB wrapper
  store.js              state, saving, migration from older versions, merge for sync
  progress.js           XP engine: level/XP/stat points/attributes derived from the log
  domain.js             shared logic: quest done?, dungeon streaks, today's challenges
  achievements.js       titles (add one = add one row)
  ui.js                 toasts, modal, chips, tags
  media.js              photo/video storage (local + sync download)
  sync.js               encryption + GitHub sync
  features/
    index.js            the list of screens in the nav bar
    status.js quests.js projects.js time.js dungeons.js challenges.js notes.js titles.js settings.js
```

## Data model (why sync can't lose work)

- `S` = synced data; `L` = this device only (theme, timer, PIN, sync login).
- Every record (`quests`, `notes`, …) has an `id` and `u` (last-updated time). When two copies differ, the newer one wins.
- Deleting writes a tombstone to `S.gone[id]`, so the deletion reaches other devices.
- Anything that earns XP is an **entry in `S.log`** (`t` type, `r` record id, `k` key such as a date). Quest completion, habit days, challenges, stat-point spending, level, XP and attributes are **all derived** from the log. Two devices' logs simply merge.
- Call `touch(record)` after editing a record, `addItem(coll, obj)` to create one, `removeItem(coll, id)` to delete one.

## Adding a feature

1. Create `js/features/myfeature.js`:

```js
import { S, addItem, touch, removeItem } from '../store.js';
import { app } from '../app.js';

function render() {
  return `<h1 class="title">My feature</h1><section class="panel">…</section>`;
}
export default {
  id: 'myfeature', label: 'Mine', render,
  actions: { doThing: (el, ev) => { /* button with data-act="doThing" */ app.render(); } },
  inputs:  { },   // <input data-in="name">: on every keystroke
  changes: { },   // <select data-ch="name">: on change
  forms:   { }    // <form data-form="name">: on submit
};
```

2. Add it to `js/features/index.js`.
3. Add its path to `CORE` in `sw.js` and bump `VERSION`.
4. If it stores new synced data, add a new array to `fresh()` in `store.js` **and** to `COLLS` so it merges.

## Run locally

```
python3 -m http.server 8000
```
Then open http://localhost:8000. (Opening `index.html` directly from disk won't work, because browsers block modules from `file://`.)

## Release checklist

- Bump `VERSION` in `sw.js` (e.g. `gos-v1.0.1`).
- Upload the changed files to the `gos` repository.
- Open the app → **Update**.
