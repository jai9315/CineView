/**
 * ---------------------------------------------------------------------------
 * CineView 3D — content script
 * ---------------------------------------------------------------------------
 * Injects a "View in 3D" call-to-action onto a live seat-layout page, opens the
 * `/embed` viewer in an overlay iframe, feeds it the scraped layout, and applies
 * the user's 3D selection back onto the page's real seat buttons.
 * ---------------------------------------------------------------------------
 */
(function () {
  "use strict";

  var DEFAULT_VIEWER = "http://localhost:3000/embed";

  var state = {
    viewerUrl: DEFAULT_VIEWER,
    autoOpen: false,
    iframe: null,
    host: null,
    layout: null,
    ready: false,
    pending: null
  };

  /* ------------------------------------------------------------------ */
  /* Settings                                                            */
  /* ------------------------------------------------------------------ */

  function loadSettings() {
    try {
      chrome.storage.sync.get(
        { viewerUrl: DEFAULT_VIEWER, autoOpen: false },
        function (v) {
          if (v && v.viewerUrl) state.viewerUrl = String(v.viewerUrl);
          state.autoOpen = !!(v && v.autoOpen);
          mountButton();
          if (state.autoOpen) queueAutoOpen();
        }
      );
    } catch (e) {
      mountButton();
    }
  }

  /* ------------------------------------------------------------------ */
  /* The injected button                                                 */
  /* ------------------------------------------------------------------ */

  var BUTTON_ID = "cineview-3d-launch";

  function mountButton() {
    if (!document.body) return;
    if (document.getElementById(BUTTON_ID)) return;

    var btn = document.createElement("button");
    btn.id = BUTTON_ID;
    btn.type = "button";
    btn.className = "cineview-fab";
    btn.innerHTML =
      '<span class="cineview-fab-icon" aria-hidden="true">' +
      '<svg viewBox="0 0 24 24" width="18" height="18" fill="none" ' +
      'stroke="currentColor" stroke-width="2" stroke-linejoin="round">' +
      '<path d="M12 3 3 8v8l9 5 9-5V8z"/><path d="m3 8 9 5 9-5M12 13v8"/>' +
      "</svg></span>" +
      '<span class="cineview-fab-text">View in 3D</span>';

    btn.addEventListener("click", function (ev) {
      ev.preventDefault();
      ev.stopPropagation();
      openOverlay(true);
    });

    document.body.appendChild(btn);
    refreshButtonVisibility();
    // Seat maps are usually rendered after navigation within the SPA.
    var observer = new MutationObserver(function () {
      state.layout = null;
      refreshButtonVisibility();
    });
    observer.observe(document.body, { childList: true, subtree: true });
  }

  function parseNow() {
    if (state.layout) return state.layout;
    try {
      if (!window.__CineViewSeatParser) return null;
      state.layout = window.__CineViewSeatParser.parse(document);
    } catch (e) {
      state.layout = null;
    }
    return state.layout;
  }

  /** Hide the CTA on pages with no seat map, so it never feels like spam. */
  function refreshButtonVisibility() {
    var btn = document.getElementById(BUTTON_ID);
    if (!btn) return;
    var found = parseNow();
    btn.classList.toggle("cineview-fab-hidden", !found);
    btn.title = found
      ? "Open this exact seat map in 3D"
      : "No seat layout detected on this page";
  }

  function queueAutoOpen() {
    var tries = 0;
    var iv = setInterval(function () {
      tries++;
      if (parseNow()) {
        clearInterval(iv);
        openOverlay(true);
      } else if (tries > 20) {
        clearInterval(iv);
      }
    }, 500);
  }

  /* ------------------------------------------------------------------ */
  /* Overlay                                                             */
  /* ------------------------------------------------------------------ */

  function openOverlay(freshParse) {
    var layout = freshParse ? parseNow() : state.layout;
    if (!layout) {
      layout = parseNow();
    }
    if (!layout) {
      flashNoLayout();
      return;
    }

    if (!state.host) buildOverlay();
    state.host.classList.add("cineview-open");
    document.documentElement.classList.add("cineview-locked");

    if (state.ready) {
      sendLayout(layout);
    } else {
      state.pending = layout;
    }
    refreshButtonVisibility();
  }

  function closeOverlay() {
    if (state.host) state.host.classList.remove("cineview-open");
    document.documentElement.classList.remove("cineview-locked");
  }

  function buildOverlay() {
    var host = document.createElement("div");
    host.className = "cineview-overlay";

    var backdrop = document.createElement("div");
    backdrop.className = "cineview-backdrop";
    backdrop.addEventListener("click", closeOverlay);

    var panel = document.createElement("div");
    panel.className = "cineview-panel";

    var bar = document.createElement("div");
    bar.className = "cineview-bar";

    var brand = document.createElement("span");
    brand.className = "cineview-brand";
    brand.textContent = "CineView 3D";

    var spacer = document.createElement("span");
    spacer.className = "cineview-spacer";

    var close = document.createElement("button");
    close.type = "button";
    close.className = "cineview-close";
    close.setAttribute("aria-label", "Close 3D view");
    close.textContent = "×";
    close.addEventListener("click", closeOverlay);

    bar.appendChild(brand);
    bar.appendChild(spacer);
    bar.appendChild(close);

    var frameWrap = document.createElement("div");
    frameWrap.className = "cineview-frame-wrap";

    var iframe = document.createElement("iframe");
    iframe.className = "cineview-iframe";
    iframe.title = "CineView 3D seat map";
    iframe.allow = "autoplay; fullscreen";
    iframe.src = state.viewerUrl;
    frameWrap.appendChild(iframe);

    var loader = document.createElement("div");
    loader.className = "cineview-loader";
    loader.textContent = "Building the auditorium…";
    frameWrap.appendChild(loader);

    iframe.addEventListener("load", function () {
      loader.classList.add("cineview-loader-hidden");
    });

    panel.appendChild(bar);
    panel.appendChild(frameWrap);
    host.appendChild(backdrop);
    host.appendChild(panel);
    document.body.appendChild(host);

    state.host = host;
    state.iframe = iframe;

    window.addEventListener("message", onViewerMessage);
    document.addEventListener("keydown", function (e) {
      if (e.key === "Escape") closeOverlay();
    });
  }

  function flashNoLayout() {
    var btn = document.getElementById(BUTTON_ID);
    if (!btn) return;
    btn.classList.add("cineview-shake");
    setTimeout(function () {
      btn.classList.remove("cineview-shake");
    }, 500);
  }

  /* ------------------------------------------------------------------ */
  /* Viewer ↔ page messages                                              */
  /* ------------------------------------------------------------------ */

  function sendLayout(layout) {
    if (!state.iframe || !state.iframe.contentWindow) return;
    state.iframe.contentWindow.postMessage(layout, "*");
  }

  function onViewerMessage(event) {
    var data = event.data;
    if (!data || typeof data !== "object") return;
    if (state.iframe && event.source && event.source !== state.iframe.contentWindow) {
      return;
    }

    if (data.type === "CINEVIEW_EMBED_READY") {
      state.ready = true;
      if (state.pending) {
        sendLayout(state.pending);
        state.pending = null;
      } else if (state.layout) {
        sendLayout(state.layout);
      }
      return;
    }

    if (data.type === "CINEVIEW_SEATS_CHANGED" && data.payload) {
      applySelection(data.payload);
    }
  }

  /** Click the real seat buttons so the page's own state stays authoritative. */
  function applySelection(payload) {
    var toClick = []
      .concat(payload.selected || [])
      .concat(payload.deselected || []);
    toClick.forEach(function (entry) {
      var el = findByDomKey(entry.domKey);
      if (!el) return;
      try {
        // Some pages listen on the inner element, some on the wrapper.
        el.click();
      } catch (e) {
        /* ignore */
      }
    });
  }

  function findByDomKey(key) {
    if (!key) return null;
    try {
      return document.querySelector('[data-cineview-seat="' + cssEscape(key) + '"]');
    } catch (e) {
      return null;
    }
  }

  function cssEscape(v) {
    if (window.CSS && CSS.escape) return CSS.escape(v);
    return String(v).replace(/["\\]/g, "\\$&");
  }

  /* ------------------------------------------------------------------ */
  /* Popup / service-worker requests                                     */
  /* ------------------------------------------------------------------ */

  try {
    chrome.runtime.onMessage.addListener(function (msg, _sender, sendResponse) {
      if (msg && msg.type === "CINEVIEW_OPEN_OVERLAY") {
        state.layout = null; // re-scrape: the page may have moved on
        var found = parseNow();
        if (!found) {
          refreshButtonVisibility();
          sendResponse({ ok: false, error: "no seat map" });
          return;
        }
        openOverlay(true);
        sendResponse({ ok: true });
      }
      return false;
    });
  } catch (e) {
    /* not running as an extension */
  }

  /* ------------------------------------------------------------------ */
  /* Boot                                                                */
  /* ------------------------------------------------------------------ */

  if (document.readyState === "loading") {
    document.addEventListener("DOMContentLoaded", loadSettings);
  } else {
    loadSettings();
  }
})();
