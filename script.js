(() => {
  const root = document.documentElement;
  const $ = (selector, scope = document) => scope.querySelector(selector);
  const $$ = (selector, scope = document) => [...scope.querySelectorAll(selector)];
  // "Reduce motion" is respected, but the visitor can switch the effects on again (button below).
  const motionOverride = root.classList.contains('motion-on');
  const systemReduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  const reduceMotion = systemReduced && !motionOverride;
  if (systemReduced && !motionOverride) {
    let hidden = false;
    try { hidden = sessionStorage.getItem('dicky-motion-hide') === '1'; } catch (error) { /* ignore */ }
    if (!hidden) {
      const bar = document.createElement('div');
      bar.className = 'motion-bar';
      bar.innerHTML = '<span>Efek animasi dan 3D dimatikan oleh pengaturan perangkat Anda.</span><button type="button" data-on>Aktifkan</button><button type="button" data-close aria-label="Tutup">×</button>';
      document.body.append(bar);
      bar.querySelector('[data-on]').addEventListener('click', () => {
        try { localStorage.setItem('dicky-motion', 'on'); } catch (error) { /* ignore */ }
        window.location.reload();
      });
      bar.querySelector('[data-close]').addEventListener('click', () => {
        bar.remove();
        try { sessionStorage.setItem('dicky-motion-hide', '1'); } catch (error) { /* ignore */ }
      });
    }
  }

  // Theme: dark by default on the first visit, then remember the visitor's choice.
  const themeColors = { dark: '#101a15', light: '#e8e3d3' };
  const applyTheme = theme => {
    root.dataset.theme = theme;
    document.querySelector('meta[name="theme-color"]')?.setAttribute('content', themeColors[theme]);
  };
  let savedTheme = null;
  try { savedTheme = localStorage.getItem('dicky-theme-v2'); } catch (error) { /* storage can be blocked */ }
  applyTheme(savedTheme === 'light' ? 'light' : 'dark');

  $('#themeToggle')?.addEventListener('click', () => {
    const next = root.dataset.theme === 'dark' ? 'light' : 'dark';
    applyTheme(next);
    try { localStorage.setItem('dicky-theme-v2', next); } catch (error) { /* ignore */ }
  });

  // Opening title sequence: plays once per visit (tab session). Add ?intro to the address to replay it.
  const intro = $('#intro');
  if (intro && root.classList.contains('intro-pending')) {
    const counter = $('#introCount');
    try { sessionStorage.setItem('dicky-intro', '1'); } catch (error) { /* ignore */ }
    const startedAt = performance.now();
    const length = 3000;
    let finished = false, frame = 0;
    const finish = () => {
      if (finished) return;
      finished = true;
      window.cancelAnimationFrame(frame);
      intro.classList.add('is-done');
      window.setTimeout(() => root.classList.add('intro-go'), 450);
      window.setTimeout(() => { root.classList.remove('intro-pending'); intro.remove(); }, 1300);
    };
    const tick = now => {
      const amount = Math.min(1, (now - startedAt) / length);
      counter.textContent = String(Math.round(amount * 100)).padStart(3, '0');
      if (amount < 1) frame = window.requestAnimationFrame(tick); else finish();
    };
    frame = window.requestAnimationFrame(tick);
    intro.addEventListener('click', finish);
    document.addEventListener('keydown', event => { if (event.key === 'Escape') finish(); });
  } else {
    root.classList.add('intro-go');
    intro?.remove();
  }

  // After a reload always start from the top: no restored scroll position and no leftover #section in the address.
  const navigation = window.performance?.getEntriesByType?.('navigation')[0];
  if (navigation?.type === 'reload') {
    if (location.hash) history.replaceState(null, '', location.pathname + location.search);
    window.scrollTo({ top: 0, left: 0, behavior: 'instant' });
  }

  // Mobile navigation.
  const menuButton = $('#menuToggle');
  const nav = $('#navLinks');
  const closeMenu = () => {
    nav?.classList.remove('open');
    menuButton?.setAttribute('aria-expanded', 'false');
    menuButton?.setAttribute('aria-label', 'Buka menu');
  };
  menuButton?.addEventListener('click', () => {
    const open = nav.classList.toggle('open');
    menuButton.setAttribute('aria-expanded', String(open));
    menuButton.setAttribute('aria-label', open ? 'Tutup menu' : 'Buka menu');
  });
  $$('#navLinks a').forEach(link => link.addEventListener('click', closeMenu));
  document.addEventListener('click', event => {
    if (nav?.classList.contains('open') && !event.target.closest('.nav-wrap')) closeMenu();
  });
  document.addEventListener('keydown', event => {
    if (event.key === 'Escape') closeMenu();
  });

  // Reading progress.
  const progress = $('#progress');
  const header = $('#siteHeader');
  const heroEl = $('.hero');
  let ticking = false;
  const updateProgress = () => {
    const max = document.documentElement.scrollHeight - window.innerHeight;
    const amount = max > 0 ? window.scrollY / max : 0;
    if (window.scrollY > 24) header?.classList.add('is-scrolled');
    else if (window.scrollY < 8) header?.classList.remove('is-scrolled');
    progress.style.transform = `scaleX(${Math.min(1, Math.max(0, amount))})`;
    if (heroEl && !reduceMotion) heroEl.style.setProperty('--hp', Math.min(1, Math.max(0, window.scrollY / ((heroEl.offsetHeight || 1) * 0.85))).toFixed(3));
    ticking = false;
  };
  window.addEventListener('scroll', () => {
    if (!ticking) {
      window.requestAnimationFrame(updateProgress);
      ticking = true;
    }
  }, { passive: true });
  updateProgress();

  // Typewriter role label.
  const role = $('#roleText');
  if (role && !reduceMotion) {
    const roles = ['Web Developer', 'Laravel Developer', 'PHP & MySQL', 'Data & Digital Tools'];
    let roleIndex = 0, charIndex = roles[0].length, deleting = true;
    const type = () => {
      const word = roles[roleIndex];
      charIndex += deleting ? -1 : 1;
      role.textContent = word.slice(0, charIndex);
      let delay = deleting ? 38 : 75;
      if (!deleting && charIndex === word.length) { deleting = true; delay = 1500; }
      else if (deleting && charIndex === 0) {
        deleting = false;
        roleIndex = (roleIndex + 1) % roles.length;
        delay = 350;
      }
      window.setTimeout(type, delay);
    };
    window.setTimeout(type, 1700);
  }

  // Experience timeline as a 3D book (desktop). The original timeline stays as the mobile / no-JS fallback.
  const timeline = $('.timeline');
  const timelineItems = timeline ? $$('.timeline-item', timeline) : [];
  const experience = $('#pengalaman');
  if (timelineItems.length && experience) {
    const esc = text => String(text).replace(/[&<>"']/g, ch => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[ch]));
    const pad = value => String(value).padStart(2, '0');

    // 1) Read the content from the existing timeline markup.
    const entries = timelineItems.map(item => {
      const dateEl = $('.timeline-date', item).cloneNode(true);
      const isCurrent = Boolean($('.current-tag', dateEl));
      $('.current-tag', dateEl)?.remove();
      const heading = $('h3', item);
      const title = [...heading.childNodes].filter(node => node.nodeType === 3).map(node => node.textContent).join('').trim();
      const companyEl = $('h4', item);
      const years = [...new Set(dateEl.textContent.match(/\d{4}/g) || [])];
      return {
        count: $('.timeline-count', item).textContent.trim(),
        date: dateEl.textContent.replace(/\s+/g, ' ').trim(),
        isCurrent,
        title,
        subtitle: $('small', heading)?.textContent.trim() || '',
        companyHtml: companyEl.innerHTML,
        company: companyEl.textContent.split('·')[0].trim(),
        points: $$('li', item).length ? $$('li', item).map(li => li.textContent.trim()) : [$('p', item).textContent.trim()],
        years,
        span: years.length > 1 ? `${years[0]}–${years[years.length - 1]}` : (years[0] || '')
      };
    });
    const total = entries.length;
    const allYears = entries.flatMap(entry => entry.years.map(Number));
    const yearRange = allYears.length ? `${Math.min(...allYears)} — ${Math.max(...allYears)}` : '';
    const preface = $('.experience-section .section-heading > p')?.textContent.trim() || '';

    // 2) Describe every page. Two pages (front + back) make one leaf.
    const faces = [];
    faces.push({ cls: 'face-cover', html: () => `
      <div class="cover-inner">
        <span class="cover-kicker">JURNAL KERJA · ${esc(yearRange)}</span>
        <span class="cover-mark" aria-hidden="true">✳</span>
        <h3>Jejak<br><em>langkah.</em></h3>
        <p>Perjalanan pengalaman kerja, dari magang hingga hari ini.</p>
        <span class="cover-name">DICKY OKTAMIYUZA</span>
        <span class="cover-hint">BUKA BUKU ↗</span>
      </div>` });

    faces.push({ cls: 'face-toc', html: no => `
      <div class="pg">
        <span class="pg-kicker">DAFTAR ISI</span>
        <h3 class="pg-title">Isi <em>buku.</em></h3>
        <ol class="toc">
          ${entries.map((entry, i) => `<li><button type="button" data-go="${i + 2}"><span class="toc-n">${esc(entry.count)}</span><span class="toc-t">${esc(entry.title)}<small>${esc(entry.company)}</small></span><span class="toc-y">${esc(entry.span)}</span></button></li>`).join('')}
        </ol>
        <span class="pg-grow"></span>
        <span class="folio">${pad(no)}</span>
      </div>` });

    faces.push({ cls: 'face-preface', html: no => `
      <div class="pg">
        <span class="pg-kicker">PRAKATA</span>
        <h3 class="pg-title">Sebelum <em>membaca.</em></h3>
        <p class="pg-lead">${esc(preface)}</p>
        <div class="pg-stats">
          <div><b>${pad(total)}</b><span>Peran</span></div>
          <div><b>${esc(yearRange)}</b><span>Rentang</span></div>
        </div>
        <span class="pg-grow"></span>
        <p class="pg-hint">Klik halaman, tekan tombol, atau gunakan tombol panah ← → untuk membalik lembaran.</p>
        <span class="folio">${pad(no)}</span>
      </div>` });

    entries.forEach((entry, index) => {
      faces.push({ cls: 'face-meta', html: no => `
        <div class="pg">
          ${entry.isCurrent ? '<span class="ribbon" aria-hidden="true"></span>' : ''}
          <span class="pg-kicker">BAB 02 · ${esc(entry.count)} / ${pad(total)}</span>
          <span class="pg-grow"></span>
          <div class="big-no" aria-hidden="true">${esc(entry.count)}</div>
          <div class="meta-date">${esc(entry.date)}</div>
          ${entry.isCurrent ? '<span class="current-tag">BERLANGSUNG</span>' : ''}
          <div class="meta-steps" aria-hidden="true">${entries.map((_, i) => `<i${i === index ? ' class="on"' : ''}></i>`).join('')}</div>
          <span class="folio">${pad(no)}</span>
        </div>` });
      faces.push({ cls: 'face-entry', html: no => `
        <div class="pg">
          <span class="pg-kicker">PERAN</span>
          <h3 class="entry-title">${esc(entry.title)}${entry.subtitle ? ` <small>${esc(entry.subtitle)}</small>` : ''}</h3>
          <h4 class="entry-co">${entry.companyHtml}</h4>
          <div class="ruled">${entry.points.length > 1 ? `<ul>${entry.points.map(point => `<li>${esc(point)}</li>`).join('')}</ul>` : `<p>${esc(entry.points[0])}</p>`}</div>
          <span class="folio">${pad(no)}</span>
        </div>` });
    });

    // 3) Build the book.
    const leafCount = Math.ceil(faces.length / 2);
    const maxSpread = leafCount - 1;
    const labels = ['Sampul', 'Daftar isi & prakata', ...entries.map(entry => `${entry.count} / ${pad(total)} — ${entry.title}`)];
    const faceHtml = (face, side, index) => face
      ? `<div class="face face-${side} ${face.cls}">${face.html(index + 1)}</div>`
      : `<div class="face face-${side} face-blank"></div>`;
    const leavesHtml = Array.from({ length: leafCount }, (_, i) =>
      `<div class="leaf${i === maxSpread ? ' is-last' : ''}" data-i="${i}" style="--i:${i}">${faceHtml(faces[i * 2], 'front', i * 2)}${faceHtml(faces[i * 2 + 1], 'back', i * 2 + 1)}</div>`
    ).join('');

    const stage = document.createElement('div');
    stage.className = 'book-stage';
    stage.innerHTML = `
      <div class="book-tilt">
        <div class="book" data-open="0" tabindex="0" role="group" aria-roledescription="buku" aria-label="Buku pengalaman kerja" style="--total:${leafCount};--n:0">
          <div class="book-shadow"></div>
          <div class="book-board"></div>
          <i class="book-edge l"></i><i class="book-edge r"></i>
          ${leavesHtml}
        </div>
      </div>
      <div class="book-controls">
        <button class="book-btn" type="button" data-dir="-1" aria-label="Halaman sebelumnya">←</button>
        <div class="book-progress">
          <span class="book-label" role="status" aria-live="polite"></span>
          <div class="book-dots">${labels.map((text, i) => `<button type="button" data-spread="${i}" aria-label="${esc(text)}"></button>`).join('')}</div>
          <p class="book-hint">KLIK HALAMAN · ATAU TEKAN ← →</p>
        </div>
        <button class="book-btn" type="button" data-dir="1" aria-label="Halaman berikutnya">→</button>
      </div>`;
    timeline.insertAdjacentElement('afterend', stage);
    experience.classList.add('has-book');

    const book = $('.book', stage);
    const tilt = $('.book-tilt', stage);
    const leaves = $$('.leaf', book);
    const prevBtn = $('[data-dir="-1"]', stage);
    const nextBtn = $('[data-dir="1"]', stage);
    const label = $('.book-label', stage);
    const dots = $$('[data-spread]', stage);

    let current = 0;
    let interacted = false;
    let flipTimers = [];
    const duration = () => (parseFloat(getComputedStyle(stage).getPropertyValue('--dur')) || 1) * 1000;
    const setVisible = (face, visible) => {
      face.inert = !visible;
      face.setAttribute('aria-hidden', String(!visible));
    };

    const updateUi = () => {
      book.dataset.open = current > 0 ? '1' : '0';
      book.style.setProperty('--n', current);
      prevBtn.disabled = current === 0;
      nextBtn.disabled = current === maxSpread;
      label.textContent = labels[current];
      dots.forEach((dot, i) => {
        dot.classList.toggle('is-active', i === current);
        dot.setAttribute('aria-current', String(i === current));
      });
      leaves.forEach((leaf, i) => {
        setVisible($('.face-front', leaf), i === current);
        setVisible($('.face-back', leaf), i === current - 1);
      });
    };

    // Turn pages one after another so jumps (table of contents, dots) cascade like real leaves.
    const flipTo = target => {
      target = Math.max(0, Math.min(maxSpread, target));
      if (target === current) return;
      const forward = target > current;
      current = target;
      flipTimers.forEach(window.clearTimeout);
      flipTimers = [];
      const pending = leaves
        .map((leaf, i) => ({ leaf, i }))
        .filter(({ leaf, i }) => leaf.classList.contains('is-flipped') !== (i < target));
      if (!forward) pending.reverse();
      const step = pending.length > 1 ? Math.min(130, 650 / pending.length) : 0;
      pending.forEach(({ leaf, i }, order) => {
        flipTimers.push(window.setTimeout(() => {
          leaf.classList.toggle('is-flipped', i < target);
          leaf.classList.add('is-turning');
          window.setTimeout(() => leaf.classList.remove('is-turning'), duration());
        }, order * step));
      });
      updateUi();
    };
    updateUi();

    // In the scroll-driven scene (desktop) every navigation is turned into a scroll; otherwise pages flip directly.
    let isPinned = () => false;
    let scrollToSpread = () => {};
    const goTo = target => (isPinned() ? scrollToSpread(target) : flipTo(target));

    let swiped = false;
    book.addEventListener('click', event => {
      if (swiped) return;
      const jump = event.target.closest('[data-go]');
      if (jump) { interacted = true; goTo(Number(jump.dataset.go)); return; }
      if (event.target.closest('button, a')) return;
      const leaf = event.target.closest('.leaf');
      if (!leaf) return;
      interacted = true;
      const i = Number(leaf.dataset.i);
      goTo(leaf.classList.contains('is-flipped') ? i : i + 1);
    });
    prevBtn.addEventListener('click', () => { interacted = true; goTo(current - 1); });
    nextBtn.addEventListener('click', () => { interacted = true; goTo(current + 1); });
    dots.forEach(dot => dot.addEventListener('click', () => { interacted = true; goTo(Number(dot.dataset.spread)); }));
    stage.addEventListener('keydown', event => {
      const target = { ArrowRight: current + 1, ArrowLeft: current - 1, Home: 0, End: maxSpread }[event.key];
      if (target === undefined) return;
      event.preventDefault();
      interacted = true;
      goTo(target);
    });

    // Swipe for touch screens (tablets).
    let startX = 0, startY = 0, tracking = false;
    book.addEventListener('pointerdown', event => {
      if (event.pointerType === 'mouse') return;
      startX = event.clientX; startY = event.clientY; tracking = true;
    });
    book.addEventListener('pointercancel', () => { tracking = false; });
    book.addEventListener('pointerup', event => {
      if (!tracking) return;
      tracking = false;
      const dx = event.clientX - startX, dy = event.clientY - startY;
      if (Math.abs(dx) > 50 && Math.abs(dx) > Math.abs(dy) * 1.5) {
        swiped = true;
        interacted = true;
        goTo(current + (dx < 0 ? 1 : -1));
        window.setTimeout(() => { swiped = false; }, 80);
      }
    });

    // The whole book leans gently towards the cursor.
    if (!reduceMotion && window.matchMedia('(hover: hover)').matches) {
      stage.addEventListener('pointermove', event => {
        if (event.pointerType !== 'mouse') return;
        const rect = stage.getBoundingClientRect();
        const nx = (event.clientX - rect.left) / rect.width - 0.5;
        const ny = (event.clientY - rect.top) / rect.height - 0.5;
        tilt.style.setProperty('--tx', (nx * 8).toFixed(2));
        tilt.style.setProperty('--ty', (ny * -5).toFixed(2));
      });
      stage.addEventListener('pointerleave', () => {
        tilt.style.setProperty('--tx', 0);
        tilt.style.setProperty('--ty', 0);
      });
    }

    // Open the cover by itself the first time the book scrolls into view.
    if ('IntersectionObserver' in window) {
      const openObserver = new IntersectionObserver(([entry]) => {
        if (!entry.isIntersecting) return;
        openObserver.disconnect();
        window.setTimeout(() => { if (!interacted && current === 0 && !isPinned()) flipTo(1); }, 900);
      }, { threshold: 0.5 });
      openObserver.observe(stage);
    }

    // Mobile: a single-page book (one page at a time) for touch screens.
    const pageLabels = ['Sampul', 'Daftar isi', 'Prakata', ...entries.flatMap(entry => {
      const text = `${entry.count} / ${pad(total)} — ${entry.title}`;
      return [text, text];
    })];
    const lastPage = faces.length - 1;
    const mstage = document.createElement('div');
    mstage.className = 'mbook-stage';
    mstage.innerHTML = `
      <div class="mbook-tilt">
        <div class="mbook" tabindex="0" role="group" aria-roledescription="buku" aria-label="Buku pengalaman kerja" style="--total:${faces.length};--n:0">
          <div class="mbook-board"></div>
          <i class="book-edge r"></i>
          ${faces.map((face, i) => `<div class="mleaf${i === lastPage ? ' is-last' : ''}" data-i="${i}" style="--i:${i}"><div class="face face-front ${face.cls}">${face.html(i + 1)}</div><div class="face face-back face-blank"></div></div>`).join('')}
        </div>
      </div>
      <div class="book-controls mbook-controls">
        <button class="book-btn" type="button" data-dir="-1" aria-label="Halaman sebelumnya">←</button>
        <div class="book-progress">
          <span class="book-label" role="status" aria-live="polite"></span>
          <div class="mbook-bar" aria-hidden="true"><i></i></div>
          <p class="book-hint">GESER ATAU KETUK HALAMAN</p>
        </div>
        <button class="book-btn" type="button" data-dir="1" aria-label="Halaman berikutnya">→</button>
      </div>`;
    stage.insertAdjacentElement('afterend', mstage);

    const mbook = $('.mbook', mstage);
    const mleaves = $$('.mleaf', mbook);
    const mprev = $('[data-dir="-1"]', mstage);
    const mnext = $('[data-dir="1"]', mstage);
    const mlabel = $('.book-label', mstage);
    const mbar = $('.mbook-bar i', mstage);
    let mcur = 0;
    let minteracted = false;
    let mtimers = [];

    const mupdate = () => {
      mbook.style.setProperty('--n', mcur);
      mprev.disabled = mcur === 0;
      mnext.disabled = mcur === lastPage;
      mlabel.textContent = `${pageLabels[mcur]} · hal. ${mcur + 1}/${faces.length}`;
      mbar.style.transform = `scaleX(${(mcur + 1) / faces.length})`;
      mleaves.forEach((leaf, i) => setVisible($('.face-front', leaf), i === mcur));
    };

    const mflip = target => {
      target = Math.max(0, Math.min(lastPage, target));
      if (target === mcur) return;
      const forward = target > mcur;
      mcur = target;
      mtimers.forEach(window.clearTimeout);
      mtimers = [];
      const pending = mleaves
        .map((leaf, i) => ({ leaf, i }))
        .filter(({ leaf, i }) => leaf.classList.contains('is-flipped') !== (i < target));
      if (!forward) pending.reverse();
      const step = pending.length > 1 ? Math.min(110, 600 / pending.length) : 0;
      pending.forEach(({ leaf, i }, order) => {
        mtimers.push(window.setTimeout(() => {
          leaf.classList.toggle('is-flipped', i < target);
          leaf.classList.add('is-turning');
          window.setTimeout(() => leaf.classList.remove('is-turning'), 900);
        }, order * step));
      });
      mupdate();
    };
    mupdate();

    // On phones the scroll drives the pages too (see the scene below); otherwise pages flip directly.
    let isMobilePinned = () => false;
    let mscrollTo = () => {};
    const mgo = target => (isMobilePinned() ? mscrollTo(target) : mflip(target));

    let mSwiped = false, msx = 0, msy = 0, mtracking = false;
    mbook.addEventListener('pointerdown', event => { msx = event.clientX; msy = event.clientY; mtracking = true; });
    mbook.addEventListener('pointercancel', () => { mtracking = false; });
    mbook.addEventListener('pointerup', event => {
      if (!mtracking) return;
      mtracking = false;
      const dx = event.clientX - msx, dy = event.clientY - msy;
      if (Math.abs(dx) > 45 && Math.abs(dx) > Math.abs(dy) * 1.4) {
        mSwiped = true;
        minteracted = true;
        mgo(mcur + (dx < 0 ? 1 : -1));
        window.setTimeout(() => { mSwiped = false; }, 80);
      }
    });
    mbook.addEventListener('click', event => {
      if (mSwiped) return;
      const jump = event.target.closest('[data-go]');
      if (jump) {
        minteracted = true;
        const spread = Number(jump.dataset.go);
        mgo(spread <= 1 ? spread : spread * 2 - 1);
        return;
      }
      if (event.target.closest('button, a')) return;
      minteracted = true;
      const rect = mbook.getBoundingClientRect();
      mgo(mcur + (event.clientX - rect.left < rect.width * 0.3 ? -1 : 1));
    });
    mprev.addEventListener('click', () => { minteracted = true; mgo(mcur - 1); });
    mnext.addEventListener('click', () => { minteracted = true; mgo(mcur + 1); });
    mstage.addEventListener('keydown', event => {
      const target = { ArrowRight: mcur + 1, ArrowLeft: mcur - 1, Home: 0, End: lastPage }[event.key];
      if (target === undefined) return;
      event.preventDefault();
      minteracted = true;
      mgo(target);
    });
    if ('IntersectionObserver' in window) {
      const mOpenObserver = new IntersectionObserver(([entry]) => {
        if (!entry.isIntersecting) return;
        mOpenObserver.disconnect();
        window.setTimeout(() => { if (!minteracted && mcur === 0 && !isMobilePinned()) mflip(1); }, 900);
      }, { threshold: 0.5 });
      mOpenObserver.observe(mstage);
    }

    // Scroll-driven scene (desktop): the page stays put while scrolling turns the pages of the book.
    const container = experience.querySelector(':scope > .container');
    const sectionHeading = container && $('.section-heading', container);
    if (container && sectionHeading && !reduceMotion) {
      const scene = document.createElement('div');
      scene.className = 'exp-scene';
      scene.style.setProperty('--steps', maxSpread);
      scene.style.setProperty('--msteps', lastPage);
      const sticky = document.createElement('div');
      sticky.className = 'exp-sticky';
      const fit = document.createElement('div');
      fit.className = 'exp-fit';
      timeline.insertAdjacentElement('beforebegin', scene);
      scene.append(sticky);
      sticky.append(fit);
      fit.append(sectionHeading, stage, mstage);
      experience.classList.add('has-pin');

      const pinQuery = window.matchMedia('(min-width: 861px) and (min-height: 560px)');
      isPinned = () => pinQuery.matches;
      const mobilePinQuery = window.matchMedia('(max-width: 860px) and (min-height: 520px)');
      isMobilePinned = () => mobilePinQuery.matches;
      const range = () => scene.offsetHeight - window.innerHeight;
      scrollToSpread = index => {
        const top = scene.getBoundingClientRect().top + window.scrollY;
        window.scrollTo({ top: top + ((Math.max(0, Math.min(maxSpread, index)) + 0.5) / (maxSpread + 1)) * range(), behavior: 'smooth' });
      };

      mscrollTo = index => {
        const top = scene.getBoundingClientRect().top + window.scrollY;
        window.scrollTo({ top: top + ((Math.max(0, Math.min(lastPage, index)) + 0.5) / (lastPage + 1)) * range(), behavior: 'smooth' });
      };

      let sceneTicking = false;
      const syncScene = () => {
        sceneTicking = false;
        const desktop = isPinned(), phone = isMobilePinned();
        if (!desktop && !phone) return;
        const total = range();
        if (total <= 0) return;
        const progress = Math.min(1, Math.max(0, -scene.getBoundingClientRect().top / total));
        if (desktop) flipTo(Math.min(maxSpread, Math.floor(progress * (maxSpread + 1))));
        else mflip(Math.min(lastPage, Math.floor(progress * (lastPage + 1))));
      };
      window.addEventListener('scroll', () => {
        if (sceneTicking) return;
        sceneTicking = true;
        window.requestAnimationFrame(syncScene);
      }, { passive: true });

      // Scale the scene down on short screens so heading and book always fit in one view.
      const fitScene = () => {
        fit.style.zoom = '';
        if (!(isPinned() || isMobilePinned()) || !('zoom' in document.body.style)) return;
        const available = window.innerHeight - 92;
        const natural = fit.offsetHeight;
        if (natural > available) fit.style.zoom = String(Math.max(0.6, available / natural));
      };
      const hint = $('.book-hint', stage);
      const phoneHint = $('.book-hint', mstage);
      const refreshMode = () => {
        if (hint) hint.textContent = isPinned() ? 'GULIR UNTUK MEMBALIK HALAMAN' : 'KLIK HALAMAN · ATAU TEKAN ← →';
        if (phoneHint) phoneHint.textContent = isMobilePinned() ? 'GULIR UNTUK MEMBALIK HALAMAN' : 'GESER ATAU KETUK HALAMAN';
        fitScene();
        syncScene();
      };
      window.addEventListener('resize', refreshMode);
      window.addEventListener('load', fitScene);
      document.fonts?.ready.then(fitScene);
      if (pinQuery.addEventListener) { pinQuery.addEventListener('change', refreshMode); mobilePinQuery.addEventListener('change', refreshMode); }
      refreshMode();
    }
  }

  // Reveal content as it enters the viewport.
  const revealTargets = $$('.section-label, .book-stage, .mbook-stage, .intro-content > *, .timeline-item, .pi-item, .pi-preview, .skill-group, .cert-row, .contact-main > *, .contact-description, .contact-links > *');
  if ('IntersectionObserver' in window && !reduceMotion) {
    revealTargets.forEach((element, index) => {
      element.classList.add('reveal');
      element.style.transitionDelay = `${(index % 4) * 75}ms`;
    });
    const observer = new IntersectionObserver(entries => {
      entries.forEach(entry => {
        if (entry.isIntersecting) {
          entry.target.classList.add('is-visible');
          const el = entry.target;
          window.setTimeout(() => { el.classList.remove('reveal', 'is-visible'); el.style.transitionDelay = ''; }, 1000);
          observer.unobserve(entry.target);
        }
      });
    }, { threshold: 0.12, rootMargin: '0px 0px -35px 0px' });
    revealTargets.forEach(element => observer.observe(element));
  }

  // Active navigation item based on the visible section.
  const sections = $$('main > .hero, main section[id], footer[id]');
  if ('IntersectionObserver' in window) {
    const sectionObserver = new IntersectionObserver(entries => {
      entries.forEach(entry => {
        if (!entry.isIntersecting) return;
        $$('#navLinks a').forEach(link => {
          link.classList.toggle('active', link.getAttribute('href') === `#${entry.target.id}`);
        });
      });
    }, { rootMargin: '-35% 0px -55% 0px' });
    sections.forEach(section => sectionObserver.observe(section));
  }

  // Hero portrait: layered 3D that leans towards the cursor.
  const heroVisual = $('.hero-visual');
  const heroSection = $('.hero');
  if (heroVisual && heroSection && !reduceMotion && window.matchMedia('(hover: hover)').matches) {
    heroSection.addEventListener('pointermove', event => {
      if (event.pointerType !== 'mouse') return;
      const rect = heroSection.getBoundingClientRect();
      const nx = (event.clientX - rect.left) / rect.width - 0.5;
      const ny = (event.clientY - rect.top) / rect.height - 0.5;
      heroVisual.style.setProperty('--tx', (nx * 18).toFixed(2));
      heroVisual.style.setProperty('--ty', (ny * -12).toFixed(2));
    });
    heroSection.addEventListener('pointerleave', () => {
      heroVisual.style.setProperty('--tx', 0);
      heroVisual.style.setProperty('--ty', 0);
    });
  } else if (heroVisual && !reduceMotion && 'IntersectionObserver' in window) {
    // Touch screens have no cursor: the portrait sways on its own while it is on screen.
    let visible = false, running = false;
    const startedAt = performance.now();
    const sway = now => {
      if (!visible) { running = false; return; }
      const t = (now - startedAt) / 1000;
      heroVisual.style.setProperty('--tx', (Math.sin(t * 0.9) * 7).toFixed(2));
      heroVisual.style.setProperty('--ty', (Math.cos(t * 0.7) * 4).toFixed(2));
      window.requestAnimationFrame(sway);
    };
    new IntersectionObserver(([entry]) => {
      visible = entry.isIntersecting;
      if (visible && !running) { running = true; window.requestAnimationFrame(sway); }
    }, { threshold: 0.1 }).observe(heroVisual);
  }

  // Projects: editorial index with one shared preview.
  const pindex = $('#pindex');
  if (pindex) {
    const list = $('.pi-list', pindex);
    const items = $$('.pi-item', pindex);
    const slides = $$('.pi-slide', pindex);
    const stage = $('.pi-stage', pindex);
    let open = 0, last = 0;
    const show = index => slides.forEach((slide, k) => {
      slide.classList.toggle('is-active', k === index);
      if (!slide.hasAttribute('data-decor')) slide.setAttribute('aria-hidden', String(k !== index));
    });
    const setOpen = index => {
      open = index;
      if (index >= 0) last = index;
      items.forEach((item, k) => {
        const on = k === index;
        item.classList.toggle('is-open', on);
        $('.pi-head', item).setAttribute('aria-expanded', String(on));
        $('.pi-panel', item).inert = !on;
      });
      show(index >= 0 ? index : last);
    };
    items.forEach((item, i) => {
      const head = $('.pi-head', item);
      head.addEventListener('click', () => setOpen(open === i ? -1 : i));
      head.addEventListener('focus', () => show(i));
      head.addEventListener('pointerenter', event => {
        if (event.pointerType !== 'mouse') return;
        list.classList.add('has-hover');
        item.classList.add('is-hover');
        show(i);
      });
      head.addEventListener('pointerleave', () => {
        list.classList.remove('has-hover');
        item.classList.remove('is-hover');
        show(open >= 0 ? open : last);
      });
    });
    list.addEventListener('focusout', event => { if (!list.contains(event.relatedTarget)) show(open >= 0 ? open : last); });
    setOpen(0);

    // The preview leans gently towards the cursor.
    const preview = $('.pi-preview', pindex);
    if (!reduceMotion && window.matchMedia('(hover: hover)').matches) {
      preview.addEventListener('pointermove', event => {
        if (event.pointerType !== 'mouse') return;
        const rect = preview.getBoundingClientRect();
        const nx = (event.clientX - rect.left) / rect.width - 0.5;
        const ny = (event.clientY - rect.top) / rect.height - 0.5;
        stage.style.setProperty('--ry', (-4 + nx * 14).toFixed(2) + 'deg');
        stage.style.setProperty('--rx', (2 + ny * -10).toFixed(2) + 'deg');
      });
      preview.addEventListener('pointerleave', () => {
        stage.style.removeProperty('--ry');
        stage.style.removeProperty('--rx');
      });
    }
  }

  // Education & certificates: holographic cards, plus a scroll-driven 3D stack for the certificates.
  const eduSection = $('#pendidikan');
  if (eduSection && !reduceMotion) {
    const escapeHtml = text => String(text).replace(/[&<>"']/g, ch => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[ch]));
    const clamp01 = value => Math.min(1, Math.max(0, value));
    const hasHover = window.matchMedia('(hover: hover)').matches;

    // 1) Education cards: tilt towards the cursor with a foil sheen on top.
    $$('.education-card', eduSection).forEach(card => {
      const layer = document.createElement('span');
      layer.className = 'holo-layer';
      layer.setAttribute('aria-hidden', 'true');
      card.append(layer);
      if (!hasHover) return;
      card.addEventListener('pointermove', event => {
        if (event.pointerType !== 'mouse') return;
        const rect = card.getBoundingClientRect();
        const x = (event.clientX - rect.left) / rect.width;
        const y = (event.clientY - rect.top) / rect.height;
        card.style.setProperty('--mx', x.toFixed(3));
        card.style.setProperty('--my', y.toFixed(3));
        card.style.setProperty('--ry', ((x - 0.5) * 12).toFixed(2) + 'deg');
        card.style.setProperty('--rx', ((0.5 - y) * 9).toFixed(2) + 'deg');
        card.style.setProperty('--px', ((x - 0.5) * 16).toFixed(1) + 'px');
        card.style.setProperty('--py', ((y - 0.5) * 16).toFixed(1) + 'px');
      });
      card.addEventListener('pointerleave', () => ['--mx', '--my', '--rx', '--ry', '--px', '--py'].forEach(name => card.style.removeProperty(name)));
    });

    // 2) Certificates: a stack of cards that is pulled apart while scrolling.
    const certList = $('.cert-list', eduSection);
    const rows = certList ? $$('.cert-row', certList) : [];
    if (rows.length) {
      const certs = rows.map(row => ({
        no: $('span', row).textContent.trim(),
        title: [...$('p', row).childNodes].filter(node => node.nodeType === 3).map(node => node.textContent).join('').trim(),
        issuer: $('small', row).textContent.trim(),
        date: $('time', row).textContent.trim()
      }));
      const count = certs.length;
      const pad2 = value => String(value).padStart(2, '0');
      const badge = issuer => {
        if (/angga/i.test(issuer)) return 'BWA';
        if (/udemy/i.test(issuer)) return 'U';
        if (/karier|prakerja/i.test(issuer)) return 'KM';
        return issuer.split(/\W+/).filter(Boolean).slice(0, 2).map(word => word[0]).join('').toUpperCase();
      };

      const scene = document.createElement('div');
      scene.className = 'cdeck-scene';
      scene.setAttribute('aria-hidden', 'true');
      scene.style.setProperty('--steps', (count - 1) + 0.4);
      scene.innerHTML = `
        <div class="cdeck-sticky">
          <div class="cdeck">
            <aside class="cdeck-side">
              <p class="cdeck-label">SERTIFIKASI &amp; PELATIHAN</p>
              <p class="cdeck-count"><b>01</b><span>/ ${pad2(count)}</span></p>
              <ol class="cdeck-rail">
                ${certs.map((cert, i) => `<li data-i="${i}"><button type="button" tabindex="-1"><time>${escapeHtml(cert.date)}</time><span>${escapeHtml(cert.title)}</span></button></li>`).join('')}
              </ol>
            </aside>
            <div class="cdeck-stage">
              ${certs.map((cert, i) => `
                <article class="ccard" data-i="${i}">
                  <div class="ccard-face">
                    <div class="ccard-top"><span class="ccard-badge">${escapeHtml(badge(cert.issuer))}</span><span class="ccard-issuer">${escapeHtml(cert.issuer)}</span><span class="ccard-no">${pad2(i + 1)} / ${pad2(count)}</span></div>
                    <h3 class="ccard-title">${escapeHtml(cert.title)}</h3>
                    <div class="ccard-bottom"><span class="ccard-date">${escapeHtml(cert.date)}</span><span class="ccard-seal"></span></div>
                    <span class="ccard-dim"></span><span class="holo-layer"></span>
                  </div>
                </article>`).join('')}
            </div>
          </div>
        </div>`;
      certList.insertAdjacentElement('afterend', scene);
      eduSection.classList.add('has-deck');

      const stage = $('.cdeck-stage', scene);
      const cards = $$('.ccard', scene);
      const railItems = $$('.cdeck-rail li', scene);
      const counter = $('.cdeck-count b', scene);

      const range = () => scene.offsetHeight - window.innerHeight;
      const readTarget = () => {
        const total = range();
        const progress = total > 0 ? clamp01(-scene.getBoundingClientRect().top / total) : 0;
        return clamp01((progress - 0.07) / 0.86) * (count - 1);
      };
      const scrollToCard = index => {
        const top = scene.getBoundingClientRect().top + window.scrollY;
        window.scrollTo({ top: top + (0.07 + 0.86 * (index / (count - 1))) * range(), behavior: 'smooth' });
      };
      railItems.forEach((item, i) => item.addEventListener('click', () => scrollToCard(i)));

      const place = pos => {
        const front = Math.round(pos);
        cards.forEach((card, i) => {
          const r = i - pos;
          let transform, opacity, dim = 0;
          if (r <= -1) {
            transform = 'translateY(-125%) rotate(-8deg) scale(1.06)';
            opacity = 0;
          } else if (r < 0) {
            const t = -r;
            transform = `translateY(${(-t * 125).toFixed(1)}%) rotate(${(-t * 8).toFixed(2)}deg) scale(${(1 + t * 0.06).toFixed(3)})`;
            opacity = Math.max(0, 1 - t * 1.15);
          } else {
            const k = Math.min(r, 4.5);
            const lean = (i % 2 ? 1 : -1) * Math.min(k, 2) * 0.55;
            transform = `translateY(${(-k * 34).toFixed(1)}px) scale(${(1 - k * 0.055).toFixed(3)}) rotate(${lean.toFixed(2)}deg)`;
            opacity = Math.max(0, 1 - Math.max(0, k - 2.4) * 0.45);
            dim = Math.min(0.55, k * 0.14);
          }
          card.style.transform = transform;
          card.style.opacity = opacity.toFixed(3);
          card.style.zIndex = String(count - i);
          card.style.setProperty('--dim', dim.toFixed(3));
          card.classList.toggle('is-front', i === front);
        });
        railItems.forEach((item, i) => {
          item.classList.toggle('is-active', i === front);
          item.classList.toggle('is-done', i < front);
        });
        counter.textContent = pad2(front + 1);
        scene.style.setProperty('--fill', (pos / (count - 1)).toFixed(3));
      };

      // Pointer: the whole stack leans and the foil follows. Without a pointer it shimmers on its own.
      let pointerAt = -9999;
      const lean = event => {
        if (event.pointerType && event.pointerType !== 'mouse') return;
        const rect = stage.getBoundingClientRect();
        const x = clamp01((event.clientX - rect.left) / rect.width);
        const y = clamp01((event.clientY - rect.top) / rect.height);
        pointerAt = performance.now();
        stage.style.setProperty('--mx', x.toFixed(3));
        stage.style.setProperty('--my', y.toFixed(3));
        stage.style.setProperty('--ry', ((x - 0.5) * 14).toFixed(2) + 'deg');
        stage.style.setProperty('--rx', ((0.5 - y) * 10).toFixed(2) + 'deg');
      };
      if (hasHover) {
        scene.addEventListener('pointermove', lean);
        scene.addEventListener('pointerleave', () => { pointerAt = -9999; });
      }

      let pos = readTarget(), visible = false, frame = 0;
      const loop = now => {
        frame = 0;
        const target = readTarget();
        pos += (target - pos) * 0.14;
        if (Math.abs(target - pos) < 0.001) pos = target;
        place(pos);
        if (now - pointerAt > 1600) {
          stage.style.setProperty('--mx', (0.5 + Math.sin(now / 1500) * 0.34).toFixed(3));
          stage.style.setProperty('--my', (0.42 + Math.cos(now / 1900) * 0.26).toFixed(3));
          stage.style.setProperty('--ry', (Math.sin(now / 2300) * 3).toFixed(2) + 'deg');
          stage.style.setProperty('--rx', (Math.cos(now / 2700) * 2).toFixed(2) + 'deg');
        }
        if (visible) frame = window.requestAnimationFrame(loop);
      };
      place(pos);
      if ('IntersectionObserver' in window) {
        new IntersectionObserver(([entry]) => {
          visible = entry.isIntersecting;
          if (visible && !frame) frame = window.requestAnimationFrame(loop);
        }, { threshold: 0 }).observe(scene);
      } else {
        window.addEventListener('scroll', () => { if (!frame) frame = window.requestAnimationFrame(loop); }, { passive: true });
      }
    }
  }

  // Skills: an orbit of icons (one ring per group) and a "where was this used" line taken from the CV.
  const skillGroups = $$('.skill-group');
  if (skillGroups.length) {
    const orbitBox = $('.skill-orbit');
    let setRing = () => {};

    skillGroups.forEach((group, k) => {
      const line = $('.skill-proof', group);
      const base = line ? (line.dataset.default || '') : '';
      const reset = () => { if (line) line.textContent = base; };
      if (line) {
        $$('.skill[data-proof]', group).forEach(chip => {
          const show = () => {
            line.textContent = '';
            const label = document.createElement('b');
            label.textContent = 'Dipakai di: ';
            line.append(label, document.createTextNode(chip.dataset.proof));
          };
          chip.addEventListener('pointerenter', event => { if (event.pointerType === 'mouse') show(); });
          chip.addEventListener('pointerleave', event => { if (event.pointerType === 'mouse') reset(); });
          chip.addEventListener('focus', show);
          chip.addEventListener('blur', reset);
          chip.addEventListener('click', show);
        });
      }
      group.addEventListener('pointerenter', event => { if (event.pointerType === 'mouse') setRing(k); });
      group.addEventListener('pointerleave', event => { if (event.pointerType === 'mouse') setRing(-1); });
      group.addEventListener('focusin', () => setRing(k));
      group.addEventListener('focusout', () => setRing(-1));
    });

    if (orbitBox) {
      const NS = 'http://www.w3.org/2000/svg';
      const radii = [0.2, 0.285, 0.37, 0.455];
      const speeds = [0.5, -0.38, 0.3, -0.24];
      const rings = skillGroups.map(group => $$('.skill', group));
      const svg = document.createElementNS(NS, 'svg');
      svg.setAttribute('class', 'so-rings');
      const ellipses = rings.map(() => svg.appendChild(document.createElementNS(NS, 'ellipse')));
      orbitBox.append(svg);
      const core = document.createElement('div');
      core.className = 'so-core';
      core.textContent = '</>';
      orbitBox.append(core);
      const nodes = rings.map((chips, k) => chips.map((chip, j) => {
        const node = document.createElement('div');
        node.className = 'so-node';
        node.style.setProperty('--c', chip.style.getPropertyValue('--c'));
        node.title = chip.textContent.trim();
        node.innerHTML = $('.ico', chip).innerHTML;
        node.addEventListener('pointerenter', event => { if (event.pointerType === 'mouse') setRing(k); });
        node.addEventListener('pointerleave', event => { if (event.pointerType === 'mouse') setRing(-1); });
        orbitBox.append(node);
        return { node, offset: (j / chips.length) * Math.PI * 2 + k * 0.9 };
      }));

      let width = 0, height = 0, active = -1;
      const radius = k => width * (radii[k] !== undefined ? radii[k] : 0.2 + k * 0.085);
      const layout = () => {
        width = orbitBox.clientWidth;
        height = orbitBox.clientHeight;
        ellipses.forEach((ellipse, k) => {
          ellipse.setAttribute('cx', width / 2);
          ellipse.setAttribute('cy', height / 2);
          ellipse.setAttribute('rx', radius(k));
          ellipse.setAttribute('ry', radius(k) * 0.46);
        });
      };
      setRing = k => {
        active = k;
        ellipses.forEach((ellipse, i) => ellipse.classList.toggle('is-on', i === k));
        nodes.forEach((ring, i) => ring.forEach(({ node }) => node.classList.toggle('is-on', i === k)));
      };

      const angle = rings.map(() => 0);
      const slow = rings.map(() => 1);
      let last = performance.now(), running = false, frame = 0;
      const draw = now => {
        frame = 0;
        const dt = Math.min(0.05, (now - last) / 1000);
        last = now;
        nodes.forEach((ring, k) => {
          const goal = active === -1 ? 1 : (active === k ? 0.12 : 0.6);
          slow[k] += (goal - slow[k]) * Math.min(1, dt * 4);
          if (!reduceMotion) angle[k] += (speeds[k] || 0.2) * slow[k] * dt;
          const rx = radius(k), ry = rx * 0.46;
          ring.forEach(({ node, offset }) => {
            const a = angle[k] + offset;
            const depth = (Math.sin(a) + 1) / 2;
            const x = width / 2 + Math.cos(a) * rx;
            const y = height / 2 + Math.sin(a) * ry;
            node.style.transform = `translate(${(x - 21).toFixed(1)}px, ${(y - 21).toFixed(1)}px) scale(${(0.72 + 0.4 * depth).toFixed(3)})`;
            node.style.opacity = (0.45 + 0.55 * depth).toFixed(3);
            node.style.zIndex = String(Math.round(depth * 10));
          });
        });
        if (running && !reduceMotion) frame = window.requestAnimationFrame(draw);
      };
      layout();
      draw(performance.now());
      if ('ResizeObserver' in window) new ResizeObserver(() => { layout(); window.cancelAnimationFrame(frame); draw(performance.now()); }).observe(orbitBox);
      if ('IntersectionObserver' in window && !reduceMotion) {
        new IntersectionObserver(([entry]) => {
          running = entry.isIntersecting;
          if (running && !frame) { last = performance.now(); frame = window.requestAnimationFrame(draw); }
        }).observe(orbitBox);
      }
    }
  }

  // Skill chips: lean towards the cursor.
  if (!reduceMotion && window.matchMedia('(hover: hover)').matches) {
    $$('.skill').forEach(chip => {
      chip.addEventListener('pointermove', event => {
        if (event.pointerType !== 'mouse') return;
        const rect = chip.getBoundingClientRect();
        chip.style.setProperty('--ry', (((event.clientX - rect.left) / rect.width - 0.5) * 18).toFixed(1) + 'deg');
        chip.style.setProperty('--rx', ((0.5 - (event.clientY - rect.top) / rect.height) * 14).toFixed(1) + 'deg');
      });
      chip.addEventListener('pointerleave', () => { chip.style.removeProperty('--rx'); chip.style.removeProperty('--ry'); });
    });
  }

  // Education: a 3D road. Scrolling walks the visitor through one gate per stop.
  const road = $('.road');
  if (road && !reduceMotion) {
    const stops = $$('.road-stops li', road);
    const gates = $$('.gate', road);
    const buttons = $$('.road-nav button', road);
    const floor = $('.road-floor', road);
    const lastStop = stops.length - 1;
    road.classList.add('is-3d');
    const range = () => road.offsetHeight - window.innerHeight;
    let queued = false;
    const draw = () => {
      queued = false;
      const total = range();
      const progress = total > 0 ? Math.min(1, Math.max(0, -road.getBoundingClientRect().top / total)) : 0;
      const pos = progress * lastStop;
      const active = Math.round(pos);
      gates.forEach((gate, i) => {
        const d = i - pos;
        const scale = d >= 0 ? 1 / (1 + d * 1.3) : 1 - d * 1.6;
        gate.style.transform = `translate(-50%, -100%) scale(${scale.toFixed(3)})`;
        gate.style.opacity = (d >= 0 ? 1 - d * 0.32 : Math.max(0, 1 + d * 1.8)).toFixed(3);
        // The gate's foot moves down the road as it gets closer.
        gate.style.top = `${(44 + 50 * Math.min(1.3, scale)).toFixed(2)}%`;
        gate.style.zIndex = String(10 - i);
        gate.classList.toggle('is-near', i === active);
      });
      floor.style.setProperty('--run', `${(pos * 240).toFixed(0)}px`);
      stops.forEach((stop, i) => {
        stop.classList.toggle('is-on', i === active);
        const link = $('a', stop);
        if (link) link.tabIndex = i === active ? 0 : -1;
      });
      buttons.forEach((button, i) => button.setAttribute('aria-current', String(i === active)));
    };
    const queue = () => { if (!queued) { queued = true; window.requestAnimationFrame(draw); } };
    buttons.forEach((button, i) => button.addEventListener('click', () => {
      const top = road.getBoundingClientRect().top + window.scrollY;
      window.scrollTo({ top: top + (i / lastStop) * range(), behavior: 'smooth' });
    }));
    window.addEventListener('scroll', queue, { passive: true });
    window.addEventListener('resize', queue);
    draw();
  }

  // Contact: the rings "land" when the closing section comes into view.
  const landing = $('#landing');
  if (landing && !reduceMotion && 'IntersectionObserver' in window) {
    landing.classList.add('is-waiting');
    new IntersectionObserver(([entry]) => landing.classList.toggle('is-waiting', !entry.isIntersecting), { threshold: 0.35 }).observe(landing);
  }

  // Footer year.
  const year = $('#year');
  if (year) year.textContent = new Date().getFullYear();
})();