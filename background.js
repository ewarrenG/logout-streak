// Logout Streak Tracker — Manifest V3 Background Service Worker
// Privacy guarantee: cookie values are NEVER read, logged, stored, or transmitted.
// Only cookie existence (!cookie) and metadata (domain, name, httpOnly, secure, session) are inspected.

const STORAGE_KEY_SITES = 'sites';
const STORAGE_KEY_MILESTONES = 'milestones';
const STORAGE_KEY_SETTINGS = 'settings';
const STORAGE_KEY_PENDING_SITE = 'pendingSite';
const STORAGE_KEY_DETECT_SESSION = 'detectSession';
const STORAGE_KEY_SPEEDBUMP_SNOOZE = 'speedBumpSnooze';
const SYNC_ALARM_NAME = 'sync-streaks';
const DAILY_DIGEST_ALARM_NAME = 'daily-digest';
const MAX_HISTORY_ENTRIES = 15;
const SPEEDBUMP_SNOOZE_MS = 15 * 60 * 1000;

const MILESTONE_HOURS = [24, 72, 168, 336, 720]; // 1d, 3d, 7d, 14d, 30d

const VALID_THEMES = new Set(['win95', 'gameboy', 'crt', 'modern']);

const DEFAULT_SETTINGS = {
  notifyMilestones: true,
  notifyStreakEnded: true,
  dailyDigestEnabled: false,
  dailyDigestTime: '20:00',
  speedBumpEnabled: true,
  theme: 'win95'
};

const AUTH_COOKIE_HINT_RE = /(session|sess|token|auth|login|logged|sid|li_at|c_user|jwt|sso|user_id|uid|espn_s2|idn)/i;
const NOISE_COOKIE_RE = /^(_ga|_gid|_gat|_fbp|_fbc|_parsely_|_cc_id|_im_vid|_scor_|_wfmvid|_wfvid|_wfsid|_fs_|_dcf|_nr|ab\.storage\.|AMCV|AMCVS|Optanon|OTGPPConsent|usprivacy|FCCDCF|FCNEC|cto_|nol_fpid|s_cc|s_ecid|s_ens|s_sq|IR_|rl_|__utm|__cf_bm|_hj|ajs_|mp_|intercom|hubspot|__hs|mkto|region|country|edition|timeOffset|connectionspeed|cookieMonster|block\.check|userZip|espn-nav|espn-prev|SWID)/i;

// Serializes storage read-modify-write operations within an active SW turn.
// Never caches application state in memory across events.
let storageQueue = Promise.resolve();

function withStorageLock(task) {
  const next = storageQueue.then(task, task);
  storageQueue = next.catch(() => {});
  return next;
}

function createDefaultSites(now) {
  return [
    {
      id: 'instagram',
      label: 'Instagram',
      domain: 'instagram.com',
      cookieName: 'sessionid',
      isLoggedOut: false,
      streakStart: null,
      longestStreakMs: 0,
      goalDays: null,
      lastVisitedAt: null,
      mode: 'auto',
      history: []
    },
    {
      id: 'linkedin',
      label: 'LinkedIn',
      domain: 'linkedin.com',
      cookieName: 'li_at',
      isLoggedOut: false,
      streakStart: null,
      longestStreakMs: 0,
      goalDays: null,
      lastVisitedAt: null,
      mode: 'auto',
      history: []
    },
    {
      id: 'banking-template',
      label: 'Online Banking',
      domain: 'mybank.example.com',
      cookieName: '',
      isLoggedOut: true,
      streakStart: now,
      longestStreakMs: 0,
      goalDays: 7,
      lastVisitedAt: null,
      mode: 'manual',
      history: []
    }
  ];
}

function normalizeDomain(input) {
  return String(input || '')
    .trim()
    .toLowerCase()
    .replace(/^https?:\/\//, '')
    .replace(/\/.*$/, '')
    .replace(/:\d+$/, '')
    .replace(/^\.+/, '')
    .replace(/^www\./, '');
}

function parseCookieNames(cookieNameStr) {
  const raw = Array.isArray(cookieNameStr)
    ? cookieNameStr
    : String(cookieNameStr || '').split(',');
  const seen = new Set();
  const names = [];
  for (const part of raw) {
    const clean = String(part || '').trim();
    if (clean && !seen.has(clean)) {
      seen.add(clean);
      names.push(clean);
    }
  }
  return names;
}

function normalizeCookieNameString(input) {
  return parseCookieNames(input).join(', ');
}

function normalizeGoalDays(input) {
  if (input === null || input === undefined || input === '') return null;
  const num = Number(input);
  if (!Number.isFinite(num) || num <= 0) return null;
  return Math.min(3650, Math.round(num));
}

function domainMatches(cookieDomain, siteDomain) {
  const cleanCookie = String(cookieDomain || '').toLowerCase().replace(/^\.+/, '');
  const cleanSite = normalizeDomain(siteDomain);
  if (!cleanCookie || !cleanSite) return false;
  return cleanCookie === cleanSite || cleanCookie.endsWith(`.${cleanSite}`);
}

function formatDurationShort(ms) {
  const totalMinutes = Math.floor(Math.max(0, ms) / 60000);
  const days = Math.floor(totalMinutes / 1440);
  const hours = Math.floor((totalMinutes % 1440) / 60);
  const minutes = totalMinutes % 60;
  if (days > 0) return `${days}d ${hours}h`;
  if (hours > 0) return `${hours}h ${minutes}m`;
  return `${minutes}m`;
}

// Privacy-first cookie existence check: supports comma-separated cookie names.
// Returns boolean (true if ANY listed cookie exists) or null if permission missing.
// Never reads, logs, stores, or transmits cookie.value.
async function checkAuthCookieExists(domain, cookieNameStr) {
  const cleanDomain = normalizeDomain(domain);
  const cookieNames = parseCookieNames(cookieNameStr);
  if (!cleanDomain || cookieNames.length === 0) return null;

  try {
    const hasPermission = await chrome.permissions.contains({
      origins: [`*://*.${cleanDomain}/*`]
    });
    if (!hasPermission) return null;

    for (const name of cookieNames) {
      const matches = await chrome.cookies.getAll({
        domain: cleanDomain,
        name
      });
      if (matches.length > 0) return true;
    }
    return false;
  } catch (err) {
    console.warn('Cookie existence check skipped for domain:', cleanDomain, err?.message || err);
    return null;
  }
}

// Privacy-first cookie metadata scanner: returns ONLY cookie names & flags, NEVER values.
async function scanCookieNames(domain) {
  const cleanDomain = normalizeDomain(domain);
  if (!cleanDomain) throw new Error('Valid domain is required');

  const hasPermission = await chrome.permissions.contains({
    origins: [`*://*.${cleanDomain}/*`]
  });
  if (!hasPermission) {
    throw new Error(`Permission required for ${cleanDomain}`);
  }

  const all = await chrome.cookies.getAll({ domain: cleanDomain });
  const byName = new Map();

  for (const c of all) {
    // Explicitly destructure only safe metadata — NEVER access c.value.
    const { name, httpOnly, secure, session, domain: cDomain } = c;
    if (!name) continue;
    const isNoise = NOISE_COOKIE_RE.test(name);
    const existing = byName.get(name);
    if (!existing) {
      byName.set(name, {
        name,
        httpOnly: Boolean(httpOnly),
        secure: Boolean(secure),
        session: Boolean(session),
        isNoise,
        domain: String(cDomain || cleanDomain).replace(/^\.+/, '')
      });
    } else {
      existing.httpOnly = existing.httpOnly || Boolean(httpOnly);
      existing.secure = existing.secure || Boolean(secure);
      existing.session = existing.session || Boolean(session);
    }
  }

  const score = (item) => {
    let s = 0;
    if (!item.isNoise) s += 5;
    if (item.httpOnly) s += 4;
    if (item.secure) s += 2;
    if (item.session) s += 2;
    if (AUTH_COOKIE_HINT_RE.test(item.name)) s += 4;
    return s;
  };

  return Array.from(byName.values()).sort((a, b) => {
    const diff = score(b) - score(a);
    return diff !== 0 ? diff : a.name.localeCompare(b.name);
  });
}

async function startDetectSession({ domain, label, editingSiteId = null, goalDays = null }) {
  const cleanDomain = normalizeDomain(domain);
  if (!cleanDomain) throw new Error('Valid domain is required');

  const cookies = await scanCookieNames(cleanDomain);
  const session = {
    domain: cleanDomain,
    label: String(label || cleanDomain).trim(),
    editingSiteId: editingSiteId || null,
    goalDays: normalizeGoalDays(goalDays),
    beforeCookies: cookies,
    removedNames: [],
    startedAt: Date.now()
  };

  await chrome.storage.local.set({ [STORAGE_KEY_DETECT_SESSION]: session });
  return session;
}

async function finishDetectSession() {
  const { [STORAGE_KEY_DETECT_SESSION]: session } = await chrome.storage.local.get(STORAGE_KEY_DETECT_SESSION);
  if (!session || !session.domain) {
    throw new Error('No active detection session');
  }

  const afterCookies = await scanCookieNames(session.domain);
  const afterNames = new Set(afterCookies.map((c) => c.name));

  const disappearedMap = new Map();
  for (const c of session.beforeCookies || []) {
    if (!afterNames.has(c.name)) {
      disappearedMap.set(c.name, c);
    }
  }
  for (const name of session.removedNames || []) {
    if (!afterNames.has(name) && !disappearedMap.has(name)) {
      disappearedMap.set(name, {
        name,
        httpOnly: false,
        secure: false,
        session: false,
        isNoise: NOISE_COOKIE_RE.test(name),
        domain: session.domain
      });
    }
  }

  const disappeared = Array.from(disappearedMap.values()).sort((a, b) => {
    const scoreItem = (x) =>
      (x.isNoise ? 0 : 10) +
      (x.httpOnly ? 4 : 0) +
      (x.session ? 2 : 0) +
      (AUTH_COOKIE_HINT_RE.test(x.name) ? 5 : 0);
    const diff = scoreItem(b) - scoreItem(a);
    return diff !== 0 ? diff : a.name.localeCompare(b.name);
  });

  await chrome.storage.local.remove(STORAGE_KEY_DETECT_SESSION);
  return {
    domain: session.domain,
    label: session.label,
    editingSiteId: session.editingSiteId,
    goalDays: session.goalDays,
    disappeared,
    remainingCount: afterCookies.length
  };
}

async function writeSyncedKey(key, value) {
  await chrome.storage.local.set({ [key]: value });
  try {
    await chrome.storage.sync.set({ [key]: value });
  } catch (err) {
    console.warn(`Chrome Sync write skipped for ${key} (saved locally):`, err?.message || err);
  }
}

async function getStoredSettings() {
  try {
    const syncData = await chrome.storage.sync.get(STORAGE_KEY_SETTINGS);
    if (syncData[STORAGE_KEY_SETTINGS] && typeof syncData[STORAGE_KEY_SETTINGS] === 'object') {
      return { ...DEFAULT_SETTINGS, ...syncData[STORAGE_KEY_SETTINGS] };
    }
  } catch {
    // Fallback to local
  }
  const localData = await chrome.storage.local.get(STORAGE_KEY_SETTINGS);
  const merged = { ...DEFAULT_SETTINGS, ...(localData[STORAGE_KEY_SETTINGS] || {}) };
  if (localData[STORAGE_KEY_SETTINGS]) {
    await writeSyncedKey(STORAGE_KEY_SETTINGS, merged);
  }
  return merged;
}

async function getStoredSites() {
  try {
    const syncData = await chrome.storage.sync.get(STORAGE_KEY_SITES);
    if (Array.isArray(syncData[STORAGE_KEY_SITES])) {
      return syncData[STORAGE_KEY_SITES];
    }
  } catch {
    // Fallback to local
  }

  const localData = await chrome.storage.local.get(STORAGE_KEY_SITES);
  if (Array.isArray(localData[STORAGE_KEY_SITES])) {
    // One-time migration from local -> sync
    const trimmed = localData[STORAGE_KEY_SITES].map((s) => ({
      ...s,
      history: Array.isArray(s.history) ? s.history.slice(0, MAX_HISTORY_ENTRIES) : []
    }));
    await writeSyncedKey(STORAGE_KEY_SITES, trimmed);
    return trimmed;
  }

  const defaults = createDefaultSites(Date.now());
  await writeSyncedKey(STORAGE_KEY_SITES, defaults);
  return defaults;
}

async function saveSitesAndBadge(sites) {
  const leanSites = sites.map((s) => ({
    ...s,
    history: Array.isArray(s.history) ? s.history.slice(0, MAX_HISTORY_ENTRIES) : []
  }));
  await writeSyncedKey(STORAGE_KEY_SITES, leanSites);
  await updateActionBadge(leanSites);
}

async function updateActionBadge(sites) {
  try {
    const activeCount = sites.filter((s) => s.isLoggedOut).length;
    await chrome.action.setBadgeText({ text: activeCount > 0 ? String(activeCount) : '' });
    await chrome.action.setBadgeBackgroundColor({ color: '#10b981' });
  } catch (err) {
    console.warn('Failed to update action badge:', err?.message || err);
  }
}

async function sendNotification(id, title, message) {
  try {
    await chrome.notifications.create(id, {
      type: 'basic',
      iconUrl: chrome.runtime.getURL('icons/icon-128.png'),
      title,
      message
    });
  } catch (err) {
    console.warn('Notification failed:', err?.message || err);
  }
}

function applyStateTransition(site, nextIsLoggedOut, now) {
  let endedDurationMs = null;

  if (site.isLoggedOut && !nextIsLoggedOut) {
    // Transition: Logged Out -> Logged In (streak ends)
    if (typeof site.streakStart === 'number') {
      const durationMs = Math.max(0, now - site.streakStart);
      endedDurationMs = durationMs;
      site.longestStreakMs = Math.max(site.longestStreakMs || 0, durationMs);
      const history = Array.isArray(site.history) ? site.history : [];
      history.unshift({
        startedAt: site.streakStart,
        endedAt: now,
        durationMs
      });
      site.history = history.slice(0, MAX_HISTORY_ENTRIES);
    }
    site.isLoggedOut = false;
    site.streakStart = null;
  } else if (!site.isLoggedOut && nextIsLoggedOut) {
    // Transition: Logged In -> Logged Out (streak starts)
    site.isLoggedOut = true;
    site.streakStart = now;
  } else if (site.isLoggedOut && nextIsLoggedOut) {
    // Still logged out: keep longestStreakMs up to date
    if (typeof site.streakStart !== 'number') {
      site.streakStart = now;
    } else {
      const currentMs = Math.max(0, now - site.streakStart);
      if (currentMs > (site.longestStreakMs || 0)) {
        site.longestStreakMs = currentMs;
      }
    }
  }

  return endedDurationMs;
}

async function clearMilestone(siteId) {
  const { [STORAGE_KEY_MILESTONES]: milestones = {} } = await chrome.storage.local.get(STORAGE_KEY_MILESTONES);
  if (siteId in milestones) {
    delete milestones[siteId];
    await chrome.storage.local.set({ [STORAGE_KEY_MILESTONES]: milestones });
  }
}

async function checkMilestones(sites, now, settings) {
  const { [STORAGE_KEY_MILESTONES]: milestones = {} } = await chrome.storage.local.get(STORAGE_KEY_MILESTONES);
  let changed = false;

  for (const site of sites) {
    if (!site.isLoggedOut || typeof site.streakStart !== 'number') {
      if (site.id in milestones) {
        delete milestones[site.id];
        changed = true;
      }
      continue;
    }

    const elapsedHours = (now - site.streakStart) / 3600000;
    const prevNotified = milestones[site.id] || 0;
    const reached = MILESTONE_HOURS.filter((h) => elapsedHours >= h && h > prevNotified);

    if (reached.length > 0) {
      const highest = reached[reached.length - 1];
      milestones[site.id] = highest;
      changed = true;

      if (settings.notifyMilestones) {
        const days = Math.round(highest / 24);
        const label = days === 1 ? '1 day' : `${days} days`;
        await sendNotification(
          `milestone-${site.id}-${highest}`,
          `${site.label} Streak Milestone!`,
          `You have stayed logged out of ${site.label} for ${label}.`
        );
      }
    }
  }

  if (changed) {
    await chrome.storage.local.set({ [STORAGE_KEY_MILESTONES]: milestones });
  }
}

async function syncAllSites({ notifyOnBreak = false } = {}) {
  return withStorageLock(async () => {
    const sites = await getStoredSites();
    const settings = await getStoredSettings();
    const now = Date.now();

    for (const site of sites) {
      if (site.mode === 'auto' && parseCookieNames(site.cookieName).length > 0) {
        const cookiePresent = await checkAuthCookieExists(site.domain, site.cookieName);
        if (cookiePresent !== null) {
          const nextIsLoggedOut = !cookiePresent;
          const endedDurationMs = applyStateTransition(site, nextIsLoggedOut, now);
          if (endedDurationMs !== null) {
            await clearMilestone(site.id);
            if (notifyOnBreak && settings.notifyStreakEnded && endedDurationMs >= 60000) {
              await sendNotification(
                `streak-ended-${site.id}-${now}`,
                `${site.label} Streak Ended`,
                `Logged back in after ${formatDurationShort(endedDurationMs)}. Best: ${formatDurationShort(site.longestStreakMs)}.`
              );
            }
          }
        }
      } else if (site.isLoggedOut && typeof site.streakStart === 'number') {
        const currentMs = Math.max(0, now - site.streakStart);
        if (currentMs > (site.longestStreakMs || 0)) {
          site.longestStreakMs = currentMs;
        }
      }
    }

    await saveSitesAndBadge(sites);
    await checkMilestones(sites, now, settings);
    return { sites, settings };
  });
}

async function ensureSyncAlarm() {
  const existing = await chrome.alarms.get(SYNC_ALARM_NAME);
  if (!existing) {
    await chrome.alarms.create(SYNC_ALARM_NAME, { periodInMinutes: 1 });
  }
}

function getNextDigestTimestamp(timeStr) {
  const [hRaw, mRaw] = String(timeStr || '20:00').split(':');
  const hours = Math.min(23, Math.max(0, Number(hRaw) || 20));
  const minutes = Math.min(59, Math.max(0, Number(mRaw) || 0));
  const now = new Date();
  const next = new Date(now);
  next.setHours(hours, minutes, 0, 0);
  if (next.getTime() <= now.getTime() + 1000) {
    next.setDate(next.getDate() + 1);
  }
  return next.getTime();
}

async function syncDailyDigestAlarm(settings) {
  await chrome.alarms.clear(DAILY_DIGEST_ALARM_NAME);
  if (!settings?.dailyDigestEnabled) return;
  const when = getNextDigestTimestamp(settings.dailyDigestTime);
  await chrome.alarms.create(DAILY_DIGEST_ALARM_NAME, {
    when,
    periodInMinutes: 1440
  });
}

async function sendDailyDigestNotification() {
  const sites = await getStoredSites();
  const now = Date.now();
  const active = sites.filter((s) => s.isLoggedOut && typeof s.streakStart === 'number');
  const total = sites.length;

  if (total === 0) return;

  let body;
  if (active.length === 0) {
    body = `0 of ${total} sites logged out right now. Pick one app to log out of and start a fresh streak!`;
  } else {
    const sorted = [...active].sort((a, b) => a.streakStart - b.streakStart);
    const top = sorted[0];
    const topDur = formatDurationShort(now - top.streakStart);
    const cleanSweep = active.length === total ? ' Clean Sweep!' : '';
    body = `${active.length}/${total} sites logged out.${cleanSweep} Top streak: ${top.label} (${topDur}).`;
  }

  await sendNotification(
    `daily-digest-${now}`,
    'Daily Logout Streak Update',
    body
  );
}

function sanitizeImportedSite(raw) {
  const label = String(raw?.label || '').trim().slice(0, 60);
  const domain = normalizeDomain(raw?.domain);
  if (!label || !domain) return null;

  const cookieName = normalizeCookieNameString(raw?.cookieName);
  const isLoggedOut = Boolean(raw?.isLoggedOut);
  const streakStart =
    isLoggedOut && typeof raw?.streakStart === 'number' && Number.isFinite(raw.streakStart)
      ? raw.streakStart
      : isLoggedOut
        ? Date.now()
        : null;
  const longestStreakMs =
    typeof raw?.longestStreakMs === 'number' && Number.isFinite(raw.longestStreakMs) && raw.longestStreakMs >= 0
      ? raw.longestStreakMs
      : 0;
  const goalDays = normalizeGoalDays(raw?.goalDays);
  const lastVisitedAt =
    typeof raw?.lastVisitedAt === 'number' && Number.isFinite(raw.lastVisitedAt) && raw.lastVisitedAt > 0
      ? raw.lastVisitedAt
      : null;
  const mode = raw?.mode === 'auto' && cookieName ? 'auto' : 'manual';

  const history = Array.isArray(raw?.history)
    ? raw.history
        .filter(
          (h) =>
            h &&
            typeof h.durationMs === 'number' &&
            Number.isFinite(h.durationMs) &&
            h.durationMs >= 0
        )
        .slice(0, MAX_HISTORY_ENTRIES)
        .map((h) => ({
          startedAt: typeof h.startedAt === 'number' ? h.startedAt : 0,
          endedAt: typeof h.endedAt === 'number' ? h.endedAt : 0,
          durationMs: h.durationMs
        }))
    : [];

  return {
    id: typeof raw?.id === 'string' && raw.id.trim() ? raw.id.trim() : crypto.randomUUID(),
    label,
    domain,
    cookieName,
    isLoggedOut,
    streakStart,
    longestStreakMs,
    goalDays,
    lastVisitedAt,
    mode,
    history
  };
}

async function recordSiteVisit(rawUrl) {
  if (!rawUrl || (!rawUrl.startsWith('http://') && !rawUrl.startsWith('https://'))) return;
  let hostname;
  try {
    hostname = new URL(rawUrl).hostname;
  } catch {
    return;
  }
  if (!hostname) return;

  await withStorageLock(async () => {
    const sites = await getStoredSites();
    const now = Date.now();
    let changed = false;

    for (const site of sites) {
      if (domainMatches(hostname, site.domain)) {
        // Throttle writes to at most once every 5s per site
        if (typeof site.lastVisitedAt !== 'number' || now - site.lastVisitedAt >= 5000) {
          site.lastVisitedAt = now;
          changed = true;
        }
      }
    }

    if (changed) {
      await writeSyncedKey(STORAGE_KEY_SITES, sites);
    }
  });
}

// Self-contained Shadow DOM overlay injected onto tracked sites while a streak is active.
function injectSpeedBumpOverlay(payload) {
  const HOST_ID = 'logout-streak-speedbump-host';
  if (document.getElementById(HOST_ID)) return;

  const theme = payload.theme || 'win95';
  const host = document.createElement('div');
  host.id = HOST_ID;
  host.style.cssText = 'all: initial; position: fixed; top: 16px; left: 50%; transform: translateX(-50%); z-index: 2147483647;';
  const shadow = host.attachShadow({ mode: 'open' });

  const themeCss = {
    win95: `
      .card {
        font-family: "MS Sans Serif", Tahoma, Geneva, Verdana, sans-serif;
        display: flex;
        flex-direction: column;
        background: #c0c0c0;
        color: #000000;
        border-top: 2px solid #ffffff;
        border-left: 2px solid #ffffff;
        border-right: 2px solid #404040;
        border-bottom: 2px solid #404040;
        box-shadow: 4px 4px 0 rgba(0, 0, 0, 0.35);
        max-width: min(520px, calc(100vw - 24px));
        animation: slideIn 0.2s ease-out;
      }
      .titlebar {
        display: flex;
        align-items: center;
        justify-content: space-between;
        padding: 4px 8px;
        background: linear-gradient(90deg, #000080, #1084d0);
        color: #ffffff;
        font-size: 12px;
        font-weight: 700;
        letter-spacing: 0.02em;
      }
      .body {
        display: flex;
        align-items: center;
        gap: 12px;
        padding: 12px 14px;
      }
      .dot {
        width: 12px; height: 12px;
        background: #008000;
        border: 2px inset #ffffff;
        flex-shrink: 0;
      }
      .copy { font-size: 12.5px; line-height: 1.35; }
      .copy strong { color: #000080; font-weight: 700; }
      .sub { display: block; font-size: 11px; color: #333333; margin-top: 2px; }
      .actions { display: flex; gap: 7px; flex-shrink: 0; }
      button {
        font-family: inherit;
        font-size: 12px;
        font-weight: 700;
        padding: 5px 11px;
        background: #c0c0c0;
        color: #000000;
        border-top: 2px solid #ffffff;
        border-left: 2px solid #ffffff;
        border-right: 2px solid #404040;
        border-bottom: 2px solid #404040;
        cursor: pointer;
        white-space: nowrap;
      }
      button:active {
        border-top: 2px solid #404040;
        border-left: 2px solid #404040;
        border-right: 2px solid #ffffff;
        border-bottom: 2px solid #ffffff;
      }
      .keep { outline: 1px dotted #000000; outline-offset: -4px; }
    `,
    gameboy: `
      .card {
        font-family: ui-monospace, "Courier New", Courier, monospace;
        display: flex;
        flex-direction: column;
        background: #9bbc0f;
        color: #0f380f;
        border: 3px solid #0f380f;
        box-shadow: 4px 4px 0 #0f380f;
        max-width: min(520px, calc(100vw - 24px));
        animation: slideIn 0.2s ease-out;
      }
      .titlebar {
        padding: 4px 10px;
        background: #0f380f;
        color: #9bbc0f;
        font-size: 11px;
        font-weight: 700;
        text-transform: uppercase;
        letter-spacing: 0.06em;
      }
      .body { display: flex; align-items: center; gap: 12px; padding: 11px 13px; }
      .dot { width: 10px; height: 10px; background: #0f380f; flex-shrink: 0; }
      .copy { font-size: 12.5px; line-height: 1.35; }
      .copy strong { font-weight: 800; text-decoration: underline; }
      .sub { display: block; font-size: 11px; color: #306230; margin-top: 2px; }
      .actions { display: flex; gap: 7px; flex-shrink: 0; }
      button {
        font-family: inherit;
        font-size: 11.5px;
        font-weight: 700;
        padding: 5px 10px;
        border: 2px solid #0f380f;
        cursor: pointer;
        text-transform: uppercase;
        white-space: nowrap;
      }
      .keep { background: #0f380f; color: #9bbc0f; }
      .cont { background: #8bac0f; color: #0f380f; }
    `,
    crt: `
      .card {
        font-family: ui-monospace, "SF Mono", Menlo, Consolas, monospace;
        display: flex;
        flex-direction: column;
        background: rgba(6, 13, 8, 0.96);
        color: #33ff66;
        border: 1px solid #33ff66;
        box-shadow: 0 0 22px rgba(51, 255, 102, 0.25);
        max-width: min(540px, calc(100vw - 24px));
        animation: slideIn 0.2s ease-out;
      }
      .titlebar {
        padding: 4px 10px;
        background: rgba(51, 255, 102, 0.14);
        border-bottom: 1px solid rgba(51, 255, 102, 0.4);
        font-size: 11px;
        font-weight: 700;
        letter-spacing: 0.08em;
      }
      .body { display: flex; align-items: center; gap: 12px; padding: 11px 13px; }
      .dot { width: 8px; height: 8px; background: #33ff66; box-shadow: 0 0 8px #33ff66; flex-shrink: 0; }
      .copy { font-size: 12.5px; line-height: 1.35; }
      .copy strong { color: #a7f3d0; font-weight: 700; }
      .sub { display: block; font-size: 11px; color: #16a34a; margin-top: 2px; }
      .actions { display: flex; gap: 7px; flex-shrink: 0; }
      button {
        font-family: inherit;
        font-size: 11.5px;
        font-weight: 700;
        padding: 5px 10px;
        border: 1px solid #33ff66;
        cursor: pointer;
        white-space: nowrap;
      }
      .keep { background: #33ff66; color: #060d08; }
      .cont { background: transparent; color: #33ff66; }
    `,
    modern: `
      .card {
        font-family: -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, sans-serif;
        display: flex;
        flex-direction: column;
        border-radius: 14px;
        background: rgba(11, 17, 32, 0.94);
        color: #f8fafc;
        border: 1px solid rgba(16, 185, 129, 0.45);
        box-shadow: 0 12px 32px rgba(0, 0, 0, 0.35);
        backdrop-filter: blur(10px);
        max-width: min(560px, calc(100vw - 24px));
        animation: slideIn 0.24s ease-out;
      }
      .titlebar { display: none; }
      .body { display: flex; align-items: center; gap: 14px; padding: 11px 14px; }
      .dot {
        width: 10px; height: 10px; border-radius: 50%;
        background: #10b981;
        box-shadow: 0 0 0 4px rgba(16, 185, 129, 0.2);
        flex-shrink: 0;
      }
      .copy { font-size: 13px; line-height: 1.35; }
      .copy strong { color: #34d399; font-weight: 700; }
      .sub { display: block; font-size: 11.5px; color: #94a3b8; margin-top: 1px; }
      .actions { display: flex; align-items: center; gap: 7px; flex-shrink: 0; }
      button {
        font-family: inherit; font-size: 12px; font-weight: 600;
        padding: 6px 11px; border-radius: 8px; border: 1px solid transparent;
        cursor: pointer; white-space: nowrap;
      }
      .keep { background: #10b981; color: #022c22; }
      .keep:hover { background: #34d399; }
      .cont { background: rgba(255, 255, 255, 0.08); color: #cbd5e1; border-color: rgba(255, 255, 255, 0.14); }
      .cont:hover { background: rgba(255, 255, 255, 0.16); color: #ffffff; }
    `
  };

  const style = document.createElement('style');
  style.textContent = `
    @keyframes slideIn {
      from { opacity: 0; transform: translateY(-10px); }
      to { opacity: 1; transform: translateY(0); }
    }
    ${themeCss[theme] || themeCss.win95}
  `;

  const card = document.createElement('div');
  card.className = 'card';

  const titlebar = document.createElement('div');
  titlebar.className = 'titlebar';
  titlebar.textContent =
    theme === 'crt'
      ? '> STREAK_GUARD.EXE // ACTIVE'
      : theme === 'gameboy'
        ? 'STREAK ALERT!'
        : 'Logout Streak Tracker — Warning';

  const body = document.createElement('div');
  body.className = 'body';

  const dot = document.createElement('span');
  dot.className = 'dot';

  const copy = document.createElement('div');
  copy.className = 'copy';
  const headline = document.createElement('span');
  headline.append('You\u2019re on a ');
  const strong = document.createElement('strong');
  strong.textContent = payload.streakText;
  headline.append(strong, ` streak on ${payload.label}`);

  const sub = document.createElement('span');
  sub.className = 'sub';
  sub.textContent = 'Sure you want to log in and break your streak?';
  copy.append(headline, sub);

  const actions = document.createElement('div');
  actions.className = 'actions';

  const keepBtn = document.createElement('button');
  keepBtn.type = 'button';
  keepBtn.className = 'keep';
  keepBtn.textContent = 'Keep Streak';
  keepBtn.addEventListener('click', () => {
    chrome.runtime.sendMessage({ type: 'CLOSE_SENDER_TAB' }).catch(() => {});
  });

  const contBtn = document.createElement('button');
  contBtn.type = 'button';
  contBtn.className = 'cont';
  contBtn.textContent = 'Continue';
  contBtn.addEventListener('click', () => {
    chrome.runtime.sendMessage({ type: 'SNOOZE_SPEEDBUMP', siteId: payload.siteId }).catch(() => {});
    host.remove();
  });

  actions.append(keepBtn, contBtn);
  body.append(dot, copy, actions);
  card.append(titlebar, body);
  shadow.append(style, card);
  document.documentElement.appendChild(host);
}

async function maybeInjectSpeedBump(tabId, rawUrl) {
  if (!rawUrl || (!rawUrl.startsWith('http://') && !rawUrl.startsWith('https://'))) return;
  let hostname;
  try {
    hostname = new URL(rawUrl).hostname;
  } catch {
    return;
  }

  const settings = await getStoredSettings();
  if (!settings.speedBumpEnabled) return;

  const sites = await getStoredSites();
  const matched = sites.find(
    (s) => s.isLoggedOut && typeof s.streakStart === 'number' && domainMatches(hostname, s.domain)
  );
  if (!matched) return;

  const now = Date.now();
  const { [STORAGE_KEY_SPEEDBUMP_SNOOZE]: snoozeMap = {} } =
    await chrome.storage.session.get(STORAGE_KEY_SPEEDBUMP_SNOOZE);
  if (snoozeMap[matched.id] && now - snoozeMap[matched.id] < SPEEDBUMP_SNOOZE_MS) {
    return;
  }

  const hasPerm = await chrome.permissions.contains({
    origins: [`*://*.${normalizeDomain(matched.domain)}/*`]
  });
  if (!hasPerm) return;

  const streakMs = Math.max(0, now - matched.streakStart);
  const streakText = streakMs < 60000 ? 'fresh' : formatDurationShort(streakMs);

  try {
    await chrome.scripting.executeScript({
      target: { tabId },
      func: injectSpeedBumpOverlay,
      args: [{ siteId: matched.id, label: matched.label, streakText, theme: settings.theme || 'win95' }]
    });
  } catch (err) {
    console.warn('Speed-bump injection skipped:', err?.message || err);
  }
}

// --- Top-Level Event Listeners (MV3 synchronous registration) ---

chrome.runtime.onInstalled.addListener(async (details) => {
  try {
    if (details.reason === 'install') {
      await withStorageLock(async () => {
        const existing = await chrome.storage.local.get(STORAGE_KEY_SITES);
        if (!Array.isArray(existing[STORAGE_KEY_SITES])) {
          const defaults = createDefaultSites(Date.now());
          await chrome.storage.local.set({ [STORAGE_KEY_SITES]: defaults });
        }
      });
    }
    await ensureSyncAlarm();
    const { settings } = await syncAllSites({ notifyOnBreak: false });
    await syncDailyDigestAlarm(settings);
  } catch (err) {
    console.error('Initialization error:', err);
  }
});

chrome.runtime.onStartup.addListener(async () => {
  try {
    await ensureSyncAlarm();
    const { settings } = await syncAllSites({ notifyOnBreak: false });
    await syncDailyDigestAlarm(settings);
  } catch (err) {
    console.error('Startup sync error:', err);
  }
});

chrome.alarms.onAlarm.addListener(async (alarm) => {
  try {
    if (alarm.name === SYNC_ALARM_NAME) {
      await syncAllSites({ notifyOnBreak: true });
    } else if (alarm.name === DAILY_DIGEST_ALARM_NAME) {
      const settings = await getStoredSettings();
      if (settings.dailyDigestEnabled) {
        await sendDailyDigestNotification();
      }
    }
  } catch (err) {
    console.error('Alarm handler error:', err);
  }
});

chrome.tabs.onUpdated.addListener(async (tabId, changeInfo, tab) => {
  try {
    if (changeInfo.url) {
      await recordSiteVisit(changeInfo.url);
    } else if (changeInfo.status === 'complete' && tab?.url) {
      await recordSiteVisit(tab.url);
      await maybeInjectSpeedBump(tabId, tab.url);
    }
  } catch (err) {
    console.warn('Tab visit tracking error:', err?.message || err);
  }
});

chrome.tabs.onActivated.addListener(async ({ tabId }) => {
  try {
    const tab = await chrome.tabs.get(tabId);
    if (tab?.url) {
      await recordSiteVisit(tab.url);
    }
  } catch (err) {
    // Tab may have closed before get() resolved
  }
});

// Handles custom sites & edits when Chrome's native permission prompt closes the popup
// before popup.js can finish sending ADD_SITE or UPDATE_SITE.
chrome.permissions.onAdded.addListener(async () => {
  try {
    await withStorageLock(async () => {
      const { [STORAGE_KEY_PENDING_SITE]: pending } = await chrome.storage.local.get(STORAGE_KEY_PENDING_SITE);
      if (!pending || !pending.domain) return;

      const domain = normalizeDomain(pending.domain);
      const cookieName = normalizeCookieNameString(pending.cookieName);
      const hasPerm = await chrome.permissions.contains({ origins: [`*://*.${domain}/*`] });
      if (!hasPerm) return;

      await chrome.storage.local.remove(STORAGE_KEY_PENDING_SITE);

      const list = await getStoredSites();
      const now = Date.now();
      const cookiePresent = cookieName ? await checkAuthCookieExists(domain, cookieName) : null;

      if (pending.action === 'edit' && pending.siteId) {
        const site = list.find((s) => s.id === pending.siteId);
        if (!site) return;
        site.label = String(pending.label || site.label).trim();
        site.domain = domain;
        site.cookieName = cookieName;
        site.goalDays = normalizeGoalDays(pending.goalDays);
        if (cookiePresent !== null) {
          site.mode = 'auto';
          const endedDurationMs = applyStateTransition(site, !cookiePresent, now);
          if (endedDurationMs !== null) await clearMilestone(site.id);
        }
        await saveSitesAndBadge(list);
        return;
      }

      if (!pending.label) return;
      const alreadyExists = list.some(
        (s) => s.domain === domain && s.cookieName === cookieName && s.label === pending.label
      );
      if (alreadyExists) return;

      const isLoggedOut = cookiePresent === null ? true : !cookiePresent;
      list.push({
        id: crypto.randomUUID(),
        label: String(pending.label).trim(),
        domain,
        cookieName,
        isLoggedOut,
        streakStart: isLoggedOut ? now : null,
        longestStreakMs: 0,
        goalDays: normalizeGoalDays(pending.goalDays),
        lastVisitedAt: null,
        mode: cookiePresent !== null ? 'auto' : 'manual',
        history: []
      });

      await saveSitesAndBadge(list);
    });
  } catch (err) {
    console.error('Permission added handler error:', err);
  }
});

chrome.cookies.onChanged.addListener(async (changeInfo) => {
  try {
    // Only inspect domain, name, removed, and cause. NEVER access changeInfo.cookie.value.
    const { cookie, removed, cause } = changeInfo;
    if (!cookie) return;

    // Ignore transient removal emitted right before a cookie value is overwritten/refreshed.
    if (removed && cause === 'overwrite') return;

    const cookieDomain = cookie.domain;
    const cookieName = cookie.name;

    await withStorageLock(async () => {
      // If a guided logout detection session is active for this domain, record removed cookie names.
      if (removed) {
        const { [STORAGE_KEY_DETECT_SESSION]: detectSession } = await chrome.storage.local.get(STORAGE_KEY_DETECT_SESSION);
        if (detectSession && domainMatches(cookieDomain, detectSession.domain)) {
          const removedNames = Array.isArray(detectSession.removedNames) ? detectSession.removedNames : [];
          if (!removedNames.includes(cookieName)) {
            removedNames.push(cookieName);
            detectSession.removedNames = removedNames;
            await chrome.storage.local.set({ [STORAGE_KEY_DETECT_SESSION]: detectSession });
          }
        }
      }

      const sites = await getStoredSites();
      const settings = await getStoredSettings();
      const matching = sites.filter(
        (site) =>
          site.mode === 'auto' &&
          parseCookieNames(site.cookieName).includes(cookieName) &&
          domainMatches(cookieDomain, site.domain)
      );

      if (matching.length === 0) return;

      const now = Date.now();
      let updated = false;

      for (const site of matching) {
        let nextIsLoggedOut;
        if (removed) {
          // Confirm ALL configured auth cookies are absent before starting a streak.
          const stillExists = await checkAuthCookieExists(site.domain, site.cookieName);
          nextIsLoggedOut = stillExists === null ? true : !stillExists;
        } else {
          nextIsLoggedOut = false;
        }

        if (site.isLoggedOut !== nextIsLoggedOut) {
          const endedDurationMs = applyStateTransition(site, nextIsLoggedOut, now);
          updated = true;

          if (endedDurationMs !== null) {
            await clearMilestone(site.id);
            if (settings.notifyStreakEnded && endedDurationMs >= 60000) {
              await sendNotification(
                `streak-ended-${site.id}-${now}`,
                `${site.label} Streak Ended`,
                `Logged back in after ${formatDurationShort(endedDurationMs)}. Best: ${formatDurationShort(site.longestStreakMs)}.`
              );
            }
          }
        }
      }

      if (updated) {
        await saveSitesAndBadge(sites);
      }
    });
  } catch (err) {
    console.error('Cookie change handler error:', err);
  }
});

chrome.runtime.onMessage.addListener((message, sender, sendResponse) => {
  (async () => {
    try {
      switch (message?.type) {
        case 'SYNC_ALL': {
          await ensureSyncAlarm();
          const result = await syncAllSites({ notifyOnBreak: false });
          const { [STORAGE_KEY_DETECT_SESSION]: detectSession = null } =
            await chrome.storage.local.get(STORAGE_KEY_DETECT_SESSION);
          sendResponse({ ok: true, ...result, detectSession });
          return;
        }

        case 'SCAN_COOKIES': {
          const cookies = await scanCookieNames(message.domain);
          sendResponse({ ok: true, cookies });
          return;
        }

        case 'START_DETECT': {
          const detectSession = await startDetectSession(message);
          sendResponse({ ok: true, detectSession });
          return;
        }

        case 'FINISH_DETECT': {
          const result = await finishDetectSession();
          sendResponse({ ok: true, ...result });
          return;
        }

        case 'CANCEL_DETECT': {
          await chrome.storage.local.remove(STORAGE_KEY_DETECT_SESSION);
          sendResponse({ ok: true });
          return;
        }

        case 'TOGGLE_SITE': {
          const { siteId } = message;
          const sites = await withStorageLock(async () => {
            const list = await getStoredSites();
            const site = list.find((s) => s.id === siteId);
            if (!site) throw new Error('Site not found');

            const now = Date.now();
            if (site.mode === 'auto') {
              site.mode = 'manual';
            }

            const endedDurationMs = applyStateTransition(site, !site.isLoggedOut, now);
            if (endedDurationMs !== null) {
              await clearMilestone(site.id);
            }

            await saveSitesAndBadge(list);
            return list;
          });
          sendResponse({ ok: true, sites });
          return;
        }

        case 'SET_MODE': {
          const { siteId, mode } = message;
          const sites = await withStorageLock(async () => {
            const list = await getStoredSites();
            const site = list.find((s) => s.id === siteId);
            if (!site) throw new Error('Site not found');

            if (mode === 'auto' && parseCookieNames(site.cookieName).length > 0) {
              const cookiePresent = await checkAuthCookieExists(site.domain, site.cookieName);
              if (cookiePresent === null) {
                throw new Error('Host permission required for auto detection');
              }
              site.mode = 'auto';
              const endedDurationMs = applyStateTransition(site, !cookiePresent, Date.now());
              if (endedDurationMs !== null) {
                await clearMilestone(site.id);
              }
            } else {
              site.mode = 'manual';
            }

            await saveSitesAndBadge(list);
            return list;
          });
          sendResponse({ ok: true, sites });
          return;
        }

        case 'ADD_SITE': {
          const label = String(message.label || '').trim();
          const domain = normalizeDomain(message.domain);
          const cookieName = normalizeCookieNameString(message.cookieName);
          const goalDays = normalizeGoalDays(message.goalDays);
          const requestedMode = message.mode === 'auto' && cookieName ? 'auto' : 'manual';

          if (!label || !domain) {
            throw new Error('Label and domain are required');
          }

          const result = await withStorageLock(async () => {
            const list = await getStoredSites();
            const now = Date.now();

            let mode = requestedMode;
            let isLoggedOut = typeof message.initialLoggedOut === 'boolean' ? message.initialLoggedOut : true;
            let streakStart = isLoggedOut ? now : null;

            if (mode === 'auto') {
              const cookiePresent = await checkAuthCookieExists(domain, cookieName);
              if (cookiePresent === null) {
                mode = 'manual';
              } else {
                isLoggedOut = !cookiePresent;
                streakStart = isLoggedOut ? now : null;
              }
            }

            const existing = list.find((s) => s.domain === domain);
            if (existing) {
              existing.label = label;
              existing.cookieName = cookieName;
              existing.goalDays = goalDays ?? existing.goalDays ?? null;
              existing.mode = mode;
              const endedDurationMs = applyStateTransition(existing, isLoggedOut, now);
              if (endedDurationMs !== null) {
                await clearMilestone(existing.id);
              }
              await saveSitesAndBadge(list);
              return { sites: list, site: existing, deduplicated: true };
            }

            const newSite = {
              id: crypto.randomUUID(),
              label,
              domain,
              cookieName,
              isLoggedOut,
              streakStart,
              longestStreakMs: 0,
              goalDays,
              lastVisitedAt: null,
              mode,
              history: []
            };

            list.push(newSite);
            await saveSitesAndBadge(list);
            return { sites: list, site: newSite };
          });

          sendResponse({ ok: true, ...result });
          return;
        }

        case 'UPDATE_SITE': {
          const { siteId } = message;
          const label = String(message.label || '').trim();
          const domain = normalizeDomain(message.domain);
          const cookieName = normalizeCookieNameString(message.cookieName);
          const goalDays = normalizeGoalDays(message.goalDays);
          const requestedMode = message.mode === 'auto' && cookieName ? 'auto' : 'manual';

          if (!siteId || !label || !domain) {
            throw new Error('Label and domain are required');
          }

          const result = await withStorageLock(async () => {
            const list = await getStoredSites();
            const site = list.find((s) => s.id === siteId);
            if (!site) throw new Error('Site not found');

            site.label = label;
            site.domain = domain;
            site.cookieName = cookieName;
            site.goalDays = goalDays;

            if (requestedMode === 'auto' && cookieName) {
              const cookiePresent = await checkAuthCookieExists(domain, cookieName);
              if (cookiePresent === null) {
                site.mode = 'manual';
              } else {
                site.mode = 'auto';
                const endedDurationMs = applyStateTransition(site, !cookiePresent, Date.now());
                if (endedDurationMs !== null) {
                  await clearMilestone(site.id);
                }
              }
            } else {
              site.mode = 'manual';
            }

            await saveSitesAndBadge(list);
            return { sites: list, site };
          });

          sendResponse({ ok: true, ...result });
          return;
        }

        case 'DELETE_SITE': {
          const { siteId } = message;
          const sites = await withStorageLock(async () => {
            const list = await getStoredSites();
            const filtered = list.filter((s) => s.id !== siteId);
            await clearMilestone(siteId);
            await saveSitesAndBadge(filtered);
            return filtered;
          });
          sendResponse({ ok: true, sites });
          return;
        }

        case 'UPDATE_SETTINGS': {
          const nextSettings = await withStorageLock(async () => {
            const current = await getStoredSettings();
            const merged = {
              notifyMilestones:
                typeof message.settings?.notifyMilestones === 'boolean'
                  ? message.settings.notifyMilestones
                  : current.notifyMilestones,
              notifyStreakEnded:
                typeof message.settings?.notifyStreakEnded === 'boolean'
                  ? message.settings.notifyStreakEnded
                  : current.notifyStreakEnded,
              dailyDigestEnabled:
                typeof message.settings?.dailyDigestEnabled === 'boolean'
                  ? message.settings.dailyDigestEnabled
                  : current.dailyDigestEnabled,
              dailyDigestTime:
                typeof message.settings?.dailyDigestTime === 'string' &&
                /^\d{2}:\d{2}$/.test(message.settings.dailyDigestTime)
                  ? message.settings.dailyDigestTime
                  : current.dailyDigestTime,
              speedBumpEnabled:
                typeof message.settings?.speedBumpEnabled === 'boolean'
                  ? message.settings.speedBumpEnabled
                  : current.speedBumpEnabled,
              theme: VALID_THEMES.has(message.settings?.theme)
                ? message.settings.theme
                : current.theme
            };
            await writeSyncedKey(STORAGE_KEY_SETTINGS, merged);
            return merged;
          });
          await syncDailyDigestAlarm(nextSettings);
          sendResponse({ ok: true, settings: nextSettings });
          return;
        }

        case 'TEST_DIGEST': {
          await sendDailyDigestNotification();
          sendResponse({ ok: true });
          return;
        }

        case 'CLOSE_SENDER_TAB': {
          if (sender?.tab?.id) {
            await chrome.tabs.remove(sender.tab.id);
          }
          sendResponse({ ok: true });
          return;
        }

        case 'SNOOZE_SPEEDBUMP': {
          if (message.siteId) {
            const { [STORAGE_KEY_SPEEDBUMP_SNOOZE]: snoozeMap = {} } =
              await chrome.storage.session.get(STORAGE_KEY_SPEEDBUMP_SNOOZE);
            snoozeMap[message.siteId] = Date.now();
            await chrome.storage.session.set({ [STORAGE_KEY_SPEEDBUMP_SNOOZE]: snoozeMap });
          }
          sendResponse({ ok: true });
          return;
        }

        case 'IMPORT_BACKUP': {
          const rawSites = message.sites;
          if (!Array.isArray(rawSites)) {
            throw new Error('Backup file must contain a sites array');
          }
          const sanitized = rawSites.map(sanitizeImportedSite).filter(Boolean);
          if (sanitized.length === 0 && rawSites.length > 0) {
            throw new Error('No valid site entries found in backup');
          }

          await withStorageLock(async () => {
            await writeSyncedKey(STORAGE_KEY_SITES, sanitized);
            if (message.settings && typeof message.settings === 'object') {
              const current = await getStoredSettings();
              const merged = {
                notifyMilestones:
                  typeof message.settings.notifyMilestones === 'boolean'
                    ? message.settings.notifyMilestones
                    : current.notifyMilestones,
                notifyStreakEnded:
                  typeof message.settings.notifyStreakEnded === 'boolean'
                    ? message.settings.notifyStreakEnded
                    : current.notifyStreakEnded,
                dailyDigestEnabled:
                  typeof message.settings.dailyDigestEnabled === 'boolean'
                    ? message.settings.dailyDigestEnabled
                    : current.dailyDigestEnabled,
                dailyDigestTime:
                  typeof message.settings.dailyDigestTime === 'string'
                    ? message.settings.dailyDigestTime
                    : current.dailyDigestTime,
                speedBumpEnabled:
                  typeof message.settings.speedBumpEnabled === 'boolean'
                    ? message.settings.speedBumpEnabled
                    : current.speedBumpEnabled,
                theme: VALID_THEMES.has(message.settings.theme)
                  ? message.settings.theme
                  : current.theme
              };
              await writeSyncedKey(STORAGE_KEY_SETTINGS, merged);
            }
          });

          const synced = await syncAllSites({ notifyOnBreak: false });
          sendResponse({ ok: true, ...synced });
          return;
        }

        default:
          sendResponse({ ok: false, error: 'Unknown message type' });
      }
    } catch (err) {
      sendResponse({ ok: false, error: err?.message || 'Unexpected error' });
    }
  })();

  return true; // Keep message channel open for async response
});
