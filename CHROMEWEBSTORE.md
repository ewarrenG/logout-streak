# Chrome Web Store Listing — Logout Streak Tracker

> Last Updated: 2026-12-28

## Store Listing

**Extension Name** [REQUIRED]
Logout Streak Tracker

**Short Description** [REQUIRED]
Track how long you stay logged out of social media and financial apps with privacy-first cookie presence detection and streak milestones.

**Detailed Description** [REQUIRED]
Logout Streak Tracker helps you build healthier digital habits by tracking how long you stay logged out of selected web apps—without ever reading your cookie values or sending data to external servers.

Key Features
Privacy-First Auto Detection: Checks only whether a site's authentication cookie exists (never reads, logs, stores, or transmits cookie values). Ships with defaults for Instagram and LinkedIn, plus presets for X, Reddit, Facebook, TikTok, YouTube, Wealthfront, and ESPN.
Guided Auto-Detect Wizard: Sign out of any custom website once to automatically detect which cookie clears on logout—no DevTools guesswork required.
Manual Mode Fallback: Track banking sites or apps that use localStorage/short-lived tokens with a one-click Logged In / Logged Out toggle.
Gentle Speed-Bump Reminder: Shows a dismissible top banner when you visit a tracked site during an active streak, with a one-click option to close the tab and protect your streak.
Full-Page Dashboard & Gamification: Earn Focus XP (with a 1.5x No-Peek bonus when you avoid visiting a site for 24h+), unlock 8 trophies, view 7-day clean-day strips, and download shareable PNG streak cards.
Retro OS & Game Themes: Switch anytime between Win95 (default), Game Boy, CRT Terminal, and Modern themes across the popup, full-page dashboard, on-site speed-bump banner, and exported PNG streak cards.
Cross-Desktop Chrome Sync & Backup: Syncs your tracked sites, streak start times, goals, and preferences across your signed-in Chrome desktop browsers via Chrome Sync, plus JSON export/import.

How to Use
1. Click the Logout Streak Tracker icon in your Chrome toolbar to view your active streaks.
2. Click Add Site (or use the "On <domain>" quick bar while visiting a site) to add any custom website via Guided Auto-Detect, Presets, or Manual mode.
3. Click the Dashboard icon in the header to view your full trophy shelf, 7-day history strips, and download a shareable PNG streak card.
4. Open Settings to configure milestone notifications, daily local summary notifications, speed-bump reminders, or JSON backups.

Privacy & Permissions
Your privacy is the core design constraint. Cookie values are never accessed, stored, or transmitted. Custom domains use optional host permissions so access is only requested for the specific sites you choose to auto-track. No third-party servers, analytics, or external scripts are used.

Support & Feedback
Report issues or share feedback via your chosen Support URL / contact email below.

**Category** [REQUIRED]
Productivity

**Single Purpose** [REQUIRED]
Tracks how long the user stays logged out of selected websites and displays streak timers, milestones, and optional on-site reminders.

**Primary Language** [REQUIRED]
English

## Graphics & Assets

| Asset | Dimensions | Status | Filename |
|-------|-----------|--------|----------|
| Store Icon [REQUIRED] | 128×128 PNG | ✅ Ready | `icons/icon-128.png` |
| Screenshot 1 [REQUIRED] | 1280×800 or 640×400 | ⬜ Not created | *(Capture popup + dashboard)* |
| Screenshot 2 [RECOMMENDED] | 1280×800 or 640×400 | ⬜ Not created | *(Capture Guided Auto-Detect flow)* |
| Screenshot 3 [RECOMMENDED] | 1280×800 or 640×400 | ⬜ Not created | *(Capture Speed-Bump overlay on a tracked site)* |
| Small Promo Tile [RECOMMENDED] | 440×280 | ⬜ Not created | |

### Screenshot Notes
- Screenshot 1: Full-page `dashboard.html` showing Focus Level, active streaks, 7-day clean-day strips, and Trophy Shelf.
- Screenshot 2: Popup open showing active streaks, XP bar, and rank badges.
- Screenshot 3: The subtle top Speed-Bump banner on a tracked site showing "Keep Streak" / "Continue".

## Permissions Justification

| Permission | Type | Justification |
|------------|------|---------------|
| `cookies` | permissions | Used solely to check whether a user-configured authentication cookie exists (`Boolean(cookie)`) and to listen for cookie addition/removal events so logout streaks start and stop automatically. Cookie values are never read, logged, stored, or transmitted. |
| `storage` | permissions | Stores user-configured site labels, domains, cookie names (never values), streak timestamps, goals, history, and notification preferences in `chrome.storage.sync` and `chrome.storage.local`. |
| `alarms` | permissions | Runs a 1-minute background sync to keep streak durations and personal bests accurate when the service worker wakes, and schedules the user's optional daily local summary notification. |
| `notifications` | permissions | Sends local Chrome notifications when a user hits a logout streak milestone (1d, 3d, 7d, 14d, 30d), when an auto-tracked streak ends, or for the optional daily summary recap. |
| `tabs` | permissions | Reads the active tab's hostname when the user clicks "Use Current Tab" or the untracked-site quick bar, records "Last visited" timestamps for tracked domains only, and closes the tab if the user clicks "Keep Streak" on the speed-bump banner. |
| `scripting` | permissions | Injects the optional, self-contained Shadow DOM speed-bump banner onto a tracked site when the user visits it during an active logout streak (only on domains the user has explicitly granted permission for). |
| `*://*.instagram.com/*` | host_permissions | Enables automatic cookie-presence detection and optional speed-bump banner for the default Instagram tracker out of the box. |
| `*://*.linkedin.com/*` | host_permissions | Enables automatic cookie-presence detection and optional speed-bump banner for the default LinkedIn tracker out of the box. |
| `*://*/*` | optional_host_permissions | Allows the user to grant narrow, per-domain permission only when adding or scanning a custom website in Auto mode—avoiding broad upfront host permissions. |

## Privacy & Data Use

### Data Collection

**Does the extension collect user data?** No (no data is transmitted to the developer or any third-party server; user-configured streak metadata is stored locally in Chrome and synced across the user's own signed-in Chrome browsers via `chrome.storage.sync`).

| Data Type | Collected? | Transmitted Off-Device? | Purpose | Shared with Third Parties? |
|-----------|-----------|------------------------|---------|---------------------------|
| Personally identifiable info | No | No | — | No |
| Health info | No | No | — | No |
| Financial info | No | No | — | No |
| Authentication info | No (cookie existence/names only; values never read) | No | Auto-detect logged-in vs. logged-out state locally | No |
| Personal communications | No | No | — | No |
| Location | No | No | — | No |
| Web history | No (only `lastVisitedAt` timestamp for user-added domains) | Chrome Sync only (user's own Chrome profile) | Show "Last visited" & No-Peek bonus | No |
| User activity | No | No | — | No |
| Website content | No | No | — | No |

### Data Use Certification
- [x] Data is NOT sold to third parties
- [x] Data is NOT used for purposes unrelated to the extension's core functionality
- [x] Data is NOT used for creditworthiness or lending purposes

## Privacy Policy

**Privacy Policy URL** [REQUIRED]
https://github.com/ewarrenG/logout-streak/blob/main/PRIVACY.md

## Distribution

**Visibility**: Unlisted *(recommended for initial feedback — switch to Public when ready)*
**Regions**: All regions
**Pricing**: Free

## Developer Info

**Publisher Name** [REQUIRED]
ewarrenG

**Contact Email** [REQUIRED]
`[Your verified Chrome Web Store contact email]`

**Support URL / Email** [RECOMMENDED]
https://github.com/ewarrenG/logout-streak/issues

**Homepage URL** [RECOMMENDED]
https://github.com/ewarrenG/logout-streak

## Version History

| Version | Date | Changes | Status |
|---------|------|---------|--------|
| 1.3.1 | 2026-12-28 | Removed dummy `mybank.example.com` default (moved to a 1-click "Banking (Manual)" preset) and rebalanced XP curve (2 XP/hr, 3 XP/hr No-Peek) so leveling feels earned. | Draft |
| 1.3.0 | 2026-12-27 | Added 4-theme switcher (Win95 default, Game Boy, CRT Terminal, Modern) synced across popup, dashboard, speed-bump overlay, toasts, modals, and exported PNG streak cards. | Published |
| 1.2.0 | 2026-12-16 | Initial release: privacy-first cookie presence detection, Guided Auto-Detect wizard, noise-filtered cookie scanner, Last Visited tracking, Focus Level/XP/Trophies/Confetti, Speed-Bump overlay, Full-Page Dashboard + PNG Streak Card, Daily Local Digest, Chrome Sync, JSON backup. | Published |

## Review Notes

### Known Issues / Limitations
- Cookie values are strictly never accessed anywhere in the codebase (`background.js` only reads `cookie.name`, `cookie.domain`, `cookie.httpOnly`, `cookie.secure`, `cookie.session`, and existence).
- Sites that store sessions exclusively in `localStorage` or short-lived tokens are supported via Manual mode.
