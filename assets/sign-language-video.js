(function () {
  "use strict";

  var VIDEO_SELECTOR = 'video[src*="/video/"]';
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

  function dockPlayer(video) {
    var player = findPlayer(video);
    if (!player) return;

    player.setAttribute('data-sign-language-player', '');
    var handle = Array.prototype.find.call(player.children, function (child) {
      return child.getAttribute && child.getAttribute('role') === 'button';
    });
    if (handle) handle.setAttribute('data-sign-language-drag-handle', '');

    var dock = getDock();
    if (player.parentElement !== dock) dock.appendChild(player);
  }

  function install() {
    scheduled = false;
    Array.prototype.forEach.call(document.querySelectorAll(VIDEO_SELECTOR), dockPlayer);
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
  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', scheduleInstall, { once: true });
  } else {
    scheduleInstall();
  }
})();
