# North Pole: Santa flies across the office

Santa and his reindeer fly across each laptop screen, desk by desk. They drop a gift with the person's name on it, and snow falls while they pass. Clicks always go through to the user's work.

## Parts

| Folder | What it is |
|---|---|
| `web/` | The Vercel site: join page (`/#k=ROOM`), admin page (`/admin.html`), installers, and the shared scene and network code |
| `app/` | Electron menu bar / tray app that draws the overlay |
| `.github/workflows/release.yml` | Builds the Mac and Windows zips on GitHub and publishes a release |

## How the hand-off works

1. The admin page sends one encrypted "run" message: the desk order, the start time, and the seconds per desk.
2. Each laptop works out its own turn: `start + position × seconds`. No laptop has to talk to another laptop.
3. Messages go through two free public MQTT brokers (HiveMQ and EMQX) for redundancy.

## Safety

- Every message is encrypted with AES-256-GCM using the room key. The brokers see only ciphertext and a hashed topic name.
- Every message is checked against a strict format. A message can only start the animation. Names are shown as plain text.
- The app is locked down: `contextIsolation`, `sandbox`, no Node in pages, a strict CSP, and no navigation or popups.
- The installers use HTTPS, check SHA-256 against `SHA256SUMS`, install into the user's own folder, and need no admin rights.
- The app retires itself on 27 Dec 2026. Uninstall is also in the tray menu.
- Anyone with the office link can join and can start Santa. Keep the link inside the office.

## Setup (one time)

1. The installers point at the public repo `aro-ch-18/Christmans-find`. It must stay public so the release downloads work and coworkers can read the scripts.
2. Create a release: `git tag v1.0.0 && git push origin v1.0.0`. Wait for the `release` action to finish (about 10 minutes).
3. Import the repo in Vercel. `vercel.json` already serves the `web/` folder.
4. Open `https://<your-site>/admin.html` and click **Create room**. Share the office link it shows.

## Running locally

```sh
cd app && npm install && npm start        # needs ~/.northpole/config.json (the installer writes it)
cd web && python3 -m http.server 5173     # site at http://127.0.0.1:5173
```
