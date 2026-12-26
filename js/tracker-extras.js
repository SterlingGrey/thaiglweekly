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

  // Official GMMTV uploads, checked 19 Dec 2026. Each row is an episode in
  // broadcast order. Never infer a video URL or map a part to another cut.
  const splitReleases = {
    'pluto': [
      ["dObc3WRi6TU", "R917TJeA-c4", "kNgQ_BdQovQ", "8vc0dR-RzzM"],
      ["vTyujSvkj-U", "YHIlgMAROUo", "KRv6_ERKxQ0", "ySm3SWfgVxQ"],
      ["gRJ0Sta8a7M", "y48VBVL9WCg", "GlfTc0zptuw", "_g-irx8fNIQ"],
      ["-oaTxC9wY6A", "ZEzr6RE7QK0", "wvEaAqQ_YY4", "oujCbMwDkW8"],
      ["Ae_0oz7jxVc", "Ej4siaZz9t8", "64tKe5JbM4s", "ct98x2A1szg"],
      ["cpoStplMTsY", "OFoFQOFqVXw", "AoCYvUdPpbw", "8LNJlT8maCA"],
      ["D1MJSvbKZBc", "KSdCQaQzb18", "RCAXPJmuvuU", "LyjElHtHdpA"],
      ["Yq0fM6JhAHw", "mU8hthsa2j0", "ASGBRtv6TGI", "n6PlV7Wi0lM"],
      ["VXm8zPxC67I", "bl4cDPzp4Xg", "nE-nFeplq1c", "NuyBNTu6ZgY"],
      ["avVjQtZecEs", "UqrvgCN6DU8", "RIwgZHTZtaw", "r7r6siKq5R0"],
      ["zRlp_ZAFQZU", "lrjXhDzziJc", "cwaLsG_ngyU", "Ala-dlpnxTY"],
      ["B9AeWzwZnsA", "y0x-k7nKuGM", "lX5cSFWasbU", "YTCxPAR5yiQ"]
    ],
    'whale-store-xoxo': [
      ["w8x8AedJzbY", "lyP_TRwudAc", "X1qFfbj0dBk", "Gh-_z09fwGc"],
      ["HXX4Nk80gRo", "fEny3900wZA", "zNIREX1AFko", "pUU6OTLhcQ8"],
      ["7RZJAXIbC84", "LCdVeVYpwE0", "91J7dLe5Skg", "nLQwb1TAdNw"],
      ["PSZXYUHDGhA", "jWL-NTwFVhg", "-isr_QafQeU", "YtZzbcDbrjs"],
      ["H2a-NVekvUA", "Cj7a5d1crTM", "uJJciTUGLK4", "_NHrMcXPvE8"],
      ["o76b07_LM9c", "f9ERkHCwQFU", "gMJXBK_2mmY", "J2hD3noN-b4"],
      ["1ucz2V052bo", "lR_Kig3CslQ", "h9ku2enQ3oI", "9UN2F2eMH3k"],
      ["lHKS6-S4C4k", "bdVKlZ8oLME", "gRYCE2tua08", "HMne7QiOoYk"],
      ["ganuPt7riZk", "gOl3-whF_Pw", "CpBgTjDJtqc", "mzQRQ-MxSgA"],
      ["fLv1tVe6o00", "HOY6TELMuak", "UUFx41-rc-I", "etMeunLF-s8"]
    ],
    'muteluv-hello-is-this-luck': [
      ["NQw1egNBxjY", "APT5K3LcZmY", "vb_SOyWNsvM", "93AsnR2Ul84"],
      ["pHL2No0oi_Q", "6f6ihbBorXs", "I66N2sM6E4E", "qjwN7Vf64sM"],
      ["gewkqDqYffY", "SOJzXMtptZU", "pxuR1wQKK48", "mVCdT7GyJcU"],
      ["S6EzC829L6I", "VxJJICBM1Uw", "d1AiF6Fi_FE", "tlNfn3Pmg30"]
    ]
  };

  let editedEpisode;
  function attachViewingOptions(panel) {
    for (const [id, videos] of Object.entries(splitReleases)) {
      const row = panel?.querySelector(':scope > ul > li a[href="#card-' + id + '"]')?.closest('li');
      const show = CATALOG_SERIES.find(s => s.id === id);
      if (!row || !show || show.totalEpisodes !== videos.length) continue;
      const hasLink = url => show.links.some(link => link.primary && link.url === url);
      const youtube = video => 'https://www.youtube.com/watch?v=' + video;
      if (!hasLink(youtube(videos[0][0]))) continue;
      const netflix = show.links.find(link => link.primary &&
        /^https:\/\/www\.netflix\.com\/th-en\/title\/\d+$/.test(link.url))?.url;
      const prefKey = 'tgw-platform-' + id;
      const progressKey = window.tgwProgressKey(id);
      const partKey = ep => 'tgw-parts-' + progressKey + '-' + ep;
      const episodes = videos.map((_, i) => i + 1).filter(n => show.allowedEpisodes.includes(n));
      if (!episodes.length) continue;
      const read = key => { try { return localStorage.getItem(key); } catch { return null; } };
      const write = (key, value) => {
        try { localStorage.setItem(key, value); return true; }
        catch { showToast('This browser could not save your change.'); return false; }
      };
      const completed = () => new Set(readEpisodeNumbers(progressKey));
      const nextEpisode = () => {
        const done = completed();
        return episodes.find(n => !done.has(n));
      };
      const savedMode = read(prefKey);
      let mode = savedMode === 'netflix' && netflix ? 'netflix' :
        savedMode === 'youtube' || (!netflix && savedMode !== 'standard') ? 'youtube' : 'standard';
      const editing = editedEpisode?.id === id;
      let ep = editing ? editedEpisode.ep : nextEpisode() || episodes[0];
      const box = document.createElement('div');
      box.className = 'text-sm text-purple-200';
      box.dataset.viewing = id;
      box.setAttribute('role', 'group');
      box.setAttribute('aria-label', 'Viewing options for ' + row.querySelector('a').textContent);
      row.append(box);
      const control = 'bg-obsidian-950 text-white rounded p-2';
      const link = (url, label) => '<a class="inline-block py-2 text-gold-300 underline" target="_blank" rel="noopener noreferrer" href="' + escape(url) + '">' + label + ' ↗</a>';
      function paint(open, focus) {
        const done = completed();
        const next = savedTrackerShows()[id] === 'Finished' ? null : nextEpisode();
        const split = mode === 'youtube';
        const mask = n => done.has(n) ? 15 : (Number(read(partKey(n))) & 15);
        const part = next && [1,2,3,4].find(n => !(mask(next) & (1 << (n-1))));
        let resume = '';
        if (next && split && part) {
          resume = link(youtube(videos[next-1][part-1]), 'YouTube · EP ' + next + ' · ' +
            (mask(next) ? 'Continue with' : 'Start') + ' Part ' + part);
        } else if (next && mode === 'netflix') {
          resume = link(netflix, 'Netflix Thailand · Open series for EP ' + next);
        }
        box.innerHTML = resume + '<details' + (open ? ' open' : '') + '>' +
          '<summary class="cursor-pointer py-2">' + (mode === 'standard' ? 'Where do you watch?' :
          split ? 'YouTube · Track parts' : 'Netflix Thailand · Track episodes') + '</summary>' +
          '<label>Viewing option <select data-mode class="' + control + '">' +
          '<option value="standard">Episodes only</option><option value="youtube">YouTube · 4 parts</option>' +
          (netflix ? '<option value="netflix">Netflix · Thailand</option>' : '') +
          '</select></label><p class="text-xs py-2">Availability varies by country. ' +
          (netflix ? 'Netflix requires a subscription. Cuts may differ. Completed episodes carry over. Partial progress stays with YouTube.' : 'Choose Episodes only to turn off part tracking.') + '</p>' +
          (mode === 'standard' ? '' : '<label>Episode <select data-ep class="' + control + '">' +
          episodes.map(n => '<option value="' + n + '">' + n + (done.has(n) ? ' ✓' : '') + '</option>').join('') +
          '</select></label>' + (split ? '<p class="text-xs py-2">Tick each part after watching. All four complete the episode.</p>' +
          videos[ep-1].map((video,i) => '<div class="flex items-center justify-between gap-2">' +
            link(youtube(video), 'Part ' + (i+1)) +
            '<label class="cursor-pointer p-2" style="min-height:44px"><input type="checkbox" data-part="' + i + '" aria-label="Episode ' + ep + ' part ' + (i+1) + ' watched" ' +
            (mask(ep) & (1<<i) ? 'checked' : '') + '> Watched</label></div>').join('') :
          '<label class="inline-block p-2"><input data-full type="checkbox" ' + (done.has(ep) ? 'checked' : '') + '> Watched</label>')) +
          '</details>';
        box.querySelector('[data-mode]').value = mode;
        if (mode !== 'standard') box.querySelector('[data-ep]').value = ep;
        if (focus) box.querySelector(focus)?.focus({preventScroll:true});
      }
      box.onchange = event => {
        const el = event.target;
        if (el.matches('[data-mode]')) {
          if (write(prefKey, el.value)) mode = el.value;
          paint(true, '[data-mode]');
          return;
        }
        if (el.matches('[data-ep]')) {
          ep = Number(el.value);
          paint(true, '[data-ep]');
          return;
        }
        if (!el.matches('[data-part],[data-full]')) return;
        if (window.tgwProgressKey(id) !== progressKey) return renderMyTracker();
        const done = completed();
        let complete = el.checked;
        const isPart = el.hasAttribute('data-part');
        if (isPart) {
          const mask = [...box.querySelectorAll('[data-part]')].reduce((bits, input, i) =>
            bits | (input.checked ? 1<<i : 0), 0);
          complete = mask === 15;
          if (!complete && !write(partKey(ep), String(mask))) return paint(true);
        }
        if (done.has(ep) !== complete) {
          if (complete) done.add(ep); else done.delete(ep);
          if (!write(progressKey, JSON.stringify([...done]))) return paint(true);
          if (complete && isPart) write(partKey(ep), '0');
          loadWatchedProgress();
          editedEpisode = {id, ep};
          try { renderCatalogShelves(); } finally { editedEpisode = undefined; }
          return;
        }
        paint(true, '[data-part="' + el.dataset.part + '"]');
      };
      paint(editing, editing ? '[data-ep]' : null);
    }
  }

  // Pair follows are independent of saved titles and episode progress.
  const pilotPairs = ['MilkLove', 'NamtanFilm', 'LingOrm'];
  const pairStorage = 'tgw-pairs';

  function followedPairs() {
    try {
      const value = JSON.parse(localStorage.getItem(pairStorage));
      if (Array.isArray(value)) return new Set(pilotPairs.filter(pair => value.includes(pair)));
    } catch { /* A malformed entry should not interrupt the Tracker. */ }
    return new Set();
  }

  function catalogPairs(show) {
    if (show.shelf === 'thai-gl-related' ||
        !['Confirmed', 'Announced', 'Aired / released'].includes(show.confidence)) return [];
    // Match the catalog's pairing labels, including ensemble credits, never plot text.
    const labels = show.pair.split('·').map(label => label.split('(')[0].trim());
    return pilotPairs.filter(pair => labels.includes(pair));
  }

  function renderPairFollows(panel, wasOpen) {
    if (!panel || !CATALOG_SERIES.length) return;
    const followed = followedPairs();
    const shows = CATALOG_SERIES.map(show => ({show, pairs: catalogPairs(show)}))
      .filter(entry => entry.pairs.length);
    const buttons = [];
    const box = document.createElement('details');
    box.id = 'tracker-pairs';
    box.open = wasOpen;
    box.className = 'rounded-xl border border-gold-500/25 p-3 text-sm space-y-2';
    box.innerHTML = '<summary class="cursor-pointer font-semibold text-gold-300 py-2"></summary>' +
      '<p class="text-purple-200">Follow a pairing to see its projects here as the catalog updates. Saved in this browser. Your show list stays separate.</p>' +
      '<div class="flex flex-wrap gap-2"></div><p class="text-xs text-purple-200" role="status"></p>' +
      '<ol class="space-y-2"></ol>';
    const summary = box.querySelector('summary');
    const status = box.querySelector('[role=status]');
    const results = box.querySelector('ol');

    function addButton(parent, pair) {
      const button = document.createElement('button');
      button.type = 'button';
      button.className = 'rounded-lg border border-gold-500/30 px-3 py-2 text-xs text-gold-300';
      button.style.minHeight = '44px';
      button.dataset.followPair = pair;
      button.setAttribute('aria-label', 'Follow ' + pair);
      button.onclick = () => {
        const next = followedPairs();
        const adding = !next.has(pair);
        if (adding) next.add(pair); else next.delete(pair);
        try { localStorage.setItem(pairStorage, JSON.stringify([...next])); }
        catch { showToast('This browser could not save your pairing change.'); return; }
        if (adding) box.open = true;
        paint(next);
        showToast(adding ? 'Following ' + pair + ' in My Tracker' : 'Unfollowed ' + pair);
      };
      buttons.push(button);
      parent.append(button);
    }

    function paint(active) {
      summary.textContent = active.size ? 'Following · ' + [...active].join(', ') : 'Follow a pairing';
      for (const button of buttons) {
        const pair = button.dataset.followPair;
        const on = active.has(pair);
        button.setAttribute('aria-pressed', String(on));
        button.classList.toggle('bg-gold-500/20', on);
        button.innerHTML = (on ? '♥ Following ' : '♡ Follow ') + '<span translate="no">' + pair + '</span>';
      }
      results.replaceChildren();
      for (const {show, pairs} of shows) {
        if (!pairs.some(pair => active.has(pair))) continue;
        const row = document.createElement('li');
        row.className = 'rounded-xl bg-obsidian-900 p-3';
        const upcoming = show.shelf === 'coming-soon';
        const schedule = upcoming && show.confidence !== 'Confirmed'
          ? 'Announced · Premiere unconfirmed'
          : (upcoming ? 'Confirmed · ' : '') + (show.scheduleText || 'See show details');
        // Title, schedule and link fields are HTML-escaped by syncFromLiveTrackerHTML.
        row.innerHTML = '<button type="button" class="text-left text-gold-300 underline font-semibold py-2" translate="no">' +
          show.title + '</button><div class="text-xs text-purple-200"><span translate="no">' +
          pairs.join(' · ') + '</span> · ' + schedule + '</div>';
        row.querySelector('button').onclick = () => viewMyTrackerShow(show.id);
        const links = document.createElement('div');
        links.className = 'flex flex-wrap gap-x-4';
        for (const link of show.links) {
          if (!link.viewing || !link.primary || !/^https:\/\//i.test(link.url)) continue;
          links.insertAdjacentHTML('beforeend', '<a class="inline-block py-2 text-gold-300 underline" ' +
            'target="_blank" rel="noopener noreferrer" href="' + link.url + '">' + link.label + '</a>');
        }
        if (links.childElementCount) row.append(links);
        results.append(row);
      }
      status.textContent = active.size ? results.childElementCount +
        (results.childElementCount === 1 ? ' title' : ' titles') + ' · Open a title for details. Availability varies by country.' : '';
    }

    for (const pair of pilotPairs) addButton(box.querySelector('div'), pair);
    for (const {show, pairs} of shows) {
      const controls = document.getElementById('card-' + show.id)?.querySelector('.my-tracker-card-controls');
      if (controls) for (const pair of pairs) addButton(controls, pair);
    }
    paint(followed);
    panel.querySelector(':scope > p').after(box);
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
      const pairsOpen = document.getElementById('tracker-pairs')?.open || false;
      renderList();
      var panel = document.getElementById("my-tracker-panel");
      renderRecap(panel, wasOpen);
      attachViewingOptions(panel);
      renderPairFollows(panel, pairsOpen);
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
