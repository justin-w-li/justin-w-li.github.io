/*! tex8web | (c) 2026 Justin Li | MIT License */
document.documentElement.classList.add('tex8web-js', 'tex8web-top');
try {
  const theme = localStorage.getItem('tex8web-theme');
  if (theme) document.documentElement.dataset.theme = theme;
  if (localStorage.getItem('tex8web-contents') === 'hidden') {
    document.documentElement.classList.add('tex8web-toc-hidden');
  }
} catch {}

{
  const keys = [' ', 'PageUp', 'PageDown', 'ArrowUp', 'ArrowDown', 'Home', 'End'];
  for (const type of ['wheel', 'touchmove', 'keydown']) {
    addEventListener(type, event => {
      if (type === 'keydown' ? !keys.includes(event.key) || event.target.closest?.('input, textarea')
        : event.target.closest?.('#tex8web-toc')) return;
      dispatchEvent(new Event('tex8web-scrolled'));
    }, { passive: true });
  }
}

{
  const page = url => url.split('#')[0].replace(/\/index\.html$/, '/');
  addEventListener('pageswap', event => {
    const { entry, from, navigationType } = event.activation ?? {};
    if (!event.viewTransition || !entry) return;
    const up = document.querySelector('.tex8web-up');
    const back = up && page(entry.url) === page(up.href)
      || navigationType === 'traverse' && entry.index < from?.index;
    const to = page(entry.url), type = back ? 'back' : 'forward';
    try { sessionStorage.setItem('tex8web-transition', JSON.stringify({ to, type })); } catch {}
  });
  addEventListener('pagereveal', event => {
    try {
      const { to, type } = JSON.parse(sessionStorage.getItem('tex8web-transition')) ?? {};
      sessionStorage.removeItem('tex8web-transition');
      if (event.viewTransition && to === page(location.href)) event.viewTransition.types.add(`tex8web-${type}`);
    } catch {}
  });
}
