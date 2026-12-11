/**
 * Timeline window navigation — FLIP (First, Last, Invert, Play)
 * Expands/minimizes existing .chapter sections via transform only.
 * Does not alter chapter layouts or duplicate content.
 */
(() => {
  'use strict';

  const CHAPTER_META = [
    { id: 'cap-01', num: '01', label: 'Abertura' },
    { id: 'cap-02', num: '02', label: 'Portfólio' },
    { id: 'cap-03', num: '03', label: 'Operação' },
    { id: 'cap-04', num: '04', label: 'Governança' },
    { id: 'cap-05', num: '05', label: '2027' },
    { id: 'cap-06', num: '06', label: 'Estratégicos' },
    { id: 'cap-07', num: '07', label: 'Encerramento' },
  ];

  const DURATION = 820;
  const EASING = 'cubic-bezier(0.22, 1, 0.36, 1)';
  const INTRO_DELAY = 520;

  const reduceMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;

  const presentation = document.querySelector('.presentation');
  const chapters = CHAPTER_META.map((meta) => document.getElementById(meta.id)).filter(Boolean);

  if (!presentation || chapters.length !== CHAPTER_META.length) {
    return;
  }

  let currentIndex = -1;
  let selectedIndex = 0;
  let animating = false;
  let rail = null;
  let slots = [];
  let progressFill = null;

  /* --------------------------------------------------------------------------
     DOM: timeline rail (navigation layer only)
     -------------------------------------------------------------------------- */

  function buildRail() {
    rail = document.createElement('div');
    rail.className = 'timeline-rail';
    rail.setAttribute('role', 'navigation');
    rail.setAttribute('aria-label', 'Linha do tempo dos capítulos');

    rail.innerHTML = `
      <div class="timeline-rail__ambient" aria-hidden="true"></div>
      <div class="timeline-rail__panel">
        <header class="timeline-rail__header">
          <p class="timeline-rail__title">Linha do tempo</p>
          <p class="timeline-rail__hint">Clique em um capítulo ou use as setas</p>
        </header>
        <div class="timeline-rail__track-wrap">
          <div class="timeline-rail__line" aria-hidden="true">
            <span class="timeline-rail__line-progress"></span>
          </div>
          <ol class="timeline-rail__slots"></ol>
        </div>
      </div>
    `;

    const list = rail.querySelector('.timeline-rail__slots');
    progressFill = rail.querySelector('.timeline-rail__line-progress');

    CHAPTER_META.forEach((meta, index) => {
      const li = document.createElement('li');
      li.className = 'timeline-slot';
      li.dataset.index = String(index);
      if (index % 2 === 0) li.classList.add('timeline-slot--up');
      else li.classList.add('timeline-slot--down');

      li.innerHTML = `
        <button type="button" class="timeline-slot__hit" aria-label="Capítulo ${meta.num}: ${meta.label}">
          <span class="timeline-slot__frame" data-slot-frame="${index}"></span>
          <span class="timeline-slot__node" aria-hidden="true"></span>
          <span class="timeline-slot__meta">
            <span class="timeline-slot__num">${meta.num}</span>
            <span class="timeline-slot__label">${meta.label}</span>
          </span>
        </button>
      `;

      list.appendChild(li);
    });

    document.body.appendChild(rail);
    slots = Array.from(rail.querySelectorAll('[data-slot-frame]'));

    rail.addEventListener('click', (event) => {
      const hit = event.target.closest('.timeline-slot__hit');
      if (!hit) return;
      const item = hit.closest('.timeline-slot');
      const index = Number(item?.dataset.index);
      if (Number.isInteger(index)) goTo(index);
    });
  }

  /* --------------------------------------------------------------------------
     Geometry helpers
     -------------------------------------------------------------------------- */

  function fullRect() {
    return {
      left: 0,
      top: 0,
      width: window.innerWidth,
      height: window.innerHeight,
    };
  }

  function minimizeTransformFor(index) {
    const frame = slots[index];
    if (!frame) {
      return { transform: 'translate(0px, 0px) scale(0.12)', borderRadius: '10px' };
    }

    const slot = frame.getBoundingClientRect();
    const full = fullRect();
    const scale = Math.min(slot.width / full.width, slot.height / full.height);
    const scaledW = full.width * scale;
    const scaledH = full.height * scale;
    const tx = slot.left + (slot.width - scaledW) / 2;
    const ty = slot.top + (slot.height - scaledH) / 2;

    return {
      transform: `translate(${tx}px, ${ty}px) scale(${scale})`,
      borderRadius: `${Math.max(6, 10 / scale)}px`,
    };
  }

  function openTransform() {
    return {
      transform: 'translate(0px, 0px) scale(1)',
      borderRadius: '0px',
    };
  }

  /* --------------------------------------------------------------------------
     Visual state (no layout mutation of chapter internals)
     -------------------------------------------------------------------------- */

  function applyMinimizedStyles(chapter, index, useTransition) {
    const target = minimizeTransformFor(index);
    chapter.classList.add('is-minimized');
    chapter.classList.remove('is-open', 'is-animating');
    chapter.setAttribute('aria-hidden', 'true');
    chapter.inert = true;

    if (useTransition && !reduceMotion) {
      chapter.style.transition = `transform ${DURATION}ms ${EASING}, border-radius ${DURATION}ms ${EASING}`;
    } else {
      chapter.style.transition = 'none';
    }

    chapter.style.transform = target.transform;
    chapter.style.borderRadius = target.borderRadius;
    chapter.style.zIndex = String(10 + index);
  }

  function applyOpenStyles(chapter) {
    chapter.classList.add('is-open');
    chapter.classList.remove('is-minimized', 'is-animating');
    chapter.removeAttribute('aria-hidden');
    chapter.inert = false;
    chapter.style.transition = 'none';
    chapter.style.transform = openTransform().transform;
    chapter.style.borderRadius = openTransform().borderRadius;
    chapter.style.zIndex = '40';
  }

  function updateChrome() {
    const active = currentIndex >= 0 ? currentIndex : selectedIndex;
    document.documentElement.style.setProperty('--active-chapter', String(active + 1));
    document.documentElement.dataset.activeChapter = String(active + 1);
    document.body.classList.toggle('timeline-overview', currentIndex < 0);
    document.body.classList.toggle('timeline-presenting', currentIndex >= 0);

    if (progressFill) {
      const ratio = (active + 1) / chapters.length;
      progressFill.style.transform = `scaleX(${ratio})`;
    }

    rail?.querySelectorAll('.timeline-slot').forEach((slot, index) => {
      const isCurrent = index === currentIndex;
      const isSelected = index === selectedIndex;
      slot.classList.toggle('is-current', isCurrent);
      slot.classList.toggle('is-selected', isSelected && currentIndex < 0);
      slot.classList.toggle('is-visited', currentIndex >= 0 ? index < currentIndex : index < selectedIndex);
      slot.classList.toggle('is-ahead', currentIndex >= 0 ? index > currentIndex : index > selectedIndex);
    });

    document.querySelectorAll('.dock-link').forEach((link, index) => {
      const activeLink = index === (currentIndex >= 0 ? currentIndex : selectedIndex);
      link.classList.toggle('is-active', activeLink);
      link.setAttribute('aria-current', activeLink ? 'true' : 'false');
    });

    const reel = document.querySelector('.dock-counter-reel');
    if (reel) {
      reel.style.transform = `translateY(${-(currentIndex >= 0 ? currentIndex : selectedIndex) * 1.4}em)`;
    }

    const fill = document.querySelector('.dock-progress-fill');
    if (fill) {
      const ratio = ((currentIndex >= 0 ? currentIndex : selectedIndex) + 1) / chapters.length;
      fill.style.transform = `scaleX(${ratio})`;
    }
  }

  function placeAllMinimized() {
    chapters.forEach((chapter, index) => applyMinimizedStyles(chapter, index, false));
  }

  /* --------------------------------------------------------------------------
     FLIP navigation
     -------------------------------------------------------------------------- */

  function animateElement(element, keyframes, duration) {
    if (reduceMotion || duration === 0) {
      const last = keyframes[keyframes.length - 1];
      element.style.transform = last.transform;
      element.style.borderRadius = last.borderRadius;
      return Promise.resolve();
    }

    const animation = element.animate(keyframes, {
      duration,
      easing: EASING,
      fill: 'forwards',
    });

    return animation.finished.then(() => {
      animation.commitStyles();
      animation.cancel();
    });
  }

  async function goTo(nextIndex, { instant = false } = {}) {
    if (animating) return;
    if (nextIndex < 0 || nextIndex >= chapters.length) return;
    if (nextIndex === currentIndex && currentIndex >= 0) return;

    animating = true;
    selectedIndex = nextIndex;

    const duration = instant || reduceMotion ? 0 : DURATION;
    const nextChapter = chapters[nextIndex];
    const prevIndex = currentIndex;
    const prevChapter = prevIndex >= 0 ? chapters[prevIndex] : null;

    document.body.classList.add('timeline-transitioning');
    updateChrome();

    // Ensure geometry is current before measuring slots
    placeAllMinimized();
    if (prevChapter) {
      applyOpenStyles(prevChapter);
      prevChapter.classList.add('is-animating');
      prevChapter.style.zIndex = '50';
    }

    nextChapter.classList.add('is-animating');
    nextChapter.classList.remove('is-minimized');
    nextChapter.style.zIndex = '55';
    nextChapter.inert = true;

    const openingFrom = minimizeTransformFor(nextIndex);
    const openingTo = openTransform();
    nextChapter.style.transform = openingFrom.transform;
    nextChapter.style.borderRadius = openingFrom.borderRadius;

    // Force style flush before play
    void nextChapter.offsetWidth;

    const tasks = [
      animateElement(nextChapter, [openingFrom, openingTo], duration),
    ];

    if (prevChapter && prevIndex !== nextIndex) {
      const closingFrom = openTransform();
      const closingTo = minimizeTransformFor(prevIndex);
      tasks.push(animateElement(prevChapter, [closingFrom, closingTo], duration));
    }

    try {
      await Promise.all(tasks);
    } catch {
      /* animation cancelled on rapid nav — safe to continue */
    }

    chapters.forEach((chapter, index) => {
      if (index === nextIndex) applyOpenStyles(chapter);
      else applyMinimizedStyles(chapter, index, false);
    });

    currentIndex = nextIndex;
    selectedIndex = nextIndex;
    animating = false;
    document.body.classList.remove('timeline-transitioning');
    updateChrome();

    const hash = `#${CHAPTER_META[nextIndex].id}`;
    if (location.hash !== hash) {
      history.replaceState(null, '', hash);
    }
  }

  async function showOverview() {
    if (animating || currentIndex < 0) return;

    animating = true;
    document.body.classList.add('timeline-transitioning');

    const openChapterEl = chapters[currentIndex];
    const from = openTransform();
    const to = minimizeTransformFor(currentIndex);

    openChapterEl.classList.add('is-animating');
    openChapterEl.style.zIndex = '50';

    try {
      await animateElement(openChapterEl, [from, to], reduceMotion ? 0 : DURATION);
    } catch {
      /* ignore */
    }

    applyMinimizedStyles(openChapterEl, currentIndex, false);
    selectedIndex = currentIndex;
    currentIndex = -1;
    animating = false;
    document.body.classList.remove('timeline-transitioning');
    updateChrome();
  }

  function goNext() {
    if (currentIndex < 0) {
      goTo(selectedIndex);
      return;
    }
    if (currentIndex < chapters.length - 1) goTo(currentIndex + 1);
  }

  function goPrev() {
    if (currentIndex < 0) {
      goTo(selectedIndex);
      return;
    }
    if (currentIndex > 0) goTo(currentIndex - 1);
  }

  /* --------------------------------------------------------------------------
     Event wiring
     -------------------------------------------------------------------------- */

  function indexFromHash() {
    const id = location.hash.replace(/^#/, '');
    const index = CHAPTER_META.findIndex((meta) => meta.id === id);
    return index >= 0 ? index : 0;
  }

  function onAnchorClick(event) {
    const anchor = event.target.closest('a[href^="#cap-"]');
    if (!anchor) return;

    const id = anchor.getAttribute('href')?.slice(1);
    const index = CHAPTER_META.findIndex((meta) => meta.id === id);
    if (index < 0) return;

    event.preventDefault();
    goTo(index);
  }

  function onKeydown(event) {
    const tag = event.target?.tagName;
    if (tag === 'INPUT' || tag === 'TEXTAREA' || event.target?.isContentEditable) return;

    switch (event.key) {
      case 'ArrowRight':
      case 'PageDown':
        event.preventDefault();
        goNext();
        break;
      case 'ArrowLeft':
      case 'PageUp':
        event.preventDefault();
        goPrev();
        break;
      case 'Home':
        event.preventDefault();
        goTo(0);
        break;
      case 'End':
        event.preventDefault();
        goTo(chapters.length - 1);
        break;
      case 'Escape':
        event.preventDefault();
        showOverview();
        break;
      case 'Enter':
      case ' ':
        if (currentIndex < 0) {
          event.preventDefault();
          goTo(selectedIndex);
        }
        break;
      default:
        break;
    }
  }

  function onResize() {
    if (animating) return;
    chapters.forEach((chapter, index) => {
      if (index === currentIndex) applyOpenStyles(chapter);
      else applyMinimizedStyles(chapter, index, false);
    });
  }

  function init() {
    document.body.classList.add('timeline-nav');
    buildRail();

    chapters.forEach((chapter, index) => {
      chapter.dataset.timelineIndex = String(index);
      chapter.classList.add('timeline-chapter');
    });

    // Disable native horizontal scroll navigation; FLIP owns movement.
    presentation.setAttribute('tabindex', '-1');
    presentation.style.scrollSnapType = 'none';

    placeAllMinimized();
    selectedIndex = indexFromHash();
    updateChrome();

    document.addEventListener('click', onAnchorClick);
    document.addEventListener('keydown', onKeydown);
    window.addEventListener('resize', onResize, { passive: true });
    window.addEventListener('hashchange', () => {
      const index = indexFromHash();
      if (index !== currentIndex) goTo(index);
    });

    // Wheel / trackpad: map horizontal intent to chapter changes
    let wheelLock = false;
    presentation.addEventListener(
      'wheel',
      (event) => {
        if (animating || wheelLock) return;
        const dominant = Math.abs(event.deltaX) > Math.abs(event.deltaY)
          ? event.deltaX
          : event.deltaY;
        if (Math.abs(dominant) < 18) return;
        event.preventDefault();
        wheelLock = true;
        if (dominant > 0) goNext();
        else goPrev();
        window.setTimeout(() => {
          wheelLock = false;
        }, DURATION + 40);
      },
      { passive: false }
    );

    const startIndex = selectedIndex;
    window.setTimeout(() => {
      goTo(startIndex, { instant: false });
    }, reduceMotion ? 0 : INTRO_DELAY);
  }

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', init, { once: true });
  } else {
    init();
  }
})();
