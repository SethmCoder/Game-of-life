(async function () {
  if (!window.SeattleWorld) await import("./world.js");
  if (!window.SeattleUI) await import("./ui.js");

  const Sim = window.SeattleSim;
  const UI = window.SeattleUI;
  const Data = window.SeattleData;
  const Quotes = window.SeattleQuotes;
  const SAVE_KEY = "seattle-life-v4";

  const titleScreen = document.getElementById("title-screen");
  const gameScreen = document.getElementById("game-screen");
  const canvas = document.getElementById("city");
  const panel = document.getElementById("panel");
  const panelBody = document.getElementById("panel-body");
  const panelTitle = document.getElementById("panel-title");
  const panelKicker = document.getElementById("panel-kicker");
  const toastEl = document.getElementById("toast");
  const promptEl = document.getElementById("place-prompt");
  const placeName = document.getElementById("place-name");
  const districtChip = document.getElementById("district-chip");
  const planChip = document.getElementById("plan-chip");
  const hintChip = document.getElementById("hint-chip");
  const minimap = document.getElementById("minimap");
  const mapCtx = minimap.getContext("2d");

  let state = null;
  let world = null;
  let keys = {};
  let touch = {};
  let openPlace = null;
  let toastTimer = 0;
  let quoteState = { loading: false, ok: false, quotes: {}, error: "" };
  let last = performance.now();
  let driving = false;

  function save() {
    if (!state || !world) return;
    localStorage.setItem(SAVE_KEY, JSON.stringify({
      state,
      player: { x: world.player.x, z: world.player.z, yaw: world.player.yaw },
      driving,
    }));
  }

  function load() {
    try { return JSON.parse(localStorage.getItem(SAVE_KEY) || "null"); }
    catch (err) { return null; }
  }

  function toast(message) {
    toastEl.hidden = false;
    toastEl.textContent = message;
    clearTimeout(toastTimer);
    toastTimer = setTimeout(() => { toastEl.hidden = true; }, 3600);
  }

  function drawMinimap() {
    if (!world) return;
    mapCtx.clearRect(0, 0, 160, 120);
    mapCtx.fillStyle = "#8fbc8a";
    mapCtx.fillRect(0, 0, 160, 120);
    mapCtx.fillStyle = "#3e7ea6";
    mapCtx.fillRect(0, 0, 16, 120);
    mapCtx.fillStyle = "#e8eef2";
    mapCtx.font = "10px sans-serif";
    mapCtx.fillText("Pike", 20, 58);
    mapCtx.fillText("Downtown", 48, 62);
    mapCtx.fillText("Hill", 104, 58);
    mapCtx.fillText("UW", 124, 28);
    mapCtx.fillText("Cars", 62, 104);
    const px = (world.player.x / 1680) * 160;
    const py = (world.player.z / 1120) * 120;
    mapCtx.fillStyle = "#f2c14e";
    mapCtx.beginPath();
    mapCtx.arc(Math.max(6, Math.min(154, px)), Math.max(6, Math.min(114, py)), 4, 0, Math.PI * 2);
    mapCtx.fill();
  }

  function refreshHud() {
    document.getElementById("hud-cash").textContent = Sim.money(state.cash);
    document.getElementById("hud-savings").textContent = Sim.money(state.savings);
    document.getElementById("hud-debt").textContent = Sim.money(Sim.debtOf(state));
    document.getElementById("hud-costs").textContent = Sim.money(Sim.monthlyCosts(state).total);
    document.getElementById("hud-age").textContent = String(state.age);
    document.getElementById("hud-calendar").textContent = Sim.calendarLabel(state);
    planChip.textContent = Sim.lifeSummary(state);
    if (world) {
      world.setStage(state.stage);
      districtChip.textContent = world.districtName() + (driving ? " · driving" : " · walking");
    }
  }

  async function refreshQuotes() {
    quoteState.loading = true;
    quoteState.error = "";
    const result = await Quotes.fetchQuotes(Data.STOCKS.map((s) => s.symbol));
    quoteState.loading = false;
    quoteState.ok = !!result.ok;
    quoteState.quotes = result.quotes || {};
    quoteState.error = result.ok ? "" : (result.error || "Quotes unavailable. No price is invented.");
    if (openPlace === "broker" || openPlace === "computer" || openPlace === "money") openPanel(openPlace);
  }

  function closePanel() {
    openPlace = null;
    panel.hidden = true;
  }

  function handlers() {
    return {
      talk(choiceId) {
        apply(Sim.answerTalk(state, choiceId));
      },
      openTalk() { openPanel("talk"); },
      openComputer() { openPanel("computer"); },
      kidItem(id) { apply(Sim.buyKidItem(state, id)); },
      chores() { apply(Sim.doChores(state)); },
      sleep() { apply(Sim.sleep(state)); },
      school() { apply(Sim.attendSchool(state)); },
      food(id) { apply(Sim.buyMeal(state, id)); },
      job(id) {
        if (state.jobId === id) apply(Sim.workShift(state));
        else apply(Sim.takeJob(state, id));
      },
      trade(symbol, amount, side) { apply(Sim.tradeStock(state, symbol, amount, side, quoteState.quotes[symbol])); },
      car(id, how) { apply(Sim.buyCar(state, id, how)); },
      housing(id) { apply(Sim.chooseHousing(state, id)); },
      deposit(amount) { apply(Sim.deposit(state, amount)); },
      withdraw(amount) { apply(Sim.withdraw(state, amount)); },
      credit() { apply(Sim.openCredit(state)); },
      payCredit(amount) { apply(Sim.payCredit(state, amount)); },
      insure(kind, on) { apply(Sim.setInsurance(state, kind, on)); },
      haveChild() { apply(Sim.welcomeChild(state)); },
      noChild() { apply(Sim.declineChild(state)); },
    };
  }

  function apply(result) {
    toast(result.message);
    refreshHud();
    if (openPlace) openPanel(openPlace);
    save();
  }

  function openPanel(placeId) {
    openPlace = placeId;
    panel.hidden = false;
    const place = Data.PLACES[placeId];
    const talkNode = placeId === "talk" || placeId === "instructor" || placeId === "parents" ? Sim.currentTalk(state) : null;
    panelKicker.textContent = talkNode ? "Capitol Hill" : place ? place.district : "Seattle Life";
    panelTitle.textContent = talkNode ? talkNode.speaker : placeId === "money" ? "Your money" : placeId === "computer" ? "Computer" : (place ? place.name : "Place");
    panelBody.innerHTML = "";
    panelBody.appendChild(UI.renderPlace(placeId === "computer" ? "computer" : placeId, state, quoteState.quotes, quoteState, handlers()));
    if ((placeId === "computer" || placeId === "broker") && state.hasComputer) Sim.lookAtInvesting(state);
  }

  function startGame(mode, saved) {
    state = saved && saved.state ? saved.state : Sim.createGame(mode);
    Sim.ensureTalk(state);
    titleScreen.hidden = true;
    gameScreen.hidden = false;
    if (!world) world = window.SeattleWorld.createWorld(canvas);
    world.resize();
    if (saved && saved.player) {
      world.player.x = saved.player.x;
      world.player.z = saved.player.z;
    }
    driving = !!(saved && saved.driving && Sim.canDrive(state));
    refreshHud();
    refreshQuotes();
    save();
    if (!saved) openPanel("talk");
    canvas.focus();
  }

  function tick(now) {
    const dt = Math.min(0.05, (now - last) / 1000);
    last = now;
    if (state && world && !gameScreen.hidden) {
      const input = {
        forward: keys.KeyW || keys.ArrowUp || touch.up,
        back: keys.KeyS || keys.ArrowDown || touch.down,
        left: keys.KeyA || keys.ArrowLeft || touch.left,
        right: keys.KeyD || keys.ArrowRight || touch.right,
        driving: driving && Sim.canDrive(state),
      };
      world.update(dt, input);
      world.render();
      districtChip.textContent = world.districtName() + (driving && Sim.canDrive(state) ? " · driving" : " · walking");
      hintChip.textContent = world.player.x > 900
        ? "Capitol Hill. Downtown and Pike Place are west. UW is north. The car dealer is south."
        : world.player.x < 420
          ? "Pike Place and the waterfront. Downtown and Capitol Hill are east."
          : "Downtown streets. Capitol Hill is east. Pike Place and the bay are west.";
      drawMinimap();
      const near = world.nearestPlace();
      if (near && !openPlace) {
        promptEl.hidden = false;
        placeName.textContent = near.name;
        promptEl.dataset.place = near.id;
      } else {
        promptEl.hidden = true;
      }
    }
    requestAnimationFrame(tick);
  }

  document.querySelectorAll("[data-mode]").forEach((btn) => {
    btn.addEventListener("click", () => startGame(btn.getAttribute("data-mode")));
  });
  const saved = load();
  if (saved && saved.state) document.getElementById("btn-continue").hidden = false;
  document.getElementById("btn-continue").addEventListener("click", () => startGame(saved.state.mode, saved));
  document.getElementById("btn-how").addEventListener("click", () => {
    document.getElementById("modal").hidden = false;
    document.getElementById("modal-title").textContent = "How to play";
    document.getElementById("modal-body").innerHTML = "<p>Walk the 2D Seattle map: Capitol Hill, downtown, Pike Place, the University District, and the car dealer. Start by talking with your parents and the instructor. As a kid, decide food, a small purchase, school, chores, and saving. At college age, choose University of Washington, Seattle Central College, or work, then a car and housing. Your parents give you a computer later. Stock trading opens on that computer. Prices are real quotes labeled Live or Delayed.</p>";
  });
  document.getElementById("btn-help").addEventListener("click", () => document.getElementById("btn-how").click());
  document.getElementById("btn-close-modal").addEventListener("click", () => { document.getElementById("modal").hidden = true; });
  document.getElementById("btn-close-panel").addEventListener("click", closePanel);
  document.getElementById("btn-talk").addEventListener("click", () => openPanel("talk"));
  document.getElementById("btn-money").addEventListener("click", () => openPanel("money"));
  document.getElementById("btn-interact").addEventListener("click", () => {
    const id = promptEl.dataset.place;
    if (id) openPanel(id);
  });

  window.addEventListener("keydown", (event) => {
    keys[event.code] = true;
    if (!state) return;
    if (event.code === "KeyE") {
      const near = world && world.nearestPlace();
      if (near) openPanel(near.id === "instructor" || near.id === "parents" ? "talk" : near.id);
    }
    if (event.code === "KeyT" || event.code === "KeyP") openPanel("talk");
    if (event.code === "KeyM") openPanel("money");
    if (event.code === "KeyF") {
      if (!Sim.canDrive(state)) toast("A car waits until college age, and until you own one.");
      else {
        driving = !driving;
        toast(driving ? "Driving. The city is faster by car." : "Walking.");
        save();
      }
    }
    if (event.code === "Escape") closePanel();
  });
  window.addEventListener("keyup", (event) => { keys[event.code] = false; });
  document.querySelectorAll("[data-dir]").forEach((btn) => {
    const dir = btn.getAttribute("data-dir");
    btn.addEventListener("pointerdown", () => { touch[dir] = true; });
    btn.addEventListener("pointerup", () => { touch[dir] = false; });
    btn.addEventListener("pointerleave", () => { touch[dir] = false; });
  });

  window.SeattleLife = {
    getState: () => state,
    getPlayer: () => world && world.player,
    nearestPlace: () => world && world.nearestPlace(),
    openPanel,
    refreshQuotes,
  };

  requestAnimationFrame(tick);
})();
