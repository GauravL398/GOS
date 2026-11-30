# GOS — setup guide (no coding needed)

You'll make **two** GitHub repositories:

| Repository | Visibility | What's inside |
|---|---|---|
| `gos` | Public | The app's code only. GitHub Pages hosts it for free. No personal data, ever. |
| `gos-data` | **Private** | Your data, encrypted on your device before upload. GitHub only sees scrambled `.bin` files. |

Total time: about 15 minutes, once.

---

## Part 1: Put the app online

1. Sign in at **github.com** (or create a free account).
2. Top right **+** → **New repository**.
   - Repository name: `gos`
   - Choose **Public**
   - Leave everything else unticked → **Create repository**.
3. On the new, empty repository page, click the link **"uploading an existing file"**.
4. Unzip `gos-app.zip` on your computer. Open the `gos-app` folder, select **everything inside it** (`index.html`, `sw.js`, `manifest.webmanifest`, `css`, `js`, `icons`, and the two `.md` files), and drag it all onto the upload page. Use Chrome or Edge so the folders upload too.
5. Click **Commit changes**.
6. Go to **Settings** (repo tab) → **Pages** (left menu).
   - Source: **Deploy from a branch**
   - Branch: **main**, folder **/ (root)** → **Save**
7. Wait 1–2 minutes and refresh. GitHub shows your address:
   **`https://YOUR-USERNAME.github.io/gos/`**

## Part 2: Create the private data repository

1. **+** → **New repository**
   - Name: `gos-data`
   - Choose **Private**
   - Tick **Add a README file**
   - **Create repository**

## Part 3: Create an access token (the key GOS uses to reach `gos-data`)

1. Go to **github.com/settings/personal-access-tokens/new**
   (or: your photo → Settings → Developer settings → Personal access tokens → **Fine-grained tokens** → **Generate new token**).
2. Fill in:
   - Token name: `GOS sync`
   - Expiration: **1 year** (put a reminder in your calendar to renew it)
   - Repository access: **Only select repositories** → pick **gos-data**
   - Permissions → Repository permissions → **Contents: Read and write**
3. **Generate token** and copy it (starts with `github_pat_`). GitHub shows it only once, so save it in your password manager.

> This token can only touch `gos-data`, nothing else in your account. If a device is ever lost, delete the token on GitHub and make a new one.

## Part 4: Move your existing data in (laptop)

1. Open your current **gos.html** file → **Settings** → **Export backup**. A `gos-backup-….json` file downloads.
2. Open **`https://YOUR-USERNAME.github.io/gos/`** in Chrome or Edge.
3. Choose **Restore from a backup file** and pick that file. Your level, quests, notes and photos load.
4. **Settings → Sync across devices**:
   - GitHub username: your username
   - Private data repository: `gos-data`
   - Access token: paste it
   - Sync passphrase: choose a strong phrase (e.g. four random words), type it **in both boxes**
   - **Connect**
5. Optional: click the **Install** icon at the right end of the address bar to get GOS as a laptop app.

> **Your passphrase encrypts everything. It cannot be recovered.** Write it down somewhere safe. If you forget it, the synced copy can't be read (your devices still keep their own copies).

## Part 5: Add your phone and office laptop

**iPhone**
1. Open the address in **Safari** → **Share** → **Add to Home Screen** → **Add**.
2. Open GOS **from the new icon** (not from Safari; the Home Screen app has its own storage).
3. Choose **I use GOS on another device: connect sync**, enter your username, `gos-data`, token, and passphrase (first box only) → **Connect**.

**Office laptop**
1. Open the address in Chrome or Edge → **Install** icon in the address bar.
2. **I use GOS on another device** → same details → **Connect**.
3. Consider setting a PIN for this device: **Settings → Lock (this device)**.

> Some company networks block GitHub. If sync shows an error at the office, GOS still works offline there and catches up when the laptop is on another network. Check your company's rules about personal data on work devices.

---

## Everyday use

- Every device works fully **offline**. Sync runs when you open GOS, every few minutes while it's open, and when you switch away. The badge next to the logo shows the status; tap it to sync now.
- Edits on different devices merge. If you edit **the same note** on two devices before either syncs, the most recent edit wins.
- Photos and videos sync too. Videos over 50 MB stay on the device you added them on.
- Theme, text size, the running timer and the PIN are **per device**.

## Getting app updates

When new or changed files come in:
1. In the `gos` repository: **Add file → Upload files**, drag in the changed files and folders (same names and places), and **Commit changes**.
2. Open GOS on any device. A banner says **"A new version of GOS is ready"** → **Update**.
   (Each update changes the `VERSION` line in `sw.js`; that's what triggers the banner.)

Your data is never touched by app updates.

## Troubleshooting

| Message | Fix |
|---|---|
| *Repository not found, or the token is not allowed to see it* | Check the username, that the repo is `gos-data`, and that the token was given access to it. |
| *GitHub token was rejected* | The token expired or was mistyped. Make a new one (Part 3) and reconnect in Settings. |
| *Could not decrypt: wrong passphrase* | Type exactly the passphrase you chose on the first device. |
| *That repository is public* | Use a **private** repository for data. |
| Photo shows "Not on this device yet" | That device hasn't uploaded it yet. Open GOS on the device that has it and let it sync. |
