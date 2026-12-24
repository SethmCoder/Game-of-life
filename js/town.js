(function (root) {
  const TILE = 32;
  const COLS = 78;
  const ROWS = 52;

  const BUILDINGS = [
    { id: "elementary", name: "Maple Elementary", x: 4, y: 3, w: 12, h: 7, kind: "school", wall: "#f4e1b5", roof: "#c4533a", trim: "#7a3324" },
    { id: "highschool", name: "Maple High", x: 20, y: 3, w: 12, h: 7, kind: "school", wall: "#efe6d2", roof: "#3d6d8c", trim: "#24485c" },
    { id: "housing", name: "Housing Office", x: 43, y: 4, w: 10, h: 6, kind: "civic", wall: "#f7efe2", roof: "#6b4c7a", trim: "#3f2c49" },
    { id: "bank", name: "Maple Bank", x: 56, y: 4, w: 9, h: 6, kind: "civic", wall: "#f8f4ea", roof: "#2f6b4f", trim: "#1e4634" },
    { id: "broker", name: "Maple Brokerage", x: 67, y: 4, w: 8, h: 6, kind: "civic", wall: "#e7eef6", roof: "#1f4e79", trim: "#163652" },
    { id: "family", name: "Family House", x: 4, y: 14, w: 8, h: 6, kind: "home", wall: "#f3d2a8", roof: "#b5523a", trim: "#6a341f" },
    { id: "cottage", name: "Garden Cottage", x: 16, y: 14, w: 8, h: 6, kind: "home", wall: "#f7e2c4", roof: "#c9843a", trim: "#6a4520", sale: "rent" },
    { id: "oak", name: "Oak House", x: 27, y: 14, w: 8, h: 6, kind: "home", wall: "#f6ead4", roof: "#3e6b4f", trim: "#1e4634", sale: "sale" },
    { id: "hall", name: "Town Hall", x: 43, y: 14, w: 9, h: 6, kind: "civic", wall: "#f4ead7", roof: "#7a5a3a", trim: "#4a3422" },
    { id: "jobs", name: "Job Board", x: 56, y: 14, w: 8, h: 6, kind: "civic", wall: "#fff4dc", roof: "#c47a2c", trim: "#7a4b12" },
    { id: "market", name: "Corner Market", x: 4, y: 28, w: 9, h: 6, kind: "shop", wall: "#fde8e4", roof: "#b23b3b", trim: "#6e2222" },
    { id: "cafe", name: "Sunny Cafe", x: 16, y: 28, w: 8, h: 6, kind: "shop", wall: "#fff1d2", roof: "#d08a2f", trim: "#7a4b12" },
    { id: "office", name: "Town Office", x: 27, y: 28, w: 8, h: 6, kind: "civic", wall: "#e7efe4", roof: "#3f5c4a", trim: "#24382c" },
    { id: "clinic", name: "Health Desk", x: 43, y: 28, w: 8, h: 6, kind: "civic", wall: "#fff6ea", roof: "#c45c26", trim: "#8a3d18" },
    { id: "transit", name: "Transit Stop", x: 55, y: 28, w: 10, h: 6, kind: "shop", wall: "#e6eaee", roof: "#4a5560", trim: "#2b333a" },
    { id: "lotdev", name: "Builder Yard", x: 6, y: 42, w: 11, h: 6, kind: "yard", wall: "#efe0c4", roof: "#8a6232", trim: "#5a3d1c" },
    { id: "built", name: "Empty Lot", x: 22, y: 42, w: 10, h: 6, kind: "lot", wall: "#d7c4a4", roof: "#8d5a3b", trim: "#5c3824" },
  ];

  function doorOf(b) {
    const south = b.y < 22 || b.y >= 40;
    return {
      x: (b.x + b.w / 2) * TILE,
      y: south ? (b.y + b.h) * TILE + 12 : b.y * TILE - 10,
    };
  }

  function solidAt(px, py) {
    const tx = Math.floor(px / TILE);
    const ty = Math.floor(py / TILE);
    if (tx < 1 || ty < 1 || tx >= COLS - 1 || ty >= ROWS - 1) return true;
    if (BUILDINGS.some((b) => b.id !== "built" && tx >= b.x && tx < b.x + b.w && ty >= b.y && ty < b.y + b.h)) return true;
    const lot = BUILDINGS.find((b) => b.id === "built");
    if (root.__mapleBuilt && lot && tx >= lot.x && tx < lot.x + lot.w && ty >= lot.y && ty < lot.y + lot.h) return true;
    return false;
  }

  function nearestPlace(player) {
    let best = null;
    let bestDist = 48;
    BUILDINGS.forEach((b) => {
      const d = doorOf(b);
      const dist = Math.hypot(player.x - d.x, player.y - d.y);
      if (dist < bestDist) {
        bestDist = dist;
        best = b;
      }
    });
    return best;
  }

  function drawTree(ctx, x, y, s) {
    ctx.fillStyle = "#6b4226";
    ctx.fillRect(x + 13 * s, y + 22 * s, 6 * s, 12 * s);
    ctx.fillStyle = "#2c6b3c";
    ctx.beginPath();
    ctx.arc(x + 16 * s, y + 16 * s, 13 * s, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = "#3f8f52";
    ctx.beginPath();
    ctx.arc(x + 10 * s, y + 18 * s, 8 * s, 0, Math.PI * 2);
    ctx.arc(x + 22 * s, y + 17 * s, 7 * s, 0, Math.PI * 2);
    ctx.fill();
  }

  function drawBuilding(ctx, b, state) {
    const built = b.id === "built" && state.notices.includes("built-house");
    if (b.id === "built" && !built) {
      const x = b.x * TILE;
      const y = b.y * TILE;
      ctx.fillStyle = "#b7a078";
      ctx.fillRect(x, y + 28, b.w * TILE, b.h * TILE - 28);
      ctx.fillStyle = "#8d7350";
      for (let px = x + 10; px < x + b.w * TILE - 8; px += 28) ctx.fillRect(px, y + 18, 4, b.h * TILE - 22);
      ctx.strokeStyle = "#6d5738";
      ctx.lineWidth = 2;
      ctx.strokeRect(x + 6, y + 30, b.w * TILE - 12, b.h * TILE - 40);
      ctx.fillStyle = "#5c4a32";
      ctx.font = "bold 13px Trebuchet MS, sans-serif";
      ctx.textAlign = "center";
      ctx.fillText("Empty Lot", x + (b.w * TILE) / 2, y + 16);
      return;
    }
    const x = b.x * TILE;
    const y = b.y * TILE;
    const w = b.w * TILE;
    const h = b.h * TILE;
    ctx.fillStyle = "rgba(40, 50, 30, 0.22)";
    ctx.beginPath();
    ctx.ellipse(x + w / 2 + 6, y + h + 4, w / 2, 8, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = b.wall;
    ctx.fillRect(x, y + 34, w, h - 34);
    ctx.fillStyle = "rgba(90, 60, 30, 0.07)";
    for (let row = y + 46; row < y + h - 14; row += 12) ctx.fillRect(x + 4, row, w - 8, 2);
    ctx.fillStyle = b.trim;
    ctx.fillRect(x, y + h - 12, w, 12);
    ctx.fillStyle = "#efe6d4";
    ctx.fillRect(x - 6, y + h - 5, w + 12, 8);
    ctx.fillStyle = b.roof;
    ctx.beginPath();
    ctx.moveTo(x - 12, y + 40);
    ctx.lineTo(x + w / 2, y - 8);
    ctx.lineTo(x + w + 12, y + 40);
    ctx.closePath();
    ctx.fill();
    ctx.fillStyle = "rgba(255,255,255,0.16)";
    ctx.beginPath();
    ctx.moveTo(x + w / 2, y - 8);
    ctx.lineTo(x + w + 12, y + 40);
    ctx.lineTo(x + w / 2, y + 40);
    ctx.closePath();
    ctx.fill();
    ctx.fillStyle = b.trim;
    ctx.fillRect(x + w - 34, y + 2, 12, 28);
    if (b.kind === "school") {
      ctx.fillStyle = "#d9d0c1";
      ctx.fillRect(x + w / 2 - 2, y - 16, 3, 22);
      ctx.fillStyle = "#c4533a";
      ctx.fillRect(x + w / 2 + 1, y - 16, 16, 10);
      ctx.fillStyle = "#6aa84f";
      ctx.fillRect(x + 8, y + h - 18, 18, 8);
    }
    if (b.id === "bank" || b.id === "broker" || b.id === "hall") {
      ctx.fillStyle = "#f4efe4";
      ctx.fillRect(x + 10, y + 36, 8, h - 50);
      ctx.fillRect(x + w - 18, y + 36, 8, h - 50);
    }
    if (b.id === "broker") {
      ctx.fillStyle = "#10283f";
      ctx.fillRect(x + 16, y + 40, w - 32, 16);
      ctx.fillStyle = "#7dffa0";
      ctx.font = "bold 10px Trebuchet MS, sans-serif";
      ctx.textAlign = "center";
      ctx.fillText("QUOTES", x + w / 2, y + 52);
    }
    if (b.id === "lotdev") {
      ctx.fillStyle = "#c9843a";
      ctx.fillRect(x + w - 36, y + h - 28, 22, 8);
      ctx.fillRect(x + w - 30, y + h - 36, 10, 8);
    }
    const southDoor = b.y < 22 || b.y >= 40;
    const windowY = southDoor ? y + 52 : y + 58;
    for (let wx = x + 16; wx < x + w - 24; wx += 32) {
      if (Math.abs(wx + 8 - (x + w / 2)) < 18) continue;
      ctx.fillStyle = "#6f97a8";
      ctx.fillRect(wx - 2, windowY, 20, 20);
      ctx.fillStyle = "#e7f6fc";
      ctx.fillRect(wx, windowY + 2, 16, 16);
      ctx.fillStyle = "rgba(255,255,255,0.55)";
      ctx.fillRect(wx + 2, windowY + 4, 5, 8);
    }
    const doorY = southDoor ? y + h - 36 : y + 42;
    ctx.fillStyle = "#5c3b28";
    ctx.fillRect(x + w / 2 - 11, doorY, 22, 34);
    ctx.fillStyle = "#f2c14e";
    ctx.fillRect(x + w / 2 + 4, doorY + 16, 3, 3);
    ctx.fillStyle = "#d9d0c1";
    ctx.fillRect(x + w / 2 - 16, southDoor ? y + h - 2 : y + 36, 32, 7);
    if (b.kind === "shop") {
      ctx.fillStyle = b.roof;
      ctx.fillRect(x + 8, y + 44, w - 16, 12);
      ctx.fillStyle = "#fff8ee";
      for (let ax = x + 10; ax < x + w - 14; ax += 16) ctx.fillRect(ax, y + 44, 8, 12);
    }
    if (b.kind === "home") {
      ctx.fillStyle = "#3f7d45";
      ctx.fillRect(x + 6, y + h - 16, 16, 6);
      ctx.fillStyle = "#e07a5f";
      ctx.fillRect(x + 10, y + h - 20, 4, 4);
    }
    const home = root.MapleSim.housingOf(state);
    const label = b.id === "built" ? "Your House" : b.name;
    ctx.font = "bold 13px Trebuchet MS, sans-serif";
    ctx.textAlign = "center";
    ctx.lineWidth = 4;
    ctx.strokeStyle = "rgba(255,248,238,0.94)";
    ctx.strokeText(label, x + w / 2, y + 18);
    ctx.fillStyle = "#1d2a24";
    ctx.fillText(label, x + w / 2, y + 18);
    if (b.sale && state.stage === "adult" && (!home || home.building !== b.id)) {
      ctx.fillStyle = b.sale === "sale" ? "#9b2c2c" : "#1f4e79";
      ctx.fillRect(x + 8, y + 48, 52, 14);
      ctx.fillStyle = "white";
      ctx.font = "bold 10px Trebuchet MS, sans-serif";
      ctx.fillText(b.sale === "sale" ? "FOR SALE" : "FOR RENT", x + 34, y + 59);
    }
    if (home && home.building === b.id) {
      ctx.fillStyle = "#c45c26";
      ctx.fillRect(x + w - 16, y + 34, 4, 24);
      ctx.beginPath();
      ctx.moveTo(x + w - 12, y + 34);
      ctx.lineTo(x + w + 10, y + 42);
      ctx.lineTo(x + w - 12, y + 50);
      ctx.fill();
    }
  }

  function drawPlayer(ctx, player, state) {
    const bob = Math.sin(player.step) * (player.moving ? 1.4 : 0);
    const child = state.stage === "child";
    const h = child ? 16 : 20;
    ctx.fillStyle = "rgba(30, 40, 20, 0.25)";
    ctx.beginPath();
    ctx.ellipse(player.x, player.y + h + 6, 10, 4, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = "#31485c";
    ctx.fillRect(player.x - 6, player.y + h - 3 + bob, 5, child ? 5 : 7);
    ctx.fillRect(player.x + 1, player.y + h - 3 + bob, 5, child ? 5 : 7);
    ctx.fillStyle = state.stage === "adult" ? "#2f6b4f" : state.stage === "teen" ? "#3d6f8f" : "#d08a2f";
    ctx.fillRect(player.x - 7, player.y - 2 + bob, 14, h);
    ctx.fillStyle = "#f0c7a0";
    ctx.fillRect(player.x - 10, player.y + 2 + bob, 3, child ? 6 : 8);
    ctx.fillRect(player.x + 7, player.y + 2 + bob, 3, child ? 6 : 8);
    if (child) {
      ctx.fillStyle = "#8a4b2f";
      ctx.fillRect(player.x + 6, player.y + bob, 5, 8);
    }
    ctx.fillStyle = "#f0c7a0";
    ctx.beginPath();
    ctx.arc(player.x, player.y - 9 + bob, child ? 6 : 7, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = "#3b2a22";
    ctx.fillRect(player.x - 6, player.y - 16 + bob, 12, 5);
    ctx.fillStyle = "#1d2a24";
    const look = player.facing === "left" ? -2 : player.facing === "right" ? 2 : 0;
    ctx.fillRect(player.x - 3 + look, player.y - 10 + bob, 2, 2);
    ctx.fillRect(player.x + 2 + look, player.y - 10 + bob, 2, 2);
  }

  function drawWorld(ctx, cam, state, player, time) {
    root.__mapleBuilt = state.notices.includes("built-house");
    ctx.save();
    ctx.translate(-cam.x, -cam.y);
    for (let y = 0; y < ROWS; y++) {
      for (let x = 0; x < COLS; x++) {
        const shade = (x * 13 + y * 7) % 5;
        ctx.fillStyle = shade === 0 ? "#6eaa5c" : shade === 1 ? "#78b566" : "#73b062";
        ctx.fillRect(x * TILE, y * TILE, TILE, TILE);
      }
    }
    ctx.fillStyle = "#cfc6b6";
    ctx.fillRect(0, 21 * TILE, COLS * TILE, 4 * TILE);
    ctx.fillRect(0, 37 * TILE, COLS * TILE, 3 * TILE);
    ctx.fillRect(36 * TILE, 0, 4 * TILE, ROWS * TILE);
    ctx.fillStyle = "#b7ae9e";
    for (let x = 0; x < COLS * TILE; x += 16) {
      ctx.fillRect(x, 21 * TILE, 1, 8);
      ctx.fillRect(x, 39 * TILE, 1, 8);
    }
    ctx.fillStyle = "#5f646c";
    ctx.fillRect(0, 22 * TILE, COLS * TILE, 2 * TILE);
    ctx.fillRect(0, 38 * TILE, COLS * TILE, TILE);
    ctx.fillRect(37 * TILE, 0, 2 * TILE, ROWS * TILE);
    ctx.strokeStyle = "#f2e6a8";
    ctx.setLineDash([14, 12]);
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(0, 23 * TILE);
    ctx.lineTo(COLS * TILE, 23 * TILE);
    ctx.moveTo(38 * TILE, 0);
    ctx.lineTo(38 * TILE, ROWS * TILE);
    ctx.stroke();
    ctx.setLineDash([]);

    ctx.fillStyle = "#5ea0c4";
    ctx.beginPath();
    ctx.ellipse(58 * TILE, 46 * TILE, 120, 54, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = "#8ec4dc";
    ctx.beginPath();
    ctx.ellipse(56 * TILE, 45.4 * TILE, 40, 16, 0, 0, Math.PI * 2);
    ctx.fill();

    const trees = [[14, 11], [34, 12], [52, 12], [66, 12], [12, 26], [34, 27], [50, 27], [70, 20], [40, 34], [18, 40], [34, 44], [70, 34], [8, 36], [48, 44]];
    trees.forEach(([x, y]) => drawTree(ctx, x * TILE, y * TILE, 1));

    ctx.fillStyle = "#efe2c4";
    ctx.beginPath();
    ctx.arc(38 * TILE, 23 * TILE, 22, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = "#2f6b4f";
    ctx.font = "bold 12px Trebuchet MS, sans-serif";
    ctx.textAlign = "center";
    ctx.fillText("Square", 38 * TILE, 23 * TILE + 4);

    BUILDINGS.forEach((b) => drawBuilding(ctx, b, state));
    drawPlayer(ctx, player, state);
    ctx.restore();

    ctx.save();
    ctx.setTransform(1, 0, 0, 1, 0, 0);
    ctx.fillStyle = "rgba(255, 236, 190, " + (0.03 + Math.sin(time / 4000) * 0.015) + ")";
    ctx.fillRect(0, 0, ctx.canvas.width, ctx.canvas.height);
    drawMinimap(ctx, state, player);
    ctx.restore();
  }

  function drawMinimap(ctx, state, player) {
    const w = 132;
    const h = 88;
    const x = 10;
    const y = ctx.canvas.height - h - 10;
    ctx.fillStyle = "rgba(255,248,238,0.9)";
    ctx.fillRect(x, y, w, h);
    ctx.strokeStyle = "#e4d3b8";
    ctx.strokeRect(x, y, w, h);
    BUILDINGS.forEach((b) => {
      ctx.fillStyle = b.kind === "school" ? "#3d6d8c" : b.id === "broker" ? "#1f4e79" : "#c45c26";
      ctx.fillRect(x + (b.x / COLS) * w, y + (b.y / ROWS) * h, 4, 4);
    });
    ctx.fillStyle = "#1d2a24";
    ctx.beginPath();
    ctx.arc(x + (player.x / (COLS * TILE)) * w, y + (player.y / (ROWS * TILE)) * h, 3, 0, Math.PI * 2);
    ctx.fill();
  }

  const ZOOM = 1.05;

  function cameraFor(player, viewW, viewH) {
    const worldW = COLS * TILE;
    const worldH = ROWS * TILE;
    const seenW = viewW / ZOOM;
    const seenH = viewH / ZOOM;
    return {
      x: Math.max(0, Math.min(Math.max(0, worldW - seenW), player.x - seenW / 2)),
      y: Math.max(0, Math.min(Math.max(0, worldH - seenH), player.y - seenH / 2)),
      zoom: ZOOM,
    };
  }

  const family = BUILDINGS.find((b) => b.id === "family");
  const spawnDoor = doorOf(family);

  root.MapleTown = {
    TILE, COLS, ROWS, BUILDINGS, doorOf, solidAt, nearestPlace, drawWorld, cameraFor,
    spawn: { x: spawnDoor.x, y: spawnDoor.y + 6 },
  };
})(typeof window !== "undefined" ? window : globalThis);
