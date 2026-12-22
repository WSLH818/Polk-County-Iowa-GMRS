/* Load changeable site content from updates.json at the site root.
   Relative path works under /Polk-County-Iowa-GMRS/ and at a domain root.
   If the file is missing, fails to load, or is not valid JSON, the
   content already written in each HTML page stays on screen. */
(function () {
  "use strict";

  function escapeHtml(value) {
    return String(value)
      .replace(/&/g, "&amp;")
      .replace(/</g, "&lt;")
      .replace(/>/g, "&gt;")
      .replace(/"/g, "&quot;");
  }

  /* Tiny, safe markup for editors: **bold**, `call signs`,
     **`bold call signs`**, and [label](url). Everything else is plain text. */
  function formatRichText(value) {
    var text = escapeHtml(value == null ? "" : value);
    text = text.replace(/\[([^\]]+)\]\(([^)]+)\)/g, function (_, label, href) {
      var safeHref = href.replace(/&amp;/g, "&");
      if (!/^(https?:\/\/|mailto:|[a-z0-9._~:/?#\[\]@!$&'()*+,;=%-]+)$/i.test(safeHref)) {
        return label;
      }
      var extra = /^(https?:\/\/|mailto:)/i.test(safeHref)
        ? ' target="_blank" rel="noopener"'
        : "";
      return '<a href="' + escapeHtml(safeHref) + '"' + extra + ">" + label + "</a>";
    });
    text = text.replace(/\*\*`([^`]+)`\*\*/g, '<strong class="mono">$1</strong>');
    text = text.replace(/\*\*([^*]+)\*\*/g, "<strong>$1</strong>");
    text = text.replace(/`([^`]+)`/g, '<span class="mono">$1</span>');
    return text;
  }

  function syncHeight() {
    if (window.__syncBannerHeight) window.__syncBannerHeight();
    else {
      var stack = document.getElementById("bannerStack");
      if (stack) {
        document.documentElement.style.setProperty("--alert-h", stack.offsetHeight + "px");
      }
    }
  }

  function setWeatherTabAlert(on) {
    var weatherTab = document.getElementById("weatherTab");
    if (!weatherTab) return;
    if (on) {
      weatherTab.classList.add("wx-alert");
      weatherTab.setAttribute("aria-label", "Weather — active weather alert");
    } else {
      weatherTab.classList.remove("wx-alert");
      weatherTab.removeAttribute("aria-label");
    }
  }

  function alertHasEnded(ends) {
    if (!ends) return false;
    var time = new Date(ends).getTime();
    return !isNaN(time) && time <= Date.now();
  }

  function hideAlert() {
    var banner = document.getElementById("alertBanner");
    var box = document.getElementById("activeAlerts");
    if (banner) banner.hidden = true;
    if (box) box.hidden = true;
    setWeatherTabAlert(false);
    syncHeight();
  }

  function showAlert() {
    var banner = document.getElementById("alertBanner");
    var box = document.getElementById("activeAlerts");
    if (banner) banner.hidden = false;
    if (box) box.hidden = false;
    setWeatherTabAlert(true);
    syncHeight();
  }

  function applyAlert(alert) {
    if (!alert || typeof alert !== "object") return;
    var banner = document.getElementById("alertBanner");
    if (!banner) return;

    if (alert.show === false) {
      hideAlert();
      return;
    }

    if (typeof alert.ends === "string") {
      banner.setAttribute("data-baked-ends", alert.ends);
    }
    var title = document.getElementById("alertBannerTitle");
    if (title && typeof alert.title === "string") title.textContent = alert.title;
    var list = document.getElementById("alertBannerList");
    if (list && typeof alert.text === "string") {
      list.innerHTML = '<span class="alert-item">' + escapeHtml(alert.text) + "</span>";
    }
    if (typeof alert.cta === "string") {
      var cta = banner.querySelector(".alert-banner-cta");
      if (cta) cta.innerHTML = formatRichText(alert.cta);
    }

    var details = alert.weatherDetails;
    var alertsList = document.getElementById("activeAlertsList");
    if (alertsList && details && typeof details === "object") {
      var name = typeof details.name === "string" ? details.name : "";
      var until = typeof details.until === "string" ? details.until : "";
      var headline = typeof details.headline === "string" ? details.headline : "";
      alertsList.innerHTML =
        "<li><b>" + escapeHtml(name) + "</b>" +
        '<span class="until">' + escapeHtml(until) + "</span>" +
        '<span class="headline">' + escapeHtml(headline) + "</span></li>";
    }

    if (alertHasEnded(banner.getAttribute("data-baked-ends"))) hideAlert();
    else if (alert.show !== false) showAlert();
  }

  function applyEventBanner(eventBanner) {
    var banner = document.getElementById("eventBanner");
    if (!banner || !eventBanner || typeof eventBanner !== "object") return;
    var title = document.getElementById("eventBannerTitle");
    var text = document.getElementById("eventBannerText");
    var link = document.getElementById("eventBannerLink");
    if (title && typeof eventBanner.title === "string") title.textContent = eventBanner.title;
    if (text && typeof eventBanner.text === "string") text.textContent = eventBanner.text;
    if (link && typeof eventBanner.href === "string" && eventBanner.href) {
      link.setAttribute("href", eventBanner.href);
    }
    var ended = typeof eventBanner.ends === "string" && alertHasEnded(eventBanner.ends);
    var show = eventBanner.show === true && !ended && String(eventBanner.text || "").trim() !== "";
    banner.hidden = !show;
    if (typeof eventBanner.ends === "string") {
      banner.setAttribute("data-ends", eventBanner.ends);
    }
    syncHeight();
  }

  function renderAnnouncement(item) {
    var li = document.createElement("li");
    var when = document.createElement("span");
    when.className = "when";
    when.textContent = item && item.when ? item.when : "";
    var body = document.createElement("div");
    var heading = document.createElement("h3");
    heading.textContent = item && item.title ? item.title : "";
    body.appendChild(heading);
    var paragraphs = item && Array.isArray(item.paragraphs) ? item.paragraphs : [];
    paragraphs.forEach(function (paragraph) {
      var p = document.createElement("p");
      if (item && item.largeText) {
        p.style.fontSize = "19px";
        p.style.lineHeight = "1.55";
      }
      p.innerHTML = formatRichText(paragraph);
      body.appendChild(p);
    });
    li.appendChild(when);
    li.appendChild(body);
    return li;
  }

  function applyAnnouncements(items) {
    var list = document.getElementById("annList");
    if (!list || !Array.isArray(items)) return;
    list.innerHTML = "";
    items.forEach(function (item) {
      if (item && typeof item === "object") list.appendChild(renderAnnouncement(item));
    });
  }

  function renderCalendarItem(item) {
    var li = document.createElement("li");
    var date = document.createElement("div");
    date.className = "cal-date" + (item && item.amberDate ? " amber" : "");
    var top = document.createElement("span");
    top.textContent = item && item.dateTop ? item.dateTop : "";
    var main = document.createElement("b");
    main.textContent = item && item.dateMain ? item.dateMain : "";
    date.appendChild(top);
    date.appendChild(main);
    var body = document.createElement("div");
    var heading = document.createElement("h4");
    heading.textContent = item && item.title ? item.title : "";
    var details = document.createElement("p");
    details.innerHTML = formatRichText(item && item.details ? item.details : "");
    body.appendChild(heading);
    body.appendChild(details);
    var tag = document.createElement("span");
    tag.className = "cal-tag";
    tag.textContent = item && item.tag ? item.tag : "";
    li.appendChild(date);
    li.appendChild(body);
    li.appendChild(tag);
    return li;
  }

  function fillCalendarList(id, items) {
    var list = document.getElementById(id);
    if (!list || !Array.isArray(items)) return;
    list.innerHTML = "";
    items.forEach(function (item) {
      if (item && typeof item === "object") list.appendChild(renderCalendarItem(item));
    });
  }

  function applyCalendar(calendar) {
    if (!calendar || typeof calendar !== "object") return;
    fillCalendarList("calStandingList", calendar.standing);
    fillCalendarList("calAresList", calendar.ares);
    fillCalendarList("calSoonList", calendar.comingSoon);
  }

  function applyUpdates(data) {
    if (!data || typeof data !== "object") return;
    applyAlert(data.alertBanner);
    applyEventBanner(data.eventBanner);
    applyAnnouncements(data.announcements);
    applyCalendar(data.calendar);
    if (window.__expireWeatherAlert) window.__expireWeatherAlert();
    syncHeight();
  }

  function expireEventBanner() {
    var banner = document.getElementById("eventBanner");
    if (!banner || banner.hidden) return;
    if (alertHasEnded(banner.getAttribute("data-ends"))) {
      banner.hidden = true;
      syncHeight();
    }
  }

  window.__applySiteUpdates = applyUpdates;

  fetch("updates.json", { cache: "no-cache" })
    .then(function (response) {
      if (!response.ok) throw new Error("updates.json missing");
      return response.text();
    })
    .then(function (text) {
      applyUpdates(JSON.parse(text));
    })
    .catch(function () {
      /* Keep the content already written in the HTML. */
    });

  setInterval(expireEventBanner, 60 * 1000);
})();
