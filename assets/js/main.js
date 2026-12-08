/* Homepage interactions: theme, navigation, news folding, publication filters,
   BibTeX, figure lightbox and the footer scenes. Content lives in _data/, not here. */
(function () {
  'use strict';
  var root = document.documentElement;
  var reduceMotion = !!(window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches);
  function $(s, c) { return (c || document).querySelector(s); }
  function $$(s, c) { return Array.prototype.slice.call((c || document).querySelectorAll(s)); }

  /* ---------- toast + clipboard ---------- */
  var toastEl = $('#toast'), toastTimer;
  function toast(msg) {
    toastEl.textContent = msg;
    toastEl.classList.add('is-on');
    clearTimeout(toastTimer);
    toastTimer = setTimeout(function () { toastEl.classList.remove('is-on'); }, 2200);
  }
  function copyText(text) {
    if (navigator.clipboard && window.isSecureContext) return navigator.clipboard.writeText(text);
    return new Promise(function (resolve, reject) {
      var ta = document.createElement('textarea');
      ta.value = text; ta.setAttribute('readonly', '');
      ta.style.position = 'fixed'; ta.style.opacity = '0';
      document.body.appendChild(ta); ta.select();
      try { if (document.execCommand('copy')) resolve(); else reject(); } catch (e) { reject(e); }
      document.body.removeChild(ta);
    });
  }

  /* ---------- theme ---------- */
  var themeBtn = $('[data-theme-toggle]');
  function applyTheme(t) {
    root.setAttribute('data-theme', t);
    themeBtn.setAttribute('aria-label', t === 'dark' ? 'Switch to light mode' : 'Switch to dark mode');
  }
  applyTheme(root.getAttribute('data-theme') === 'dark' ? 'dark' : 'light');
  themeBtn.addEventListener('click', function () {
    var next = root.getAttribute('data-theme') === 'dark' ? 'light' : 'dark';
    applyTheme(next);
    try { localStorage.setItem('theme', next); } catch (e) {}
  });
  if (window.matchMedia) {
    var mq = window.matchMedia('(prefers-color-scheme: dark)');
    var follow = function (e) {
      var saved = null;
      try { saved = localStorage.getItem('theme'); } catch (err) {}
      if (!saved) applyTheme(e.matches ? 'dark' : 'light');
    };
    if (mq.addEventListener) mq.addEventListener('change', follow); else if (mq.addListener) mq.addListener(follow);
  }

  /* ---------- navigation ---------- */
  var nav = $('.site-nav'), navToggle = $('[data-nav-toggle]'), toTop = $('.to-top');
  function setMenu(open) {
    nav.classList.toggle('is-open', open);
    navToggle.setAttribute('aria-expanded', String(open));
    navToggle.setAttribute('aria-label', open ? 'Close menu' : 'Open menu');
  }
  navToggle.addEventListener('click', function () { setMenu(!nav.classList.contains('is-open')); });
  $$('.nav-links a').forEach(function (a) { a.addEventListener('click', function () { setMenu(false); }); });
  document.addEventListener('click', function (e) {
    if (nav.classList.contains('is-open') && !nav.contains(e.target)) setMenu(false);
  });
  document.addEventListener('keydown', function (e) {
    if (e.key === 'Escape' && nav.classList.contains('is-open')) { setMenu(false); navToggle.focus(); }
  });
  function onScroll() {
    var y = window.pageYOffset || document.documentElement.scrollTop;
    nav.classList.toggle('is-scrolled', y > 4);
    toTop.classList.toggle('is-on', y > 700);
  }
  window.addEventListener('scroll', onScroll, { passive: true });
  onScroll();
  toTop.addEventListener('click', function () {
    window.scrollTo({ top: 0, behavior: reduceMotion ? 'auto' : 'smooth' });
  });

  var navLinks = {};
  $$('.nav-links a[href^="#"]').forEach(function (a) { navLinks[a.getAttribute('href').slice(1)] = a; });
  function setActive(id) {
    Object.keys(navLinks).forEach(function (k) {
      var on = k === id;
      navLinks[k].classList.toggle('is-active', on);
      if (on) navLinks[k].setAttribute('aria-current', 'true'); else navLinks[k].removeAttribute('aria-current');
    });
  }
  if ('IntersectionObserver' in window) {
    var spy = new IntersectionObserver(function (entries) {
      entries.forEach(function (en) { if (en.isIntersecting) setActive(en.target.id); });
    }, { rootMargin: '-42% 0px -52% 0px' });
    Object.keys(navLinks).forEach(function (id) { var s = document.getElementById(id); if (s) spy.observe(s); });
  }

  /* ---------- email: assembled here so the plain address is not in the HTML ---------- */
  var emailSrc = $('.js-email');
  var emailAddr = emailSrc ? emailSrc.getAttribute('data-u') + '@' + emailSrc.getAttribute('data-d') : '';
  $$('.js-email').forEach(function (a) { a.setAttribute('href', 'mailto:' + emailAddr); });
  $$('[data-copy-email]').forEach(function (b) {
    b.addEventListener('click', function () {
      copyText(emailAddr).then(function () { toast('Email address copied'); },
                               function () { toast(emailAddr); });
    });
  });

  /* ---------- placeholder links (remove data-ph once you add real URLs) ---------- */
  document.addEventListener('click', function (e) {
    var a = e.target.closest ? e.target.closest('a[data-ph]') : null;
    if (!a) return;
    e.preventDefault();
    toast('Placeholder link: replace it with your own URL');
  });

  /* ---------- news: fold older items ---------- */
  $$('[data-news]').forEach(function (box) {
    var limit = parseInt(box.getAttribute('data-visible'), 10) || 5;
    var items = $$('.news-list > li', box);
    var btn = $('[data-news-toggle]', box.parentNode);
    if (!btn || items.length <= limit) return;
    var extra = items.length - limit;
    items.forEach(function (li, i) { if (i >= limit) li.classList.add('is-extra'); });
    $$('.news-year', box).forEach(function (year) {
      var lis = $$('li', year);
      if (lis.every(function (li) { return li.classList.contains('is-extra'); })) year.classList.add('is-extra');
    });
    box.classList.add('is-collapsed');
    btn.hidden = false;
    btn.textContent = 'Show ' + extra + ' more';
    btn.addEventListener('click', function () {
      var collapsed = box.classList.toggle('is-collapsed');
      btn.textContent = collapsed ? 'Show ' + extra + ' more' : 'Show less';
      btn.setAttribute('aria-expanded', String(!collapsed));
    });
  });

  /* ---------- very long author lists (more than 10): keep first three, you and the last author ---------- */
  $$('.pub-authors').forEach(function (list, idx) {
    var names = $$('li:not(.etal)', list);
    if (names.length <= 10) return;   /* 超过 10 位作者才折叠 */
    var keep = {}, prevHidden = false;
    [0, 1, 2, names.length - 1].forEach(function (i) { keep[i] = true; });
    names.forEach(function (li, i) { if (li.classList.contains('me')) keep[i] = true; });
    names.forEach(function (li, i) {
      if (keep[i]) { prevHidden = false; return; }
      li.classList.add('au-extra');
      if (!prevHidden) {
        var gap = document.createElement('li');
        gap.className = 'au-gap'; gap.setAttribute('aria-hidden', 'true'); gap.textContent = '…';
        list.insertBefore(gap, li);
      }
      prevHidden = true;
    });
    list.id = list.id || 'authors-' + idx;
    list.classList.add('is-collapsed');
    var more = document.createElement('li'), btn = document.createElement('button');
    more.className = 'au-more';
    btn.type = 'button'; btn.className = 'au-toggle';
    btn.setAttribute('aria-controls', list.id); btn.setAttribute('aria-expanded', 'false');
    btn.textContent = 'Show all ' + names.length + ' authors';
    btn.addEventListener('click', function () {
      var collapsed = list.classList.toggle('is-collapsed');
      btn.textContent = collapsed ? 'Show all ' + names.length + ' authors' : 'Show fewer';
      btn.setAttribute('aria-expanded', String(!collapsed));
    });
    more.appendChild(btn); list.appendChild(more);
  });

  /* ---------- publication filters ---------- */
  var pubs = $$('.pub'), filters = $$('.filter'), pubStatus = $('#pub-status');
  function matches(p, f) {
    if (f === 'all') return true;
    if (f === 'first') return p.hasAttribute('data-first');
    return p.getAttribute('data-type') === f;
  }
  filters.forEach(function (b) {
    var f = b.getAttribute('data-filter');
    var n = pubs.filter(function (p) { return matches(p, f); }).length;
    $('.count', b).textContent = n;
    if (!n) b.hidden = true;
    b.addEventListener('click', function () {
      filters.forEach(function (x) { x.setAttribute('aria-pressed', String(x === b)); });
      pubs.forEach(function (p) { p.hidden = !matches(p, f); });
      pubStatus.textContent = n + (n === 1 ? ' publication' : ' publications') + ' shown';
    });
  });

  /* ---------- Abstract / BibTeX panels: click to expand, one open at a time per paper ---------- */
  $$('[data-panel-toggle]').forEach(function (btn) {
    var box = document.getElementById(btn.getAttribute('aria-controls'));
    if (!box) return;
    btn.addEventListener('click', function () {
      var open = box.hidden;
      $$('[data-panel-toggle]', btn.parentNode).forEach(function (other) {
        if (other === btn) return;
        var otherBox = document.getElementById(other.getAttribute('aria-controls'));
        if (otherBox) otherBox.hidden = true;
        other.setAttribute('aria-expanded', 'false');
      });
      box.hidden = !open;
      btn.setAttribute('aria-expanded', String(open));
    });
  });
  $$('[data-bib-copy]').forEach(function (btn) {
    btn.addEventListener('click', function () {
      var code = $('code', btn.parentNode).textContent.trim();
      copyText(code).then(function () { toast('BibTeX copied'); },
                          function () { toast('Copy failed: select the text and copy it manually'); });
    });
  });

  /* ---------- generated placeholder figures (deterministic per data-seed) ---------- */
  function hashStr(s) {
    var h = 2166136261;
    for (var i = 0; i < s.length; i++) { h ^= s.charCodeAt(i); h = Math.imul(h, 16777619); }
    return h >>> 0;
  }
  function rand(seed) {
    var a = seed;
    return function () {
      a = (a + 0x6D2B79F5) | 0;
      var t = Math.imul(a ^ (a >>> 15), 1 | a);
      t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
      return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    };
  }
  function coverSVG(seed) {
    var r = rand(hashStr(seed));
    var hues = [214, 204, 222, 196, 172, 232];
    var h = hues[Math.floor(r() * hues.length)];
    var c = function (s, l) { return 'hsl(' + h + ',' + s + '%,' + l + '%)'; };
    var amber = '#F2B53A', o = [];
    o.push('<svg viewBox="0 0 300 200" xmlns="http://www.w3.org/2000/svg" aria-hidden="true" focusable="false">');
    o.push('<rect width="300" height="200" fill="' + c(45, 97) + '"/><g fill="' + c(30, 86) + '">');
    for (var y = 10; y < 200; y += 15) for (var x = 10; x < 300; x += 15) o.push('<circle cx="' + x + '" cy="' + y + '" r="0.9"/>');
    o.push('</g>');
    var hot1 = Math.floor(r() * 16), hot2 = Math.floor(r() * 16);
    for (var i = 0; i < 16; i++) {
      var px = 26 + (i % 4) * 24, py = 52 + Math.floor(i / 4) * 24, hot = (i === hot1 || i === hot2);
      o.push('<rect x="' + px + '" y="' + py + '" width="20" height="20" rx="3.5" fill="' + c(52, 58 + Math.round(r() * 30)) + '"' +
             (hot ? ' stroke="' + amber + '" stroke-width="2.5"' : '') + '/>');
    }
    function arrow(x1, x2) {
      return '<path d="M' + x1 + ' 100H' + (x2 - 5) + '" stroke="' + c(25, 62) + '" stroke-width="2" fill="none" stroke-linecap="round"/>' +
             '<path d="M' + (x2 - 7) + ' 95.5L' + x2 + ' 100L' + (x2 - 7) + ' 104.5Z" fill="' + c(25, 62) + '"/>';
    }
    o.push(arrow(126, 150));
    o.push('<rect x="154" y="56" width="58" height="88" rx="10" fill="#fff" stroke="' + c(35, 80) + '" stroke-width="1.5"/>');
    for (var k = 0; k < 4; k++) {
      var w = 24 + Math.round(r() * 22);
      o.push('<rect x="' + (183 - w / 2) + '" y="' + (70 + k * 17) + '" width="' + w + '" height="9" rx="4.5" fill="' + c(55, k % 2 ? 74 : 64) + '"/>');
    }
    o.push(arrow(216, 238));
    var v = Math.floor(r() * 3), q;
    if (v === 0) {
      var hi = Math.floor(r() * 4);
      for (q = 0; q < 4; q++) {
        var bh = 18 + Math.round(r() * 44);
        o.push('<rect x="' + (244 + q * 12) + '" y="' + (136 - bh) + '" width="8" height="' + bh + '" rx="2" fill="' + (q === hi ? amber : c(55, 60)) + '"/>');
      }
      o.push('<path d="M240 137.5H290" stroke="' + c(25, 72) + '" stroke-width="1.5"/>');
    } else if (v === 1) {
      for (q = 0; q < 9; q++) {
        var t = r();
        o.push('<rect x="' + (244 + (q % 3) * 16) + '" y="' + (76 + Math.floor(q / 3) * 16) + '" width="13" height="13" rx="3" fill="' +
               (t > 0.74 ? amber : c(58, 52 + Math.round(t * 38))) + '"/>');
      }
    } else {
      var pts = [];
      for (q = 0; q < 5; q++) pts.push([248 + Math.round(r() * 38), 70 + Math.round(r() * 60)]);
      o.push('<g stroke="' + c(30, 70) + '" stroke-width="1.5">');
      for (q = 1; q < 5; q++) o.push('<path d="M' + pts[q - 1][0] + ' ' + pts[q - 1][1] + 'L' + pts[q][0] + ' ' + pts[q][1] + '"/>');
      o.push('<path d="M' + pts[0][0] + ' ' + pts[0][1] + 'L' + pts[3][0] + ' ' + pts[3][1] + '"/></g>');
      for (q = 0; q < 5; q++) o.push('<circle cx="' + pts[q][0] + '" cy="' + pts[q][1] + '" r="' + (q === 2 ? 6 : 4.5) + '" fill="' + (q === 2 ? amber : c(55, 58)) + '"/>');
    }
    o.push('</svg>');
    return o.join('');
  }
  $$('.cover[data-seed]').forEach(function (el) { el.innerHTML = coverSVG(el.getAttribute('data-seed')); });

  /* ---------- figure lightbox ---------- */
  var lb = $('#lightbox'), lbStage = $('.lb-stage', lb), lbCap = $('.lb-caption', lb), lbClose = $('.lb-close', lb), lastFocus = null;
  function openLightbox(thumb) {
    var media = $('img, .cover svg', thumb);
    if (!media) return;
    lastFocus = thumb;
    var clone = media.cloneNode(true);
    if (clone.tagName.toLowerCase() === 'img' && media.getAttribute('data-full')) clone.src = media.getAttribute('data-full');
    lbStage.innerHTML = ''; lbStage.appendChild(clone);
    var title = $('.pub-title', thumb.closest('.pub'));
    lbCap.textContent = title ? title.textContent.trim() : '';
    lb.hidden = false;
    requestAnimationFrame(function () { lb.classList.add('is-open'); });
    document.body.style.overflow = 'hidden';
    lbClose.focus();
  }
  function closeLightbox() {
    lb.classList.remove('is-open');
    document.body.style.overflow = '';
    setTimeout(function () { lb.hidden = true; lbStage.innerHTML = ''; }, reduceMotion ? 0 : 180);
    if (lastFocus) lastFocus.focus();
  }
  $$('.pub-thumb').forEach(function (t) {
    var title = $('.pub-title', t.closest('.pub'));
    if (title) t.setAttribute('aria-label', 'Enlarge figure: ' + title.textContent.trim());
    t.addEventListener('click', function () { openLightbox(t); });
  });
  lb.addEventListener('click', function (e) {
    if (e.target === lb || lbClose.contains(e.target)) closeLightbox();
  });
  lb.addEventListener('keydown', function (e) {
    if (e.key === 'Escape') closeLightbox();
    if (e.key === 'Tab') { e.preventDefault(); lbClose.focus(); }
  });

  /* ---------- Get in touch: scene switcher + one entrance per scene ---------- */
  var contact = $('.contact');
  var motionOn = root.classList.contains('motion');
  var revealed = false;
  function playScene() {
    if (!motionOn) { contact.classList.add('is-in'); return; }
    contact.classList.remove('is-in');
    void contact.offsetWidth;                 /* restart CSS transitions and animations */
    contact.classList.add('is-in');
    var layer = contact.getAttribute('data-scene');
    $$('.fx [data-layer="' + layer + '"] .fx-anim').forEach(function (a) {
      try { a.beginElement(); } catch (e) {}
    });
  }
  if (!motionOn || !('IntersectionObserver' in window)) {
    contact.classList.add('is-in'); revealed = true;
  } else {
    var io = new IntersectionObserver(function (entries) {
      if (entries[0].isIntersecting) { revealed = true; playScene(); io.disconnect(); }
    }, { threshold: 0.2 });
    io.observe(contact);
  }
  $$('[data-scene-btn]').forEach(function (b) {
    b.addEventListener('click', function () {
      contact.setAttribute('data-scene', b.getAttribute('data-scene-btn'));
      $$('[data-scene-btn]').forEach(function (x) { x.setAttribute('aria-pressed', String(x === b)); });
      if (revealed) playScene();
    });
  });
})();
