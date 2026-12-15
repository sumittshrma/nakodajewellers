(() => {
  const reduce = window.matchMedia('(prefers-reduced-motion: reduce)').matches;

  /* ---------- preloader ---------- */
  const loader = document.getElementById('loader');
  const start = Date.now();
  const hideLoader = () => {
    const wait = Math.max(0, 850 - (Date.now() - start));
    setTimeout(() => {
      loader.classList.add('done');
      document.body.classList.remove('locked');
      revealIn();
      setTimeout(() => { loader.style.display = 'none'; }, 1000);
    }, wait);
  };
  document.body.classList.add('locked');
  window.addEventListener('load', hideLoader);
  setTimeout(hideLoader, 2600); // safety net

  /* ---------- reveal on scroll ---------- */
  const items = document.querySelectorAll('.reveal');
  let io;
  if ('IntersectionObserver' in window) {
    io = new IntersectionObserver((entries) => {
      entries.forEach((e) => {
        if (e.isIntersecting) {
          e.target.classList.add('in');
          io.unobserve(e.target);
        }
      });
    }, { threshold: 0.12, rootMargin: '0px 0px -8% 0px' });
  }
  const revealIn = () => {
    items.forEach((el) => {
      const r = el.getBoundingClientRect();
      if (r.top < window.innerHeight * 0.92) el.classList.add('in');
      else if (io) io.observe(el);
    });
  };
  revealIn();

  /* ---------- nav state ---------- */
  const nav = document.getElementById('nav');
  const onScroll = () => nav.classList.toggle('scrolled', window.scrollY > 30);
  onScroll();
  window.addEventListener('scroll', onScroll, { passive: true });

  /* ---------- mobile menu ---------- */
  const burger = document.getElementById('burger');
  const menu = document.getElementById('menu');
  const setMenu = (open) => {
    burger.classList.toggle('open', open);
    menu.classList.toggle('open', open);
    burger.setAttribute('aria-expanded', String(open));
    burger.setAttribute('aria-label', open ? 'Close menu' : 'Open menu');
    document.body.classList.toggle('locked', open);
  };
  burger.addEventListener('click', () => setMenu(!menu.classList.contains('open')));
  menu.querySelectorAll('a').forEach((a) => a.addEventListener('click', () => setMenu(false)));
  document.addEventListener('keydown', (e) => { if (e.key === 'Escape') setMenu(false); });

  /* ---------- cursor glow + hero parallax ---------- */
  const glow = document.getElementById('glow');
  const heroArt = document.getElementById('heroArt');
  if (!reduce && window.matchMedia('(pointer: fine)').matches) {
    let tx = innerWidth / 2, ty = innerHeight / 2, cx = tx, cy = ty;
    window.addEventListener('mousemove', (e) => {
      tx = e.clientX; ty = e.clientY;
      glow.classList.add('on');
    }, { passive: true });
    const loop = () => {
      cx += (tx - cx) * 0.12;
      cy += (ty - cy) * 0.12;
      glow.style.transform = `translate(${cx}px, ${cy}px) translate(-50%,-50%)`;
      if (heroArt) {
        const nx = (tx / innerWidth - 0.5) * 2;
        const ny = (ty / innerHeight - 0.5) * 2;
        heroArt.style.setProperty('--px', nx.toFixed(3));
        heroArt.style.setProperty('--py', ny.toFixed(3));
      }
      requestAnimationFrame(loop);
    };
    requestAnimationFrame(loop);
    document.addEventListener('mouseleave', () => glow.classList.remove('on'));
  }

  /* ---------- product card cursor sheen ---------- */
  document.querySelectorAll('.prod').forEach((card) => {
    card.addEventListener('pointermove', (e) => {
      const r = card.getBoundingClientRect();
      card.style.setProperty('--mx', ((e.clientX - r.left) / r.width * 100) + '%');
      card.style.setProperty('--my', ((e.clientY - r.top) / r.height * 100) + '%');
    });
  });

  /* ---------- wishlist toggles ---------- */
  document.querySelectorAll('.fav').forEach((btn) => {
    btn.addEventListener('click', () => {
      const on = btn.classList.toggle('on');
      btn.setAttribute('aria-pressed', String(on));
      const svg = btn.querySelector('svg path');
      if (svg) svg.setAttribute('fill', on ? 'currentColor' : 'none');
    });
  });

  /* ---------- counters ---------- */
  const counters = document.querySelectorAll('[data-count]');
  const runCount = (el) => {
    const target = parseFloat(el.dataset.count);
    const dec = parseInt(el.dataset.decimals || '0', 10);
    const fmt = (v) => v.toFixed(dec);
    if (reduce) { el.textContent = fmt(target); return; }
    const dur = 1500;
    const t0 = performance.now();
    const tick = (t) => {
      const p = Math.min(1, (t - t0) / dur);
      const eased = 1 - Math.pow(1 - p, 3);
      el.textContent = fmt(target * eased);
      if (p < 1) requestAnimationFrame(tick);
    };
    requestAnimationFrame(tick);
  };
  if ('IntersectionObserver' in window) {
    const co = new IntersectionObserver((entries) => {
      entries.forEach((e) => {
        if (e.isIntersecting) { runCount(e.target); co.unobserve(e.target); }
      });
    }, { threshold: 0.6 });
    counters.forEach((c) => co.observe(c));
  } else counters.forEach(runCount);

  /* ---------- call-back form ---------- */
  const form = document.getElementById('newsForm');
  if (form) form.addEventListener('submit', (e) => {
    e.preventDefault();
    const input = form.querySelector('input');
    const btn = form.querySelector('button');
    const digits = input.value.replace(/\D/g, '');
    if (digits.length < 10) {
      input.focus();
      input.style.color = '#e2836f';
      setTimeout(() => (input.style.color = ''), 1200);
      return;
    }
    const original = btn.textContent;
    btn.textContent = 'Requested ✓';
    btn.style.pointerEvents = 'none';
    input.value = '';
    input.placeholder = 'We will call you back';
    setTimeout(() => {
      btn.textContent = original;
      btn.style.pointerEvents = '';
      input.placeholder = 'Your phone number';
    }, 3200);
  });
})();

/* ==================================================================
   LIVE METAL RATE TICKER
   ================================================================== */
(() => {
  const bar = document.getElementById('ratebar');
  if (!bar) return;

  const base = { 24: 8090, 22: 7420, 18: 6070 };
  const current = { ...base };
  const inr = (n) => '₹' + Math.round(n).toLocaleString('en-IN');

  const tick = () => {
    Object.keys(current).forEach((k) => {
      const prev = current[k];
      // small mean-reverting drift, biased very slightly upward
      const drift = (Math.random() - 0.47) * 0.0024;
      let next = prev * (1 + drift);
      next = Math.min(base[k] * 1.015, Math.max(base[k] * 0.985, next));
      current[k] = next;

      const value = bar.querySelector(`[data-rate="${k}"]`);
      if (!value) return;
      value.textContent = inr(next);
      value.classList.remove('flash');
      void value.offsetWidth;
      value.classList.add('flash');

      const tag = value.parentElement.querySelector('small');
      const delta = ((next - prev) / prev) * 100;
      if (Math.abs(delta) < 0.004) {
        tag.className = 'flat'; tag.textContent = '—';
      } else {
        tag.className = delta > 0 ? 'up' : 'down';
        tag.textContent = (delta > 0 ? '▲ ' : '▼ ') + Math.abs(delta).toFixed(2) + '%';
      }
    });
  };

  setTimeout(tick, 2600);
  setInterval(tick, 5400);
})();

/* ==================================================================
   PRODUCT QUICK VIEW
   ================================================================== */
(() => {
  const modal = document.getElementById('modal');
  if (!modal) return;

  const cards = Array.from(document.querySelectorAll('.prod'));
  if (!cards.length) return;

  const $ = (id) => document.getElementById(id);
  const els = {
    art: $('mArt'), use: $('mUse'), num: $('mNum'), type: $('mType'),
    title: $('mTitle'), price: $('mPrice'), desc: $('mDesc'),
    metal: $('mMetal'), purity: $('mPurity'), finish: $('mFinish'),
    enquire: $('mEnquire'), book: $('mBook')
  };
  const closeBtn = modal.querySelector('.modal-x');
  let lastFocus = null;

  const open = (card, index) => {
    const d = card.dataset;
    els.use.setAttribute('href', '#' + d.sym);
    els.art.setAttribute('viewBox', d.vb || '0 0 200 270');
    els.num.textContent = String(index + 1).padStart(2, '0');
    els.type.textContent = d.type;
    els.title.textContent = d.name;
    els.price.textContent = d.price;
    els.desc.textContent = d.desc;
    els.metal.textContent = d.metal;
    els.purity.textContent = d.purity;
    els.finish.textContent = d.finish;

    lastFocus = document.activeElement;
    modal.classList.add('open');
    modal.setAttribute('aria-hidden', 'false');
    document.body.classList.add('locked');
    setTimeout(() => closeBtn.focus(), 60);
  };

  const close = () => {
    if (!modal.classList.contains('open')) return;
    modal.classList.remove('open');
    modal.setAttribute('aria-hidden', 'true');
    document.body.classList.remove('locked');
    if (lastFocus && lastFocus.focus) lastFocus.focus({ preventScroll: true });
  };

  cards.forEach((card, i) => {
    card.setAttribute('tabindex', '0');
    card.setAttribute('role', 'button');
    card.setAttribute('aria-label', 'View ' + (card.dataset.name || 'piece'));

    card.addEventListener('click', (e) => {
      if (e.target.closest('.fav')) return;
      open(card, i);
    });
    card.addEventListener('keydown', (e) => {
      if (e.key === 'Enter' || e.key === ' ') {
        e.preventDefault();
        open(card, i);
      }
    });
  });

  modal.querySelectorAll('[data-close]').forEach((el) => el.addEventListener('click', close));
  els.book.addEventListener('click', () => {
    close();
    window.open('https://www.google.com/maps/dir/?api=1&destination=Nakoda+Jewellers+Mochi+Wada+Rd+Udaipur', '_blank', 'noopener');
  });
  document.addEventListener('keydown', (e) => { if (e.key === 'Escape') close(); });

  // keep keyboard focus inside the dialog
  modal.addEventListener('keydown', (e) => {
    if (e.key !== 'Tab' || !modal.classList.contains('open')) return;
    const f = modal.querySelectorAll('button, a[href], [tabindex]:not([tabindex="-1"])');
    if (!f.length) return;
    const first = f[0], last = f[f.length - 1];
    if (e.shiftKey && document.activeElement === first) { e.preventDefault(); last.focus(); }
    else if (!e.shiftKey && document.activeElement === last) { e.preventDefault(); first.focus(); }
  });
})();
