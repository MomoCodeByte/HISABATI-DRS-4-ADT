(function () {
  'use strict';

  var PDF_WIDTH = 540.8980102539062;
  var PDF_HEIGHT = 750.6610107421875;
  var resizeFrame = 0;

  function fitPdfCanvas(page) {
    var canvas = page.querySelector('.pdf-dom-canvas');
    if (!canvas) return;

    var scale = Math.min(
      page.clientWidth / PDF_WIDTH,
      page.clientHeight / PDF_HEIGHT
    );
    var renderedWidth = PDF_WIDTH * scale;
    var left = Math.max(0, (page.clientWidth - renderedWidth) / 2);

    canvas.style.transform = 'translateX(' + left + 'px) scale(' + scale + ')';
  }

  function fitComposedPage(page) {
    var inner = page.querySelector('.page-inner');
    if (!inner || page.classList.contains('pdf-dom-page')) return;

    inner.style.transform = '';
    inner.style.transformOrigin = '';

    var pageRect = page.getBoundingClientRect();
    var children = Array.prototype.filter.call(
      inner.querySelectorAll('*'),
      function (element) {
        return getComputedStyle(element).display !== 'none' &&
          !element.classList.contains('page-narration-hook') &&
          !element.classList.contains('online-watermark');
      }
    );
    if (!children.length) return;

    var maxBottom = Math.max.apply(null, children.map(function (element) {
      return element.getBoundingClientRect().bottom - pageRect.top;
    }));
    var maxRight = Math.max.apply(null, children.map(function (element) {
      return element.getBoundingClientRect().right - pageRect.left;
    }));
    var scale = Math.min(
      1,
      (page.clientHeight - 2) / Math.max(maxBottom, 1),
      (page.clientWidth - 2) / Math.max(maxRight, 1)
    );

    if (scale < 0.999) {
      inner.style.transformOrigin = '0 0';
      inner.style.transform = 'scale(' + scale + ')';
    }
  }

  function ensureNarrationHook(page) {
    var existing = page.querySelector('[data-id$="_gp001_tx001"]');
    if (existing && existing.classList.contains('page-narration-hook')) return;
    var sectionId = page.getAttribute('data-section-id') || '';
    var match = sectionId.match(/^pg(\d{3})_sec001$/);
    if (!match) return;
    var audioId = 'pg' + match[1] + '_gp001_tx001';
    if (existing) existing.removeAttribute('data-id');
    var hook = document.createElement('div');
    hook.className = 'page-narration-hook';
    hook.setAttribute('data-id', audioId);
    page.insertBefore(hook, page.firstChild);
  }

  function configureMobileReadingRegion(page) {
    if (!page.classList.contains('pdf-dom-page')) return;
    var content = page.parentElement;
    if (!content) return;

    if (window.matchMedia('(max-width: 520px)').matches) {
      content.setAttribute('role', 'region');
      content.setAttribute('tabindex', '0');
      content.setAttribute(
        'aria-label',
        'Ukurasa wa kitabu uliokuzwa. Sogeza kushoto au kulia ili kusoma maudhui yote.'
      );
      content.setAttribute('data-mobile-page-reading-region', '');
      return;
    }

    if (content.hasAttribute('data-mobile-page-reading-region')) {
      content.removeAttribute('role');
      content.removeAttribute('tabindex');
      content.removeAttribute('aria-label');
      content.removeAttribute('data-mobile-page-reading-region');
    }
  }

  function repairBookPages() {
    Array.prototype.forEach.call(document.querySelectorAll('.book-page'), function (page) {
      ensureNarrationHook(page);
      configureMobileReadingRegion(page);
      fitPdfCanvas(page);
      fitComposedPage(page);
    });
  }

  function scheduleRepair() {
    if (resizeFrame) cancelAnimationFrame(resizeFrame);
    resizeFrame = requestAnimationFrame(function () {
      resizeFrame = 0;
      repairBookPages();
    });
  }

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', repairBookPages, { once: true });
  } else {
    repairBookPages();
  }

  window.addEventListener('load', repairBookPages, { once: true });
  window.addEventListener('resize', scheduleRepair);
  if (document.fonts && document.fonts.ready) {
    document.fonts.ready.then(repairBookPages);
  }
})();
/* Match browser glyph widths to the PDF-extracted span widths. */
(() => {
  const fitPdfTextSpans = async () => {
    const canvas = document.querySelector('.pdf-dom-canvas');
    if (!canvas) return;
    if (document.fonts && document.fonts.ready) {
      try { await document.fonts.ready; } catch (_) {}
    }
    const canvasRect = canvas.getBoundingClientRect();
    const canvasScale = canvas.offsetWidth ? canvasRect.width / canvas.offsetWidth : 1;
    document.querySelectorAll('.pdf-dom-page .pdf-span').forEach((span) => {
      if (span.dataset.pdfWidthFitted === 'true' || !span.textContent.trim()) return;
      const targetWidth = Number.parseFloat(span.style.width);
      if (!Number.isFinite(targetWidth) || targetWidth <= 0) return;
      const originalTransform = span.style.transform && span.style.transform !== 'none'
        ? span.style.transform
        : '';
      span.style.display = 'inline-block';
      span.style.width = 'max-content';
      span.style.whiteSpace = 'pre';
      const naturalWidth = span.getBoundingClientRect().width / (canvasScale || 1);
      if (!Number.isFinite(naturalWidth) || naturalWidth <= 0) return;
      const ratio = targetWidth / naturalWidth;
      if (ratio >= 0.72 && ratio <= 1.28 && Math.abs(1 - ratio) > 0.004) {
        span.style.transformOrigin = 'left top';
        span.style.transform = (originalTransform + ' scaleX(' + ratio + ')').trim();
      }
      span.style.width = naturalWidth + 'px';
      span.dataset.pdfWidthFitted = 'true';
    });
  };
  const startPdfTextFit = () => requestAnimationFrame(() => {
    fitPdfTextSpans();
    setTimeout(fitPdfTextSpans, 250);
  });
  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', startPdfTextFit, { once: true });
  } else {
    startPdfTextFit();
  }
})();

/* Refit PDF text by measured glyph width and mirror Rehema highlighting visibly. */
(() => {
  const highlightClass = 'rehema-visible-highlight';

  const installHighlightStyle = () => {
    if (document.getElementById('rehema-visible-highlight-style')) return;
    const style = document.createElement('style');
    style.id = 'rehema-visible-highlight-style';
    style.textContent = `
      .${highlightClass} {
        background: rgba(253, 224, 71, .72) !important;
        border-radius: 3px;
        box-shadow: 0 0 0 2px rgba(253, 224, 71, .28);
        transition: background-color 80ms linear;
      }
    `;
    document.head.appendChild(style);
  };

  const fitPdfTextSpansV2 = async () => {
    if (!document.querySelector('.pdf-dom-canvas')) return;
    if (document.fonts && document.fonts.ready) {
      try { await document.fonts.ready; } catch (_) {}
    }

    const context = document.createElement('canvas').getContext('2d');
    if (!context) return;

    document.querySelectorAll('.pdf-dom-page .pdf-span').forEach((span) => {
      const storedTarget = Number.parseFloat(span.dataset.pdfTargetWidth || '');
      const inlineTarget = Number.parseFloat(span.style.width);
      const targetWidth = Number.isFinite(storedTarget) ? storedTarget : inlineTarget;
      if (!Number.isFinite(targetWidth) || targetWidth <= 0 || !span.textContent) return;

      span.dataset.pdfTargetWidth = String(targetWidth);
      const originalText = span.dataset.pdfOriginalText || span.textContent;
      span.dataset.pdfOriginalText = originalText;
      const computed = getComputedStyle(span);
      context.font = [
        computed.fontStyle,
        computed.fontVariant,
        computed.fontWeight,
        computed.fontSize,
        computed.fontFamily
      ].join(' ');

      const pieces = Array.from(originalText.matchAll(/\S(?:.*?\S)?(?= {2,}|$)/g));
      if (pieces.length > 1) {
        const parentLeft = Number.parseFloat(span.style.left) || 0;
        const parentTop = Number.parseFloat(span.style.top) || 0;
        const operators = Array.from(span.parentElement.querySelectorAll(':scope > .pdf-span'))
          .filter((candidate) => {
            if (candidate === span || !/^[=+×÷−-]$/.test((candidate.textContent || '').trim())) {
              return false;
            }
            const left = Number.parseFloat(candidate.style.left) || 0;
            const top = Number.parseFloat(candidate.style.top) || 0;
            return Math.abs(top - parentTop) <= 1.5 &&
              left >= parentLeft && left <= parentLeft + targetWidth + 2;
          })
          .map((candidate) => ({
            left: (Number.parseFloat(candidate.style.left) || 0) - parentLeft,
            width: Number.parseFloat(candidate.dataset.pdfTargetWidth || candidate.style.width) || 0
          }))
          .sort((left, right) => left.left - right.left)
          .slice(0, pieces.length - 1);

        span.textContent = '';
        span.style.display = 'block';
        span.style.width = targetWidth + 'px';
        span.style.transform = 'none';
        span.style.overflow = 'visible';
        span.setAttribute('aria-label', originalText.trim());

        pieces.forEach((piece, index) => {
          const text = piece[0].trim();
          if (!text) return;
          const measuredPiece = context.measureText(text).width;
          if (!Number.isFinite(measuredPiece) || measuredPiece <= 0) return;
          const proportionalLeft = targetWidth * piece.index / Math.max(1, originalText.length);
          const proportionalWidth = targetWidth * piece[0].length / Math.max(1, originalText.length);
          const left = index > 0 && operators[index - 1]
            ? operators[index - 1].left + operators[index - 1].width + 2
            : proportionalLeft;
          const operatorBoundary = operators[index]
            ? operators[index].left - 2
            : targetWidth;
          const operatorSlotWidth = operatorBoundary - left;
          const slotWidth = operatorSlotWidth > Math.max(2, proportionalWidth * .6)
            ? operatorSlotWidth
            : proportionalWidth;
          const ratio = Math.max(.45, Math.min(1.45, slotWidth / measuredPiece));
          const child = document.createElement('span');
          child.className = 'pdf-span-part';
          child.textContent = text;
          child.style.position = 'absolute';
          child.style.left = left + 'px';
          child.style.top = '0';
          child.style.width = measuredPiece + 'px';
          child.style.whiteSpace = 'pre';
          child.style.transformOrigin = 'left top';
          child.style.transform = `scaleX(${ratio})`;
          span.appendChild(child);
          span.appendChild(document.createTextNode(' '));
        });
        span.dataset.pdfWidthFitted = 'v2-compound';
        return;
      }

      const measuredWidth = context.measureText(originalText).width;
      if (!Number.isFinite(measuredWidth) || measuredWidth <= 0) return;

      const ratio = Math.max(.45, Math.min(1.45, targetWidth / measuredWidth));
      span.style.display = 'inline-block';
      span.style.width = measuredWidth + 'px';
      span.style.whiteSpace = 'pre';
      span.style.transformOrigin = 'left top';
      span.style.transform = `scaleX(${ratio})`;
      span.dataset.pdfWidthFitted = 'v2';
    });
  };

  const visibleSegments = () => {
    const coordinateSegments = Array.from(document.querySelectorAll('.pdf-dom-text .pdf-span'))
      .filter((element) => {
        const text = (element.textContent || '').trim();
        return text && !/HISABATI DRS|\.indd|\d{2}\/\d{2}\/\d{4}/i.test(text);
      });
    if (coordinateSegments.length) return coordinateSegments;

    return Array.from(document.querySelectorAll(
      '.page-inner h1,.page-inner h2,.page-inner h3,.page-inner h4,' +
      '.page-inner p,.page-inner li,.page-inner dt,.page-inner dd,' +
      '.page-inner address,.page-inner figcaption,.page-inner th,.page-inner td'
    )).filter((element) => {
      const text = (element.textContent || '').trim();
      return text && !element.closest('.page-narration-hook');
    });
  };

  const wordWeight = (element) => {
    const words = (element.textContent || '').match(/[\p{L}\p{N}]+|[+×÷=<>]/gu);
    return Math.max(1, words ? words.length : 1);
  };

  const clearVisibleHighlight = () => {
    document.querySelectorAll('.' + highlightClass).forEach((element) => {
      element.classList.remove(highlightClass);
    });
  };

  const mirrorNarrationHighlight = () => {
    const hook = document.querySelector('.page-narration-hook');
    if (!hook) return;
    const narrationWords = Array.from(hook.querySelectorAll('[data-word-index]'));
    const active = hook.querySelector(
      ".bg-yellow-300,[class*='bg-yellow'],[data-highlighted='true']"
    );
    if (!active || !narrationWords.length) {
      clearVisibleHighlight();
      return;
    }

    const activeIndex = Number.parseInt(active.dataset.wordIndex || '', 10);
    if (!Number.isFinite(activeIndex)) return;
    const segments = visibleSegments();
    if (!segments.length) return;

    const weights = segments.map(wordWeight);
    const totalVisibleWords = weights.reduce((sum, value) => sum + value, 0);
    const progress = narrationWords.length > 1
      ? Math.max(0, Math.min(1, activeIndex / (narrationWords.length - 1)))
      : 0;
    const targetWord = progress * Math.max(0, totalVisibleWords - 1);

    let cumulative = 0;
    let target = segments[segments.length - 1];
    for (let index = 0; index < segments.length; index += 1) {
      cumulative += weights[index];
      if (targetWord < cumulative) {
        target = segments[index];
        break;
      }
    }

    document.querySelectorAll('.' + highlightClass).forEach((element) => {
      if (element !== target) element.classList.remove(highlightClass);
    });
    target.classList.add(highlightClass);
  };

  const startVisibleNarration = () => {
    installHighlightStyle();
    requestAnimationFrame(() => {
      fitPdfTextSpansV2();
      setTimeout(fitPdfTextSpansV2, 350);
    });

    const hook = document.querySelector('.page-narration-hook');
    if (!hook) return;
    const observer = new MutationObserver(mirrorNarrationHighlight);
    observer.observe(hook, {
      subtree: true,
      childList: true,
      attributes: true,
      attributeFilter: ['class', 'data-highlighted']
    });
    setInterval(mirrorNarrationHighlight, 120);
    mirrorNarrationHighlight();
  };

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', startVisibleNarration, { once: true });
  } else {
    startVisibleNarration();
  }
})();
/* Keep Rehema controls accessible and useful across page navigation. */
(() => {
  const labels = {
    back: 'Rudisha sauti sekunde 10',
    play: 'Cheza au sitisha sauti',
    forward: 'Rusha sauti mbele sekunde 10',
    stop: 'Simamisha sauti',
    speed: 'Chagua kasi ya kusoma',
    volume: 'Badili kiwango cha sauti'
  };

  const buttonForIcon = (className) => {
    const icon = document.querySelector('svg.' + className);
    return icon ? icon.closest('button') : null;
  };

  const labelButton = (button, label) => {
    if (!button) return;
    button.setAttribute('aria-label', label);
    button.setAttribute('title', label);
  };

  const repairAudioControls = () => {
    const back = buttonForIcon('lucide-skip-back');
    const forward = buttonForIcon('lucide-skip-forward');
    const play = buttonForIcon('lucide-play') || buttonForIcon('lucide-pause');
    const stop = buttonForIcon('lucide-square');
    const speed = document.querySelector('button[aria-label^="Kasi ya kucheza"]');
    const volume = document.querySelector('button[aria-label^="Sauti:"]');

    labelButton(back, labels.back);
    labelButton(play, labels.play);
    labelButton(forward, labels.forward);
    labelButton(stop, labels.stop);
    labelButton(speed, labels.speed);
    labelButton(volume, labels.volume);

  };

  let scheduled = false;
  const scheduleAudioControlRepair = () => {
    if (scheduled) return;
    scheduled = true;
    requestAnimationFrame(() => {
      scheduled = false;
      repairAudioControls();
    });
  };

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', repairAudioControls, { once: true });
  } else {
    repairAudioControls();
  }

  new MutationObserver(scheduleAudioControlRepair).observe(document.documentElement, {
    childList: true,
    subtree: true
  });
})();

(function keepBlankPageSixSilent() {
  const removePageSixNarrationHook = () => {
    if (!/(?:^|\/)pg006_sec001\.html$/i.test(window.location.pathname)) return;
    document
      .querySelectorAll('.page-narration-hook[data-id="pg006_gp001_tx001"]')
      .forEach((hook) => hook.remove());
  };

  removePageSixNarrationHook();
  new MutationObserver(removePageSixNarrationHook).observe(document.documentElement, {
    childList: true,
    subtree: true,
  });
  window.addEventListener('pageshow', removePageSixNarrationHook);
})();

/* Match the current ADT mobile reader chrome: a compact five-cell navigation
   bar plus a touch-friendly accessibility sheet for the learning tools. */
(function installResponsiveMobileReaderChrome() {
  'use strict';

  var MOBILE_QUERY = '(max-width: 767.98px)';
  var media = window.matchMedia(MOBILE_QUERY);
  var triggerBindings = new WeakSet();
  var scheduled = false;
  var allowNativeSettings = false;
  var previousFocus = null;
  var currentTrigger = null;
  var overlay = null;
  var sheet = null;
  var quickButtons = {};

  var style = document.createElement('style');
  style.id = 'adt-responsive-mobile-reader-chrome';
  style.textContent = `
    @media (max-width: 767.98px) {
      body {
        --nav-height: calc(3.25rem + env(safe-area-inset-bottom));
      }

      #nav-container > [data-adt-mobile-reader-dock] {
        box-sizing: border-box !important;
        display: grid !important;
        grid-template-columns: 2.75rem 2.75rem minmax(2.5rem, 1fr) 2.75rem 2.75rem !important;
        align-items: center !important;
        justify-content: stretch !important;
        inset-inline: 0 !important;
        width: 100vw !important;
        max-width: none !important;
        min-height: 3.25rem !important;
        height: auto !important;
        margin: 0 !important;
        gap: clamp(0.125rem, 1vw, 0.375rem) !important;
        padding: 0.25rem calc(0.25rem + env(safe-area-inset-right))
          calc(0.25rem + env(safe-area-inset-bottom))
          calc(0.25rem + env(safe-area-inset-left)) !important;
        overflow: hidden !important;
      }

      #nav-container > [data-adt-mobile-reader-dock] > div,
      #nav-container > [data-adt-mobile-reader-dock] [data-adt-mobile-nav-cluster] {
        display: contents !important;
      }

      #nav-container > [data-adt-mobile-reader-dock]
        :is([data-adt-mobile-main], [data-adt-mobile-previous], [data-adt-mobile-next], [data-adt-mobile-accessibility]) {
        box-sizing: border-box !important;
        display: inline-flex !important;
        grid-row: 1 !important;
        align-items: center !important;
        justify-content: center !important;
        width: 2.75rem !important;
        min-width: 2.75rem !important;
        max-width: 2.75rem !important;
        height: 2.75rem !important;
        margin: 0 !important;
        padding: 0 !important;
        visibility: visible !important;
        opacity: 1 !important;
      }

      #nav-container > [data-adt-mobile-reader-dock] [data-adt-mobile-main] {
        grid-column: 1 !important;
      }

      #nav-container > [data-adt-mobile-reader-dock] [data-adt-mobile-main] span {
        display: none !important;
      }

      #nav-container > [data-adt-mobile-reader-dock] [data-adt-mobile-previous] {
        grid-column: 2 !important;
      }

      #nav-container > [data-adt-mobile-reader-dock] [data-adt-mobile-page-count] {
        box-sizing: border-box !important;
        display: flex !important;
        grid-column: 3 !important;
        grid-row: 1 !important;
        align-items: center !important;
        justify-content: center !important;
        width: 100% !important;
        min-width: 0 !important;
        height: 2.75rem !important;
        margin: 0 !important;
        padding: 0 0.125rem !important;
        white-space: nowrap !important;
      }

      #nav-container > [data-adt-mobile-reader-dock] [data-adt-mobile-next] {
        grid-column: 4 !important;
      }

      #nav-container > [data-adt-mobile-reader-dock] [data-adt-mobile-accessibility] {
        grid-column: 5 !important;
      }

      #nav-container > [data-adt-mobile-reader-dock] [data-adt-mobile-feature] {
        display: none !important;
      }

      #nav-container > [data-adt-mobile-reader-dock] button svg {
        display: block !important;
        visibility: visible !important;
        opacity: 1 !important;
      }

      [data-adt-mobile-menu-overlay] {
        position: fixed;
        inset: 0;
        z-index: 70;
        display: flex;
        align-items: flex-end;
        justify-content: center;
        background: rgba(0, 0, 0, 0.28);
      }

      [data-adt-mobile-menu-overlay][hidden] {
        display: none !important;
      }

      [data-adt-mobile-menu-sheet] {
        box-sizing: border-box;
        width: 100%;
        max-height: min(72dvh, 27rem);
        overflow-y: auto;
        border-radius: 1.25rem 1.25rem 0 0;
        background: #242424;
        color: #fff;
        padding: 0 0.75rem calc(0.75rem + env(safe-area-inset-bottom));
        box-shadow: 0 -0.5rem 1.5rem rgba(0, 0, 0, 0.3);
        outline: none;
      }

      [data-adt-mobile-menu-handle] {
        position: relative;
        display: block;
        width: 100%;
        height: 2.75rem;
        margin: 0;
        border: 0;
        background: transparent;
        color: inherit;
        cursor: grab;
        touch-action: none;
      }

      [data-adt-mobile-menu-handle]::after {
        content: '';
        position: absolute;
        top: 0.75rem;
        left: 50%;
        width: 2.5rem;
        height: 0.3125rem;
        border-radius: 999px;
        background: rgba(255, 255, 255, 0.32);
        transform: translateX(-50%);
      }

      [data-adt-mobile-menu-title] {
        margin: 0 0 0.5rem;
        font-size: 0.875rem;
        font-weight: 600;
      }

      [data-adt-mobile-menu-grid] {
        display: grid;
        grid-template-columns: repeat(2, minmax(0, 1fr));
        gap: 0.5rem;
      }

      [data-adt-mobile-quick-action] {
        box-sizing: border-box;
        display: flex;
        min-width: 0;
        min-height: 4.5rem;
        flex-direction: column;
        align-items: center;
        justify-content: center;
        gap: 0.375rem;
        border: 0;
        border-radius: 0.75rem;
        background: transparent;
        color: #fff;
        padding: 0.5rem;
        font: inherit;
      }

      [data-adt-mobile-quick-action]:hover,
      [data-adt-mobile-quick-action]:focus-visible,
      [data-adt-mobile-quick-action][aria-pressed='true'] {
        background: #4a4a4a;
        outline: none;
      }

      [data-adt-mobile-quick-action]:focus-visible {
        box-shadow: inset 0 0 0 2px #fff;
      }

      [data-adt-mobile-quick-action] svg {
        width: 1.375rem;
        height: 1.375rem;
      }

      [data-adt-mobile-quick-action] span {
        max-width: 100%;
        overflow-wrap: anywhere;
        font-size: 0.75rem;
        line-height: 1.25;
        text-align: center;
      }

      [data-adt-mobile-quick-action='settings'] {
        grid-column: 1 / -1;
        justify-self: center;
        width: min(9rem, 50%);
      }

      [role='dialog'][data-dock-panel] {
        box-sizing: border-box !important;
        position: fixed !important;
        inset: auto 0 calc(3.25rem + env(safe-area-inset-bottom)) 0 !important;
        width: 100vw !important;
        max-width: 100vw !important;
        max-height: calc(100dvh - 3.75rem - env(safe-area-inset-bottom)) !important;
        border-radius: 1rem 1rem 0 0 !important;
        transform: none !important;
        overflow: hidden !important;
      }

      #interface-container :has(> [role='dialog'][data-dock-panel]) {
        inset: 0 auto auto 0 !important;
        transform: none !important;
      }

      [role='dialog'][data-dock-panel] > div {
        box-sizing: border-box !important;
        width: 100% !important;
        max-width: none !important;
        height: min(72dvh, 37.5rem) !important;
        max-height: calc(100dvh - 3.75rem - env(safe-area-inset-bottom)) !important;
      }
    }
  `;
  document.head.appendChild(style);

  var actionDefinitions = [
    { key: 'glossary', label: 'Kamusi' },
    { key: 'tts', label: 'Matini kwenda sauti' },
    { key: 'sign', label: 'Lugha ya alama' },
    { key: 'language', label: 'Lugha' },
    { key: 'settings', label: 'Mipangilio' }
  ];

  function findOriginalButton(key) {
    var buttons = Array.prototype.slice.call(
      document.querySelectorAll('#nav-container button[data-dock-trigger]')
    );
    return buttons.find(function (button) {
      var label = (button.getAttribute('aria-label') || '').trim().toLowerCase();
      if (key === 'glossary') return label === 'kamusi';
      if (key === 'tts') {
        return label.indexOf('maandishi kwa sauti') !== -1 || label.indexOf('matini kwenda sauti') !== -1;
      }
      if (key === 'sign') return label === 'lugha ya alama';
      if (key === 'language') return label === 'lugha';
      if (key === 'settings') return label === 'menyu ya ufikivu';
      return false;
    }) || null;
  }

  function closeMenu(restoreFocus) {
    if (!overlay || overlay.hidden) return;
    overlay.hidden = true;
    sheet.style.transform = '';
    sheet.style.opacity = '';
    document.body.removeAttribute('data-adt-mobile-menu-open');
    if (currentTrigger) currentTrigger.setAttribute('aria-expanded', 'false');
    if (restoreFocus !== false && previousFocus && previousFocus.isConnected) {
      previousFocus.focus();
    }
  }

  function openMenu(trigger) {
    if (!media.matches || !overlay) return;
    previousFocus = document.activeElement;
    currentTrigger = trigger;
    syncQuickButtons();
    overlay.hidden = false;
    document.body.setAttribute('data-adt-mobile-menu-open', '');
    trigger.setAttribute('aria-expanded', 'true');
    requestAnimationFrame(function () {
      var firstAction = sheet.querySelector('[data-adt-mobile-quick-action]');
      (firstAction || sheet).focus();
    });
  }

  function activateAction(key) {
    var original = findOriginalButton(key);
    if (!original) return;
    closeMenu(false);
    if (key === 'settings') allowNativeSettings = true;
    original.click();
    queueMicrotask(function () {
      allowNativeSettings = false;
    });
    window.setTimeout(scheduleInstall, 0);
  }

  function createMenu() {
    if (overlay) return;
    overlay = document.createElement('div');
    overlay.hidden = true;
    overlay.setAttribute('data-adt-mobile-menu-overlay', '');

    sheet = document.createElement('section');
    sheet.id = 'adt-mobile-menu-sheet';
    sheet.setAttribute('data-adt-mobile-menu-sheet', '');
    sheet.setAttribute('role', 'dialog');
    sheet.setAttribute('aria-modal', 'true');
    sheet.setAttribute('aria-labelledby', 'adt-mobile-menu-title');
    sheet.setAttribute('tabindex', '-1');

    var handle = document.createElement('button');
    handle.type = 'button';
    handle.setAttribute('data-adt-mobile-menu-handle', '');
    handle.setAttribute('aria-label', 'Buruta chini ili kufunga menyu ya ufikivu');
    handle.setAttribute('title', 'Buruta chini ili kufunga menyu ya ufikivu');

    var title = document.createElement('h2');
    title.id = 'adt-mobile-menu-title';
    title.setAttribute('data-adt-mobile-menu-title', '');
    title.textContent = 'Menyu ya ufikivu';

    var grid = document.createElement('div');
    grid.setAttribute('data-adt-mobile-menu-grid', '');
    actionDefinitions.forEach(function (definition) {
      var button = document.createElement('button');
      button.type = 'button';
      button.setAttribute('data-adt-mobile-quick-action', definition.key);
      button.setAttribute('aria-label', definition.label);
      var label = document.createElement('span');
      label.textContent = definition.label;
      button.appendChild(label);
      button.addEventListener('click', function () {
        activateAction(definition.key);
      });
      quickButtons[definition.key] = button;
      grid.appendChild(button);
    });

    sheet.appendChild(handle);
    sheet.appendChild(title);
    sheet.appendChild(grid);
    overlay.appendChild(sheet);
    document.body.appendChild(overlay);

    overlay.addEventListener('click', function (event) {
      if (event.target === overlay) closeMenu(true);
    });

    var drag = null;
    handle.addEventListener('pointerdown', function (event) {
      if (!media.matches || (event.button !== undefined && event.button !== 0)) return;
      drag = { startY: event.clientY, lastY: event.clientY };
      sheet.style.transition = 'none';
      try { handle.setPointerCapture(event.pointerId); } catch (_) { /* optional */ }
      event.preventDefault();
    });
    handle.addEventListener('pointermove', function (event) {
      if (!drag) return;
      drag.lastY = event.clientY;
      var distance = Math.max(0, event.clientY - drag.startY);
      sheet.style.transform = 'translateY(' + distance + 'px)';
      sheet.style.opacity = String(Math.max(0.7, 1 - distance / Math.max(sheet.offsetHeight, 1)));
      event.preventDefault();
    });
    handle.addEventListener('pointerup', function (event) {
      if (!drag) return;
      var distance = Math.max(0, event.clientY - drag.startY);
      drag = null;
      if (distance > Math.min(120, sheet.offsetHeight * 0.25)) {
        closeMenu(true);
      } else {
        sheet.style.transition = 'transform 180ms ease-out, opacity 180ms ease-out';
        sheet.style.transform = 'translateY(0)';
        sheet.style.opacity = '1';
        window.setTimeout(function () { sheet.style.transition = ''; }, 200);
      }
      event.preventDefault();
    });
    handle.addEventListener('pointercancel', function () {
      drag = null;
      sheet.style.transform = '';
      sheet.style.opacity = '';
      sheet.style.transition = '';
    });

    document.addEventListener('keydown', function (event) {
      if (!overlay || overlay.hidden) return;
      if (event.key === 'Escape') {
        event.preventDefault();
        closeMenu(true);
        return;
      }
      if (event.key !== 'Tab') return;
      var focusable = Array.prototype.slice.call(
        sheet.querySelectorAll('button:not([disabled]), [tabindex="0"]')
      );
      if (!focusable.length) return;
      var first = focusable[0];
      var last = focusable[focusable.length - 1];
      if (event.shiftKey && document.activeElement === first) {
        event.preventDefault();
        last.focus();
      } else if (!event.shiftKey && document.activeElement === last) {
        event.preventDefault();
        first.focus();
      }
    });
  }

  function syncQuickButtons() {
    actionDefinitions.forEach(function (definition) {
      var quick = quickButtons[definition.key];
      var original = findOriginalButton(definition.key);
      if (!quick || !original) return;
      var sourceIcon = original.querySelector('svg');
      var currentIcon = quick.querySelector('svg');
      var sourceMarkup = sourceIcon ? sourceIcon.outerHTML : '';
      if (sourceMarkup && (!currentIcon || currentIcon.outerHTML !== sourceMarkup)) {
        if (currentIcon) currentIcon.remove();
        quick.insertBefore(sourceIcon.cloneNode(true), quick.firstChild);
      }
      var pressed = original.getAttribute('aria-pressed');
      if (pressed === 'true' || pressed === 'false') quick.setAttribute('aria-pressed', pressed);
      else quick.removeAttribute('aria-pressed');
    });
  }

  function markReaderDock() {
    var group = document.querySelector('#nav-container > [role="group"][class~="bottom-0"]') ||
      document.querySelector('#nav-container > [role="group"]');
    if (!group) return;

    var main = group.querySelector('button[aria-label="Menyu Kuu"]');
    var previous = group.querySelector('button[aria-label="Ukurasa uliopita"], button[aria-label="Ukurasa uliotangulia"]');
    var next = group.querySelector('button[aria-label="Ukurasa unaofuata"]');
    var accessibility = findOriginalButton('settings');
    var navCluster = next ? next.parentElement : null;
    var pageCount = navCluster ? Array.prototype.find.call(navCluster.children, function (child) {
      return child.tagName !== 'BUTTON' && /\d+\s*\/\s*\d+/.test(child.textContent || '');
    }) : null;

    if (!main || !previous || !next || !accessibility || !pageCount) return;
    group.setAttribute('data-adt-mobile-reader-dock', '');
    group.setAttribute('aria-label', 'Vidhibiti vya kisomaji');
    navCluster.setAttribute('data-adt-mobile-nav-cluster', '');
    main.setAttribute('data-adt-mobile-main', '');
    previous.setAttribute('data-adt-mobile-previous', '');
    next.setAttribute('data-adt-mobile-next', '');
    pageCount.setAttribute('data-adt-mobile-page-count', '');
    accessibility.setAttribute('data-adt-mobile-accessibility', '');
    accessibility.setAttribute('aria-haspopup', 'dialog');
    accessibility.setAttribute('aria-controls', 'adt-mobile-menu-sheet');
    accessibility.setAttribute('aria-expanded', overlay && !overlay.hidden ? 'true' : 'false');

    ['glossary', 'tts', 'sign', 'language'].forEach(function (key) {
      var button = findOriginalButton(key);
      if (button) button.setAttribute('data-adt-mobile-feature', key);
    });

    if (!triggerBindings.has(accessibility)) {
      triggerBindings.add(accessibility);
      accessibility.addEventListener('click', function (event) {
        if (!media.matches || allowNativeSettings) return;
        event.preventDefault();
        event.stopImmediatePropagation();
        if (overlay && !overlay.hidden) closeMenu(true);
        else openMenu(accessibility);
      }, true);
    }
    currentTrigger = accessibility;
    syncQuickButtons();
  }

  function install() {
    scheduled = false;
    createMenu();
    markReaderDock();
    if (!media.matches) closeMenu(false);
  }

  function scheduleInstall() {
    if (scheduled) return;
    scheduled = true;
    requestAnimationFrame(install);
  }

  new MutationObserver(scheduleInstall).observe(document.documentElement, {
    childList: true,
    subtree: true
  });
  if (typeof media.addEventListener === 'function') media.addEventListener('change', scheduleInstall);
  else if (typeof media.addListener === 'function') media.addListener(scheduleInstall);

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', scheduleInstall, { once: true });
  } else {
    scheduleInstall();
  }
})();
