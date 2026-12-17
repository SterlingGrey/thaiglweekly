/* Rewatch progress has its own storage. Original watched episodes stay intact. */
window.tgwProgressKey = function (id) {
  try {
    var saved = JSON.parse(localStorage.getItem("tgw-my-tracker") || "{}");
    return (saved[id] === "Rewatching" ? "glw_rewatch_" : "glw_") + id;
  } catch {
    return "glw_" + id;
  }
};

(function () {
  "use strict";
  var earlyAccess = Array.isArray(window.tgwEarlyAccess) ? window.tgwEarlyAccess : [];
  var escape = function (value) {
    return String(value).replace(/[&<>"']/g, function (char) {
      return {'&':'&amp;', '<':'&lt;', '>':'&gt;', '"':'&quot;', "'":'&#39;'}[char];
    });
  };

  function accessNote(item) {
    var note = earlyAccess.find(function (entry) { return entry.id === item.id; });
    if (!note || note.verified !== true || note.access !== 'paid' ||
        !Number.isInteger(note.episode) || note.episode < 1 ||
        !Number.isFinite(Date.parse(note.checked)) ||
        !Number.isFinite(Date.parse(note.standardAt)) ||
        Date.now() >= Date.parse(note.standardAt)) return "";
    try { if (new URL(note.url).protocol !== 'https:') return ""; } catch { return ""; }
    var standard = new Intl.DateTimeFormat('en-GB', {day:'numeric', month:'short',
      hour:'numeric', minute:'2-digit', hour12:true, timeZone:'Asia/Bangkok'}).format(new Date(note.standardAt));
    return '<p class="tgw-early-access" data-expires="' + escape(note.standardAt) + '" style="padding:10px;border:1px solid #a87b39;border-radius:8px;color:#dbb56b;font-size:14px">' +
      'Paid early access · EP ' + note.episode + ' listed as ' + escape(note.label) +
      '. Standard release: ' + escape(standard) + ' ICT. Check country availability and payment requirements with the provider. ' +
      '<a href="' + escape(note.url) + '" target="_blank" rel="noopener">Official listing ↗</a>' +
      ' · Checked ' + escape(note.checked) + '</p>';
  }

  // Remove an expired badge even when a reader leaves the same page open.
  earlyAccess.forEach(function (note) {
    var delay = Date.parse(note.standardAt) - Date.now();
    if (delay > 0 && delay < 2147483647) setTimeout(function () {
      document.querySelectorAll('.tgw-early-access[data-expires]').forEach(function (badge) {
        if (Date.parse(badge.dataset.expires) <= Date.now()) badge.remove();
      });
    }, delay + 1);
  });

  function readEpisodeNumbers(key) {
    try {
      var value = JSON.parse(localStorage.getItem(key) || "[]");
      return Array.isArray(value) ? value.filter(function (n) { return Number.isInteger(n) && n > 0; }) : [];
    } catch { return []; }
  }

  // The saved list has no viewing dates. Scope this snapshot by catalog year.
  function renderRecap(panel, wasOpen) {
    const matches = window.tgwRecap2026;
    if (!panel || !matches || Date.now() >= Date.parse('2027-02-01T00:00:00+07:00')) return;
    const saved = savedTrackerShows();
    const titles = new Map(CATALOG_SERIES.map(item => [item.id, item.title]));
    const shows = CATALOG_SERIES.filter(item =>
      Object.hasOwn(matches, item.id) && myTrackerStatuses.includes(saved[item.id]));
    if (!shows.length) return;

    let episodes = 0;
    let repeats = 0;
    let finished = 0;
    for (const show of shows) {
      if (saved[show.id] === 'Finished') finished++;
      const allowed = new Set(show.allowedEpisodes);
      for (const [prefix, rewatch] of [['glw_', false], ['glw_rewatch_', true]]) {
        const marked = readEpisodeNumbers(prefix + show.id);
        const count = new Set(marked.filter(number => allowed.has(number))).size;
        if (rewatch) repeats += count;
        else episodes += count;
      }
    }

    const details = document.createElement('details');
    details.id = 'tracker-recap-2026';
    details.open = wasOpen;
    details.className = 'rounded-xl border border-gold-500/25 p-3 text-sm space-y-2';
    details.innerHTML = `<summary class="cursor-pointer font-semibold text-gold-300">Your 2026 Thai GL recap</summary>
      <p class="text-purple-200">Saved 2026 titles in this browser, regardless of when you watched.</p>
      <p><strong>${shows.length}</strong> saved · <strong>${finished}</strong> marked finished</p>
      <p>Episodes marked watched: ${episodes} · Rewatched: ${repeats}</p>`;

    const picks = new Set();
    const list = document.createElement('ol');
    list.className = 'space-y-2';
    const priority = ['Finished', 'Rewatching', 'Watching', 'Want to watch'];
    shows.sort((a, b) => priority.indexOf(saved[a.id]) - priority.indexOf(saved[b.id]));
    // Give each saved title a turn before taking a second suggestion from one.
    const depth = Math.max(...shows.map(show => matches[show.id].length));
    for (let index = 0; index < depth; index++) {
      for (const seed of shows) {
        const match = matches[seed.id][index];
        if (!match) continue;
        const [id, reason] = match;
        if (!titles.has(id) || saved[id] || picks.has(id) || watchedEpisodes(id).length) continue;
        const row = document.createElement('li');
        row.innerHTML = `<button type="button" class="text-gold-300 underline py-2">${titles.get(id)}</button>
          <span class="block text-purple-200">From ${seed.title} · ${escape(reason)}</span>`;
        row.querySelector('button').onclick = () => viewMyTrackerShow(id);
        list.append(row);
        picks.add(id);
        if (picks.size === 3) break;
      }
      if (picks.size === 3) break;
    }
    if (picks.size) {
      details.insertAdjacentHTML('beforeend', '<h5 class="font-semibold text-white">What to watch next</h5>');
      details.append(list);
    }
    details.insertAdjacentHTML('beforeend', '<a class="inline-block py-2 underline text-gold-300" href="next-watch.html">Explore Next Watch by story and country →</a>');
    panel.querySelector(':scope > ul').before(details);
  }

  // The responsive workspace defines these functions before this script loads.
  if (typeof myTrackerStatuses !== "undefined") {
    myTrackerStatuses.push("Rewatching");
    watchedEpisodes = function (id) { return readEpisodeNumbers(window.tgwProgressKey(id)); };
    adjustWatched = function (id, delta) {
      var item = CATALOG_SERIES.find(function (show) { return show.id === id; });
      var episodes = watchedEpisodes(id);
      if (delta > 0) {
        var next = (item?.allowedEpisodes || []).find(function (n) { return !episodes.includes(n); });
        if (next) episodes.push(next);
      } else if (episodes.length) {
        episodes.splice(episodes.indexOf(Math.max.apply(null, episodes)), 1);
      }
      try { localStorage.setItem(window.tgwProgressKey(id), JSON.stringify(episodes)); }
      catch { showToast("This browser could not save your episode progress."); }
      loadWatchedProgress();
      renderCatalogShelves();
    };
    var changeStatus = changeMyTrackerStatus;
    changeMyTrackerStatus = function (id, value) {
      changeStatus(id, value);
      loadWatchedProgress();
      renderCatalogShelves();
    };
    var buildCard = buildSeriesCardHTML;
    buildSeriesCardHTML = function (item) {
      var html = buildCard(item);
      if (savedTrackerShows()[item.id] === "Rewatching") {
        html = html.replace("Watched:", "Rewatched:");
      }
      return html.replace("</article>", accessNote(item) + "</article>");
    };
    var renderList = renderMyTracker;
    renderMyTracker = function () {
      const wasOpen = document.getElementById('tracker-recap-2026')?.open || false;
      renderList();
      var panel = document.getElementById("my-tracker-panel");
      renderRecap(panel, wasOpen);
      var intro = panel?.querySelector("p");
      if (intro) intro.textContent += " Rewatching uses a separate episode count and keeps your original progress.";
    };
  } else {
    document.addEventListener("DOMContentLoaded", function () {
      document.querySelectorAll("[data-series-id]").forEach(function (card) {
        var html = accessNote({id: card.dataset.seriesId});
        if (html) card.insertAdjacentHTML("beforeend", html);
      });
    });
  }
})();
