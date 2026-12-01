window.Progress = (() => {
  let C, api, active = false, built = false, loading = false;
  let data = {
    dir: '',
    path: '',
    filename: '',
    summary: {
      totalDays: 0,
      totalAttempted: 0,
      totalSolved: 0,
      totalActiveMs: 0,
      avgTimeToAcMs: null,
      medianTimeToAcMs: null,
      fastestTimeToAcMs: null,
      avgActivePerAcMs: null,
      latestComparison: null,
      latestDate: '',
      window7d: null,
      window30d: null,
      currentStreak: 0,
      longestStreak: 0,
      verdicts: { AC: 0, WA: 0, TLE: 0, RTE: 0, MLE: 0 },
      topSites: [],
      topLangs: [],
      topComplexities: []
    },
    days: [],
    markdown: ''
  };
  const ps = { mode: 'timeline', q: '', verdict: '', month: '', selectedDay: '', expFmt: 'md' };

  const $ = s => document.querySelector(s), esc = s => C.esc(s), T = () => C.T();
  const vLabel = v => (C && C.verdictLabel ? C.verdictLabel(v) : v);
  const LOC = () => ({ vi: 'vi-VN', en: 'en-US', ru: 'ru-RU' }[C.S.lang] || 'vi-VN');
  const ALL_VERDICTS = ['AC', 'WA', 'TLE', 'RTE', 'MLE'];
  const ymd = (ms = Date.now()) => {
    const d = new Date(ms);
    return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
  };
  const shiftDay = (dateStr, delta) => {
    const d = new Date((dateStr || ymd()) + 'T00:00:00');
    d.setDate(d.getDate() + delta);
    return ymd(d.getTime());
  };
  const SVG = d => `<svg width="13" height="13" viewBox="0 0 13 13" fill="none" stroke="currentColor" stroke-width="1.4" stroke-linecap="round" stroke-linejoin="round">${d}</svg>`;
  const ICO = {
    refresh: SVG('<path d="M2.2 5.4A4.4 4.4 0 0110 3.3l.9.9"/><path d="M10.9 1.7v2.5H8.4M10.8 7.6A4.4 4.4 0 013 9.7l-.9-.9"/><path d="M2.1 11.3V8.8h2.5"/>'),
    copy: SVG('<rect x="4" y="4" width="7" height="7" rx="1.4"/><path d="M8.8 4V2.8a1 1 0 00-1-1H3a1 1 0 00-1 1v4.8a1 1 0 001 1H4"/>'),
    download: SVG('<path d="M6.5 2v6.2M4.1 6.1L6.5 8.5l2.4-2.4M2.2 10.6h8.6"/>'),
    prev: SVG('<path d="M8 2.5L4 6.5l4 4"/>'),
    next: SVG('<path d="M5 2.5l4 4-4 4"/>'),
    ext: SVG('<path d="M5.6 2.6H2.8a.8.8 0 00-.8.8v6.8c0 .44.36.8.8.8h6.8a.8.8 0 00.8-.8V7.4M7.6 2h3.4v3.4M11 2L6 7"/>'),
    clock: SVG('<circle cx="6.5" cy="6.5" r="4.8"/><path d="M6.5 3.8v2.9l2 1.2"/>'),
    star: '<svg width="12" height="12" viewBox="0 0 14 14" fill="currentColor" aria-hidden="true"><path d="M7 1.6l1.6 3.4 3.7.5-2.7 2.6.7 3.7L7 10.1 3.7 11.8l.7-3.7L1.7 5.5 5.4 5z"/></svg>'
  };

  function fmtDur(ms) {
    const s = Math.floor(Math.max(0, Number(ms) || 0) / 1000);
    if (s <= 0) return '0m';
    if (s < 60) return `${s}s`;
    const m = Math.floor(s / 60), h = Math.floor(m / 60), r = m % 60;
    if (h > 0 && r > 0) return `${h}h ${r}m`;
    if (h > 0) return `${h}h`;
    return `${r}m`;
  }

  function fmtExact(ms) {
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

  function fmtSignedExact(deltaMs) {
    if (deltaMs === null || deltaMs === undefined || !Number.isFinite(Number(deltaMs))) return '—';
    const n = Math.round(Number(deltaMs));
    if (Math.abs(n) < 1000) return '0s';
    const sign = n > 0 ? '+' : '-';
    return `${sign}${fmtExact(Math.abs(n))}`;
  }

  function dayTitle(day) {
    const t = T();
    const d = new Date(day + 'T00:00:00');
    const td = new Date(); td.setHours(0, 0, 0, 0);
    const diff = Math.round((td - d) / 864e5);
    const full = d.toLocaleDateString(LOC(), { weekday: 'short', day: 'numeric', month: 'short', year: 'numeric' });
    if (diff === 0) return `${t.today} · ${full}`;
    if (diff === 1) return `${t.yesterday} · ${full}`;
    return full;
  }

  function buildEmptyDailyMarkdown(dateStr) {
    const date = /^\d{4}-\d{2}-\d{2}$/.test(String(dateStr || '')) ? String(dateStr) : ymd();
    const weekday = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'][new Date(date + 'T00:00:00').getDay()] || '';
    const best = (data.summary && data.summary.longestStreak) || 0;
    return [
      `# Daily Coding Report — ${date}${weekday ? ` (${weekday})` : ''}`,
      '',
      '> Auto-generated from Algooly Coding History (`meta.json`, solution files, verdicts, and study sessions).',
      '',
      `- **Date:** ${date}${weekday ? ` (${weekday})` : ''}`,
      '- **Summary:** 0 solved / 0 attempted (0% AC)',
      '- **Active Time:** 0m',
      '- **Efficiency:** Avg Time-to-AC: — | Fastest AC: — | Active/AC: —',
      `- **Streak:** 0d${best > 0 ? ` (Best: ${best}d)` : ''}`,
      '- **Verdicts:** AC: 0, WA: 0, TLE: 0, RTE: 0, MLE: 0',
      '',
      '## Problems',
      '',
      '_No coding activity recorded for this day._',
      ''
    ].join('\n');
  }

  function selectedDailyReport() {
    const days = data.days || [];
    const targetDate = ps.selectedDay || (days[0] && days[0].date) || ymd();
    const found = days.find(d => d.date === targetDate);
    if (found && found.markdown) {
      return {
        date: found.date,
        filename: found.filename || `${found.date}.md`,
        path: found.path || (data.dir ? `${data.dir}/${found.date}.md` : `progress-log/${found.date}.md`),
        markdown: found.markdown
      };
    }
    const md = buildEmptyDailyMarkdown(targetDate);
    return {
      date: targetDate,
      filename: `${targetDate}.md`,
      path: data.dir ? `${data.dir}/${targetDate}.md` : `progress-log/${targetDate}.md`,
      markdown: md
    };
  }

  function init(core) {
    C = core; api = core.api;
    api.on('history-changed', (() => {
      let timer = 0;
      return () => {
        clearTimeout(timer);
        timer = setTimeout(() => load(false), 260);
      };
    })());
    document.addEventListener('click', onClick);
    document.addEventListener('dblclick', onDoubleClick);
    document.addEventListener('keydown', onKeyDown);
    document.addEventListener('input', onInput);
    document.addEventListener('change', onChange);
    let rTimer = 0;
    window.addEventListener('resize', () => {
      if (!active) return;
      clearTimeout(rTimer);
      rTimer = setTimeout(renderD3SpeedChart, 120);
    });
    load(false);
  }

  async function load(forceRender = true) {
    if (loading) return;
    loading = true;
    try {
      const res = await api.inv('p-get');
      if (res && !res.error && res.summary) {
        data = res;
        if (!ps.month) {
          ps.month = (data.days[0] && data.days[0].date.slice(0, 7)) || ymd().slice(0, 7);
        }
        if (!ps.selectedDay) {
          ps.selectedDay = (data.days[0] && data.days[0].date) || ymd();
        }
        C.renderChrome();
        if (active || forceRender) render();
      }
    } catch (e) {}
    finally { loading = false; }
  }

  function show() {
    active = true;
    if (!built) build();
    render();
    load(true);
  }

  function hide() { active = false; }

  function rerender() {
    if (!active) return;
    render();
  }

  function build() {
    built = true;
    $('#pview').innerHTML = '<div id="pgMain"><div id="pgBar"></div><div id="pgBody"></div></div>';
  }

  function filterDay(day) {
    const q = ps.q.trim().toLowerCase();
    const vFilter = ps.verdict;
    const problems = (day.problems || []).filter(p => {
      if (vFilter) {
        if (vFilter === 'AC') { if (!p.daySolved && !p.solved) return false; }
        else if (!(p.dayVerdicts || p.verdicts || []).includes(vFilter)) return false;
      }
      if (q) {
        const hay = [day.date, p.name, p.title, p.site, p.complexity, ...(p.langs || []), ...(p.verdicts || [])].join(' ').toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });
    if ((q || vFilter) && !problems.length) return null;
    return { ...day, problems };
  }

  function verdictBadges(vObj, allowZero = false) {
    return ALL_VERDICTS
      .filter(k => allowZero || (vObj[k] || 0) > 0)
      .map(k => `<span class="hs vd ${k}" data-vd="${k}">${esc(vLabel(k))}: ${vObj[k] || 0}</span>`)
      .join('');
  }

  function trendPill(text, polarity) {
    const cls = polarity > 0 ? 'good' : polarity < 0 ? 'warn' : 'flat';
    return `<span class="pg-trend ${cls}">${esc(text)}</span>`;
  }

  function renderComparisonPills(comp, suffix = '') {
    if (!comp) return '';
    const t = T();
    const out = [];
    out.push(trendPill(`${comp.solvedDelta >= 0 ? '+' : ''}${comp.solvedDelta} AC${suffix}`, comp.solvedDelta));
    if (comp.acRateDelta !== 0) {
      out.push(trendPill(`${comp.acRateDelta > 0 ? '+' : ''}${comp.acRateDelta}% ${t.plAcRate}`, comp.acRateDelta));
    }
    if (comp.avgTimeToAcDeltaMs !== null && comp.avgTimeToAcDeltaMs !== undefined) {
      // Negative Time-to-AC delta means faster solves -> good (+1 polarity)
      const pol = comp.avgTimeToAcDeltaMs < -999 ? 1 : comp.avgTimeToAcDeltaMs > 999 ? -1 : 0;
      out.push(trendPill(`${fmtSignedExact(comp.avgTimeToAcDeltaMs)} ${t.plSolveSpeedLabel}`, pol));
    }
    return out.join('');
  }

  function renderProblemRow(p) {
    const t = T();
    const statusTags = [];
    if (p.daySolved) statusTags.push(`<span class="hs vd AC" data-vd="AC">${esc(vLabel('AC'))}</span>`);
    else if (p.solved) statusTags.push('<span class="hs ok">AC*</span>');
    for (const v of (p.dayVerdicts || p.verdicts || [])) {
      statusTags.push(`<span class="hs vd ${v}" data-vd="${v}">${esc(vLabel(v))}</span>`);
    }
    if (!statusTags.length) statusTags.push(`<span class="hs lang">${esc(t.plAttemptedTag)}</span>`);

    const ratingBadge = p.rating
      ? `<span class="hs rating">${esc(p.rating)}</span>`
      : p.ratingEstimate
        ? `<span class="hs rating estimated">~${esc(p.ratingEstimate)}</span>`
        : '';

    const hasTta = p.timeToAcMs !== null && p.timeToAcMs !== undefined;
    const ttaBadge = hasTta
      ? `<span class="hs pg-tta" title="${esc(t.plTimeToAc)}">${ICO.clock}<span>${esc(fmtExact(p.timeToAcMs))}</span></span>`
      : '';

    return `<div class="pg-prob ${p.daySolved ? 'is-ac' : ''}" data-pgopen="${esc(p.id)}" role="button" tabindex="0">
      <div class="pg-prob-left">
        <span class="pg-prob-tags">${statusTags.join('')}</span>
        <b class="pg-prob-name">${esc(p.name)}</b>
        ${p.star ? `<span class="pg-star" title="Starred">${ICO.star}</span>` : ''}
      </div>
      <div class="pg-prob-right">
        ${p.site ? `<span class="hs lang">${esc(p.site)}</span>` : ''}
        ${(p.langs || []).map(l => `<span class="hs lang">${esc(l)}</span>`).join('')}
        ${ratingBadge}
        ${ttaBadge}
        ${p.activeMs > 0 ? `<span class="hs lang">${esc(fmtDur(p.activeMs))}</span>` : ''}
        ${p.complexity ? `<span class="hs lang pg-cx">${esc(p.complexity)}</span>` : ''}
        ${p.url ? `<button type="button" class="pg-ext" data-ext="${esc(p.url)}" title="${esc(t.openLink)}" aria-label="${esc(t.openLink)}">${ICO.ext}</button>` : ''}
      </div>
    </div>`;
  }

  function renderDayCard(day, compact = false) {
    const t = T();
    const vHtml = verdictBadges(day.verdicts || {});
    const probsHtml = (day.problems || []).map(renderProblemRow).join('');
    const avgTtaHtml = (day.avgTimeToAcMs !== null && day.avgTimeToAcMs !== undefined)
      ? `<span class="pg-pill pg-tta-pill">${ICO.clock}<span>${esc(t.plAvgSolveShort)}: ${esc(fmtExact(day.avgTimeToAcMs))}</span></span>`
      : '';
    const comp = day.comparison;
    const compLabel = comp ? (comp.isYesterday ? t.plVsYesterday : t.plVsPrevDay(comp.prevDate)) : '';

    return `<article class="pg-day ${compact ? 'compact' : ''}">
      <div class="pg-day-head">
        <div class="pg-day-title">
          <b>${esc(dayTitle(day.date))}</b>
          <span class="pg-day-date">${esc(day.date)}</span>
        </div>
        <div class="pg-day-metrics">
          <span class="pg-pill ok">${esc(t.plSolvedRatio(day.solved, day.attempted))}</span>
          ${avgTtaHtml}
          ${day.activeMs > 0 ? `<span class="pg-pill">${esc(fmtDur(day.activeMs))}</span>` : ''}
          ${vHtml}
          <button type="button" class="hb pg-day-mdbtn" data-pgmd="${esc(day.date)}" title="${esc(t.plDailyMd)}">${esc(day.filename || `${day.date}.md`)}</button>
        </div>
      </div>
      ${comp ? `<div class="pg-day-comp"><span class="pg-comp-lbl">${esc(compLabel)}:</span>${renderComparisonPills(comp)}</div>` : ''}
      ${(day.sites && day.sites.length) || (day.langs && day.langs.length) ? `<div class="pg-day-sub">
        ${(day.sites || []).slice(0, 4).map(s => `<span>${esc(s.name)} (${s.count})</span>`).join('')}
        ${(day.langs || []).slice(0, 4).map(l => `<span>${esc(l.name)} (${l.count})</span>`).join('')}
      </div>` : ''}
      <div class="pg-probs">${probsHtml || `<div class="pg-empty-day">${esc(t.plNoDayProblems)}</div>`}</div>
    </article>`;
  }

  function renderComparisonPanel() {
    const t = T(), s = data.summary || {};
    const comp = s.latestComparison;
    const w7 = s.window7d;
    if (!s.totalDays && !w7) return '';

    const compLabel = comp
      ? `${s.latestDate} · ${comp.isYesterday ? t.plVsYesterday : t.plVsPrevDay(comp.prevDate)}`
      : (s.latestDate || '');
    const dodHtml = comp
      ? `<div class="pg-cmp-pills">${renderComparisonPills(comp)}</div>`
      : `<div class="pg-cmp-empty">${esc(t.plNoPrevComp)}</div>`;

    const w7Days = (w7 && w7.days) || [];
    const maxVal = Math.max(1, ...w7Days.map(d => Math.max(d.attempted || 0, d.solved || 0)));
    const barsHtml = w7Days.map(d => {
      const attH = Math.round(((d.attempted || 0) / maxVal) * 100);
      const solH = Math.round(((d.solved || 0) / maxVal) * 100);
      const hasTta = d.avgTimeToAcMs !== null && d.avgTimeToAcMs !== undefined;
      const tip = `${d.date}: ${d.solved}/${d.attempted} AC${hasTta ? ` · ${t.plAvgSolveTime}: ${fmtExact(d.avgTimeToAcMs)}` : ''}`;
      return `<button type="button" class="pg-7d-col ${d.date === ps.selectedDay ? 'sel' : ''}" data-pg7day="${esc(d.date)}" title="${esc(tip)}">
        <span class="pg-7d-cnt">${d.solved}/${d.attempted}</span>
        <span class="pg-7d-track">
          <i class="pg-7d-att" style="height:${attH}%"></i>
          <i class="pg-7d-sol" style="height:${solH}%"></i>
        </span>
        <span class="pg-7d-tta">${hasTta ? esc(fmtExact(d.avgTimeToAcMs)) : '—'}</span>
        <span class="pg-7d-lbl">${esc(d.shortLabel)}</span>
      </button>`;
    }).join('');

    const d7 = w7 && w7.deltas;
    const w7Badges = [];
    if (w7 && w7.current) {
      w7Badges.push(`<span class="pg-pill ok">${w7.current.solved}/${w7.current.attempted} AC (${w7.current.acRate}%)</span>`);
      if (w7.current.avgTimeToAcMs !== null && w7.current.avgTimeToAcMs !== undefined) {
        w7Badges.push(`<span class="pg-pill">${esc(t.plAvgSolveShort)}: ${esc(fmtExact(w7.current.avgTimeToAcMs))}</span>`);
      }
    }
    const w7DeltaHtml = d7 ? renderComparisonPills(d7, ` (${t.plVsPrior7d})`) : '';

    return `<section class="pg-compare">
      <div class="pg-cmp-card">
        <div class="pg-cmp-head">
          <b>${esc(t.plDodTitle)}</b>
          <span>${esc(compLabel)}</span>
        </div>
        ${dodHtml}
        <div class="pg-eff-row">
          <div><small>${esc(t.plAvgSolveTime)}</small><b>${esc(fmtExact(s.avgTimeToAcMs))}</b></div>
          <div><small>${esc(t.plFastestAc)}</small><b>${esc(fmtExact(s.fastestTimeToAcMs))}</b></div>
          <div><small>${esc(t.plActivePerAc)}</small><b>${esc(fmtExact(s.avgActivePerAcMs))}</b></div>
        </div>
      </div>
      <div class="pg-cmp-card pg-7d-card">
        <div class="pg-cmp-head">
          <b>${esc(t.pl7dTitle)}</b>
          <div class="pg-7d-summary">${w7Badges.join('')}${w7DeltaHtml}</div>
        </div>
        <div class="pg-7d-chart">${barsHtml}</div>
      </div>
    </section>
    ${render30dSpeedCard()}`;
  }

  function render30dSpeedCard() {
    const t = T(), s = data.summary || {}, w30 = s.window30d;
    if (!w30) return '';
    const badges = [];
    if (w30.avgTimeToAcMs !== null && w30.avgTimeToAcMs !== undefined) {
      badges.push(`<span class="pg-pill pg-tta-pill">${ICO.clock}<span>${esc(t.pl30dAvgLine(fmtExact(w30.avgTimeToAcMs)))}</span></span>`);
    }
    if (w30.trendDeltaMs !== null && w30.trendDeltaMs !== undefined) {
      const pol = w30.trendDeltaMs < -999 ? 1 : w30.trendDeltaMs > 999 ? -1 : 0;
      badges.push(trendPill(`${fmtSignedExact(w30.trendDeltaMs)} (${t.pl30dTrendHint})`, pol));
    }
    return `<section class="pg-cmp-card pg-d3-card">
      <div class="pg-cmp-head">
        <b>${esc(t.pl30dTitle)}</b>
        <div class="pg-7d-summary">
          <span>${esc(w30.startDate)} → ${esc(w30.endDate)}</span>
          ${badges.join('')}
        </div>
      </div>
      <div id="pgD3Chart" class="pg-d3-chart"></div>
    </section>`;
  }

  function renderD3SpeedChart() {
    const host = $('#pgD3Chart');
    const t = T();
    const w30 = data && data.summary && data.summary.window30d;
    if (!host || !w30) return;

    const series = Array.isArray(w30.days) ? w30.days : [];
    const activePts = series.filter(d => d.avgTimeToAcMs !== null && d.avgTimeToAcMs !== undefined);
    if (!activePts.length) {
      host.innerHTML = `<div class="pg-d3-empty">${esc(t.pl30dEmpty)}</div>`;
      return;
    }

    const d3 = window.d3;
    if (!d3) {
      host.innerHTML = `<div class="pg-d3-empty">${esc(t.pl30dEmpty)}</div>`;
      return;
    }

    host.innerHTML = '';
    const rectW = host.getBoundingClientRect ? host.getBoundingClientRect().width : 0;
    const width = Math.max(460, Math.round(rectW || host.clientWidth || 760));
    const height = 210;
    const margin = { top: 18, right: 20, bottom: 28, left: 56 };
    const innerW = Math.max(120, width - margin.left - margin.right);
    const innerH = Math.max(80, height - margin.top - margin.bottom);

    const maxMs = Math.max(60000, d3.max(activePts, d => d.avgTimeToAcMs) || 60000);
    const yMaxMin = (maxMs / 60000) * 1.18;

    const x = d3.scalePoint()
      .domain(series.map(d => d.date))
      .range([0, innerW])
      .padding(0.35);

    const y = d3.scaleLinear()
      .domain([0, yMaxMin])
      .nice(4)
      .range([innerH, 0]);

    const svg = d3.select(host)
      .append('svg')
      .attr('class', 'pg-d3-svg')
      .attr('viewBox', `0 0 ${width} ${height}`)
      .attr('preserveAspectRatio', 'none');

    const defs = svg.append('defs');
    const grad = defs.append('linearGradient')
      .attr('id', 'pgD3AreaGrad')
      .attr('x1', '0%')
      .attr('y1', '0%')
      .attr('x2', '0%')
      .attr('y2', '100%');
    grad.append('stop').attr('offset', '0%').attr('stop-color', 'var(--accent)').attr('stop-opacity', 0.28);
    grad.append('stop').attr('offset', '100%').attr('stop-color', 'var(--accent)').attr('stop-opacity', 0.01);

    const g = svg.append('g').attr('transform', `translate(${margin.left},${margin.top})`);

    // Gridlines
    g.append('g')
      .attr('class', 'pg-d3-grid')
      .call(d3.axisLeft(y).ticks(4).tickSize(-innerW).tickFormat(''));

    // Average reference line across 30d
    if (w30.avgTimeToAcMs !== null && w30.avgTimeToAcMs !== undefined) {
      const avgY = y(w30.avgTimeToAcMs / 60000);
      g.append('line')
        .attr('class', 'pg-d3-avgline')
        .attr('x1', 0)
        .attr('x2', innerW)
        .attr('y1', avgY)
        .attr('y2', avgY);
    }

    // X Axis (~6 spaced date labels across 30 days)
    const tickDates = series
      .filter((_, idx) => idx === 0 || idx === series.length - 1 || idx % 6 === 0)
      .map(d => d.date);
    g.append('g')
      .attr('class', 'pg-d3-axis')
      .attr('transform', `translate(0,${innerH})`)
      .call(d3.axisBottom(x).tickValues(tickDates).tickFormat(d => d.slice(5)));

    // Y Axis
    g.append('g')
      .attr('class', 'pg-d3-axis')
      .call(d3.axisLeft(y).ticks(4).tickFormat(v => fmtExact(v * 60000)));

    // Area & Line across active AC days
    const lineGen = d3.line()
      .x(d => x(d.date))
      .y(d => y(d.avgTimeToAcMs / 60000))
      .curve(d3.curveMonotoneX);

    const areaGen = d3.area()
      .x(d => x(d.date))
      .y0(innerH)
      .y1(d => y(d.avgTimeToAcMs / 60000))
      .curve(d3.curveMonotoneX);

    if (activePts.length >= 2) {
      g.append('path')
        .datum(activePts)
        .attr('class', 'pg-d3-area')
        .attr('fill', 'url(#pgD3AreaGrad)')
        .attr('d', areaGen);

      g.append('path')
        .datum(activePts)
        .attr('class', 'pg-d3-line')
        .attr('d', lineGen);
    }

    const tooltip = d3.select(host)
      .append('div')
      .attr('class', 'pg-d3-tip')
      .style('display', 'none');

    // Interactive points
    g.selectAll('.pg-d3-pt')
      .data(activePts)
      .enter()
      .append('circle')
      .attr('class', d => `pg-d3-pt ${d.date === ps.selectedDay ? 'sel' : ''}`)
      .attr('cx', d => x(d.date))
      .attr('cy', d => y(d.avgTimeToAcMs / 60000))
      .attr('r', d => d.date === ps.selectedDay ? 5.5 : 4.2)
      .on('mouseenter', function (_, d) {
        d3.select(this).attr('r', 6.5);
        const cx = x(d.date) + margin.left;
        const cy = y(d.avgTimeToAcMs / 60000) + margin.top;
        const fastHtml = d.fastestTimeToAcMs !== null && d.fastestTimeToAcMs !== undefined
          ? `<br>${esc(t.plFastestAc)}: <b>${esc(fmtExact(d.fastestTimeToAcMs))}</b>`
          : '';
        tooltip
          .style('display', 'block')
          .style('left', `${Math.min(width - 175, Math.max(8, cx + 10))}px`)
          .style('top', `${Math.max(6, cy - 42)}px`)
          .html(`<b>${esc(d.date)} (${esc(d.weekday)})</b><br>${esc(t.plAvgSolveTime)}: <b>${esc(fmtExact(d.avgTimeToAcMs))}</b>${fastHtml}<br>${d.solved}/${d.attempted} AC`);
      })
      .on('mouseleave', function (_, d) {
        d3.select(this).attr('r', d.date === ps.selectedDay ? 5.5 : 4.2);
        tooltip.style('display', 'none');
      })
      .on('click', (_, d) => {
        ps.selectedDay = d.date;
        ps.month = d.date.slice(0, 7);
        if (ps.mode === 'timeline') ps.mode = 'calendar';
        render();
      });
  }

  function renderStatsStrip() {
    const t = T(), s = data.summary || {}, v = s.verdicts || {};
    const rate = s.totalAttempted > 0 ? Math.round((s.totalSolved / s.totalAttempted) * 100) : 0;
    const avgMs = s.totalDays > 0 ? Math.round((s.totalActiveMs || 0) / s.totalDays) : 0;
    const verdictChips = ALL_VERDICTS.map(k => {
      const on = ps.verdict === k;
      return `<button type="button" class="pg-vbtn vt ${k} ${on ? 'on' : ''}" data-pgv="${k}">${esc(vLabel(k))}: ${v[k] || 0}</button>`;
    }).join('');
    const topSites = (s.topSites || []).slice(0, 5).map(x => `<span class="pg-tag">${esc(x.name)} <em>${x.count}</em></span>`).join('');
    const topLangs = (s.topLangs || []).slice(0, 5).map(x => `<span class="pg-tag">${esc(x.name)} <em>${x.count}</em></span>`).join('');
    const topCx = (s.topComplexities || []).slice(0, 4).map(x => `<span class="pg-tag">${esc(x.name)} <em>${x.count}</em></span>`).join('');

    return `<section class="pg-stats">
      <div class="pg-kpi">
        <small>${esc(t.plSolvedAttempted)}</small>
        <b>${s.totalSolved || 0} <span>/ ${s.totalAttempted || 0}</span></b>
        <div class="pg-bar-track"><i style="width:${rate}%"></i></div>
        <em>${rate}% ${esc(t.plAcRate)}</em>
      </div>
      <div class="pg-kpi">
        <small>${esc(t.plStreaks)}</small>
        <b>${s.currentStreak || 0}${esc(t.plDayUnit)}</b>
        <em>${esc(t.plBestStreak(s.longestStreak || 0))} · ${esc(t.plActiveDays(s.totalDays || 0))}</em>
      </div>
      <div class="pg-kpi">
        <small>${esc(t.plActiveTime)}</small>
        <b>${esc(fmtDur(s.totalActiveMs || 0))}</b>
        <em>${esc(t.plAvgPerDay(fmtDur(avgMs)))} · ${esc(t.plAvgSolveShort)}: ${esc(fmtExact(s.avgTimeToAcMs))}</em>
      </div>
      <div class="pg-kpi pg-kpi-verdicts">
        <small>${esc(t.plVerdicts)}</small>
        <div class="pg-vlist">${verdictChips}</div>
      </div>
    </section>
    ${renderComparisonPanel()}
    ${(topSites || topLangs || topCx) ? `<section class="pg-insights">
      ${topSites ? `<div class="pg-ins-grp"><span>${esc(t.plTopSites)}:</span>${topSites}</div>` : ''}
      ${topLangs ? `<div class="pg-ins-grp"><span>${esc(t.plTopLangs)}:</span>${topLangs}</div>` : ''}
      ${topCx ? `<div class="pg-ins-grp"><span>${esc(t.plTopTags)}:</span>${topCx}</div>` : ''}
    </section>` : ''}`;
  }

  function renderTimeline() {
    const t = T();
    const filtered = (data.days || []).map(filterDay).filter(Boolean);
    if (!filtered.length) {
      return `<div class="pg-empty"><h3>${esc(t.plEmptyTitle)}</h3><p>${esc(t.plEmptyBody)}</p></div>`;
    }
    return `<div class="pg-timeline">${filtered.map(d => renderDayCard(d)).join('')}</div>`;
  }

  function shiftMonth(ym, delta) {
    const [y, m] = (ym || ymd().slice(0, 7)).split('-').map(Number);
    const d = new Date(y, m - 1 + delta, 1);
    return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}`;
  }

  function renderCalendar() {
    const t = T();
    const ym = ps.month || ymd().slice(0, 7);
    const [y, m] = ym.split('-').map(Number);
    const first = new Date(y, m - 1, 1);
    const daysInMonth = new Date(y, m, 0).getDate();
    const lead = (first.getDay() + 6) % 7;
    const todayKey = ymd();
    const dayByDate = new Map((data.days || []).map(d => [d.date, d]));
    const monthTitle = first.toLocaleDateString(LOC(), { month: 'long', year: 'numeric' });
    const weekdays = [0, 1, 2, 3, 4, 5, 6].map(i => {
      const ref = new Date(2024, 0, 1 + i);
      return ref.toLocaleDateString(LOC(), { weekday: 'short' });
    });

    const lvl = d => {
      if (!d) return 0;
      const score = (d.solved || 0) * 2 + (d.attempted || 0);
      return score >= 8 ? 4 : score >= 5 ? 3 : score >= 3 ? 2 : score >= 1 ? 1 : 0;
    };

    const cells = [];
    for (let i = 0; i < lead; i++) cells.push('<div class="pg-cell empty"></div>');
    for (let dayNum = 1; dayNum <= daysInMonth; dayNum++) {
      const dateStr = `${ym}-${String(dayNum).padStart(2, '0')}`;
      const info = dayByDate.get(dateStr);
      const isToday = dateStr === todayKey;
      const isSel = dateStr === ps.selectedDay;
      const l = lvl(info);
      const dots = info ? ALL_VERDICTS.filter(k => (info.verdicts && info.verdicts[k] > 0)).slice(0, 4).map(k => `<i class="pg-dot ${k}"></i>`).join('') : '';
      cells.push(`<button type="button" class="pg-cell l${l} ${isToday ? 'today' : ''} ${isSel ? 'sel' : ''}" data-pgday="${dateStr}">
        <span class="pg-cnum">${dayNum}</span>
        ${info ? `<span class="pg-cstat">${info.solved}/${info.attempted}</span><span class="pg-cdots">${dots}</span>` : ''}
      </button>`);
    }

    const selDate = ps.selectedDay || todayKey;
    const rawSel = dayByDate.get(selDate);
    const filteredSel = rawSel ? filterDay(rawSel) : null;
    const detailHtml = filteredSel
      ? renderDayCard(filteredSel, true)
      : `<div class="pg-day compact"><div class="pg-day-head"><div class="pg-day-title"><b>${esc(dayTitle(selDate))}</b><span class="pg-day-date">${esc(selDate)}</span></div><div class="pg-day-metrics"><button type="button" class="hb pg-day-mdbtn" data-pgmd="${esc(selDate)}">${esc(selDate)}.md</button></div></div><div class="pg-empty-day">${esc(t.plNoDayProblems)}</div></div>`;

    const nowY = new Date().getFullYear();
    const dataYears = (data.days || []).map(d => Number(String(d.date || '').slice(0, 4))).filter(Number.isFinite);
    const minY = Math.min(nowY - 10, ...dataYears, y - 2);
    const maxY = Math.max(nowY + 2, ...dataYears, y + 1);
    const monthOpts = Array.from({ length: 12 }, (_, idx) => {
      const mNum = idx + 1;
      const label = new Date(2024, idx, 1).toLocaleDateString(LOC(), { month: 'long' });
      return `<option value="${mNum}" ${mNum === m ? 'selected' : ''}>${esc(label)}</option>`;
    }).join('');
    const yearOpts = [];
    for (let yr = maxY; yr >= minY; yr--) {
      yearOpts.push(`<option value="${yr}" ${yr === y ? 'selected' : ''}>${yr}</option>`);
    }

    return `<div class="pg-cal-wrap">
      <div class="pg-cal-panel">
        <div class="pg-cal-nav">
          <div class="pg-cal-pickers" title="${esc(monthTitle)}">
            <span class="sel"><select id="pgCalMonth" aria-label="Month">${monthOpts}</select></span>
            <span class="sel"><select id="pgCalYear" aria-label="Year">${yearOpts.join('')}</select></span>
          </div>
          <div class="pg-cal-btns">
            <button type="button" class="hb ic" data-pgmonth="-1" aria-label="Previous month">${ICO.prev}</button>
            <button type="button" class="hb" data-pgmonth="today">${esc(t.today)}</button>
            <button type="button" class="hb ic" data-pgmonth="1" aria-label="Next month">${ICO.next}</button>
          </div>
        </div>
        <div class="pg-cal-wd">${weekdays.map(w => `<span>${esc(w)}</span>`).join('')}</div>
        <div class="pg-cal-grid">${cells.join('')}</div>
      </div>
      <div class="pg-cal-detail">${detailHtml}</div>
    </div>`;
  }

  function renderMarkdownView() {
    const t = T();
    const rep = selectedDailyReport();
    const dayOptsMap = new Map((data.days || []).map(d => [d.date, d]));
    if (!dayOptsMap.has(rep.date)) {
      dayOptsMap.set(rep.date, { date: rep.date, solved: 0, attempted: 0, activeMs: 0 });
    }
    const todayStr = ymd();
    if (!dayOptsMap.has(todayStr)) {
      dayOptsMap.set(todayStr, { date: todayStr, solved: 0, attempted: 0, activeMs: 0 });
    }
    const orderedDates = [...dayOptsMap.keys()].sort((a, b) => b.localeCompare(a));

    return `<div class="pg-mdwrap">
      <div class="pg-mdhead">
        <div class="pg-mdnav">
          <button type="button" class="hb ic" data-pgdayshift="-1" aria-label="Previous day">${ICO.prev}</button>
          <span class="sel"><select id="pgMdDay">
            ${orderedDates.map(dt => {
              const info = dayOptsMap.get(dt);
              const label = `${dt}.md (${info.solved}/${info.attempted} AC · ${fmtDur(info.activeMs)})`;
              return `<option value="${esc(dt)}" ${dt === rep.date ? 'selected' : ''}>${esc(label)}</option>`;
            }).join('')}
          </select></span>
          <button type="button" class="hb ic" data-pgdayshift="1" aria-label="Next day">${ICO.next}</button>
          <button type="button" class="hb" data-pgdayshift="today">${esc(t.today)}</button>
        </div>
        <div class="pg-mdmeta">
          <span class="pg-mdpath" title="${esc(rep.path)}">${esc(rep.path)}</span>
          <span class="note">${esc(t.plMdHint)}</span>
        </div>
      </div>
      <pre class="pg-mdpre"><code>${esc(rep.markdown)}</code></pre>
    </div>`;
  }

  function render() {
    if (!built) return;
    const t = T();
    const qFocused = document.activeElement && document.activeElement.id === 'pq';
    const selStart = qFocused ? document.activeElement.selectionStart : null;

    $('#pgBar').innerHTML = `
      <div class="hsearch pg-search"><svg width="15" height="15" viewBox="0 0 18 18" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round"><circle cx="8" cy="8" r="5.5"/><path d="M12.2 12.2L16 16"/></svg><input id="pq" value="${esc(ps.q)}" placeholder="${esc(t.plSearchPh)}" spellcheck="false" autocomplete="off"></div>
      <span class="sel"><select id="pgVerdict">
        <option value="" ${!ps.verdict ? 'selected' : ''}>${esc(t.fStatus + ': ' + t.sAll)}</option>
        ${ALL_VERDICTS.map(v => `<option value="${v}" ${ps.verdict === v ? 'selected' : ''}>${esc(vLabel(v))}</option>`).join('')}
      </select></span>
      <div class="seg pg-modes" role="group">
        <button type="button" data-pgmode="timeline" class="${ps.mode === 'timeline' ? 'on' : ''}">${esc(t.plTimeline)}</button>
        <button type="button" data-pgmode="calendar" class="${ps.mode === 'calendar' ? 'on' : ''}">${esc(t.plCalendar)}</button>
        <button type="button" data-pgmode="markdown" class="${ps.mode === 'markdown' ? 'on' : ''}">.md</button>
      </div>
      <span class="sp"></span>
      <button type="button" class="hb ic" data-pgact="sync" title="${esc(t.plRefresh)}" aria-label="${esc(t.plRefresh)}">${ICO.refresh}</button>
      <button type="button" class="hb" data-pgact="copy">${ICO.copy}<span>${esc(t.copy)} .md</span></button>
      <span class="sel pg-exp-sel"><select id="pgExpFmt" aria-label="Export format">
        ${['md', 'json', 'csv', 'txt'].map(f => `<option value="${f}" ${(ps.expFmt || 'md') === f ? 'selected' : ''}>.${f}</option>`).join('')}
      </select></span>
      <button type="button" class="hb pri" data-pgact="export">${ICO.download}<span>${esc(t.plExportMd)}</span></button>
    `;

    if (qFocused) {
      const inp = $('#pq');
      if (inp) { inp.focus(); if (selStart !== null) inp.setSelectionRange(selStart, selStart); }
    }

    const content = ps.mode === 'calendar' ? renderCalendar() : ps.mode === 'markdown' ? renderMarkdownView() : renderTimeline();
    $('#pgBody').innerHTML = renderStatsStrip() + content;
    renderD3SpeedChart();
  }

  function editVerdictName(el, code) {
    if (!el || !ALL_VERDICTS.includes(code) || el.querySelector('.vd-edit')) return;
    const inp = document.createElement('input');
    inp.type = 'text';
    inp.className = 'vd-edit';
    inp.maxLength = 18;
    inp.value = vLabel(code);
    el.replaceChildren(inp);
    inp.focus();
    inp.select();
    let done = false;
    const finish = save => {
      if (done) return;
      done = true;
      if (save && C.setVerdictLabel) C.setVerdictLabel(code, inp.value);
      else render();
    };
    inp.addEventListener('click', ev => ev.stopPropagation());
    inp.addEventListener('dblclick', ev => ev.stopPropagation());
    inp.addEventListener('keydown', ev => {
      if (ev.key === 'Enter') { ev.preventDefault(); ev.stopPropagation(); finish(true); }
      else if (ev.key === 'Escape') { ev.preventDefault(); ev.stopPropagation(); finish(false); }
    });
    inp.addEventListener('blur', () => finish(true));
  }

  function onDoubleClick(e) {
    if (!active || !e.target.closest('#pview')) return;
    const vd = e.target.closest('.hs.vd[data-vd]');
    if (vd) { e.preventDefault(); e.stopPropagation(); return editVerdictName(vd, vd.dataset.vd); }
    const vBtn = e.target.closest('.pg-vbtn[data-pgv]');
    if (vBtn) { e.preventDefault(); e.stopPropagation(); return editVerdictName(vBtn, vBtn.dataset.pgv); }
  }

  function onClick(e) {
    if (!active) return;
    const t = T();
    if (e.target.closest('.vd-edit')) return;
    const vdBadge = e.target.closest('.hs.vd[data-vd]');
    if (vdBadge && e.target.closest('#pview')) {
      e.preventDefault(); e.stopPropagation();
      return editVerdictName(vdBadge, vdBadge.dataset.vd);
    }
    const extBtn = e.target.closest('[data-ext]');
    if (extBtn && e.target.closest('#pview')) {
      e.preventDefault(); e.stopPropagation();
      return api.openExt(extBtn.dataset.ext);
    }
    const modeBtn = e.target.closest('[data-pgmode]');
    if (modeBtn) { ps.mode = modeBtn.dataset.pgmode; return render(); }

    const mdBtn = e.target.closest('[data-pgmd]');
    if (mdBtn) {
      const d = mdBtn.dataset.pgmd;
      ps.selectedDay = d;
      ps.month = d.slice(0, 7);
      ps.mode = 'markdown';
      return render();
    }

    const d7Btn = e.target.closest('[data-pg7day]');
    if (d7Btn) {
      const d = d7Btn.dataset.pg7day;
      ps.selectedDay = d;
      ps.month = d.slice(0, 7);
      if (ps.mode === 'timeline') ps.mode = 'calendar';
      return render();
    }

    const vBtn = e.target.closest('[data-pgv]');
    if (vBtn) {
      const v = vBtn.dataset.pgv;
      ps.verdict = ps.verdict === v ? '' : v;
      return render();
    }

    const mBtn = e.target.closest('[data-pgmonth]');
    if (mBtn) {
      const val = mBtn.dataset.pgmonth;
      if (val === 'today') {
        const td = ymd();
        ps.month = td.slice(0, 7);
        ps.selectedDay = td;
      } else {
        ps.month = shiftMonth(ps.month, Number(val));
      }
      return render();
    }

    const dsBtn = e.target.closest('[data-pgdayshift]');
    if (dsBtn) {
      const val = dsBtn.dataset.pgdayshift;
      if (val === 'today') ps.selectedDay = ymd();
      else ps.selectedDay = shiftDay(ps.selectedDay, Number(val));
      ps.month = ps.selectedDay.slice(0, 7);
      return render();
    }

    const dayBtn = e.target.closest('[data-pgday]');
    if (dayBtn) { ps.selectedDay = dayBtn.dataset.pgday; return render(); }

    const prob = e.target.closest('[data-pgopen]');
    if (prob) {
      const id = prob.dataset.pgopen;
      if (C.openHistoryProblem) C.openHistoryProblem(id);
      return;
    }

    const actBtn = e.target.closest('[data-pgact]');
    if (actBtn) {
      const act = actBtn.dataset.pgact;
      const rep = selectedDailyReport();
      if (act === 'sync') return load(true).then(() => C.toast(t.plSynced));
      if (act === 'copy') {
        if (navigator.clipboard && rep.markdown) {
          navigator.clipboard.writeText(rep.markdown).then(() => C.toast(t.copied)).catch(() => {});
        }
        return;
      }
      if (act === 'export') {
        const fmt = ($('#pgExpFmt') && $('#pgExpFmt').value) || ps.expFmt || 'md';
        api.inv('p-export', rep.date, fmt).then(r => {
          if (r && r.error) return C.toast(r.error);
          if (r && !r.canceled) C.toast(t.plExported);
        });
      }
    }
  }

  function onKeyDown(e) {
    if (!active || (e.key !== 'Enter' && e.key !== ' ')) return;
    if (e.target.closest('[data-ext], .vd-edit')) return;
    const prob = e.target.closest('[data-pgopen]');
    if (!prob) return;
    e.preventDefault();
    if (C.openHistoryProblem) C.openHistoryProblem(prob.dataset.pgopen);
  }

  function onInput(e) {
    if (!active) return;
    if (e.target.id === 'pq') { ps.q = e.target.value; render(); }
  }

  function onChange(e) {
    if (!active) return;
    if (e.target.id === 'pgVerdict') { ps.verdict = e.target.value; render(); }
    if (e.target.id === 'pgExpFmt') { ps.expFmt = e.target.value; }
    if (e.target.id === 'pgCalMonth' || e.target.id === 'pgCalYear') {
      const mEl = $('#pgCalMonth'), yEl = $('#pgCalYear');
      const mo = Number((mEl && mEl.value) || 1);
      const yr = Number((yEl && yEl.value) || new Date().getFullYear());
      if (yr >= 1970 && mo >= 1 && mo <= 12) {
        ps.month = `${yr}-${String(mo).padStart(2, '0')}`;
        render();
      }
    }
    if (e.target.id === 'pgMdDay') {
      ps.selectedDay = e.target.value;
      ps.month = ps.selectedDay.slice(0, 7);
      render();
    }
  }

  return {
    init,
    show,
    hide,
    rerender,
    refresh: () => load(true),
    count: () => (data && data.summary && data.summary.totalDays) || 0,
    getData: () => data
  };
})();
