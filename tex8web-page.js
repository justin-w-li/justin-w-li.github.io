/*! tex8web | (c) 2026 Justin Li | MIT License */
(() => {
  const root = document.documentElement;
  const target = a => document.getElementById(decodeURIComponent(a.hash.slice(1)));
  const layout = () => getComputedStyle(root).getPropertyValue('--tex8web-layout').trim();
  const faded = () => 2000 * parseFloat(getComputedStyle(root).getPropertyValue('--tex8web-fade'));
  const text = el => {
    const copy = el.cloneNode(true);
    copy.querySelectorAll('.tex8web-permalink, mjx-assistive-mml').forEach(node => node.remove());
    return copy.textContent.replace(/\s+/g, ' ').trim();
  };
  const settled = copy => {
    for (const el of [copy, ...copy.querySelectorAll('mjx-container, mjx-wide-part')]) {
      if (!el.matches('mjx-container, mjx-wide-part')) continue;
      if (el.localName === 'mjx-container' && el.querySelector('mjx-wide-part')) el.removeAttribute('tabindex');
      el.classList.remove('tex8web-scrolls');
      el.style.removeProperty('--tex8web-hidden-left');
      el.style.removeProperty('--tex8web-hidden-right');
    }
    return copy;
  };
  const shown = el => {
    const line = document.createDocumentFragment();
    const add = el => {
      for (const node of el.childNodes) {
        if (node.nodeType === Node.TEXT_NODE) line.append(node.textContent.replace(/\s+/g, ' '));
        else if (node.nodeType !== Node.ELEMENT_NODE) continue;
        else if (node.matches('mjx-container')) line.append(settled(node.cloneNode(true)));
        else if (!node.matches('.tex8web-permalink, mjx-assistive-mml')) add(node);
      }
    };
    add(el);
    line.querySelectorAll('mjx-assistive-mml').forEach(node => node.remove());
    line.normalize();
    const last = line.lastChild;
    if (last?.nodeType === Node.TEXT_NODE) last.textContent = last.textContent.replace(/\.?\s*$/, '');
    return line;
  };
  const entryText = a => [a.parentElement.querySelector('.tocnumber')?.textContent.trim(), text(a)]
    .filter(Boolean).join(' ');
  const entryShown = a => {
    const line = shown(a);
    const number = a.parentElement.querySelector('.tocnumber')?.textContent.trim();
    if (number) line.prepend(`${number} `);
    return line;
  };

  const page = url => url.split('#')[0].replace(/\/index\.html$/, '/');

  const scrolled = handler => addEventListener('tex8web-scrolled', handler);

  let kept;

  function up() {
    const a = document.querySelector('.tex8web-up');
    if (!a || !window.navigation) return;
    a.addEventListener('click', event => {
      if (event.button || event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return;
      const here = page(location.href);
      const before = navigation.entries().slice(0, navigation.currentEntry.index).reverse()
        .find(entry => page(entry.url ?? '') !== here);
      if (before?.url && page(before.url) === page(a.href)) {
        event.preventDefault();
        navigation.traverseTo(before.key);
      }
    });
  }

  function theme() {
    const button = document.querySelector('.tex8web-theme');
    if (!button) return;
    const system = matchMedia('(prefers-color-scheme: dark)');
    const current = () => root.dataset.theme || (system.matches ? 'dark' : 'light');
    const label = () => {
      const other = current() === 'dark' ? 'light' : 'dark';
      button.title = `Switch to ${other} mode`;
      button.setAttribute('aria-label', button.title);
    };
    const motion = matchMedia('(prefers-reduced-motion: no-preference)');
    const icon = button.querySelector('svg');
    const [disc, rays] = icon.querySelectorAll('.tex8web-sun');
    const sun = disc.getAttribute('d'), numbers = d => d.match(/-?[\d.]+/g).map(Number);
    const from = numbers(sun), to = numbers(icon.querySelector('.tex8web-moon').getAttribute('d'));
    const round = v => +v.toFixed(2);
    const at = (r, a) => `${round(12 + r * Math.cos(a))} ${round(12 + r * Math.sin(a))}`;
    const draw = s => {
      let i = 0;
      disc.setAttribute('d', sun.replace(/-?[\d.]+/g, () => { const v = from[i] + (to[i] - from[i]) * s; i++; return round(v); }));
      let d = '';
      for (let k = 0; k < 8; k++) d += `M${at(8, (k + s) * Math.PI / 4)}L${at(8 + 1.9 * (1 - s), (k + s) * Math.PI / 4)}`;
      rays.setAttribute('d', d);
      rays.setAttribute('opacity', Math.min(1, (1 - s) * 5));
    };
    let shown = current() === 'dark' ? 1 : 0, run = 0;
    const reshape = () => {
      const start = shown, end = current() === 'dark' ? 1 : 0, mine = ++run;
      const settle = () => {
        shown = end;
        icon.classList.remove('tex8web-morphing');
        draw(0);
      };
      if (!motion.matches) return settle();
      icon.classList.add('tex8web-morphing');
      draw(start);
      const ease = t => t < 0.5 ? 4 * t ** 3 : 1 - (2 - 2 * t) ** 3 / 2;
      let t0;
      const frame = now => {
        if (run !== mine) return;
        t0 ??= now;
        const t = Math.min(1, (now - t0) / 300);
        shown = start + (end - start) * ease(t);
        if (t < 1) {
          draw(shown);
          requestAnimationFrame(frame);
        } else settle();
      };
      requestAnimationFrame(frame);
    };
    const flip = () => {
      root.dataset.theme = current() === 'dark' ? 'light' : 'dark';
      try { localStorage.setItem('tex8web-theme', root.dataset.theme); } catch {}
      label();
    };
    const fromThemes = ['tex8web-from-light', 'tex8web-from-dark'];
    let cover;
    button.addEventListener('click', () => {
      cover?.remove();
      root.classList.remove(...fromThemes);
      if (motion.matches) {
        const mine = cover = document.createElement('div');
        cover.className = 'tex8web-cover';
        root.classList.add(`tex8web-from-${current()}`);
        document.body.append(cover);
        cover.addEventListener('transitionend', () => {
          mine.remove();
          if (cover === mine) root.classList.remove(...fromThemes);
        });
        requestAnimationFrame(() => requestAnimationFrame(() => mine.classList.add('tex8web-fading')));
      }
      flip();
      reshape();
    });
    system.addEventListener('change', () => {
      label();
      if (!root.dataset.theme) reshape();
    });
    label();
  }

  function column() {
    const button = document.querySelector('.tex8web-contents');
    if (!button) return;
    let timer;
    const label = () => {
      if (layout() !== 'wide') {
        button.title = 'Contents';
        button.removeAttribute('aria-expanded');
      } else {
        const hidden = root.classList.contains('tex8web-toc-hidden');
        button.title = hidden ? 'Show contents' : 'Hide contents';
        button.setAttribute('aria-expanded', String(!hidden));
      }
      button.setAttribute('aria-label', button.title);
    };
    button.addEventListener('click', event => {
      if (layout() !== 'wide') return;
      event.preventDefault();
      clearTimeout(timer);
      root.classList.add('tex8web-toggling');
      timer = setTimeout(() => root.classList.remove('tex8web-toggling'), faded());
      const hidden = root.classList.toggle('tex8web-toc-hidden');
      try {
        if (hidden) localStorage.setItem('tex8web-contents', 'hidden');
        else localStorage.removeItem('tex8web-contents');
      } catch {}
      label();
    });
    addEventListener('resize', label);
    label();
  }

  function bar() {
    const controls = document.querySelector('.tex8web-controls');
    if (!controls) return;
    const top = () => scrollY <= controls.offsetHeight;
    let was = layout(), width = innerWidth, last = scrollY;
    const atTop = () => root.classList.toggle('tex8web-top', scrollY <= 0);
    let jumped = false;
    const away = () => controls.classList.toggle('tex8web-away', was === 'narrow' && scrollY > 0);
    const jump = () => {
      jumped = true;
      away();
    };
    try {
      jumped = performance.getEntriesByType('navigation')[0]?.type === 'navigate' && Boolean(target(location));
    } catch {}
    document.addEventListener('click', event => {
      const a = event.target.closest?.('a[href*="#"]');
      if (a && !event.defaultPrevented && here(a)) jump();
    });
    addEventListener('hashchange', jump);
    addEventListener('popstate', jump);
    scrolled(() => { jumped = false; });
    let settled = false;
    controls.style.transition = 'none';
    atTop();
    const settle = () => requestAnimationFrame(() => {
      if (jumped) away();
      requestAnimationFrame(() => {
        settled = true;
        last = scrollY;
        controls.style.transition = '';
      });
    });
    if (document.readyState === 'complete') settle();
    else addEventListener('load', settle);
    addEventListener('scroll', () => {
      atTop();
      const end = document.documentElement.scrollHeight - innerHeight;
      const ours = scrollY === kept;
      kept = undefined;
      if (innerWidth !== width || !settled || ours) {
        width = innerWidth;
        last = scrollY;
      } else if (jumped) {
        away();
        last = scrollY;
      } else if (scrollY >= 0 && scrollY <= end && (Math.abs(scrollY - last) >= 10 || top())) {
        controls.classList.toggle('tex8web-away', was === 'narrow' && scrollY > last && !top());
        last = scrollY;
      }
    }, { passive: true });
    const toc = document.getElementById('tex8web-toc');
    addEventListener('resize', () => {
      const now = layout();
      if (now !== was) {
        for (const el of [toc, controls]) {
          if (!el) continue;
          el.style.transition = 'none';
          requestAnimationFrame(() => requestAnimationFrame(() => { el.style.transition = ''; }));
        }
      }
      if (now === 'wide') controls.classList.remove('tex8web-away');
      else if (was === 'wide') controls.classList.toggle('tex8web-away', !top());
      was = now;
    });
  }

  function restore() {
    const key = `tex8web-place ${location.pathname}`;
    addEventListener('pagehide', () => {
      try { sessionStorage.setItem(key, JSON.stringify([scrollY, innerWidth, root.scrollHeight])); } catch {}
    });
    let saved;
    try { saved = JSON.parse(sessionStorage.getItem(key)); } catch {}
    if (!saved || performance.getEntriesByType('navigation')[0]?.type !== 'reload') return;
    let moved = false;
    const move = () => { moved = true; };
    scrolled(move);
    addEventListener('hashchange', move);
    addEventListener('pointerdown', move);
    new Promise(done => document.readyState === 'complete' ? done() : addEventListener('load', done, { once: true }))
      .then(() => document.fonts.ready)
      .then(() => requestAnimationFrame(() => {
        const [y, width, height] = saved;
        if (moved || innerWidth !== width || root.scrollHeight !== height || scrollY === y) return;
        scrollTo({ top: y, behavior: 'instant' });
        kept = scrollY;
      }));
  }

  function anchor() {
    let line, width = innerWidth, timer;
    const caret = (x, y) => {
      if (document.caretRangeFromPoint) return document.caretRangeFromPoint(x, y);
      const at = document.caretPositionFromPoint(x, y);
      if (!at) return null;
      const range = document.createRange();
      range.setStart(at.offsetNode, at.offset);
      return range;
    };
    const read = () => {
      const box = document.body.getBoundingClientRect(), x = (box.left + box.right) / 2, y = innerHeight / 4;
      const range = caret(x, y);
      let at = range, below = y;
      if (!range?.getBoundingClientRect().height) {
        const node = range ? range.startContainer.childNodes[range.startOffset] ?? range.startContainer
          : document.elementFromPoint(x, y);
        at = node instanceof Element ? node : node?.parentElement;
      }
      const block = [...document.querySelectorAll('div.tex8web-multicols')].find(block => {
        const box = block.getBoundingClientRect();
        return box.bottom > 0 && box.top < y;
      });
      if (block) {
        const walk = document.createTreeWalker(block, NodeFilter.SHOW_TEXT, { acceptNode: text =>
          /\S/.test(text.data) && !text.parentElement.closest('mjx-container')
            ? NodeFilter.FILTER_ACCEPT : NodeFilter.FILTER_REJECT });
        for (let text; (text = walk.nextNode());) {
          const range = document.createRange();
          range.selectNodeContents(text);
          const rows = [...range.getClientRects()];
          const row = rows.findIndex(box => box.height && box.bottom > 0);
          if (row < 0) continue;
          const after = k => {
            const i = text.data.slice(k).search(/\S/);
            if (i < 0) return true;
            range.setStart(text, k + i);
            range.setEnd(text, k + i + 1);
            const glyph = range.getBoundingClientRect();
            const across = (glyph.left + glyph.right) / 2, down = (glyph.top + glyph.bottom) / 2;
            return rows.findIndex(part => across >= part.left - 0.5 && across <= part.right + 0.5
              && down >= part.top - 0.5 && down <= part.bottom + 0.5) >= row;
          };
          let low = 0, high = text.length;
          while (low < high) {
            const mid = (low + high) >> 1;
            if (after(mid)) high = mid;
            else low = mid + 1;
          }
          after(low);
          const style = getComputedStyle(block), edges = block.getBoundingClientRect(), gap = parseFloat(style.columnGap);
          const start = edges.left + parseFloat(style.borderLeftWidth) + parseFloat(style.paddingLeft);
          const room = edges.right - parseFloat(style.borderRightWidth) - parseFloat(style.paddingRight) - start;
          const n = Math.max(1, Math.min(Number(style.columnCount), Math.floor((room + gap) / (parseFloat(style.columnWidth) + gap))));
          const column = part => Math.floor((part.getBoundingClientRect().left - start + gap / 2) / ((room + gap) / n));
          if (!at || !block.contains(at.startContainer ?? at) || column(at) !== column(range)) {
            at = range;
            below = 0;
          }
          break;
        }
      }
      if (at) line = { at, fraction: below / innerHeight, top: at.getBoundingClientRect().top - below };
    };
    addEventListener('scroll', () => {
      clearTimeout(timer);
      timer = setTimeout(read, 150);
    }, { passive: true });
    addEventListener('resize', () => {
      if (innerWidth === width) return;
      width = innerWidth;
      if (!line) return;
      scrollBy({ top: line.at.getBoundingClientRect().top - line.fraction * innerHeight - line.top, behavior: 'instant' });
      kept = scrollY;
    });
  }

  function smooth() {
    document.addEventListener('click', event => {
      if (event.target.closest?.('a[href*="#"]')) root.classList.add('tex8web-smooth');
    });
  }

  function sidenotes() {
    const notes = [...document.querySelectorAll('.tex8web-sidenote')]
      .map(note => {
        const back = note.querySelector('.footnote-mark a');
        return { note, mark: back && target(back) };
      })
      .filter(({ mark }) => mark);
    const place = () => {
      for (const { note } of notes) {
        note.style.top = '';
        note.style.removeProperty('--tex8web-sidenote-room');
      }
      const tops = notes.map(({ note, mark }) => getComputedStyle(note).float === 'none' ? null : {
        at: note.getBoundingClientRect().top, mark: mark.getBoundingClientRect().top,
        height: note.offsetHeight + parseFloat(getComputedStyle(note).marginBottom) });
      let below = -Infinity, last;
      tops.forEach((top, i) => {
        if (!top) return;
        const want = Math.max(top.mark, below);
        notes[i].note.style.top = `${want - top.at}px`;
        below = want + top.height;
        last = { note: notes[i].note, down: want - top.at };
      });
      if (last?.down > 0) last.note.style.setProperty('--tex8web-sidenote-room', `${last.down}px`);
    };
    if (!notes.length) return;
    root.classList.add('tex8web-sidenotes');
    new ResizeObserver(place).observe(document.body);
  }

  const wideBoxes = 'mjx-wide-part, mjx-container[tex8web-wide]';
  document.addEventListener('keydown', event => {
    if (event.defaultPrevented || event.altKey || event.ctrlKey || event.metaKey || event.shiftKey) return;
    const step = {ArrowLeft: -40, ArrowRight: 40}[event.key];
    const target = step && event.target.closest?.('mjx-container[tabindex], a[href]');
    const parts = target ? target.querySelectorAll(target.localName === 'a' ? wideBoxes : 'mjx-wide-part') : [];
    if (!parts.length) return;
    event.preventDefault();
    for (const part of parts) part.scrollBy({left: step});
  });
  document.addEventListener('keydown', event => {
    const math = event.target.closest?.('mjx-container.mjx-explorer-active');
    if (!math?.querySelector('mjx-wide-part')) return;
    setTimeout(() => {
      for (const part of math.querySelectorAll('mjx-wide-part')) {
        const chosen = [...part.querySelectorAll('.mjx-selected, [data-sre-enclosed]')].map(el => el.getBoundingClientRect());
        if (!chosen.length) continue;
        const box = part.getBoundingClientRect();
        const left = Math.min(...chosen.map(r => r.left)), right = Math.max(...chosen.map(r => r.right));
        if (left < box.left) part.scrollLeft -= box.left - left;
        else if (right > box.right) part.scrollLeft += Math.min(right - box.right, left - box.left);
      }
    });
  }, true);

  const scrolling = 'mjx-container[display], mjx-container[tex8web-wide], mjx-wide-part, div.tabular, div.longtable, div.supertabular, pre, div.alltt, div.verbatiminput, div.listing, div.listinginput, div.verbatimtabinput, .tex8web-boxed-listing > code';
  const listening = new WeakSet(), stops = new WeakSet();
  function fade(elements) {
    const hidden = elements.map(element => {
      const width = element.scrollWidth - element.clientWidth;
      return width > 0 ? [width, element.scrollLeft] : null;
    });
    elements.forEach((element, i) => {
      element.classList.toggle('tex8web-scrolls', Boolean(hidden[i]));
      if (!hidden[i]) return;
      const [width, left] = hidden[i];
      element.style.setProperty('--tex8web-hidden-left', `${left}px`);
      element.style.setProperty('--tex8web-hidden-right', `${width - left}px`);
      if (listening.has(element)) return;
      listening.add(element);
      element.addEventListener('scroll', () => fade([element]), { passive: true });
    });
    for (const element of elements) {
      if (element.matches('mjx-container[tex8web-wide]:not([tabindex])') && element.closest('a[href]')) element.tabIndex = -1;
    }
    const formulas = new Set(elements.filter(element => element.localName === 'mjx-wide-part')
      .map(part => part.closest('mjx-container'))
      .filter(math => !math.closest('.tex8web-where, .tex8web-toc-results, .tex8web-preview, a[href]')));
    for (const math of formulas) {
      const scrolls = Boolean(math.querySelector('mjx-wide-part.tex8web-scrolls'));
      if (scrolls && !math.hasAttribute('tabindex')) {
        math.tabIndex = 0;
        stops.add(math);
      } else if (!scrolls && stops.has(math)) {
        math.removeAttribute('tabindex');
        stops.delete(math);
      }
    }
  }

  function edges() {
    const all = () => fade([...document.querySelectorAll(scrolling)]);
    new ResizeObserver(all).observe(document.body);
    document.fonts.addEventListener('loadingdone', all);
  }

  function contents() {
    const toc = document.getElementById('tex8web-toc');
    if (!toc) return;
    const entries = [...toc.querySelectorAll('a[href^="#"]')]
      .map(a => ({ a, heading: target(a) }))
      .filter(entry => entry.heading);
    if (!entries.length) return;
    const where = document.querySelector('.tex8web-where');
    const isSection = el => el.matches('.sectionToc, .likesectionToc, .chapterToc, .likechapterToc, .appendixToc, .partToc, .likepartToc');
    const motion = matchMedia('(prefers-reduced-motion: no-preference)');
    const under = section => {
      const rows = [];
      for (let el = section.nextElementSibling; el && !isSection(el); el = el.nextElementSibling) {
        if (el.matches('span')) rows.push(el);
      }
      return rows;
    };
    const show = (section, open) => {
      const rows = under(section);
      section.querySelector('.tex8web-toc-more')?.setAttribute('aria-expanded', open);
      if (!isSection(section)) section.classList.toggle('tex8web-open', open);
      for (const row of rows) {
        row.getAnimations().forEach(animation => animation.cancel());
        row.classList.toggle('tex8web-open', open);
      }
      return duration => slide(rows, open, duration);
    };
    const slide = (rows, open, duration = faded() / 2) => {
      rows.forEach(row => row.classList.add('tex8web-open'));
      for (const row of rows) {
        const top = getComputedStyle(row).paddingTop;
        const shut = { height: '0px', paddingTop: '0px', clipPath: 'inset(0)' };
        const full = { height: `${row.getBoundingClientRect().height - parseFloat(top)}px`, paddingTop: top, clipPath: 'inset(0)' };
        const animation = row.animate(open ? [shut, full] : [full, shut], { duration, easing: 'ease', fill: 'forwards' });
        animation.onfinish = () => {
          if (!open) row.classList.remove('tex8web-open');
          animation.cancel();
        };
      }
    };
    for (const section of toc.querySelectorAll('.tableofcontents > span')) {
      if (!isSection(section) || !under(section).length) continue;
      const link = section.querySelector('a');
      const button = document.createElement('button');
      button.type = 'button';
      button.className = 'tex8web-toc-more';
      button.setAttribute('aria-expanded', 'false');
      button.setAttribute('aria-label', `Subsections of ${link ? entryText(link) : section.textContent.trim()}`);
      section.append(button);
    }
    const kept = new Set();
    let current, opened, followed, seen;
    let aimed, down;
    let wide = layout() === 'wide';
    addEventListener('resize', () => { wide = layout() === 'wide'; });
    const rowOf = a => a.closest('.tableofcontents > span');
    const sectionOf = a => {
      let section = rowOf(a);
      while (section.previousElementSibling && !isSection(section)) section = section.previousElementSibling;
      return section;
    };
    let lead = sectionOf(entries[0].a);
    if (isSection(lead)) lead = null;
    let clock, frame, again, still = true, browsed, atTop = true;
    for (const type of ['pointerdown', 'keydown', 'wheel', 'touchstart']) {
      addEventListener(type, () => { still = false; }, { capture: true, passive: true, once: true });
    }
    const place = now => {
      if (clock && !now) {
        again = true;
        return;
      }
      const entry = !aimed ? current : entries.findLast(entry => entry.heading === aimed
        || entry.heading.compareDocumentPosition(aimed) & Node.DOCUMENT_POSITION_FOLLOWING);
      const section = entry ? sectionOf(entry.a) : lead, from = toc.scrollTop, slides = [];
      if (section !== opened) {
        if (opened && !kept.has(opened)) slides.push(show(opened, false));
        if (section && !kept.has(section)) slides.push(show(section, true));
        opened = section;
      }
      if (wide ? root.classList.contains('tex8web-toc-hidden') : !toc.matches(':popover-open')) return;
      if (!(section ?? toc.querySelector('.tableofcontents')).getClientRects().length) return;
      cancelAnimationFrame(frame);
      const edge = parseFloat(getComputedStyle(toc).scrollPaddingTop);
      const origin = toc.getBoundingClientRect().top + toc.clientTop - toc.scrollTop;
      const span = el => {
        const box = el.getBoundingClientRect();
        return [box.top - origin - edge, box.bottom - origin + edge - toc.clientHeight];
      };
      let to = 0;
      if (entry) {
        const shown = under(section).filter(row => row.getClientRects().length);
        const [top] = span(section), [, bottom] = span(shown.at(-1) ?? section);
        const row = rowOf(entry.a).getClientRects().length ? rowOf(entry.a) : section, [first, last] = span(row);
        const box = row.getBoundingClientRect(), at = box.top - origin - from, high = toc.clientHeight;
        if (now || (!aimed && (at < edge || at + box.height > high - edge)) || section !== browsed) browsed = null;
        const want = browsed || aimed || (at >= high / 5 && at <= 3 * high / 5) ? from : from + at - high / 3;
        to = atTop && !aimed && !followed ? Math.max(0, last)
          : bottom <= top ? Math.min(top, Math.max(want, bottom))
          : Math.min(first, Math.max(last, from + at - top <= 3 * high / 5 ? Math.min(want, top) : want));
      }
      to = Math.max(0, Math.min(to, toc.scrollHeight - toc.clientHeight));
      if (!slides.length && Math.abs(to - from) < 2) to = from;
      const moving = !now && !still && motion.matches && !toc.classList.contains('tex8web-toc-all');
      const duration = faded() / 2 * Math.min(2, Math.max(1.25, Math.abs(to - from) / 100));
      if (moving) slides.forEach(slide => slide(duration));
      toc.scrollTop = moving ? from : to;
      if (!moving || (!slides.length && to === from)) return;
      const tick = clock = new Animation(new KeyframeEffect(null, null, { duration, easing: 'ease', fill: 'forwards' }));
      tick.play();
      const step = () => {
        toc.scrollTop = from + (to - from) * tick.effect.getComputedTiming().progress;
        if (tick.playState !== 'finished') frame = requestAnimationFrame(step);
      };
      frame = requestAnimationFrame(step);
      tick.finished.then(() => {
        clock = null;
        if (again) {
          again = false;
          place();
        }
      });
    };
    for (const type of ['wheel', 'touchstart', 'keydown']) {
      toc.addEventListener(type, () => {
        cancelAnimationFrame(frame);
        browsed = current && sectionOf(current.a);
      }, { passive: true });
    }
    const update = () => {
      const max = root.scrollHeight - innerHeight, ramp = Math.min(max, innerHeight);
      const line = innerHeight / 4 + (ramp > 0 ? 0.75 * innerHeight * Math.max(0, scrollY - max + ramp) / ramp : 0);
      if (followed) {
        const box = followed.heading.getBoundingClientRect();
        if (box.bottom > 0 && box.top < innerHeight) seen = true;
        else if (seen) followed = null;
      }
      let reading = entries[0];
      for (const entry of entries) {
        if (entry.heading.getBoundingClientRect().top > line) break;
        reading = entry;
        if (down && entry.heading === aimed) break;
      }
      const before = reading.heading.getBoundingClientRect().top > line;
      if (where) where.hidden = !followed && before;
      reading = followed || (before ? null : reading);
      const above = scrollY <= 0 || before;
      if (reading === current) {
        if (above !== atTop) {
          atTop = above;
          place();
        }
        return;
      }
      atTop = above;
      current?.a.removeAttribute('aria-current');
      current = reading;
      current?.a.setAttribute('aria-current', 'location');
      if (where && current) where.replaceChildren(entryShown(current.a));
      toc.querySelector('.tex8web-reading')?.classList.remove('tex8web-reading');
      if (current) sectionOf(current.a).classList.add('tex8web-reading');
      place();
    };
    let pending = false, timer;
    const wait = () => {
      clearTimeout(timer);
      timer = setTimeout(() => {
        follow(aimed);
        aimed = null;
        place();
      }, 150);
    };
    const aim = heading => {
      followed = null;
      aimed = heading;
      down = heading?.getBoundingClientRect().top > 0;
      update();
      place();
      wait();
    };
    const soon = () => {
      if (pending) return;
      pending = true;
      requestAnimationFrame(() => { pending = false; update(); });
    };
    addEventListener('scroll', () => {
      if (aimed) wait();
      soon();
    }, { passive: true });
    const follow = heading => {
      followed = entries.find(entry => entry.heading === heading);
      seen = false;
      update();
    };
    const hashed = () => {
      try { return target(location); } catch { return null; }
    };
    update();
    const loaded = () => requestAnimationFrame(() => requestAnimationFrame(() => {
      const box = hashed()?.getBoundingClientRect();
      if (box && box.bottom > 0 && box.top < innerHeight) follow(hashed());
    }));
    if (document.readyState === 'complete') loaded();
    else addEventListener('load', loaded);
    addEventListener('hashchange', () => {
      if (location.hash || aimed !== root) aim(hashed());
    });
    document.addEventListener('click', event => {
      const a = event.target.closest?.('a[href*="#"]');
      if (!a || event.defaultPrevented || event.button || event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return;
      const heading = a.getAttribute('href') === '#' ? root : here(a);
      if (!heading) return;
      const entry = toc.contains(a) && entries.find(entry => entry.heading === heading);
      browsed = entry ? sectionOf(entry.a) : null;
      aim(heading);
      if (toc.contains(a)) {
        event.preventDefault();
        location.replace(a.href);
      }
    });
    scrolled(() => {
      if (!aimed && !followed) return;
      aimed = followed = null;
      clearTimeout(timer);
      update();
      place();
    });
    if (where) {
      new MutationObserver(() => {
        if (current) where.replaceChildren(entryShown(current.a));
      })
        .observe(toc.querySelector('.tableofcontents'), { childList: true, subtree: true });
    }
    toc.addEventListener('click', event => {
      const button = event.target.closest('.tex8web-toc-more');
      if (button) {
        const open = button.getAttribute('aria-expanded') !== 'true';
        kept[open ? 'add' : 'delete'](button.parentElement);
        const slides = show(button.parentElement, open);
        if (motion.matches) slides();
      }
      if (event.target.closest('a') && toc.matches(':popover-open')) toc.hidePopover();
    });
    const list = toc.querySelector('.tableofcontents');
    const fit = () => {
      const results = toc.querySelector('.tex8web-toc-results');
      const filtering = list.hidden, top = toc.scrollTop;
      if (filtering) [list.hidden, results.hidden] = [false, true];
      toc.classList.add('tex8web-toc-all');
      toc.style.marginBottom = 'calc(100dvh - 100svh)';
      const fits = toc.scrollHeight - parseFloat(getComputedStyle(toc).paddingBottom) <= toc.clientHeight;
      toc.style.marginBottom = '';
      if (filtering) [list.hidden, results.hidden] = [true, false];
      toc.classList.toggle('tex8web-toc-all', fits);
      toc.scrollTop = top;
    };
    document.fonts.addEventListener('loadingdone', fit);
    new ResizeObserver(soon).observe(document.body);
    let height = 0;
    new ResizeObserver(([entry]) => {
      fit();
      if (!height && entry.contentRect.height) place(true);
      height = entry.contentRect.height;
    }).observe(toc);
    new MutationObserver(fit).observe(list, { childList: true, subtree: true });
    let pad = [0, 0];
    const ends = () => {
      const below = toc.scrollHeight - toc.clientHeight - toc.scrollTop;
      toc.style.setProperty('--tex8web-hidden-top', `${Math.max(0, toc.scrollTop - pad[0])}px`);
      toc.style.setProperty('--tex8web-hidden-bottom', `${Math.max(0, below - pad[1])}px`);
      toc.classList.toggle('tex8web-toc-scrolls', toc.scrollHeight - pad[1] > toc.clientHeight);
    };
    toc.addEventListener('scroll', ends, { passive: true });
    const sized = new ResizeObserver(() => {
      fade([...toc.querySelectorAll(scrolling)]);
      const style = getComputedStyle(toc);
      pad = [parseFloat(style.paddingTop), parseFloat(style.paddingBottom)];
      ends();
    });
    for (const box of [toc, ...toc.querySelectorAll('.tableofcontents, .tex8web-toc-results')]) sized.observe(box);
    toc.addEventListener('beforetoggle', event => {
      if (event.newState === 'open') requestAnimationFrame(() => { fit(); place(true); });
      else if (getComputedStyle(toc).transitionDuration !== '0s') toc.classList.add('tex8web-closing');
    });
    const closed = event => {
      if (event.target === toc && event.propertyName === 'translate') toc.classList.remove('tex8web-closing');
    };
    toc.addEventListener('transitionend', closed);
    toc.addEventListener('transitioncancel', closed);
    let outside = false;
    document.addEventListener('pointerdown', event => {
      outside = toc.matches(':popover-open') && !toc.contains(event.target);
    }, true);
    document.addEventListener('click', event => {
      if (outside && !toc.matches(':popover-open')) {
        event.preventDefault();
        event.stopPropagation();
      }
      outside = false;
    }, true);
  }

  function filter() {
    const toc = document.getElementById('tex8web-toc');
    const input = toc?.querySelector('.tex8web-toc-filter');
    if (!input) return;
    const list = toc.querySelector('.tableofcontents');
    const results = document.createElement('ol');
    results.className = 'tex8web-toc-results';
    results.id = 'tex8web-toc-results';
    results.setAttribute('role', 'listbox');
    results.hidden = true;
    list.after(results);
    input.setAttribute('role', 'combobox');
    input.setAttribute('aria-controls', results.id);
    input.setAttribute('aria-autocomplete', 'list');
    input.setAttribute('aria-expanded', 'false');
    const fold = s => s.normalize('NFKD').replace(/\p{M}/gu, '').toLowerCase();
    const names = { α: 'alpha', β: 'beta', γ: 'gamma', δ: 'delta', ε: 'varepsilon', ζ: 'zeta', η: 'eta',
      θ: 'vartheta', ι: 'iota', κ: 'kappa', λ: 'lambda', μ: 'mu', ν: 'nu', ξ: 'xi', π: 'varpi', ρ: 'varrho',
      σ: 'varsigma', τ: 'tau', υ: 'upsilon', φ: 'varphi', χ: 'chi', ψ: 'psi', ω: 'omega',
      '∞': 'infty', '∂': 'partial', '∇': 'nabla', '∅': 'emptyset' };
    const key = label => {
      const folded = fold(label);
      return `${folded}\n${[...folded].map(c => names[c] ?? c).join('')}`;
    };
    const theorems = '.newtheorem, .tcolorbox';
    const theoremLinks = '.newtheorem .head > .tex8web-permalink, .tcolorbox > .tcolorbox-title > .tex8web-permalink';
    let items;
    function collect() {
      const all = [];
      for (const a of list.querySelectorAll('a[href^="#"]')) {
        const el = target(a);
        if (el) all.push({ el, href: a.hash, kind: 'heading', label: entryText(a), show: () => entryShown(a) });
      }
      for (const link of document.querySelectorAll(theoremLinks)) {
        all.push({ el: link.parentElement, href: link.hash, kind: 'theorem',
          label: text(link.parentElement).replace(/\.$/, ''), show: () => shown(link.parentElement) });
      }
      for (const term of document.querySelectorAll('.tex8web-term[id]')) {
        if (!term.closest('h2, h3, h4, h5, h6, .head, .tcolorbox-title')) {
          all.push({ el: term, href: `#${term.id}`, kind: 'term', label: text(term), show: () => shown(term) });
        }
      }
      all.sort((a, b) => a.el.compareDocumentPosition(b.el) & Node.DOCUMENT_POSITION_FOLLOWING ? -1 : 1);
      let heading, theorem;
      const seen = new Set();
      return all.filter(item => {
        item.key = key(item.label);
        if (item.kind === 'heading') heading = item;
        else if (item.kind === 'theorem') theorem = item;
        else if (theorem?.el.closest(theorems).contains(item.el)) item.where = theorem;
        else item.where = heading;
        if (item.kind !== 'term') return true;
        const once = `${item.key}\n${item.where?.label}`;
        return !seen.has(once) && seen.add(once);
      });
    }
    const row = (item, i) => {
      const li = document.createElement('li');
      li.id = `tex8web-result-${i}`;
      li.setAttribute('role', 'option');
      const a = document.createElement('a');
      a.href = item.href;
      a.append(item.show());
      if (item.where) {
        const where = document.createElement('span');
        where.className = 'tex8web-toc-where';
        where.append(item.where.show());
        a.append(' ', where);
      }
      li.append(a);
      return li;
    };
    let chosen;
    const choose = i => {
      const rows = results.querySelectorAll('[role="option"]');
      chosen = rows[Math.max(0, Math.min(i, rows.length - 1))];
      rows.forEach(row => row.setAttribute('aria-selected', String(row === chosen)));
      if (!chosen) return input.removeAttribute('aria-activedescendant');
      input.setAttribute('aria-activedescendant', chosen.id);
      chosen.scrollIntoView({ block: 'nearest' });
    };
    input.addEventListener('input', () => {
      const words = fold(input.value).replaceAll('\\', '').split(/\s+/).filter(Boolean);
      list.hidden = words.length > 0;
      results.hidden = !words.length;
      input.setAttribute('aria-expanded', String(words.length > 0));
      if (!words.length) return;
      items ??= collect();
      const found = items.filter(item => words.every(word => item.key.includes(word)));
      const none = document.createElement('li');
      none.className = 'tex8web-toc-none';
      none.textContent = 'No matches';
      results.replaceChildren(...(found.length ? found.map(row) : [none]));
      choose(0);
    });
    input.addEventListener('keydown', event => {
      if (results.hidden || event.isComposing) return;
      if (event.key === 'Enter') chosen?.querySelector('a').click();
      else if (event.key === 'ArrowDown' || event.key === 'ArrowUp') {
        event.preventDefault();
        const rows = [...results.querySelectorAll('[role="option"]')];
        choose(rows.indexOf(chosen) + (event.key === 'ArrowDown' ? 1 : -1));
      }
    });
    const kinds = ['section'];
    if (document.querySelector(theoremLinks)) kinds.push('theorem');
    if (document.querySelector('.tex8web-term[id]')) kinds.push('term');
    input.placeholder = `Find a ${new Intl.ListFormat('en', { type: 'disjunction' }).format(kinds)}`;
    input.setAttribute('aria-label', input.placeholder);
  }

  const here = a => a.pathname === location.pathname && a.hash && target(a);
  const previewable = 'a[href*="#"]:not(.tex8web-permalink, #tex8web-toc a, .footnotetext .footnote-mark a, .tex8web-preview a)';
  const blank = el => !el.textContent.trim() && !el.querySelector('img, svg, mjx-container');

  function previewOf(a) {
    let el = target(a);
    const next = el.nextElementSibling;
    if (el.matches('a:empty') && next?.matches('.mathjax-env, .mathjax-block')) return [next];
    const heading = el.closest('h1, h2, h3, h4, h5, h6');
    if (heading) {
      let after = heading.nextElementSibling;
      while (after && blank(after)) after = after.nextElementSibling;
      return [heading, after].filter(Boolean);
    }
    el = el.closest('.newtheorem, .tcolorbox, .table, figure, aside, dt, dd, li') || el;
    if (el.matches('dt') && el.nextElementSibling?.matches('dd')) return [el, el.nextElementSibling];
    if (el.matches('dd') && el.previousElementSibling?.matches('dt')) return [el.previousElementSibling, el];
    return [el];
  }

  function copyOf(el) {
    const copy = el.cloneNode(true);
    if (!copy.matches('.tcolorbox')) copy.removeAttribute('id');
    copy.querySelectorAll('[id]').forEach(child => child.removeAttribute('id'));
    copy.querySelectorAll('.tex8web-permalink').forEach(child => child.remove());
    copy.classList.remove('tex8web-sidenote');
    copy.style.top = '';
    settled(copy);
    copy.querySelectorAll('[tabindex][role="button"]').forEach(child => {
      child.removeAttribute('tabindex');
      child.removeAttribute('role');
    });
    return copy;
  }

  function previews() {
    const card = document.createElement('div');
    card.className = 'tex8web-preview';
    card.id = 'tex8web-preview';
    card.popover = 'manual';
    card.setAttribute('role', 'tooltip');
    document.body.append(card);
    let shown, timer;
    const hide = () => {
      clearTimeout(timer);
      if (!shown) return;
      shown.removeAttribute('aria-describedby');
      card.hidePopover();
      shown = null;
    };
    const show = a => {
      hide();
      card.replaceChildren(...previewOf(a).map(copyOf));
      card.style.left = card.style.top = '0';
      card.showPopover();
      fade([...card.querySelectorAll(scrolling)]);
      const link = a.getBoundingClientRect(), width = card.offsetWidth, height = card.offsetHeight;
      const below = link.bottom + 6 + height <= innerHeight || link.top - 6 - height < 0;
      const text = document.body.getBoundingClientRect();
      const left = Math.max(text.left, Math.min(link.left, text.right + 16 - width));
      card.style.left = `${Math.max(8, Math.min(left, root.clientWidth - width - 8))}px`;
      card.style.top = `${below ? link.bottom + 6 : link.top - 6 - height}px`;
      a.setAttribute('aria-describedby', card.id);
      shown = a;
    };
    const link = el => {
      const a = el.closest?.(previewable);
      return a && here(a) ? a : null;
    };
    document.addEventListener('pointerover', event => {
      const a = link(event.target);
      if (event.pointerType === 'touch' || !(a || card.contains(event.target))) return;
      clearTimeout(timer);
      if (a && a !== shown) timer = setTimeout(() => show(a), 50);
    });
    document.addEventListener('pointerout', event => {
      const to = event.relatedTarget;
      if (!link(event.target) && !card.contains(event.target)) return;
      if (to && (card.contains(to) || link(to) === shown)) return;
      clearTimeout(timer);
      timer = setTimeout(hide, 200);
    });
    document.addEventListener('focusin', event => {
      const a = link(event.target);
      if (a && a.matches(':focus-visible')) show(a);
      else if (!card.contains(event.target)) hide();
    });
    let touch = false, closing = null;
    document.addEventListener('pointerdown', event => {
      touch = event.pointerType === 'touch';
      closing = touch && shown && !card.contains(event.target) && !link(event.target)
        ? event.target : null;
      if (closing) hide();
    });
    document.addEventListener('click', event => {
      const a = link(event.target);
      if (event.target === closing && event.detail) {
        event.preventDefault();
        event.stopPropagation();
      } else if (a && touch && a !== shown) {
        event.preventDefault();
        show(a);
      } else if (!card.contains(event.target)) {
        hide();
      }
    }, true);
    document.addEventListener('keydown', event => { if (event.key === 'Escape') hide(); });
    addEventListener('scroll', () => { if (shown !== document.activeElement) hide(); }, { passive: true });
  }

  function viewer() {
    if (!HTMLElement.prototype.showPopover) return;
    const cover = document.createElement('div');
    cover.className = 'tex8web-viewer';
    cover.popover = 'auto';
    cover.setAttribute('role', 'dialog');
    cover.setAttribute('aria-modal', 'true');
    cover.tabIndex = -1;
    const plate = document.createElement('div');
    plate.className = 'tex8web-plate';
    const picture = document.createElement('img');
    picture.draggable = false;
    plate.append(picture);
    cover.append(plate);
    let zoom = 1, laid = 1, home = 1, x = 0, y = 0, fitted, natural, seen, timer;
    const show = () => { plate.style.transform = `translate(${x}px, ${y}px) scale(${zoom / laid})`; };
    const lay = () => {
      plate.classList.remove('tex8web-easing');
      laid = zoom;
      plate.style.setProperty('--tex8web-zoom', laid);
      show();
    };
    const settle = () => {
      if (!plate.classList.contains('tex8web-easing')) return;
      const now = new DOMMatrix(getComputedStyle(plate).transform);
      plate.classList.remove('tex8web-easing');
      [x, y, zoom] = [now.e, now.f, now.a * laid];
      show();
    };
    const measure = () => {
      const box = plate.getBoundingClientRect();
      fitted = [box.width / laid, box.height / laid];
      home = natural ? Math.min(1, natural / (picture.getBoundingClientRect().width / laid)) : 1;
    };
    const place = (left, top) => {
      x = Math.min(innerWidth / 2, Math.max(innerWidth / 2 - fitted[0] * zoom, left));
      y = Math.min(innerHeight / 2, Math.max(innerHeight / 2 - fitted[1] * zoom, top));
      seen = [innerWidth, innerHeight];
      show();
    };
    const go = (to, left, top, ease = false) => {
      if (ease) plate.classList.add('tex8web-easing');
      zoom = to;
      place(left, top);
      clearTimeout(timer);
      timer = setTimeout(lay, ease ? faded() : 150);
    };
    const zoomTo = (to, px, py, ease) => {
      settle();
      to = Math.min(4, Math.max(home / 2, to));
      go(to, px - (px - x) * to / zoom, py - (py - y) * to / zoom, ease);
    };
    const center = ease => go(home, (innerWidth - fitted[0] * home) / 2, (innerHeight - fitted[1] * home) / 2, ease);
    let clicked;
    const open = (img, byKey) => {
      const box = img.getBoundingClientRect();
      clicked = byKey ? null : img;
      picture.setAttribute('src', img.getAttribute('src'));
      picture.classList.toggle('tex8web-graphic', img.classList.contains('tex8web-graphic'));
      picture.alt = img.alt;
      const mirror = [1, 1];
      for (let el = img; el; el = el.parentElement?.closest('.rotatebox')) {
        const signs = /scale\((-?1), (-?1)\)/.exec(el.style.transform);
        if (signs) [mirror[0], mirror[1]] = [mirror[0] * signs[1], mirror[1] * signs[2]];
      }
      picture.style.transform = mirror.includes(-1) ? `scale(${mirror.join(', ')})` : '';
      picture.style.aspectRatio = img.style.aspectRatio;
      plate.style.setProperty('--tex8web-ratio', box.width / box.height);
      natural = /\.svg$/i.test(img.getAttribute('src')) ? 0 : img.naturalWidth;
      zoom = 1;
      lay();
      cover.showPopover();
      cover.focus();
      measure();
      center();
      lay();
    };
    const mark = img => {
      if (img.closest('a') || !(img.closest('figure, .mathjax-block')
        || img.offsetHeight > 2 * parseFloat(getComputedStyle(img).fontSize))) return;
      img.classList.add('tex8web-zoomable');
      img.tabIndex = 0;
      img.setAttribute('role', 'button');
      if (!img.alt) img.setAttribute('aria-label', 'Open picture');
      img.addEventListener('click', () => open(img));
      img.addEventListener('keydown', event => {
        if ((event.key !== 'Enter' && event.key !== ' ') || event.shiftKey || event.ctrlKey
          || event.altKey || event.metaKey || !img.matches(':focus-visible')) return;
        event.preventDefault();
        open(img, true);
      });
    };
    for (const img of document.images) {
      if (img.complete) mark(img);
      else img.addEventListener('load', () => mark(img), { once: true });
    }
    document.body.append(cover);
    document.addEventListener('keydown', event => {
      if (!cover.matches(':popover-open') || !['Tab', 'Escape'].includes(event.key)) return;
      event.preventDefault();
      if (event.key === 'Escape') close();
    });
    addEventListener('resize', () => {
      if (!cover.matches(':popover-open')) return;
      settle();
      const fx = (seen[0] / 2 - x) / (fitted[0] * zoom), fy = (seen[1] / 2 - y) / (fitted[1] * zoom);
      const further = zoom / home;
      lay();
      measure();
      zoom = Math.min(4, further * home);
      lay();
      place(innerWidth / 2 - fx * fitted[0] * zoom, innerHeight / 2 - fy * fitted[1] * zoom);
    });
    cover.addEventListener('wheel', event => {
      event.preventDefault();
      const pixels = event.deltaY * [1, 16, innerHeight][event.deltaMode];
      const step = Math.max(-100, Math.min(100, pixels)) * (event.ctrlKey ? 0.01 : 0.002);
      zoomTo(zoom * Math.exp(-step), event.clientX, event.clientY);
    }, { passive: false });
    const pointers = new Map();
    let pinched;
    cover.addEventListener('gesturestart', event => {
      event.preventDefault();
      pinched = zoom;
    });
    cover.addEventListener('gesturechange', event => {
      event.preventDefault();
      if (!pointers.size) zoomTo(pinched * event.scale, event.clientX, event.clientY);
    });
    let dragged = false, touch = false, tapped = -Infinity, from, last;
    const both = () => {
      const [a, b = a] = pointers.values();
      return { x: (a.x + b.x) / 2, y: (a.y + b.y) / 2, apart: Math.hypot(a.x - b.x, a.y - b.y) };
    };
    cover.addEventListener('pointerdown', event => {
      if (event.button !== 0) return;
      if (event.isPrimary) {
        pointers.clear();
        dragged = false;
        touch = event.pointerType === 'touch';
      }
      pointers.set(event.pointerId, { x: event.clientX, y: event.clientY });
      cover.setPointerCapture(event.pointerId);
      from = last = both();
    });
    cover.addEventListener('pointermove', event => {
      if (!pointers.has(event.pointerId)) return;
      pointers.set(event.pointerId, { x: event.clientX, y: event.clientY });
      const now = both();
      if (!dragged && pointers.size === 1 && Math.hypot(now.x - from.x, now.y - from.y) <= 4) return;
      dragged = true;
      cover.classList.add('tex8web-dragging');
      settle();
      if (pointers.size > 1 && last.apart) zoomTo(zoom * now.apart / last.apart, last.x, last.y);
      place(x + now.x - last.x, y + now.y - last.y);
      last = now;
    });
    cover.addEventListener('lostpointercapture', event => {
      pointers.delete(event.pointerId);
      if (pointers.size) last = both();
      else cover.classList.remove('tex8web-dragging');
    });
    const on = event => {
      const box = picture.getBoundingClientRect();
      return event.clientX >= box.left && event.clientX <= box.right
        && event.clientY >= box.top && event.clientY <= box.bottom;
    };
    const close = () => {
      if (cover.classList.contains('tex8web-closing')) return;
      cover.classList.add('tex8web-closing');
      setTimeout(() => {
        cover.hidePopover();
        cover.classList.remove('tex8web-closing');
        clicked?.blur();
      }, 1000 * parseFloat(getComputedStyle(cover).transitionDuration));
    };
    const twice = event => {
      if (!on(event)) return;
      if (zoom > home) center(true);
      else zoomTo(2.5 * home, event.clientX, event.clientY, true);
    };
    cover.addEventListener('click', event => {
      if (dragged) return;
      if (!on(event)) close();
      else if (touch && event.timeStamp - tapped < 300) {
        tapped = -Infinity;
        twice(event);
      } else tapped = event.timeStamp;
    });
    cover.addEventListener('dblclick', event => { if (!touch) twice(event); });
  }

  for (const feature of [up, theme, column, bar, restore, anchor, smooth, sidenotes, edges, filter, contents, previews, viewer]) {
    try {
      feature();
    } catch (error) {
      console.error(`tex8web: ${feature.name} failed`, error);
    }
  }
})();
