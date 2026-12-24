(function (root) {
  const TILE = 32;
  const COLS = 132;
  const ROWS = 88;

  const BUILDINGS = [
    { id: "elementary", name: "Maple Elementary", x: 4, y: 4, w: 12, h: 7, kind: "school", door: "south", wall: "#f4e1b5", roof: "#c4533a", trim: "#7a3324" },
    { id: "highschool", name: "Maple High", x: 22, y: 4, w: 12, h: 7, kind: "school", door: "south", wall: "#efe6d2", roof: "#3d6d8c", trim: "#24485c" },
    { id: "housing", name: "Housing Office", x: 62, y: 5, w: 10, h: 6, kind: "civic", door: "south", wall: "#f7efe2", roof: "#6b4c7a", trim: "#3f2c49" },
    { id: "bank", name: "Maple Bank", x: 78, y: 5, w: 9, h: 6, kind: "civic", door: "south", wall: "#f8f4ea", roof: "#2f6b4f", trim: "#1e4634" },
    { id: "broker", name: "Maple Brokerage", x: 108, y: 5, w: 8, h: 6, kind: "civic", door: "south", wall: "#e7eef6", roof: "#1f4e79", trim: "#163652" },
    { id: "hall", name: "Town Hall", x: 62, y: 26, w: 9, h: 6, kind: "civic", door: "south", wall: "#f4ead7", roof: "#7a5a3a", trim: "#4a3422" },
    { id: "jobs", name: "Job Board", x: 78, y: 26, w: 8, h: 6, kind: "civic", door: "south", wall: "#fff4dc", roof: "#c47a2c", trim: "#7a4b12" },
    { id: "travel", name: "Travel Desk", x: 87, y: 26, w: 8, h: 6, kind: "shop", door: "south", wall: "#e8f0ea", roof: "#2f6b4f", trim: "#1e4634" },
    { id: "transit", name: "Transit Stop", x: 108, y: 26, w: 10, h: 6, kind: "shop", door: "south", wall: "#e6eaee", roof: "#4a5560", trim: "#2b333a" },
    { id: "family", name: "Family House", x: 6, y: 48, w: 8, h: 6, kind: "home", door: "north", wall: "#f3d2a8", roof: "#b5523a", trim: "#6a341f" },
    { id: "cottage", name: "Garden Cottage", x: 22, y: 48, w: 8, h: 6, kind: "home", door: "north", wall: "#f7e2c4", roof: "#c9843a", trim: "#6a4520", sale: "rent" },
    { id: "oak", name: "Oak House", x: 38, y: 48, w: 8, h: 6, kind: "home", door: "north", wall: "#f6ead4", roof: "#3e6b4f", trim: "#1e4634", sale: "sale" },
    { id: "clinic", name: "Health Desk", x: 62, y: 48, w: 8, h: 6, kind: "civic", door: "north", wall: "#fff6ea", roof: "#c45c26", trim: "#8a3d18" },
    { id: "market", name: "Corner Market", x: 76, y: 48, w: 9, h: 6, kind: "shop", door: "north", wall: "#fde8e4", roof: "#b23b3b", trim: "#6e2222" },
    { id: "cafe", name: "Sunny Cafe", x: 104, y: 48, w: 8, h: 6, kind: "shop", door: "north", wall: "#fff1d2", roof: "#d08a2f", trim: "#7a4b12" },
    { id: "office", name: "Town Office", x: 118, y: 48, w: 8, h: 6, kind: "civic", door: "north", wall: "#e7efe4", roof: "#3f5c4a", trim: "#24382c" },
    { id: "lotdev", name: "Builder Yard", x: 8, y: 74, w: 11, h: 6, kind: "yard", door: "north", wall: "#efe0c4", roof: "#8a6232", trim: "#5a3d1c" },
    { id: "built", name: "Empty Lot", x: 26, y: 74, w: 10, h: 6, kind: "lot", door: "north", wall: "#d7c4a4", roof: "#8d5a3b", trim: "#5c3824" },
  ];

  function doorOf(b) {
    const south = b.door !== "north";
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

  function hash(x, y) {
    return Math.abs((x * 73 + y * 149) % 97);
  }

  function drawTree(ctx, x, y, s, pine) {
    ctx.fillStyle = "rgba(30, 50, 20, 0.18)";
    ctx.beginPath();
    ctx.ellipse(x + 16 * s, y + 34 * s, 12 * s, 4 * s, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = "#6a4328";
    ctx.fillRect(x + 13 * s, y + 20 * s, 6 * s, 14 * s);
    if (pine) {
      ctx.fillStyle = "#1f5a38";
      ctx.beginPath();
      ctx.moveTo(x + 16 * s, y + 2 * s);
      ctx.lineTo(x + 28 * s, y + 22 * s);
      ctx.lineTo(x + 4 * s, y + 22 * s);
      ctx.closePath();
      ctx.fill();
      ctx.fillStyle = "#2f7a4a";
      ctx.beginPath();
      ctx.moveTo(x + 16 * s, y + 8 * s);
      ctx.lineTo(x + 26 * s, y + 26 * s);
      ctx.lineTo(x + 6 * s, y + 26 * s);
      ctx.closePath();
      ctx.fill();
      return;
    }
    ctx.fillStyle = "#245c34";
    ctx.beginPath();
    ctx.arc(x + 16 * s, y + 15 * s, 14 * s, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = "#3d8a52";
    ctx.beginPath();
    ctx.arc(x + 9 * s, y + 18 * s, 8 * s, 0, Math.PI * 2);
    ctx.arc(x + 23 * s, y + 17 * s, 8 * s, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = "#6fbf78";
    ctx.beginPath();
    ctx.arc(x + 13 * s, y + 11 * s, 4 * s, 0, Math.PI * 2);
    ctx.fill();
  }

  function drawBush(ctx, x, y) {
    ctx.fillStyle = "#2f6d3c";
    ctx.beginPath();
    ctx.arc(x, y, 8, 0, Math.PI * 2);
    ctx.arc(x + 8, y + 2, 6, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = "#d45b6a";
    ctx.fillRect(x + 2, y - 2, 3, 3);
  }

  function drawLamp(ctx, x, y) {
    ctx.fillStyle = "#3d434c";
    ctx.fillRect(x, y - 28, 3, 30);
    ctx.fillStyle = "#f2d27a";
    ctx.beginPath();
    ctx.arc(x + 1.5, y - 30, 5, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = "rgba(242, 210, 122, 0.18)";
    ctx.beginPath();
    ctx.arc(x + 1.5, y - 18, 14, 0, Math.PI * 2);
    ctx.fill();
  }

  function drawBench(ctx, x, y) {
    ctx.fillStyle = "#8a5a32";
    ctx.fillRect(x, y, 28, 4);
    ctx.fillRect(x, y - 8, 28, 3);
    ctx.fillStyle = "#5c3b22";
    ctx.fillRect(x + 2, y + 4, 3, 6);
    ctx.fillRect(x + 23, y + 4, 3, 6);
  }

  function windowPane(ctx, x, y, w, h) {
    ctx.fillStyle = "#5d7f90";
    ctx.fillRect(x - 2, y - 2, w + 4, h + 4);
    ctx.fillStyle = "#d7eef8";
    ctx.fillRect(x, y, w, h);
    ctx.fillStyle = "rgba(255,255,255,0.7)";
    ctx.fillRect(x + 2, y + 2, Math.max(3, w / 3), h - 5);
    ctx.strokeStyle = "#6f97a8";
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.moveTo(x + w / 2, y);
    ctx.lineTo(x + w / 2, y + h);
    ctx.moveTo(x, y + h / 2);
    ctx.lineTo(x + w, y + h / 2);
    ctx.stroke();
  }

  function signBoard(ctx, text, x, y, fill) {
    ctx.font = "bold 11px Trebuchet MS, sans-serif";
    const width = Math.max(54, ctx.measureText(text).width + 14);
    ctx.fillStyle = "#3a2a1c";
    ctx.fillRect(x - width / 2 + 2, y + 2, width, 16);
    ctx.fillStyle = fill;
    ctx.fillRect(x - width / 2, y, width, 16);
    ctx.fillStyle = "#fff8ee";
    ctx.textAlign = "center";
    ctx.fillText(text, x, y + 12);
  }

  function drawDoor(ctx, x, y, trim) {
    ctx.fillStyle = trim;
    ctx.fillRect(x - 13, y - 2, 26, 36);
    ctx.fillStyle = "#5a3824";
    ctx.fillRect(x - 10, y, 20, 32);
    ctx.fillStyle = "#f2c14e";
    ctx.fillRect(x + 4, y + 15, 3, 3);
  }

  function drawEmptyLot(ctx, b) {
    const x = b.x * TILE;
    const y = b.y * TILE;
    const w = b.w * TILE;
    const h = b.h * TILE;
    ctx.fillStyle = "#c4a46e";
    ctx.fillRect(x, y + 18, w, h - 18);
    ctx.fillStyle = "#a7844e";
    for (let i = 0; i < 18; i++) ctx.fillRect(x + 12 + (i * 17) % (w - 24), y + 36 + (i * 13) % (h - 52), 8, 4);
    ctx.strokeStyle = "#7a5a32";
    ctx.lineWidth = 2;
    ctx.strokeRect(x + 8, y + 28, w - 16, h - 40);
    ctx.fillStyle = "#8a6232";
    for (let px = x + 14; px < x + w - 10; px += 26) ctx.fillRect(px, y + 16, 4, h - 22);
    signBoard(ctx, "Empty Lot", x + w / 2, y + 8, "#6d5738");
  }

  function drawBuilding(ctx, b, state) {
    const built = b.id === "built" && state.notices.includes("built-house");
    if (b.id === "built" && !built) {
      drawEmptyLot(ctx, b);
      return;
    }
    const x = b.x * TILE;
    const y = b.y * TILE;
    const w = b.w * TILE;
    const h = b.h * TILE;
    const south = b.door !== "north";
    const wallTop = y + (b.kind === "home" ? 46 : 40);
    const doorX = x + w / 2;
    const doorY = south ? y + h - 34 : wallTop + 8;

    ctx.fillStyle = "rgba(40, 50, 30, 0.2)";
    ctx.beginPath();
    ctx.ellipse(x + w / 2 + 8, y + h + 6, w / 2 - 4, 9, 0, 0, Math.PI * 2);
    ctx.fill();

    if (b.kind === "yard") {
      ctx.fillStyle = "#d8c39a";
      ctx.fillRect(x, y + 36, w, h - 36);
      ctx.fillStyle = b.wall;
      ctx.fillRect(x + 18, y + 48, w - 70, h - 58);
      ctx.fillStyle = b.roof;
      ctx.fillRect(x + 10, y + 34, w - 54, 16);
      ctx.fillStyle = "#c9843a";
      ctx.fillRect(x + w - 58, y + h - 42, 36, 10);
      ctx.fillRect(x + w - 50, y + h - 54, 12, 12);
      ctx.fillStyle = "#8a6232";
      ctx.fillRect(x + w - 46, y + h - 70, 28, 8);
      windowPane(ctx, x + 36, y + 62, 16, 16);
      drawDoor(ctx, doorX - 16, south ? y + h - 36 : y + 52, b.trim);
      signBoard(ctx, "Builder Yard", x + w / 2, y + 14, b.trim);
      return;
    }

    ctx.fillStyle = b.wall;
    ctx.fillRect(x, wallTop, w, y + h - wallTop);
    if (b.id === "highschool" || b.id === "bank") {
      ctx.fillStyle = "rgba(140, 78, 48, 0.28)";
      for (let row = wallTop + 8; row < y + h - 8; row += 8) {
        for (let col = x + ((row / 8) % 2) * 8; col < x + w - 6; col += 16) ctx.fillRect(col, row, 10, 3);
      }
    } else {
      ctx.fillStyle = "rgba(90, 60, 30, 0.06)";
      for (let row = wallTop + 10; row < y + h - 12; row += 11) ctx.fillRect(x + 3, row, w - 6, 2);
    }

    ctx.fillStyle = b.trim;
    ctx.fillRect(x, y + h - 10, w, 10);
    ctx.fillStyle = "#efe4cf";
    ctx.fillRect(x - 4, y + h - 3, w + 8, 7);

    if (b.kind === "home") {
      ctx.fillStyle = b.roof;
      ctx.beginPath();
      ctx.moveTo(x - 8, wallTop + 4);
      ctx.lineTo(x + w * 0.42, y + 6);
      ctx.lineTo(x + w + 8, wallTop + 4);
      ctx.closePath();
      ctx.fill();
      ctx.fillStyle = "rgba(255,255,255,0.14)";
      ctx.beginPath();
      ctx.moveTo(x + w * 0.42, y + 6);
      ctx.lineTo(x + w + 8, wallTop + 4);
      ctx.lineTo(x + w * 0.42, wallTop + 4);
      ctx.fill();
      ctx.fillStyle = b.trim;
      ctx.fillRect(x + w - 36, y + 16, 10, 28);
      ctx.fillStyle = b.roof;
      ctx.fillRect(x + 10, wallTop - 2, 46, 16);
      ctx.fillStyle = "#f7f1e4";
      ctx.fillRect(x + 14, wallTop + 12, 38, 8);
    } else if (b.id === "elementary" || b.id === "hall") {
      ctx.fillStyle = b.roof;
      ctx.beginPath();
      ctx.moveTo(x - 12, wallTop + 8);
      ctx.lineTo(x + w / 2, y - 6);
      ctx.lineTo(x + w + 12, wallTop + 8);
      ctx.closePath();
      ctx.fill();
      ctx.fillStyle = "#f4efe4";
      ctx.fillRect(x + w / 2 - 18, y + 10, 36, 26);
      ctx.strokeStyle = b.trim;
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.arc(x + w / 2, y + 22, 9, 0, Math.PI * 2);
      ctx.stroke();
      ctx.beginPath();
      ctx.moveTo(x + w / 2, y + 22);
      ctx.lineTo(x + w / 2, y + 16);
      ctx.moveTo(x + w / 2, y + 22);
      ctx.lineTo(x + w / 2 + 5, y + 24);
      ctx.stroke();
    } else if (b.kind === "shop") {
      ctx.fillStyle = b.roof;
      ctx.fillRect(x - 6, y + 18, w + 12, 22);
      ctx.fillStyle = "#fff8ee";
      for (let ax = x; ax < x + w; ax += 16) ctx.fillRect(ax, y + 28, 8, 14);
    } else {
      ctx.fillStyle = b.roof;
      ctx.fillRect(x - 6, y + 16, w + 12, 26);
      ctx.fillStyle = "rgba(255,255,255,0.12)";
      ctx.fillRect(x - 6, y + 16, w + 12, 6);
    }

    if (b.id === "bank" || b.id === "hall" || b.id === "broker") {
      ctx.fillStyle = "#f7f2e8";
      ctx.fillRect(x + 12, wallTop + 6, 8, y + h - wallTop - 16);
      ctx.fillRect(x + w - 20, wallTop + 6, 8, y + h - wallTop - 16);
    }
    if (b.id === "clinic") {
      ctx.fillStyle = "#c4473a";
      ctx.fillRect(x + w / 2 - 4, wallTop + 8, 8, 22);
      ctx.fillRect(x + w / 2 - 11, wallTop + 15, 22, 8);
    }
    if (b.id === "broker") {
      ctx.fillStyle = "#10283f";
      ctx.fillRect(x + 24, wallTop + 8, w - 48, 16);
      ctx.fillStyle = "#7dffa0";
      ctx.font = "bold 10px Trebuchet MS, sans-serif";
      ctx.textAlign = "center";
      ctx.fillText("LIVE QUOTES", x + w / 2, wallTop + 20);
    }
    if (b.id === "jobs") {
      ctx.fillStyle = "#fffdf6";
      ctx.fillRect(x + 16, wallTop + 10, w - 32, 28);
      ctx.fillStyle = "#c47a2c";
      ctx.fillRect(x + 22, wallTop + 16, w - 44, 4);
      ctx.fillRect(x + 22, wallTop + 24, w - 52, 4);
    }
    if (b.id === "elementary") {
      ctx.fillStyle = "#d9d0c1";
      ctx.fillRect(x + w - 28, y - 8, 3, 24);
      ctx.fillStyle = "#c4533a";
      ctx.fillRect(x + w - 25, y - 8, 16, 10);
    }

    const winY = south ? wallTop + 16 : wallTop + 30;
    const step = b.kind === "home" ? 52 : 34;
    for (let wx = x + 16; wx < x + w - 30; wx += step) {
      if (Math.abs(wx + 8 - doorX) < 22) continue;
      windowPane(ctx, wx, winY, b.kind === "home" ? 20 : 16, b.kind === "home" ? 18 : 16);
    }
    if (b.id === "highschool") {
      for (let wx = x + 18; wx < x + w - 30; wx += 34) windowPane(ctx, wx, wallTop + 40, 14, 14);
    }
    if (!south) {
      ctx.fillStyle = "#d9d0c1";
      ctx.fillRect(doorX - 18, y + h - 2, 36, 8);
    }

    drawDoor(ctx, doorX, doorY, b.trim);
    if (b.kind === "home") {
      ctx.fillStyle = "#3f7d45";
      ctx.fillRect(x + 8, y + h - 18, 18, 7);
      ctx.fillStyle = "#e07a5f";
      ctx.fillRect(x + 12, y + h - 23, 4, 5);
      ctx.fillRect(x + 18, y + h - 22, 4, 4);
      ctx.fillStyle = "#d9c7a2";
      ctx.fillRect(doorX - 22, y + h - 2, 44, 8);
    }
    if (b.kind === "shop" && b.id === "cafe") {
      ctx.fillStyle = "#f4efe4";
      ctx.beginPath();
      ctx.arc(x + 22, y + h - 8, 8, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = "#6a4520";
      ctx.fillRect(x + 20, y + h - 4, 3, 8);
    }
    if (b.id === "market") {
      ctx.fillStyle = "#d4543c";
      ctx.fillRect(x + 8, y + h - 20, 10, 8);
      ctx.fillStyle = "#e0b14a";
      ctx.fillRect(x + 20, y + h - 20, 10, 8);
    }

    const label = b.id === "built" ? "Your House" : b.name;
    signBoard(ctx, label, x + w / 2, y + 2, b.trim);

    const home = root.MapleSim.housingOf(state);
    if (b.sale && state.stage === "adult" && (!home || home.building !== b.id)) {
      ctx.fillStyle = b.sale === "sale" ? "#9b2c2c" : "#1f4e79";
      ctx.fillRect(x + 8, wallTop + 8, 58, 16);
      ctx.fillStyle = "white";
      ctx.font = "bold 10px Trebuchet MS, sans-serif";
      ctx.textAlign = "center";
      ctx.fillText(b.sale === "sale" ? "FOR SALE" : "FOR RENT", x + 37, wallTop + 20);
    }
    if (home && home.building === b.id) {
      ctx.fillStyle = "#c45c26";
      ctx.fillRect(x + w - 18, wallTop + 4, 4, 22);
      ctx.beginPath();
      ctx.moveTo(x + w - 14, wallTop + 4);
      ctx.lineTo(x + w + 8, wallTop + 12);
      ctx.lineTo(x + w - 14, wallTop + 20);
      ctx.fill();
    }
  }

  function drawPlayer(ctx, player, state) {
    const bob = Math.sin(player.step) * (player.moving ? 1.6 : 0);
    const child = state.stage === "child";
    const teen = state.stage === "teen";
    const scale = child ? 1.15 : 1.35;
    const x = player.x;
    const y = player.y + bob;
    const shirt = state.stage === "adult" ? "#2f6b4f" : teen ? "#3d6f8f" : "#e09a3a";
    const stride = player.moving ? Math.sin(player.step) * 3 : 0;

    ctx.fillStyle = "rgba(20, 30, 16, 0.28)";
    ctx.beginPath();
    ctx.ellipse(x, player.y + 18 * scale, 11 * scale, 4, 0, 0, Math.PI * 2);
    ctx.fill();

    ctx.lineWidth = 2;
    ctx.strokeStyle = "#1d2a24";
    ctx.fillStyle = "#2c3d52";
    ctx.fillRect(x - 7 * scale, y + 8 * scale, 5 * scale, 10 * scale + stride);
    ctx.fillRect(x + 2 * scale, y + 8 * scale, 5 * scale, 10 * scale - stride);
    ctx.strokeRect(x - 7 * scale, y + 8 * scale, 5 * scale, 10 * scale);

    ctx.fillStyle = shirt;
    ctx.fillRect(x - 8 * scale, y - 4 * scale, 16 * scale, 14 * scale);
    ctx.strokeRect(x - 8 * scale, y - 4 * scale, 16 * scale, 14 * scale);
    ctx.fillStyle = "#f0c7a0";
    ctx.fillRect(x - 12 * scale, y - 1 * scale, 4 * scale, 8 * scale);
    ctx.fillRect(x + 8 * scale, y - 1 * scale, 4 * scale, 8 * scale);

    if (child) {
      ctx.fillStyle = "#8a4b2f";
      ctx.fillRect(x + 7 * scale, y - 2 * scale, 6 * scale, 9 * scale);
    }

    ctx.fillStyle = "#f3d2b0";
    ctx.beginPath();
    ctx.arc(x, y - 10 * scale, 8 * scale, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
    ctx.fillStyle = child ? "#5a3824" : "#3b2a22";
    ctx.beginPath();
    ctx.arc(x, y - 14 * scale, 8 * scale, Math.PI, 0);
    ctx.fill();
    const look = player.facing === "left" ? -2 : player.facing === "right" ? 2 : 0;
    ctx.fillStyle = "#1d2a24";
    ctx.fillRect(x - 4 + look, y - 11 * scale, 2, 3);
    ctx.fillRect(x + 2 + look, y - 11 * scale, 2, 3);
    ctx.strokeStyle = "#a15c45";
    ctx.beginPath();
    ctx.arc(x + look, y - 7 * scale, 2.2, 0.15, Math.PI - 0.15);
    ctx.stroke();
  }

  function drawGround(ctx) {
    for (let y = 0; y < ROWS; y++) {
      for (let x = 0; x < COLS; x++) {
        const n = hash(x, y);
        ctx.fillStyle = n % 7 === 0 ? "#6eaa58" : n % 7 === 1 ? "#73ae5c" : "#70ab59";
        ctx.fillRect(x * TILE, y * TILE, TILE, TILE);
        if (n % 9 === 0) {
          ctx.fillStyle = "rgba(90, 140, 70, 0.28)";
          ctx.beginPath();
          ctx.ellipse(x * TILE + 16, y * TILE + 16, 22, 14, 0, 0, Math.PI * 2);
          ctx.fill();
        }
        if (n % 11 === 0) {
          ctx.fillStyle = "#5d9a4c";
          ctx.fillRect(x * TILE + 8, y * TILE + 18, 2, 6);
          ctx.fillRect(x * TILE + 14, y * TILE + 16, 2, 8);
        }
        if (n % 17 === 0) {
          ctx.fillStyle = n % 2 ? "#e7c15a" : "#d9788a";
          ctx.fillRect(x * TILE + 20, y * TILE + 10, 3, 3);
        }
      }
    }

    ctx.fillStyle = "#d9cbb4";
    ctx.fillRect(0, 18 * TILE, COLS * TILE, 6 * TILE);
    ctx.fillRect(0, 38 * TILE, COLS * TILE, 6 * TILE);
    ctx.fillRect(0, 60 * TILE, COLS * TILE, 6 * TILE);
    ctx.fillRect(52 * TILE, 0, 6 * TILE, ROWS * TILE);
    ctx.fillRect(96 * TILE, 0, 6 * TILE, ROWS * TILE);
    ctx.fillStyle = "#c4b39a";
    for (let x = 0; x < COLS * TILE; x += 16) {
      ctx.fillRect(x, 18 * TILE + 6, 12, 8);
      ctx.fillRect(x + 8, 23 * TILE, 12, 8);
      ctx.fillRect(x, 38 * TILE + 6, 12, 8);
      ctx.fillRect(x + 8, 43 * TILE, 12, 8);
      ctx.fillRect(x, 60 * TILE + 6, 12, 8);
      ctx.fillRect(x + 8, 65 * TILE, 12, 8);
    }
    ctx.fillStyle = "#b7a48c";
    ctx.fillRect(0, 19.7 * TILE, COLS * TILE, 4);
    ctx.fillRect(0, 38.15 * TILE, COLS * TILE, 4);
    ctx.fillRect(0, 61.7 * TILE, COLS * TILE, 4);
    ctx.fillRect(0, 60.15 * TILE, COLS * TILE, 4);

    ctx.fillStyle = "#4e545c";
    ctx.fillRect(0, 20 * TILE, COLS * TILE, 2 * TILE);
    ctx.fillRect(0, 40 * TILE, COLS * TILE, 2 * TILE);
    ctx.fillRect(0, 62 * TILE, COLS * TILE, 2 * TILE);
    ctx.fillRect(54 * TILE, 0, 2 * TILE, ROWS * TILE);
    ctx.fillRect(98 * TILE, 0, 2 * TILE, ROWS * TILE);
    ctx.fillStyle = "rgba(255,255,255,0.05)";
    for (let x = 0; x < COLS * TILE; x += 28) {
      ctx.fillRect(x, 20.4 * TILE, 16, 3);
      ctx.fillRect(x, 40.4 * TILE, 16, 3);
      ctx.fillRect(x, 62.4 * TILE, 16, 3);
    }

    ctx.strokeStyle = "#f0e2a0";
    ctx.setLineDash([16, 14]);
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.moveTo(0, 21 * TILE);
    ctx.lineTo(COLS * TILE, 21 * TILE);
    ctx.moveTo(0, 41 * TILE);
    ctx.lineTo(COLS * TILE, 41 * TILE);
    ctx.moveTo(0, 63 * TILE);
    ctx.lineTo(COLS * TILE, 63 * TILE);
    ctx.moveTo(55 * TILE, 0);
    ctx.lineTo(55 * TILE, ROWS * TILE);
    ctx.moveTo(99 * TILE, 0);
    ctx.lineTo(99 * TILE, ROWS * TILE);
    ctx.stroke();
    ctx.setLineDash([]);

    ctx.fillStyle = "#efe6d2";
    for (let i = 0; i < 6; i++) {
      ctx.fillRect(53.2 * TILE, 19.2 * TILE + i * 8, 28, 4);
      ctx.fillRect(97.2 * TILE, 19.2 * TILE + i * 8, 28, 4);
      ctx.fillRect(53.2 * TILE, 39.2 * TILE + i * 8, 28, 4);
      ctx.fillRect(97.2 * TILE, 39.2 * TILE + i * 8, 28, 4);
      ctx.fillRect(53.2 * TILE, 61.2 * TILE + i * 8, 28, 4);
      ctx.fillRect(97.2 * TILE, 61.2 * TILE + i * 8, 28, 4);
    }
  }

  function drawWorld(ctx, cam, state, player, time) {
    root.__mapleBuilt = state.notices.includes("built-house");
    ctx.save();
    ctx.translate(-cam.x, -cam.y);
    drawGround(ctx);

    ctx.fillStyle = "#d7c7a4";
    ctx.beginPath();
    ctx.ellipse(92 * TILE, 76 * TILE, 150, 70, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = "#4f93b5";
    ctx.beginPath();
    ctx.ellipse(92 * TILE, 76 * TILE, 136, 60, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = "#7eb7d2";
    ctx.beginPath();
    ctx.ellipse(90 * TILE, 75.3 * TILE, 48, 18, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = "#6f8f45";
    ctx.fillRect(88 * TILE, 74.2 * TILE, 4, 16);
    ctx.fillRect(96 * TILE, 77 * TILE, 4, 14);

    const trees = [
      [18, 13, 1.15, false], [36, 13, 1, true], [48, 12, 1.2, false], [70, 13, 0.9, true],
      [90, 13, 1.05, false], [120, 13, 1.15, true], [2, 14, 1.1, false], [18, 34, 1, true],
      [36, 34, 1.15, false], [48, 35, 1, false], [70, 34, 1.1, true], [88, 35, 1, false],
      [120, 34, 1.2, false], [18, 56, 1, false], [36, 56, 1.15, true], [48, 57, 1, false],
      [70, 56, 1.1, true], [88, 57, 1, false], [120, 56, 1.05, true], [42, 70, 1.2, false],
      [58, 72, 1, true], [74, 74, 1.15, false], [118, 76, 1, true], [4, 70, 0.95, false],
      [124, 14, 1, false], [48, 8, 1.05, true],
    ];
    trees.forEach(([x, y, s, pine]) => drawTree(ctx, x * TILE, y * TILE, s, pine));
    ctx.fillStyle = "#c9843a";
    ctx.fillRect(17 * TILE, 13.2 * TILE, 4, 28);
    ctx.fillRect(18.4 * TILE, 13.2 * TILE, 4, 28);
    ctx.fillStyle = "#5c3b22";
    ctx.fillRect(16.7 * TILE, 13.1 * TILE, 64, 4);
    ctx.strokeStyle = "#efe6d2";
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(17.2 * TILE, 13.3 * TILE);
    ctx.lineTo(17.2 * TILE, 14.1 * TILE);
    ctx.moveTo(18.5 * TILE, 13.3 * TILE);
    ctx.lineTo(18.5 * TILE, 14.1 * TILE);
    ctx.stroke();
    ctx.fillStyle = "#3d6d8c";
    ctx.fillRect(17.05 * TILE, 14.1 * TILE, 10, 4);
    ctx.fillRect(18.35 * TILE, 14.1 * TILE, 10, 4);
    [[16, 16], [38, 16], [70, 17], [90, 17], [16, 36], [38, 36], [70, 36], [120, 36], [16, 46], [48, 46], [70, 46], [120, 46], [42, 68], [60, 68]].forEach(([x, y]) => {
      drawBush(ctx, x * TILE, y * TILE);
    });

    [8, 24, 40, 66, 82, 110, 124].forEach((tx) => {
      drawLamp(ctx, tx * TILE, 19.4 * TILE);
      drawLamp(ctx, tx * TILE + 10, 39.2 * TILE);
      drawLamp(ctx, tx * TILE, 61.4 * TILE);
    });
    drawBench(ctx, 50 * TILE, 19.2 * TILE);
    drawBench(ctx, 58 * TILE, 38.4 * TILE);

    ctx.fillStyle = "#efe2c4";
    ctx.beginPath();
    ctx.arc(55 * TILE, 41 * TILE, 26, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = "#cbb892";
    ctx.lineWidth = 3;
    ctx.stroke();
    ctx.fillStyle = "#6fbf78";
    ctx.beginPath();
    ctx.arc(55 * TILE, 41 * TILE, 8, 0, Math.PI * 2);
    ctx.fill();
    signBoard(ctx, "Town Square", 55 * TILE, 41 * TILE + 16, "#2f6b4f");

    BUILDINGS.forEach((b) => drawBuilding(ctx, b, state));
    drawPlayer(ctx, player, state);
    ctx.restore();

    ctx.save();
    ctx.setTransform(1, 0, 0, 1, 0, 0);
    ctx.fillStyle = "rgba(255, 236, 190, " + (0.025 + Math.sin(time / 4000) * 0.012) + ")";
    ctx.fillRect(0, 0, ctx.canvas.width, ctx.canvas.height);
    drawMinimap(ctx, state, player);
    ctx.restore();
  }

  function drawMinimap(ctx, state, player) {
    const w = 148;
    const h = 98;
    const x = 10;
    const y = ctx.canvas.height - h - 10;
    ctx.fillStyle = "rgba(255,248,238,0.92)";
    ctx.fillRect(x, y, w, h);
    ctx.strokeStyle = "#e4d3b8";
    ctx.strokeRect(x, y, w, h);
    ctx.fillStyle = "#8d939c";
    ctx.fillRect(x, y + (20 / ROWS) * h, w, 3);
    ctx.fillRect(x, y + (40 / ROWS) * h, w, 3);
    ctx.fillRect(x, y + (62 / ROWS) * h, w, 2);
    ctx.fillRect(x + (54 / COLS) * w, y, 3, h);
    ctx.fillRect(x + (98 / COLS) * w, y, 3, h);
    BUILDINGS.forEach((b) => {
      ctx.fillStyle = b.kind === "school" ? "#3d6d8c" : b.kind === "home" ? "#c47a2c" : b.id === "broker" ? "#1f4e79" : "#2f6b4f";
      ctx.fillRect(x + (b.x / COLS) * w, y + (b.y / ROWS) * h, Math.max(5, (b.w / COLS) * w), Math.max(4, (b.h / ROWS) * h));
    });
    ctx.fillStyle = "#c45c26";
    ctx.beginPath();
    ctx.arc(x + (player.x / (COLS * TILE)) * w, y + (player.y / (ROWS * TILE)) * h, 3.5, 0, Math.PI * 2);
    ctx.fill();
  }

  const ZOOM = 1.18;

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
