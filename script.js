(function () {
  'use strict';

  var EMAIL = 'harshalborse202@gmail.com';
  var doc = document;
  var root = doc.documentElement;
  var reducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  var finePointer = window.matchMedia('(pointer: fine) and (hover: hover)').matches;
  var hasGsap = typeof window.gsap !== 'undefined' && typeof window.ScrollTrigger !== 'undefined';

  function qs(sel, parent) { return (parent || doc).querySelector(sel); }
  function qsa(sel, parent) { return Array.prototype.slice.call((parent || doc).querySelectorAll(sel)); }

  var POSTS = {
    medikiosk: {
      meta: 'Draft · Dec 2026 · 5 min read',
      title: 'How I built MediKiosk after a field visit to a government hospital OPD',
      lead: 'Outline for a write-up on building a clinical intake and pre-consultation tool around real OPD constraints.',
      sections: [
        ['1. Observing the OPD bottleneck in Kopargaon', [
          'OPD consultations typically last 2–5 minutes, leaving doctors without structured patient history.',
          'Patients arrive with paper prescriptions and lab slips in different formats.'
        ]],
        ['2. Designing voice and touch intake', [
          'Supporting Hindi, English, and regional languages via Google Speech.',
          'Keeping the PWA interface simple enough for kiosk use on low-bandwidth connections.'
        ]],
        ['3. Adaptive interview and red-flag detection', [
          'Using the Gemini API to ask targeted follow-up questions instead of a static form.',
          'Flagging urgent symptoms such as chest pain and stroke signs immediately.'
        ]],
        ['4. Prescription OCR and DPDP-aligned consent', [
          'Extracting past prescriptions and lab reports into a chronological timeline and one-page doctor summary.',
          'Handling patient consent upfront in line with DPDP Act principles.'
        ]]
      ]
    },
    sarthi: {
      meta: 'Draft · Dec 2026 · 4 min read',
      title: 'Building an explainable eligibility engine for government schemes',
      lead: 'Outline for a post on making welfare and scholarship discovery transparent in Sarthi AI.',
      sections: [
        ['1. Why people miss schemes they qualify for', [
          'Eligibility criteria are scattered across central and state portals.',
          'Opaque yes/no tools do not tell users what rule they failed.'
        ]],
        ['2. Matching structured user profiles', [
          'Filtering central and state schemes by age, state, income, category, and education.',
          'Combining deterministic checks with Gemini-assisted reasoning.'
        ]],
        ['3. Explainable AI and "Why Not Eligible?"', [
          'Showing step-by-step reasoning and confidence scores for each match.',
          'Surfacing exact unmet conditions in a "Why Not Eligible?" breakdown.'
        ]],
        ['4. Document readiness and scam detection', [
          'Providing an actionable document checklist before applying.',
          'Flagging misleading or fraudulent scheme ads.'
        ]]
      ]
    },
    pcos: {
      meta: 'Draft · Dec 2026 · 4 min read',
      title: 'What I learned training a PCOS risk-prediction model on public datasets',
      lead: 'Outline covering preprocessing, feature selection, and model evaluation for rural health screening.',
      sections: [
        ['1. Context: early screening before teleconsultation', [
          'Rural women often lack timely access to specialists for PCOS/PCOD screening.',
          'Goal: flag risk early and route cases to remote teleconsultation.'
        ]],
        ['2. Data cleaning and preprocessing', [
          'Handling missing clinical fields, noisy entries, and inconsistent feature scales in public medical datasets.',
          'Preventing leakage before splitting train and evaluation sets.'
        ]],
        ['3. Feature selection and model evaluation', [
          'Selecting clinically relevant predictors and comparing scikit-learn baselines.',
          'Evaluating precision-recall tradeoffs rather than relying on raw accuracy alone.'
        ]],
        ['4. Serving the model behind FastAPI and React', [
          'Exposing clean prediction endpoints with FastAPI for the teleconsultation workflow.'
        ]]
      ]
    }
  };

  // Theme toggle (syncs sticky header + hero panel buttons)
  var themeBtns = qsa('.theme-toggle-btn');
  var metaTheme = qs('meta[name="theme-color"]');
  function applyTheme(t) {
    root.setAttribute('data-theme', t);
    themeBtns.forEach(function (b) { b.setAttribute('aria-pressed', String(t === 'dark')); });
    if (metaTheme) metaTheme.setAttribute('content', t === 'dark' ? '#0E1319' : '#F5F1EB');
  }
  applyTheme(root.getAttribute('data-theme') || 'light');
  themeBtns.forEach(function (btn) {
    btn.addEventListener('click', function () {
      var next = root.getAttribute('data-theme') === 'dark' ? 'light' : 'dark';
      applyTheme(next);
      try { localStorage.setItem('theme', next); } catch (e) { }
    });
  });

  // Reveal sticky top bar after scrolling past hero on desktop
  var siteHeader = qs('#site-header');
  function updateHeaderVisibility() {
    if (!siteHeader) return;
    siteHeader.classList.toggle('is-visible', window.scrollY > 360);
  }
  updateHeaderVisibility();

  // Mobile nav
  var menuToggle = qs('#menu-toggle');
  var primaryNav = qs('#primary-nav');
  function closeMenu() {
    if (!menuToggle || !primaryNav) return;
    primaryNav.classList.remove('is-open');
    menuToggle.setAttribute('aria-expanded', 'false');
    menuToggle.setAttribute('aria-label', 'Open navigation menu');
  }
  if (menuToggle && primaryNav) {
    menuToggle.addEventListener('click', function () {
      var open = primaryNav.classList.toggle('is-open');
      menuToggle.setAttribute('aria-expanded', String(open));
      menuToggle.setAttribute('aria-label', open ? 'Close navigation menu' : 'Open navigation menu');
    });
    qsa('.nav-link', primaryNav).forEach(function (a) { a.addEventListener('click', closeMenu); });
    doc.addEventListener('keydown', function (e) {
      if (e.key === 'Escape' && primaryNav.classList.contains('is-open')) { closeMenu(); menuToggle.focus(); }
    });
    doc.addEventListener('click', function (e) {
      if (primaryNav.classList.contains('is-open') && !primaryNav.contains(e.target) && !menuToggle.contains(e.target)) closeMenu();
    });
  }

  // Blog modal reader
  var postDialog = qs('#post-dialog');
  var dialogMeta = qs('#dialog-meta');
  var dialogTitle = qs('#dialog-title');
  var dialogLead = qs('#dialog-lead');
  var dialogBody = qs('#dialog-body');
  var dialogClose = qs('#dialog-close');
  var lastTrigger = null;

  function openPost(key, trigger) {
    var post = POSTS[key];
    if (!post || !postDialog) return;
    lastTrigger = trigger || null;
    dialogMeta.textContent = post.meta;
    dialogTitle.textContent = post.title;
    if (dialogLead) dialogLead.textContent = post.lead || '';
    dialogBody.innerHTML = '';
    (post.sections || []).forEach(function (sec) {
      var wrap = doc.createElement('section');
      wrap.className = 'post-outline-section';
      var h4 = doc.createElement('h4');
      h4.textContent = sec[0];
      wrap.appendChild(h4);
      var ul = doc.createElement('ul');
      sec[1].forEach(function (pt) {
        var li = doc.createElement('li');
        li.textContent = pt;
        ul.appendChild(li);
      });
      wrap.appendChild(ul);
      dialogBody.appendChild(wrap);
    });
    if (postDialog.showModal) postDialog.showModal();
    else postDialog.setAttribute('open', '');
  }

  function closePost() {
    if (!postDialog) return;
    if (postDialog.close) postDialog.close();
    else postDialog.removeAttribute('open');
    if (lastTrigger) { lastTrigger.focus(); lastTrigger = null; }
  }

  qsa('.blog-trigger').forEach(function (el) {
    el.addEventListener('click', function () { openPost(el.getAttribute('data-post'), el); });
  });
  if (dialogClose) dialogClose.addEventListener('click', closePost);
  if (postDialog) {
    postDialog.addEventListener('click', function (e) { if (e.target === postDialog) closePost(); });
  }

  // Copy email & mobile number
  function bindCopy(btn, text) {
    if (!btn) return;
    btn.addEventListener('click', function () {
      if (navigator.clipboard && navigator.clipboard.writeText) {
        navigator.clipboard.writeText(text).then(function () {
          btn.textContent = 'Copied';
          setTimeout(function () { btn.textContent = 'Copy'; }, 1800);
        }, function () { btn.textContent = text; });
      } else { btn.textContent = text; }
    });
  }
  bindCopy(qs('#copy-email'), EMAIL);
  bindCopy(qs('#copy-phone'), '9359421867');

  // Contact form validation
  var form = qs('#contact-form');
  var status = qs('#form-status');
  if (form && status) {
    var fields = [form.elements.name, form.elements.email, form.elements.message];
    fields.forEach(function (f) {
      f.addEventListener('input', function () { f.removeAttribute('aria-invalid'); });
    });
    form.addEventListener('submit', function (e) {
      e.preventDefault();
      fields.forEach(function (f) { f.removeAttribute('aria-invalid'); });
      var name = fields[0].value.trim();
      var email = fields[1].value.trim();
      var msg = fields[2].value.trim();
      if (!name) { fields[0].setAttribute('aria-invalid', 'true'); fields[0].focus(); status.textContent = 'Please enter your name.'; return; }
      if (!email || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) { fields[1].setAttribute('aria-invalid', 'true'); fields[1].focus(); status.textContent = 'Please enter a valid email address.'; return; }
      if (!msg) { fields[2].setAttribute('aria-invalid', 'true'); fields[2].focus(); status.textContent = 'Please enter a message.'; return; }
      window.location.href = 'mailto:' + EMAIL + '?subject=' + encodeURIComponent('Portfolio inquiry from ' + name) + '&body=' + encodeURIComponent('From: ' + name + ' (' + email + ')\n\n' + msg);
      status.textContent = 'Opening your mail client. If nothing opens, email ' + EMAIL + ' directly.';
    });
  }

  // Helpers
  function splitChars(el, cls) {
    if (!el) return [];
    var text = el.textContent.trim();
    if (!el.hasAttribute('aria-label')) el.setAttribute('aria-label', text);
    el.innerHTML = '';
    var chars = [];
    text.split(' ').forEach(function (word, wi, arr) {
      var w = doc.createElement('span');
      w.className = 'split-word';
      w.setAttribute('aria-hidden', 'true');
      word.split('').forEach(function (ch) {
        var c = doc.createElement('span');
        c.className = cls;
        c.textContent = ch;
        w.appendChild(c);
        chars.push(c);
      });
      el.appendChild(w);
      if (wi < arr.length - 1) el.appendChild(doc.createTextNode(' '));
    });
    return chars;
  }

  var navLinks = qsa('.site-nav .nav-link');
  function setActiveNav(id) {
    navLinks.forEach(function (a) { a.classList.toggle('is-active', a.getAttribute('href') === '#' + id); });
  }

  var scrollProgress = qs('#scroll-progress');
  var maxScroll = 0;
  var progRaf = 0;
  function cacheMaxScroll() {
    maxScroll = Math.max(0, root.scrollHeight - window.innerHeight);
  }
  function drawProgress() {
    progRaf = 0;
    updateHeaderVisibility();
    if (!scrollProgress) return;
    var pct = maxScroll > 0 ? Math.min(1, Math.max(0, window.scrollY / maxScroll)) : 0;
    scrollProgress.style.transform = 'scaleX(' + pct.toFixed(4) + ')';
  }
  function onScrollProgress() {
    if (!progRaf) progRaf = window.requestAnimationFrame(drawProgress);
  }
  cacheMaxScroll();
  drawProgress();
  window.addEventListener('resize', function () { cacheMaxScroll(); onScrollProgress(); }, { passive: true });
  window.addEventListener('scroll', onScrollProgress, { passive: true });

  var introLoader = qs('#intro-loader');
  function hidePreloader() {
    root.classList.remove('has-preloader');
    if (introLoader) introLoader.style.display = 'none';
    if (hasGsap) window.gsap.set('.split-char, .hero-anim, #hero-character', { clearProps: 'transform,opacity' });
  }

  // Project filter + sticky deck hook
  var filterBtns = qsa('.filter-btn');
  var projectCards = qsa('.project-card');
  var onFilterApplied = null;

  function applyFilter(btn) {
    var f = btn.getAttribute('data-filter');
    filterBtns.forEach(function (b) {
      var on = b === btn;
      b.classList.toggle('is-active', on);
      b.setAttribute('aria-selected', String(on));
    });
    projectCards.forEach(function (card) {
      var show = f === 'all' || (card.getAttribute('data-category') || '').split(' ').indexOf(f) !== -1;
      card.classList.toggle('is-hidden', !show);
    });
    if (typeof onFilterApplied === 'function') onFilterApplied();
  }

  filterBtns.forEach(function (btn, idx) {
    btn.addEventListener('click', function () { applyFilter(btn); });
    btn.addEventListener('keydown', function (e) {
      if (e.key !== 'ArrowRight' && e.key !== 'ArrowLeft') return;
      e.preventDefault();
      var next = (idx + (e.key === 'ArrowRight' ? 1 : -1) + filterBtns.length) % filterBtns.length;
      filterBtns[next].focus();
      applyFilter(filterBtns[next]);
    });
  });

  // Scoped screen switcher for project cards with interactive screenshots
  qsa('.work-card-media').forEach(function (media) {
    var img = qs('.media-frame img', media);
    var caption = qs('.media-caption', media);
    var tabs = qsa('.media-tab', media);
    if (!img || !tabs.length) return;
    tabs.forEach(function (tab) {
      tab.addEventListener('click', function () {
        tabs.forEach(function (t) {
          var on = t === tab;
          t.classList.toggle('is-active', on);
          t.setAttribute('aria-pressed', String(on));
        });
        img.src = tab.getAttribute('data-img');
        img.alt = tab.getAttribute('data-alt') || img.alt;
        if (caption && tab.getAttribute('data-caption')) {
          caption.textContent = tab.getAttribute('data-caption');
        }
      });
    });
  });

  // Five things I build well: gliding highlight row + sticky dock crossfade
  var ixRoot = qs('[data-ix]');
  var dockRoot = qs('.dock');
  if (ixRoot) {
    var ixHl = qs('.ix-hl', ixRoot);
    var ixRows = qsa('.ix-r', ixRoot);
    var dockImgs = dockRoot ? qsa('img', dockRoot) : [];
    var dockCount = dockRoot ? qs('[data-dock-n]', dockRoot) : null;
    var activeIx = 0;
    var ixEntered = false;

    function showDockSlide(idx) {
      if (!dockImgs.length || !dockImgs[idx] || dockImgs[idx].classList.contains('on')) return;
      dockImgs.forEach(function (im) {
        im.classList.remove('was');
        if (im.classList.contains('on')) {
          im.classList.remove('on');
          im.classList.add('was');
        }
      });
      dockImgs[idx].classList.add('on');
      if (dockCount) {
        dockCount.textContent = String(idx + 1).padStart(2, '0') + ' / ' + String(dockImgs.length).padStart(2, '0');
      }
    }

    function activateIx(idx) {
      var row = ixRows[idx];
      if (!row) return;
      activeIx = idx;
      ixRows.forEach(function (r, k) { r.classList.toggle('act', k === idx); });
      if (ixHl && !reducedMotion && hasGsap && window.innerWidth > 900) {
        window.gsap.to(ixHl, {
          y: row.offsetTop,
          height: row.offsetHeight,
          opacity: 1,
          duration: ixEntered ? 0.55 : 0.01,
          ease: 'expo.out',
          overwrite: true
        });
        if (!ixEntered) {
          window.gsap.fromTo(ixHl, { opacity: 0 }, { opacity: 1, duration: 0.35, ease: 'power2.out' });
        }
      }
      ixEntered = true;
      showDockSlide(idx);
    }

    ixRows.forEach(function (row, idx) {
      row.addEventListener('pointerenter', function () {
        if (window.innerWidth > 900) activateIx(idx);
      });
      row.addEventListener('focus', function () {
        activateIx(idx);
      });
      row.addEventListener('click', function () {
        var targetFilter = row.getAttribute('data-filter-target');
        if (!targetFilter) return;
        var matchBtn = filterBtns.filter(function (b) {
          return b.getAttribute('data-filter') === targetFilter;
        })[0];
        if (matchBtn) applyFilter(matchBtn);
      });
    });

    ixRoot.addEventListener('pointerleave', function () {
      ixEntered = false;
      ixRows.forEach(function (r) { r.classList.remove('act'); });
      if (ixHl && !reducedMotion && hasGsap) {
        window.gsap.to(ixHl, { opacity: 0, duration: 0.4, ease: 'power2.out', overwrite: true });
      }
    });

    window.addEventListener('resize', function () {
      if (ixEntered && ixHl && ixRows[activeIx] && hasGsap && window.innerWidth > 900) {
        window.gsap.set(ixHl, { y: ixRows[activeIx].offsetTop, height: ixRows[activeIx].offsetHeight });
      }
    }, { passive: true });
  }

  // Hover or click/focus preview for hackathon photos, plus click-to-expand on project screenshots
  var photoPop = qs('#photo-preview');
  var photoPopImg = qs('#photo-preview-img');
  var photoPopCap = qs('#photo-preview-cap');
  var hackPhotos = qsa('.hackathon-photo');
  var mediaFrames = qsa('.media-frame--contain');
  if (photoPop && photoPopImg && (hackPhotos.length || mediaFrames.length)) {
    var pinnedPhoto = false;
    function showImageModal(src, alt, cap, pin, wide) {
      if (!src) return;
      photoPopImg.src = src;
      photoPopImg.alt = alt || '';
      if (photoPopCap) photoPopCap.textContent = cap || '';
      pinnedPhoto = Boolean(pin);
      photoPop.classList.add('is-open');
      photoPop.classList.toggle('is-pinned', pinnedPhoto);
      photoPop.classList.toggle('is-wide', Boolean(wide));
      photoPop.setAttribute('aria-hidden', 'false');
    }
    function closePhotoPreview(force) {
      if (pinnedPhoto && !force) return;
      pinnedPhoto = false;
      photoPop.classList.remove('is-open', 'is-pinned', 'is-wide');
      photoPop.setAttribute('aria-hidden', 'true');
    }
    hackPhotos.forEach(function (card) {
      function openHack(pin) {
        var im = qs('img', card);
        var title = qs('.hackathon-photo-body strong', card);
        var isWide = card.classList.contains('hackathon-photo--cert');
        if (im) showImageModal(im.currentSrc || im.getAttribute('src'), im.alt, title ? title.textContent : '', pin, isWide);
      }
      card.addEventListener('pointerenter', function (e) {
        if (e.pointerType === 'touch' || pinnedPhoto) return;
        openHack(false);
      });
      card.addEventListener('pointerleave', function (e) {
        if (e.pointerType === 'touch') return;
        closePhotoPreview(false);
      });
      card.addEventListener('click', function () {
        if (pinnedPhoto && photoPop.classList.contains('is-open')) closePhotoPreview(true);
        else openHack(true);
      });
      card.addEventListener('keydown', function (e) {
        if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); openHack(true); }
      });
    });
    mediaFrames.forEach(function (frame) {
      function openProjectImg() {
        var im = qs('img', frame);
        var card = frame.closest('.work-card');
        var heading = card ? qs('h3', card) : null;
        if (im) showImageModal(im.currentSrc || im.getAttribute('src'), im.alt, heading ? heading.textContent : '', true, true);
      }
      frame.addEventListener('click', openProjectImg);
      frame.addEventListener('keydown', function (e) {
        if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); openProjectImg(); }
      });
    });
    photoPop.addEventListener('click', function () { closePhotoPreview(true); });
    doc.addEventListener('keydown', function (e) {
      if (e.key === 'Escape' && photoPop.classList.contains('is-open')) closePhotoPreview(true);
    });
  }

  if (reducedMotion) {
    hidePreloader();
    var secs = qsa('main section[id]');
    if ('IntersectionObserver' in window && secs.length) {
      var obs = new IntersectionObserver(function (entries) {
        entries.forEach(function (e) { if (e.isIntersecting) setActiveNav(e.target.id); });
      }, { rootMargin: '-35% 0px -55% 0px' });
      secs.forEach(function (s) { obs.observe(s); });
    }
    return;
  }

  var failSafe = setTimeout(hidePreloader, 2400);
  if (!hasGsap) { clearTimeout(failSafe); hidePreloader(); return; }

  var gsap = window.gsap;
  var ScrollTrigger = window.ScrollTrigger;
  gsap.registerPlugin(ScrollTrigger);

  // Native smooth anchor scrolling + active section nav highlighting
  qsa('a[href^="#"]').forEach(function (a) {
    a.addEventListener('click', function (e) {
      var hash = a.getAttribute('href');
      var target = hash && hash.length > 1 ? qs(hash) : null;
      if (!target) return;
      e.preventDefault();
      target.scrollIntoView({ behavior: 'smooth' });
    });
  });

  qsa('main section[id]').forEach(function (sec) {
    ScrollTrigger.create({
      trigger: sec,
      start: 'top 42%',
      end: 'bottom 42%',
      onEnter: function () { setActiveNav(sec.id); },
      onEnterBack: function () { setActiveNav(sec.id); }
    });
  });

  // 1 & 2. Intro loader + hero split-text & character entrance
  var heroChars = splitChars(qs('#hero-title'), 'split-char');
  var heroAnims = qsa('.hero-anim');
  var heroCharacter = qs('#hero-character');
  var heroWordmark = qs('.hero-wordmark-wrap');
  var heroStage = qs('#hero-stage');

  function runHero() {
    var tl = gsap.timeline({ defaults: { ease: 'power3.out' } });
    if (heroChars.length) tl.fromTo(heroChars, { yPercent: 115, opacity: 0 }, { yPercent: 0, opacity: 1, duration: 0.75, stagger: 0.03 });
    if (heroCharacter) tl.fromTo(heroCharacter, { y: 36, opacity: 0 }, { y: 0, opacity: 1, duration: 0.85 }, '-=0.5');
    tl.fromTo(heroAnims, { y: 18, opacity: 0 }, { y: 0, opacity: 1, duration: 0.65, stagger: 0.07 }, '-=0.55');
  }

  if (introLoader && root.classList.contains('has-preloader')) {
    var introChars = splitChars(qs('#intro-name'), 'intro-char');
    gsap.set(heroChars, { yPercent: 115, opacity: 0 });
    gsap.set(heroAnims, { y: 18, opacity: 0 });
    if (heroCharacter) gsap.set(heroCharacter, { y: 36, opacity: 0 });

    gsap.timeline({
      onComplete: function () { clearTimeout(failSafe); hidePreloader(); runHero(); }
    })
      .fromTo(introChars, { yPercent: 100, opacity: 0 }, { yPercent: 0, opacity: 1, duration: 0.6, stagger: 0.035, ease: 'power3.out' })
      .to('#intro-bar', { scaleX: 1, duration: 0.75, ease: 'power3.out' }, 0.15)
      .to(introLoader, { yPercent: -100, duration: 0.7, ease: 'power3.out' }, 0.95);
  } else {
    runHero();
  }

  // 2b. Subtle depth parallax on hero stage hover (desktop fine pointer only)
  if (finePointer && heroStage && heroCharacter) {
    heroStage.addEventListener('pointermove', function (e) {
      var r = heroStage.getBoundingClientRect();
      var nx = (e.clientX - r.left) / r.width - 0.5;
      var ny = (e.clientY - r.top) / r.height - 0.5;
      gsap.to(heroCharacter, { x: nx * 16, y: ny * 8, duration: 0.5, ease: 'power3.out', overwrite: 'auto' });
      if (heroWordmark) gsap.to(heroWordmark, { x: -nx * 10, y: -ny * 6, duration: 0.5, ease: 'power3.out', overwrite: 'auto' });
    });
    heroStage.addEventListener('pointerleave', function () {
      gsap.to(heroCharacter, { x: 0, y: 0, duration: 0.6, ease: 'power3.out', overwrite: 'auto' });
      if (heroWordmark) gsap.to(heroWordmark, { x: 0, y: 0, duration: 0.6, ease: 'power3.out', overwrite: 'auto' });
    });
  }

  // 3. Lightweight 3D card hover tilt + magnetic CTA buttons (normal pointer kept)
  if (finePointer) {
    qsa('.card').forEach(function (card) {
      var raf = 0, rx = 0, ry = 0, mx = 50, my = 50;
      var maxTilt = card.classList.contains('hero-card') ? 2.5 : 4.5;
      card.addEventListener('pointermove', function (e) {
        var r = card.getBoundingClientRect();
        if (!r.width || !r.height) return;
        var px = (e.clientX - r.left) / r.width;
        var py = (e.clientY - r.top) / r.height;
        rx = (0.5 - py) * maxTilt * 2;
        ry = (px - 0.5) * maxTilt * 2;
        mx = px * 100;
        my = py * 100;
        if (!raf) {
          raf = window.requestAnimationFrame(function () {
            card.style.setProperty('--rx', rx.toFixed(2) + 'deg');
            card.style.setProperty('--ry', ry.toFixed(2) + 'deg');
            card.style.setProperty('--tz', '10px');
            card.style.setProperty('--mx', mx.toFixed(1) + '%');
            card.style.setProperty('--my', my.toFixed(1) + '%');
            raf = 0;
          });
        }
      });
      card.addEventListener('pointerleave', function () {
        if (raf) { window.cancelAnimationFrame(raf); raf = 0; }
        card.style.setProperty('--rx', '0deg');
        card.style.setProperty('--ry', '0deg');
        card.style.setProperty('--tz', '0px');
      });
    });

    qsa('.magnetic').forEach(function (b) {
      b.addEventListener('pointermove', function (e) {
        var r = b.getBoundingClientRect();
        gsap.to(b, { x: ((e.clientX - r.left) / r.width - 0.5) * 14, y: ((e.clientY - r.top) / r.height - 0.5) * 10, duration: 0.4, ease: 'power3.out', overwrite: 'auto' });
      });
      b.addEventListener('pointerleave', function () {
        gsap.to(b, { x: 0, y: 0, duration: 0.6, ease: 'power3.out', overwrite: 'auto' });
      });
    });
  }

  // 4. Ashish-style sticky-stacking depth transition (scale down + dim covered card as next slides up)
  var workDeckTweens = [];
  var desktopDeckMQ = window.matchMedia('(min-width: 1001px) and (min-height: 621px)');

  function rebuildWorkDeck() {
    workDeckTweens.forEach(function (t) {
      if (t.scrollTrigger) t.scrollTrigger.kill();
      t.kill();
    });
    workDeckTweens = [];

    qsa('.work-card-in').forEach(function (el) { gsap.set(el, { clearProps: 'transform' }); });
    qsa('.work-card-dim').forEach(function (el) { gsap.set(el, { opacity: 0 }); });

    if (!desktopDeckMQ.matches) {
      ScrollTrigger.refresh();
      return;
    }

    var visibleCards = qsa('.work-card').filter(function (c) {
      return !c.classList.contains('is-hidden');
    });

    visibleCards.forEach(function (card, idx) {
      var nextCard = visibleCards[idx + 1];
      if (!nextCard) return;
      var cardIn = qs('.work-card-in', card);
      var cardDim = qs('.work-card-dim', card);
      var trig = {
        trigger: nextCard,
        start: 'top bottom',
        end: 'top 68px',
        scrub: 0.25,
        invalidateOnRefresh: true
      };
      if (cardIn) {
        var inTrig = Object.assign({}, trig, {
          onLeaveBack: function () { gsap.set(cardIn, { clearProps: 'transform' }); }
        });
        workDeckTweens.push(gsap.fromTo(cardIn, { scale: 1 }, {
          scale: 0.93,
          ease: 'none',
          scrollTrigger: inTrig
        }));
      }
      if (cardDim) {
        workDeckTweens.push(gsap.fromTo(cardDim, { opacity: 0 }, {
          opacity: 0.55,
          ease: 'none',
          scrollTrigger: Object.assign({}, trig)
        }));
      }
    });

    ScrollTrigger.refresh();
  }

  onFilterApplied = rebuildWorkDeck;
  if (desktopDeckMQ.addEventListener) {
    desktopDeckMQ.addEventListener('change', rebuildWorkDeck);
  }
  window.addEventListener('load', function () { rebuildWorkDeck(); });
  rebuildWorkDeck();

  qsa('.about-narrative-card, .resume-feature-card, .timeline-card, .hackathon-card, .certifications-card, .blog-card, .contact-info-card, .contact-form').forEach(function (card) {
    gsap.from(card, {
      y: 20,
      opacity: 0,
      duration: 0.6,
      ease: 'power3.out',
      scrollTrigger: { trigger: card, start: 'top 92%', once: true },
      onComplete: function () { gsap.set(card, { clearProps: 'transform' }); }
    });
  });

  // 7. Skills dual-row opposite marquee (pauses when scrolled out of view)
  var mCard = qs('.skills-marquee-card');
  var mRows = qsa('.skills-marquee-row');
  if (mRows.length) {
    root.classList.add('has-marquee');
    var tweens = [];
    mRows.forEach(function (row) {
      var tr = qs('.skills-marquee-track', row);
      if (!tr) return;
      var clone = tr.cloneNode(true);
      clone.setAttribute('aria-hidden', 'true');
      var w = doc.createElement('div');
      w.style.display = 'flex';
      w.style.width = 'max-content';
      tr.parentNode.insertBefore(w, tr);
      w.appendChild(tr);
      w.appendChild(clone);
      tweens.push(row.getAttribute('data-direction') === 'right'
        ? gsap.fromTo(w, { xPercent: -50 }, { xPercent: 0, duration: 30, ease: 'none', repeat: -1 })
        : gsap.to(w, { xPercent: -50, duration: 28, ease: 'none', repeat: -1 }));
    });
    if (mCard && tweens.length) {
      mCard.addEventListener('mouseenter', function () { tweens.forEach(function (t) { gsap.to(t, { timeScale: 0.22, duration: 0.6, ease: 'power3.out' }); }); });
      mCard.addEventListener('mouseleave', function () { tweens.forEach(function (t) { gsap.to(t, { timeScale: 1, duration: 0.6, ease: 'power3.out' }); }); });
      if ('IntersectionObserver' in window) {
        new IntersectionObserver(function (entries) {
          var visible = entries[0].isIntersecting;
          tweens.forEach(function (t) { if (visible) t.play(); else t.pause(); });
        }).observe(mCard);
      }
    }
  }

  // 8. Section headings clip-path reveal once
  qsa('.clip-heading').forEach(function (h) {
    gsap.fromTo(h, { clipPath: 'inset(0 100% 0 0)', opacity: 0.25 }, {
      clipPath: 'inset(0 0% 0 0)', opacity: 1, duration: 0.85, ease: 'power3.out',
      scrollTrigger: { trigger: h, start: 'top 88%', once: true }
    });
  });

  // 10. Journey timeline draw + dot pop
  var tLine = qs('#timeline-progress-line'), tList = qs('.timeline-list');
  if (tLine && tList) {
    gsap.fromTo(tLine, { scaleY: 0 }, {
      scaleY: 1, ease: 'none',
      scrollTrigger: { trigger: tList, start: 'top 76%', end: 'bottom 68%', scrub: 0.6 }
    });
    qsa('.timeline-item').forEach(function (item) {
      var dot = qs('.timeline-dot', item);
      if (!dot) return;
      ScrollTrigger.create({
        trigger: item, start: 'top 78%', once: true,
        onEnter: function () {
          dot.classList.add('is-reached');
          gsap.fromTo(dot, { scale: 0.7 }, { scale: 1, duration: 0.6, ease: 'power3.out' });
        }
      });
    });
  }
})();
