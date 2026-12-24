(function () {
  const Sim = window.MapleSim;
  const Town = window.MapleTown;
  const UI = window.MapleUI;
  const Data = window.MapleData;
  const Quotes = window.MapleQuotes;
  const SAVE_KEY = "maple-street-life-v2";

  const titleScreen = document.getElementById("title-screen");
  const gameScreen = document.getElementById("game-screen");
  const endScreen = document.getElementById("end-screen");
  const canvas = document.getElementById("town");
  const ctx = canvas.getContext("2d");
  const panel = document.getElementById("panel");
  const toastEl = document.getElementById("toast");
  const promptEl = document.getElementById("place-prompt");

  let state = null;
  let player = { x: Town.spawn.x, y: Town.spawn.y, facing: "down", moving: false, step: 0 };
  let keys = {};
  let touch = {};
  let openPlace = null;
  let toastTimer = 0;
  let quoteState = { loading: false, ok: false, quotes: {}, error: "" };

  function save() {
    if (!state) return;
    localStorage.setItem(SAVE_KEY, JSON.stringify({ state, player }));
  }

  function load() {
    try { return JSON.parse(localStorage.getItem(SAVE_KEY) || "null"); }
    catch (err) { return null; }
  }

  function toast(message) {
    toastEl.hidden = false;
    toastEl.textContent = message;
    clearTimeout(toastTimer);
    toastTimer = setTimeout(() => { toastEl.hidden = true; }, 3400);
  }

  function showScreen(name) {
    titleScreen.hidden = name !== "title";
    gameScreen.hidden = name !== "game";
    endScreen.hidden = name !== "end";
  }

  function refreshHud() {
    if (!state) return;
    document.getElementById("hud-calendar").textContent =
      Data.DAYS[state.day] + " · Age " + state.age + " · " + state.stage + " · Month " + state.month;
    document.getElementById("hud-cash").textContent = Sim.money(state.cash);
    document.getElementById("hud-savings").textContent = Sim.money(state.savings);
    document.getElementById("hud-debt").textContent = Sim.money(Sim.debtOf(state));
    document.getElementById("hud-costs").textContent = Sim.money(Sim.monthlyCosts(state).total);
    document.getElementById("hud-age").textContent = String(state.age);
  }

  function closePanel() {
    openPlace = null;
    panel.hidden = true;
  }

  async function refreshQuotes() {
    quoteState = { loading: true, ok: false, quotes: quoteState.quotes || {}, error: "" };
    if (openPlace === "broker") openPanel("broker");
    const result = await Quotes.fetchQuotes(Data.STOCKS.map((s) => s.symbol));
    quoteState = { loading: false, ok: result.ok, quotes: result.quotes || {}, error: result.error || "", source: result.source || Quotes.SOURCE };
    if (openPlace === "broker") openPanel("broker");
    if (openPlace === "money") openMoney();
    refreshHud();
  }

  function openPanel(placeId) {
    openPlace = placeId;
    const view = UI.panelFor(placeId, state, act, quoteState.quotes, quoteState);
    document.getElementById("panel-kicker").textContent = view.kicker;
    document.getElementById("panel-title").textContent = view.title;
    const body = document.getElementById("panel-body");
    body.innerHTML = "";
    body.appendChild(view.body);
    body.scrollTop = 0;
    panel.hidden = false;
    if (placeId === "broker") state.lookedAtInvesting = true;
    if (placeId === "broker" && !quoteState.loading && !quoteState.ok && !quoteState.fetched) {
      quoteState.fetched = true;
      refreshQuotes();
    }
  }

  function showCheckIn() {
    const report = Sim.checkInReport(state, quoteState.quotes);
    state.checkInDone = true;
    document.getElementById("end-title").textContent = report.title;
    document.getElementById("end-summary").textContent =
      "Age " + report.age + ". " + report.passed + " of " + report.goals.length + " goals are in place.";
    const details = document.getElementById("end-details");
    details.innerHTML = "";
    [["Age", report.age + " · " + report.stage], ["Home", report.housing], ["Job", report.job], ["Cash", Sim.money(report.cash)], ["Savings", Sim.money(report.savings)], ["Debt", Sim.money(report.debt)]].forEach(([k, v]) => {
      const row = document.createElement("div");
      row.innerHTML = "<span></span><b></b>";
      row.querySelector("span").textContent = k;
      row.querySelector("b").textContent = v;
      details.appendChild(row);
    });
    showScreen("end");
    save();
  }

  function act(kind, payload) {
    if (kind === "quotes") { refreshQuotes(); return; }
    if (kind === "money") { openMoney(); return; }
    if (kind === "checkin") { showCheckIn(); return; }
    let result = { ok: false, message: "Nothing happened." };
    if (kind === "sleep") result = Sim.sleep(state);
    else if (kind === "chores") result = Sim.doChores(state);
    else if (kind === "school") result = Sim.attendSchool(state);
    else if (kind === "grow") result = Sim.growUp(state);
    else if (kind === "payBills") result = Sim.payBills(state);
    else if (kind === "house") result = Sim.chooseHousing(state, payload);
    else if (kind === "build") result = Sim.buildHouse(state);
    else if (kind === "hours") result = Sim.setHours(state, payload);
    else if (kind === "job") result = Sim.takeJob(state, payload);
    else if (kind === "work") result = Sim.workShift(state);
    else if (kind === "study") result = Sim.study(state);
    else if (kind === "course") result = Sim.startCourse(state, payload);
    else if (kind === "openCredit") result = Sim.openCredit(state);
    else if (kind === "payCard") result = Sim.payCard(state, payload);
    else if (kind === "save") result = Sim.moveSavings(state, payload, "in");
    else if (kind === "unsave") result = Sim.moveSavings(state, payload, "out");
    else if (kind === "meal") result = Sim.buyMeal(state, payload.foodId, payload.method);
    else if (kind === "child") result = Sim.welcomeChild(state);
    else if (kind === "insure") result = Sim.setInsurance(state, payload.kind, payload.on);
    else if (kind === "transit") result = Sim.setTransit(state, payload);
    else if (kind === "car") result = Sim.buyCar(state, payload.id, payload.how);
    else if (kind === "buyStock" || kind === "sellStock") {
      const symbol = String(payload.symbol || "").trim().toUpperCase();
      const quote = quoteState.quotes && quoteState.quotes[symbol];
      if (!quoteState.ok || !quote || !quote.ok) {
        result = { ok: false, message: "No real quote is available for " + symbol + ". The trade was not made." };
      } else {
        result = Sim.tradeStock(state, symbol, payload.amount, kind === "buyStock" ? "buy" : "sell", quote);
      }
    }
    toast(result.message);
    refreshHud();
    save();
    if (openPlace === "money") openMoney();
    else if (openPlace) openPanel(openPlace);
  }

  function openMoney() {
    openPlace = "money";
    document.getElementById("panel-kicker").textContent = "Money";
    document.getElementById("panel-title").textContent = "Your money";
    const body = document.getElementById("panel-body");
    body.innerHTML = "";
    body.appendChild(UI.renderMoney(state, quoteState.quotes));
    body.scrollTop = 0;
    panel.hidden = false;
  }

  function openHelp() {
    document.getElementById("modal-title").textContent = "How to play";
    document.getElementById("modal-body").innerHTML =
      "<ul>" +
      "<li>You start at age 10. Walk the larger town and go inside places.</li>" +
      "<li>A new life starts with no food at home. Buy a meal at the Corner Market before school. A snack does not count as food at home.</li>" +
      "<li>As a child: attend Maple Elementary, do chores for allowance, and save.</li>" +
      "<li>Grow up at home after school and chores. Teens use the high school, job board, and brokerage.</li>" +
      "<li>At 18 you can rent, buy, or build a home, compare cars, choose food, use credit, and decide whether to have a child.</li>" +
      "<li>Jobs show pay, training, and what a month of that pay can cover. Food choices show price and how many days they last.</li>" +
      "<li>Stock prices come from a public quote feed. If a quote fails, the game says so and will not invent a price.</li>" +
      "<li>Arrow keys or WASD to walk. E to enter. M for money.</li>" +
      "</ul>";
    document.getElementById("modal").hidden = false;
  }

  function startGame(mode, saved) {
    if (saved) {
      state = saved.state;
      if (state.foodDays == null) state.foodDays = 4;
      if (state.lookedAtInvesting == null) state.lookedAtInvesting = false;
      if (state.carId == null) state.carId = null;
      if (state.hasChild == null) state.hasChild = false;
      if (!state.holdings) state.holdings = {};
      player = saved.player || player;
    } else {
      state = Sim.createGame(mode);
      player = { x: Town.spawn.x, y: Town.spawn.y, facing: "down", moving: false, step: 0 };
    }
    quoteState = { loading: false, ok: false, quotes: {}, error: "" };
    closePanel();
    showScreen("game");
    resizeCanvas();
    requestAnimationFrame(resizeCanvas);
    refreshHud();
    save();
    if (!saved) toast("You are " + state.age + ". Buy food at the Corner Market, then walk to Maple Elementary.");
    else if (state.hungry) toast("No food at home. Buy a meal at the Corner Market before school or work.");
    else toast("Welcome back. You are " + state.age + ".");
  }

  function resizeCanvas() {
    const stage = document.querySelector(".stage");
    if (!stage || gameScreen.hidden || stage.clientWidth < 40 || stage.clientHeight < 40) return;
    const maxW = Math.max(320, stage.clientWidth - 8);
    const maxH = Math.max(240, stage.clientHeight - 8);
    const scale = Math.min(maxW / 960, maxH / 600, 1.15);
    canvas.style.width = Math.floor(960 * scale) + "px";
    canvas.style.height = Math.floor(600 * scale) + "px";
  }

  function tryMove(dx, dy) {
    const speed = state && state.transit === "bike" ? 3.5 : state && state.transit === "car" ? 4 : 2.8;
    const nx = player.x + dx * speed;
    const ny = player.y + dy * speed;
    if (!Town.solidAt(nx, player.y) && !Town.solidAt(nx + 6, player.y) && !Town.solidAt(nx - 6, player.y)) player.x = nx;
    if (!Town.solidAt(player.x, ny) && !Town.solidAt(player.x + 6, ny) && !Town.solidAt(player.x - 6, ny)) player.y = ny;
    if (dx || dy) {
      player.moving = true;
      player.step += 0.25;
      player.facing = Math.abs(dx) > Math.abs(dy) ? (dx < 0 ? "left" : "right") : (dy < 0 ? "up" : "down");
    }
  }

  function frame(ts) {
    if (state && !gameScreen.hidden && panel.hidden) {
      let dx = 0;
      let dy = 0;
      if (keys.ArrowLeft || keys.a || keys.A || touch.left) dx -= 1;
      if (keys.ArrowRight || keys.d || keys.D || touch.right) dx += 1;
      if (keys.ArrowUp || keys.w || keys.W || touch.up) dy -= 1;
      if (keys.ArrowDown || keys.s || keys.S || touch.down) dy += 1;
      player.moving = false;
      if (dx || dy) {
        const len = Math.hypot(dx, dy) || 1;
        tryMove(dx / len, dy / len);
      }
      const place = Town.nearestPlace(player);
      promptEl.hidden = !place;
      if (place) document.getElementById("place-name").textContent = place.id === "built" && !state.notices.includes("built-house") ? "Empty Lot" : place.name;
    }
    if (state && !gameScreen.hidden) {
      const cam = Town.cameraFor(player, canvas.width, canvas.height);
      ctx.setTransform(cam.zoom, 0, 0, cam.zoom, 0, 0);
      Town.drawWorld(ctx, cam, state, player, ts || 0);
      ctx.setTransform(1, 0, 0, 1, 0, 0);
    }
    requestAnimationFrame(frame);
  }

  function interact() {
    if (!state || !panel.hidden) return;
    const place = Town.nearestPlace(player);
    if (!place) { toast("Walk up to a door first."); return; }
    openPanel(place.id);
  }

  document.querySelectorAll("[data-mode]").forEach((btn) => btn.addEventListener("click", () => startGame(btn.dataset.mode)));
  document.getElementById("btn-continue").addEventListener("click", () => {
    const saved = load();
    if (saved) startGame(saved.state.mode, saved);
  });
  document.getElementById("btn-how").addEventListener("click", openHelp);
  document.getElementById("btn-help").addEventListener("click", openHelp);
  document.getElementById("btn-close-modal").addEventListener("click", () => { document.getElementById("modal").hidden = true; });
  document.getElementById("btn-money").addEventListener("click", openMoney);
  document.getElementById("btn-goal").addEventListener("click", () => openPanel("hall"));
  document.getElementById("btn-interact").addEventListener("click", interact);
  document.getElementById("btn-close-panel").addEventListener("click", closePanel);
  document.getElementById("btn-keep").addEventListener("click", () => { state.keepPlaying = true; showScreen("game"); save(); });
  document.getElementById("btn-again").addEventListener("click", () => {
    localStorage.removeItem(SAVE_KEY);
    state = null;
    document.getElementById("btn-continue").hidden = true;
    showScreen("title");
  });

  window.addEventListener("keydown", (e) => {
    keys[e.key] = true;
    if (["ArrowUp", "ArrowDown", "ArrowLeft", "ArrowRight", " "].includes(e.key)) e.preventDefault();
    if (e.key === "e" || e.key === "E" || e.key === "Enter") interact();
    if (e.key === "m" || e.key === "M") openMoney();
    if (e.key === "Escape") closePanel();
  });
  window.addEventListener("keyup", (e) => { keys[e.key] = false; });
  document.querySelectorAll(".touch-pad [data-dir]").forEach((btn) => {
    const dir = btn.dataset.dir;
    btn.addEventListener("pointerdown", (ev) => { ev.preventDefault(); touch[dir] = true; });
    btn.addEventListener("pointerup", () => { touch[dir] = false; });
    btn.addEventListener("pointerleave", () => { touch[dir] = false; });
  });
  window.addEventListener("resize", resizeCanvas);

  const saved = load();
  if (saved && saved.state) document.getElementById("btn-continue").hidden = false;
  const bootMode = new URLSearchParams(location.search).get("mode");
  if (bootMode === "easy" || bootMode === "hard") startGame(bootMode);
  resizeCanvas();
  requestAnimationFrame(frame);

  window.MapleGame = {
    getState: () => state,
    getPlayer: () => player,
    getQuotes: () => quoteState,
    act,
    interact,
  };
})();
