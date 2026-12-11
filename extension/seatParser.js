/**
 * ---------------------------------------------------------------------------
 * CineView 3D — seat-map scraper (content-script world)
 * ---------------------------------------------------------------------------
 * Turns whatever the live booking page renders into the `EmbedLayoutPayload`
 * the `/embed` viewer expects. Plain ES, no imports: this file is injected as a
 * content script.
 *
 * Strategy, in order of reliability:
 *   1. a machine-readable payload (JSON-LD / `__NEXT_DATA__` / a global) — exact
 *      but rare on seat-map screens;
 *   2. DOM scraping of the rendered seat buttons — the general case;
 *   3. a geometry fallback: derive rows from the seats' on-screen position when
 *      the markup has no row container at all.
 *
 * Everything is defensive. A booking page we have never seen must degrade to
 * "no seat map found" rather than throwing inside the host page.
 * ---------------------------------------------------------------------------
 */
(function () {
  "use strict";

  var SEAT_HINT = /(seat|seatlayout|seat-layout|seatblock|seat-block|seatmap|seat-map|available|avail)/i;

  /** Status words found in class names / aria labels / data attributes. */
  var BOOKED_HINT = /(booked|sold|unavailable|unavail|occupied|reserved|blocked|not-avail|disabled)/i;
  var SELECTED_HINT = /(selected|chosen|active)/i;
  var AVAILABLE_HINT = /(available|avail|empty|free|vacant)/i;

  /* ------------------------------------------------------------------ */
  /* Small helpers                                                       */
  /* ------------------------------------------------------------------ */

  function toArray(list) {
    return Array.prototype.slice.call(list || []);
  }

  function attr(el, name) {
    try {
      return el.getAttribute(name);
    } catch (e) {
      return null;
    }
  }

  /** Every string that could describe a seat's identity/state. */
  function descriptors(el) {
    var out = [];
    var className = typeof el.className === "string" ? el.className : "";
    out.push(className, el.id || "");
    var names = [
      "data-row", "data-row-label", "data-rowlabel", "data-row-id", "data-rowid",
      "data-seat-row", "data-seat-id", "data-seat", "data-id", "data-seat-number",
      "data-number", "data-label", "data-name", "data-status", "data-state",
      "data-seat-status", "data-available", "aria-label", "title", "value", "name"
    ];
    for (var i = 0; i < names.length; i++) {
      var v = attr(el, names[i]);
      if (v) out.push(v);
    }
    var text = (el.textContent || "").trim();
    if (text.length <= 24) out.push(text);
    return out.join(" ").replace(/\s+/g, " ").trim();
  }

  /** Printed seat number: "F-10", "A 4", "Row H Seat 12", or plain "7". */
  function parseSeatNumber(el) {
    var candidates = [
      attr(el, "data-seat-number"),
      attr(el, "data-number"),
      attr(el, "data-label"),
      attr(el, "data-seat-id"),
      attr(el, "aria-label"),
      attr(el, "title"),
      (el.textContent || "").trim()
    ].filter(Boolean);

    for (var i = 0; i < candidates.length; i++) {
      var s = String(candidates[i]);
      // "H-12" / "H 12" / "H12"
      var m = s.match(/\b([A-Za-z]{1,3})\s*[-–]?\s*(\d{1,4})\b/);
      if (m) return { row: m[1].toUpperCase(), number: m[2] };
      // "Row H, Seat 12"
      var r = s.match(/row\s*([A-Za-z]{1,3})/i);
      var n = s.match(/seat\s*#?\s*(\d{1,4})/i);
      if (r && n) return { row: r[1].toUpperCase(), number: n[1] };
    }
    // Plain number (row comes from the container)
    for (var j = 0; j < candidates.length; j++) {
      var t = String(candidates[j]).trim();
      if (/^\d{1,4}$/.test(t)) return { row: null, number: t };
    }
    return null;
  }

  function parseStatus(el) {
    var d = descriptors(el);
    if (BOOKED_HINT.test(d)) return "booked";
    if (SELECTED_HINT.test(d)) return "selected";
    if (AVAILABLE_HINT.test(d)) return "available";
    if (el.disabled || attr(el, "aria-disabled") === "true") return "booked";
    return "available";
  }

  function isSeatLike(el) {
    if (!el || el.nodeType !== 1) return false;
    var tag = el.tagName;
    if (tag !== "BUTTON" && tag !== "A" && tag !== "DIV" && tag !== "LI" &&
        tag !== "SPAN" && tag !== "INPUT" && tag !== "LABEL") return false;
    var d = descriptors(el);
    if (!d) return false;
    return SEAT_HINT.test(d) || !!parseSeatNumber(el) && /\d/.test(d);
  }

  /* ------------------------------------------------------------------ */
  /* Row discovery                                                       */
  /* ------------------------------------------------------------------ */

  /** A row container is an element whose children are all seat-like. */
  function looksLikeRow(el) {
    var kids = toArray(el.children);
    if (kids.length < 2) return false;
    var seats = 0;
    for (var i = 0; i < kids.length; i++) {
      if (isSeatLike(kids[i])) seats++;
    }
    return seats / kids.length >= 0.6;
  }

  var ROW_ATTRS = [
    "data-row", "data-row-label", "data-rowlabel", "data-row-id", "data-rowid",
    "data-seat-row", "data-label", "aria-label", "title"
  ];

  /** Printed row label for a row container, or null if it cannot be read. */
  function rowLabelFor(rowEl, fallbackIndex) {
    if (!rowEl) return null;

    // 1. A dedicated attribute is the strongest signal.
    for (var i = 0; i < ROW_ATTRS.length; i++) {
      var v = attr(rowEl, ROW_ATTRS[i]);
      if (!v) continue;
      var s = String(v).trim();
      // The attribute may hold just the label, or a whole sentence.
      if (/^[A-Za-z]{1,3}$/.test(s)) return s.toUpperCase();
      var m = s.match(/\brow\s*[-:#]?\s*([A-Za-z]{1,3})\b/i);
      if (m) return m[1].toUpperCase();
    }

    // 2. A lone letter token inside the class list, e.g. "row-a".
    var d = descriptors(rowEl);
    var solo = d.match(/(?:^|[\s_-])([A-Za-z]{1,3})(?:$|[\s_-])/);
    if (solo) {
      var tok = solo[1].toUpperCase();
      // Skip generic words that happen to be 1-3 letters.
      if (!/^(SEAT|ROW|THE|AND|FOR|DIV|LI|UL|OL|SPAN)$/.test(tok)) return tok;
    }
    return null;
  }

  /**
   * Row label derived from the seats themselves: scraped seat ids/aria labels
   * usually read `"H-12"`, so the majority vote is the real printed label.
   */
  function labelFromSeats(seatEls) {
    var votes = Object.create(null);
    var best = null;
    var bestCount = 0;
    for (var i = 0; i < seatEls.length; i++) {
      var parsed = parseSeatNumber(seatEls[i]);
      if (!parsed || !parsed.row) continue;
      var r = parsed.row;
      votes[r] = (votes[r] || 0) + 1;
      if (votes[r] > bestCount) {
        bestCount = votes[r];
        best = r;
      }
    }
    return best;
  }

  /**
   * Group seat elements into rows.
   *
   * Preferred: walk up from each seat to the nearest ancestor that looks like a
   * row (all its children are seats). Fallback: bucket by `getBoundingClientRect`
   * top, which works even when the markup is one flat list.
   */
  function groupIntoRows(seatEls) {
    var byContainer = new Map();
    var containerOf = new Map();

    for (var i = 0; i < seatEls.length; i++) {
      var el = seatEls[i];
      var node = el;
      var found = null;
      var depth = 0;
      while (node && depth < 8) {
        node = node.parentElement;
        if (!node) break;
        if (looksLikeRow(node)) {
          found = node;
          break;
        }
        depth++;
      }
      if (found) {
        if (!byContainer.has(found)) byContainer.set(found, []);
        byContainer.get(found).push(el);
        containerOf.set(el, found);
      } else {
        if (!byContainer.has(null)) byContainer.set(null, []);
        byContainer.get(null).push(el);
      }
    }

    if (byContainer.size > 1 || (byContainer.size === 1 && !byContainer.has(null))) {
      var rows = [];
      byContainer.forEach(function (seats, container) {
        if (!container) return;
        rows.push({ container: container, seats: seats });
      });
      var loose = byContainer.get(null);
      if (loose && loose.length) {
        bucketByPosition(loose).forEach(function (r) {
          rows.push(r);
        });
      }
      // Order rows top-to-bottom as rendered.
      rows.sort(function (a, b) {
        return topOf(a.seats[0]) - topOf(b.seats[0]);
      });
      return rows;
    }

    return bucketByPosition(seatEls);
  }

  function topOf(el) {
    try {
      return el.getBoundingClientRect().top;
    } catch (e) {
      return 0;
    }
  }

  function leftOf(el) {
    try {
      return el.getBoundingClientRect().left;
    } catch (e) {
      return 0;
    }
  }

  /** Bucket seats into rows by vertical position (row height inferred). */
  function bucketByPosition(seats) {
    if (!seats.length) return [];
    var withPos = seats.map(function (el) {
      var r = el.getBoundingClientRect();
      return { el: el, top: r.top, height: r.height || 20, left: r.left };
    });
    withPos.sort(function (a, b) {
      return a.top - b.top;
    });
    var tolerance = Math.max(4, (withPos[0].height || 20) * 0.5);
    var rows = [];
    var current = null;
    for (var i = 0; i < withPos.length; i++) {
      var p = withPos[i];
      if (!current || Math.abs(p.top - current.top) > tolerance) {
        current = { top: p.top, seats: [], positions: [] };
        rows.push(current);
      }
      current.seats.push(p.el);
      current.positions.push(p);
    }
    return rows.map(function (r) {
      return { container: null, seats: r.seats };
    });
  }

  /* ------------------------------------------------------------------ */
  /* Tier + price discovery                                              */
  /* ------------------------------------------------------------------ */

  var TIER_WORDS =
    /(recliner|recl|gold|premium|vip|prime|luxe?|luxury|platinum|club|infinity|executive|exec|silver|classic|balcony|upper|lower|normal|regular|standard|economy|value)/i;

  /** `₹240`, `Rs. 240`, `240.00`, `INR 240` → 240. */
  function parsePrice(text) {
    if (!text) return null;
    var m = String(text).match(/(?:₹|rs\.?|inr)\s*([\d,]+(?:\.\d+)?)/i);
    if (m) return Math.round(Number(m[1].replace(/,/g, "")));
    var bare = String(text).match(/^\s*([\d,]+(?:\.\d+)?)\s*$/);
    if (bare) return Math.round(Number(bare[1].replace(/,/g, "")));
    return null;
  }

  /**
   * Find the price and class name for one row.
   *
   * Three signals, most specific first: attributes on the row/seats, a price
   * label inside the row, or the nearest preceding/succeeding legend row that
   * names the class (how District prints `GOLD ₹330` above a block).
   */
  function rowTier(rowEl, seatEls) {
    var name = null;
    var price = null;

    var sources = [rowEl].concat(seatEls.slice(0, 2)).filter(Boolean);
    var attrs = ["data-price", "data-amount", "data-tier", "data-class",
                 "data-category", "data-seat-class", "data-price-value"];
    for (var i = 0; i < sources.length && (!name || price === null); i++) {
      for (var j = 0; j < attrs.length; j++) {
        var v = attr(sources[i], attrs[j]);
        if (!v) continue;
        if (price === null) {
          var p = parsePrice(v);
          if (p !== null) price = p;
        }
        if (!name && TIER_WORDS.test(v)) name = tierPhrase(v, String(v).match(TIER_WORDS)[1]);
      }
    }

    // Price printed inside the row itself.
    if (price === null && rowEl) {
      var rp = parsePrice(rowEl.textContent);
      if (rp !== null) price = rp;
    }

    // Class legend: walk backwards through siblings looking for `NAME ₹price`.
    // Runs whenever the name is unknown — a price attribute on the seats should
    // not stop us from reading which tier they belong to.
    if (!name && rowEl) {
      var node = rowEl;
      for (var d = 0; d < 16; d++) {
        node = previousSiblingOf(node);
        if (!node) break;
        var t = (node.textContent || "").trim();
        if (!t || t.length > 80) continue;
        var foundPrice = parsePrice(t);
        var foundName = t.match(TIER_WORDS);
        if (foundName) {
          name = tierPhrase(t, foundName[1]);
          if (price === null && foundPrice !== null) price = foundPrice;
          break;
        }
      }
    }

    return {
      name: name ? normaliseTierName(name) : "Standard",
      price: price === null ? 0 : price
    };
  }

  /**
   * The words immediately around the tier keyword, so `3D GOLD : ₹330` becomes
   * "3D GOLD" rather than just "Gold".
   */
  function tierPhrase(text, keyword) {
    var clean = String(text)
      .replace(/(₹|rs\.?|inr)\s*[\d,]+(?:\.\d+)?/gi, " ")
      .replace(/[|•·:–—-]+/g, " ")
      .replace(/\s+/g, " ")
      .trim();
    var idx = clean.toLowerCase().indexOf(String(keyword).toLowerCase());
    if (idx < 0) return keyword;
    // Take up to two words before and one after the keyword.
    var words = clean.split(" ");
    var kwPos = 0;
    var count = 0;
    for (var i = 0; i < words.length; i++) {
      if (words[i].toLowerCase().indexOf(String(keyword).toLowerCase()) >= 0) {
        kwPos = i;
        break;
      }
    }
    var from = Math.max(0, kwPos - 2);
    var slice = words.slice(from, kwPos + 2).filter(Boolean);
    // Drop leading noise words.
    while (slice.length && /^(rs|inr|price|class|tier|per|seat|ticket)$/i.test(slice[0])) {
      slice.shift();
    }
    return slice.length ? slice.join(" ").toUpperCase() : String(keyword).toUpperCase();
  }

  /**
   * Previous element sibling.
   *
   * `previousElementSibling` is the obvious call, but it is missing in a few
   * exotic DOMs (and in the shim used by our parser tests), so fall back to the
   * parent's child list. Getting this wrong silently loses every tier name,
   * leaving the whole hall priced at one "Standard" band.
   */
  function previousSiblingOf(el) {
    if (!el) return null;
    if (el.previousElementSibling !== undefined) return el.previousElementSibling;
    var parent = el.parentElement;
    if (!parent) return null;
    var kids = parent.children || [];
    for (var i = 0; i < kids.length; i++) {
      if (kids[i] === el) return i > 0 ? kids[i - 1] : null;
    }
    return null;
  }

  function normaliseTierName(w) {
    var s = String(w).toLowerCase();
    var map = {
      recl: "Recliner", recline: "Recliner", lux: "Luxe", luxury: "Luxe",
      exec: "Executive", platin: "Platinum",
    };
    if (map[s]) return map[s];
    return s.toUpperCase();
  }

  /* ------------------------------------------------------------------ */
  /* Building the payload                                                */
  /* ------------------------------------------------------------------ */

  function findSeatElements(root) {
    var all = toArray(root.querySelectorAll("button, a, div, li, span, input, label"));
    var seats = all.filter(isSeatLike);
    // Prefer the deepest elements: drop any candidate that contains another.
    return seats.filter(function (el) {
      for (var i = 0; i < seats.length; i++) {
        if (seats[i] !== el && el.contains(seats[i])) return false;
      }
      return true;
    });
  }

  function textOf(selectorList) {
    for (var i = 0; i < selectorList.length; i++) {
      var el = document.querySelector(selectorList[i]);
      if (el) {
        var t = (el.textContent || "").trim().replace(/\s+/g, " ");
        if (t) return t;
      }
    }
    return "";
  }

  function meta() {
    var title =
      textOf([
        "[data-testid='movie-title']",
        "[class*='movieTitle']",
        "[class*='movie-title']",
        "h1",
        "h2"
      ]) || (document.title || "").split("|")[0].trim();

    var theatre = textOf([
      "[data-testid='theatre-name']",
      "[class*='theatreName']",
      "[class*='theatre-name']",
      "[class*='cinemaName']",
      "[class*='venue']"
    ]);

    var dateTime = textOf([
      "[data-testid='show-time']",
      "[class*='showTime']",
      "[class*='show-time']",
      "[class*='dateTime']",
      "[class*='showtime']"
    ]);

    var parts = [];
    if (dateTime) parts.push(dateTime);
    if (theatre) parts.push("at " + theatre);
    if (!parts.length) {
      parts.push(location.hostname.replace(/^www\./, ""));
    }
    return { movieTitle: title || "Seat map", theatreInfo: parts.join(" ") };
  }

  /**
   * Cross-aisles: a gap in the rendered rows, or an empty row container between
   * two seat rows. We approximate with vertical gaps larger than 1.6x the
   * median row pitch.
   */
  function crossAisleSet(rows) {
    var sets = new Set();
    if (rows.length < 2) return sets;
    var tops = rows.map(function (r) {
      return topOf(r.seats[0]);
    });
    var gaps = [];
    for (var i = 1; i < tops.length; i++) gaps.push(tops[i] - tops[i - 1]);
    var sorted = gaps.slice().sort(function (a, b) {
      return a - b;
    });
    var median = sorted[Math.floor(sorted.length / 2)] || 0;
    if (median <= 0) return sets;
    for (var j = 1; j < tops.length; j++) {
      if (tops[j] - tops[j - 1] > median * 1.6) {
        // A gap above row j means the walkway is in front of row j.
        sets.add(j);
      }
    }
    return sets;
  }

  function parse(root) {
    var scope = root || document;
    var seatEls = findSeatElements(scope);
    if (seatEls.length < 6) return null;

    var rows = groupIntoRows(seatEls);
    if (!rows.length) return null;

    // Sort each row left-to-right and derive the column grid from x positions.
    var allLefts = [];
    rows.forEach(function (r) {
      r.seats.sort(function (a, b) {
        return leftOf(a) - leftOf(b);
      });
    });
    seatEls.forEach(function (el) {
      allLefts.push(leftOf(el));
    });
    allLefts.sort(function (a, b) {
      return a - b;
    });

    // Column index from position: snap each seat's left edge to the nearest
    // observed column slot, preserving aisles as missing indices.
    var uniq = [];
    var minGap = Infinity;
    for (var i = 1; i < allLefts.length; i++) {
      var d = allLefts[i] - allLefts[i - 1];
      if (d > 1) minGap = Math.min(minGap, d);
    }
    if (!isFinite(minGap) || minGap <= 0) minGap = 20;
    var slotPitch = minGap;
    var baseLeft = allLefts[0];
    function colIndexFor(el) {
      var idx = Math.round((leftOf(el) - baseLeft) / slotPitch);
      return Math.max(0, idx);
    }

    var aisleBefore = crossAisleSet(rows);
    var payload = meta();
    var tierMap = new Map();
    var outRows = [];

    // Payload rows go front -> back. On a page where the screen is at the
    // bottom, the DOM's last row is the front row, so reverse.
    var screenAtBottom = detectScreenBottom(scope);
    var orderedRows = rows.slice();
    if (screenAtBottom) orderedRows.reverse();

    orderedRows.forEach(function (r, idx) {
      // Prefer what the seats themselves say, then the container, then a letter.
      var label =
        labelFromSeats(r.seats) ||
        rowLabelFor(r.container, idx) ||
        String.fromCharCode(65 + (idx % 26));
      var seats = [];
      var tier = rowTier(r.container, r.seats);
      var price = tier.price;
      var tierName = tier.name;

      r.seats.forEach(function (el, seatIdx) {
        var parsed = parseSeatNumber(el);
        var number = parsed && parsed.number ? parsed.number : String(seatIdx + 1);
        var rowLabel = (parsed && parsed.row) || label;
        var status = parseStatus(el);
        var domKey = ensureDomKey(el);
        seats.push({
          id: rowLabel + "-" + number,
          label: String(number),
          colIndex: colIndexFor(el),
          status: status,
          domKey: domKey
        });
      });

      if (!seats.length) return;

      var key = tierName + "|" + price;
      if (!tierMap.has(key)) {
        tierMap.set(key, { name: tierName, price: price, rowLabels: [] });
      }
      tierMap.get(key).rowLabels.push(label);

      outRows.push({
        rowLabel: label,
        rowIndex: idx,
        hasCrossAisleBefore: aisleBefore.has(rows.indexOf(r)),
        tierName: tierName,
        price: price,
        seats: seats
      });
    });

    if (!outRows.length) return null;

    return {
      type: "CINEVIEW_LOAD_LAYOUT",
      payload: {
        movieTitle: payload.movieTitle,
        theatreInfo: payload.theatreInfo,
        screenPosition: screenAtBottom ? "bottom" : "top",
        screenName: payload.movieTitle,
        sourceUrl: location.href,
        tiers: Array.from(tierMap.values()),
        rows: outRows
      }
    };
  }

  /** Is the "SCREEN THIS WAY" marker above or below the seat grid? */
  function detectScreenBottom(scope) {
    var el = scope.querySelector(
      "[class*='screen' i], [data-testid*='screen' i], [aria-label*='screen' i]"
    );
    if (!el) return true; // district renders it below the grid
    var r = el.getBoundingClientRect();
    var seats = findSeatElements(scope);
    if (!seats.length) return true;
    var firstTop = Math.min.apply(
      null,
      seats.map(function (s) {
        return s.getBoundingClientRect().top;
      })
    );
    return r.top > firstTop;
  }

  /**
   * Stamp a stable key on the element so the iframe can click it later.
   * Reuses an existing id so re-parsing never reshuffles keys.
   */
  function ensureDomKey(el) {
    var existing = attr(el, "data-cineview-seat");
    if (existing) return existing;
    var key =
      "cv-" + Math.random().toString(36).slice(2, 9) + "-" + Date.now().toString(36);
    try {
      el.setAttribute("data-cineview-seat", key);
    } catch (e) {
      /* ignore */
    }
    return key;
  }

  window.__CineViewSeatParser = { parse: parse, findSeatElements: findSeatElements };
})();
