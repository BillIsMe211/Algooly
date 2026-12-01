(() => {
  let theme = 'light';
  try {
    const qTheme = new URLSearchParams(window.location.search).get('theme');
    if (qTheme === 'dark' || qTheme === 'light') {
      theme = qTheme;
    } else {
      const saved = JSON.parse(localStorage.getItem('algosearch') || '{}');
      if (saved && saved.theme === 'dark') theme = 'dark';
    }
  } catch (e) {}
  document.documentElement.dataset.theme = theme;
  if (window.api && typeof window.api.setTheme === 'function') {
    window.api.setTheme(theme);
  }
})();
