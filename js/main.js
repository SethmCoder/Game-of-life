(function () {
  const Sim = window.MapleSim;
  const Town = window.MapleTown;
  const UI = window.MapleUI;
  const Data = window.MapleData;
  const SAVE_KEY = "maple-street-life-v1";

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
  let last = 0;
  let checkInShownFor = 0;

  function save() {
    if (!state) return;
    localStorage.setItem(SAVE_KEY, JSON.stringify({ state, player }));
  }

  function load() {
    try {
      return JSON.parse(localStorage.getItem(SAVE_KEY) || "null");
    } catch (err) {
      return null;
    }
  }

  function toast(message) {
    toastEl.hidden = false;
    toastEl.textContent = message;
    clearTimeout(toastTimer);
    toastTimer = setTimeout(() => { toastEl.hidden = true; }, 3200);
  }

  function showScreen(name) {
    titleScreen.hidden = name !== "title";
    gameScreen.hidden = name !== "game";
    endScreen.hidden = name !== "end";
  }

  function refreshHud() {
    if (!state) return;
    const mode = Sim.modeOf(state);
    document.getElementById("hud-calendar").textContent =
      Data.DAYS[state.day] + " · Month " + state.month + " · Week " + state.week + " · " + mode.name;
    document.getElementById("hud-cash").textContent = Sim.money(state.cash);
    document.getElementById("hud-savings").textContent = Sim.money(state.savings);
    document.getElementById("hud-debt").textContent = Sim.money(Sim.debtOf(state));
    document.getElementById("hud-costs").textContent = Sim.money(Sim.monthlyCosts(state).total);
  }

  function closePanel() {
    openPlace = null;
    panel.hidden = true;
  }

  function openPanel(placeId) {
    openPlace = placeId;
    const view = UI.panelFor(placeId, state, act);
    document.getElementById("panel-kicker").textContent = view.kicker;
    document.getElementById("panel-title").textContent = view.title;
    const body = document.getElementById("panel-body");
    body.innerHTML = "";
    body.appendChild(view.body);
    body.scrollTop = 0;
    panel.hidden = false;
  }

  function maybeCheckIn() {
    if (!state || state.keepPlaying) return;
    if (Sim.checkInReady(state) && checkInShownFor !== state.monthsFinished) {
      checkInShownFor = state.monthsFinished;
      showCheckIn();
    }
  }

  function showCheckIn() {
    const report = Sim.checkInReport(state);
    state.checkInDone = true;
    document.getElementById("end-title").textContent = report.title;
    document.getElementById("end-summary").textContent =
      "You reached the check-in with " + report.passed + " of " + report.goals.length + " life goals in place. Net worth is " + Sim.money(report.netWorth) + ".";
    const details = document.getElementById("end-details");
    details.innerHTML = "";
    const rows = [
      ["Home", report.housing],
      ["Job", report.job],
      ["Cash", Sim.money(report.cash)],
      ["Savings", Sim.money(report.savings)],
      ["Debt", Sim.money(report.debt)],
      ["Month costs", Sim.money(report.monthCosts)],
    ];
    report.goals.forEach((g) => rows.push([g.label, g.pass ? "Yes" : "Not yet"]));
    rows.forEach(([k, v]) => {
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
    let result = { ok: false, message: "Nothing happened." };
    if (kind === "sleep") result = Sim.sleep(state);
    else if (kind === "payBills") result = Sim.payBills(state);
    else if (kind === "money") { openMoney(); return; }
    else if (kind === "child") result = Sim.welcomeChild(state);
    else if (kind === "house") result = Sim.chooseHousing(state, payload);
    else if (kind === "hours") result = Sim.setHours(state, payload);
    else if (kind === "job") result = Sim.takeJob(state, payload);
    else if (kind === "work") result = Sim.workShift(state);
    else if (kind === "study") result = Sim.study(state);
    else if (kind === "course") result = Sim.startCourse(state, payload);
    else if (kind === "openCredit") result = Sim.openCredit(state);
    else if (kind === "payCard") result = Sim.payCard(state, payload);
    else if (kind === "save") result = Sim.moveSavings(state, payload, "in");
    else if (kind === "unsave") result = Sim.moveSavings(state, payload, "out");
    else if (kind === "food") result = Sim.buyFood(state, payload);
    else if (kind === "snack") result = Sim.buySnack(state, payload);
    else if (kind === "insure") result = Sim.setInsurance(state, payload.kind, payload.on);
    else if (kind === "transit") result = Sim.setTransit(state, payload);
    else if (kind === "car") result = Sim.buyCar(state, payload);
    else if (kind === "checkin") { showCheckIn(); return; }

    toast(result.message);
    refreshHud();
    save();
    if (openPlace === "money") openMoney();
    else if (openPlace) openPanel(openPlace);
    if (kind === "sleep") maybeCheckIn();
  }

  function openMoney() {
    openPlace = "money";
    document.getElementById("panel-kicker").textContent = "Money";
    document.getElementById("panel-title").textContent = "Your money";
    const body = document.getElementById("panel-body");
    body.innerHTML = "";
    body.appendChild(UI.renderMoney(state));
    body.scrollTop = 0;
    panel.hidden = false;
  }

  function openGoal() {
    openPlace = "hall";
    openPanel("hall");
  }

  function openHelp() {
    const modal = document.getElementById("modal");
    document.getElementById("modal-title").textContent = "How to play";
    document.getElementById("modal-body").innerHTML =
      "<ul>" +
      "<li>Walk with arrow keys, WASD, or the pad. Stand by a door and press E or Go in.</li>" +
      "<li>Get a job, work shifts, and watch the paycheck land in cash.</li>" +
      "<li>Buy food each week. If you run out, you cannot work.</li>" +
      "<li>Pay rent and bills each month at home or the bank.</li>" +
      "<li>Savings hold money for later. A credit card can cover a shortfall, then interest grows the debt.</li>" +
      "<li>School unlocks better jobs. A car costs more than the bus.</li>" +
      "<li>Easy Street checks in after 6 months. Real Bills checks in after 12.</li>" +
      "<li>M opens money. Sleep at home to pass days.</li>" +
      "</ul>";
    modal.hidden = false;
  }

  function startGame(mode, saved) {
    if (saved) {
      state = saved.state;
      player = saved.player || player;
    } else {
      state = Sim.createGame(mode);
      player = { x: Town.spawn.x, y: Town.spawn.y, facing: "down", moving: false, step: 0 };
      checkInShownFor = 0;
    }
    closePanel();
    showScreen("game");
    resizeCanvas();
    requestAnimationFrame(resizeCanvas);
    refreshHud();
    save();
    toast(state.mode === "easy"
      ? "Easy Street: start at the Family House, find work, and keep food and bills steady."
      : "Real Bills: the hostel is temporary. Earn, then choose a home you can afford.");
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
    const speed = state && state.transit === "bike" ? 3.4 : state && state.transit === "car" ? 3.8 : 2.6;
    const nx = player.x + dx * speed;
    const ny = player.y + dy * speed;
    if (!Town.solidAt(nx, player.y) && !Town.solidAt(nx, player.y + 8) && !Town.solidAt(nx, player.y - 6)) player.x = nx;
    if (!Town.solidAt(player.x, ny) && !Town.solidAt(player.x + 6, ny) && !Town.solidAt(player.x - 6, ny)) player.y = ny;
    if (dx || dy) {
      player.moving = true;
      player.step += 0.25;
      if (Math.abs(dx) > Math.abs(dy)) player.facing = dx < 0 ? "left" : "right";
      else player.facing = dy < 0 ? "up" : "down";
    }
  }

  function frame(ts) {
    if (!last) last = ts;
    last = ts;
    if (state && !gameScreen.hidden && panel.hidden && endScreen.hidden) {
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
      if (place) {
        promptEl.hidden = false;
        document.getElementById("place-name").textContent = place.name;
      } else {
        promptEl.hidden = true;
      }
    }
    if (state && !gameScreen.hidden) {
      const cam = Town.cameraFor(player, canvas.width, canvas.height);
      ctx.setTransform(cam.zoom, 0, 0, cam.zoom, 0, 0);
      Town.drawWorld(ctx, cam, state, player, ts);
      ctx.setTransform(1, 0, 0, 1, 0, 0);
    }
    requestAnimationFrame(frame);
  }

  function interact() {
    if (!state || !panel.hidden) return;
    const place = Town.nearestPlace(player);
    if (!place) {
      toast("Walk up to a door first.");
      return;
    }
    openPanel(place.id);
  }

  document.querySelectorAll("[data-mode]").forEach((btn) => {
    btn.addEventListener("click", () => startGame(btn.dataset.mode));
  });
  document.getElementById("btn-continue").addEventListener("click", () => {
    const saved = load();
    if (saved) startGame(saved.state.mode, saved);
  });
  document.getElementById("btn-how").addEventListener("click", openHelp);
  document.getElementById("btn-help").addEventListener("click", openHelp);
  document.getElementById("btn-close-modal").addEventListener("click", () => { document.getElementById("modal").hidden = true; });
  document.getElementById("btn-money").addEventListener("click", openMoney);
  document.getElementById("btn-goal").addEventListener("click", openGoal);
  document.getElementById("btn-interact").addEventListener("click", interact);
  document.getElementById("btn-close-panel").addEventListener("click", closePanel);
  document.getElementById("btn-keep").addEventListener("click", () => {
    state.keepPlaying = true;
    showScreen("game");
    save();
  });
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
    const on = (ev) => { ev.preventDefault(); touch[dir] = true; };
    const off = () => { touch[dir] = false; };
    btn.addEventListener("pointerdown", on);
    btn.addEventListener("pointerup", off);
    btn.addEventListener("pointerleave", off);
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
    act,
    interact,
    teleportNear(placeId) {
      const b = Town.BUILDINGS.find((item) => item.id === placeId);
      if (!b) return;
      const d = Town.doorOf(b);
      player.x = d.x;
      player.y = d.y + 8;
    },
  };
})();
