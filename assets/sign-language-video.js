(function () {
  "use strict";

  var VIDEO_SELECTOR = 'video[src*="/video/"]';
  var enhancedHandles = new WeakSet();
  var scheduled = false;

  function getDock() {
    var existing = document.querySelector('[data-sign-language-dock]');
    if (existing) return existing;

    var dock = document.createElement('aside');
    dock.className = 'sign-language-video-dock';
    dock.setAttribute('data-sign-language-dock', '');
    dock.setAttribute('role', 'region');
    dock.setAttribute('aria-label', 'Video ya lugha ya alama');

    var main = document.querySelector('main');
    var interfaceContainer = document.getElementById('interface-container');
    if (main && main.parentNode) {
      main.parentNode.insertBefore(dock, main);
    } else if (interfaceContainer && interfaceContainer.parentNode) {
      interfaceContainer.parentNode.insertBefore(dock, interfaceContainer);
    } else {
      document.body.appendChild(dock);
    }
    return dock;
  }

  function viewportSize() {
    var viewport = window.visualViewport;
    return {
      left: viewport ? viewport.offsetLeft : 0,
      top: viewport ? viewport.offsetTop : 0,
      width: viewport ? viewport.width : window.innerWidth,
      height: viewport ? viewport.height : window.innerHeight
    };
  }

  function clamp(value, minimum, maximum) {
    return Math.max(minimum, Math.min(value, maximum));
  }

  function movePlayer(player, x, y) {
    var size = viewportSize();
    var width = player.offsetWidth;
    var height = player.offsetHeight;
    var nextX = clamp(x, size.left, Math.max(size.left, size.left + size.width - width));
    var nextY = clamp(y, size.top, Math.max(size.top, size.top + size.height - height));
    player.style.left = nextX + 'px';
    player.style.top = nextY + 'px';
    player.style.right = 'auto';
    player.style.bottom = 'auto';
  }

  function floatPlayer(player) {
    var rect = player.getBoundingClientRect();
    if (!player.hasAttribute('data-sign-language-floating')) {
      player.setAttribute('data-sign-language-floating', '');
      document.body.appendChild(player);
    }
    movePlayer(player, rect.left, rect.top);
    return player.getBoundingClientRect();
  }

  function dockPlayerElement(player) {
    player.removeAttribute('data-sign-language-floating');
    player.removeAttribute('data-sign-language-dragging');
    player.style.removeProperty('left');
    player.style.removeProperty('top');
    player.style.removeProperty('right');
    player.style.removeProperty('bottom');
    getDock().appendChild(player);
  }

  function keepPlayerOnScreen(player) {
    if (!player.hasAttribute('data-sign-language-floating')) return;
    window.requestAnimationFrame(function () {
      if (!player.isConnected) return;
      var rect = player.getBoundingClientRect();
      movePlayer(player, rect.left, rect.top);
    });
  }

  function enhanceHandle(handle, player) {
    if (enhancedHandles.has(handle) || !player || !player.querySelector('video')) return;
    enhancedHandles.add(handle);
    handle.setAttribute('data-sign-language-drag-handle', '');
    player.setAttribute('data-sign-language-player', '');
    var drag = null;

    function start(clientX, clientY) {
      var rect = floatPlayer(player);
      drag = { x: clientX - rect.left, y: clientY - rect.top };
      player.setAttribute('data-sign-language-dragging', '');
    }

    function move(clientX, clientY) {
      if (drag) movePlayer(player, clientX - drag.x, clientY - drag.y);
    }

    function finish() {
      drag = null;
      player.removeAttribute('data-sign-language-dragging');
    }

    handle.addEventListener('pointerdown', function (event) {
      if (event.pointerType === 'mouse' && event.button !== 0) return;
      start(event.clientX, event.clientY);
      if (handle.setPointerCapture) handle.setPointerCapture(event.pointerId);
      event.preventDefault();
    });
    handle.addEventListener('pointermove', function (event) {
      if (!drag) return;
      move(event.clientX, event.clientY);
      event.preventDefault();
    });
    handle.addEventListener('pointerup', function (event) {
      if (!drag) return;
      move(event.clientX, event.clientY);
      finish();
      event.preventDefault();
    });
    handle.addEventListener('pointercancel', finish);
    handle.addEventListener('keydown', function (event) {
      var directions = {
        ArrowLeft: [-20, 0],
        ArrowRight: [20, 0],
        ArrowUp: [0, -20],
        ArrowDown: [0, 20]
      };
      if (event.key === 'Escape' && player.hasAttribute('data-sign-language-floating')) {
        dockPlayerElement(player);
        event.preventDefault();
        return;
      }
      if (event.key === 'Enter' || event.key === ' ') {
        if (player.hasAttribute('data-sign-language-floating')) {
          dockPlayerElement(player);
        } else {
          floatPlayer(player);
        }
        event.preventDefault();
        return;
      }
      if (!directions[event.key]) return;
      var rect = player.hasAttribute('data-sign-language-floating')
        ? player.getBoundingClientRect()
        : floatPlayer(player);
      var step = event.shiftKey ? 5 : 20;
      var direction = directions[event.key];
      movePlayer(
        player,
        rect.left + direction[0] * step / 20,
        rect.top + direction[1] * step / 20
      );
      event.preventDefault();
    });

    var video = player.querySelector('video');
    if (video) video.addEventListener('loadedmetadata', function () {
      keepPlayerOnScreen(player);
    });
  }

  function findPlayer(video) {
    var element = video.parentElement;
    while (element && element !== document.body) {
      if (
        element.hasAttribute('data-sign-language-player') ||
        window.getComputedStyle(element).position === 'fixed'
      ) {
        return element;
      }
      element = element.parentElement;
    }
    return video.parentElement;
  }

  function preparePlayer(video) {
    var player = findPlayer(video);
    if (!player) return;

    player.setAttribute('data-sign-language-player', '');
    var handle = Array.prototype.find.call(player.children, function (child) {
      return child.getAttribute && child.getAttribute('role') === 'button';
    });
    if (handle) enhanceHandle(handle, player);

    if (!player.hasAttribute('data-sign-language-floating')) {
      var dock = getDock();
      if (player.parentElement !== dock) dock.appendChild(player);
    } else {
      keepPlayerOnScreen(player);
    }
  }

  function install() {
    scheduled = false;
    Array.prototype.forEach.call(document.querySelectorAll(VIDEO_SELECTOR), preparePlayer);
  }

  function scheduleInstall() {
    if (scheduled) return;
    scheduled = true;
    window.requestAnimationFrame(install);
  }

  new MutationObserver(scheduleInstall).observe(document.documentElement, {
    childList: true,
    subtree: true
  });
  window.addEventListener('resize', scheduleInstall);
  window.addEventListener('orientationchange', scheduleInstall);
  if (window.visualViewport) window.visualViewport.addEventListener('resize', scheduleInstall);
  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', scheduleInstall, { once: true });
  } else {
    scheduleInstall();
  }
})();
