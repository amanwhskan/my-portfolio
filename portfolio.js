(() => {
  'use strict';

  /* ==========================================================================
     1. DOM REFERENCES & CONFIGURATION
     ========================================================================== */
  const book = document.getElementById('book');
  const bookCover = document.getElementById('book-cover');
  const openBookBtn = document.getElementById('open-book-btn');
  const openCircleBtn = document.getElementById('open-circle-btn');
  const closeCoverBtn = document.getElementById('close-cover-btn');

  const pages = Array.from(document.querySelectorAll('.page'));
  const sheets = pages.map((page) => page.querySelector('.page-sheet'));
  const navItems = Array.from(document.querySelectorAll('.nav-list li'));

  const totalPages = pages.length;
  const CONTACT_PAGE_INDEX = Math.max(0, totalPages - 1);
  const STEP_MS = 850;
  const INTERMEDIATE_STEP_MS = 340;

  const reducedMotionQuery = window.matchMedia('(prefers-reduced-motion: reduce)');
  const coarsePointerQuery = window.matchMedia('(hover: none), (pointer: coarse)');

  let isCoverOpen = false;
  let currentPage = 0;
  let queueTimer = null;
  let stepQueue = [];

  /* ==========================================================================
     2. 3D BOOK COVER & PAGE-TURNING ENGINE (OPEN BUTTON / CIRCULAR CUE ONLY)
     ========================================================================== */
  function updateChrome(activeIdx) {
    document.body.classList.toggle('cover-closed', !isCoverOpen);
    navItems.forEach((li, i) => li.classList.toggle('active', i === activeIdx));
  }

  function applyStackState(activeIdx, turningIdx = -1, direction = 0) {
    pages.forEach((page, idx) => {
      const sheet = sheets[idx];
      const isFlipped = idx < activeIdx;

      page.classList.toggle('active', idx === activeIdx);
      page.classList.toggle('flipped', isFlipped);

      if (idx === turningIdx) {
        page.style.zIndex = totalPages + 20;
        sheet?.classList.add('is-turning');
        sheet?.classList.toggle('turning-forward', direction > 0);
        sheet?.classList.toggle('turning-backward', direction < 0);
      } else if (isFlipped) {
        page.style.zIndex = idx + 1;
        sheet?.classList.remove('is-turning', 'turning-forward', 'turning-backward');
      } else {
        page.style.zIndex = totalPages - idx + 5;
        sheet?.classList.remove('is-turning', 'turning-forward', 'turning-backward');
      }
    });

    if (bookCover) {
      bookCover.style.zIndex = isCoverOpen ? 2 : totalPages + 35;
      bookCover.classList.toggle('is-open', isCoverOpen);
    }

    const activeFront = pages[activeIdx]?.querySelector('.page-front');
    if (activeFront) activeFront.scrollTop = 0;
    updateChrome(activeIdx);

    if (activeIdx === CONTACT_PAGE_INDEX && typeof window.__triggerConnectIntroOnVisit === 'function') {
      window.__triggerConnectIntroOnVisit();
    }
  }

  function clearQueue() {
    if (queueTimer) {
      clearTimeout(queueTimer);
      queueTimer = null;
    }
    stepQueue = [];
  }

  function runNextQueuedStep() {
    if (!stepQueue.length) {
      queueTimer = null;
      sheets.forEach((s) => s?.classList.remove('is-turning', 'turning-forward', 'turning-backward'));
      applyStackState(currentPage, -1, 0);
      return;
    }

    const nextIdx = stepQueue.shift();
    const direction = nextIdx > currentPage ? 1 : -1;
    const turningPageIdx = direction > 0 ? currentPage : currentPage - 1;

    currentPage = nextIdx;
    applyStackState(currentPage, turningPageIdx, direction);

    const hasMoreSteps = stepQueue.length > 0;
    const delay = hasMoreSteps ? INTERMEDIATE_STEP_MS : STEP_MS;

    queueTimer = setTimeout(() => {
      runNextQueuedStep();
    }, delay);
  }

  function openBookToPage(targetIndex = 0) {
    const clamped = Math.max(0, Math.min(totalPages - 1, Number(targetIndex)));
    clearQueue();

    if (!isCoverOpen) {
      isCoverOpen = true;
      currentPage = 0;
      book?.classList.add('is-open');
      applyStackState(0, -1, 1);

      if (clamped > 0 && !reducedMotionQuery.matches) {
        const steps = [];
        for (let p = 1; p <= clamped; p++) steps.push(p);
        stepQueue = steps;
        queueTimer = setTimeout(() => runNextQueuedStep(), 420);
      } else {
        currentPage = clamped;
        applyStackState(currentPage, -1, 0);
      }
      return;
    }

    navigateToPage(clamped);
  }

  function closeCover() {
    clearQueue();
    isCoverOpen = false;
    currentPage = 0;
    book?.classList.remove('is-open');
    applyStackState(0, -1, -1);
  }

  function navigateToPage(targetIndex) {
    if (!isCoverOpen) return;

    const clamped = Math.max(0, Math.min(totalPages - 1, Number(targetIndex)));
    if (Number.isNaN(clamped) || clamped === currentPage) return;

    clearQueue();

    if (reducedMotionQuery.matches) {
      currentPage = clamped;
      applyStackState(currentPage, -1, 0);
      return;
    }

    const steps = [];
    if (clamped > currentPage) {
      for (let p = currentPage + 1; p <= clamped; p++) steps.push(p);
    } else {
      for (let p = currentPage - 1; p >= clamped; p--) steps.push(p);
    }

    stepQueue = steps;
    runNextQueuedStep();
  }

  requestAnimationFrame(() => {
    applyStackState(0, -1, 0);
  });

  openBookBtn?.addEventListener('click', (e) => {
    e.stopPropagation();
    openBookToPage(0);
  });

  openCircleBtn?.addEventListener('click', (e) => {
    e.stopPropagation();
    openBookToPage(0);
  });

  closeCoverBtn?.addEventListener('click', () => {
    closeCover();
  });

  navItems.forEach((li, i) => {
    li.addEventListener('click', () => {
      if (!isCoverOpen) return;
      navigateToPage(i);
    });
  });

  document.querySelectorAll('[data-rotate]').forEach((btn) => {
    btn.addEventListener('click', () => {
      if (!isCoverOpen) return;
      navigateToPage(Number(btn.dataset.rotate));
    });
  });

  pages.forEach((page, idx) => {
    page.addEventListener('click', (e) => {
      if (!isCoverOpen) return;
      if (e.target.closest('a, button, input, textarea, .tab-box, .card, .project-card, .contact-form, .connect-flow-stage, .interactive-photo-card')) {
        return;
      }
      if (idx === currentPage && currentPage < totalPages - 1) {
        navigateToPage(currentPage + 1);
      } else if (page.classList.contains('flipped')) {
        navigateToPage(idx);
      }
    });
  });

  /* ==========================================================================
     3A. COVER CORNER CARD SNAPPY 3D SPRING + MAGNETIC TILT (UNTOUCHED)
     ========================================================================== */
  const coverCornerWrap = document.querySelector('.interactive-cover-corner');
  const coverCornerCard = coverCornerWrap?.querySelector('.cover-corner-card');

  if (coverCornerWrap && coverCornerCard) {
    const cornerRest = {
      x: 0,
      y: 0,
      z: 6,
      rx: 2.5,
      ry: -4,
      rz: 2,
      scale: 0.985
    };
    const cornerTarget = { ...cornerRest };
    const cornerCurrent = { ...cornerRest };
    const cornerVel = { x: 0, y: 0, z: 0, rx: 0, ry: 0, rz: 0, scale: 0 };

    let cornerActive = false;
    let cornerRafId = null;

    const STIFFNESS = 0.22;
    const DAMPING = 0.72;

    function applyCornerTransform() {
      coverCornerCard.style.transform =
        `translate3d(${cornerCurrent.x.toFixed(2)}px, ${cornerCurrent.y.toFixed(2)}px, ${cornerCurrent.z.toFixed(2)}px) ` +
        `rotateX(${cornerCurrent.rx.toFixed(2)}deg) rotateY(${cornerCurrent.ry.toFixed(2)}deg) rotateZ(${cornerCurrent.rz.toFixed(2)}deg) ` +
        `scale(${cornerCurrent.scale.toFixed(4)})`;
    }

    function stepSpringField(key) {
      const force = (cornerTarget[key] - cornerCurrent[key]) * STIFFNESS;
      cornerVel[key] = (cornerVel[key] + force) * DAMPING;
      cornerCurrent[key] += cornerVel[key];
    }

    function tickCorner() {
      if (reducedMotionQuery.matches) {
        coverCornerCard.style.transform = '';
        cornerRafId = null;
        return;
      }

      stepSpringField('x');
      stepSpringField('y');
      stepSpringField('z');
      stepSpringField('rx');
      stepSpringField('ry');
      stepSpringField('rz');
      stepSpringField('scale');

      applyCornerTransform();

      const settled =
        Math.abs(cornerTarget.x - cornerCurrent.x) < 0.03 &&
        Math.abs(cornerTarget.y - cornerCurrent.y) < 0.03 &&
        Math.abs(cornerTarget.z - cornerCurrent.z) < 0.06 &&
        Math.abs(cornerTarget.rx - cornerCurrent.rx) < 0.03 &&
        Math.abs(cornerTarget.ry - cornerCurrent.ry) < 0.03 &&
        Math.abs(cornerTarget.rz - cornerCurrent.rz) < 0.03 &&
        Math.abs(cornerTarget.scale - cornerCurrent.scale) < 0.0006 &&
        Math.abs(cornerVel.rx) < 0.04 &&
        Math.abs(cornerVel.ry) < 0.04;

      if (!settled || cornerActive) {
        cornerRafId = requestAnimationFrame(tickCorner);
      } else {
        Object.assign(cornerCurrent, cornerTarget);
        Object.keys(cornerVel).forEach((k) => { cornerVel[k] = 0; });
        applyCornerTransform();
        cornerRafId = null;
      }
    }

    function startCornerLoop() {
      if (!cornerRafId && !reducedMotionQuery.matches) {
        cornerRafId = requestAnimationFrame(tickCorner);
      }
    }

    function updateCornerMagneticTilt(clientX, clientY) {
      const rect = coverCornerWrap.getBoundingClientRect();
      if (!rect.width || !rect.height) return;
      const nx = Math.max(-0.5, Math.min(0.5, (clientX - rect.left) / rect.width - 0.5));
      const ny = Math.max(-0.5, Math.min(0.5, (clientY - rect.top) / rect.height - 0.5));

      cornerTarget.x = nx * 10;
      cornerTarget.y = ny * 10 - 7;
      cornerTarget.z = 42;
      cornerTarget.rx = -ny * 22;
      cornerTarget.ry = nx * 26;
      cornerTarget.rz = nx * 5;
      cornerTarget.scale = 1.05;
      startCornerLoop();
    }

    coverCornerWrap.addEventListener('pointerenter', (e) => {
      if (reducedMotionQuery.matches || e.pointerType === 'touch') return;
      cornerActive = true;
      coverCornerWrap.classList.add('is-hovered');
      updateCornerMagneticTilt(e.clientX, e.clientY);
    });

    coverCornerWrap.addEventListener('mousemove', (e) => {
      if (reducedMotionQuery.matches) return;
      if (!cornerActive) cornerActive = true;
      coverCornerWrap.classList.add('is-hovered');
      updateCornerMagneticTilt(e.clientX, e.clientY);
    });

    coverCornerWrap.addEventListener('pointerleave', () => {
      cornerActive = false;
      coverCornerWrap.classList.remove('is-hovered');
      Object.assign(cornerTarget, cornerRest);
      startCornerLoop();
    });

    coverCornerWrap.addEventListener('focusin', () => {
      if (reducedMotionQuery.matches) return;
      cornerActive = true;
      coverCornerWrap.classList.add('is-hovered');
      Object.assign(cornerTarget, { x: 0, y: -7, z: 42, rx: 0, ry: 0, rz: 0, scale: 1.05 });
      startCornerLoop();
    });

    coverCornerWrap.addEventListener('focusout', () => {
      cornerActive = false;
      coverCornerWrap.classList.remove('is-hovered');
      Object.assign(cornerTarget, cornerRest);
      startCornerLoop();
    });

    reducedMotionQuery.addEventListener('change', () => {
      if (reducedMotionQuery.matches) {
        if (cornerRafId) {
          cancelAnimationFrame(cornerRafId);
          cornerRafId = null;
        }
        coverCornerCard.style.transform = '';
      } else {
        startCornerLoop();
      }
    });
  }

  /* ==========================================================================
     3B. SMOOTH rAF + LERP 3D MOTION FOR PHOTO CARDS
     ========================================================================== */
  const LERP_FACTOR = 0.15;
  const MAX_TILT_X = 11;
  const MAX_TILT_Y = 14;

  document.querySelectorAll('.interactive-photo-card').forEach((card) => {
    const isHome = card.classList.contains('home-photo');
    const isLeft = card.dataset.side === 'left';

    const popZ = isHome
      ? (coarsePointerQuery.matches ? 36 : 78)
      : (coarsePointerQuery.matches ? 24 : 52);
    const popScale = isHome
      ? (coarsePointerQuery.matches ? 1.03 : 1.045)
      : (coarsePointerQuery.matches ? 1.02 : 1.035);

    const restState = isHome
      ? {
          x: coarsePointerQuery.matches ? 0 : -12,
          y: 3,
          z: coarsePointerQuery.matches ? -12 : -28,
          rx: 3,
          ry: coarsePointerQuery.matches ? 0 : -8,
          rz: coarsePointerQuery.matches ? 0 : 1.8,
          scale: coarsePointerQuery.matches ? 0.985 : 0.965
        }
      : {
          x: isLeft ? -7 : 7,
          y: 4,
          z: coarsePointerQuery.matches ? -12 : -30,
          rx: 3,
          ry: isLeft ? 9 : -9,
          rz: isLeft ? -2.2 : 2.2,
          scale: coarsePointerQuery.matches ? 0.985 : 0.965
        };

    const target = { ...restState };
    const current = { ...restState };
    let isActive = false;
    let rafId = null;

    function setTargetRest() {
      target.x = restState.x;
      target.y = restState.y;
      target.z = restState.z;
      target.rx = restState.rx;
      target.ry = restState.ry;
      target.rz = restState.rz;
      target.scale = restState.scale;
    }

    function setTargetPopped(rx = 0, ry = 0) {
      target.x = isHome && !coarsePointerQuery.matches ? -8 : 0;
      target.y = isHome ? -6 : -4.5;
      target.z = popZ;
      target.rx = rx;
      target.ry = ry;
      target.rz = 0;
      target.scale = popScale;
    }

    function applyTransformNow() {
      card.style.transform =
        `translate3d(${current.x.toFixed(2)}px, ${current.y.toFixed(2)}px, ${current.z.toFixed(2)}px) ` +
        `rotateX(${current.rx.toFixed(2)}deg) rotateY(${current.ry.toFixed(2)}deg) rotateZ(${current.rz.toFixed(2)}deg) ` +
        `scale(${current.scale.toFixed(4)})`;
    }

    function tick() {
      if (reducedMotionQuery.matches) {
        card.style.transform = '';
        rafId = null;
        return;
      }

      current.x += (target.x - current.x) * LERP_FACTOR;
      current.y += (target.y - current.y) * LERP_FACTOR;
      current.z += (target.z - current.z) * LERP_FACTOR;
      current.rx += (target.rx - current.rx) * LERP_FACTOR;
      current.ry += (target.ry - current.ry) * LERP_FACTOR;
      current.rz += (target.rz - current.rz) * LERP_FACTOR;
      current.scale += (target.scale - current.scale) * LERP_FACTOR;

      applyTransformNow();

      const settled =
        Math.abs(target.x - current.x) < 0.04 &&
        Math.abs(target.y - current.y) < 0.04 &&
        Math.abs(target.z - current.z) < 0.08 &&
        Math.abs(target.rx - current.rx) < 0.04 &&
        Math.abs(target.ry - current.ry) < 0.04 &&
        Math.abs(target.rz - current.rz) < 0.04 &&
        Math.abs(target.scale - current.scale) < 0.0008;

      if (!settled || isActive) {
        rafId = requestAnimationFrame(tick);
      } else {
        Object.assign(current, target);
        applyTransformNow();
        rafId = null;
      }
    }

    function startLoop() {
      if (!rafId && !reducedMotionQuery.matches) {
        rafId = requestAnimationFrame(tick);
      }
    }

    function updateTiltFromClientCoords(clientX, clientY) {
      const rect = card.getBoundingClientRect();
      if (!rect.width || !rect.height) return;
      const nx = Math.max(-0.5, Math.min(0.5, (clientX - rect.left) / rect.width - 0.5));
      const ny = Math.max(-0.5, Math.min(0.5, (clientY - rect.top) / rect.height - 0.5));
      setTargetPopped(-ny * MAX_TILT_X * 2, nx * MAX_TILT_Y * 2);
      startLoop();
    }

    card.addEventListener('pointerenter', (e) => {
      if (reducedMotionQuery.matches || e.pointerType === 'touch') return;
      isActive = true;
      card.classList.add('is-hovered');
      updateTiltFromClientCoords(e.clientX, e.clientY);
    });

    card.addEventListener('mousemove', (e) => {
      if (reducedMotionQuery.matches) return;
      if (!isActive) isActive = true;
      card.classList.add('is-hovered');
      updateTiltFromClientCoords(e.clientX, e.clientY);
    });

    card.addEventListener('pointerleave', () => {
      isActive = false;
      card.classList.remove('is-hovered');
      setTargetRest();
      startLoop();
    });

    card.addEventListener('focusin', () => {
      if (reducedMotionQuery.matches) return;
      isActive = true;
      card.classList.add('is-hovered');
      setTargetPopped(0, 0);
      startLoop();
    });

    card.addEventListener('focusout', () => {
      if (card.classList.contains('is-popped')) return;
      isActive = false;
      card.classList.remove('is-hovered');
      setTargetRest();
      startLoop();
    });

    card.addEventListener('click', (e) => {
      e.stopPropagation();
      if (!coarsePointerQuery.matches) return;
      const nextPopped = !card.classList.contains('is-popped');
      card.classList.toggle('is-popped', nextPopped);
      card.classList.toggle('is-hovered', nextPopped);
      isActive = nextPopped;
      if (nextPopped) {
        setTargetPopped(0, 0);
      } else {
        setTargetRest();
      }
      startLoop();
    });

    card.addEventListener('keydown', (e) => {
      if (e.key === 'Enter' || e.key === ' ') {
        e.preventDefault();
        const nextPopped = !card.classList.contains('is-popped');
        card.classList.toggle('is-popped', nextPopped);
        card.classList.toggle('is-hovered', nextPopped);
        isActive = nextPopped;
        if (nextPopped) {
          setTargetPopped(0, 0);
        } else {
          setTargetRest();
        }
        startLoop();
      }
    });

    reducedMotionQuery.addEventListener('change', () => {
      if (reducedMotionQuery.matches) {
        if (rafId) {
          cancelAnimationFrame(rafId);
          rafId = null;
        }
        card.style.transform = '';
      } else {
        Object.assign(current, isActive ? target : restState);
        startLoop();
      }
    });
  });

  /* ==========================================================================
     4. RESUME & PROJECT TABS
     ========================================================================== */
  const resumeBtns = document.querySelectorAll('.resume-tab');
  const resumePanels = document.querySelectorAll('.resume-panel');
  resumeBtns.forEach((btn) => {
    btn.addEventListener('click', () => {
      const key = btn.dataset.rtab;
      resumeBtns.forEach((b) => b.classList.remove('active'));
      btn.classList.add('active');
      resumePanels.forEach((p) => p.classList.toggle('active', p.classList.contains(key)));
    });
  });

  const projectBtns = document.querySelectorAll('.project-tab');
  const projectPanels = document.querySelectorAll('.project-panel');
  projectBtns.forEach((btn) => {
    btn.addEventListener('click', () => {
      const key = btn.dataset.ptab;
      projectBtns.forEach((b) => b.classList.remove('active'));
      btn.classList.add('active');
      projectPanels.forEach((p) => p.classList.toggle('active', p.classList.contains(key)));
    });
  });

  /* ==========================================================================
     5. LAST PAGE FLOW: THANK YOU -> LET'S CONNECT -> CONTACT & 3D SENT STATE
     ========================================================================== */
  const FORMSPREE_ENDPOINT = 'https://formspree.io/f/xvkrkeqg';
  const RECIPIENT_EMAIL_DISPLAY = 'khanduriaman88@gmail.com';

  const introView = document.getElementById('connect-intro-view');
  const formView = document.getElementById('connect-form-view');
  let sentView = document.getElementById('connect-sent-view');

  const letsConnectBtn = document.getElementById('lets-connect-btn');
  const backToThanksBtn = document.getElementById('back-to-thanks-btn');
  const sendAnotherBtn = document.getElementById('send-another-btn');
  const doneThanksBtn = document.getElementById('done-thanks-btn');

  const form = document.getElementById('contact-form');
  const submitBtn = document.getElementById('contact-submit-btn');
  const formStatus = document.getElementById('form-status');
  const sentConfirmationText = document.getElementById('sent-confirmation-text');

  function playThankYouEntrance() {
    if (!introView || reducedMotionQuery.matches) {
      introView?.classList.remove('is-entering');
      return;
    }

    introView.classList.remove('is-entering');
    void introView.offsetWidth;
    introView.classList.add('is-entering');

    const animatedTargets = introView.querySelectorAll(
      '.connect-intro-glow, .connect-intro-badge-wrap, .connect-heading, .connect-note, .connect-actions'
    );
    animatedTargets.forEach((el) => {
      el.style.animation = 'none';
      void el.offsetWidth;
      el.style.animation = '';
    });
  }

  window.__triggerConnectIntroOnVisit = () => {
    if (introView && !introView.hidden) {
      playThankYouEntrance();
    }
  };

  function showConnectView(viewName) {
    const map = {
      intro: introView,
      form: formView,
      sent: sentView
    };

    Object.entries(map).forEach(([key, el]) => {
      if (!el) return;
      const active = key === viewName;
      el.hidden = !active;
      el.classList.toggle('is-active', active);
    });

    if (viewName === 'intro') {
      playThankYouEntrance();
    }
  }

  function bindSentCardTilt() {
    const card = document.getElementById('sent-glass-card');
    if (!card || reducedMotionQuery.matches || coarsePointerQuery.matches) return;

    card.addEventListener('pointermove', (e) => {
      const rect = card.getBoundingClientRect();
      if (!rect.width || !rect.height) return;
      const nx = Math.max(-0.5, Math.min(0.5, (e.clientX - rect.left) / rect.width - 0.5));
      const ny = Math.max(-0.5, Math.min(0.5, (e.clientY - rect.top) / rect.height - 0.5));
      const rx = (-ny * 7).toFixed(2);
      const ry = (nx * 9).toFixed(2);
      card.style.transform = `perspective(1200px) rotateX(${rx}deg) rotateY(${ry}deg) translateY(-0.2rem)`;
    });

    card.addEventListener('pointerleave', () => {
      card.style.transform = '';
    });
  }

  function revealSentSequence() {
    const currentSentView = document.getElementById('connect-sent-view') || sentView;
    if (currentSentView && currentSentView.parentNode) {
      const freshSentView = currentSentView.cloneNode(true);
      currentSentView.parentNode.replaceChild(freshSentView, currentSentView);
      sentView = freshSentView;
    }

    const activeSentView = document.getElementById('connect-sent-view') || sentView;
    const activeSendAnother = document.getElementById('send-another-btn');
    const activeDoneThanks = document.getElementById('done-thanks-btn');

    activeSendAnother?.addEventListener('click', () => {
      setStatusMessage('', false);
      formView?.classList.remove('is-collapsing');
      showConnectView('form');
    });

    activeDoneThanks?.addEventListener('click', () => {
      setStatusMessage('', false);
      showConnectView('intro');
    });

    showConnectView('sent');
    bindSentCardTilt();

    const updatedTextEl = activeSentView?.querySelector('#sent-confirmation-text') || sentConfirmationText;
    return updatedTextEl;
  }

  function setStatusMessage(msg, isError = false) {
    if (!formStatus) return;
    formStatus.textContent = msg;
    formStatus.classList.toggle('is-error', isError);
  }

  function isValidEmail(email) {
    return /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email);
  }

  showConnectView('intro');

  letsConnectBtn?.addEventListener('click', () => {
    setStatusMessage('', false);
    formView?.classList.remove('is-collapsing');
    showConnectView('form');
    const firstInput = form?.querySelector('input[name="name"]');
    firstInput?.focus({ preventScroll: true });
  });

  backToThanksBtn?.addEventListener('click', () => {
    setStatusMessage('', false);
    formView?.classList.remove('is-collapsing');
    showConnectView('intro');
  });

  sendAnotherBtn?.addEventListener('click', () => {
    setStatusMessage('', false);
    formView?.classList.remove('is-collapsing');
    showConnectView('form');
  });

  doneThanksBtn?.addEventListener('click', () => {
    setStatusMessage('', false);
    showConnectView('intro');
  });

  form?.addEventListener('submit', async (e) => {
    e.preventDefault();
    setStatusMessage('', false);

    const formData = new FormData(form);
    const payload = {
      name: String(formData.get('name') || '').trim(),
      email: String(formData.get('email') || '').trim(),
      phone: String(formData.get('phone') || '').trim(),
      subject: String(formData.get('subject') || '').trim(),
      message: String(formData.get('message') || '').trim(),
      _replyto: String(formData.get('email') || '').trim(),
      _subject: `[Portfolio] ${String(formData.get('subject') || '').trim()}`,
      submittedAt: new Date().toISOString()
    };

    if (!payload.name || !payload.email || !payload.subject || !payload.message) {
      setStatusMessage('Please fill in your name, email, subject, and message.', true);
      return;
    }

    if (!isValidEmail(payload.email)) {
      setStatusMessage('Please enter a valid email address.', true);
      return;
    }

    if (submitBtn) submitBtn.disabled = true;
    setStatusMessage('Sending message...', false);

    try {
      const response = await fetch(FORMSPREE_ENDPOINT, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Accept: 'application/json'
        },
        body: JSON.stringify(payload)
      });

      const data = await response.json().catch(() => ({}));

      if (!response.ok) {
        const errorDetail = Array.isArray(data?.errors)
          ? data.errors.map((err) => err.message).join(', ')
          : data?.error;
        throw new Error(errorDetail || 'Could not send message.');
      }

      form.reset();
      setStatusMessage('', false);

      const finishTransition = () => {
        formView?.classList.remove('is-collapsing');
        const msgEl = revealSentSequence();
        if (msgEl) {
          msgEl.textContent = `Thanks, ${payload.name}! Your message regarding "${payload.subject}" has been sent to ${RECIPIENT_EMAIL_DISPLAY}.`;
        }
      };

      if (!reducedMotionQuery.matches && formView && !formView.hidden) {
        formView.classList.add('is-collapsing');
        setTimeout(finishTransition, 440);
      } else {
        finishTransition();
      }
    } catch (err) {
      setStatusMessage(
        err?.message || 'Unable to send message right now. Please try again.',
        true
      );
    } finally {
      if (submitBtn) submitBtn.disabled = false;
    }
  });
})();
