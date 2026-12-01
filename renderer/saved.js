window.SavedView = (() => {
  let C, api, active = false, built = false, query = '', itemsCache = [];
  const $ = s => document.querySelector(s);
  const esc = s => C.esc(s);
  const T = () => C.T();

  const STAR_ON = '<svg width="14" height="14" viewBox="0 0 14 14" fill="currentColor" stroke="currentColor" stroke-width="1.2" stroke-linejoin="round"><path d="M7 1.6l1.6 3.4 3.7.5-2.7 2.6.7 3.7L7 10.1 3.7 11.8l.7-3.7L1.7 5.5 5.4 5z"/></svg>';

  function starredProblems() {
    const hist = (window.History && History.getItems) ? History.getItems() : null;
    const list = itemsCache.length ? itemsCache : (Array.isArray(hist) ? hist : []);
    return list.filter(i => i && i.meta && i.meta.star);
  }

  function count() {
    return starredProblems().length;
  }

  async function refresh() {
    if (api) {
      const r = await api.inv('h-scan').catch(() => null);
      if (r && Array.isArray(r.items)) itemsCache = r.items;
    } else if (window.History && History.getItems) {
      itemsCache = History.getItems();
    }
    if (C && C.renderChrome) C.renderChrome();
    if (active) render();
  }

  function build() {
    if (built) return;
    const host = $('#savedview');
    if (!host) return;
    built = true;
    host.innerHTML = `<div class="sv-wrap"><div class="sv-bar" id="svBar"></div><div class="sv-body" id="svBody"></div></div>`;
    host.addEventListener('click', async e => {
      const g = s => e.target.closest(s);
      let x;
      if ((x = g('[data-sv-unstar]'))) {
        e.stopPropagation();
        const id = x.dataset.svUnstar;
        await api.inv('h-meta', id, { star: false });
        itemsCache = itemsCache.map(i => i.id === id ? { ...i, meta: { ...i.meta, star: false } } : i);
        if (window.History && History.reload) await History.reload();
        refresh();
        return;
      }
      if ((x = g('[data-sv-ide]'))) {
        e.stopPropagation();
        if (C.openInIde) C.openInIde(x.dataset.svIde);
        return;
      }
      if ((x = g('[data-sv-hist]'))) {
        e.stopPropagation();
        if (C.openHistoryProblem) C.openHistoryProblem(x.dataset.svHist);
      }
    });
    host.addEventListener('input', e => {
      if (e.target.id === 'svQ') {
        query = e.target.value;
        renderBody();
      }
    });
  }

  function render() {
    if (!built) build();
    const bar = $('#svBar');
    if (!bar) return;
    const t = T();
    const probs = starredProblems();
    bar.innerHTML = `
      <div class="hsearch"><svg width="15" height="15" viewBox="0 0 18 18" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round"><circle cx="8" cy="8" r="5.5"/><path d="M12.2 12.2L16 16"/></svg><input id="svQ" value="${esc(query)}" placeholder="${esc(t.hSearch || 'Search…')}" spellcheck="false" autocomplete="off"></div>
      <span class="sv-count">${esc(t.ideSavedProblemsTab || 'Starred Problems')} (${probs.length})</span>`;
    renderBody();
  }

  function renderBody() {
    const body = $('#svBody');
    if (!body) return;
    const t = T();
    const q = query.trim().toLowerCase();
    const probs = starredProblems()
      .filter(i => !q || `${i.name} ${i.meta && i.meta.site || ''} ${i.meta && i.meta.title || ''}`.toLowerCase().includes(q))
      .sort((a, b) => (b.createdAt || 0) - (a.createdAt || 0));

    if (!probs.length) {
      body.innerHTML = `<div class="empty">${esc(q ? (t.none || 'No matching items.') : (t.ideSavedEmptyProblems || 'No starred problems yet.'))}</div>`;
      return;
    }

    body.innerHTML = `<div class="sv-grid">${probs.map(i => {
      const verdicts = (i.solved ? ['AC'] : []).concat(i.verdicts || []);
      const vHtml = verdicts.map(v => `<span class="hs vd ${v}">${esc(C.verdictLabel ? C.verdictLabel(v) : v)}</span>`).join('');
      const langs = (i.sols || []).filter(s => s.size > 0).map(s => `<span class="hs lang">${esc(s.name)}</span>`).join('');
      const metaChips = [
        i.meta && i.meta.site ? `<span class="hs lang">${esc(i.meta.site)}</span>` : '',
        i.meta && i.meta.rating ? `<span class="hs rating">${esc(i.meta.rating)}</span>` : ''
      ].join('');
      return `<article class="sv-card">
        <div class="sv-ch">
          <div>
            <h3 title="${esc(i.name)}">${esc(i.name)}</h3>
            <div class="sv-sub">${esc(i.day || '')}</div>
          </div>
          <button type="button" class="hb ic starred" data-sv-unstar="${esc(i.id)}" title="${esc(t.ideUnstar || 'Unstar')}" aria-label="${esc(t.ideUnstar || 'Unstar')}">${STAR_ON}</button>
        </div>
        <div class="hrow">${vHtml}${metaChips}${langs}</div>
        <div class="sv-acts">
          <button type="button" class="hb pri" data-sv-ide="${esc(i.id)}">${esc(t.ideOpenInIde || 'Open in IDE')}</button>
          <button type="button" class="hb" data-sv-hist="${esc(i.id)}">${esc(t.ideViewInHist || 'View in History')}</button>
        </div>
      </article>`;
    }).join('')}</div>`;
  }

  function init(core) {
    C = core;
    api = core.api;
  }

  function show() {
    active = true;
    build();
    render();
    refresh();
  }

  function hide() {
    active = false;
  }

  function rerender() {
    if (active) render();
  }

  return { init, show, hide, refresh, rerender, count };
})();
