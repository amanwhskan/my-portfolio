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
  const prevBtn = document.getElementById('prev-page');
  const nextBtn = document.getElementById('next-page');
  const indicator = document.getElementById('page-indicator');

  const totalPages = pages.length;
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
    if (indicator) indicator.textContent = `${activeIdx + 1} / ${totalPages}`;
    if (prevBtn) prevBtn.disabled = !isCoverOpen || activeIdx === 0;
    if (nextBtn) nextBtn.disabled = !isCoverOpen || activeIdx === totalPages - 1;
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

  prevBtn?.addEventListener('click', () => navigateToPage(currentPage - 1));
  nextBtn?.addEventListener('click', () => navigateToPage(currentPage + 1));

  pages.forEach((page, idx) => {
    page.addEventListener('click', (e) => {
      if (!isCoverOpen) return;
      if (e.target.closest('a, button, input, textarea, .tab-box, .card, .project-card, .contact-form, .interactive-photo-card')) {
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
     3A. COVER PORTRAIT SUBTLE 3D DEPTH & HOVER TILT (COVER ONLY)
     ========================================================================== */
  const coverPortraitWrap = document.querySelector('.interactive-cover-portrait');
  const coverPopout3d = coverPortraitWrap?.querySelector('.cover-popout-3d');

  if (coverPortraitWrap && coverPopout3d) {
    const coverRest = {
      x: 0,
      y: 0,
      z: -8,
      rx: 3,
      ry: -4,
      rz: -1.5,
      scale: 0.985
    };
    const coverTarget = { ...coverRest };
    const coverCurrent = { ...coverRest };
    let coverActive = false;
    let coverRafId = null;

    function applyCoverTransform() {
      coverPopout3d.style.transform =
        `translate3d(${coverCurrent.x.toFixed(2)}px, ${coverCurrent.y.toFixed(2)}px, ${coverCurrent.z.toFixed(2)}px) ` +
        `rotateX(${coverCurrent.rx.toFixed(2)}deg) rotateY(${coverCurrent.ry.toFixed(2)}deg) rotateZ(${coverCurrent.rz.toFixed(2)}deg) ` +
        `scale(${coverCurrent.scale.toFixed(4)})`;
    }

    function tickCover() {
      if (reducedMotionQuery.matches) {
        coverPopout3d.style.transform = '';
        coverRafId = null;
        return;
      }

      coverCurrent.x += (coverTarget.x - coverCurrent.x) * 0.14;
      coverCurrent.y += (coverTarget.y - coverCurrent.y) * 0.14;
      coverCurrent.z += (coverTarget.z - coverCurrent.z) * 0.14;
      coverCurrent.rx += (coverTarget.rx - coverCurrent.rx) * 0.14;
      coverCurrent.ry += (coverTarget.ry - coverCurrent.ry) * 0.14;
      coverCurrent.rz += (coverTarget.rz - coverCurrent.rz) * 0.14;
      coverCurrent.scale += (coverTarget.scale - coverCurrent.scale) * 0.14;

      applyCoverTransform();

      const settled =
        Math.abs(coverTarget.x - coverCurrent.x) < 0.04 &&
        Math.abs(coverTarget.y - coverCurrent.y) < 0.04 &&
        Math.abs(coverTarget.z - coverCurrent.z) < 0.08 &&
        Math.abs(coverTarget.rx - coverCurrent.rx) < 0.04 &&
        Math.abs(coverTarget.ry - coverCurrent.ry) < 0.04 &&
        Math.abs(coverTarget.rz - coverCurrent.rz) < 0.04 &&
        Math.abs(coverTarget.scale - coverCurrent.scale) < 0.0008;

      if (!settled || coverActive) {
        coverRafId = requestAnimationFrame(tickCover);
      } else {
        Object.assign(coverCurrent, coverTarget);
        applyCoverTransform();
        coverRafId = null;
      }
    }

    function startCoverLoop() {
      if (!coverRafId && !reducedMotionQuery.matches) {
        coverRafId = requestAnimationFrame(tickCover);
      }
    }

    function updateCoverTilt(clientX, clientY) {
      const rect = coverPortraitWrap.getBoundingClientRect();
      if (!rect.width || !rect.height) return;
      const nx = Math.max(-0.5, Math.min(0.5, (clientX - rect.left) / rect.width - 0.5));
      const ny = Math.max(-0.5, Math.min(0.5, (clientY - rect.top) / rect.height - 0.5));
      coverTarget.x = 0;
      coverTarget.y = -3.5;
      coverTarget.z = 28;
      coverTarget.rx = -ny * 14;
      coverTarget.ry = nx * 18;
      coverTarget.rz = 0;
      coverTarget.scale = 1.025;
      startCoverLoop();
    }

    coverPortraitWrap.addEventListener('pointerenter', (e) => {
      if (reducedMotionQuery.matches || e.pointerType === 'touch') return;
      coverActive = true;
      coverPortraitWrap.classList.add('is-hovered');
      updateCoverTilt(e.clientX, e.clientY);
    });

    coverPortraitWrap.addEventListener('mousemove', (e) => {
      if (reducedMotionQuery.matches) return;
      if (!coverActive) coverActive = true;
      coverPortraitWrap.classList.add('is-hovered');
      updateCoverTilt(e.clientX, e.clientY);
    });

    coverPortraitWrap.addEventListener('pointerleave', () => {
      coverActive = false;
      coverPortraitWrap.classList.remove('is-hovered');
      Object.assign(coverTarget, coverRest);
      startCoverLoop();
    });

    coverPortraitWrap.addEventListener('focusin', () => {
      if (reducedMotionQuery.matches) return;
      coverActive = true;
      coverPortraitWrap.classList.add('is-hovered');
      Object.assign(coverTarget, { x: 0, y: -3.5, z: 28, rx: 0, ry: 0, rz: 0, scale: 1.025 });
      startCoverLoop();
    });

    coverPortraitWrap.addEventListener('focusout', () => {
      coverActive = false;
      coverPortraitWrap.classList.remove('is-hovered');
      Object.assign(coverTarget, coverRest);
      startCoverLoop();
    });

    reducedMotionQuery.addEventListener('change', () => {
      if (reducedMotionQuery.matches) {
        if (coverRafId) {
          cancelAnimationFrame(coverRafId);
          coverRafId = null;
        }
        coverPopout3d.style.transform = '';
      } else {
        startCoverLoop();
      }
    });
  }

  /* ==========================================================================
     3B. SMOOTH rAF + LERP 3D MOTION FOR INNER PHOTO CARDS
     ========================================================================== */
  const LERP_FACTOR = 0.14;
  const MAX_TILT_X = 11;
  const MAX_TILT_Y = 14;
  const POP_Z_PX = coarsePointerQuery.matches ? 24 : 52;
  const POP_SCALE = coarsePointerQuery.matches ? 1.02 : 1.035;

  document.querySelectorAll('.interactive-photo-card').forEach((card) => {
    const isLeft = card.dataset.side === 'left';
    const restState = {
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
      target.x = 0;
      target.y = -4.5;
      target.z = POP_Z_PX;
      target.rx = rx;
      target.ry = ry;
      target.rz = 0;
      target.scale = POP_SCALE;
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
     5. CONTACT FORM (BACKEND-READY PAYLOAD & FETCH HOOK)
     ========================================================================== */
  const form = document.getElementById('contact-form');
  const formStatus = document.getElementById('form-status');
  const BACKEND_CONTACT_URL = '/api/contact';

  form?.addEventListener('submit', async (e) => {
    e.preventDefault();

    const submitBtn = form.querySelector('button[type="submit"]');
    const formData = new FormData(form);
    const payload = {
      name: String(formData.get('name') || '').trim(),
      email: String(formData.get('email') || '').trim(),
      phone: String(formData.get('phone') || '').trim(),
      subject: String(formData.get('subject') || '').trim(),
      message: String(formData.get('message') || '').trim(),
      submittedAt: new Date().toISOString()
    };

    if (!payload.name || !payload.email || !payload.subject || !payload.message) {
      if (formStatus) formStatus.textContent = 'Please fill out all required fields.';
      return;
    }

    if (submitBtn) submitBtn.disabled = true;
    if (formStatus) formStatus.textContent = 'Sending message...';

    try {
      // const response = await fetch(BACKEND_CONTACT_URL, {
      //   method: 'POST',
      //   headers: { 'Content-Type': 'application/json' },
      //   body: JSON.stringify(payload)
      // });
      // if (!response.ok) throw new Error('Request failed');

      if (formStatus) {
        formStatus.textContent = `Message ready for ${BACKEND_CONTACT_URL}. Connect your backend endpoint when ready.`;
      }
      form.reset();
    } catch (_err) {
      if (formStatus) {
        formStatus.textContent = 'Could not send message right now. Please try again.';
      }
    } finally {
      if (submitBtn) submitBtn.disabled = false;
    }
  });
})();
