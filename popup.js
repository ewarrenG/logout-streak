// Logout Streak Tracker — Popup UI Script

const SITE_PRESETS = [
  { label: 'X', domain: 'x.com', cookieName: 'auth_token' },
  { label: 'Reddit', domain: 'reddit.com', cookieName: 'token_v2, reddit_session' },
  { label: 'Facebook', domain: 'facebook.com', cookieName: 'c_user' },
  { label: 'TikTok', domain: 'tiktok.com', cookieName: 'sessionid' },
  { label: 'YouTube', domain: 'youtube.com', cookieName: 'SID, __Secure-3PSID' },
  { label: 'Wealthfront', domain: 'wealthfront.com', cookieName: 'token' },
  { label: 'ESPN', domain: 'espn.com', cookieName: 'ESPN-ONESITE.WEB-PROD.token, espnAuth' },
  { label: 'Banking (Manual)', domain: '', cookieName: '', mode: 'manual' }
];

const MS_PER_DAY = 86400000;
const MS_PER_HOUR = 3600000;

const STREAK_RANKS = [
  { id: 'legend', label: '🔥 Legend', minMs: 30 * MS_PER_DAY, className: 'rank-legend' },
  { id: 'diamond', label: '💎 Diamond', minMs: 14 * MS_PER_DAY, className: 'rank-diamond' },
  { id: 'gold', label: '🥇 Gold', minMs: 7 * MS_PER_DAY, className: 'rank-gold' },
  { id: 'silver', label: '🥈 Silver', minMs: 3 * MS_PER_DAY, className: 'rank-silver' },
  { id: 'bronze', label: '🥉 Bronze', minMs: 1 * MS_PER_DAY, className: 'rank-bronze' },
  { id: 'spark', label: '⚡ Spark', minMs: 1 * MS_PER_HOUR, className: 'rank-spark' }
];

const LEVEL_TITLES = [
  'Apprentice',
  'Unplugged',
  'Focused',
  'Zen Mode',
  'Digital Monk',
  'Ghost',
  'Untouchable',
  'Legend'
];

const TROPHY_DEFS = [
  {
    id: 'first-spark',
    emoji: '⚡',
    name: 'First Spark',
    desc: 'Stay logged out of any site for 1 hour',
    check: (ctx) => ctx.maxStreakMs >= MS_PER_HOUR
  },
  {
    id: 'day-one',
    emoji: '🥉',
    name: 'Day One',
    desc: 'Reach a 24-hour logout streak on any site',
    check: (ctx) => ctx.maxStreakMs >= MS_PER_DAY
  },
  {
    id: 'clean-sweep',
    emoji: '✨',
    name: 'Clean Sweep',
    desc: 'Stay logged out of all tracked sites at once',
    check: (ctx) => ctx.totalSites >= 2 && ctx.activeSites === ctx.totalSites
  },
  {
    id: 'no-peek-pro',
    emoji: '🙈',
    name: 'No-Peek Pro',
    desc: 'Logged out and unvisited for 24h+ on any site',
    check: (ctx) => ctx.hasNoPeekDay
  },
  {
    id: 'record-breaker',
    emoji: '🚀',
    name: 'Record Breaker',
    desc: 'Beat a previous streak record on any site',
    check: (ctx) => ctx.hasRecordBreak
  },
  {
    id: 'week-warrior',
    emoji: '🥇',
    name: 'Week Warrior',
    desc: 'Hit a 7-day logout streak on any site',
    check: (ctx) => ctx.maxStreakMs >= 7 * MS_PER_DAY
  },
  {
    id: 'ghost-mode',
    emoji: '👻',
    name: 'Ghost Mode',
    desc: 'Go 7+ days without visiting a tracked site',
    check: (ctx) => ctx.hasGhostWeek
  },
  {
    id: 'iron-will',
    emoji: '🔥',
    name: 'Iron Will',
    desc: 'Reach a 30-day logout streak on any site',
    check: (ctx) => ctx.maxStreakMs >= 30 * MS_PER_DAY
  }
];

const confettiCanvas = document.getElementById('confetti-canvas');
const siteListEl = document.getElementById('site-list');
const activeSummaryEl = document.getElementById('active-summary');
const toastEl = document.getElementById('toast');

// XP Bar & Trophies
const openDashboardBtn = document.getElementById('open-dashboard-btn');
const xpLevelLabelEl = document.getElementById('xp-level-label');
const xpPointsLabelEl = document.getElementById('xp-points-label');
const xpFillEl = document.getElementById('xp-fill');
const openTrophiesBtn = document.getElementById('open-trophies-btn');
const trophyCountBadgeEl = document.getElementById('trophy-count-badge');
const trophiesDialog = document.getElementById('trophies-dialog');
const trophiesSubtitleEl = document.getElementById('trophies-subtitle');
const trophiesListEl = document.getElementById('trophies-list');
const closeTrophiesBtn = document.getElementById('close-trophies-btn');
const doneTrophiesBtn = document.getElementById('done-trophies-btn');
const celebrateNowBtn = document.getElementById('celebrate-now-btn');

// Banners
const detectBannerEl = document.getElementById('detect-banner');
const detectBannerTitleEl = document.getElementById('detect-banner-title');
const detectBannerDescEl = document.getElementById('detect-banner-desc');
const finishDetectBtn = document.getElementById('finish-detect-btn');
const cancelDetectBtn = document.getElementById('cancel-detect-btn');

const currentTabBannerEl = document.getElementById('current-tab-banner');
const currentTabTextEl = document.getElementById('current-tab-text');
const tabAutoDetectBtn = document.getElementById('tab-auto-detect-btn');
const tabManualBtn = document.getElementById('tab-manual-btn');

// Add / Edit Site Dialog
const siteDialog = document.getElementById('site-dialog');
const siteForm = document.getElementById('site-form');
const modalTitleEl = document.getElementById('modal-title');
const quickFillSectionEl = document.getElementById('quick-fill-section');
const useCurrentTabBtn = document.getElementById('use-current-tab-btn');
const presetChipsEl = document.getElementById('preset-chips');

const labelInput = document.getElementById('site-label');
const domainInput = document.getElementById('site-domain');
const cookieInput = document.getElementById('site-cookie');
const goalInput = document.getElementById('site-goal');

const modeAutoBtn = document.getElementById('mode-auto-btn');
const modeManualBtn = document.getElementById('mode-manual-btn');
const autoModeFieldsEl = document.getElementById('auto-mode-fields');
const manualModeFieldsEl = document.getElementById('manual-mode-fields');
const initialStatusFieldEl = document.getElementById('initial-status-field');
const initLoggedInBtn = document.getElementById('init-logged-in-btn');
const initLoggedOutBtn = document.getElementById('init-logged-out-btn');

const startDetectBtn = document.getElementById('start-detect-btn');
const scanCookiesBtn = document.getElementById('scan-cookies-btn');
const cookiePickerEl = document.getElementById('cookie-picker');
const cookiePickerTitleEl = document.getElementById('cookie-picker-title');
const cookiePickerListEl = document.getElementById('cookie-picker-list');
const toggleNoiseBtn = document.getElementById('toggle-noise-btn');
const closePickerBtn = document.getElementById('close-picker-btn');
const formErrorEl = document.getElementById('form-error');
const submitSiteBtn = document.getElementById('submit-site-btn');

const openAddBtn = document.getElementById('open-add-btn');
const closeSiteBtn = document.getElementById('close-site-btn');
const cancelSiteBtn = document.getElementById('cancel-site-btn');

// Settings Dialog
const settingsDialog = document.getElementById('settings-dialog');
const openSettingsBtn = document.getElementById('open-settings-btn');
const closeSettingsBtn = document.getElementById('close-settings-btn');
const doneSettingsBtn = document.getElementById('done-settings-btn');
const themeOptionBtns = document.querySelectorAll('[data-theme-choice]');
const settingSpeedBumpEl = document.getElementById('setting-speed-bump');
const settingMilestonesEl = document.getElementById('setting-milestones');
const settingStreakEndedEl = document.getElementById('setting-streak-ended');
const settingDailyDigestEl = document.getElementById('setting-daily-digest');
const digestTimeRowEl = document.getElementById('digest-time-row');
const settingDigestTimeEl = document.getElementById('setting-digest-time');
const testDigestBtn = document.getElementById('test-digest-btn');
const exportBackupBtn = document.getElementById('export-backup-btn');
const importBackupBtn = document.getElementById('import-backup-btn');
const importFileInput = document.getElementById('import-file-input');

let currentSites = [];
let currentSettings = {
  notifyMilestones: true,
  notifyStreakEnded: true,
  dailyDigestEnabled: false,
  dailyDigestTime: '20:00',
  speedBumpEnabled: true,
  theme: 'win95'
};

function applyTheme(theme) {
  const active = ['win95', 'gameboy', 'crt', 'modern'].includes(theme) ? theme : 'win95';
  document.documentElement.dataset.theme = active;
  try {
    localStorage.setItem('lst_theme', active);
  } catch {}
  for (const btn of themeOptionBtns) {
    btn.classList.toggle('active', btn.dataset.themeChoice === active);
  }
}

try {
  const cachedTheme = localStorage.getItem('lst_theme');
  if (cachedTheme) applyTheme(cachedTheme);
} catch {}
let activeDetectSession = null;
let activeTabInfo = null;

let editingSiteId = null;
let selectedMode = 'auto';
let initialLoggedOut = false;
let scannedCookies = [];
let pickerHeadingOverride = null;
let showAllCookies = false;
let toastTimer = null;
const expandedHistoryIds = new Set();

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

function isValidDomain(domain) {
  return /^[a-z0-9](?:[a-z0-9-]{0,61}[a-z0-9])?(?:\.[a-z0-9](?:[a-z0-9-]{0,61}[a-z0-9])?)+$/.test(domain);
}

function parseCookieNames(str) {
  const seen = new Set();
  const out = [];
  for (const part of String(str || '').split(',')) {
    const clean = part.trim();
    if (clean && !seen.has(clean)) {
      seen.add(clean);
      out.push(clean);
    }
  }
  return out;
}

function domainToLabel(domain) {
  const base = domain.split('.')[0] || domain;
  return base.charAt(0).toUpperCase() + base.slice(1);
}

function formatLiveDuration(ms) {
  const totalSeconds = Math.floor(Math.max(0, ms) / 1000);
  const days = Math.floor(totalSeconds / 86400);
  const hours = Math.floor((totalSeconds % 86400) / 3600);
  const minutes = Math.floor((totalSeconds % 3600) / 60);
  const seconds = totalSeconds % 60;

  if (days > 0) return `${days}d ${hours}h ${minutes}m`;
  if (hours > 0) return `${hours}h ${minutes}m ${seconds}s`;
  if (minutes > 0) return `${minutes}m ${seconds}s`;
  return `${seconds}s`;
}

function formatCompactDuration(ms) {
  if (!ms || ms < 1000) return '—';
  const totalSeconds = Math.floor(ms / 1000);
  const days = Math.floor(totalSeconds / 86400);
  const hours = Math.floor((totalSeconds % 86400) / 3600);
  const minutes = Math.floor((totalSeconds % 3600) / 60);

  if (days > 0) return `${days}d ${hours}h`;
  if (hours > 0) return `${hours}h ${minutes}m`;
  if (minutes > 0) return `${minutes}m`;
  return `${totalSeconds}s`;
}

function formatBestDuration(ms) {
  return `Best: ${formatCompactDuration(ms)}`;
}

function formatShortDate(ts) {
  if (!ts) return 'Past';
  return new Date(ts).toLocaleDateString(undefined, { month: 'short', day: 'numeric' });
}

function formatLastVisited(ts, now) {
  if (typeof ts !== 'number' || !Number.isFinite(ts)) {
    return 'Last visited: Not yet';
  }
  const diffMs = Math.max(0, now - ts);
  if (diffMs < 60000) return 'Last visited: Just now';
  return `Last visited: ${formatCompactDuration(diffMs)} ago`;
}

function getRankForDuration(ms) {
  for (const rank of STREAK_RANKS) {
    if (ms >= rank.minMs) return rank;
  }
  return null;
}

function isSiteNoPeek(site, now, minMs = MS_PER_DAY) {
  if (!site.isLoggedOut || typeof site.streakStart !== 'number') return false;
  if (now - site.streakStart < minMs) return false;
  if (typeof site.lastVisitedAt !== 'number') return true;
  return now - site.lastVisitedAt >= minMs;
}

function computeGamification(sites, now) {
  let totalXp = 0;
  let maxStreakMs = 0;
  let activeSites = 0;
  let hasNoPeekDay = false;
  let hasGhostWeek = false;
  let hasRecordBreak = false;

  for (const site of sites) {
    const activeMs =
      site.isLoggedOut && typeof site.streakStart === 'number'
        ? Math.max(0, now - site.streakStart)
        : 0;
    if (site.isLoggedOut) activeSites += 1;

    const history = Array.isArray(site.history) ? site.history : [];
    const pastMs = history.reduce((sum, h) => sum + (h.durationMs || 0), 0);
    const siteBest = Math.max(site.longestStreakMs || 0, activeMs);
    if (siteBest > maxStreakMs) maxStreakMs = siteBest;

    // 2 XP per logged-out hour, 1.5x bonus (3 XP/hr) on active No-Peek streaks (24h+ unvisited)
    const noPeek24 = isSiteNoPeek(site, now, MS_PER_DAY);
    if (noPeek24) hasNoPeekDay = true;
    if (isSiteNoPeek(site, now, 7 * MS_PER_DAY)) hasGhostWeek = true;

    if (history.length > 0) {
      const prevMax = Math.max(...history.map((h) => h.durationMs || 0));
      if (activeMs > prevMax && prevMax >= 60000) hasRecordBreak = true;
    }

    const activeHours = activeMs / MS_PER_HOUR;
    const pastHours = pastMs / MS_PER_HOUR;
    totalXp += Math.floor(pastHours * 2 + activeHours * (noPeek24 ? 3 : 2));
  }

  // Smooth progressive leveling: each level requires 100 * level XP
  let level = 1;
  let xpIntoLevel = totalXp;
  let xpForNext = 100;
  while (xpIntoLevel >= xpForNext && level < 50) {
    xpIntoLevel -= xpForNext;
    level += 1;
    xpForNext = level * 100;
  }

  const title = LEVEL_TITLES[Math.min(level - 1, LEVEL_TITLES.length - 1)];
  const ctx = {
    totalSites: sites.length,
    activeSites,
    maxStreakMs,
    hasNoPeekDay,
    hasGhostWeek,
    hasRecordBreak
  };
  const trophies = TROPHY_DEFS.map((t) => ({ ...t, unlocked: Boolean(t.check(ctx)) }));
  const unlockedIds = trophies.filter((t) => t.unlocked).map((t) => t.id);

  return {
    totalXp,
    level,
    title,
    xpIntoLevel,
    xpForNext,
    pct: Math.min(100, Math.round((xpIntoLevel / xpForNext) * 100)),
    trophies,
    unlockedIds
  };
}

function updateXpAndTrophiesUI(sites, now = Date.now()) {
  const g = computeGamification(sites, now);
  xpLevelLabelEl.textContent = `Lvl ${g.level} · ${g.title}`;
  xpPointsLabelEl.textContent = `${g.xpIntoLevel} / ${g.xpForNext} XP`;
  xpFillEl.style.width = `${g.pct}%`;

  const unlockedCount = g.unlockedIds.length;
  trophyCountBadgeEl.textContent = String(unlockedCount);
  trophyCountBadgeEl.hidden = unlockedCount === 0;
  return g;
}

function launchConfetti() {
  const ctx = confettiCanvas.getContext('2d');
  if (!ctx) return;

  const dpr = window.devicePixelRatio || 1;
  const w = window.innerWidth;
  const h = window.innerHeight;
  confettiCanvas.width = w * dpr;
  confettiCanvas.height = h * dpr;
  ctx.setTransform(dpr, 0, 0, dpr, 0, 0);

  const colors = ['#10b981', '#34d399', '#f59e0b', '#38bdf8', '#a855f7', '#fb7185'];
  const particles = Array.from({ length: 55 }, () => ({
    x: w * (0.2 + Math.random() * 0.6),
    y: h * 0.18,
    vx: (Math.random() - 0.5) * 6.5,
    vy: -Math.random() * 6 - 2,
    size: 4 + Math.random() * 4,
    rot: Math.random() * Math.PI * 2,
    vrot: (Math.random() - 0.5) * 0.25,
    color: colors[Math.floor(Math.random() * colors.length)],
    life: 1
  }));

  function frame() {
    ctx.clearRect(0, 0, w, h);
    let alive = false;
    for (const p of particles) {
      if (p.life <= 0) continue;
      alive = true;
      p.x += p.vx;
      p.y += p.vy;
      p.vy += 0.22;
      p.rot += p.vrot;
      p.life -= 0.018;

      ctx.save();
      ctx.globalAlpha = Math.max(0, p.life);
      ctx.translate(p.x, p.y);
      ctx.rotate(p.rot);
      ctx.fillStyle = p.color;
      ctx.fillRect(-p.size / 2, -p.size / 2, p.size, p.size * 0.65);
      ctx.restore();
    }
    if (alive) {
      requestAnimationFrame(frame);
    } else {
      ctx.clearRect(0, 0, w, h);
    }
  }
  requestAnimationFrame(frame);
}

async function checkAndCelebrate(sites) {
  const g = computeGamification(sites, Date.now());
  try {
    const stored = await chrome.storage.local.get(['celebratedTrophies', 'celebratedLevel']);
    const prevTrophies = new Set(Array.isArray(stored.celebratedTrophies) ? stored.celebratedTrophies : []);
    const prevLevel = typeof stored.celebratedLevel === 'number' ? stored.celebratedLevel : 1;

    const newlyUnlocked = g.trophies.filter((t) => t.unlocked && !prevTrophies.has(t.id));
    const leveledUp = g.level > prevLevel;

    if (newlyUnlocked.length > 0 || leveledUp) {
      launchConfetti();
      if (newlyUnlocked.length > 0) {
        const first = newlyUnlocked[0];
        showToast(`${first.emoji} Trophy unlocked: ${first.name}!`);
      } else {
        showToast(`🎉 Level up! Lvl ${g.level} · ${g.title}`);
      }
      await chrome.storage.local.set({
        celebratedTrophies: Array.from(new Set([...prevTrophies, ...g.unlockedIds])),
        celebratedLevel: Math.max(prevLevel, g.level)
      });
    }
  } catch (err) {
    console.warn('Celebration check skipped:', err?.message || err);
  }
}

function openTrophiesModal() {
  const g = computeGamification(currentSites, Date.now());
  trophiesSubtitleEl.textContent = `${g.unlockedIds.length} of ${g.trophies.length} unlocked · ${g.totalXp} total XP`;
  trophiesListEl.replaceChildren();

  for (const t of g.trophies) {
    const card = document.createElement('div');
    card.className = `trophy-card ${t.unlocked ? 'unlocked' : 'locked'}`;

    const emoji = document.createElement('span');
    emoji.className = 'trophy-emoji';
    emoji.textContent = t.emoji;

    const info = document.createElement('div');
    info.className = 'trophy-info';
    const name = document.createElement('p');
    name.className = 'trophy-name';
    name.textContent = t.name;
    const desc = document.createElement('p');
    desc.className = 'trophy-desc';
    desc.textContent = t.desc;
    info.append(name, desc);

    card.append(emoji, info);

    if (t.unlocked) {
      const status = document.createElement('span');
      status.className = 'trophy-status';
      status.textContent = 'Unlocked';
      card.appendChild(status);
    }

    trophiesListEl.appendChild(card);
  }

  trophiesDialog.showModal();
}

function formatGoalText(activeMs, goalDays) {
  const goalMs = goalDays * MS_PER_DAY;
  const pct = Math.min(100, Math.floor((activeMs / goalMs) * 100));
  if (activeMs >= goalMs) {
    return { label: `Goal reached! (${goalDays}d)`, pct: 100, reached: true };
  }
  const currentDays = (activeMs / MS_PER_DAY).toFixed(1);
  return { label: `Goal: ${currentDays}d / ${goalDays}d`, pct, reached: false };
}

function showToast(message) {
  if (toastTimer) clearTimeout(toastTimer);
  toastEl.textContent = message;
  toastEl.hidden = false;
  toastTimer = setTimeout(() => {
    toastEl.hidden = true;
  }, 4000);
}

async function sendBgMessage(payload) {
  const response = await chrome.runtime.sendMessage(payload);
  if (!response?.ok) {
    throw new Error(response?.error || 'Action failed');
  }
  return response;
}

function createSvgIcon(paths, size = 15) {
  const svgNS = 'http://www.w3.org/2000/svg';
  const svg = document.createElementNS(svgNS, 'svg');
  svg.setAttribute('viewBox', '0 0 24 24');
  svg.setAttribute('width', String(size));
  svg.setAttribute('height', String(size));
  svg.setAttribute('fill', 'none');
  svg.setAttribute('stroke', 'currentColor');
  svg.setAttribute('stroke-width', '2');
  svg.setAttribute('stroke-linecap', 'round');
  svg.setAttribute('stroke-linejoin', 'round');
  svg.setAttribute('aria-hidden', 'true');

  for (const [tag, attrs] of paths) {
    const el = document.createElementNS(svgNS, tag);
    for (const [k, v] of Object.entries(attrs)) {
      el.setAttribute(k, v);
    }
    svg.appendChild(el);
  }
  return svg;
}

function createEditIcon() {
  return createSvgIcon([
    ['path', { d: 'M12 20h9' }],
    ['path', { d: 'M16.5 3.5a2.121 2.121 0 0 1 3 3L7 19l-4 1 1-4L16.5 3.5z' }]
  ]);
}

function createHistoryIcon() {
  return createSvgIcon([
    ['circle', { cx: '12', cy: '12', r: '10' }],
    ['polyline', { points: '12 6 12 12 16 14' }]
  ]);
}

function createDeleteIcon() {
  return createSvgIcon([
    ['polyline', { points: '3 6 5 6 21 6' }],
    ['path', { d: 'M19 6l-1 14a2 2 0 0 1-2 2H8a2 2 0 0 1-2-2L5 6' }],
    ['path', { d: 'M10 11v6' }],
    ['path', { d: 'M14 11v6' }],
    ['path', { d: 'M9 6V4a1 1 0 0 1 1-1h4a1 1 0 0 1 1 1v2' }]
  ]);
}

function updateSummary(sites) {
  const activeCount = sites.filter((s) => s.isLoggedOut).length;
  const totalCount = sites.length;
  if (totalCount === 0) {
    activeSummaryEl.textContent = 'No sites tracked yet';
    return;
  }
  const streakWord = activeCount === 1 ? 'active streak' : 'active streaks';
  activeSummaryEl.textContent = `${activeCount} ${streakWord} of ${totalCount}`;
}

function renderBanners() {
  if (activeDetectSession && activeDetectSession.domain) {
    detectBannerEl.hidden = false;
    detectBannerTitleEl.textContent = `Detecting auth cookie for ${activeDetectSession.domain}`;
    const removedCount = Array.isArray(activeDetectSession.removedNames)
      ? activeDetectSession.removedNames.length
      : 0;
    detectBannerDescEl.textContent =
      removedCount > 0
        ? `Detected ${removedCount} cookie change${removedCount === 1 ? '' : 's'}! Click "I Signed Out" to finish.`
        : `Sign out of ${activeDetectSession.domain} in your tab, then reopen this popup and click "I Signed Out".`;
    currentTabBannerEl.hidden = true;
    return;
  }

  detectBannerEl.hidden = true;

  if (activeTabInfo && !currentSites.some((s) => s.domain === activeTabInfo.domain)) {
    currentTabTextEl.textContent = `On ${activeTabInfo.domain}`;
    currentTabBannerEl.hidden = false;
  } else {
    currentTabBannerEl.hidden = true;
  }
}

async function refreshActiveTabInfo() {
  try {
    const [tab] = await chrome.tabs.query({ active: true, currentWindow: true });
    if (!tab?.url) {
      activeTabInfo = null;
      renderBanners();
      return;
    }
    const parsed = new URL(tab.url);
    if (parsed.protocol !== 'http:' && parsed.protocol !== 'https:') {
      activeTabInfo = null;
      renderBanners();
      return;
    }
    const domain = normalizeDomain(parsed.hostname);
    if (!isValidDomain(domain)) {
      activeTabInfo = null;
      renderBanners();
      return;
    }
    const preset = SITE_PRESETS.find((p) => p.domain === domain);
    activeTabInfo = {
      domain,
      label: preset ? preset.label : domainToLabel(domain),
      presetCookieName: preset ? preset.cookieName : ''
    };
  } catch {
    activeTabInfo = null;
  }
  renderBanners();
}

function renderSiteCard(site, now) {
  const card = document.createElement('article');
  card.className = 'site-card';
  card.dataset.siteId = site.id;

  const cookieNames = parseCookieNames(site.cookieName);

  // Top row
  const top = document.createElement('div');
  top.className = 'card-top';

  const meta = document.createElement('div');
  meta.className = 'site-meta';

  const nameEl = document.createElement('h2');
  nameEl.className = 'site-name';
  nameEl.textContent = site.label;
  nameEl.title = site.label;

  const domainRow = document.createElement('div');
  domainRow.className = 'site-domain-row';

  const domainEl = document.createElement('span');
  domainEl.className = 'site-domain';
  domainEl.textContent = site.domain;
  domainEl.title = site.domain;
  domainRow.appendChild(domainEl);

  if (cookieNames.length > 0) {
    const modeBtn = document.createElement('button');
    modeBtn.type = 'button';
    modeBtn.className = 'mode-chip interactive';
    modeBtn.textContent = site.mode === 'auto' ? 'Auto' : 'Manual';
    modeBtn.title =
      site.mode === 'auto'
        ? `Auto-detecting: ${cookieNames.join(', ')}. Click to switch to manual.`
        : `Manual mode. Click to resume auto-detecting: ${cookieNames.join(', ')}.`;
    modeBtn.addEventListener('click', () => handleToggleMode(site));
    domainRow.appendChild(modeBtn);
  } else {
    const modeSpan = document.createElement('span');
    modeSpan.className = 'mode-chip';
    modeSpan.textContent = 'Manual';
    modeSpan.title = 'Manual tracking mode (click Edit to set up Auto-Detect)';
    domainRow.appendChild(modeSpan);
  }

  meta.append(nameEl, domainRow);

  const badge = document.createElement('span');
  badge.className = `status-badge ${site.isLoggedOut ? 'logged-out' : 'logged-in'}`;
  badge.textContent = site.isLoggedOut ? 'Logged Out' : 'Logged In';

  top.append(meta, badge);

  // Middle box: timer, personal best, optional goal
  const stats = document.createElement('div');
  stats.className = 'card-stats';

  const primaryRow = document.createElement('div');
  primaryRow.className = 'stats-primary';

  const timerEl = document.createElement('span');
  timerEl.className = `streak-timer ${site.isLoggedOut ? '' : 'inactive'}`;
  const activeMs =
    site.isLoggedOut && typeof site.streakStart === 'number'
      ? Math.max(0, now - site.streakStart)
      : 0;

  if (site.isLoggedOut && typeof site.streakStart === 'number') {
    timerEl.dataset.streakStart = String(site.streakStart);
    timerEl.textContent = formatLiveDuration(activeMs);
  } else {
    timerEl.textContent = 'Streak paused';
  }

  const bestMs = Math.max(site.longestStreakMs || 0, activeMs);
  const bestEl = document.createElement('span');
  bestEl.className = 'streak-best';
  bestEl.dataset.storedBest = String(site.longestStreakMs || 0);
  if (site.isLoggedOut && typeof site.streakStart === 'number') {
    bestEl.dataset.streakStart = String(site.streakStart);
  }
  bestEl.textContent = formatBestDuration(bestMs);

  primaryRow.append(timerEl, bestEl);
  stats.appendChild(primaryRow);

  const visitedEl = document.createElement('span');
  visitedEl.className = 'last-visited';
  visitedEl.textContent = formatLastVisited(site.lastVisitedAt, now);
  if (typeof site.lastVisitedAt === 'number') {
    visitedEl.dataset.lastVisited = String(site.lastVisitedAt);
    visitedEl.title = `Last visited ${new Date(site.lastVisitedAt).toLocaleString()}`;
  }

  const rank = site.isLoggedOut ? getRankForDuration(activeMs) : null;
  const noPeek = isSiteNoPeek(site, now, MS_PER_DAY);

  const badgesRow = document.createElement('div');
  badgesRow.className = 'card-badges-row';
  badgesRow.appendChild(visitedEl);

  if (rank || noPeek) {
    const pills = document.createElement('div');
    pills.className = 'rank-pills';
    if (rank) {
      const rankEl = document.createElement('span');
      rankEl.className = `rank-pill ${rank.className}`;
      rankEl.textContent = rank.label;
      pills.appendChild(rankEl);
    }
    if (noPeek) {
      const npEl = document.createElement('span');
      npEl.className = 'nopeek-pill';
      npEl.textContent = 'No-Peek 1.5x';
      npEl.title = 'Logged out & unvisited for 24h+ (earning 1.5x XP!)';
      pills.appendChild(npEl);
    }
    badgesRow.appendChild(pills);
  }

  stats.appendChild(badgesRow);

  if (typeof site.goalDays === 'number' && site.goalDays > 0) {
    const goalInfo = formatGoalText(activeMs, site.goalDays);
    const goalBlock = document.createElement('div');
    goalBlock.className = 'goal-block';
    goalBlock.dataset.goalDays = String(site.goalDays);
    if (site.isLoggedOut && typeof site.streakStart === 'number') {
      goalBlock.dataset.streakStart = String(site.streakStart);
    }

    const goalMeta = document.createElement('div');
    goalMeta.className = `goal-meta ${goalInfo.reached ? 'reached' : ''}`;
    const goalLabelEl = document.createElement('span');
    goalLabelEl.className = 'goal-label';
    goalLabelEl.textContent = goalInfo.label;
    const goalPctEl = document.createElement('span');
    goalPctEl.className = 'goal-pct';
    goalPctEl.textContent = `${goalInfo.pct}%`;
    goalMeta.append(goalLabelEl, goalPctEl);

    const track = document.createElement('div');
    track.className = 'goal-track';
    const fill = document.createElement('div');
    fill.className = 'goal-fill';
    fill.style.width = `${goalInfo.pct}%`;
    track.appendChild(fill);

    goalBlock.append(goalMeta, track);
    stats.appendChild(goalBlock);
  }

  // Bottom actions
  const actions = document.createElement('div');
  actions.className = 'card-actions';

  const toggleBtn = document.createElement('button');
  toggleBtn.type = 'button';
  toggleBtn.className = 'btn btn-toggle';
  toggleBtn.textContent = site.isLoggedOut ? 'Mark Logged In' : 'Mark Logged Out';
  toggleBtn.addEventListener('click', () => handleToggleSite(site.id));
  actions.appendChild(toggleBtn);

  const history = Array.isArray(site.history) ? site.history : [];
  if (history.length > 0) {
    const isExpanded = expandedHistoryIds.has(site.id);
    const historyBtn = document.createElement('button');
    historyBtn.type = 'button';
    historyBtn.className = `icon-btn ${isExpanded ? 'active' : ''}`;
    historyBtn.setAttribute('aria-label', `Toggle streak history for ${site.label}`);
    historyBtn.setAttribute('aria-expanded', String(isExpanded));
    historyBtn.title = `Streak history (${history.length})`;
    historyBtn.appendChild(createHistoryIcon());
    historyBtn.addEventListener('click', () => {
      if (expandedHistoryIds.has(site.id)) {
        expandedHistoryIds.delete(site.id);
      } else {
        expandedHistoryIds.add(site.id);
      }
      renderSites(currentSites);
    });
    actions.appendChild(historyBtn);
  }

  const editBtn = document.createElement('button');
  editBtn.type = 'button';
  editBtn.className = 'icon-btn';
  editBtn.setAttribute('aria-label', `Edit ${site.label}`);
  editBtn.title = `Edit ${site.label}`;
  editBtn.appendChild(createEditIcon());
  editBtn.addEventListener('click', () => openEditModal(site));
  actions.appendChild(editBtn);

  const deleteBtn = document.createElement('button');
  deleteBtn.type = 'button';
  deleteBtn.className = 'icon-btn danger';
  deleteBtn.setAttribute('aria-label', `Remove ${site.label}`);
  deleteBtn.title = `Remove ${site.label}`;
  deleteBtn.appendChild(createDeleteIcon());
  deleteBtn.addEventListener('click', () => handleDeleteSite(site));
  actions.appendChild(deleteBtn);

  card.append(top, stats, actions);

  if (history.length > 0 && expandedHistoryIds.has(site.id)) {
    const drawer = document.createElement('div');
    drawer.className = 'history-drawer';

    const pastTotalMs = history.reduce((sum, h) => sum + (h.durationMs || 0), 0);
    const avgMs = Math.round(pastTotalMs / history.length);
    const totalWithActiveMs = pastTotalMs + activeMs;

    const summary = document.createElement('div');
    summary.className = 'history-summary';
    const avgEl = document.createElement('span');
    avgEl.textContent = `Avg: ${formatCompactDuration(avgMs)}`;
    const totalEl = document.createElement('span');
    totalEl.textContent = `Total: ${formatCompactDuration(totalWithActiveMs)}`;
    summary.append(avgEl, totalEl);

    const listEl = document.createElement('ul');
    listEl.className = 'history-list';

    for (const item of history.slice(0, 5)) {
      const li = document.createElement('li');
      li.className = 'history-item';
      const dateEl = document.createElement('span');
      dateEl.className = 'history-date';
      dateEl.textContent = formatShortDate(item.endedAt || item.startedAt);
      const durEl = document.createElement('span');
      durEl.className = 'history-duration';
      durEl.textContent = formatCompactDuration(item.durationMs);
      li.append(dateEl, durEl);
      listEl.appendChild(li);
    }

    drawer.append(summary, listEl);
    card.appendChild(drawer);
  }

  return card;
}

function renderSites(sites) {
  currentSites = sites;
  const now = Date.now();
  updateSummary(sites);
  updateXpAndTrophiesUI(sites, now);
  renderBanners();
  siteListEl.replaceChildren();

  if (sites.length === 0) {
    const empty = document.createElement('div');
    empty.className = 'empty-state';
    const title = document.createElement('p');
    title.textContent = 'No sites tracked';
    const hint = document.createElement('span');
    hint.textContent = 'Click "Add Site" above to start tracking your first logout streak.';
    empty.append(title, hint);
    siteListEl.appendChild(empty);
    return;
  }

  const fragment = document.createDocumentFragment();
  for (const site of sites) {
    fragment.appendChild(renderSiteCard(site, now));
  }
  siteListEl.appendChild(fragment);
}

function tickLiveTimers() {
  const now = Date.now();

  const timers = siteListEl.querySelectorAll('.streak-timer[data-streak-start]');
  for (const el of timers) {
    const start = Number(el.dataset.streakStart);
    if (!Number.isNaN(start)) {
      el.textContent = formatLiveDuration(now - start);
    }
  }

  const bests = siteListEl.querySelectorAll('.streak-best[data-streak-start]');
  for (const el of bests) {
    const start = Number(el.dataset.streakStart);
    const storedBest = Number(el.dataset.storedBest || 0);
    if (!Number.isNaN(start)) {
      const currentMs = Math.max(0, now - start);
      el.textContent = formatBestDuration(Math.max(storedBest, currentMs));
    }
  }

  const goals = siteListEl.querySelectorAll('.goal-block[data-streak-start]');
  for (const block of goals) {
    const start = Number(block.dataset.streakStart);
    const goalDays = Number(block.dataset.goalDays);
    if (!Number.isNaN(start) && goalDays > 0) {
      const info = formatGoalText(Math.max(0, now - start), goalDays);
      const meta = block.querySelector('.goal-meta');
      const labelEl = block.querySelector('.goal-label');
      const pctEl = block.querySelector('.goal-pct');
      const fillEl = block.querySelector('.goal-fill');
      if (meta) meta.classList.toggle('reached', info.reached);
      if (labelEl) labelEl.textContent = info.label;
      if (pctEl) pctEl.textContent = `${info.pct}%`;
      if (fillEl) fillEl.style.width = `${info.pct}%`;
    }
  }

  const visitedEls = siteListEl.querySelectorAll('.last-visited[data-last-visited]');
  for (const el of visitedEls) {
    const ts = Number(el.dataset.lastVisited);
    if (!Number.isNaN(ts)) {
      el.textContent = formatLastVisited(ts, now);
    }
  }
}

// Mode & initial status segmented controls
function setSelectedMode(mode) {
  selectedMode = mode === 'manual' ? 'manual' : 'auto';
  modeAutoBtn.classList.toggle('active', selectedMode === 'auto');
  modeManualBtn.classList.toggle('active', selectedMode === 'manual');
  autoModeFieldsEl.hidden = selectedMode !== 'auto';
  manualModeFieldsEl.hidden = selectedMode !== 'manual';
  initialStatusFieldEl.hidden = Boolean(editingSiteId);
  formErrorEl.hidden = true;
}

function setInitialLoggedOut(val) {
  initialLoggedOut = Boolean(val);
  initLoggedInBtn.classList.toggle('active', !initialLoggedOut);
  initLoggedOutBtn.classList.toggle('active', initialLoggedOut);
}

function renderPresetChips() {
  presetChipsEl.replaceChildren();
  for (const preset of SITE_PRESETS) {
    const chip = document.createElement('button');
    chip.type = 'button';
    chip.className = 'preset-chip';
    chip.textContent = preset.label;
    chip.addEventListener('click', () => {
      labelInput.value = preset.mode === 'manual' ? 'My Bank' : preset.label;
      domainInput.value = preset.domain;
      cookieInput.value = preset.cookieName;
      setSelectedMode(preset.mode || 'auto');
      hideCookiePicker();
      formErrorEl.hidden = true;
      if (!preset.domain) domainInput.focus();
    });
    presetChipsEl.appendChild(chip);
  }
}

function hideCookiePicker() {
  scannedCookies = [];
  pickerHeadingOverride = null;
  showAllCookies = false;
  cookiePickerEl.hidden = true;
  toggleNoiseBtn.hidden = true;
  cookiePickerListEl.replaceChildren();
}

function renderCookiePicker(cookies, domain, headingOverride = null) {
  scannedCookies = cookies;
  pickerHeadingOverride = headingOverride;
  cookiePickerListEl.replaceChildren();
  cookiePickerEl.hidden = false;

  if (cookies.length === 0) {
    toggleNoiseBtn.hidden = true;
    cookiePickerTitleEl.textContent = `No cookies found for ${domain}`;
    const note = document.createElement('span');
    note.className = 'field-hint';
    note.textContent = 'Sign into this site first, or switch to Manual mode.';
    cookiePickerListEl.appendChild(note);
    return;
  }

  const nonNoise = cookies.filter((c) => !c.isNoise);
  const hasHiddenNoise = nonNoise.length > 0 && nonNoise.length < cookies.length;
  const visible = showAllCookies || nonNoise.length === 0 ? cookies : nonNoise;

  if (hasHiddenNoise) {
    toggleNoiseBtn.hidden = false;
    toggleNoiseBtn.textContent = showAllCookies ? 'Hide noise' : `Show all (${cookies.length})`;
  } else {
    toggleNoiseBtn.hidden = true;
  }

  cookiePickerTitleEl.textContent =
    headingOverride ||
    (hasHiddenNoise && !showAllCookies
      ? `Likely auth cookies (${visible.length} of ${cookies.length})`
      : `Cookie names (${visible.length})`);

  const selected = new Set(parseCookieNames(cookieInput.value));

  for (const c of visible) {
    const btn = document.createElement('button');
    btn.type = 'button';
    btn.className = `cookie-chip ${selected.has(c.name) ? 'selected' : ''}`;
    btn.title = `${c.name} (${c.domain})${c.httpOnly ? ' · HttpOnly' : ''}${c.session ? ' · Session' : ''}`;

    const nameSpan = document.createElement('span');
    nameSpan.textContent = c.name;
    btn.appendChild(nameSpan);

    if (c.httpOnly) {
      const flag = document.createElement('span');
      flag.className = 'cookie-flag';
      flag.textContent = 'Http';
      btn.appendChild(flag);
    } else if (c.session) {
      const flag = document.createElement('span');
      flag.className = 'cookie-flag';
      flag.textContent = 'Sess';
      btn.appendChild(flag);
    }

    btn.addEventListener('click', () => {
      const current = parseCookieNames(cookieInput.value);
      const idx = current.indexOf(c.name);
      if (idx >= 0) {
        current.splice(idx, 1);
      } else {
        current.push(c.name);
      }
      cookieInput.value = current.join(', ');
      renderCookiePicker(scannedCookies, domain, pickerHeadingOverride);
    });

    cookiePickerListEl.appendChild(btn);
  }
}

async function ensureDomainPermission(domain, draftAction) {
  const origin = `*://*.${domain}/*`;
  const hasPerm = await chrome.permissions.contains({ origins: [origin] });
  if (hasPerm) return true;

  await chrome.storage.session.set({ modalDraft: draftAction });
  const granted = await chrome.permissions.request({ origins: [origin] });
  await chrome.storage.session.remove('modalDraft');
  return granted;
}

async function scanCookiesForDomain(domain) {
  const cleanDomain = normalizeDomain(domain);
  if (!cleanDomain || !isValidDomain(cleanDomain)) {
    showFormError('Enter a valid domain first before scanning cookies.');
    domainInput.focus();
    return;
  }

  formErrorEl.hidden = true;
  scanCookiesBtn.disabled = true;
  scanCookiesBtn.textContent = 'Scanning...';

  try {
    const granted = await ensureDomainPermission(cleanDomain, {
      action: 'scan',
      editingSiteId,
      label: labelInput.value.trim(),
      domain: cleanDomain,
      cookieName: cookieInput.value.trim(),
      goalDays: goalInput.value.trim()
    });
    if (!granted) {
      showFormError(`Permission for ${cleanDomain} is needed to scan cookie names.`);
      return;
    }

    showAllCookies = false;
    const res = await sendBgMessage({ type: 'SCAN_COOKIES', domain: cleanDomain });
    renderCookiePicker(res.cookies, cleanDomain);
  } catch (err) {
    showFormError(err.message || 'Could not scan cookies.');
  } finally {
    scanCookiesBtn.disabled = false;
    scanCookiesBtn.textContent = 'Scan Cookies';
  }
}

async function beginGuidedDetect({ domain, label, editId = null, goalDays = null }) {
  const cleanDomain = normalizeDomain(domain);
  if (!cleanDomain || !isValidDomain(cleanDomain)) {
    showFormError('Enter a valid domain first.');
    domainInput.focus();
    return;
  }

  const cleanLabel = String(label || domainToLabel(cleanDomain)).trim();

  try {
    const granted = await ensureDomainPermission(cleanDomain, {
      action: 'startDetect',
      editingSiteId: editId,
      label: cleanLabel,
      domain: cleanDomain,
      goalDays: goalDays ? String(goalDays) : ''
    });

    if (!granted) {
      showToast(`Permission for ${cleanDomain} is required for Auto-Detect.`);
      return;
    }

    const res = await sendBgMessage({
      type: 'START_DETECT',
      domain: cleanDomain,
      label: cleanLabel,
      editingSiteId: editId,
      goalDays
    });

    activeDetectSession = res.detectSession;
    if (siteDialog.open) closeSiteModal();
    renderBanners();
    showToast(`Snapshot saved! Now sign out of ${cleanDomain} and click "I Signed Out".`);
  } catch (err) {
    showToast(err.message || 'Could not start Auto-Detect.');
  }
}

async function handleFinishDetect() {
  finishDetectBtn.disabled = true;
  try {
    const res = await sendBgMessage({ type: 'FINISH_DETECT' });
    activeDetectSession = null;
    renderBanners();

    // Open Add or Edit modal pre-filled with the diff result
    const existing = res.editingSiteId
      ? currentSites.find((s) => s.id === res.editingSiteId)
      : null;

    if (existing) {
      openEditModal(existing);
    } else {
      openAddModal();
    }

    labelInput.value = res.label || domainToLabel(res.domain);
    domainInput.value = res.domain;
    if (res.goalDays) goalInput.value = String(res.goalDays);

    if (res.disappeared && res.disappeared.length > 0) {
      setSelectedMode('auto');
      const nonNoise = res.disappeared.filter((c) => !c.isNoise);
      const picked = (nonNoise.length > 0 ? nonNoise : res.disappeared).slice(0, 2);
      cookieInput.value = picked.map((c) => c.name).join(', ');
      showAllCookies = true;
      renderCookiePicker(res.disappeared, res.domain, 'Cleared on sign-out! Review & save');
      showToast(`Auto-detected ${picked.map((c) => c.name).join(', ')}! Click Save to finish.`);
    } else {
      setSelectedMode('manual');
      setInitialLoggedOut(true);
      showFormError('No cookies were removed on sign-out—this site likely uses localStorage. Switched to Manual mode.');
    }
  } catch (err) {
    showToast(err.message || 'Could not complete detection.');
  } finally {
    finishDetectBtn.disabled = false;
  }
}

async function handleCancelDetect() {
  try {
    await sendBgMessage({ type: 'CANCEL_DETECT' });
    activeDetectSession = null;
    renderBanners();
    showToast('Auto-Detect cancelled.');
  } catch (err) {
    showToast(err.message);
  }
}

async function handleUseCurrentTab() {
  formErrorEl.hidden = true;
  await refreshActiveTabInfo();
  if (!activeTabInfo) {
    showFormError('Open a website tab (http/https) to use this shortcut.');
    return;
  }

  domainInput.value = activeTabInfo.domain;
  labelInput.value = activeTabInfo.label;
  if (activeTabInfo.presetCookieName) {
    cookieInput.value = activeTabInfo.presetCookieName;
    setSelectedMode('auto');
  }

  const hasPerm = await chrome.permissions.contains({
    origins: [`*://*.${activeTabInfo.domain}/*`]
  });
  if (hasPerm && selectedMode === 'auto') {
    await scanCookiesForDomain(activeTabInfo.domain);
  } else {
    hideCookiePicker();
  }
}

async function handleToggleSite(siteId) {
  try {
    const res = await sendBgMessage({ type: 'TOGGLE_SITE', siteId });
    renderSites(res.sites);
  } catch (err) {
    showToast(err.message);
  }
}

async function handleToggleMode(site) {
  const nextMode = site.mode === 'auto' ? 'manual' : 'auto';
  try {
    if (nextMode === 'auto') {
      const origin = `*://*.${site.domain}/*`;
      const hasPerm = await chrome.permissions.contains({ origins: [origin] });
      if (!hasPerm) {
        const granted = await chrome.permissions.request({ origins: [origin] });
        if (!granted) {
          showToast(`Permission needed for ${site.domain} to use Auto mode.`);
          return;
        }
      }
    }
    const res = await sendBgMessage({ type: 'SET_MODE', siteId: site.id, mode: nextMode });
    renderSites(res.sites);
    showToast(`${site.label} switched to ${nextMode} mode.`);
  } catch (err) {
    showToast(err.message);
  }
}

async function handleDeleteSite(site) {
  try {
    expandedHistoryIds.delete(site.id);
    const res = await sendBgMessage({ type: 'DELETE_SITE', siteId: site.id });
    renderSites(res.sites);
    showToast(`Removed ${site.label}.`);
  } catch (err) {
    showToast(err.message);
  }
}

function openAddModal({ presetMode = 'auto', presetLoggedOut = false } = {}) {
  editingSiteId = null;
  siteForm.reset();
  hideCookiePicker();
  formErrorEl.hidden = true;
  modalTitleEl.textContent = 'Add Site';
  submitSiteBtn.textContent = 'Add Site';
  quickFillSectionEl.hidden = false;
  setSelectedMode(presetMode);
  setInitialLoggedOut(presetLoggedOut);
  siteDialog.showModal();
  labelInput.focus();
}

function openEditModal(site) {
  editingSiteId = site.id;
  siteForm.reset();
  hideCookiePicker();
  formErrorEl.hidden = true;
  modalTitleEl.textContent = 'Edit Site';
  submitSiteBtn.textContent = 'Save Changes';
  quickFillSectionEl.hidden = true;

  labelInput.value = site.label || '';
  domainInput.value = site.domain || '';
  cookieInput.value = site.cookieName || '';
  goalInput.value = site.goalDays ? String(site.goalDays) : '';

  setSelectedMode(site.mode === 'auto' || site.cookieName ? 'auto' : 'manual');
  siteDialog.showModal();
  labelInput.focus();
}

function closeSiteModal() {
  editingSiteId = null;
  hideCookiePicker();
  siteDialog.close();
}

function showFormError(msg) {
  formErrorEl.textContent = msg;
  formErrorEl.hidden = false;
}

siteForm.addEventListener('submit', async (event) => {
  event.preventDefault();
  formErrorEl.hidden = true;

  const label = labelInput.value.trim();
  const domain = normalizeDomain(domainInput.value);
  const cookieName = selectedMode === 'auto' ? parseCookieNames(cookieInput.value).join(', ') : '';
  const goalDaysRaw = goalInput.value.trim();
  const goalDays = goalDaysRaw ? Number(goalDaysRaw) : null;

  if (!label) {
    showFormError('Please enter an app name.');
    labelInput.focus();
    return;
  }

  if (!domain || !isValidDomain(domain)) {
    showFormError('Please enter a valid domain (for example, x.com).');
    domainInput.focus();
    return;
  }

  if (selectedMode === 'auto' && !cookieName) {
    showFormError('Enter a cookie name, click Auto-Detect, or switch to Manual mode.');
    cookieInput.focus();
    return;
  }

  if (goalDaysRaw && (!Number.isFinite(goalDays) || goalDays < 1 || goalDays > 3650)) {
    showFormError('Goal must be between 1 and 3650 days.');
    goalInput.focus();
    return;
  }

  submitSiteBtn.disabled = true;
  try {
    let mode = selectedMode;
    let fellBackToManual = false;

    if (mode === 'auto') {
      const origin = `*://*.${domain}/*`;
      const alreadyGranted = await chrome.permissions.contains({ origins: [origin] });
      if (!alreadyGranted) {
        await chrome.storage.local.set({
          pendingSite: {
            action: editingSiteId ? 'edit' : 'add',
            siteId: editingSiteId,
            label,
            domain,
            cookieName,
            goalDays
          }
        });
        const granted = await chrome.permissions.request({ origins: [origin] });
        await chrome.storage.local.remove('pendingSite');
        if (!granted) {
          mode = 'manual';
          fellBackToManual = true;
        }
      }
    }

    const isEditing = Boolean(editingSiteId);
    const res = await sendBgMessage(
      isEditing
        ? { type: 'UPDATE_SITE', siteId: editingSiteId, label, domain, cookieName, goalDays, mode }
        : {
            type: 'ADD_SITE',
            label,
            domain,
            cookieName,
            goalDays,
            mode,
            initialLoggedOut
          }
    );

    closeSiteModal();
    renderSites(res.sites);

    if (fellBackToManual) {
      showToast(`Saved ${label} in manual mode (domain permission declined).`);
    } else {
      showToast(`${isEditing ? 'Updated' : 'Added'} ${label} (${mode} mode).`);
    }
  } catch (err) {
    showFormError(err.message || 'Could not save site.');
  } finally {
    submitSiteBtn.disabled = false;
  }
});

// Settings & Backup
function openSettingsModal() {
  applyTheme(currentSettings.theme || 'win95');
  settingSpeedBumpEl.checked = currentSettings.speedBumpEnabled !== false;
  settingMilestonesEl.checked = Boolean(currentSettings.notifyMilestones);
  settingStreakEndedEl.checked = Boolean(currentSettings.notifyStreakEnded);
  settingDailyDigestEl.checked = Boolean(currentSettings.dailyDigestEnabled);
  settingDigestTimeEl.value = currentSettings.dailyDigestTime || '20:00';
  digestTimeRowEl.hidden = !settingDailyDigestEl.checked;
  settingsDialog.showModal();
}

function closeSettingsModal() {
  settingsDialog.close();
}

async function handleSettingsChange() {
  digestTimeRowEl.hidden = !settingDailyDigestEl.checked;
  try {
    const res = await sendBgMessage({
      type: 'UPDATE_SETTINGS',
      settings: {
        speedBumpEnabled: settingSpeedBumpEl.checked,
        notifyMilestones: settingMilestonesEl.checked,
        notifyStreakEnded: settingStreakEndedEl.checked,
        dailyDigestEnabled: settingDailyDigestEl.checked,
        dailyDigestTime: settingDigestTimeEl.value || '20:00'
      }
    });
    currentSettings = res.settings;
  } catch (err) {
    showToast(err.message);
  }
}

async function handleThemeSelect(theme) {
  applyTheme(theme);
  try {
    const res = await sendBgMessage({
      type: 'UPDATE_SETTINGS',
      settings: { theme }
    });
    currentSettings = res.settings;
  } catch (err) {
    showToast(err.message);
  }
}

async function handleTestDigest() {
  try {
    await sendBgMessage({ type: 'TEST_DIGEST' });
    showToast('Test digest notification sent!');
  } catch (err) {
    showToast(err.message);
  }
}

function handleExportBackup() {
  const payload = {
    version: 1,
    exportedAt: new Date().toISOString(),
    settings: currentSettings,
    sites: currentSites
  };
  const blob = new Blob([JSON.stringify(payload, null, 2)], { type: 'application/json' });
  const url = URL.createObjectURL(blob);
  const dateStamp = new Date().toISOString().slice(0, 10);
  const a = document.createElement('a');
  a.href = url;
  a.download = `logout-streak-backup-${dateStamp}.json`;
  a.click();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
  showToast('Backup exported.');
}

async function handleImportFile(event) {
  const file = event.target.files?.[0];
  importFileInput.value = '';
  if (!file) return;

  try {
    const text = await file.text();
    const parsed = JSON.parse(text);
    const sites = Array.isArray(parsed) ? parsed : parsed?.sites;
    const settings = Array.isArray(parsed) ? undefined : parsed?.settings;

    const res = await sendBgMessage({ type: 'IMPORT_BACKUP', sites, settings });
    currentSettings = res.settings || currentSettings;
    renderSites(res.sites);
    closeSettingsModal();
    showToast(`Imported ${res.sites.length} site${res.sites.length === 1 ? '' : 's'}.`);
  } catch (err) {
    showToast(`Import failed: ${err.message || 'Invalid JSON file'}`);
  }
}

// Event bindings
openAddBtn.addEventListener('click', () => openAddModal());
closeSiteBtn.addEventListener('click', closeSiteModal);
cancelSiteBtn.addEventListener('click', closeSiteModal);
useCurrentTabBtn.addEventListener('click', handleUseCurrentTab);

modeAutoBtn.addEventListener('click', () => setSelectedMode('auto'));
modeManualBtn.addEventListener('click', () => setSelectedMode('manual'));
initLoggedInBtn.addEventListener('click', () => setInitialLoggedOut(false));
initLoggedOutBtn.addEventListener('click', () => setInitialLoggedOut(true));

startDetectBtn.addEventListener('click', () =>
  beginGuidedDetect({
    domain: domainInput.value,
    label: labelInput.value,
    editId: editingSiteId,
    goalDays: goalInput.value.trim() ? Number(goalInput.value.trim()) : null
  })
);
finishDetectBtn.addEventListener('click', handleFinishDetect);
cancelDetectBtn.addEventListener('click', handleCancelDetect);

tabAutoDetectBtn.addEventListener('click', () => {
  if (!activeTabInfo) return;
  beginGuidedDetect({
    domain: activeTabInfo.domain,
    label: activeTabInfo.label
  });
});

tabManualBtn.addEventListener('click', () => {
  if (!activeTabInfo) return;
  openAddModal({ presetMode: 'manual', presetLoggedOut: false });
  labelInput.value = activeTabInfo.label;
  domainInput.value = activeTabInfo.domain;
});

scanCookiesBtn.addEventListener('click', () => scanCookiesForDomain(domainInput.value));
toggleNoiseBtn.addEventListener('click', () => {
  showAllCookies = !showAllCookies;
  renderCookiePicker(scannedCookies, normalizeDomain(domainInput.value), pickerHeadingOverride);
});
closePickerBtn.addEventListener('click', hideCookiePicker);

cookieInput.addEventListener('input', () => {
  if (!cookiePickerEl.hidden && scannedCookies.length > 0) {
    renderCookiePicker(scannedCookies, normalizeDomain(domainInput.value), pickerHeadingOverride);
  }
});

siteDialog.addEventListener('click', (event) => {
  if (event.target === siteDialog) closeSiteModal();
});

openDashboardBtn.addEventListener('click', () => {
  chrome.tabs.create({ url: chrome.runtime.getURL('dashboard.html') });
});

for (const btn of themeOptionBtns) {
  btn.addEventListener('click', () => handleThemeSelect(btn.dataset.themeChoice));
}

openSettingsBtn.addEventListener('click', openSettingsModal);
closeSettingsBtn.addEventListener('click', closeSettingsModal);
doneSettingsBtn.addEventListener('click', closeSettingsModal);
settingSpeedBumpEl.addEventListener('change', handleSettingsChange);
settingMilestonesEl.addEventListener('change', handleSettingsChange);
settingStreakEndedEl.addEventListener('change', handleSettingsChange);
settingDailyDigestEl.addEventListener('change', handleSettingsChange);
settingDigestTimeEl.addEventListener('change', handleSettingsChange);
testDigestBtn.addEventListener('click', handleTestDigest);
exportBackupBtn.addEventListener('click', handleExportBackup);
importBackupBtn.addEventListener('click', () => importFileInput.click());
importFileInput.addEventListener('change', handleImportFile);

openTrophiesBtn.addEventListener('click', openTrophiesModal);
closeTrophiesBtn.addEventListener('click', () => trophiesDialog.close());
doneTrophiesBtn.addEventListener('click', () => trophiesDialog.close());
celebrateNowBtn.addEventListener('click', launchConfetti);
trophiesDialog.addEventListener('click', (event) => {
  if (event.target === trophiesDialog) trophiesDialog.close();
});

settingsDialog.addEventListener('click', (event) => {
  if (event.target === settingsDialog) closeSettingsModal();
});

chrome.storage.onChanged.addListener((changes, areaName) => {
  if (areaName === 'sync' || areaName === 'local') {
    if (changes.sites?.newValue) renderSites(changes.sites.newValue);
    if (changes.settings?.newValue) {
      currentSettings = changes.settings.newValue;
      applyTheme(currentSettings.theme || 'win95');
    }
  }
  if (areaName === 'local' && 'detectSession' in changes) {
    activeDetectSession = changes.detectSession.newValue || null;
    renderBanners();
  }
});

async function restoreDraftIfPresent() {
  try {
    const { modalDraft } = await chrome.storage.session.get('modalDraft');
    if (!modalDraft) return;
    await chrome.storage.session.remove('modalDraft');

    const hasPerm = modalDraft.domain
      ? await chrome.permissions.contains({ origins: [`*://*.${modalDraft.domain}/*`] })
      : false;

    if (modalDraft.action === 'startDetect' && hasPerm) {
      await beginGuidedDetect({
        domain: modalDraft.domain,
        label: modalDraft.label,
        editId: modalDraft.editingSiteId || null,
        goalDays: modalDraft.goalDays ? Number(modalDraft.goalDays) : null
      });
      return;
    }

    if (modalDraft.editingSiteId) {
      const target = currentSites.find((s) => s.id === modalDraft.editingSiteId);
      if (target) openEditModal(target);
      else openAddModal();
    } else {
      openAddModal();
    }

    labelInput.value = modalDraft.label || '';
    domainInput.value = modalDraft.domain || '';
    cookieInput.value = modalDraft.cookieName || '';
    goalInput.value = modalDraft.goalDays || '';
    setSelectedMode('auto');

    if (modalDraft.action === 'scan' && hasPerm) {
      await scanCookiesForDomain(modalDraft.domain);
    }
  } catch (err) {
    console.warn('Could not restore modal draft:', err?.message || err);
  }
}

async function init() {
  renderPresetChips();

  try {
    const res = await sendBgMessage({ type: 'SYNC_ALL' });
    if (res.settings) {
      currentSettings = res.settings;
      applyTheme(currentSettings.theme || 'win95');
    }
    activeDetectSession = res.detectSession || null;
    renderSites(res.sites);
  } catch (err) {
    const data = await chrome.storage.local.get(['sites', 'settings', 'detectSession']);
    if (data.settings) {
      currentSettings = data.settings;
      applyTheme(currentSettings.theme || 'win95');
    }
    activeDetectSession = data.detectSession || null;
    renderSites(Array.isArray(data.sites) ? data.sites : []);
    showToast(err.message || 'Could not sync with background worker.');
  }

  await refreshActiveTabInfo();
  await restoreDraftIfPresent();
  await checkAndCelebrate(currentSites);
  setInterval(tickLiveTimers, 1000);
}

document.addEventListener('DOMContentLoaded', init);
