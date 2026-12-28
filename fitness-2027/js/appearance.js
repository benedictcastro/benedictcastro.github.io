// Cosmetic mirror only. IndexedDB remains authoritative once opened.
try {
  const prefs = JSON.parse(
    localStorage.getItem('appearance:' + location.pathname.replace(/index\.html$/, '')) || '{}',
  );
  const root = document.documentElement;
  const dark =
    prefs.theme === 'dark' ||
    ((!prefs.theme || prefs.theme === 'system') && matchMedia('(prefers-color-scheme:dark)').matches);
  root.classList.toggle('dark', dark);
  root.classList.toggle('opaque', !!prefs.opaque);
  root.classList.toggle('reduce', !!prefs.motion);
  if (dark) document.querySelector('meta[name=theme-color]').content = '#0b2019';
} catch {}

// A missing module must not leave an indefinite loading screen.
addEventListener(
  'DOMContentLoaded',
  () => {
    const loader = document.querySelector('.skeleton:not([data-opening])');
    if (!loader) return;
    loader.setAttribute('role', 'alert');
    loader.innerHTML =
      '<h1>Unable to load Fitness</h1><p>Reconnect and try again. Keep your website data to preserve local workouts.</p><button class="primary wide">Try again</button>';
    loader.querySelector('button').onclick = () => location.reload();
  },
  { once: true },
);
