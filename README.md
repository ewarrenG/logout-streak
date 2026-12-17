# Logout Streak Tracker

A privacy-first Chrome Extension (Manifest V3) that tracks how long you stay logged out of selected web apps.

It ships with defaults for **Instagram** (`sessionid`), **LinkedIn** (`li_at`), and a manual **Online Banking** template, and lets you add or edit any custom site in **Auto** (cookie-presence detection) or **Manual** mode.

## Features

- **Privacy-First Detection:** Checks only cookie existence (`Boolean(cookie)`) and safe metadata (`name`, `domain`, `httpOnly`, `secure`, `session`). **Cookie values are never read, logged, stored, or transmitted.**
- **Use Current Tab & Presets:** One-click fill from your active browser tab or built-in presets (X, Reddit, Facebook, TikTok, YouTube, Wealthfront).
- **Privacy-Safe Cookie Scanner:** Click **Scan Cookies** in the Add/Edit modal to list a site's cookie *names* (sorted with `HttpOnly`/`Session` cookies first) without opening DevTools.
- **Multi-Cookie Fallback Matching:** Enter comma-separated cookie names (e.g., `token, sessionid`) so a site stays marked **Logged In** if any listed auth cookie is present.
- **Edit In-Place:** Update a site's label, domain, auth cookies, or goal without losing your active streak, personal best, or history.
- **Streak Goals & History Drawer:** Optional per-site day goals with a live progress bar, plus an expandable history drawer showing average streak, total logged-out time, and recent streaks.
- **Notification Controls & JSON Backup:** Toggle milestone (1d, 3d, 7d, 14d, 30d) and streak-ended notifications, and export/import your full streak history as JSON.

## Project Structure

```text
logout-streak-tracker/
├── manifest.json       # Manifest V3 configuration & permissions
├── background.js       # Service worker: cookie presence checks, metadata scan, alarms, notifications
├── popup.html          # Popup markup, Add/Edit Site modal, Settings & Backup modal
├── popup.css           # Light/dark-adaptive styles (360px wide, zero CDN deps)
├── popup.js            # Live timers, goals, history drawer, presets, current-tab & cookie picker
├── icons/
│   ├── icon.svg        # Vector source icon
│   ├── icon-16.png     # 16×16 toolbar icon
│   ├── icon-48.png     # 48×48 extensions page icon
│   └── icon-128.png    # 128×128 store & notification icon
└── README.md
```

## Loading the Unpacked Extension in Chrome

1. Open Google Chrome and navigate to `chrome://extensions/`.
2. Enable **Developer mode** using the toggle in the top-right corner.
3. Click **Load unpacked** and select `logout-streak-tracker/`.
4. Pin **Logout Streak Tracker** from the Chrome toolbar puzzle-piece menu.
5. After any code update, click the circular **reload (↻)** icon on the extension card in `chrome://extensions/`.

## Finding a Site's Auth Cookie Name

### Option 1: Guided Auto-Detect (Zero Guessing — Recommended)
1. While signed into the site in a browser tab, open the extension popup.
2. Click **Auto-Detect** on the **"On `<domain>`"** banner at the top (or inside **Add/Edit Site → Auto-Detect Cookie (Log Out Test)**) and approve the per-domain permission prompt.
3. Sign out of the site in your browser tab.
4. Reopen the popup and click **I Signed Out**. The extension diffs which cookie names disappeared on sign-out, pre-selects them for you (or automatically switches to Manual mode if no cookies were removed), and lets you save in one click.

### Option 2: Noise-Filtered Cookie Scanner
1. Open **+ Add Site** (or **Edit** on an existing card) and select **Auto (Cookie)**.
2. Click **Scan Cookies** to list likely auth cookie names with analytics/ad/consent noise hidden by default (toggle **Show all** to inspect every cookie name).

### Option 2: Chrome DevTools
1. Sign into the target website and open DevTools (`Cmd + Option + I` on macOS, `Ctrl + Shift + I` on Windows/Linux).
2. Go to **Application → Storage → Cookies** and select the site's origin.
3. Look for a cookie with **HttpOnly** and **Secure** checked (often named `sessionid`, `auth_token`, `token`, `li_at`, or `sid`).
4. Sign out and refresh the Cookies table to confirm that cookie disappears, then enter its **Name** (never its Value) in the extension.

### Common Auth Cookie Names

| Site | Domain | Typical Auth Cookie Name(s) |
| --- | --- | --- |
| Instagram | `instagram.com` | `sessionid` |
| LinkedIn | `linkedin.com` | `li_at` |
| X (Twitter) | `x.com` | `auth_token` |
| Reddit | `reddit.com` | `token_v2, reddit_session` |
| Facebook | `facebook.com` | `c_user` |
| TikTok | `tiktok.com` | `sessionid` |
| YouTube | `youtube.com` | `SID, __Secure-3PSID` |
| Wealthfront | `wealthfront.com` | `token` |
| Banking / Short-lived sessions | *(your bank)* | *(Leave blank to use Manual mode)* |
