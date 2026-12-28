// Logout Streak Tracker — Full-Page Dashboard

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
  { id: 'first-spark', emoji: '⚡', name: 'First Spark', desc: 'Stay logged out of any site for 1 hour', check: (ctx) => ctx.maxStreakMs >= MS_PER_HOUR },
  { id: 'day-one', emoji: '🥉', name: 'Day One', desc: 'Reach a 24-hour logout streak on any site', check: (ctx) => ctx.maxStreakMs >= MS_PER_DAY },
  { id: 'clean-sweep', emoji: '✨', name: 'Clean Sweep', desc: 'Stay logged out of all tracked sites at once', check: (ctx) => ctx.totalSites >= 2 && ctx.activeSites === ctx.totalSites },
  { id: 'no-peek-pro', emoji: '🙈', name: 'No-Peek Pro', desc: 'Logged out and unvisited for 24h+ on any site', check: (ctx) => ctx.hasNoPeekDay },
  { id: 'record-breaker', emoji: '🚀', name: 'Record Breaker', desc: 'Beat a previous streak record on any site', check: (ctx) => ctx.hasRecordBreak },
  { id: 'week-warrior', emoji: '🥇', name: 'Week Warrior', desc: 'Hit a 7-day logout streak on any site', check: (ctx) => ctx.maxStreakMs >= 7 * MS_PER_DAY },
  { id: 'ghost-mode', emoji: '👻', name: 'Ghost Mode', desc: 'Go 7+ days without visiting a tracked site', check: (ctx) => ctx.hasGhostWeek },
  { id: 'iron-will', emoji: '🔥', name: 'Iron Will', desc: 'Reach a 30-day logout streak on any site', check: (ctx) => ctx.maxStreakMs >= 30 * MS_PER_DAY }
];

const confettiCanvas = document.getElementById('confetti-canvas');
const heroLevelEl = document.getElementById('hero-level');
const heroXpFillEl = document.getElementById('hero-xp-fill');
const heroXpSubEl = document.getElementById('hero-xp-sub');
const heroActiveEl = document.getElementById('hero-active');
const heroActiveSubEl = document.getElementById('hero-active-sub');
const heroTopEl = document.getElementById('hero-top');
const heroTopSubEl = document.getElementById('hero-top-sub');
const heroTrophiesEl = document.getElementById('hero-trophies');
const heroTrophiesSubEl = document.getElementById('hero-trophies-sub');
const sitesGridEl = document.getElementById('sites-grid');
const trophiesGridEl = document.getElementById('trophies-grid');
const trophyShelfSubEl = document.getElementById('trophy-shelf-sub');
const themeSelectEl = document.getElementById('theme-select');
const shareCardBtn = document.getElementById('share-card-btn');
const celebrateBtn = document.getElementById('celebrate-btn');

let currentSites = [];
let currentTheme = 'win95';

function applyTheme(theme) {
  const active = ['win95', 'gameboy', 'crt', 'modern'].includes(theme) ? theme : 'win95';
  currentTheme = active;
  document.documentElement.dataset.theme = active;
  if (themeSelectEl) themeSelectEl.value = active;
  try {
    localStorage.setItem('lst_theme', active);
  } catch {}
}

try {
  const cachedTheme = localStorage.getItem('lst_theme');
  if (cachedTheme) applyTheme(cachedTheme);
} catch {}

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

function formatLastVisited(ts, now) {
  if (typeof ts !== 'number' || !Number.isFinite(ts)) return 'Last visited: Not yet';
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

    const noPeek24 = isSiteNoPeek(site, now, MS_PER_DAY);
    if (noPeek24) hasNoPeekDay = true;
    if (isSiteNoPeek(site, now, 7 * MS_PER_DAY)) hasGhostWeek = true;

    if (history.length > 0) {
      const prevMax = Math.max(...history.map((h) => h.durationMs || 0));
      if (activeMs > prevMax && prevMax >= 60000) hasRecordBreak = true;
    }

    totalXp += Math.floor((pastMs / MS_PER_HOUR) * 10 + (activeMs / MS_PER_HOUR) * (noPeek24 ? 15 : 10));
  }

  let level = 1;
  let xpIntoLevel = totalXp;
  let xpForNext = 100;
  while (xpIntoLevel >= xpForNext && level < 50) {
    xpIntoLevel -= xpForNext;
    level += 1;
    xpForNext = level * 100;
  }

  const title = LEVEL_TITLES[Math.min(level - 1, LEVEL_TITLES.length - 1)];
  const ctx = { totalSites: sites.length, activeSites, maxStreakMs, hasNoPeekDay, hasGhostWeek, hasRecordBreak };
  const trophies = TROPHY_DEFS.map((t) => ({ ...t, unlocked: Boolean(t.check(ctx)) }));
  const unlockedCount = trophies.filter((t) => t.unlocked).length;

  return {
    totalXp,
    level,
    title,
    xpIntoLevel,
    xpForNext,
    pct: Math.min(100, Math.round((xpIntoLevel / xpForNext) * 100)),
    activeSites,
    trophies,
    unlockedCount
  };
}

function getLast7DaysStatus(site, now) {
  const days = [];
  const intervals = [];
  if (site.isLoggedOut && typeof site.streakStart === 'number') {
    intervals.push({ start: site.streakStart, end: now });
  }
  for (const h of Array.isArray(site.history) ? site.history : []) {
    if (typeof h.startedAt === 'number' && typeof h.endedAt === 'number') {
      intervals.push({ start: h.startedAt, end: h.endedAt });
    }
  }

  for (let offset = 6; offset >= 0; offset -= 1) {
    const d = new Date(now);
    d.setHours(0, 0, 0, 0);
    d.setDate(d.getDate() - offset);
    const dayStart = d.getTime();
    const dayEnd = dayStart + MS_PER_DAY;
    const clean = intervals.some((iv) => iv.start < dayEnd && iv.end > dayStart);
    const label = d.toLocaleDateString(undefined, { weekday: 'narrow' });
    days.push({ label, clean });
  }
  return days;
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
  const particles = Array.from({ length: 90 }, () => ({
    x: w * (0.15 + Math.random() * 0.7),
    y: h * 0.14,
    vx: (Math.random() - 0.5) * 9,
    vy: -Math.random() * 8 - 2,
    size: 5 + Math.random() * 5,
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
      p.life -= 0.014;
      ctx.save();
      ctx.globalAlpha = Math.max(0, p.life);
      ctx.translate(p.x, p.y);
      ctx.rotate(p.rot);
      ctx.fillStyle = p.color;
      ctx.fillRect(-p.size / 2, -p.size / 2, p.size, p.size * 0.6);
      ctx.restore();
    }
    if (alive) requestAnimationFrame(frame);
    else ctx.clearRect(0, 0, w, h);
  }
  requestAnimationFrame(frame);
}

function downloadShareableStreakCard() {
  const now = Date.now();
  const g = computeGamification(currentSites, now);
  const canvas = document.createElement('canvas');
  canvas.width = 1200;
  canvas.height = 630;
  const ctx = canvas.getContext('2d');
  if (!ctx) return;

  const palettes = {
    win95: { bg1: '#008080', bg2: '#006666', accent: '#ffffff', title: '#ffffff', sub: '#e2f5f5', cardBg: '#c0c0c0', cardBorder: '#ffffff', cardText: '#000000', cardSub: '#333333', timer: '#000080', font: '"MS Sans Serif", Tahoma, sans-serif' },
    gameboy: { bg1: '#9bbc0f', bg2: '#8bac0f', accent: '#0f380f', title: '#0f380f', sub: '#306230', cardBg: '#9bbc0f', cardBorder: '#0f380f', cardText: '#0f380f', cardSub: '#306230', timer: '#0f380f', font: 'ui-monospace, "Courier New", monospace' },
    crt: { bg1: '#050b07', bg2: '#09140d', accent: '#33ff66', title: '#33ff66', sub: '#1ec94d', cardBg: '#09140d', cardBorder: '#33ff66', cardText: '#33ff66', cardSub: '#1ec94d', timer: '#33ff66', font: 'ui-monospace, Menlo, monospace' },
    modern: { bg1: '#07111f', bg2: '#052e23', accent: '#34d399', title: '#f8fafc', sub: '#94a3b8', cardBg: 'rgba(15, 23, 42, 0.78)', cardBorder: 'rgba(52, 211, 153, 0.35)', cardText: '#f8fafc', cardSub: '#94a3b8', timer: '#34d399', font: '-apple-system, BlinkMacSystemFont, "Segoe UI", sans-serif' }
  };
  const pal = palettes[currentTheme] || palettes.win95;

  const grad = ctx.createLinearGradient(0, 0, 1200, 630);
  grad.addColorStop(0, pal.bg1);
  grad.addColorStop(1, pal.bg2);
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, 1200, 630);

  // Header
  ctx.fillStyle = pal.accent;
  ctx.font = `700 22px ${pal.font}`;
  ctx.fillText('LOGOUT STREAK TRACKER', 72, 86);

  ctx.fillStyle = pal.title;
  ctx.font = `800 54px ${pal.font}`;
  ctx.fillText(`Lvl ${g.level} · ${g.title}`, 72, 152);

  ctx.fillStyle = pal.sub;
  ctx.font = `500 24px ${pal.font}`;
  ctx.fillText(
    `${g.activeSites} of ${currentSites.length} active streaks  ·  ${g.totalXp} XP  ·  ${g.unlockedCount}/${g.trophies.length} trophies`,
    72,
    198
  );

  // Top 3 active streaks
  const active = currentSites
    .filter((s) => s.isLoggedOut && typeof s.streakStart === 'number')
    .sort((a, b) => a.streakStart - b.streakStart)
    .slice(0, 3);

  const cardY = 255;
  const cardW = 330;
  const cardH = 250;
  const gap = 33;

  if (active.length === 0) {
    ctx.fillStyle = pal.cardBg;
    ctx.fillRect(72, cardY, 1056, cardH);
    ctx.fillStyle = pal.cardText;
    ctx.font = `600 28px ${pal.font}`;
    ctx.fillText('Log out of a tracked app to start your next streak!', 110, cardY + 135);
  } else {
    active.forEach((site, idx) => {
      const x = 72 + idx * (cardW + gap);
      const ms = Math.max(0, now - site.streakStart);
      const rank = getRankForDuration(ms);

      ctx.fillStyle = pal.cardBg;
      ctx.strokeStyle = pal.cardBorder;
      ctx.lineWidth = currentTheme === 'gameboy' ? 4 : 2;
      ctx.beginPath();
      ctx.roundRect(x, cardY, cardW, cardH, currentTheme === 'modern' ? 20 : 0);
      ctx.fill();
      ctx.stroke();

      ctx.fillStyle = pal.cardText;
      ctx.font = `700 28px ${pal.font}`;
      ctx.fillText(site.label.slice(0, 18), x + 28, cardY + 56);

      ctx.fillStyle = pal.cardSub;
      ctx.font = `500 18px ${pal.font}`;
      ctx.fillText(site.domain.slice(0, 24), x + 28, cardY + 86);

      ctx.fillStyle = pal.timer;
      ctx.font = `800 42px ${pal.font}`;
      ctx.fillText(formatCompactDuration(ms), x + 28, cardY + 162);

      ctx.fillStyle = pal.cardText;
      ctx.font = `600 18px ${pal.font}`;
      ctx.fillText(rank ? rank.label : 'Logged Out', x + 28, cardY + 212);
    });
  }

  ctx.fillStyle = pal.sub;
  ctx.font = `500 18px ${pal.font}`;
  ctx.fillText(`Snapshot · ${new Date(now).toLocaleDateString()}`, 72, 576);

  const link = document.createElement('a');
  link.download = `logout-streak-card-${new Date(now).toISOString().slice(0, 10)}.png`;
  link.href = canvas.toDataURL('image/png');
  link.click();
}

function renderDashboard(sites) {
  currentSites = sites;
  const now = Date.now();
  const g = computeGamification(sites, now);

  // Hero stats
  heroLevelEl.textContent = `Lvl ${g.level} · ${g.title}`;
  heroXpFillEl.style.width = `${g.pct}%`;
  heroXpSubEl.textContent = `${g.xpIntoLevel} / ${g.xpForNext} XP (${g.totalXp} total)`;

  heroActiveEl.textContent = `${g.activeSites} / ${sites.length}`;
  heroActiveSubEl.textContent =
    sites.length > 0 && g.activeSites === sites.length
      ? 'Clean Sweep active!'
      : `${sites.length - g.activeSites} currently logged in`;

  const activeSorted = sites
    .filter((s) => s.isLoggedOut && typeof s.streakStart === 'number')
    .sort((a, b) => a.streakStart - b.streakStart);

  if (activeSorted.length > 0) {
    const top = activeSorted[0];
    heroTopEl.textContent = formatCompactDuration(now - top.streakStart);
    heroTopSubEl.textContent = `${top.label} (${top.domain})`;
  } else {
    heroTopEl.textContent = '—';
    heroTopSubEl.textContent = 'No active streak right now';
  }

  heroTrophiesEl.textContent = `${g.unlockedCount} / ${g.trophies.length}`;
  heroTrophiesSubEl.textContent =
    g.unlockedCount === g.trophies.length ? 'All trophies unlocked!' : 'Keep your streaks going';

  // Sites grid
  sitesGridEl.replaceChildren();
  for (const site of sites) {
    const card = document.createElement('article');
    card.className = 'site-card';

    const top = document.createElement('div');
    top.className = 'card-top';
    const meta = document.createElement('div');
    const nameEl = document.createElement('h3');
    nameEl.className = 'site-name';
    nameEl.textContent = site.label;
    const domRow = document.createElement('div');
    domRow.className = 'site-domain-row';
    const domEl = document.createElement('span');
    domEl.className = 'site-domain';
    domEl.textContent = site.domain;
    const modeChip = document.createElement('span');
    modeChip.className = 'mode-chip';
    modeChip.textContent = site.mode === 'auto' ? 'Auto' : 'Manual';
    domRow.append(domEl, modeChip);
    meta.append(nameEl, domRow);

    const badge = document.createElement('span');
    badge.className = `status-badge ${site.isLoggedOut ? 'logged-out' : 'logged-in'}`;
    badge.textContent = site.isLoggedOut ? 'Logged Out' : 'Logged In';
    top.append(meta, badge);

    const activeMs =
      site.isLoggedOut && typeof site.streakStart === 'number'
        ? Math.max(0, now - site.streakStart)
        : 0;
    const statsBox = document.createElement('div');
    statsBox.className = 'stats-box';

    const timerRow = document.createElement('div');
    timerRow.className = 'timer-row';
    const timerEl = document.createElement('span');
    timerEl.className = `streak-timer ${site.isLoggedOut ? '' : 'inactive'}`;
    if (site.isLoggedOut && typeof site.streakStart === 'number') {
      timerEl.dataset.streakStart = String(site.streakStart);
      timerEl.textContent = formatLiveDuration(activeMs);
    } else {
      timerEl.textContent = 'Streak paused';
    }
    const bestEl = document.createElement('span');
    bestEl.className = 'streak-best';
    bestEl.textContent = `Best: ${formatCompactDuration(Math.max(site.longestStreakMs || 0, activeMs))}`;
    timerRow.append(timerEl, bestEl);

    const metaRow = document.createElement('div');
    metaRow.className = 'meta-row';
    const visitedEl = document.createElement('span');
    visitedEl.className = 'last-visited';
    visitedEl.textContent = formatLastVisited(site.lastVisitedAt, now);
    metaRow.appendChild(visitedEl);

    const rank = site.isLoggedOut ? getRankForDuration(activeMs) : null;
    const noPeek = isSiteNoPeek(site, now, MS_PER_DAY);
    if (rank || noPeek) {
      const pills = document.createElement('div');
      pills.className = 'pills';
      if (rank) {
        const r = document.createElement('span');
        r.className = `rank-pill ${rank.className}`;
        r.textContent = rank.label;
        pills.appendChild(r);
      }
      if (noPeek) {
        const np = document.createElement('span');
        np.className = 'nopeek-pill';
        np.textContent = 'No-Peek 1.5x';
        pills.appendChild(np);
      }
      metaRow.appendChild(pills);
    }

    statsBox.append(timerRow, metaRow);

    if (typeof site.goalDays === 'number' && site.goalDays > 0) {
      const goalMs = site.goalDays * MS_PER_DAY;
      const pct = Math.min(100, Math.floor((activeMs / goalMs) * 100));
      const reached = activeMs >= goalMs;
      const goalBlock = document.createElement('div');
      goalBlock.className = 'goal-block';
      const gMeta = document.createElement('div');
      gMeta.className = `goal-meta ${reached ? 'reached' : ''}`;
      const gLbl = document.createElement('span');
      gLbl.textContent = reached
        ? `Goal reached! (${site.goalDays}d)`
        : `Goal: ${(activeMs / MS_PER_DAY).toFixed(1)}d / ${site.goalDays}d`;
      const gPct = document.createElement('span');
      gPct.textContent = `${pct}%`;
      gMeta.append(gLbl, gPct);
      const track = document.createElement('div');
      track.className = 'goal-track';
      const fill = document.createElement('div');
      fill.className = 'goal-fill';
      fill.style.width = `${pct}%`;
      track.appendChild(fill);
      goalBlock.append(gMeta, track);
      statsBox.appendChild(goalBlock);
    }

    // 7-day strip
    const weekStrip = document.createElement('div');
    weekStrip.className = 'week-strip';
    weekStrip.title = 'Last 7 days logout activity';
    for (const d of getLast7DaysStatus(site, now)) {
      const col = document.createElement('div');
      col.className = 'day-col';
      const dot = document.createElement('span');
      dot.className = `day-dot ${d.clean ? 'clean' : ''}`;
      const lbl = document.createElement('span');
      lbl.className = 'day-label';
      lbl.textContent = d.label;
      col.append(dot, lbl);
      weekStrip.appendChild(col);
    }

    const toggleBtn = document.createElement('button');
    toggleBtn.type = 'button';
    toggleBtn.className = 'btn btn-secondary card-toggle';
    toggleBtn.textContent = site.isLoggedOut ? 'Mark Logged In' : 'Mark Logged Out';
    toggleBtn.addEventListener('click', async () => {
      const res = await chrome.runtime.sendMessage({ type: 'TOGGLE_SITE', siteId: site.id });
      if (res?.ok) renderDashboard(res.sites);
    });

    card.append(top, statsBox, weekStrip, toggleBtn);
    sitesGridEl.appendChild(card);
  }

  // Trophies shelf
  trophyShelfSubEl.textContent = `${g.unlockedCount} of ${g.trophies.length} unlocked`;
  trophiesGridEl.replaceChildren();
  for (const t of g.trophies) {
    const card = document.createElement('div');
    card.className = `trophy-card ${t.unlocked ? 'unlocked' : 'locked'}`;
    const emoji = document.createElement('span');
    emoji.className = 'trophy-emoji';
    emoji.textContent = t.emoji;
    const info = document.createElement('div');
    const name = document.createElement('p');
    name.className = 'trophy-name';
    name.textContent = t.name;
    const desc = document.createElement('p');
    desc.className = 'trophy-desc';
    desc.textContent = t.desc;
    info.append(name, desc);
    card.append(emoji, info);
    trophiesGridEl.appendChild(card);
  }
}

function tickTimers() {
  const now = Date.now();
  const timers = sitesGridEl.querySelectorAll('.streak-timer[data-streak-start]');
  for (const el of timers) {
    const start = Number(el.dataset.streakStart);
    if (!Number.isNaN(start)) {
      el.textContent = formatLiveDuration(now - start);
    }
  }
}

themeSelectEl.addEventListener('change', async () => {
  const theme = themeSelectEl.value;
  applyTheme(theme);
  await chrome.runtime.sendMessage({ type: 'UPDATE_SETTINGS', settings: { theme } }).catch(() => {});
});

shareCardBtn.addEventListener('click', downloadShareableStreakCard);
celebrateBtn.addEventListener('click', launchConfetti);

chrome.storage.onChanged.addListener((changes, areaName) => {
  if (areaName === 'sync' || areaName === 'local') {
    if (changes.sites?.newValue) renderDashboard(changes.sites.newValue);
    if (changes.settings?.newValue?.theme) applyTheme(changes.settings.newValue.theme);
  }
});

async function init() {
  try {
    const res = await chrome.runtime.sendMessage({ type: 'SYNC_ALL' });
    if (res?.ok) {
      if (res.settings?.theme) applyTheme(res.settings.theme);
      renderDashboard(res.sites);
    }
  } catch {
    const data = await chrome.storage.sync.get(['sites', 'settings']);
    if (data.settings?.theme) applyTheme(data.settings.theme);
    renderDashboard(Array.isArray(data.sites) ? data.sites : []);
  }
  setInterval(tickTimers, 1000);
}

document.addEventListener('DOMContentLoaded', init);
