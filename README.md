# NEXUS//OS

Matt Keith's security portfolio, built as an operating system you can boot in your browser.

**[▶ Open it](https://nexusfang-tech.github.io/nexus-os/)** · press `Ctrl K` to search everything · press `` ` `` for a terminal

## What's inside

| App | What it shows |
|---|---|
| **Projects** | Every tool I've shipped, filterable by area, with demos, live links and source |
| **Detection Lab** | A pocket Sigma engine: edit a rule and run it against a compromised host's Windows Security log. Hits map to MITRE ATT&CK. The idea behind SIGNAL::WATCH. |
| **Sign-in Radar** | Replays one user's Entra ID sign-ins and catches an account takeover: impossible travel, MFA fatigue, legacy auth, new country. The idea behind ENTRA::WATCH. |
| **Dossier** | My browser-fingerprinting privacy tool, running inside the OS |
| **Terminal** | A real little shell: `help`, `ls projects`, `open lab`, `neofetch`, `sudo hire-me` |
| **About** | Background, skills and how I got here |
| **Settings** | Accent color, wallpaper, CRT scanlines, reduced motion, skip boot |

On phones it becomes a home screen with widgets; every app opens full-screen.

## Add or update a project

Everything content-related lives in **`data/site.json`**: profile, the "Right now" note, and the project list. Add an object to `projects`:

```json
{"id":"scamdecoder","name":"Scam Decoder","category":"Privacy","status":"Live",
 "tagline":"Paste a sketchy text, see every red flag explained.",
 "description":"…","stack":["JavaScript"],
 "repo":"https://github.com/NexusFang-tech/scam-decoder",
 "live":"https://nexusfang-tech.github.io/scam-decoder/"}
```

The first project in the list is shown as **Latest release**. Statuses `Live` and `In production` show green; `In development`, `Results published` show amber.

## Add an app

Create `js/apps/yourapp.js`, add a `<script>` tag for it in `index.html`, and register it:

```js
NF.register({
  id: 'yourapp', name: 'Your App', blurb: 'One line for search', dock: false, w: 700, h: 480,
  icon: {bg: '#123', svg: '<circle cx="12" cy="12" r="8"/>'},   // 24×24 stroke icon
  render(body, win, arg) { body.innerHTML = '<p>Hello</p>'; return {destroy() {}} }
});
```

## Structure

```
index.html          shell markup
css/os.css          desktop, windows, dock, lock screen, phone layout
css/apps.css        per-app styles
js/os.js            boot, lock, window manager, palette, settings (NF API)
js/apps/*.js        one file per app
data/site.json      all content
```

No build step and no dependencies. Run locally with `python3 -m http.server` (the data file needs http, not `file://`).

## License

MIT
