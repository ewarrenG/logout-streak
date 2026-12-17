# Privacy Policy for Logout Streak Tracker

Last updated: December 16, 2026

## Overview

Logout Streak Tracker is a privacy-first Chrome extension designed to track how long you stay logged out of websites you choose. We do not operate any backend servers, analytics, telemetry, or third-party tracking.

## What Data Is Stored

To provide streak tracking, milestones, and reminders, the extension stores only the following user-configured metadata:

- Tracked site labels, hostnames (e.g., `instagram.com`), and user-selected cookie **names** (e.g., `sessionid`).
- Logout streak start timestamps, personal best durations, optional streak goals, and up to 15 recent streak durations per site.
- A `lastVisitedAt` timestamp for tracked domains you visit (used to display "Last visited" and calculate the No-Peek bonus).
- Your extension preferences (notification toggles, daily digest time, speed-bump toggle, and unlocked trophy state).

**Cookie values are never read, logged, stored, or transmitted.** The extension checks only whether a configured cookie exists (`Boolean(cookie)`) and inspects non-sensitive metadata (`name`, `domain`, `httpOnly`, `secure`, `session`).

## How Data Is Stored

- Your tracked sites and settings are stored in `chrome.storage.local` and synced across your own signed-in Chrome desktop browsers via `chrome.storage.sync` (managed by Google Chrome under your Google account).
- Temporary helper state (such as active Auto-Detect sessions and 15-minute speed-bump snoozes) stays strictly on your device in `chrome.storage.local` / `chrome.storage.session`.
- No data is ever sent to the developer or any third-party service.

## Third-Party Services & Data Sharing

This extension does not use any third-party analytics, advertising, or external APIs, and does not sell, rent, or share any data with third parties.

## Data Retention and Deletion

All data remains in your Chrome browser storage until you delete individual sites, clear extension storage, or uninstall the extension. You can export or import your data at any time from **Settings → Backup & Restore**.

## Changes to This Policy

If this privacy policy changes, the updated version will be published at this URL with a revised "Last updated" date.

## Contact

For privacy questions or feedback, open an issue at: https://github.com/ewarrenG/logout-streak/issues
