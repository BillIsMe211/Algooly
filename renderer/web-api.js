(() => {
  const fileTokens = new Map();
  let tokenSeq = 0;

  const listeners = new Map();
  let evtSource = null;

  function ensureEvents() {
    if (evtSource) return;
    try {
      evtSource = new EventSource('/api/events');
      evtSource.onmessage = ev => {
        try {
          const msg = JSON.parse(ev.data);
          const cbs = listeners.get(msg.ch);
          if (cbs) for (const cb of cbs) cb(...(Array.isArray(msg.args) ? msg.args : []));
        } catch (e) {}
      };
    } catch (e) {}
  }

  function emitLocal(ch, ...args) {
    const cbs = listeners.get(ch);
    if (cbs) for (const cb of cbs) cb(...args);
  }

  document.addEventListener('fullscreenchange', () => {
    emitLocal('maxstate', !!document.fullscreenElement);
  });

  function pickFiles({ accept = '', multiple = false, directory = false } = {}) {
    return new Promise(resolve => {
      const inp = document.createElement('input');
      inp.type = 'file';
      if (accept) inp.accept = accept;
      if (multiple) inp.multiple = true;
      if (directory) {
        inp.webkitdirectory = true;
        inp.directory = true;
      }
      inp.style.display = 'none';
      document.body.appendChild(inp);
      let settled = false;
      const done = files => {
        if (settled) return;
        settled = true;
        window.removeEventListener('focus', onFocus);
        inp.remove();
        resolve(files);
      };
      const onFocus = () => {
        setTimeout(() => {
          if (!settled && (!inp.files || !inp.files.length)) done([]);
        }, 400);
      };
      inp.addEventListener('change', () => done(Array.from(inp.files || [])));
      inp.addEventListener('cancel', () => done([]));
      window.addEventListener('focus', onFocus, { once: true });
      inp.click();
    });
  }

  function arrayBufferToBase64(buf) {
    const bytes = new Uint8Array(buf);
    const chunk = 0x8000;
    let binary = '';
    for (let i = 0; i < bytes.length; i += chunk) {
      binary += String.fromCharCode(...bytes.subarray(i, i + chunk));
    }
    return btoa(binary);
  }

  function triggerDownload(blob, filename) {
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = filename || 'algooly-export.zip';
    a.style.display = 'none';
    document.body.appendChild(a);
    a.click();
    setTimeout(() => {
      a.remove();
      URL.revokeObjectURL(url);
    }, 1000);
  }

  async function rpc(ch, ...args) {
    const res = await fetch('/api/inv', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ ch, args })
    });
    const j = await res.json().catch(() => ({}));
    if (!res.ok) return { error: j.error || `HTTP ${res.status}` };
    return j.result;
  }

  async function blobToPngBlob(blob) {
    if (blob.type === 'image/png') return blob;
    const url = URL.createObjectURL(blob);
    try {
      const img = await new Promise((resolve, reject) => {
        const el = new Image();
        el.onload = () => resolve(el);
        el.onerror = reject;
        el.src = url;
      });
      const canvas = document.createElement('canvas');
      canvas.width = img.naturalWidth || img.width;
      canvas.height = img.naturalHeight || img.height;
      canvas.getContext('2d').drawImage(img, 0, 0);
      return await new Promise(resolve => canvas.toBlob(resolve, 'image/png'));
    } finally {
      URL.revokeObjectURL(url);
    }
  }

  const ON = new Set(['history-changed', 'history-new', 'toast', 'network-status', 'maxstate', 'pop', 'goto', 'qa-open']);
  const INV = new Set([
    'h-active', 'h-add-image', 'h-del-image', 'h-pick-solution', 'h-export-zip', 'h-export-selection-zip',
    'h-import-zip', 'h-import-folder',
    'h-scan', 'h-read', 'h-write', 'h-meta', 'h-delete', 'h-delete-many', 'h-rename', 'h-new',
    'h-new-group', 'h-move', 'h-move-many', 'h-copy-many', 'h-open', 'h-copyimg', 'h-copy-url',
    'h-path', 'h-pickroot', 'cfg-get', 'cfg-set', 'key-set', 'ai-refresh', 'h-estimate', 'ai-models',
    'network-status', 'win-ismax', 'h-link-status', 'h-find-link',
    'qa-copy', 'qa-hide', 'qa-size', 'snip-export', 'snip-import', 'h-check', 'h-study',
    'h-pick-video', 'h-video-link', 'h-video-clear', 'p-get', 'p-sync', 'p-export', 'qv-list', 'qv-submit',
    'ide-detect-compilers', 'ide-run-code', 'ide-ai-assist', 'ide-get-problem', 'ide-pick-save-path', 'ide-save-file'
  ]);

  window.api = {
    win: action => {
      if (action === 'max') {
        if (document.fullscreenElement) document.exitFullscreen().catch(() => {});
        else document.documentElement.requestFullscreen?.().catch(() => {});
      }
    },
    quit: () => {},
    setLang: lang => {
      fetch('/api/lang', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ lang })
      }).catch(() => {});
    },
    setTheme: theme => {
      fetch('/api/theme', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ theme })
      }).catch(() => {});
    },
    openExt: url => {
      if (!/^https?:\/\//i.test(String(url || ''))) return;
      const a = document.createElement('a');
      a.href = url;
      a.target = '_blank';
      a.rel = 'noopener noreferrer';
      a.style.display = 'none';
      document.body.appendChild(a);
      a.click();
      a.remove();
    },
    pathOf: f => {
      if (!f) return '';
      const token = `__file__:${++tokenSeq}`;
      fileTokens.set(token, f);
      return token;
    },
    pickBg: async src => {
      let file = null;
      if (typeof src === 'string' && fileTokens.has(src)) {
        file = fileTokens.get(src);
        fileTokens.delete(src);
      } else if (!src) {
        const files = await pickFiles({ accept: 'image/png,image/jpeg,image/webp,image/gif,image/bmp' });
        file = files[0] || null;
      }
      if (!file) return null;
      const buf = await file.arrayBuffer();
      const res = await fetch('/api/upload-bg', {
        method: 'POST',
        headers: { 'Content-Type': 'application/octet-stream', 'X-Filename': file.name || 'bg.png' },
        body: buf
      });
      const j = await res.json().catch(() => ({}));
      return j && j.url ? j.url : null;
    },
    inv: async (ch, ...args) => {
      if (!INV.has(ch)) throw new Error('blocked');

      if (ch === 'win-ismax') return !!document.fullscreenElement;

      if (ch === 'h-pick-solution') {
        const files = await pickFiles({ accept: '.cpp,.cc,.cxx,.c,.h,.hpp,.py,.java,.js,.mjs,.ts,.kt,.rs,.go,.cs,.txt,.md' });
        const f = files[0];
        if (!f) return { canceled: true };
        if (f.size > 2 * 1024 * 1024) return { error: 'File is too large (2 MB max)' };
        const buf = new Uint8Array(await f.arrayBuffer());
        if (buf.includes(0)) return { error: 'This is not a text file' };
        const text = new TextDecoder('utf-8').decode(buf).replace(/^\uFEFF/, '');
        const rawExt = (f.name.split('.').pop() || '').toLowerCase();
        const ext = rawExt === 'cc' || rawExt === 'cxx' || rawExt === 'h' || rawExt === 'hpp' ? 'cpp'
          : rawExt === 'mjs' ? 'js'
          : rawExt === 'md' ? 'txt'
          : ['cpp', 'py', 'java', 'js', 'ts', 'kt', 'rs', 'go', 'cs', 'c', 'txt'].includes(rawExt) ? rawExt : 'txt';
        return { name: f.name, ext, text };
      }

      if (ch === 'h-add-image') {
        const [id, kind] = args;
        if (kind === 'file') {
          const files = await pickFiles({ accept: 'image/png,image/jpeg,image/webp,image/bmp', multiple: true });
          if (!files.length) return { canceled: true };
          const payload = [];
          for (const f of files.slice(0, 20)) {
            if (f.size > 30 * 1024 * 1024) continue;
            payload.push({ name: f.name, dataBase64: arrayBufferToBase64(await f.arrayBuffer()) });
          }
          const r = await fetch('/api/history/add-image', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ id, files: payload })
          });
          return r.json();
        }
        if (kind === 'paste') {
          try {
            if (!navigator.clipboard || !navigator.clipboard.read) throw new Error('Clipboard read unavailable');
            const items = await navigator.clipboard.read();
            for (const item of items) {
              const imgType = item.types.find(t => t.startsWith('image/'));
              if (imgType) {
                const blob = await item.getType(imgType);
                const ext = imgType.split('/')[1]?.replace('jpeg', 'jpg') || 'png';
                const r = await fetch('/api/history/add-image', {
                  method: 'POST',
                  headers: { 'Content-Type': 'application/json' },
                  body: JSON.stringify({ id, files: [{ name: `paste.${ext}`, dataBase64: arrayBufferToBase64(await blob.arrayBuffer()) }] })
                });
                return r.json();
              }
            }
            return { error: 'No image found in clipboard' };
          } catch (e) {
            return { error: 'Clipboard image access was blocked or empty. Use "Choose images from computer" instead.' };
          }
        }
        if (kind === 'region') {
          return { error: 'Desktop screen capture is only available in the desktop app. Use "Choose images from computer" instead.' };
        }
        return { error: 'bad kind' };
      }

      if (ch === 'h-export-zip' || ch === 'h-export-selection-zip') {
        const ids = ch === 'h-export-selection-zip' ? args[0] : undefined;
        const format = ch === 'h-export-selection-zip' ? args[1] : args[0];
        const r = await fetch('/api/export-zip', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ ids, format })
        });
        if (!r.ok) {
          const j = await r.json().catch(() => ({}));
          return { error: j.error || `HTTP ${r.status}` };
        }
        const blob = await r.blob();
        const count = Number(r.headers.get('X-Algooly-Count') || 0);
        const files = Number(r.headers.get('X-Algooly-Files') || 0);
        const filename = r.headers.get('X-Algooly-Filename') || 'algooly-backup.zip';
        triggerDownload(blob, filename);
        return { count, files };
      }

      if (ch === 'h-import-zip') {
        const files = await pickFiles({ accept: '.zip,.algooly,.json,application/json,application/zip' });
        const f = files[0];
        if (!f) return { canceled: true };
        const r = await fetch('/api/import-zip', {
          method: 'POST',
          headers: { 'Content-Type': 'application/octet-stream', 'X-Filename': f.name || 'backup.zip' },
          body: await f.arrayBuffer()
        });
        return r.json();
      }

      if (ch === 'h-import-folder') {
        const files = await pickFiles({ directory: true, multiple: true });
        if (!files.length) return { canceled: true };
        const payload = [];
        for (const f of files.slice(0, 500)) {
          if (f.size > 30 * 1024 * 1024) continue;
          payload.push({ relPath: f.webkitRelativePath || f.name, dataBase64: arrayBufferToBase64(await f.arrayBuffer()) });
        }
        const r = await fetch('/api/import-folder', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ files: payload })
        });
        return r.json();
      }


      if (ch === 'h-copy-url') {
        const out = await rpc('h-copy-url', ...args);
        if (out && out.error) return out;
        if (out && out.url && navigator.clipboard) {
          await navigator.clipboard.writeText(out.url);
          return true;
        }
        return { error: 'Clipboard unavailable' };
      }

      if (ch === 'h-copyimg') {
        const out = await rpc('h-copyimg', ...args);
        if (out && out.error) return out;
        try {
          const resp = await fetch(out.url);
          const png = await blobToPngBlob(await resp.blob());
          if (!png || !navigator.clipboard || !window.ClipboardItem) throw new Error('Clipboard image unsupported');
          await navigator.clipboard.write([new ClipboardItem({ 'image/png': png })]);
          return true;
        } catch (e) {
          return { error: 'Could not copy image to clipboard in browser' };
        }
      }

      if (ch === 'h-pick-video') {
        const [id] = args;
        const files = await pickFiles({ accept: 'video/mp4,video/webm,video/quicktime,video/ogg,.mp4,.webm,.m4v,.mov,.ogv' });
        const f = files[0];
        if (!f) return { canceled: true };
        if (f.size > 200 * 1024 * 1024) return { error: 'Video is too large (200 MB max)' };
        const r = await fetch(`/api/history/add-video?id=${encodeURIComponent(id)}&name=${encodeURIComponent(f.name || 'lecture.mp4')}`, {
          method: 'POST',
          headers: { 'Content-Type': 'application/octet-stream' },
          body: await f.arrayBuffer()
        });
        return r.json().catch(() => ({ error: `HTTP ${r.status}` }));
      }

      if (ch === 'snip-export') {
        const content = String(args[0] || '');
        const fmt = ['json', 'md', 'txt'].includes(String(args[1] || '').toLowerCase()) ? String(args[1]).toLowerCase() : 'json';
        const mime = fmt === 'json' ? 'application/json' : fmt === 'md' ? 'text/markdown;charset=utf-8' : 'text/plain;charset=utf-8';
        triggerDownload(new Blob([content], { type: mime }), `quickalgo-snippets.${fmt}`);
        return { ok: true };
      }

      if (ch === 'snip-import') {
        const files = await pickFiles({ accept: '.json,.txt,.md,.cpp,.cc,.cxx,.c,.h,.hpp,.py,.java,.js,.ts,.kt,.rs,.go,.cs,text/*,application/json' });
        const f = files[0];
        if (!f) return { canceled: true };
        if (f.size > 5 * 1024 * 1024) return { error: 'File is too large (5 MB max)' };
        return { text: (await f.text()).slice(0, 5e6), name: f.name, ext: (f.name.split('.').pop() || '').toLowerCase() };
      }

      if (ch === 'qa-copy') {
        const p = args[0];
        if (!p || typeof p.text !== 'string') return false;
        try {
          if (navigator.clipboard) await navigator.clipboard.writeText(p.text);
          if (p.msg) emitLocal('toast', String(p.msg).slice(0, 200));
          return true;
        } catch (e) {
          return false;
        }
      }
      if (ch === 'qa-hide' || ch === 'qa-size') return true;

      if (ch === 'p-export') {
        const res = await rpc('p-export', ...args);
        if (res && res.error) return res;
        const text = res && (typeof res.content === 'string' ? res.content : res.markdown);
        if (typeof text === 'string') {
          triggerDownload(new Blob([text], { type: res.mime || 'text/markdown;charset=utf-8' }), res.filename || 'daily-report.md');
          return { ok: true, date: res.date };
        }
        return res;
      }

      return rpc(ch, ...args);
    },
    on: (ch, cb) => {
      if (!ON.has(ch)) return;
      ensureEvents();
      if (!listeners.has(ch)) listeners.set(ch, new Set());
      listeners.get(ch).add(cb);
    }
  };
})();
