const fs = require('fs');
const path = require('path');

const LOG_DIRNAME = 'progress-log';
const LEGACY_LOG_FILENAME = 'progress-log.md';
const DAY_RE = /^\d{4}-\d{2}-\d{2}$/;
const DAY_FILE_RE = /^(\d{4}-\d{2}-\d{2})\.md$/;
const ALL_VERDICTS = ['AC', 'WA', 'TLE', 'RTE', 'MLE'];
const FAIL_VERDICTS = ['WA', 'TLE', 'RTE', 'MLE'];
const WEEKDAYS = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];

function ymd(ms) {
  const d = new Date(ms);
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
}

function shiftDay(dayStr, deltaDays) {
  const [y, m, d] = dayStr.split('-').map(Number);
  const dt = new Date(y, m - 1, d + deltaDays);
  return ymd(dt.getTime());
}

function weekdayOf(dayStr) {
  if (!DAY_RE.test(dayStr)) return '';
  return WEEKDAYS[new Date(dayStr + 'T00:00:00').getDay()] || '';
}

function dayToIndex(dayStr) {
  const [y, m, d] = dayStr.split('-').map(Number);
  return Math.floor(Date.UTC(y, m - 1, d) / 86400000);
}

function langFromFilename(name) {
  const m = /\.([a-z0-9]+)$/i.exec(String(name || ''));
  if (!m) return '';
  const ext = m[1].toLowerCase();
  return {
    cpp: 'C++', cc: 'C++', cxx: 'C++', c: 'C',
    py: 'Python', java: 'Java', js: 'JavaScript',
    kt: 'Kotlin', rs: 'Rust', go: 'Go', cs: 'C#'
  }[ext] || ext.toUpperCase();
}

function formatDuration(ms) {
  const totalSec = Math.floor(Math.max(0, Number(ms) || 0) / 1000);
  if (totalSec <= 0) return '0m';
  if (totalSec < 60) return `${totalSec}s`;
  const totalMin = Math.floor(totalSec / 60);
  const h = Math.floor(totalMin / 60);
  const m = totalMin % 60;
  if (h > 0 && m > 0) return `${h}h ${m}m`;
  if (h > 0) return `${h}h`;
  return `${m}m`;
}

function formatExactDuration(ms) {
  if (ms === null || ms === undefined || !Number.isFinite(Number(ms))) return '—';
  const totalSec = Math.max(0, Math.round(Number(ms) / 1000));
  if (totalSec < 60) return `${totalSec}s`;
  const totalMin = Math.floor(totalSec / 60);
  const sec = totalSec % 60;
  if (totalMin < 60) return sec > 0 ? `${totalMin}m ${sec}s` : `${totalMin}m`;
  const totalHr = Math.floor(totalMin / 60);
  const min = totalMin % 60;
  if (totalHr < 24) {
    const parts = [`${totalHr}h`];
    if (min > 0 || sec > 0) parts.push(`${min}m`);
    if (sec > 0) parts.push(`${sec}s`);
    return parts.join(' ');
  }
  const days = Math.floor(totalHr / 24);
  const hr = totalHr % 24;
  return `${days}d ${hr}h ${min}m`;
}

function formatSignedDuration(deltaMs) {
  if (deltaMs === null || deltaMs === undefined || !Number.isFinite(Number(deltaMs))) return '—';
  const n = Math.round(Number(deltaMs));
  if (Math.abs(n) < 1000) return '0s';
  const sign = n > 0 ? '+' : '-';
  return `${sign}${formatExactDuration(Math.abs(n))}`;
}

function average(nums) {
  if (!nums || !nums.length) return null;
  return Math.round(nums.reduce((a, b) => a + b, 0) / nums.length);
}

function median(nums) {
  if (!nums || !nums.length) return null;
  const s = [...nums].sort((a, b) => a - b);
  const mid = Math.floor(s.length / 2);
  return s.length % 2 ? s[mid] : Math.round((s[mid - 1] + s[mid]) / 2);
}

function splitSessionByDay(startMs, endMs) {
  const start = Number(startMs) || 0;
  const end = Math.max(start, Number(endMs) || start);
  const slices = new Map();
  if (!start) return slices;
  let cursor = start;
  while (cursor <= end) {
    const day = ymd(cursor);
    const d = new Date(cursor);
    const nextMidnight = new Date(d.getFullYear(), d.getMonth(), d.getDate() + 1, 0, 0, 0, 0).getTime();
    const sliceEnd = Math.min(end, nextMidnight - 1);
    const delta = Math.max(0, Math.min(end, nextMidnight) - cursor);
    slices.set(day, (slices.get(day) || 0) + delta);
    if (sliceEnd >= end || nextMidnight <= cursor) break;
    cursor = nextMidnight;
  }
  return slices;
}

function computeStreaks(dayKeys, nowMs = Date.now()) {
  const valid = [...new Set((dayKeys || []).filter(k => DAY_RE.test(k)))].sort();
  if (!valid.length) return { currentStreak: 0, longestStreak: 0 };

  let longest = 1;
  let run = 1;
  for (let i = 1; i < valid.length; i++) {
    if (dayToIndex(valid[i]) - dayToIndex(valid[i - 1]) === 1) {
      run++;
      if (run > longest) longest = run;
    } else {
      run = 1;
    }
  }

  const activeSet = new Set(valid);
  const today = new Date(nowMs);
  today.setHours(0, 0, 0, 0);
  let anchor = today.getTime();
  if (!activeSet.has(ymd(anchor))) {
    const yesterday = new Date(today);
    yesterday.setDate(yesterday.getDate() - 1);
    anchor = yesterday.getTime();
  }
  let current = 0;
  while (activeSet.has(ymd(anchor))) {
    current++;
    const prev = new Date(anchor);
    prev.setDate(prev.getDate() - 1);
    anchor = prev.getTime();
  }
  return { currentStreak: current, longestStreak: longest };
}

function streakOnDate(activeSet, dateStr) {
  if (!DAY_RE.test(dateStr) || !activeSet.has(dateStr)) return 0;
  let count = 0;
  const d = new Date(dateStr + 'T00:00:00');
  while (activeSet.has(ymd(d.getTime()))) {
    count++;
    d.setDate(d.getDate() - 1);
  }
  return count;
}

function sortCounts(map) {
  return [...map.entries()]
    .map(([name, count]) => ({ name, count }))
    .sort((a, b) => b.count - a.count || a.name.localeCompare(b.name));
}

function verdictInline(v) {
  const src = v || {};
  return ALL_VERDICTS.map(k => `${k}: ${src[k] || 0}`).join(', ');
}

function formatCountList(arr, limit = 6) {
  return (arr || []).slice(0, limit).map(x => `${x.name} (${x.count})`).join(', ');
}

function escapeMdText(s) {
  return String(s || '').replace(/[\r\n]+/g, ' ').replace(/([[\]])/g, '\\$1').trim();
}

function makeEmptyDay(dateStr) {
  const date = DAY_RE.test(dateStr) ? dateStr : ymd(Date.now());
  return {
    date,
    weekday: weekdayOf(date),
    attempted: 0,
    solved: 0,
    acRate: 0,
    activeMs: 0,
    avgTimeToAcMs: null,
    medianTimeToAcMs: null,
    fastestTimeToAcMs: null,
    avgActivePerAcMs: null,
    verdicts: { AC: 0, WA: 0, TLE: 0, RTE: 0, MLE: 0 },
    sites: [],
    langs: [],
    complexities: [],
    problems: [],
    streak: 0,
    comparison: null,
    filename: `${date}.md`,
    path: ''
  };
}

function formatDailyReportMarkdown(dayInput, meta = {}) {
  const day = dayInput || makeEmptyDay(ymd(Date.now()));
  const date = day.date || ymd(Date.now());
  const weekday = day.weekday || weekdayOf(date);
  const attempted = day.attempted || 0;
  const solved = day.solved || 0;
  const acRate = attempted > 0 ? Math.round((solved / attempted) * 100) : 0;
  const v = day.verdicts || { AC: 0, WA: 0, TLE: 0, RTE: 0, MLE: 0 };
  const streak = Number.isFinite(day.streak) ? day.streak : (meta.currentStreak || 0);
  const longestStreak = Number.isFinite(meta.longestStreak) ? meta.longestStreak : streak;

  const lines = [
    `# Daily Coding Report — ${date}${weekday ? ` (${weekday})` : ''}`,
    '',
    '> Auto-generated from Algooly Coding History (`meta.json`, solution files, verdicts, and study sessions).',
    '',
    `- **Date:** ${date}${weekday ? ` (${weekday})` : ''}`,
    `- **Summary:** ${solved} solved / ${attempted} attempted (${acRate}% AC)`,
    `- **Active Time:** ${formatDuration(day.activeMs || 0)}`,
    `- **Efficiency:** Avg Time-to-AC: ${formatExactDuration(day.avgTimeToAcMs)} | Fastest AC: ${formatExactDuration(day.fastestTimeToAcMs)} | Active/AC: ${formatExactDuration(day.avgActivePerAcMs)}`
  ];

  if (day.comparison) {
    const c = day.comparison;
    const label = c.isYesterday ? `yesterday (${c.prevDate})` : c.prevDate;
    const parts = [
      `${c.solvedDelta >= 0 ? '+' : ''}${c.solvedDelta} AC`,
      `${c.acRateDelta >= 0 ? '+' : ''}${c.acRateDelta}% AC rate`
    ];
    if (c.avgTimeToAcDeltaMs !== null) {
      parts.push(`${formatSignedDuration(c.avgTimeToAcDeltaMs)} avg Time-to-AC`);
    }
    if (c.activeMsDelta !== 0) {
      parts.push(`${formatSignedDuration(c.activeMsDelta)} active time`);
    }
    lines.push(`- **vs ${label}:** ${parts.join(' | ')}`);
  }

  lines.push(
    `- **Streak:** ${streak}d${longestStreak > 0 ? ` (Best: ${longestStreak}d)` : ''}`,
    `- **Verdicts:** ${verdictInline(v)}`
  );

  const daySites = formatCountList(day.sites);
  const dayLangs = formatCountList(day.langs);
  const dayCx = formatCountList(day.complexities);
  if (daySites) lines.push(`- **Platforms:** ${daySites}`);
  if (dayLangs) lines.push(`- **Languages:** ${dayLangs}`);
  if (dayCx) lines.push(`- **Complexity Tags:** ${dayCx}`);
  lines.push('', '## Problems', '');

  const probs = Array.isArray(day.problems) ? day.problems : [];
  if (!probs.length) {
    lines.push('_No coding activity recorded for this day._', '');
    return lines.join('\n');
  }

  for (const p of probs) {
    const check = p.daySolved || p.solved ? 'x' : ' ';
    const tags = [];
    if (p.daySolved) tags.push('AC');
    else if (p.solved) tags.push('AC*');
    for (const dv of (p.dayVerdicts || p.verdicts || [])) {
      if (!tags.includes(dv)) tags.push(dv);
    }
    if (!tags.length) tags.push('Attempted');

    const details = [];
    if (p.site) details.push(p.site);
    if (p.langs && p.langs.length) details.push(p.langs.join('/'));
    if (p.rating) details.push(`${p.rating}`);
    else if (p.ratingEstimate) details.push(`~${p.ratingEstimate}`);
    if (p.timeToAcMs !== null && p.timeToAcMs !== undefined) details.push(`Time-to-AC: ${formatExactDuration(p.timeToAcMs)}`);
    if (p.activeMs > 0) details.push(`${formatDuration(p.activeMs)} active`);
    if (p.complexity) details.push(`\`${p.complexity}\``);
    if (p.star) details.push('starred');

    const detailStr = details.length ? ` — ${details.join(' · ')}` : '';
    const urlStr = p.url ? ` — ${p.url}` : '';
    lines.push(`- [${check}] **[${tags.join(', ')}] ${escapeMdText(p.name)}**${detailStr}${urlStr}`);
  }

  lines.push('');
  return lines.join('\n');
}

function parseDailyReportMarkdown(mdText) {
  const text = String(mdText || '');
  const result = {
    date: '',
    weekday: '',
    summary: '',
    activeTime: '',
    efficiency: '',
    comparison: '',
    streak: '',
    verdicts: '',
    problems: []
  };
  for (const rawLine of text.split(/\r?\n/)) {
    const line = rawLine.trim();
    const headMatch = /^#\s+Daily Coding Report\s+—\s+(\d{4}-\d{2}-\d{2})(?:\s+\(([^)]+)\))?$/.exec(line);
    if (headMatch) {
      result.date = headMatch[1];
      result.weekday = headMatch[2] || '';
      continue;
    }
    if (line.startsWith('- **Summary:**')) {
      result.summary = line.replace('- **Summary:**', '').trim();
    } else if (line.startsWith('- **Active Time:**')) {
      result.activeTime = line.replace('- **Active Time:**', '').trim();
    } else if (line.startsWith('- **Efficiency:**')) {
      result.efficiency = line.replace('- **Efficiency:**', '').trim();
    } else if (line.startsWith('- **vs ')) {
      result.comparison = line.replace(/^- \*\*vs [^:]+:\*\*\s*/, '').trim();
    } else if (line.startsWith('- **Streak:**')) {
      result.streak = line.replace('- **Streak:**', '').trim();
    } else if (line.startsWith('- **Verdicts:**')) {
      result.verdicts = line.replace('- **Verdicts:**', '').trim();
    } else {
      const pm = /^- \[(x| )\] \*\*\[([^\]]+)\] (.+?)\*\*(.*)$/.exec(line);
      if (pm) {
        const ttaMatch = /Time-to-AC:\s*([^·—]+)/.exec(pm[4]);
        result.problems.push({
          checked: pm[1] === 'x',
          statuses: pm[2].split(',').map(x => x.trim()).filter(Boolean),
          name: pm[3],
          timeToAc: ttaMatch ? ttaMatch[1].trim() : '',
          rest: pm[4].trim()
        });
      }
    }
  }
  return result;
}

function build7DayComparison(days, nowMs = Date.now()) {
  const dayByDate = new Map((days || []).map(d => [d.date, d]));
  const todayStr = ymd(nowMs);
  const latestDataDate = (days && days[0] && days[0].date) || todayStr;
  const gapFromToday = dayToIndex(todayStr) - dayToIndex(latestDataDate);
  const anchorEnd = gapFromToday >= 0 && gapFromToday <= 6 ? todayStr : latestDataDate;

  const summarizeSpan = (endDate, spanDays) => {
    const startDate = shiftDay(endDate, -(spanDays - 1));
    const series = [];
    let solved = 0;
    let attempted = 0;
    let activeMs = 0;
    let activeDays = 0;
    const ttaAll = [];

    for (let i = 0; i < spanDays; i++) {
      const date = shiftDay(startDate, i);
      const d = dayByDate.get(date);
      const dSolved = d ? d.solved : 0;
      const dAttempted = d ? d.attempted : 0;
      const dActiveMs = d ? d.activeMs : 0;
      const dAvgTta = d ? d.avgTimeToAcMs : null;
      if (d) {
        activeDays++;
        solved += dSolved;
        attempted += dAttempted;
        activeMs += dActiveMs;
        for (const p of (d.problems || [])) {
          if (p.daySolved && p.timeToAcMs !== null && p.timeToAcMs !== undefined) {
            ttaAll.push(p.timeToAcMs);
          }
        }
      }
      series.push({
        date,
        weekday: weekdayOf(date),
        shortLabel: date.slice(5),
        solved: dSolved,
        attempted: dAttempted,
        acRate: d ? d.acRate : 0,
        activeMs: dActiveMs,
        avgTimeToAcMs: dAvgTta
      });
    }

    return {
      startDate,
      endDate,
      series,
      solved,
      attempted,
      acRate: attempted > 0 ? Math.round((solved / attempted) * 100) : 0,
      activeMs,
      activeDays,
      avgTimeToAcMs: average(ttaAll)
    };
  };

  const current = summarizeSpan(anchorEnd, 7);
  const previousEnd = shiftDay(current.startDate, -1);
  const previous = summarizeSpan(previousEnd, 7);
  const hasPrevData = previous.activeDays > 0 || previous.attempted > 0 || previous.solved > 0;

  return {
    anchorEnd,
    days: current.series,
    current: {
      startDate: current.startDate,
      endDate: current.endDate,
      solved: current.solved,
      attempted: current.attempted,
      acRate: current.acRate,
      activeMs: current.activeMs,
      activeDays: current.activeDays,
      avgTimeToAcMs: current.avgTimeToAcMs
    },
    previous: {
      startDate: previous.startDate,
      endDate: previous.endDate,
      solved: previous.solved,
      attempted: previous.attempted,
      acRate: previous.acRate,
      activeMs: previous.activeMs,
      activeDays: previous.activeDays,
      avgTimeToAcMs: previous.avgTimeToAcMs
    },
    hasPrevData,
    deltas: hasPrevData ? {
      solvedDelta: current.solved - previous.solved,
      attemptedDelta: current.attempted - previous.attempted,
      acRateDelta: current.acRate - previous.acRate,
      activeMsDelta: current.activeMs - previous.activeMs,
      avgTimeToAcDeltaMs: (current.avgTimeToAcMs !== null && previous.avgTimeToAcMs !== null)
        ? (current.avgTimeToAcMs - previous.avgTimeToAcMs)
        : null
    } : null
  };
}

function build30DaySpeedSeries(days, nowMs = Date.now()) {
  const dayByDate = new Map((days || []).map(d => [d.date, d]));
  const todayStr = ymd(nowMs);
  const latestDataDate = (days && days[0] && days[0].date) || todayStr;
  const gapFromToday = dayToIndex(todayStr) - dayToIndex(latestDataDate);
  const anchorEnd = gapFromToday >= 0 && gapFromToday <= 29 ? todayStr : latestDataDate;
  const startDate = shiftDay(anchorEnd, -29);

  const series = [];
  const allTta = [];
  const activePoints = [];
  for (let i = 0; i < 30; i++) {
    const date = shiftDay(startDate, i);
    const d = dayByDate.get(date);
    const pt = {
      date,
      weekday: weekdayOf(date),
      shortLabel: date.slice(5),
      solved: d ? d.solved : 0,
      attempted: d ? d.attempted : 0,
      activeMs: d ? d.activeMs : 0,
      avgTimeToAcMs: d ? d.avgTimeToAcMs : null,
      fastestTimeToAcMs: d ? d.fastestTimeToAcMs : null
    };
    series.push(pt);
    if (d && d.avgTimeToAcMs !== null && d.avgTimeToAcMs !== undefined) {
      activePoints.push(pt);
      for (const p of (d.problems || [])) {
        if (p.daySolved && p.timeToAcMs !== null && p.timeToAcMs !== undefined) allTta.push(p.timeToAcMs);
      }
    }
  }

  let trendDeltaMs = null;
  if (activePoints.length >= 2) {
    const mid = Math.floor(activePoints.length / 2);
    const firstAvg = average(activePoints.slice(0, mid).map(x => x.avgTimeToAcMs));
    const secondAvg = average(activePoints.slice(mid).map(x => x.avgTimeToAcMs));
    if (firstAvg !== null && secondAvg !== null) trendDeltaMs = secondAvg - firstAvg;
  }

  return {
    startDate,
    endDate: anchorEnd,
    days: series,
    pointsCount: activePoints.length,
    avgTimeToAcMs: average(allTta),
    trendDeltaMs
  };
}

function buildProgressLog(items = [], nowMs = Date.now()) {
  const list = Array.isArray(items) ? items : [];
  const dayMap = new Map();

  const overallVerdicts = { AC: 0, WA: 0, TLE: 0, RTE: 0, MLE: 0 };
  const overallSites = new Map();
  const overallLangs = new Map();
  const overallComplexities = new Map();
  const overallTimeToAc = [];
  let totalSolved = 0;
  let totalActiveMs = 0;

  const ensureDay = date => {
    if (!dayMap.has(date)) {
      dayMap.set(date, {
        date,
        weekday: weekdayOf(date),
        problemsMap: new Map(),
        verdicts: { AC: 0, WA: 0, TLE: 0, RTE: 0, MLE: 0 },
        activeMs: 0,
        siteMap: new Map(),
        langMap: new Map(),
        complexityMap: new Map()
      });
    }
    return dayMap.get(date);
  };

  for (const item of list) {
    if (!item || typeof item !== 'object') continue;
    const meta = item.meta || {};
    const sols = Array.isArray(item.sols) ? item.sols : [];
    const langs = [...new Set(sols.filter(s => s && s.size > 0).map(s => langFromFilename(s.name)).filter(Boolean))];
    const itemVerdicts = Array.isArray(item.verdicts) ? FAIL_VERDICTS.filter(v => item.verdicts.includes(v)) : [];

    const firstAcAt = item.solved
      ? (Number(item.firstSolvedAt) || Number(item.solvedAt) || Number(item.createdAt) || nowMs)
      : 0;
    const study = meta.study;
    const sessionStarts = (study && Array.isArray(study.sessions))
      ? study.sessions.map(s => Number(s && s.start) || 0).filter(t => t > 0)
      : [];
    const solMtimes = sols.map(s => Number(s && s.mtime) || 0).filter(t => t > 0);
    const startCandidates = [
      Number(item.createdAt) || 0,
      Number(study && study.startedAt) || 0,
      ...sessionStarts,
      ...solMtimes
    ].filter(t => t > 0 && (!firstAcAt || t <= firstAcAt));
    const startAt = startCandidates.length ? Math.min(...startCandidates) : (Number(item.createdAt) || firstAcAt || 0);
    const rawExplicitTta = item.timeToAcMs !== undefined && item.timeToAcMs !== null
      ? Number(item.timeToAcMs)
      : (meta.timeToAcMs !== undefined && meta.timeToAcMs !== null ? Number(meta.timeToAcMs) : NaN);
    const timeToAcMs = item.solved
      ? (Number.isFinite(rawExplicitTta) && rawExplicitTta >= 0
          ? rawExplicitTta
          : (firstAcAt > 0 && startAt > 0 ? Math.max(0, firstAcAt - startAt) : null))
      : null;

    const createdDay = item.createdAt ? ymd(item.createdAt) : (DAY_RE.test(item.day || '') ? item.day : ymd(nowMs));
    const solveDay = item.solved ? ymd(firstAcAt) : '';

    if (item.solved) {
      totalSolved++;
      overallVerdicts.AC++;
      if (timeToAcMs !== null) overallTimeToAc.push(timeToAcMs);
    }
    for (const v of itemVerdicts) overallVerdicts[v]++;
    const site = String(meta.site || '').trim();
    if (site && !/^unknown$/i.test(site)) overallSites.set(site, (overallSites.get(site) || 0) + 1);
    for (const l of langs) overallLangs.set(l, (overallLangs.get(l) || 0) + 1);
    const cx = String(meta.complexity || '').trim();
    if (cx) overallComplexities.set(cx, (overallComplexities.get(cx) || 0) + 1);

    const perDayActions = new Map();
    const touchDay = (date, action) => {
      if (!DAY_RE.test(date)) return;
      if (!perDayActions.has(date)) perDayActions.set(date, new Set());
      if (action) perDayActions.get(date).add(action);
    };

    touchDay(createdDay, 'created');
    if (solveDay) touchDay(solveDay, 'solved');

    for (const s of sols) {
      if (s && s.size > 0 && s.mtime) {
        const codeDay = ymd(s.mtime);
        // Post-AC file mtime updates (restores, formatting, backups) are not new unsolved attempts.
        if (solveDay && codeDay > solveDay) continue;
        touchDay(codeDay, 'code');
      }
    }

    const studyDayMs = new Map();
    let sessionsMs = 0;
    if (study && Array.isArray(study.sessions)) {
      for (let idx = 0; idx < study.sessions.length; idx++) {
        const sess = study.sessions[idx];
        if (!sess || !sess.start) continue;
        const isLive = !!study.running && idx === study.sessions.length - 1;
        const end = isLive ? Math.max(sess.end || sess.start, nowMs) : (sess.end || sess.start);
        const slices = splitSessionByDay(sess.start, end);
        for (const [d, ms] of slices.entries()) {
          studyDayMs.set(d, (studyDayMs.get(d) || 0) + ms);
          sessionsMs += ms;
          touchDay(d, 'study');
        }
      }
    }
    if (study && Number(study.totalMs) > sessionsMs) {
      const remainder = Number(study.totalMs) - sessionsMs;
      const fallbackDay = solveDay || createdDay;
      studyDayMs.set(fallbackDay, (studyDayMs.get(fallbackDay) || 0) + remainder);
      touchDay(fallbackDay, 'study');
    }

    const activeDaysForItem = [...perDayActions.keys()].sort();
    const verdictDay = solveDay || activeDaysForItem[activeDaysForItem.length - 1] || createdDay;

    for (const date of activeDaysForItem) {
      const bucket = ensureDay(date);
      const daySolved = solveDay === date;
      const dayActiveMs = studyDayMs.get(date) || 0;
      const dayVerdicts = date === verdictDay ? itemVerdicts : [];

      if (daySolved) bucket.verdicts.AC++;
      for (const v of dayVerdicts) bucket.verdicts[v]++;
      bucket.activeMs += dayActiveMs;
      totalActiveMs += dayActiveMs;

      if (site && !/^unknown$/i.test(site)) {
        bucket.siteMap.set(site, (bucket.siteMap.get(site) || 0) + 1);
      }
      for (const l of langs) {
        bucket.langMap.set(l, (bucket.langMap.get(l) || 0) + 1);
      }
      if (cx) {
        bucket.complexityMap.set(cx, (bucket.complexityMap.get(cx) || 0) + 1);
      }

      const actions = [...perDayActions.get(date)];
      const status = daySolved ? 'AC' : (dayVerdicts.length ? dayVerdicts[0] : (item.solved ? 'AC' : 'Attempted'));

      bucket.problemsMap.set(item.id, {
        id: item.id,
        name: item.name || meta.title || 'Untitled',
        title: meta.title || item.name || 'Untitled',
        site: site && !/^unknown$/i.test(site) ? site : '',
        url: meta.url || '',
        rating: meta.rating || null,
        ratingEstimate: meta.ratingEstimate || null,
        star: !!meta.star,
        solved: !!item.solved,
        daySolved,
        verdicts: itemVerdicts,
        dayVerdicts,
        status,
        langs,
        activeMs: dayActiveMs,
        startAt,
        firstSolvedAt: firstAcAt,
        timeToAcMs: item.solved ? timeToAcMs : null,
        complexity: cx,
        actions,
        createdAt: item.createdAt || 0,
        solvedAt: item.solvedAt || 0
      });
    }
  }

  const activeDateKeys = [...dayMap.keys()].sort();
  const activeDateSet = new Set(activeDateKeys);
  const { currentStreak, longestStreak } = computeStreaks(activeDateKeys, nowMs);

  const days = [...dayMap.values()]
    .sort((a, b) => b.date.localeCompare(a.date))
    .map(d => {
      const problems = [...d.problemsMap.values()].sort((a, b) => {
        if (a.daySolved !== b.daySolved) return a.daySolved ? -1 : 1;
        if (b.activeMs !== a.activeMs) return b.activeMs - a.activeMs;
        return (b.createdAt || 0) - (a.createdAt || 0) || a.name.localeCompare(b.name);
      });
      const solved = problems.filter(p => p.daySolved).length;
      const attempted = problems.length;
      const acRate = attempted > 0 ? Math.round((solved / attempted) * 100) : 0;
      const dayTta = problems
        .filter(p => p.daySolved && p.timeToAcMs !== null && p.timeToAcMs !== undefined)
        .map(p => p.timeToAcMs);

      return {
        date: d.date,
        weekday: d.weekday,
        attempted,
        solved,
        acRate,
        activeMs: d.activeMs,
        avgTimeToAcMs: average(dayTta),
        medianTimeToAcMs: median(dayTta),
        fastestTimeToAcMs: dayTta.length ? Math.min(...dayTta) : null,
        avgActivePerAcMs: (solved > 0 && d.activeMs > 0) ? Math.round(d.activeMs / solved) : null,
        verdicts: d.verdicts,
        sites: sortCounts(d.siteMap),
        langs: sortCounts(d.langMap),
        complexities: sortCounts(d.complexityMap),
        problems,
        streak: streakOnDate(activeDateSet, d.date),
        comparison: null,
        filename: `${d.date}.md`,
        path: ''
      };
    });

  // Compute day-over-day comparison against chronologically previous active day
  for (let i = 0; i < days.length; i++) {
    const cur = days[i];
    const prev = days[i + 1];
    if (prev) {
      cur.comparison = {
        prevDate: prev.date,
        isYesterday: dayToIndex(cur.date) - dayToIndex(prev.date) === 1,
        solvedDelta: cur.solved - prev.solved,
        attemptedDelta: cur.attempted - prev.attempted,
        acRateDelta: cur.acRate - prev.acRate,
        activeMsDelta: cur.activeMs - prev.activeMs,
        avgTimeToAcDeltaMs: (cur.avgTimeToAcMs !== null && prev.avgTimeToAcMs !== null)
          ? (cur.avgTimeToAcMs - prev.avgTimeToAcMs)
          : null
      };
    }
    cur.markdown = formatDailyReportMarkdown(cur, { longestStreak });
  }

  const window7d = build7DayComparison(days, nowMs);
  const window30d = build30DaySpeedSeries(days, nowMs);

  const summary = {
    totalDays: days.length,
    totalAttempted: list.length,
    totalSolved,
    totalActiveMs,
    avgTimeToAcMs: average(overallTimeToAc),
    medianTimeToAcMs: median(overallTimeToAc),
    fastestTimeToAcMs: overallTimeToAc.length ? Math.min(...overallTimeToAc) : null,
    avgActivePerAcMs: (totalSolved > 0 && totalActiveMs > 0) ? Math.round(totalActiveMs / totalSolved) : null,
    latestComparison: days[0] ? days[0].comparison : null,
    latestDate: days[0] ? days[0].date : ymd(nowMs),
    window7d,
    window30d,
    currentStreak,
    longestStreak,
    verdicts: overallVerdicts,
    topSites: sortCounts(overallSites),
    topLangs: sortCounts(overallLangs),
    topComplexities: sortCounts(overallComplexities).slice(0, 6)
  };

  const todayStr = ymd(nowMs);
  const defaultDay = days.find(d => d.date === todayStr) || days[0] || (() => {
    const empty = makeEmptyDay(todayStr);
    empty.markdown = formatDailyReportMarkdown(empty, { currentStreak, longestStreak });
    return empty;
  })();

  return {
    summary,
    days,
    markdown: defaultDay.markdown,
    filename: defaultDay.filename
  };
}

function getDailyReport(data, dateStr) {
  const targetDate = DAY_RE.test(String(dateStr || '')) ? String(dateStr) : '';
  const days = (data && Array.isArray(data.days)) ? data.days : [];
  if (targetDate) {
    const found = days.find(d => d.date === targetDate);
    if (found) return found;
    const empty = makeEmptyDay(targetDate);
    const s = (data && data.summary) || {};
    empty.markdown = formatDailyReportMarkdown(empty, { currentStreak: 0, longestStreak: s.longestStreak || 0 });
    if (data && data.dir) empty.path = path.join(data.dir, empty.filename);
    return empty;
  }
  const todayStr = ymd(Date.now());
  const today = days.find(d => d.date === todayStr);
  if (today) return today;
  if (days[0]) return days[0];
  const empty = makeEmptyDay(todayStr);
  empty.markdown = formatDailyReportMarkdown(empty, { currentStreak: 0, longestStreak: 0 });
  if (data && data.dir) empty.path = path.join(data.dir, empty.filename);
  return empty;
}

function syncProgressLog(items, cfgRoot, { onBeforeWrite, nowMs = Date.now() } = {}) {
  const data = buildProgressLog(items, nowMs);
  if (!cfgRoot) return { dir: '', path: '', ...data };

  const logDir = path.join(cfgRoot, LOG_DIRNAME);
  try {
    const legacyPath = path.join(cfgRoot, LEGACY_LOG_FILENAME);
    if (fs.existsSync(legacyPath)) {
      const legacyText = fs.readFileSync(legacyPath, 'utf8');
      if (legacyText.startsWith('# Algooly Progress Log')) {
        if (typeof onBeforeWrite === 'function') onBeforeWrite(legacyPath);
        fs.rmSync(legacyPath, { force: true });
      }
    }

    fs.mkdirSync(logDir, { recursive: true });
    const activeFiles = new Set();
    for (const day of data.days) {
      const filePath = path.join(logDir, day.filename);
      day.path = filePath;
      activeFiles.add(day.filename);
      let prev = '';
      try { prev = fs.readFileSync(filePath, 'utf8'); } catch (e) {}
      if (prev !== day.markdown) {
        if (typeof onBeforeWrite === 'function') onBeforeWrite(filePath);
        fs.writeFileSync(filePath, day.markdown, 'utf8');
      }
    }

    for (const entry of fs.readdirSync(logDir, { withFileTypes: true })) {
      if (!entry.isFile()) continue;
      if (DAY_FILE_RE.test(entry.name) && !activeFiles.has(entry.name)) {
        const stalePath = path.join(logDir, entry.name);
        if (typeof onBeforeWrite === 'function') onBeforeWrite(stalePath);
        fs.rmSync(stalePath, { force: true });
      }
    }
  } catch (e) {
    console.warn('Could not sync daily progress reports:', e.message);
  }

  const defaultDay = getDailyReport({ ...data, dir: logDir });
  return {
    dir: logDir,
    path: defaultDay.path || path.join(logDir, defaultDay.filename),
    filename: defaultDay.filename,
    summary: data.summary,
    days: data.days,
    markdown: defaultDay.markdown
  };
}

function csvCell(v) {
  let s = String(v == null ? '' : v);
  if (/^[=+\-@\t\r]/.test(s)) s = `'${s}`;
  return /[",\r\n]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s;
}

function formatDailyReportExport(data, dateStr, format = 'md') {
  const rep = getDailyReport(data, dateStr);
  const fmt = ['md', 'json', 'csv', 'txt'].includes(String(format || '').toLowerCase()) ? String(format).toLowerCase() : 'md';
  if (fmt === 'json') {
    return {
      format: 'json',
      ext: 'json',
      mime: 'application/json;charset=utf-8',
      filename: `daily-report-${rep.date}.json`,
      date: rep.date,
      path: rep.path,
      content: JSON.stringify({ date: rep.date, summary: (data && data.summary) || {}, day: rep }, null, 2)
    };
  }
  if (fmt === 'csv') {
    const header = ['date', 'problem', 'status', 'verdicts', 'site', 'rating', 'languages', 'complexity', 'time_to_ac', 'active_time', 'url'];
    const rows = [header.map(csvCell).join(',')];
    for (const p of (rep.problems || [])) {
      const status = p.daySolved ? 'AC' : p.solved ? 'AC*' : 'Attempted';
      rows.push([
        rep.date,
        p.name || p.title || '',
        status,
        (p.dayVerdicts || p.verdicts || []).join(' '),
        p.site || '',
        p.rating || (p.ratingEstimate ? `~${p.ratingEstimate}` : ''),
        (p.langs || []).join('/'),
        p.complexity || '',
        p.timeToAcMs != null ? formatExactDuration(p.timeToAcMs) : '',
        p.activeMs > 0 ? formatDuration(p.activeMs) : '',
        p.url || ''
      ].map(csvCell).join(','));
    }
    return {
      format: 'csv',
      ext: 'csv',
      mime: 'text/csv;charset=utf-8',
      filename: `daily-report-${rep.date}.csv`,
      date: rep.date,
      path: rep.path,
      content: rows.join('\n') + '\n'
    };
  }
  if (fmt === 'txt') {
    const plain = String(rep.markdown || '')
      .replace(/^#{1,6}\s+/gm, '')
      .replace(/\*\*(.*?)\*\*/g, '$1')
      .replace(/`([^`]+)`/g, '$1')
      .replace(/^>\s?/gm, '')
      .replace(/\[([^\]]+)\]\(([^)]+)\)/g, '$1 ($2)');
    return {
      format: 'txt',
      ext: 'txt',
      mime: 'text/plain;charset=utf-8',
      filename: `daily-report-${rep.date}.txt`,
      date: rep.date,
      path: rep.path,
      content: plain
    };
  }
  return {
    format: 'md',
    ext: 'md',
    mime: 'text/markdown;charset=utf-8',
    filename: `daily-report-${rep.date}.md`,
    date: rep.date,
    path: rep.path,
    content: rep.markdown
  };
}

module.exports = {
  LOG_DIRNAME,
  ymd,
  formatDuration,
  formatExactDuration,
  formatSignedDuration,
  splitSessionByDay,
  computeStreaks,
  makeEmptyDay,
  buildProgressLog,
  formatDailyReportMarkdown,
  formatDailyReportExport,
  parseDailyReportMarkdown,
  getDailyReport,
  syncProgressLog
};
