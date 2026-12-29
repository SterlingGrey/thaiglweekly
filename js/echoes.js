// Echoes: one question a week. Answers wait for approval in the Echoes service, then join the rain.
// To add a week: put its question here. Its id, opening and closing times must match premium/wrangler.jsonc.
{
  const weeks = [
    {
      id: "echoes-2027-01-04", opens: "2026-12-29T19:00:00Z", closes: "2027-01-10T05:00:00Z",
      ask: "Think of 2026. What’s the first picture that comes to mind?",
      sub: "Don’t look for the best one. Take the first one. Tap a drop to read what other people saw.",
      kinds: ["A scene", "A face", "A line", "A place", "Something else"], hint: "The one at the bus stop.",
    },
  ];
  const $ = id => document.getElementById(id);
  const service = document.body.dataset.echoesService || "https://thai-gl-weekly-premium.se-1a1.workers.dev/echoes";
  const now = Date.now();
  const week = [...weeks].reverse().find(w => now >= Date.parse(w.opens)) || weeks[0];
  const endpoint = `${service}?article=${week.id}`;
  const opens = Date.parse(week.opens), closes = Date.parse(week.closes);
  let early = now < opens, closed = now >= closes, boundaryTimer;
  const calm = matchMedia("(prefers-reduced-motion: reduce)").matches;
  const field = $("field"), brolly = $("brolly"), wet = $("wet"), cx = wet.getContext("2d");
  const key = "echoes:" + week.id;
  const remember = value => { try { value ? localStorage.setItem(key, JSON.stringify(value)) : localStorage.removeItem(key); } catch { /* private browsing */ } };
  const recall = () => { try { const v = JSON.parse(localStorage.getItem(key)); return v && typeof v.q === "string" ? { q: v.q, n: String(v.n || "A reader"), wait: true } : null; } catch { return null; } };

  let kind = "", mine = null, pool = [], next = null, at = 0, busy = false;
  let drops = [], R = 80, W = 0, H = 0, lean = 0, aim = 0, rain = [], pops = [];

  $("ask").textContent = week.ask;
  $("sub").textContent = week.sub;
  $("t").placeholder = week.hint;
  const day = time => new Date(time).toLocaleDateString("en-US", { weekday: "long", month: "long", day: "numeric", timeZone: "America/New_York" });
  const lastDay = day(Date.parse(week.closes) - 60_000);
  const clock = { hour: "numeric", minute: "2-digit" };
  const eastern = new Intl.DateTimeFormat("en-US", { ...clock, timeZone: "America/New_York", timeZoneName: "short" });
  const opening = `${day(opens)} at ${eastern.format(opens)}`;
  const shortDate = { weekday: "short", month: "short", day: "numeric", ...clock };
  const local = new Intl.DateTimeFormat("en-US", shortDate);
  const inNewYork = new Intl.DateTimeFormat("en-US", { ...shortDate, timeZone: "America/New_York" });
  const localHint = local.format(opens) === inNewYork.format(opens) ? "" : ` That’s ${local.format(opens)} your time.`;
  function showSchedule() {
    $("until").textContent = early ? `Opens ${opening}.${localHint}`
      : closed ? "This question has closed." : `Open until ${lastDay}.`;
  }
  $("pick").replaceChildren(...week.kinds.map(k => {
    const b = document.createElement("button");
    b.type = "button"; b.textContent = k; b.setAttribute("aria-pressed", "false");
    return b;
  }));

  const pressed = () => {
    for (const b of $("pick").children) b.setAttribute("aria-pressed", String(b.textContent === kind));
    $("go").disabled = busy || closed || early || !!mine || !(kind || $("t").value.trim());
  };
  $("pick").addEventListener("click", event => {
    const b = event.target.closest("button");
    if (b) { kind = kind === b.textContent ? "" : b.textContent; pressed(); }
  });
  $("t").addEventListener("input", pressed);

  function add(echo, x, y) {
    const e = document.createElement("button"), words = document.createElement("span"), name = document.createElement("small");
    e.type = "button"; e.className = "drop" + (echo.wait ? " wait" : "");
    words.textContent = echo.q; name.textContent = echo.wait ? "Waiting to be read" : echo.n;
    e.append(words, name);
    e.addEventListener("click", () => {
      $("dq").textContent = echo.q;
      $("dn").textContent = echo.wait ? "Only you can see this one so far" : echo.n;
      $("d").showModal();
    });
    field.append(e);
    const drop = { echo, e, x, y, vx: 0, vy: 0, p: Math.random() * 9, k: echo.q.length > 34 ? 1.1 : echo.q.length > 14 ? 1 : .82 };
    drops.push(drop);
    return drop;
  }
  function size() {
    W = field.clientWidth; H = field.clientHeight; R = Math.max(56, Math.min(92, W * .165));
    if (drops.length > 6) R *= .88;
    for (const d of drops) {
      d.r = R * d.k; d.e.style.width = d.e.style.height = d.r * 2 + "px";
      d.e.firstChild.style.fontSize = R < 66 ? "14px" : "15.5px";
    }
    wet.width = wet.parentElement.clientWidth; wet.height = wet.parentElement.clientHeight;
    if (!rain.length) rain = Array.from({ length: 130 }, () => ({ x: Math.random(), y: Math.random(), s: .5 + Math.random() * .9 }));
  }
  const room = () => (field.clientWidth < 480 ? 5 : field.clientWidth < 700 ? 7 : 8) - (mine ? 1 : 0);
  function fill() {
    for (const d of drops) d.e.remove();
    drops = [];
    W = field.clientWidth; H = field.clientHeight;
    const spots = [[.28, .2], [.72, .26], [.5, .44], [.2, .52], [.8, .55], [.5, .14], [.12, .32], [.88, .4]];
    pool.slice(at, at + room()).forEach((echo, i) => add(echo, W * spots[i][0], H * spots[i][1]));
    if (mine) add(mine, W * .5, H * .3);
    $("more").hidden = pool.length <= room() && !next;
    const quiet = !drops.length && (early ? `This question opens ${opening}.` : closed ? "This question has closed." : "Nobody’s here yet. You could be the first.");
    $("quiet").hidden = !quiet; $("quiet").textContent = quiet || "";
    size();
  }
  async function load(before) {
    const response = await fetch(before ? `${endpoint}&before=${before}` : endpoint);
    if (!response.ok) throw new Error("Echoes are unavailable");
    const page = await response.json();
    pool.push(...page.threads.map(echo => ({ q: echo.note, n: echo.name })));
    next = page.next;
  }
  $("more").addEventListener("click", async () => {
    $("more").disabled = true;
    at += room();
    if (at + room() > pool.length && next) try { await load(next); } catch { /* show what we have */ }
    if (at >= pool.length) at = 0;
    fill();
    $("more").disabled = false;
  });

  function step(t) {
    aim *= .995; lean += (aim - lean) * .05;
    brolly.style.transform = `rotate(${lean + Math.sin(t / 2300) * 1.6}deg)`;
    const cr = brolly.clientWidth / 2, cy = H - brolly.clientHeight * .52, mx = W / 2;
    for (const d of drops) {
      if (d.fall) {
        d.vy += .35; d.y += d.vy;
        if (d.y > cy - cr * .62 - d.r * .4) { d.fall = false; d.vy = -7.5; d.vx = (Math.random() < .5 ? -1 : 1) * 2.2; aim = d.vx * 4; splash(mx, cy - cr * .8, 26); }
      } else {
        d.vx += Math.sin(t / 3100 + d.p * 3) * .007;
        d.vy += Math.cos(t / 2700 + d.p * 2) * .007 + (d.y > H * .56 ? -.03 : 0);
        for (const o of drops) if (o !== d && !o.fall) {
          const a = d.x - o.x, b = d.y - o.y, g = Math.hypot(a, b) || 1, m = d.r + o.r + 8;
          if (g < m) { d.vx += a / g * (m - g) * .012; d.vy += b / g * (m - g) * .012; }
        }
        const a = d.x - mx, b = d.y - cy, g = Math.hypot(a, b * 1.15) || 1, m = cr * .92 + d.r;
        if (g < m) { d.vx += a / g * (m - g) * .012; d.vy += b / g * (m - g) * .014; }
        if (d.x < d.r) d.vx += (d.r - d.x) * .02;
        if (d.x > W - d.r) d.vx -= (d.x - W + d.r) * .02;
        if (d.y < d.r) d.vy += (d.r - d.y) * .02;
        if (d.y > H - d.r) d.vy -= (d.y - H + d.r) * .02;
        d.vx *= .965; d.vy *= .965; d.x += d.vx; d.y += d.vy;
      }
      d.e.style.transform = `translate(${d.x - d.r}px,${d.y - d.r}px)`;
    }
  }
  function splash(x, y, n) {
    const f = field.getBoundingClientRect(), h = wet.getBoundingClientRect();
    for (let i = 0; i < n; i++) pops.push({ x: x + f.left - h.left + (Math.random() - .5) * 60, y: y + f.top - h.top, vx: (Math.random() - .5) * 7, vy: -2 - Math.random() * 5, l: 1 });
  }
  function draw() {
    const w = wet.width, h = wet.height, f = field.getBoundingClientRect(), o = wet.getBoundingClientRect();
    const cr = brolly.clientWidth / 2, mx = f.left - o.left + W / 2, cy = f.top - o.top + H - brolly.clientHeight * .5;
    cx.clearRect(0, 0, w, h); cx.strokeStyle = "#cfe6e2"; cx.lineWidth = 1.2;
    for (const r of rain) {
      const x = r.x * w, y = r.y * h, u = (x - mx) / cr, hit = Math.abs(u) < 1 ? cy - cr * .8 * Math.sqrt(1 - u * u) : 1e9;
      if (y > hit && y < hit + h * .02 + 14) {
        if (pops.length < 120) pops.push({ x, y: hit, vx: (Math.random() - .5) * 2, vy: -1.2, l: .6 });
        r.y = -Math.random() * .2; r.x = Math.random(); continue;
      }
      if (!(y > hit)) { cx.globalAlpha = .10 + .22 * r.s; cx.beginPath(); cx.moveTo(x, y); cx.lineTo(x - 1.5 * r.s, y - 20 * r.s); cx.stroke(); }
      r.y += .0085 * r.s * (760 / Math.max(h, 760)) * 1.5;
      if (r.y > 1.03) { r.y = -.05; r.x = Math.random(); }
    }
    cx.fillStyle = "#e9f7f3"; pops = pops.filter(p => (p.l -= .035) > 0);
    for (const p of pops) { p.x += p.vx; p.y += p.vy; p.vy += .3; cx.globalAlpha = p.l * .8; cx.beginPath(); cx.arc(p.x, p.y, 1.7, 0, 7); cx.fill(); }
    cx.globalAlpha = 1;
  }
  const settle = () => { for (let i = 0; i < (calm ? 500 : 200); i++) step(i * 16); if (calm) draw(); };

  field.addEventListener("pointermove", event => {
    const b = field.getBoundingClientRect();
    aim = ((event.clientX - b.left) / b.width - .5) * 26;
  });
  // A reader may already be typing when the question opens. Never reload the form.
  function syncWindow() {
    const time = Date.now();
    const wasEarly = early, wasClosed = closed;
    early = time < opens;
    closed = time >= closes;
    if (early !== wasEarly || closed !== wasClosed) {
      showSchedule();
      fill();
      pressed();
    }
    clearTimeout(boundaryTimer);
    if (!closed) {
      const delay = (early ? opens : closes) - time;
      boundaryTimer = setTimeout(syncWindow, Math.min(delay, 2_147_483_647));
    }
  }
  window.addEventListener("pageshow", syncWindow);
  document.addEventListener("visibilitychange", () => { if (!document.hidden) syncWindow(); });
  $("f").addEventListener("submit", async event => {
    event.preventDefault();
    syncWindow();
    const q = $("t").value.trim() || kind, n = $("n").value.trim();
    if (!q || mine || busy || closed || early) return;
    busy = true; pressed(); $("said").textContent = "Sending…";
    try {
      const response = await fetch(endpoint, { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ note: q, name: n, website: $("w").value }) });
      const data = await response.json();
      if (!response.ok) { $("said").textContent = data.error || "That didn’t go through. Please try again."; return; }
      mine = { q, n: n || "A reader", wait: true };
      remember(mine);
      $("quiet").hidden = true;
      const d = add(mine, W / 2, -60);
      if (calm) { d.y = H * .3; size(); settle(); } else { d.fall = true; size(); }
      $("t").value = $("n").value = ""; kind = "";
      $("said").textContent = "Thank you. It’s yours alone until one of us has read it.";
      field.scrollIntoView({ behavior: calm ? "auto" : "smooth", block: "center" });
    } catch {
      $("said").textContent = "That didn’t go through. Your words are still here. Please try again.";
    } finally {
      busy = false; pressed();
    }
  });
  $("dx").addEventListener("click", () => $("d").close());
  $("d").addEventListener("click", event => { if (event.target === $("d")) $("d").close(); });

  (async () => {
    mine = closed ? null : recall();
    showSchedule(); syncWindow();
    fill(); pressed();
    try { await load(); } catch { $("said").textContent = "We can’t reach the other echoes right now. Please try again in a little while."; }
    if (mine && pool.some(e => e.q === mine.q && e.n === mine.n)) mine = { ...mine, wait: false }, pool = pool.filter(e => e.q !== mine.q || e.n !== mine.n);
    if (mine && !mine.wait) $("said").textContent = "Your echo is up. Thank you for being here.";
    fill(); pressed(); settle();
    new ResizeObserver(size).observe(field);
    if (!calm) requestAnimationFrame(function frame(t) { step(t); draw(); requestAnimationFrame(frame); });
  })();
}
