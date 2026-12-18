/*
 * Building notice board – app logic.
 * All settings live in config.js. Nothing here needs to be edited by the committee.
 */
(function () {
  "use strict";

  /* =====================================================================
   * Pure helpers (no DOM) – also exported for the Node test in tests/
   * ===================================================================== */

  /**
   * RFC 4180 CSV parser. Handles quoted fields, "" escapes, commas and
   * line breaks inside quotes, CRLF/LF line endings and a leading BOM.
   * Returns an array of rows, each an array of strings.
   */
  function parseCSV(text) {
    const rows = [];
    let row = [];
    let field = "";
    let inQuotes = false;
    let i = 0;
    if (text.charCodeAt(0) === 0xfeff) i = 1; // BOM
    const n = text.length;

    for (; i < n; i++) {
      const c = text[i];
      if (inQuotes) {
        if (c === '"') {
          if (text[i + 1] === '"') { field += '"'; i++; }
          else inQuotes = false;
        } else {
          field += c;
        }
      } else if (c === '"') {
        inQuotes = true;
      } else if (c === ",") {
        row.push(field); field = "";
      } else if (c === "\n" || c === "\r") {
        if (c === "\r" && text[i + 1] === "\n") i++;
        row.push(field); field = "";
        rows.push(row); row = [];
      } else {
        field += c;
      }
    }
    // last field / row (file may not end with a newline)
    if (field !== "" || row.length > 0) {
      row.push(field);
      rows.push(row);
    }
    return rows;
  }

  /** Parse dd/mm/yyyy (also d.m.yy, d-m-yyyy and yyyy-mm-dd). Returns a local Date at 00:00 or null. */
  function parseDate(value) {
    const s = String(value || "").trim();
    if (!s) return null;
    let d, m, y;
    let match = s.match(/^(\d{4})-(\d{1,2})-(\d{1,2})/);
    if (match) {
      y = +match[1]; m = +match[2]; d = +match[3];
    } else {
      match = s.match(/^(\d{1,2})[\/.\-](\d{1,2})[\/.\-](\d{2,4})/);
      if (!match) return null;
      d = +match[1]; m = +match[2]; y = +match[3];
      if (y < 100) y += 2000;
    }
    if (m < 1 || m > 12 || d < 1 || d > 31) return null;
    const date = new Date(y, m - 1, d);
    if (date.getMonth() !== m - 1) return null; // e.g. 31/02
    return date;
  }

  function formatDate(date) {
    const dd = String(date.getDate()).padStart(2, "0");
    const mm = String(date.getMonth() + 1).padStart(2, "0");
    return dd + "/" + mm + "/" + date.getFullYear();
  }

  const HEADER_KEYS = {
    "תאריך": "date",
    "כותרת": "title",
    "הודעה": "body",
    "חשוב": "important",
    "עד תאריך": "until"
  };
  const DEFAULT_ORDER = ["date", "title", "body", "important", "until"];

  function normHeader(h) {
    return String(h || "").replace(/\s+/g, " ").trim();
  }

  function isYes(v) {
    const s = String(v || "").trim().toLowerCase();
    return s === "כן" || s === "v" || s === "✓" || s === "x" || s === "yes" || s === "true" || s === "1";
  }

  /**
   * Turn CSV text into the list of messages to show:
   * drops empty and expired rows, important first, then newest first.
   */
  function messagesFromCSV(text, now) {
    now = now || new Date();
    const today = new Date(now.getFullYear(), now.getMonth(), now.getDate());
    const rows = parseCSV(text);
    if (!rows.length) return [];

    // Map columns by their Hebrew header; fall back to the documented order.
    const header = rows[0].map(normHeader);
    const hasHeader = header.some(function (h) { return HEADER_KEYS[h]; });
    const colOf = {};
    if (hasHeader) {
      header.forEach(function (h, idx) {
        const key = HEADER_KEYS[h];
        if (key && colOf[key] === undefined) colOf[key] = idx;
      });
    }
    DEFAULT_ORDER.forEach(function (key, idx) {
      if (colOf[key] === undefined && !hasHeader) colOf[key] = idx;
    });
    const dataRows = hasHeader ? rows.slice(1) : rows;
    const get = function (r, key) {
      const idx = colOf[key];
      return idx === undefined ? "" : String(r[idx] === undefined ? "" : r[idx]).trim();
    };

    const list = [];
    dataRows.forEach(function (r, order) {
      const title = get(r, "title");
      const body = get(r, "body");
      if (!title && !body) return; // empty row

      const until = parseDate(get(r, "until"));
      if (until && until < today) return; // expired (shown through the end of that day)

      const date = parseDate(get(r, "date"));
      list.push({
        title: title,
        body: body,
        important: isYes(get(r, "important")),
        date: date ? formatDate(date) : get(r, "date"),
        time: date ? date.getTime() : -Infinity,
        order: order
      });
    });

    list.sort(function (a, b) {
      if (a.important !== b.important) return a.important ? -1 : 1;
      if (a.time !== b.time) return b.time - a.time;
      return a.order - b.order; // same date: keep sheet order
    });
    return list;
  }

  /** Number (1–999) in Hebrew letters, e.g. 15 → ט״ו, 787 → תשפ״ז. */
  function hebrewNumeral(num) {
    const ones = ["", "א", "ב", "ג", "ד", "ה", "ו", "ז", "ח", "ט"];
    const tens = ["", "י", "כ", "ל", "מ", "נ", "ס", "ע", "פ", "צ"];
    const hundreds = ["", "ק", "ר", "ש", "ת"];
    let n = num % 1000;
    let h = Math.floor(n / 100);
    n %= 100;
    let s = "";
    while (h > 4) { s += "ת"; h -= 4; }
    s += hundreds[h];
    if (n === 15) s += "טו";
    else if (n === 16) s += "טז";
    else s += tens[Math.floor(n / 10)] + ones[n % 10];
    if (!s) return String(num);
    return s.length === 1 ? s + "׳" : s.slice(0, -1) + "״" + s.slice(-1);
  }

  /** Hebrew calendar date, e.g. "י׳ בכסלו תשפ״ז". Returns "" if unsupported. */
  function hebrewDate(date) {
    try {
      const parts = new Intl.DateTimeFormat("he-u-ca-hebrew", {
        day: "numeric", month: "long", year: "numeric"
      }).formatToParts(date);
      const yearPart = parts.find(function (p) { return p.type === "year"; });
      const yearNum = yearPart ? parseInt(yearPart.value, 10) : NaN;
      if (yearPart && !isNaN(yearNum) && yearNum < 5000) return ""; // no Hebrew calendar support
      return parts.map(function (p) {
        const v = parseInt(p.value, 10);
        if ((p.type === "day" || p.type === "year") && !isNaN(v)) return hebrewNumeral(v);
        return p.value;
      }).join("");
    } catch (e) {
      return "";
    }
  }

  /** WMO weather code → Hebrew description + icon id. */
  function weatherInfo(code, isDay) {
    const day = isDay !== 0;
    const map = {
      0: ["בהיר", day ? "sun" : "moon"],
      1: ["בהיר ברובו", day ? "sun" : "moon"],
      2: ["מעונן חלקית", day ? "partly" : "partly-night"],
      3: ["מעונן", "cloud"],
      45: ["ערפל", "fog"],
      48: ["ערפל קופא", "fog"],
      51: ["טפטוף קל", "drizzle"],
      53: ["טפטוף", "drizzle"],
      55: ["טפטוף חזק", "drizzle"],
      56: ["טפטוף קופא", "drizzle"],
      57: ["טפטוף קופא חזק", "drizzle"],
      61: ["גשם", "rain"],
      63: ["גשם בינוני", "rain"],
      65: ["גשם כבד", "rain"],
      66: ["גשם קופא", "rain"],
      67: ["גשם קופא כבד", "rain"],
      71: ["שלג קל", "snow"],
      73: ["שלג", "snow"],
      75: ["שלג כבד", "snow"],
      77: ["פתיתי שלג", "snow"],
      80: ["ממטרים קלים", "rain"],
      81: ["ממטרים", "rain"],
      82: ["ממטרים עזים", "rain"],
      85: ["ממטרי שלג", "snow"],
      86: ["ממטרי שלג כבדים", "snow"],
      95: ["סופת רעמים", "storm"],
      96: ["סופת רעמים וברד", "storm"],
      99: ["סופת רעמים וברד כבד", "storm"]
    };
    const hit = map[code];
    return hit ? { text: hit[0], icon: hit[1] } : { text: "", icon: "partly" };
  }

  /** Decode HTML entities in a feed title, as plain text (no markup is ever inserted). */
  function decodeEntities(s) {
    if (typeof DOMParser === "undefined" || !/[&<]/.test(s)) return s;
    const doc = new DOMParser().parseFromString("<!doctype html><body>" + s, "text/html");
    return (doc.body.textContent || "").trim();
  }

  /**
   * Remove links from a Telegram post's plain text: a screen can't click them.
   * Lines that are only a call to follow a link ("להרשמה >> https://…", the
   * "📢 כל מה שקורה ברחובות… >>" footer, "הצטרפו לקבוצה השקטה") are dropped,
   * and any other bare web address is cut out of its line.
   */
  function stripLinks(text) {
    const URL_RE = /(?:https?:\/\/|www\.)\S+|\b(?:t\.me|did\.li|bit\.ly)\/\S+/gi;
    return String(text || "").split("\n").map(function (line) {
      const hadLink = URL_RE.test(line);
      URL_RE.lastIndex = 0;
      const rest = line.replace(URL_RE, "").replace(/\s+$/, "");
      if (hadLink && (/[>»👈]\s*[:.]?$/u.test(rest) || !/[\p{L}\p{N}]/u.test(rest))) return null;
      if (/הקבוצות השקטות|הצטרפו לקבוצה/.test(rest)) return null;
      return rest;
    }).filter(function (l) { return l !== null; }).join("\n")
      .replace(/\n{3,}/g, "\n\n")
      .trim();
  }

  const api = {
    stripLinks: stripLinks,
    parseCSV: parseCSV,
    parseDate: parseDate,
    messagesFromCSV: messagesFromCSV,
    hebrewNumeral: hebrewNumeral,
    hebrewDate: hebrewDate,
    weatherInfo: weatherInfo
  };
  if (typeof module !== "undefined" && module.exports) module.exports = api;
  if (typeof document === "undefined") return; // running under Node (tests)

  /* =====================================================================
   * Browser part
   * ===================================================================== */

  const cfg = (typeof CONFIG !== "undefined" && CONFIG) || {};
  function hourSetting(v, fallback) {
    const n = Number(v);
    return v !== "" && v !== null && v !== undefined && Number.isFinite(n) && n >= 0 && n <= 24 ? Math.floor(n) % 24 : fallback;
  }

  const settings = {
    theme: String(cfg.theme || "dark").trim().toLowerCase(),
    nightTheme: String(cfg.nightTheme || "").trim().toLowerCase(),
    nightFrom: hourSetting(cfg.nightFrom, 23),
    nightTo: hourSetting(cfg.nightTo, 6),
    buildingName: cfg.buildingName || "לוח מודעות הבניין",
    messagesCsvUrl: String(cfg.messagesCsvUrl || "").trim(),
    weather: Object.assign({ city: "רחובות", latitude: 31.8928, longitude: 34.8113 }, cfg.weather || {}),
    newsRssUrl: cfg.newsRssUrl || "https://news.google.com/rss?hl=he&gl=IL&ceid=IL:he",
    newsSourceName: String(cfg.newsSourceName || "חדשות"),
    newsFallbackRssUrl: String(cfg.newsFallbackRssUrl || "").trim(),
    telegramChannel: String(cfg.telegramChannel || "").trim().replace(/^@|^https?:\/\/t\.me\/(s\/)?/i, "").replace(/\/.*$/, ""),
    cityUpdatesTitle: String(cfg.cityUpdatesTitle || "עדכוני העירייה"),
    newsFallbackSourceName: String(cfg.newsFallbackSourceName || cfg.newsSourceName || "חדשות"),
    newsCount: Math.max(1, Number(cfg.newsCount) || 8),
    newsLocalRssUrl: String(cfg.newsLocalRssUrl || "").trim(),
    newsLocalTag: String(cfg.newsLocalTag || "").trim(),
    newsBlockedSources: (Array.isArray(cfg.newsBlockedSources) ? cfg.newsBlockedSources : [])
      .map(function (x) { return String(x || "").trim(); }).filter(Boolean),
    newsLocalCount: Math.max(0, cfg.newsLocalCount == null ? 4 : Number(cfg.newsLocalCount) || 0),
    refreshMinutes: Math.max(1, Number(cfg.refreshMinutes) || 10),
    jewishCalendar: cfg.jewishCalendar !== false,
    serviceQrUrl: String(cfg.serviceQrUrl || "").trim(),
    serviceQrTitle: String(cfg.serviceQrTitle == null ? "תקלה בבניין?" : cfg.serviceQrTitle).trim(),
    serviceQrText: String(cfg.serviceQrText == null ? "סרקו לפתיחת קריאת שירות" : cfg.serviceQrText).trim(),
    reloadPageMinutes: Math.max(0, Number(cfg.reloadPageMinutes) || 0)
  };
  const REFRESH_MS = settings.refreshMinutes * 60 * 1000;
  const HOURLY_SLOTS = 6; // 6 slots x 4 hours = the next 24 hours
  const HOURLY_STEP = 4;
  const $ = function (id) { return document.getElementById(id); };

  /* ---------- tiny localStorage cache (last good data survives a reload) ---------- */
  const cache = {
    get: function (key) {
      try { return JSON.parse(localStorage.getItem("board." + key)); } catch (e) { return null; }
    },
    set: function (key, data) {
      try { localStorage.setItem("board." + key, JSON.stringify({ at: Date.now(), data: data })); } catch (e) { /* ignore */ }
    }
  };

  function fetchWithTimeout(url, ms) {
    const ctrl = typeof AbortController !== "undefined" ? new AbortController() : null;
    const timer = ctrl ? setTimeout(function () { ctrl.abort(); }, ms || 20000) : null;
    return fetch(url, { cache: "no-store", signal: ctrl ? ctrl.signal : undefined })
      .then(function (res) {
        if (!res.ok) throw new Error("HTTP " + res.status);
        return res;
      })
      .finally(function () { if (timer) clearTimeout(timer); });
  }

  function timeHM(ts) {
    return new Date(ts).toLocaleTimeString("he-IL", { hour: "2-digit", minute: "2-digit", hour12: false });
  }

  function el(tag, className, text) {
    const e = document.createElement(tag);
    if (className) e.className = className;
    if (text !== undefined) e.textContent = text;
    return e;
  }

  /* ---------- Header: name, clock, dates ---------- */
  /** Day theme, or the night theme between nightFrom and nightTo (e.g. 23:00–06:00). */
  let appliedTheme = null;
  function applyTheme(now) {
    const h = now.getHours(), from = settings.nightFrom, to = settings.nightTo;
    const night = settings.nightTheme && from !== to &&
      (from < to ? h >= from && h < to : h >= from || h < to);
    const theme = night ? settings.nightTheme : settings.theme;
    if (theme === appliedTheme) return;
    appliedTheme = theme;
    if (theme && theme !== "dark") document.documentElement.setAttribute("data-theme", theme);
    else document.documentElement.removeAttribute("data-theme");
  }
  applyTheme(new Date());
  $("ticker-label").textContent = settings.newsSourceName;
  document.title = settings.buildingName;
  $("building-name").textContent = settings.buildingName;

  const gregFmt = new Intl.DateTimeFormat("he-IL", { weekday: "long", day: "numeric", month: "long", year: "numeric" });
  const clockFmt = new Intl.DateTimeFormat("he-IL", { hour: "2-digit", minute: "2-digit", hour12: false });
  let lastDateKey = "";

  function tickClock() {
    const now = new Date();
    $("clock").textContent = clockFmt.format(now);
    applyTheme(now);
    const key = now.toDateString();
    if (key !== lastDateKey) {
      lastDateKey = key;
      $("date-greg").textContent = gregFmt.format(now);
      $("date-heb").textContent = hebrewDate(now);
      if (currentMessagesCsv !== null) renderMessagesFromCsv(currentMessagesCsv); // re-check expiry at midnight
    }
    maybeDailyReload(now);
  }

  /* ---------- Full page reload: daily, or every reloadPageMinutes (only if the site is reachable, never a blank screen) ---------- */
  const loadedAt = new Date();
  let reloadPending = false;
  function maybeDailyReload(now) {
    if (reloadPending) return;
    const newDay = now.toDateString() !== loadedAt.toDateString() && now.getHours() >= 3;
    const tooOld = now - loadedAt > 26 * 3600 * 1000;
    const everyN = settings.reloadPageMinutes > 0 &&
      now - loadedAt >= Math.max(1, settings.reloadPageMinutes) * 60 * 1000;
    if (!newDay && !tooOld && !everyN) return;
    reloadPending = true;
    fetchWithTimeout(location.href.split("#")[0], 15000)
      .then(function () { location.reload(); })
      .catch(function () { setTimeout(function () { reloadPending = false; }, 5 * 60 * 1000); });
  }

  /* ---------- Committee messages ---------- */
  const EXAMPLE_MESSAGES = [
    { title: "ברוכים הבאים ללוח המודעות", body: "כאן יופיעו הודעות ועד הבית.\nההודעות נערכות בגיליון Google Sheets ומתעדכנות כאן אוטומטית.", important: true, date: "" },
    { title: "ניקיון חדר המדרגות", body: "הניקיון מתבצע בכל יום שלישי בבוקר. נא לא להשאיר חפצים במעברים.", important: false, date: "" },
    { title: "אסיפת דיירים", body: "אסיפת הדיירים הבאה תתקיים בלובי. פרטים נוספים יפורסמו בהמשך.", important: false, date: "" }
  ];

  let currentMessagesCsv = null;
  let messagesSignature = "";

  function renderMessages(list) {
    const sig = JSON.stringify(list);
    if (sig === messagesSignature) return; // nothing changed – don't restart the scroll
    messagesSignature = sig;

    const ul = $("messages-list");
    const frag = document.createDocumentFragment();
    if (!list.length) {
      const li = el("li", "message");
      li.appendChild(el("p", "message-body", "אין הודעות חדשות כרגע."));
      frag.appendChild(li);
    }
    list.forEach(function (m) {
      const li = el("li", "message" + (m.important ? " important" : ""));
      const head = el("div", "message-head");
      if (m.title) head.appendChild(el("h3", "message-title", m.title));
      if (m.important) head.appendChild(el("span", "message-badge", "חשוב"));
      if (m.date) head.appendChild(el("span", "message-date", m.date));
      li.appendChild(head);
      if (m.body) li.appendChild(el("p", "message-body", m.body));
      frag.appendChild(li);
    });
    ul.replaceChildren(frag);
    scroller.reset();
  }

  function renderMessagesFromCsv(csv) {
    renderMessages(messagesFromCSV(csv, new Date()).map(function (m) {
      return { title: m.title, body: m.body, important: m.important, date: m.date };
    }));
  }

  function showNote(text) {
    const note = $("messages-note");
    note.textContent = text || "";
    note.hidden = !text;
  }

  let messagesRetryTimer = null;
  function loadMessages() {
    if (!settings.messagesCsvUrl) {
      renderMessages(EXAMPLE_MESSAGES);
      showNote("אלו הודעות לדוגמה. כדי לחבר את גיליון ההודעות, הדביקו את קישור ה-CSV של הגיליון בשדה messagesCsvUrl בקובץ config.js (ההסבר המלא בקובץ README.md).");
      return Promise.resolve();
    }
    clearTimeout(messagesRetryTimer);
    const getCsv = function (url) {
      return fetchWithTimeout(url, 15000)
        .then(function (res) { return res.text(); })
        .then(function (text) {
          if (/^\s*<(!doctype|html)/i.test(text)) throw new Error("Got HTML instead of CSV – check the link");
          return text;
        });
    };
    // 1) straight from Google; 2) if this network can't reach Google's file
    // server, the same published CSV through a public proxy.
    return getCsv(settings.messagesCsvUrl)
      .catch(function (err) {
        console.warn("Messages: direct fetch failed, trying the backup route:", err);
        return getCsv("https://api.allorigins.win/raw?url=" + encodeURIComponent(settings.messagesCsvUrl));
      })
      .then(function (text) {
        currentMessagesCsv = text;
        cache.set("messagesCsv", text);
        renderMessagesFromCsv(text);
        showNote("");
      })
      .catch(function (err) {
        console.warn("Messages fetch failed, keeping last good data (retrying in 1 minute):", err);
        messagesRetryTimer = setTimeout(loadMessages, 60 * 1000);
        if (currentMessagesCsv === null) {
          const cached = cache.get("messagesCsv");
          if (cached && typeof cached.data === "string") {
            currentMessagesCsv = cached.data;
            renderMessagesFromCsv(cached.data);
          } else if (!messagesSignature) {
            renderMessages([{ title: "ההודעות ייטענו בקרוב", body: "", important: false, date: "" }]);
          }
        }
      });
  }

  /* ---------- Never-ending scroll for messages that don't fit ----------
   * When the messages are taller than the screen, a copy of them is added
   * right after the originals and the list moves up continuously. When the
   * first copy reaches the top, the offset wraps around, so it loops forever
   * with no jump and no pauses. */
  const scroller = (function () {
    const SPEED = 28;        // px per second (at 1080p; scaled with font size)
    let offset = 0, last = 0;
    const wide = window.matchMedia("(min-width: 801px)");

    function list() { return $("messages-list"); }
    function clones() { return list().querySelectorAll(".clone"); }

    function removeClones() {
      Array.prototype.forEach.call(clones(), function (c) { c.remove(); });
      $("messages-viewport").classList.remove("looping");
    }
    function addClones() {
      const originals = Array.prototype.slice.call(list().children);
      originals.forEach(function (li) {
        const c = li.cloneNode(true);
        c.classList.add("clone");
        c.setAttribute("aria-hidden", "true");
        list().appendChild(c);
      });
      $("messages-viewport").classList.add("looping");
    }
    /** Height of one full set of messages, including the gap before the copy. */
    function loopHeight() {
      const first = list().firstElementChild, firstClone = list().querySelector(".clone");
      return first && firstClone ? firstClone.offsetTop - first.offsetTop : 0;
    }
    function apply() {
      list().style.transform = offset ? "translateY(" + (-offset) + "px)" : "";
    }
    function reset() {
      removeClones();
      offset = 0;
      apply();
    }
    /** px to add to one set's loop height to compare it with the un-cloned list height */
    function loopToListDiff() {
      const cs = getComputedStyle(list());
      return (parseFloat(cs.paddingBottom) || 0) - (parseFloat(cs.rowGap) || 0);
    }
    function frame(now) {
      const dt = last ? Math.min(now - last, 100) : 0;
      last = now;
      const vpHeight = $("messages-viewport").clientHeight;
      if (!wide.matches) {
        if (clones().length) reset();
      } else if (!clones().length) {
        if (list().scrollHeight > vpHeight + 1) addClones(); // doesn't fit: start looping
      } else {
        const loop = loopHeight();
        if (loop + loopToListDiff() <= vpHeight + 1) {
          reset(); // fits again (e.g. a message was removed)
        } else {
          const rem = parseFloat(getComputedStyle(document.documentElement).fontSize) || 30;
          offset += (SPEED * rem / 30) * dt / 1000;
          if (offset >= loop) offset -= loop; // seamless wrap
          apply();
        }
      }
      requestAnimationFrame(frame);
    }
    return { start: function () { reset(); requestAnimationFrame(frame); }, reset: reset };
  })();

  /* ---------- Weather (Open-Meteo) ---------- */
  function renderWeather(w) {
    const info = weatherInfo(w.code, w.isDay);
    $("weather-city").textContent = "מזג האוויר ב" + settings.weather.city;
    $("weather-temp").textContent = Math.round(w.temp) + "°";
    $("weather-desc").textContent = info.text || "—";
    $("weather-icon").querySelector("use").setAttribute("href", "#wx-" + info.icon);
    $("weather-max").textContent = w.max == null ? "--" : Math.round(w.max) + "°";
    $("weather-min").textContent = w.min == null ? "--" : Math.round(w.min) + "°";
    $("weather-rain").textContent = w.rain == null ? "--" : Math.round(w.rain) + "%";
    $("weather-wind").textContent = w.wind == null ? "--" : Math.round(w.wind) + " קמ״ש";
    renderHourly(w.hourly);
  }

  /** Pick the next 24 hours in 3-hour steps from Open-Meteo's hourly arrays. */
  function hourlySlots(h, currentTime) {
    if (!h || !Array.isArray(h.time)) return [];
    let start = h.time.findIndex(function (t) { return t > (currentTime || ""); });
    if (start < 0) return [];
    const slots = [];
    for (let i = start; i < h.time.length && slots.length < HOURLY_SLOTS; i += HOURLY_STEP) {
      slots.push({
        time: h.time[i], // local time, e.g. "2026-12-01T16:00"
        temp: h.temperature_2m ? h.temperature_2m[i] : null,
        code: h.weather_code ? h.weather_code[i] : null,
        rain: h.precipitation_probability ? h.precipitation_probability[i] : null,
        isDay: h.is_day ? h.is_day[i] : 1
      });
    }
    return slots;
  }

  function renderHourly(slots) {
    const now = Date.now();
    // drop hours that have passed (matters only when showing saved data)
    const upcoming = (slots || []).filter(function (s) {
      const t = new Date(s.time).getTime();
      return !isNaN(t) && t > now - 60 * 60 * 1000;
    });
    const section = $("hourly-section");
    if (!upcoming.length) { section.hidden = true; return; }
    const SVG = "http://www.w3.org/2000/svg";
    const frag = document.createDocumentFragment();
    upcoming.forEach(function (s) {
      const info = weatherInfo(s.code, s.isDay);
      const li = el("li", "hour");
      li.appendChild(el("span", "hour-time", s.time.slice(11, 16)));
      const svg = document.createElementNS(SVG, "svg");
      svg.setAttribute("class", "hour-icon");
      svg.setAttribute("viewBox", "0 0 64 64");
      svg.setAttribute("aria-hidden", "true");
      const use = document.createElementNS(SVG, "use");
      use.setAttribute("href", "#wx-" + info.icon);
      svg.appendChild(use);
      li.appendChild(svg);
      li.appendChild(el("span", "hour-temp", s.temp == null ? "--" : Math.round(s.temp) + "°"));
      const rain = s.rain == null ? 0 : Math.round(s.rain);
      const r = el("span", "hour-rain" + (rain >= 30 ? " likely" : ""), rain + "%");
      r.title = "סיכוי לגשם";
      li.appendChild(r);
      frag.appendChild(li);
    });
    $("weather-hourly").replaceChildren(frag);
    section.hidden = false;
  }

  function setWeatherUpdated(ts, stale) {
    $("weather-updated").textContent = ts ? "עודכן ב-" + timeHM(ts) + (stale ? " (נתונים שמורים)" : "") : "";
  }

  function loadWeather() {
    const w = settings.weather;
    const url = "https://api.open-meteo.com/v1/forecast" +
      "?latitude=" + encodeURIComponent(w.latitude) +
      "&longitude=" + encodeURIComponent(w.longitude) +
      "&current=temperature_2m,weather_code,wind_speed_10m,is_day" +
      "&daily=temperature_2m_max,temperature_2m_min,precipitation_probability_max" +
      "&hourly=temperature_2m,weather_code,precipitation_probability,is_day" +
      "&timezone=Asia%2FJerusalem&forecast_days=2";
    return fetchWithTimeout(url, 20000)
      .then(function (res) { return res.json(); })
      .then(function (j) {
        if (!j || !j.current || typeof j.current.temperature_2m !== "number") throw new Error("Bad weather data");
        const d = j.daily || {};
        const data = {
          temp: j.current.temperature_2m,
          code: j.current.weather_code,
          wind: j.current.wind_speed_10m,
          isDay: j.current.is_day,
          max: d.temperature_2m_max ? d.temperature_2m_max[0] : null,
          min: d.temperature_2m_min ? d.temperature_2m_min[0] : null,
          rain: d.precipitation_probability_max ? d.precipitation_probability_max[0] : null,
          hourly: hourlySlots(j.hourly, j.current.time)
        };
        renderWeather(data);
        setWeatherUpdated(Date.now(), false);
        cache.set("weather", data);
      })
      .catch(function (err) {
        console.warn("Weather fetch failed, keeping last good data:", err);
        const cached = cache.get("weather");
        if (cached && cached.data) {
          renderWeather(cached.data); // also drops forecast hours that have already passed
          setWeatherUpdated(cached.at, true);
        }
      });
  }

  /* ---------- News ticker (ynet RSS via public CORS proxies) ---------- */
  function newsViaRss2Json(feedUrl) {
    const url = "https://api.rss2json.com/v1/api.json?rss_url=" + encodeURIComponent(feedUrl);
    return fetchWithTimeout(url, 20000)
      .then(function (res) { return res.json(); })
      .then(function (j) {
        if (!j || j.status !== "ok" || !Array.isArray(j.items)) throw new Error("rss2json failed");
        return j.items.map(function (it) { return it.title; });
      });
  }

  function newsViaAllOrigins(feedUrl) {
    const url = "https://api.allorigins.win/raw?url=" + encodeURIComponent(feedUrl);
    return fetchWithTimeout(url, 20000)
      .then(function (res) { return res.text(); })
      .then(function (xmlText) {
        const doc = new DOMParser().parseFromString(xmlText, "text/xml");
        if (doc.getElementsByTagName("parsererror").length) throw new Error("Bad RSS XML");
        const items = Array.prototype.slice.call(doc.getElementsByTagName("item"));
        return items.map(function (item) {
          const t = item.getElementsByTagName("title")[0];
          return t ? t.textContent : "";
        });
      });
  }

  /** Google News titles end with " - <outlet>"; show the outlet smaller after the headline. */
  function tickerItem(entry) {
    const item = el("span", "ticker-item");
    const title = typeof entry === "string" ? entry : String(entry && entry.t || "");
    if (entry && entry.local && settings.newsLocalTag) item.appendChild(el("span", "ticker-tag", settings.newsLocalTag));
    const m = title.match(/^(.*\S)\s+[-–—]\s+([^-–—]{2,40})$/);
    if (m) {
      item.appendChild(document.createTextNode(m[1]));
      item.appendChild(el("span", "ticker-source", m[2]));
    } else {
      item.appendChild(document.createTextNode(title));
    }
    return item;
  }

  let newsSignature = "";
  function renderNews(titles, label) {
    const ticker = $("ticker");
    if (!titles.length) { ticker.hidden = true; return; }
    $("ticker-label").textContent = label || settings.newsSourceName;
    const sig = JSON.stringify([titles, label || ""]);
    if (sig === newsSignature && !ticker.hidden) return;
    newsSignature = sig;
    ticker.hidden = false;

    const track = $("ticker-track");
    const buildCopy = function () {
      const group = el("div", "ticker-group");
      group.style.display = "flex";
      titles.forEach(function (t) { group.appendChild(tickerItem(t)); });
      return group;
    };
    track.replaceChildren(buildCopy());
    // Make one copy at least as wide as the screen, then duplicate it for a seamless loop.
    const windowWidth = track.parentElement.clientWidth || window.innerWidth;
    let guard = 0;
    while (track.firstChild.scrollWidth < windowWidth && guard++ < 10) {
      titles.forEach(function (t) { track.firstChild.appendChild(tickerItem(t)); });
    }
    track.appendChild(track.firstChild.cloneNode(true));
    const copyWidth = track.firstChild.scrollWidth;
    const pxPerSecond = Math.max(60, window.innerWidth / 16); // slow and readable
    track.style.setProperty("--ticker-duration", Math.round(copyWidth / pxPerSecond) + "s");
    // restart the animation
    track.style.animation = "none";
    void track.offsetWidth;
    track.style.animation = "";
  }

  /** The outlet name Google News puts at the end of a headline ("… - הארץ"), or "". */
  function headlineSource(title) {
    const m = /\s[-–—]\s+([^-–—]{2,40})$/.exec(title);
    return m ? m[1].trim() : "";
  }

  function isBlockedSource(title) {
    const src = headlineSource(title);
    return !!src && settings.newsBlockedSources.some(function (b) { return src === b || src.indexOf(b) === 0; });
  }

  function cleanTitles(list, max) {
    return list
      .map(function (t) { return decodeEntities(String(t || "")).replace(/\s+/g, " ").trim(); })
      .filter(function (t) { return t && !isBlockedSource(t); })
      .slice(0, max || settings.newsCount);
  }

  /** Headlines of one feed: rss2json first, allorigins if that fails. Rejects if there are none. */
  function fetchFeed(feedUrl, max) {
    // Write Hebrew and other non-ASCII characters in the address as %XX, so
    // every proxy passes the address on to the feed unchanged.
    try { feedUrl = new URL(feedUrl).href; } catch (e) { /* keep as written */ }
    return newsViaRss2Json(feedUrl)
      .catch(function (err) {
        console.warn("rss2json failed, trying allorigins:", err);
        return newsViaAllOrigins(feedUrl);
      })
      .then(function (titles) {
        titles = cleanTitles(titles, max);
        if (!titles.length) {
          const empty = new Error("No headlines in " + feedUrl);
          empty.empty = true; // the feed answered, it just has nothing right now
          throw empty;
        }
        return titles;
      });
  }

  const MAIN_NEWS_KEEP_MS = 6 * 3600 * 1000;

  /** National headlines; on a short failure keep the last ones (6h), then the fallback feed if set. */
  function nationalNews() {
    const main = settings.newsRssUrl, fallback = settings.newsFallbackRssUrl;
    if (!main) return Promise.resolve([]);
    return fetchFeed(main)
      .then(function (titles) {
        cache.set("newsMain", { titles: titles });
        return titles;
      })
      .catch(function (err) {
        const last = cache.get("newsMain");
        if (!err.empty && last && last.data && Array.isArray(last.data.titles) && Date.now() - last.at < MAIN_NEWS_KEEP_MS) {
          console.warn("National news unavailable, keeping its last headlines:", err);
          return last.data.titles;
        }
        if (!fallback || fallback === main) throw err;
        console.warn("National news empty or unavailable, using the fallback feed:", err);
        return fetchFeed(fallback);
      });
  }

  /** Local headlines (tagged on screen). None this week, or unavailable for long → none. */
  function localNews() {
    if (!settings.newsLocalRssUrl || !settings.newsLocalCount) return Promise.resolve([]);
    return fetchFeed(settings.newsLocalRssUrl, settings.newsLocalCount)
      .then(function (titles) { cache.set("newsLocal", titles); return titles; })
      .catch(function (err) {
        if (err.empty) return [];
        const last = cache.get("newsLocal");
        if (last && Array.isArray(last.data) && Date.now() - last.at < MAIN_NEWS_KEEP_MS) return last.data;
        console.warn("Local news unavailable:", err);
        return [];
      });
  }

  /** One local headline after every few national ones, starting with a local one. */
  function mixNews(national, local) {
    const out = [];
    const step = local.length ? Math.max(1, Math.round(national.length / local.length)) : Infinity;
    let li = 0;
    if (local.length) out.push({ t: local[li++], local: true });
    national.forEach(function (t, i) {
      out.push({ t: t, local: false });
      if ((i + 1) % step === 0 && li < local.length) out.push({ t: local[li++], local: true });
    });
    while (li < local.length) out.push({ t: local[li++], local: true });
    return out;
  }

  function loadNews() {
    const settled = function (p) { return p.then(function (v) { return v; }, function () { return []; }); };
    return Promise.all([settled(nationalNews()), localNews()])
      .then(function (both) {
        const items = mixNews(both[0], both[1]);
        if (!items.length) throw new Error("No headlines from any news feed");
        return { titles: items, label: settings.newsSourceName };
      })
      .then(function (news) {
        cache.set("news", news);
        renderNews(news.titles, news.label);
      })
      .catch(function (err) {
        console.warn("News unavailable:", err);
        if (newsSignature) return; // keep showing the last good headlines
        const cached = cache.get("news");
        const data = cached && cached.data;
        const titles = Array.isArray(data) ? data : data && data.titles; // older cache stored a plain list
        // use cached headlines only if they are less than 6 hours old
        if (Array.isArray(titles) && titles.length && Date.now() - cached.at < 6 * 3600 * 1000) {
          renderNews(titles, data.label);
        } else {
          $("ticker").hidden = true; // hide quietly
        }
      });
  }

  /* ---------- City updates from a public Telegram channel ----------
   * Telegram's public preview (t.me/s/<channel>) can't be read by a web page
   * directly, so: 1) RSSHub turns the channel into RSS and rss2json delivers
   * it as JSON; 2) if that fails, the preview page itself through allorigins. */
  const CITY_POSTS = 5;                         // how many recent posts to rotate
  const CITY_MAX_AGE_MS = 14 * 24 * 3600 * 1000; // ignore posts older than 2 weeks
  const CITY_ROTATE_MS = 12000;   // how long a short post stays on screen
  const CITY_START_MS = 4000;     // a long post: pause at the top before scrolling…
  const CITY_END_MS = 4000;       // …and at the end before moving on
  const CITY_SPEED = 22;          // scroll speed, px per second at 1080p

  /** Plain text of a post's HTML: <br> → new line, no images, no *bold* markers. */
  function postText(html) {
    const doc = new DOMParser().parseFromString("<!doctype html><body>" + (html || ""), "text/html");
    doc.querySelectorAll("br").forEach(function (br) { br.replaceWith("\n"); });
    doc.querySelectorAll("p, div").forEach(function (b) { b.append("\n"); });
    doc.querySelectorAll("img, video, audio, script, style").forEach(function (m) { m.remove(); });
    // link-preview cards (RSSHub puts them in a <blockquote> starting with the site's domain)
    doc.querySelectorAll("blockquote").forEach(function (q) {
      const first = q.firstElementChild ? q.firstElementChild.textContent.trim() : "";
      if (/^[\w-]+(\.[\w-]+)+$/.test(first) || q.querySelector("a[href]")) q.remove();
    });
    return stripLinks((doc.body.textContent || "")
      .replace(/[*\u200f\u200e]/g, "")
      .replace(/[ \t]+\n/g, "\n"));
  }

  function cityViaRss() {
    const feed = "https://rsshub.app/telegram/channel/" + encodeURIComponent(settings.telegramChannel);
    return fetchWithTimeout("https://api.rss2json.com/v1/api.json?rss_url=" + encodeURIComponent(feed), 20000)
      .then(function (res) { return res.json(); })
      .then(function (j) {
        if (!j || j.status !== "ok" || !Array.isArray(j.items)) throw new Error("rss2json/rsshub failed");
        return j.items.map(function (it) {
          // rss2json gives "YYYY-MM-DD HH:MM:SS" in UTC
          const t = Date.parse(String(it.pubDate || "").replace(" ", "T") + "Z");
          return { time: t, text: postText(it.description || it.content || "") };
        });
      });
  }

  function cityViaPreview() {
    const page = "https://t.me/s/" + encodeURIComponent(settings.telegramChannel);
    return fetchWithTimeout("https://api.allorigins.win/raw?url=" + encodeURIComponent(page), 20000)
      .then(function (res) { return res.text(); })
      .then(function (html) {
        const doc = new DOMParser().parseFromString(html, "text/html");
        const msgs = Array.prototype.slice.call(doc.querySelectorAll(".tgme_widget_message"));
        if (!msgs.length) throw new Error("No posts in Telegram preview");
        return msgs.map(function (m) {
          const body = m.querySelector(".tgme_widget_message_bubble > .tgme_widget_message_text");
          const time = m.querySelector(".tgme_widget_message_date time");
          return {
            time: time ? Date.parse(time.getAttribute("datetime")) : NaN,
            text: body ? postText(body.innerHTML) : ""
          };
        });
      });
  }

  function cleanPosts(posts) {
    const now = Date.now();
    return posts
      .filter(function (p) { return p.text && !isNaN(p.time) && now - p.time < CITY_MAX_AGE_MS; })
      .sort(function (a, b) { return b.time - a.time; })
      .slice(0, CITY_POSTS);
  }

  const cityFmt = new Intl.DateTimeFormat("he-IL", { day: "numeric", month: "numeric", hour: "2-digit", minute: "2-digit", hour12: false });
  let cityPosts = [], cityIndex = 0, citySignature = "", cityTimer = null, cityRun = 0;

  function showCityPost(i) {
    const p = cityPosts[i];
    if (!p) return;
    const lines = p.text.split("\n");
    const title = lines.shift();
    $("city-post-date").textContent = cityFmt.format(new Date(p.time)).replace(",", " ·");
    $("city-post-title").textContent = title;
    $("city-post-body").textContent = lines.join("\n").trim();
    $("city-post-body").scrollTop = 0;
    $("city-post-body").classList.remove("scrolled", "at-end");
    Array.prototype.forEach.call($("city-dots").children, function (d, k) { d.className = k === i ? "on" : ""; });
  }

  function renderCity(posts) {
    const sig = JSON.stringify(posts);
    if (sig === citySignature) return;
    citySignature = sig;
    cityPosts = posts;
    const show = posts.length > 0;
    $("city-panel").hidden = !show;
    $("side").classList.toggle("has-city", show);
    if (!show) return;
    $("city-title").textContent = settings.cityUpdatesTitle;
    const dots = document.createDocumentFragment();
    posts.forEach(function () { dots.appendChild(el("span")); });
    $("city-dots").replaceChildren(dots);
    $("city-dots").hidden = posts.length < 2;
    cityIndex = 0;
    cityCycle();
  }

  /** Show the current post; scroll a long one down to its end; then go to the next post. */
  function cityCycle() {
    const token = ++cityRun;               // a newer render cancels this cycle
    const alive = function () { return token === cityRun; };
    clearTimeout(cityTimer);
    showCityPost(cityIndex);
    const body = $("city-post-body");

    function next() {
      if (!alive()) return;
      const post = $("city-post");
      post.classList.add("fading");
      cityTimer = setTimeout(function () {
        if (!alive()) return;
        cityIndex = (cityIndex + 1) % cityPosts.length; // one post only: show it again from the top
        post.classList.remove("fading");
        cityCycle();
      }, 600);
    }

    cityTimer = setTimeout(function () {
      if (!alive()) return;
      const max = body.scrollHeight - body.clientHeight;
      if (max <= 2) {                      // fits: just keep it on screen a while
        if (cityPosts.length > 1) cityTimer = setTimeout(next, CITY_ROTATE_MS - CITY_START_MS);
        return;                            // a single short post simply stays
      }
      const rem = parseFloat(getComputedStyle(document.documentElement).fontSize) || 16;
      const speed = CITY_SPEED * rem / 30;
      let pos = 0, last = null;
      body.classList.add("scrolled");
      (function step(now) {
        if (!alive()) return;
        if (last !== null) pos = Math.min(max, pos + speed * Math.min(now - last, 100) / 1000);
        last = now;
        body.scrollTop = pos;
        if (pos >= max) {
          body.classList.add("at-end");
          cityTimer = setTimeout(next, CITY_END_MS);
          return;
        }
        requestAnimationFrame(step);
      })(performance.now());
    }, CITY_START_MS);
  }

  function loadCity() {
    if (!settings.telegramChannel) return Promise.resolve();
    return cityViaRss()
      .then(function (posts) {
        posts = cleanPosts(posts);
        if (!posts.length) throw new Error("No recent posts via RSS");
        return posts;
      })
      .catch(function (err) {
        console.warn("City updates: RSS route failed, trying the Telegram preview:", err);
        return cityViaPreview().then(cleanPosts);
      })
      .then(function (posts) {
        cache.set("city", posts);
        renderCity(posts);
      })
      .catch(function (err) {
        console.warn("City updates unavailable, keeping last good posts:", err);
        if (citySignature) return;
        const cached = cache.get("city");
        if (cached && Array.isArray(cached.data)) renderCity(cleanPosts(cached.data));
      });
  }

  /* ---------- Shabbat times and holidays (Hebcal) ----------
   * Hebcal's free Shabbat API (CORS-enabled, no key) gives this week's
   * candle-lighting and havdalah times, the parasha and holidays for the
   * building's location. Shabbat times are shown on Friday and Saturday
   * only; Hanukkah gets a menorah with tonight's candles. */
  let jcalData = null;

  function ymd(d) {
    return d.getFullYear() + "-" + String(d.getMonth() + 1).padStart(2, "0") + "-" + String(d.getDate()).padStart(2, "0");
  }

  function loadJewishCalendar() {
    if (!settings.jewishCalendar) return;
    const today = ymd(new Date());
    const cached = cache.get("jcal");
    if (cached && cached.data && cached.data.day === today && Date.now() - cached.at < 6 * 3600 * 1000) {
      jcalData = cached.data; renderJewishCalendar(); return;
    }
    const [y, m, d] = today.split("-");
    const url = "https://www.hebcal.com/shabbat?cfg=json&M=on&lg=he" +
      "&latitude=" + settings.weather.latitude + "&longitude=" + settings.weather.longitude +
      "&tzid=Asia%2FJerusalem&gy=" + y + "&gm=" + Number(m) + "&gd=" + Number(d);
    fetchWithTimeout(url, 20000)
      .then(function (res) { return res.json(); })
      .then(function (j) {
        if (!j || !Array.isArray(j.items)) throw new Error("Unexpected Hebcal response");
        jcalData = { day: today, items: j.items.map(function (it) {
          return { category: it.category, date: String(it.date || ""), hebrew: String(it.hebrew || ""),
                   orig: String(it.title_orig || ""), subcat: String(it.subcat || "") };
        }) };
        cache.set("jcal", jcalData);
        renderJewishCalendar();
      })
      .catch(function (err) {
        console.warn("Shabbat/holiday times unavailable, keeping last good data:", err);
        if (!jcalData && cached && cached.data) { jcalData = cached.data; renderJewishCalendar(); }
      });
  }

  /** A menorah (SVG) with `lit` candles burning, added from the right, plus the shamash. */
  function menorahSvg(lit) {
    const NS = "http://www.w3.org/2000/svg";
    const svg = document.createElementNS(NS, "svg");
    svg.setAttribute("viewBox", "0 0 100 72");
    function add(tag, attrs, parent) {
      const e = document.createElementNS(NS, tag);
      Object.keys(attrs).forEach(function (k) { e.setAttribute(k, attrs[k]); });
      (parent || svg).appendChild(e);
      return e;
    }
    const metal = "#f2c14e";                                   // gold, readable on every header
    add("path", { d: "M34 70h32l-6-7h-20z", fill: metal });      // base
    add("rect", { x: 47.5, y: 36, width: 5, height: 28, fill: metal }); // stem
    add("rect", { x: 3, y: 40, width: 94, height: 4.5, rx: 2.2, fill: metal }); // arms bar
    const flames = add("g", {});
    const order = [8, 7, 6, 5, 3, 2, 1, 0];                      // lighting order from the right
    const wax = ["#ffffff", "#9fd3ff"];
    for (let i = 0; i < 9; i++) {
      const x = 6 + i * 11, shamash = i === 4, cupY = shamash ? 26 : 34;
      if (shamash) add("rect", { x: x - 2, y: cupY + 4, width: 4, height: 40 - cupY - 4, fill: metal });
      add("rect", { x: x - 4.2, y: cupY, width: 8.4, height: 5, rx: 1.5, fill: metal }); // cup
      const on = shamash ? lit > 0 : order.indexOf(i) < lit;
      if (!on) continue;
      const top = cupY - 13;
      add("rect", { x: x - 2.4, y: top, width: 4.8, height: 13, rx: 1, fill: shamash ? "#ffffff" : wax[i % 2] });
      const f = add("g", { class: "menorah-flame" }, flames);
      add("path", { d: "M" + x + " " + (top - 11) + "c4 4.6 4.6 8 0 10c-4.6-2-4-5.4 0-10z", fill: "#ff9f1a" }, f);
      add("path", { d: "M" + x + " " + (top - 6.5) + "c2 2.4 2.3 4.2 0 5.3c-2.3-1.1-2-2.9 0-5.3z", fill: "#fff3b0" }, f);
    }
    return svg;
  }

  /* Holidays other than Hanukkah: matched on Hebcal's English title. */
  const HOLIDAYS = [
    { re: /^(Erev )?Rosh Hashana/, icon: "apple", greet: function () { return "שנה טובה ומתוקה"; } },
    { re: /^(Erev )?Yom Kippur/, icon: null, greet: function () { return "גמר חתימה טובה"; } },
    { re: /^(Erev )?Sukkot|^Shmini Atzeret|^Simchat Torah/, icon: "sukkah",
      greet: function (t) { return /^(Erev )?Sukkot/.test(t) ? "חג סוכות שמח" : "חג שמח"; }, plain: true },
    { re: /^(Erev )?Pesach/, icon: "matzah", greet: function () { return "חג פסח שמח"; }, plain: true },
    { re: /^(Erev )?Shavuot/, icon: "wheat", greet: function () { return "חג שבועות שמח"; } },
    { re: /^(Erev )?Purim|^Shushan Purim/, icon: "mask", greet: function () { return "פורים שמח"; } },
    { re: /^Yom HaAtzma/, icon: "flag", greet: function () { return "יום עצמאות שמח"; } }
  ];

  /** Small holiday drawings (SVG), same size as the menorah. */
  function holidaySvg(kind) {
    const NS = "http://www.w3.org/2000/svg";
    const svg = document.createElementNS(NS, "svg");
    svg.setAttribute("viewBox", "0 0 100 72");
    function add(tag, attrs) {
      const e = document.createElementNS(NS, tag);
      Object.keys(attrs).forEach(function (k) { e.setAttribute(k, attrs[k]); });
      svg.appendChild(e);
      return e;
    }
    if (kind === "candles") {                                                                       // Shabbat candles
      svg.setAttribute("viewBox", "14 0 72 72");                                                    // trim the empty sides
      svg.setAttribute("class", "candles");
      add("ellipse", { cx: 50, cy: 66, rx: 34, ry: 4.5, fill: "#f2c14e" });                         // tray
      [36, 64].forEach(function (x) {
        add("rect", { x: x - 7, y: 57, width: 14, height: 8, rx: 2, fill: "#f2c14e" });             // holder
        add("rect", { x: x - 4.5, y: 24, width: 9, height: 34, rx: 1.5, fill: "#ffffff" });         // candle
        add("rect", { x: x - 0.6, y: 18, width: 1.2, height: 6, fill: "#5a4630" });                 // wick
        const f = document.createElementNS(NS, "g");
        f.setAttribute("class", "menorah-flame");
        svg.appendChild(f);
        [["M" + x + " 2c6 7 7 12 0 16c-7-4-6-9 0-16z", "#ff9f1a"], ["M" + x + " 9c3 3.6 3.4 6.3 0 8c-3.4-1.7-3-4.4 0-8z", "#fff3b0"]]
          .forEach(function (d) {
            const e = document.createElementNS(NS, "path");
            e.setAttribute("d", d[0]); e.setAttribute("fill", d[1]);
            f.appendChild(e);
          });
      });
    } else if (kind === "sukkah") {
      add("rect", { x: 18, y: 26, width: 64, height: 42, fill: "#f6e7c8" });                       // walls
      add("rect", { x: 14, y: 22, width: 5, height: 48, rx: 1, fill: "#b07a45" });                 // posts
      add("rect", { x: 81, y: 22, width: 5, height: 48, rx: 1, fill: "#b07a45" });
      add("rect", { x: 46, y: 40, width: 18, height: 28, fill: "#d9b98a" });                       // door
      for (let i = 0; i < 9; i++) {                                                                 // schach
        add("ellipse", { cx: 14 + i * 9, cy: 20 + (i % 2) * 3, rx: 9, ry: 5, fill: i % 2 ? "#2e8b3e" : "#4caf50" });
      }
      [[28, "#e53935"], [38, "#ffb300"], [72, "#8e24aa"]].forEach(function (d, i) {                // decorations
        add("line", { x1: d[0], y1: 25, x2: d[0], y2: 31 + i * 2, stroke: "#8d6e63", "stroke-width": 1 });
        add("circle", { cx: d[0], cy: 34 + i * 2, r: 3.5, fill: d[1] });
      });
    } else if (kind === "matzah") {
      [[22, 14, -6], [30, 22, 4]].forEach(function (m) {
        const g = add("g", { transform: "rotate(" + m[2] + " 50 40)" });
        const sq = document.createElementNS(NS, "rect");
        [["x", m[0]], ["y", m[1]], ["width", 48], ["height", 44], ["rx", 4], ["fill", "#e9c88e"], ["stroke", "#b98a4b"], ["stroke-width", 1.5]]
          .forEach(function (a) { sq.setAttribute(a[0], a[1]); });
        g.appendChild(sq);
        for (let row = 0; row < 5; row++) for (let col = 0; col < 6; col++) {
          const c = document.createElementNS(NS, "circle");
          c.setAttribute("cx", m[0] + 6 + col * 7.2); c.setAttribute("cy", m[1] + 6 + row * 8);
          c.setAttribute("r", 1.2); c.setAttribute("fill", "#9c6a2f");
          g.appendChild(c);
        }
      });
    } else if (kind === "mask") {
      add("path", { d: "M14 26c10-8 26-8 36 0c10-8 26-8 36 0c0 16-8 26-20 26c-8 0-12-6-16-10c-4 4-8 10-16 10c-12 0-20-10-20-26z",
                    fill: "#8e44ad", stroke: "#f2c14e", "stroke-width": 2.5 });
      add("ellipse", { cx: 32, cy: 34, rx: 8, ry: 5.5, fill: "rgba(0,0,0,.55)" });
      add("ellipse", { cx: 68, cy: 34, rx: 8, ry: 5.5, fill: "rgba(0,0,0,.55)" });
      add("rect", { x: 84, y: 38, width: 3.5, height: 32, rx: 1.5, fill: "#f2c14e", transform: "rotate(-20 86 38)" }); // stick
      [[12, 8, "#e53935"], [50, 6, "#4caf50"], [90, 10, "#ffb300"], [8, 60, "#29b6f6"]].forEach(function (c) {
        add("circle", { cx: c[0], cy: c[1], r: 2.5, fill: c[2] });                                // confetti
      });
    } else if (kind === "apple") {
      add("path", { d: "M40 26c-10-6-26 0-26 18c0 16 12 26 20 26c3 0 5-2 6-2s3 2 6 2c8 0 20-10 20-26c0-18-16-24-26-18z", fill: "#e53935" });
      add("path", { d: "M40 26c0-8 2-14 6-18", stroke: "#6d4c41", "stroke-width": 2.5, fill: "none" });
      add("path", { d: "M44 14c6-8 16-6 18-2c-6 4-12 5-18 2z", fill: "#4caf50" });
      add("path", { d: "M70 44h22l-3 24h-16z", fill: "#ffb300" });                                  // honey jar
      add("rect", { x: 68, y: 38, width: 26, height: 7, rx: 2, fill: "#b07a45" });
    } else if (kind === "wheat") {
      [[34, -14], [50, 0], [66, 14]].forEach(function (w) {
        const g = add("g", { transform: "rotate(" + w[1] + " " + w[0] + " 70)" });
        const stem = document.createElementNS(NS, "line");
        [["x1", w[0]], ["y1", 70], ["x2", w[0]], ["y2", 14], ["stroke", "#c99a2e"], ["stroke-width", 2.5]].forEach(function (a) { stem.setAttribute(a[0], a[1]); });
        g.appendChild(stem);
        for (let k = 0; k < 5; k++) [-1, 1].forEach(function (side) {
          const e = document.createElementNS(NS, "ellipse");
          [["cx", w[0] + side * 4], ["cy", 16 + k * 7], ["rx", 3.2], ["ry", 5.5], ["fill", "#f2c14e"],
           ["transform", "rotate(" + side * 25 + " " + (w[0] + side * 4) + " " + (16 + k * 7) + ")"]].forEach(function (a) { e.setAttribute(a[0], a[1]); });
          g.appendChild(e);
        });
      });
    } else if (kind === "flag") {
      add("rect", { x: 14, y: 10, width: 72, height: 52, rx: 2, fill: "#ffffff", stroke: "#d0d7e2", "stroke-width": 1 });
      add("rect", { x: 14, y: 16, width: 72, height: 7, fill: "#0038b8" });
      add("rect", { x: 14, y: 49, width: 72, height: 7, fill: "#0038b8" });
      add("path", { d: "M50 25l9 15.5h-18z", fill: "none", stroke: "#0038b8", "stroke-width": 2.6 });
      add("path", { d: "M50 46l9-15.5h-18z", fill: "none", stroke: "#0038b8", "stroke-width": 2.6 });
    }
    return svg;
  }

  function hhmm(iso) { const m = /T(\d\d:\d\d)/.exec(iso); return m ? m[1] : ""; }

  function timeSpan(text) { const s = el("span", "jcal-time", text); return s; }

  function setLine(id, parts) {
    const node = $(id);
    node.replaceChildren();
    parts.forEach(function (p) { node.append(typeof p === "string" ? document.createTextNode(p) : p); });
  }

  function renderJewishCalendar() {
    const box = $("jcal");
    if (!settings.jewishCalendar || !jcalData) { box.hidden = true; return; }
    const now = new Date(), today = ymd(now);
    const tomorrow = ymd(new Date(now.getFullYear(), now.getMonth(), now.getDate() + 1));
    const items = jcalData.items;
    const lines = [];
    let icon = null;

    // Shabbat: Friday and Saturday only
    const dow = now.getDay();
    if (dow === 5 || dow === 6) {
      // Friday: tonight's candles. Saturday: last night's. The end is the first havdalah after
      // them – on Sunday when a holiday follows Shabbat (e.g. Rosh Hashana).
      const yesterday = ymd(new Date(now.getFullYear(), now.getMonth(), now.getDate() - 1));
      const candles = items.filter(function (it) {
        return it.category === "candles" && it.date.slice(0, 10) === (dow === 5 ? today : yesterday);
      })[0];
      const havdalah = candles && items.filter(function (it) {
        return it.category === "havdalah" && it.date > candles.date;
      })[0];
      const parasha = items.filter(function (it) { return it.category === "parashat"; })[0];
      if (candles && havdalah) {
        lines.push(["שבת שלום" + (parasha ? " · " + parasha.hebrew : "")]);
        lines.push(["כניסה ", timeSpan(hhmm(candles.date)), " · יציאה ", timeSpan(hhmm(havdalah.date))]);
        icon = holidaySvg("candles");                       // a holiday drawing below replaces it
      }
    }

    // Hanukkah: tonight's candles (or the 8th day)
    const chanukah = items.filter(function (it) {
      return it.category === "holiday" && /^Chanukah/.test(it.orig) && it.date.slice(0, 10) === today;
    })[0];
    if (chanukah) {
      const m = /(\d) Candle/.exec(chanukah.orig);
      const n = m ? Number(m[1]) : 8;
      icon = menorahSvg(n);
      const tonight = "נר " + ["ראשון", "שני", "שלישי", "רביעי", "חמישי", "שישי", "שביעי", "שמיני"][n - 1];
      if (!m) lines.push(["חנוכה שמח · יום ח׳ – אחרון"]);
      else if (dow === 5) lines.push(["חנוכה שמח · הערב " + tonight]);   // lit before Shabbat (time above)
      else if (dow === 6) lines.push(["חנוכה שמח · הערב " + tonight + " ", timeSpan(hhmm(chanukah.date))]);
      else {
        lines.push(["חנוכה שמח!"]);
        lines.push(["הערב " + tonight + " · הדלקה ", timeSpan(hhmm(chanukah.date))]);
      }
    } else {
      // another holiday today: its drawing and greeting
      const todays = items.filter(function (it) { return it.category === "holiday" && it.date.slice(0, 10) === today; });
      let hol = null, kind = null;
      for (let k = 0; k < HOLIDAYS.length && !hol; k++) {
        hol = todays.filter(function (it) { return HOLIDAYS[k].re.test(it.orig); })[0] || null;
        if (hol) kind = HOLIDAYS[k];
      }
      if (!hol) {
        hol = todays.filter(function (it) { return it.subcat === "major"; })[0] || null;
        kind = hol ? { greet: function () { return "חג שמח"; } } : null;
      }
      if (hol) {
        const greet = kind.greet(hol.orig);
        // Sukkot and Pesach: just "סוכות" / "פסח" – no day letter, no (חוה״מ)
        const name = kind.plain ? hol.hebrew.replace(/\s*\(.*\)\s*$/, "").replace(/\s+[א-ת]{1,2}׳$/, "") : hol.hebrew;
        if (kind.icon) icon = holidaySvg(kind.icon);
        if (lines.length) lines.push([greet + (greet.indexOf(name) >= 0 ? "" : " · " + name)]);
        else {
          lines.push([greet + (lines.length ? "" : "!")]);
          if (greet.indexOf(name) < 0) lines.push([name]);
        }
      }
    }

    // Holiday eve / holiday end on a weekday (Friday and Saturday already show Shabbat times)
    if (dow !== 5 && dow !== 6) {
      const at = function (cat) {
        return items.filter(function (it) { return it.category === cat && it.date.slice(0, 10) === today; })[0];
      };
      const candles = at("candles"), havdalah = at("havdalah");
      const fast = items.some(function (it) { return it.category === "holiday" && /^Yom Kippur/.test(it.orig) && it.date.slice(0, 10) === today; });
      const parts = [];
      if (havdalah) parts.push(fast ? "צאת הצום " : "צאת החג ", timeSpan(hhmm(havdalah.date)));
      if (candles) { if (parts.length) parts.push(" · "); parts.push("הדלקת נרות ", timeSpan(hhmm(candles.date))); }
      if (parts.length) {
        if (lines.length < 3) lines.push(parts);
        else lines[2] = lines[2].concat([" · "], parts);
      }
    }

    if (!lines.length) { box.hidden = true; return; }
    ["jcal-line1", "jcal-line2", "jcal-line3"].forEach(function (id, k) { setLine(id, lines[k] || []); });
    if (icon) $("jcal-icon").replaceChildren(icon); else $("jcal-icon").replaceChildren();
    box.hidden = false;
  }

  /* ---------- Service-call QR code ----------
   * Drawn here from the link in config.js (vendor/qrcode.js, MIT), as SVG
   * squares: no outside service, so it shows even with no internet. */
  function renderServiceQr() {
    const url = settings.serviceQrUrl;
    if (!url || typeof qrcode !== "function") return;
    let qr;
    try { qr = qrcode(0, "M"); qr.addData(url); qr.make(); }
    catch (err) { console.warn("Service QR: could not build the code:", err); return; }
    const n = qr.getModuleCount(), q = 2; // quiet zone, in modules
    const NS = "http://www.w3.org/2000/svg";
    const svg = document.createElementNS(NS, "svg");
    svg.setAttribute("viewBox", "0 0 " + (n + 2 * q) + " " + (n + 2 * q));
    svg.setAttribute("shape-rendering", "crispEdges");
    let d = "";
    for (let r = 0; r < n; r++) for (let c = 0; c < n; c++) {
      if (qr.isDark(r, c)) d += "M" + (c + q) + " " + (r + q) + "h1v1h-1z";
    }
    const path = document.createElementNS(NS, "path");
    path.setAttribute("d", d);
    path.setAttribute("fill", "#000");
    svg.appendChild(path);
    $("service-qr-code").replaceChildren(svg);
    $("service-qr-title").textContent = settings.serviceQrTitle;
    $("service-qr-sub").textContent = settings.serviceQrText;
    const noText = !settings.serviceQrTitle && !settings.serviceQrText;
    $("service-qr").classList.toggle("qr-only", noText); // just the code, no text beside it
    if (noText) $("service-qr").setAttribute("aria-label", "קריאת שירות");
    if (/^https?:\/\//i.test(url)) $("service-qr").href = url; // tappable on a phone
    $("service-qr").hidden = false;
  }

  /* ---------- Start ---------- */
  renderServiceQr();
  loadJewishCalendar();
  setInterval(renderJewishCalendar, 60 * 1000);           // Friday/Saturday switch, new day
  setInterval(loadJewishCalendar, 60 * 60 * 1000);        // refetch when the cached day is stale

  function refreshAll() {
    loadMessages();
    loadWeather();
    loadNews();
    loadCity();
  }

  // Show cached data immediately so the screen is never empty while loading.
  (function showCachedFirst() {
    if (settings.messagesCsvUrl) {
      const m = cache.get("messagesCsv");
      if (m && typeof m.data === "string") { currentMessagesCsv = m.data; renderMessagesFromCsv(m.data); }
    }
    const w = cache.get("weather");
    if (w && w.data) { renderWeather(w.data); setWeatherUpdated(w.at, true); }
    else $("weather-city").textContent = "מזג האוויר ב" + settings.weather.city;
  })();

  tickClock();
  setInterval(tickClock, 1000);
  scroller.start();
  refreshAll();
  setInterval(refreshAll, REFRESH_MS);

  let resizeTimer = null;
  window.addEventListener("resize", function () {
    clearTimeout(resizeTimer);
    resizeTimer = setTimeout(function () {
      if (newsSignature) { const t = JSON.parse(newsSignature); newsSignature = ""; renderNews(t[0], t[1]); }
      scroller.reset();
    }, 300);
  });
})();
