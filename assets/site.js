  /* Net reminder banner, like the weather alert but gold and steady.
     It pops up 24 hours before the Thursday 8:00 PM Central
     G.R.E.A.T. net — from Wednesday 8:00 PM Central — stays through
     the net (until Thursday 9:00 PM Central), then hides until next
     week. Times are read in America/Chicago no matter where the
     visitor is, so the window is right everywhere. */
  (function () {
    var stack = document.getElementById("bannerStack");
    var banner = document.getElementById("netBanner");
    var text = document.getElementById("netBannerText");
    if (!stack || !banner || !text) return;

    /* Keep --alert-h at the whole stack's height (weather alert +
       net reminder) so the sticky nav and anchor offsets clear
       whichever banners are showing. The NWS script at the bottom
       calls this too whenever it shows or hides the weather banner. */
    function syncBannerHeight() {
      document.documentElement.style.setProperty(
        "--alert-h", stack.offsetHeight + "px");
    }
    window.__syncBannerHeight = syncBannerHeight;
    window.addEventListener("resize", syncBannerHeight);

    /* Which reminder, if any, for a Chicago day-of-week (0=Sun) and
       minutes since Chicago midnight. Pure, so the window is easy
       to check: Wed 8 PM -> "tomorrow", Thu before 8 PM -> "tonight",
       Thu 8-9 PM (the net itself) -> "now", anything else -> hidden. */
    function netReminderState(dow, mins) {
      if (dow === 3 && mins >= 20 * 60) return "tomorrow";  /* Wed evening */
      if (dow === 4 && mins < 20 * 60) return "tonight";    /* Thu daytime */
      if (dow === 4 && mins < 21 * 60) return "now";        /* Thu net hour */
      return null;
    }

    var MESSAGES = {
      tomorrow: "G.R.E.A.T. net tomorrow (Thursday) 8:00 PM on " +
        "462.700 MHz (PL 141.3) — charge your handhelds!",
      tonight: "G.R.E.A.T. net tonight (Thursday) 8:00 PM on " +
        "462.700 MHz (PL 141.3) — charge your handhelds!",
      now: "G.R.E.A.T. net is on the air now — tonight 8:00 PM on " +
        "462.700 MHz (PL 141.3) — check in!"
    };

    function update() {
      var state = null;
      try {
        var parts = new Intl.DateTimeFormat("en-US", {
          timeZone: "America/Chicago", weekday: "short",
          hour: "numeric", minute: "numeric", hour12: false
        }).formatToParts(new Date());
        var o = {};
        parts.forEach(function (p) { o[p.type] = p.value; });
        var dowMap = { Sun: 0, Mon: 1, Tue: 2, Wed: 3, Thu: 4, Fri: 5, Sat: 6 };
        var mins = (parseInt(o.hour, 10) % 24) * 60 + parseInt(o.minute, 10);
        state = netReminderState(dowMap[o.weekday], mins);
      } catch (e) {
        state = null; /* no timezone support: stay hidden, never wrong */
      }
      if (state) {
        text.textContent = MESSAGES[state];
        banner.hidden = false;
      } else {
        banner.hidden = true;
      }
      syncBannerHeight();
      /* Height can settle after fonts load; re-measure once. */
      if (window.requestAnimationFrame) requestAnimationFrame(syncBannerHeight);
    }

    update();
    if (document.fonts && document.fonts.ready) {
      document.fonts.ready.then(syncBannerHeight);
    }
    /* Re-check every minute so a page left open pops the reminder up
       Wednesday at 8 PM, switches to "tonight"/"on the air now", and
       hides it again after the net — no refresh needed. */
    setInterval(update, 60 * 1000);
    document.addEventListener("visibilitychange", function () {
      if (!document.hidden) update();
    });
  })();
  /* Collapsible tab menu: starts folded up on every screen size,
     phones and desktop alike. The ☰ Menu button folds it up or drops it down;
     picking a tab folds it back up out of the way. The red alert
     banner above the nav is untouched, and while a weather alert is
     active the Menu button itself carries a flashing ⚠ Alert badge,
     so the warning is visible even with the menu folded. */
  (function () {
    var nav = document.getElementById("siteNav");
    var toggle = document.getElementById("navToggle");
    var panel = document.getElementById("navPanel");
    var badge = document.getElementById("navAlertBadge");
    var weatherTab = document.getElementById("weatherTab");
    if (!nav || !toggle || !panel) return;
    var hideTimer = null;

    function setCollapsed(collapsed, instant) {
      toggle.setAttribute("aria-expanded", collapsed ? "false" : "true");
      if (hideTimer) { clearTimeout(hideTimer); hideTimer = null; }
      if (collapsed) {
        nav.classList.add("is-collapsed");
        if (instant) panel.hidden = true;
        else hideTimer = setTimeout(function () {
          if (nav.classList.contains("is-collapsed")) panel.hidden = true;
        }, 400);
      } else if (panel.hidden && !instant) {
        panel.hidden = false;
        /* let the folded state paint first so it animates open */
        requestAnimationFrame(function () {
          requestAnimationFrame(function () { nav.classList.remove("is-collapsed"); });
        });
      } else {
        panel.hidden = false;
        nav.classList.remove("is-collapsed");
      }
    }
    setCollapsed(true, true);

    toggle.addEventListener("click", function () {
      setCollapsed(!nav.classList.contains("is-collapsed"));
    });

    /* Fold the menu up after picking an on-page tab. Fold it
       instantly, before the browser works out where the tab's
       section sits — otherwise the closing menu shifts the page
       and the section heading lands hidden under the banner. */
    var links = nav.querySelectorAll(".nav-links a");
    for (var i = 0; i < links.length; i++) {
      links[i].addEventListener("click", function () { setCollapsed(true, true); });
    }

    /* Mirror the Weather Conditions tab's flashing alert state. */
    function syncBadge() {
      if (badge && weatherTab) badge.hidden = !weatherTab.classList.contains("wx-alert");
    }
    syncBadge();
    if (weatherTab && window.MutationObserver) {
      new MutationObserver(syncBadge).observe(weatherTab, { attributes: true, attributeFilter: ["class"] });
    }
  })();
  /* Airport weather pill freshness. While the written-in Des Moines
     airport reading is fresh it shows as-is (temperature + the time
     it was taken). Once it passes data-baked-expires, the pill stops
     showing that old temperature and instead shows the live Central
     time with "tap for current temp" — the tap opens the official
     NWS airport observations, so the number a visitor lands on is
     always the real current one. */
  (function () {
    var pill = document.getElementById("wxPill");
    var main = document.getElementById("wxPillMain");
    var sub = document.getElementById("wxPillSub");
    if (!pill || !main || !sub) return;
    var expires = new Date(pill.getAttribute("data-baked-expires") || "").getTime();
    var switched = false;

    function centralClock() {
      try {
        return new Intl.DateTimeFormat("en-US", {
          timeZone: "America/Chicago", hour: "numeric", minute: "2-digit"
        }).format(new Date());
      } catch (e) {
        return null; /* no timezone support: drop the clock, keep the tap */
      }
    }

    function update() {
      if (!isNaN(expires) && Date.now() < expires) return; /* still fresh */
      if (!switched) {
        switched = true;
        main.textContent = "Des Moines airport weather";
        pill.setAttribute("aria-label",
          "Des Moines airport weather — tap for the current official " +
          "temperature from the National Weather Service.");
      }
      var clock = centralClock();
      sub.textContent = clock
        ? "Now " + clock + " CT · tap for current temp"
        : "Tap for current temp";
    }

    update();
    /* Re-check every 30 seconds so a page left open drops the old
       temperature on time and the clock stays right. */
    setInterval(update, 30 * 1000);
    document.addEventListener("visibilitychange", function () {
      if (!document.hidden) update();
    });
  })();
(function(){
  "use strict";

  /* Copy buttons (radio settings, NOAA station) */
  document.querySelectorAll("[data-copy]").forEach(function(btn){
    var note = btn.parentElement.querySelector(".copy-note") ||
      (btn.parentElement.parentElement &&
       btn.parentElement.parentElement.querySelector(".copy-note"));
    var label = btn.textContent;
    btn.addEventListener("click", function(){
      function done(ok){
        if (note) note.textContent = ok ? "Copied — paste it into your notes." :
          "Copy didn't work here — it's shown on the card above.";
        btn.textContent = ok ? "Copied ✓" : label;
        setTimeout(function(){ btn.textContent = label; }, 2600);
      }
      if (navigator.clipboard && navigator.clipboard.writeText) {
        navigator.clipboard.writeText(btn.getAttribute("data-copy"))
          .then(function(){ done(true); }, function(){ done(false); });
      } else {
        var ta = document.createElement("textarea");
        ta.value = btn.getAttribute("data-copy");
        ta.style.position = "fixed"; ta.style.opacity = "0";
        document.body.appendChild(ta); ta.select();
        var ok = false;
        try { ok = document.execCommand("copy"); } catch(e) {}
        document.body.removeChild(ta);
        done(ok);
      }
    });
  });

  /* Next Thursday 8:00 PM America/Chicago */
  var TZ = "America/Chicago";
  function chicagoParts(date){
    var parts = new Intl.DateTimeFormat("en-US", {
      timeZone: TZ, weekday: "short", year: "numeric", month: "numeric",
      day: "numeric", hour: "numeric", minute: "numeric", second: "numeric",
      hour12: false
    }).formatToParts(date);
    var o = {};
    parts.forEach(function(p){ o[p.type] = p.value; });
    return o;
  }
  function nextNet(){
    var now = new Date();
    var p = chicagoParts(now);
    var dowMap = {Sun:0, Mon:1, Tue:2, Wed:3, Thu:4, Fri:5, Sat:6};
    var dow = dowMap[p.weekday];
    var hour = parseInt(p.hour, 10) % 24;
    var mins = hour * 60 + parseInt(p.minute, 10);
    var daysAhead = (4 - dow + 7) % 7;               /* days until Thursday */
    if (daysAhead === 0 && mins >= 20 * 60) daysAhead = 7;  /* tonight's net already started */
    /* Build the target in "Chicago wall-clock" space, then map back by the offset. */
    var wallNow = Date.UTC(+p.year, +p.month - 1, +p.day, hour, +p.minute, +p.second);
    var wallTarget = Date.UTC(+p.year, +p.month - 1, +p.day + daysAhead, 20, 0, 0);
    return new Date(now.getTime() + (wallTarget - wallNow));
  }
  function renderNext(){
    if (!document.getElementById("calDow") || !document.getElementById("calDay") ||
        !document.getElementById("nextNetText")) return;
    var target = nextNet();
    var p = chicagoParts(target);
    document.getElementById("calDow").textContent = p.weekday;
    document.getElementById("calDay").textContent = p.day;
    var dateStr = new Intl.DateTimeFormat("en-US", {
      timeZone: TZ, weekday: "long", month: "long", day: "numeric"
    }).format(target);
    var ms = target.getTime() - Date.now();
    var totalMin = Math.max(0, Math.round(ms / 60000));
    var d = Math.floor(totalMin / 1440), h = Math.floor((totalMin % 1440) / 60), m = totalMin % 60;
    var rel;
    if (d > 0) rel = "in " + d + (d === 1 ? " day" : " days") + (h > 0 ? ", " + h + (h === 1 ? " hour" : " hours") : "");
    else if (h > 0) rel = "in " + h + (h === 1 ? " hour" : " hours") + (m > 0 ? ", " + m + " min" : "");
    else rel = m <= 1 ? "starting now — get on the air!" : "in " + m + " minutes";
    document.getElementById("nextNetText").textContent =
      dateStr + " at 8:00 PM Central — " + rel + ".";
  }
  renderNext();
  setInterval(renderNext, 60000);

  /* Donation radio comment card -> pre-filled email / copy */
  var cardForm = document.getElementById("donationCard");
  if (cardForm) {
    var cardNote = document.getElementById("cardNote");
    function cardText() {
      function val(id){ return document.getElementById(id).value.trim(); }
      var type = cardForm.querySelector('input[name="cardType"]:checked');
      var lines = [
        "Polk County Iowa GMRS — Donation Radio Comment Card",
        "",
        "I am: " + (type ? type.value : ""),
        "Name: " + val("cardName"),
        "Call sign: " + (val("cardCall") || "(none)"),
        "Email or phone: " + val("cardContact"),
        "Radio make & model: " + (val("cardRadio") || "(not specified)"),
        "Condition: " + (val("cardCondition") || "(not specified)"),
        "Charger / battery included: " + (val("cardCharger") || "(not specified)")
      ];
      if (val("cardNotes")) lines.push("Notes: " + val("cardNotes"));
      return lines.join("\n");
    }
    function cardReady() {
      var name = document.getElementById("cardName").value.trim();
      var contact = document.getElementById("cardContact").value.trim();
      if (!name || !contact) {
        cardNote.textContent = "Please add your name and an email or phone number so Alex can reach you.";
        (name ? document.getElementById("cardContact") : document.getElementById("cardName")).focus();
        return false;
      }
      return true;
    }
    /* Primary email button is a plain mailto: link (no target, so no
       blank tab) whose href we keep in sync with the card — it opens
       the visitor's email app directly, which is fast on phones.
       The smaller Gmail-in-browser link carries the same subject/body
       for computers with no email app. */
    var emailLink = document.getElementById("emailCard");
    var emailGmailLink = document.getElementById("emailCardGmail");
    function syncEmailLink() {
      var type = cardForm.querySelector('input[name="cardType"]:checked');
      var subject = "Donation radio card — " + (type ? type.value : "comment card");
      var body = encodeURIComponent(cardText());
      emailLink.href = "mailto:polkcountyiowagmrs@gmail.com?subject=" +
        encodeURIComponent(subject) + "&body=" + body;
      if (emailGmailLink) {
        emailGmailLink.href = "https://mail.google.com/mail/?view=cm&fs=1&to=polkcountyiowagmrs@gmail.com&su=" +
          encodeURIComponent(subject) + "&body=" + body;
      }
    }
    cardForm.addEventListener("input", syncEmailLink);
    cardForm.addEventListener("change", syncEmailLink);
    syncEmailLink();
    function cardEmailClick(viaGmail){
      return function(e){
        if (!cardReady()) { e.preventDefault(); return; }
        syncEmailLink();
        cardNote.textContent = viaGmail ?
          "Gmail should open in a new tab with the card filled in — just press send there. " +
          "If it hangs loading, use the email button or Copy the card instead." :
          "Your email app should open with the card filled in — just press send there. " +
          "If nothing opens, use \u201cor use Gmail in browser\u201d or Copy the card instead.";
      };
    }
    emailLink.addEventListener("click", cardEmailClick(false));
    if (emailGmailLink) emailGmailLink.addEventListener("click", cardEmailClick(true));
    cardForm.addEventListener("keydown", function(e){
      /* Enter key in a field: point at the email button. */
      if (e.key !== "Enter" || e.target.tagName === "TEXTAREA") return;
      e.preventDefault();
      if (!cardReady()) return;
      syncEmailLink();
      cardNote.textContent = "Card looks good — press \u201cEmail this card to the team\u201d to send it.";
      emailLink.focus();
    });
    var copyBtn = document.getElementById("copyCard");
    copyBtn.addEventListener("click", function(){
      if (!cardReady()) return;
      function done(ok){
        cardNote.textContent = ok ? "Card copied — paste it into an email or a Facebook group message." :
          "Copy didn't work here — use the email button instead.";
        copyBtn.textContent = ok ? "Copied ✓" : "Copy the card";
        setTimeout(function(){ copyBtn.textContent = "Copy the card"; }, 2600);
      }
      if (navigator.clipboard && navigator.clipboard.writeText) {
        navigator.clipboard.writeText(cardText()).then(function(){ done(true); }, function(){ done(false); });
      } else {
        var ta = document.createElement("textarea");
        ta.value = cardText();
        ta.style.position = "fixed"; ta.style.opacity = "0";
        document.body.appendChild(ta); ta.select();
        var ok = false;
        try { ok = document.execCommand("copy"); } catch(err) {}
        document.body.removeChild(ta);
        done(ok);
      }
    });
  }

  /* Contact Us form -> pre-filled email / copy (same pattern as donation card) */
  var contactForm = document.getElementById("contactForm");
  if (contactForm) {
    var contactNote = document.getElementById("contactNote");
    function contactText() {
      function val(id){ return document.getElementById(id).value.trim(); }
      var interests = [];
      contactForm.querySelectorAll('input[type="checkbox"]:checked').forEach(function(box){
        interests.push(box.value);
      });
      var lines = [
        "Polk County Iowa GMRS — Contact Us",
        "",
        "Name: " + val("contactName"),
        "Call sign: " + (val("contactCall") || "(none)"),
        "Email or phone: " + val("contactReach"),
        "Interested in: " + (interests.length ? interests.join("; ") : "(not specified)")
      ];
      if (val("contactMessage")) lines.push("", "Message:", val("contactMessage"));
      return lines.join("\n");
    }
    function contactReady() {
      var name = document.getElementById("contactName").value.trim();
      var reach = document.getElementById("contactReach").value.trim();
      var message = document.getElementById("contactMessage").value.trim();
      var anyInterest = !!contactForm.querySelector('input[type="checkbox"]:checked');
      if (!name || !reach) {
        contactNote.textContent = "Please add your name and an email or phone number so we can reach you.";
        (name ? document.getElementById("contactReach") : document.getElementById("contactName")).focus();
        return false;
      }
      if (!message && !anyInterest) {
        contactNote.textContent = "Please add a message or check what you're interested in.";
        document.getElementById("contactMessage").focus();
        return false;
      }
      return true;
    }
    /* Primary mailto: link + smaller Gmail-in-browser link, both kept
       in sync as they type (see the donation card note). */
    var contactEmailLink = document.getElementById("emailContact");
    var contactGmailLink = document.getElementById("emailContactGmail");
    function syncContactLink() {
      var name = document.getElementById("contactName").value.trim();
      var subject = "Contact Us — Polk County Iowa GMRS" + (name ? " (" + name + ")" : "");
      var body = encodeURIComponent(contactText());
      contactEmailLink.href = "mailto:polkcountyiowagmrs@gmail.com?subject=" +
        encodeURIComponent(subject) + "&body=" + body;
      if (contactGmailLink) {
        contactGmailLink.href = "https://mail.google.com/mail/?view=cm&fs=1&to=polkcountyiowagmrs@gmail.com&su=" +
          encodeURIComponent(subject) + "&body=" + body;
      }
    }
    contactForm.addEventListener("input", syncContactLink);
    contactForm.addEventListener("change", syncContactLink);
    syncContactLink();
    function contactEmailClick(viaGmail){
      return function(e){
        if (!contactReady()) { e.preventDefault(); return; }
        syncContactLink();
        contactNote.textContent = viaGmail ?
          "Gmail should open in a new tab with the message filled in — just press send there. " +
          "If it hangs loading, use the email button or Copy the message instead." :
          "Your email app should open with the message filled in — just press send there. " +
          "If nothing opens, use \u201cor use Gmail in browser\u201d or Copy the message instead.";
      };
    }
    contactEmailLink.addEventListener("click", contactEmailClick(false));
    if (contactGmailLink) contactGmailLink.addEventListener("click", contactEmailClick(true));
    contactForm.addEventListener("keydown", function(e){
      if (e.key !== "Enter" || e.target.tagName === "TEXTAREA") return;
      e.preventDefault();
      if (!contactReady()) return;
      syncContactLink();
      contactNote.textContent = "Message looks good — press \u201cSend email to the team\u201d to send it.";
      contactEmailLink.focus();
    });
    var copyContactBtn = document.getElementById("copyContact");
    copyContactBtn.addEventListener("click", function(){
      if (!contactReady()) return;
      function done(ok){
        contactNote.textContent = ok ? "Message copied — paste it into an email or a Facebook group message." :
          "Copy didn't work here — use the Send email to the team button instead.";
        copyContactBtn.textContent = ok ? "Copied ✓" : "Copy the message";
        setTimeout(function(){ copyContactBtn.textContent = "Copy the message"; }, 2600);
      }
      if (navigator.clipboard && navigator.clipboard.writeText) {
        navigator.clipboard.writeText(contactText()).then(function(){ done(true); }, function(){ done(false); });
      } else {
        var ta = document.createElement("textarea");
        ta.value = contactText();
        ta.style.position = "fixed"; ta.style.opacity = "0";
        document.body.appendChild(ta); ta.select();
        var ok = false;
        try { ok = document.execCommand("copy"); } catch(err) {}
        document.body.removeChild(ta);
        done(ok);
      }
    });
  }

  /* QSL card: live preview, copy/print (print CSS shows only
     the card), and the email-to-the-team link that IS the log. */
  var qslForm = document.getElementById("qslForm");
  if (qslForm) {
    var qslNote = document.getElementById("qslNote");
    var qslFormNote = document.getElementById("qslFormNote");
    function qslVal(id){ return document.getElementById(id).value.trim(); }
    function qslSet(id, text){ document.getElementById(id).textContent = text; }
    function pad2(n){ return (n < 10 ? "0" : "") + n; }
    function qslSay(message){
      /* Confirm in both places a visitor might be looking: under the
         form (where they typed) and under the card preview. */
      if (qslFormNote) qslFormNote.textContent = message;
      qslNote.textContent = message;
    }

    /* Prefill date and time with right now, local time. */
    var nowLocal = new Date();
    var dateInput = document.getElementById("qslDate");
    var timeInput = document.getElementById("qslTime");
    if (!dateInput.value) {
      dateInput.value = nowLocal.getFullYear() + "-" +
        pad2(nowLocal.getMonth() + 1) + "-" + pad2(nowLocal.getDate());
    }
    if (!timeInput.value) {
      timeInput.value = pad2(nowLocal.getHours()) + ":" + pad2(nowLocal.getMinutes());
    }

    function fmtQslDate(value){
      var parts = value.split("-");
      if (parts.length !== 3) return value;
      var d = new Date(+parts[0], +parts[1] - 1, +parts[2]);
      if (isNaN(d.getTime())) return value;
      return new Intl.DateTimeFormat("en-US", {
        month: "short", day: "numeric", year: "numeric"
      }).format(d);
    }
    function fmtQslTime(value){
      var parts = value.split(":");
      if (parts.length < 2) return value;
      var h = parseInt(parts[0], 10);
      if (isNaN(h)) return value;
      var suffix = h >= 12 ? "PM" : "AM";
      var h12 = h % 12 || 12;
      return h12 + ":" + pad2(parseInt(parts[1], 10) || 0) + " " + suffix;
    }
    function freqText(){
      var f = qslVal("qslFrequency");
      if (!f) return "—";
      return /mhz/i.test(f) ? f : f + " MHz";
    }
    function modeText(){
      var mode = qslVal("qslMode") || "Repeater";
      var note = qslVal("qslModeNote");
      return note ? mode + " · " + note : mode;
    }

    function renderQsl(){
      qslSet("pvYourCall", qslVal("qslYourCall") || "Your call");
      qslSet("pvYourName", qslVal("qslYourName") || "Your name");
      qslSet("pvYourLocation", qslVal("qslYourLocation") || "Your location");
      qslSet("pvTheirCall", qslVal("qslTheirCall") || "Their call");
      qslSet("pvTheirName", qslVal("qslTheirName") || "Their name");
      qslSet("pvTheirLocation", qslVal("qslTheirLocation") || "Their location");
      qslSet("pvDate", qslVal("qslDate") ? fmtQslDate(qslVal("qslDate")) : "—");
      qslSet("pvTime", qslVal("qslTime") ? fmtQslTime(qslVal("qslTime")) : "—");
      qslSet("pvFrequency", freqText());
      qslSet("pvMode", modeText());
      qslSet("pvSignal", qslVal("qslSignal") || "—");
      var notes = qslVal("qslNotes");
      document.getElementById("pvNotes").hidden = !notes;
      qslSet("pvNotesText", notes);
      /* Live summary inside the form itself, so typing shows an
         immediate result even when the card preview is below the
         fold (phones) or off to the side. */
      var live = document.getElementById("qslLiveSummary");
      if (live) {
        var yourCall = qslVal("qslYourCall").toUpperCase();
        var theirCall = qslVal("qslTheirCall").toUpperCase();
        var theirName = qslVal("qslTheirName");
        if (!yourCall && !theirCall && !theirName) {
          live.textContent = "Start typing — your card builds as you go, and " +
            "this line shows the contact you're logging.";
        } else {
          live.textContent = "";
          var strong = document.createElement("strong");
          strong.textContent = (yourCall || "Your call") + " ↔ " +
            (theirCall || theirName || "Their call");
          live.appendChild(strong);
          live.appendChild(document.createTextNode(
            (theirCall && theirName ? " (" + theirName + ")" : "") +
            " on " + freqText() + " (" + modeText() + ")" +
            (qslVal("qslDate") ? " · " + fmtQslDate(qslVal("qslDate")) : "") +
            (qslVal("qslTime") ? " " + fmtQslTime(qslVal("qslTime")) : "") +
            " — tap Email this contact to the team to get on tonight's list."));
        }
      }
    }
    qslForm.addEventListener("input", function(){ renderQsl(); });
    qslForm.addEventListener("change", function(){ renderQsl(); });
    renderQsl();

    /* Email this contact to the team: a plain mailto: link (no
       target) whose href we keep in sync with the form, like the
       donation card and contact form. It opens the visitor's email
       app directly — the Gmail compose web page hangs loading on
       phones — addressed to the team inbox with the whole contact
       filled in, so Alex can post the day's list each night. The
       smaller Gmail-in-browser link is the fallback for computers
       with no email app. */
    var qslEmailLink = document.getElementById("qslEmailTeam");
    var qslGmailLink = document.getElementById("qslEmailTeamGmail");
    function qslEmailText(){
      var lines = [
        "Polk County Iowa GMRS — QSL contact log",
        "",
        "Your name: " + (qslVal("qslYourName") || "(not given)"),
        "Your call sign: " + (qslVal("qslYourCall").toUpperCase() || "(not given)"),
        "Your location: " + (qslVal("qslYourLocation") || "(not given)"),
        "",
        "Their name: " + (qslVal("qslTheirName") || "(not given)"),
        "Their call sign: " + (qslVal("qslTheirCall").toUpperCase() || "(not given)"),
        "Their location: " + (qslVal("qslTheirLocation") || "(not given)"),
        "",
        "Date: " + (qslVal("qslDate") ? fmtQslDate(qslVal("qslDate")) : "(not given)"),
        "Time: " + (qslVal("qslTime") ? fmtQslTime(qslVal("qslTime")) : "(not given)"),
        "Frequency: " + freqText(),
        "Repeater or simplex: " + modeText(),
        "Signal report: " + (qslVal("qslSignal") || "(not given)"),
        "Notes: " + (qslVal("qslNotes") || "(none)")
      ];
      return lines.join("\n");
    }
    function syncQslEmailLink(){
      var theirCall = qslVal("qslTheirCall").toUpperCase() ||
        qslVal("qslTheirName") || "contact";
      var freq = qslVal("qslFrequency").replace(/\s*mhz\s*$/i, "") || "462.700";
      var subject = "QSL log: " + theirCall + " on " + freq;
      var body = encodeURIComponent(qslEmailText());
      qslEmailLink.href = "mailto:PolkCountyIowaGMRS@gmail.com?subject=" +
        encodeURIComponent(subject) + "&body=" + body;
      if (qslGmailLink) {
        qslGmailLink.href = "https://mail.google.com/mail/?view=cm&fs=1" +
          "&to=PolkCountyIowaGMRS@gmail.com&su=" + encodeURIComponent(subject) +
          "&body=" + body;
      }
    }
    qslForm.addEventListener("input", syncQslEmailLink);
    qslForm.addEventListener("change", syncQslEmailLink);
    syncQslEmailLink();
    function qslEmailClick(viaGmail){
      return function(e){
        if (!qslVal("qslYourCall") && !qslVal("qslTheirCall")) {
          e.preventDefault();
          qslSay("Add at least one call sign first, then email the contact to the team.");
          document.getElementById("qslYourCall").focus();
          return;
        }
        syncQslEmailLink();
        qslSay(viaGmail ?
          "Gmail should open in a new tab with the contact filled in — " +
          "just press send there and it goes to the team for tonight's list. " +
          "If it hangs loading, use the email button instead." :
          "Your email app should open with the contact filled in — " +
          "just press send there and it goes to the team for tonight's list. " +
          "If nothing opens, use \u201cor use Gmail in browser\u201d instead.");
      };
    }
    qslEmailLink.addEventListener("click", qslEmailClick(false));
    if (qslGmailLink) qslGmailLink.addEventListener("click", qslEmailClick(true));

    document.getElementById("qslCopyCard").addEventListener("click", function(){
      if (!qslVal("qslYourCall") && !qslVal("qslTheirCall")) {
        qslNote.textContent = "Add at least one call sign first, then copy the card.";
        document.getElementById("qslYourCall").focus();
        return;
      }
      function done(ok){
        qslNote.textContent = ok ?
          "Card text copied — paste it into a message or email. To print " +
          "the card itself, use your browser's Print (only the card prints)." :
          "Copy didn't work here — use your browser's Print instead " +
          "(only the card prints).";
      }
      if (navigator.clipboard && navigator.clipboard.writeText) {
        navigator.clipboard.writeText(qslEmailText())
          .then(function(){ done(true); }, function(){ done(false); });
      } else {
        var ta = document.createElement("textarea");
        ta.value = qslEmailText();
        ta.style.position = "fixed"; ta.style.opacity = "0";
        document.body.appendChild(ta); ta.select();
        var ok = false;
        try { ok = document.execCommand("copy"); } catch(err) {}
        document.body.removeChild(ta);
        done(ok);
      }
    });

    /* Enter in a field: validate, then point at the email button
       (a script-clicked mailto can be blocked in this frame, so the
       visitor's own tap on the real link does the opening). */
    qslForm.addEventListener("keydown", function(e){
      if (e.key !== "Enter" || e.target.tagName === "TEXTAREA") return;
      e.preventDefault();
      if (!qslVal("qslYourCall") && !qslVal("qslTheirCall")) {
        qslSay("Add at least one call sign first, then email the contact to the team.");
        document.getElementById("qslYourCall").focus();
        return;
      }
      syncQslEmailLink();
      qslSay("Contact looks good — tap \u201cEmail this contact to the team\u201d to send it.");
      qslEmailLink.focus();
    });
  }

  /* Active weather alert written into the page (banner, weather
     section, flashing Weather Conditions tab and Menu badge). It
     hides itself once its end time passes; the Warnings & Watches
     links go straight to NWS Des Moines for current conditions. */
  (function(){
    var banner = document.getElementById("alertBanner");
    var box = document.getElementById("activeAlerts");
    var weatherTab = document.getElementById("weatherTab");
    if (!banner) return;
    function syncHeight(){
      if (window.__syncBannerHeight) window.__syncBannerHeight();
    }
    function expire(){
      var ends = banner.getAttribute("data-baked-ends");
      if (ends && new Date(ends).getTime() <= Date.now()) {
        banner.hidden = true;
        if (box) box.hidden = true;
        if (weatherTab) {
          weatherTab.classList.remove("wx-alert");
          weatherTab.removeAttribute("aria-label");
        }
        syncHeight();
      }
    }
    window.__expireWeatherAlert = expire;
    expire();
    syncHeight();
    if (window.requestAnimationFrame) requestAnimationFrame(syncHeight);
    if (document.fonts && document.fonts.ready) {
      document.fonts.ready.then(syncHeight);
    }
    /* A page left open past the end of the warning drops the banner. */
    setInterval(expire, 60 * 1000);
  })();

})();
