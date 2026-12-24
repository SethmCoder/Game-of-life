(function (root) {
  const TILE = 32;
  const COLS = 42;
  const ROWS = 28;

  const BUILDINGS = [
    { id: "school", name: "Maple School", x: 2, y: 2, w: 8, h: 5, roof: "#3d6f8f", wall: "#f3e6c8", door: "#6b4226" },
    { id: "bank", name: "Maple Bank", x: 13, y: 2, w: 6, h: 5, roof: "#2f6b4f", wall: "#f7f1e4", door: "#1e4634" },
    { id: "clinic", name: "Health Desk", x: 22, y: 2, w: 6, h: 5, roof: "#c45c26", wall: "#fff6ea", door: "#8a3d18" },
    { id: "hall", name: "Town Hall", x: 31, y: 2, w: 8, h: 5, roof: "#6b4c7a", wall: "#f4ead7", door: "#3f2c49" },
    { id: "family", name: "Family House", x: 2, y: 8, w: 6, h: 4, roof: "#b5523a", wall: "#f6d7b0", door: "#6a341f" },
    { id: "room", name: "Rented Room", x: 10, y: 8, w: 5, h: 4, roof: "#c9843a", wall: "#f8e7c9", door: "#6a4520" },
    { id: "hostel", name: "Corner Hostel", x: 27, y: 8, w: 6, h: 4, roof: "#4d6d8a", wall: "#e7eef4", door: "#2c4458" },
    { id: "office", name: "Town Office", x: 35, y: 8, w: 5, h: 4, roof: "#3f5c4a", wall: "#e7efe4", door: "#24382c" },
    { id: "studio", name: "Studio", x: 2, y: 18, w: 6, h: 4, roof: "#8d5a3b", wall: "#f3dcc0", door: "#5c3824" },
    { id: "apartment", name: "Oak Apartments", x: 10, y: 18, w: 7, h: 5, roof: "#3e5f73", wall: "#e8eef2", door: "#243844" },
    { id: "house", name: "Willow House", x: 19, y: 18, w: 6, h: 4, roof: "#2f6b4f", wall: "#f7efe0", door: "#1e4634" },
    { id: "cafe", name: "Sunny Cafe", x: 27, y: 18, w: 6, h: 4, roof: "#d08a2f", wall: "#fff1d2", door: "#7a4b12" },
    { id: "market", name: "Corner Market", x: 35, y: 18, w: 5, h: 5, roof: "#b23b3b", wall: "#fde8e4", door: "#6e2222" },
    { id: "lot", name: "Transit & Motors", x: 27, y: 24, w: 13, h: 3, roof: "#4a5560", wall: "#e6eaee", door: "#2b333a" },
  ];

  function doorOf(b) {
    return {
      x: (b.x + b.w / 2) * TILE,
      y: (b.y + b.h) * TILE + 10,
    };
  }

  function solidAt(px, py) {
    const tx = Math.floor(px / TILE);
    const ty = Math.floor(py / TILE);
    if (tx < 1 || ty < 1 || tx >= COLS - 1 || ty >= ROWS - 1) return true;
    return BUILDINGS.some((b) => tx >= b.x && tx < b.x + b.w && ty >= b.y && ty < b.y + b.h);
  }

  function nearestPlace(player) {
    let best = null;
    let bestDist = 46;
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

  function drawTree(ctx, x, y) {
    ctx.fillStyle = "#6b4226";
    ctx.fillRect(x + 12, y + 18, 8, 12);
    ctx.fillStyle = "#2f7a45";
    ctx.beginPath();
    ctx.arc(x + 16, y + 14, 13, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = "#3f9456";
    ctx.beginPath();
    ctx.arc(x + 10, y + 16, 8, 0, Math.PI * 2);
    ctx.fill();
  }

  function drawBuilding(ctx, b, state) {
    const x = b.x * TILE;
    const y = b.y * TILE;
    const w = b.w * TILE;
    const h = b.h * TILE;
    ctx.fillStyle = "rgba(40, 50, 30, 0.18)";
    ctx.fillRect(x + 6, y + h - 4, w, 10);
    ctx.fillStyle = b.wall;
    ctx.fillRect(x, y + 16, w, h - 16);
    ctx.fillStyle = b.roof;
    ctx.beginPath();
    ctx.moveTo(x - 6, y + 22);
    ctx.lineTo(x + w / 2, y - 8);
    ctx.lineTo(x + w + 6, y + 22);
    ctx.closePath();
    ctx.fill();
    ctx.fillStyle = "#d7ecf7";
    for (let wx = x + 10; wx < x + w - 16; wx += 22) {
      ctx.fillRect(wx, y + 32, 12, 12);
    }
    ctx.fillStyle = b.door;
    ctx.fillRect(x + w / 2 - 8, y + h - 22, 16, 22);
    ctx.fillStyle = "#f2c14e";
    ctx.fillRect(x + w / 2 + 3, y + h - 12, 3, 3);

    const home = root.MapleSim.housingOf(state);
    const isHome = home && home.building === b.id;
    ctx.font = "bold 13px Trebuchet MS, sans-serif";
    ctx.textAlign = "center";
    ctx.lineWidth = 4;
    ctx.strokeStyle = "rgba(255,248,238,0.92)";
    ctx.strokeText(b.name, x + w / 2, y + 48);
    ctx.fillStyle = "#1d2a24";
    ctx.fillText(b.name, x + w / 2, y + 48);
    if (isHome) {
      ctx.fillStyle = "#c45c26";
      ctx.fillRect(x + w - 18, y + 26, 4, 22);
      ctx.beginPath();
      ctx.moveTo(x + w - 14, y + 26);
      ctx.lineTo(x + w + 8, y + 34);
      ctx.lineTo(x + w - 14, y + 42);
      ctx.fill();
      if (state.hasChild) {
        ctx.fillStyle = "#3d6f8f";
        ctx.fillRect(x + 8, y + h - 16, 16, 8);
        ctx.beginPath();
        ctx.arc(x + 12, y + h - 6, 3, 0, Math.PI * 2);
        ctx.arc(x + 20, y + h - 6, 3, 0, Math.PI * 2);
        ctx.fill();
      }
      if (state.notices.includes("owns-car")) {
        ctx.fillStyle = "#c45c26";
        ctx.fillRect(x + w / 2 + 16, y + h - 14, 26, 12);
        ctx.fillStyle = "#1d2a24";
        ctx.fillRect(x + w / 2 + 20, y + h - 6, 5, 5);
        ctx.fillRect(x + w / 2 + 34, y + h - 6, 5, 5);
      }
    }
    if ((b.id === "family" || b.id === "studio" || b.id === "apartment" || b.id === "house" || b.id === "room" || b.id === "hostel") && state.unpaidRent > 0 && isHome) {
      ctx.fillStyle = "#9b2c2c";
      ctx.fillRect(x + 6, y + 28, 34, 12);
      ctx.fillStyle = "white";
      ctx.font = "bold 9px Trebuchet MS, sans-serif";
      ctx.fillText("LATE", x + 23, y + 37);
    }
  }

  function drawPlayer(ctx, player, state) {
    const bob = Math.sin(player.step) * (player.moving ? 1.5 : 0);
    ctx.fillStyle = "rgba(30, 40, 20, 0.25)";
    ctx.beginPath();
    ctx.ellipse(player.x, player.y + 12, 10, 4, 0, 0, Math.PI * 2);
    ctx.fill();
    const shirt = state.jobId ? "#2f6b4f" : state.hungry ? "#8a8175" : "#3d6f8f";
    ctx.fillStyle = shirt;
    ctx.fillRect(player.x - 7, player.y - 4 + bob, 14, 14);
    ctx.fillStyle = "#f0c7a0";
    ctx.beginPath();
    ctx.arc(player.x, player.y - 10 + bob, 7, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = "#3b2a22";
    ctx.fillRect(player.x - 7, player.y - 17 + bob, 14, 5);
    ctx.fillStyle = "#1d2a24";
    const look = player.facing === "left" ? -2 : player.facing === "right" ? 2 : 0;
    ctx.fillRect(player.x - 3 + look, player.y - 11 + bob, 2, 2);
    ctx.fillRect(player.x + 2 + look, player.y - 11 + bob, 2, 2);
    if (state.transit === "bike" || state.ownsBike && state.transit === "bike") {
      ctx.strokeStyle = "#1d2a24";
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.arc(player.x - 8, player.y + 12, 5, 0, Math.PI * 2);
      ctx.arc(player.x + 8, player.y + 12, 5, 0, Math.PI * 2);
      ctx.stroke();
    }
  }

  function drawWorld(ctx, cam, state, player, time) {
    ctx.save();
    ctx.translate(-cam.x, -cam.y);
    ctx.fillStyle = "#79b468";
    ctx.fillRect(0, 0, COLS * TILE, ROWS * TILE);
    for (let y = 0; y < ROWS; y++) {
      for (let x = 0; x < COLS; x++) {
        if ((x + y) % 2 === 0) {
          ctx.fillStyle = "rgba(255,255,255,0.04)";
          ctx.fillRect(x * TILE, y * TILE, TILE, TILE);
        }
      }
    }

    // Roads and sidewalks
    ctx.fillStyle = "#d9d0c1";
    ctx.fillRect(0, 13 * TILE, COLS * TILE, 4 * TILE);
    ctx.fillRect(20 * TILE, 0, 3 * TILE, ROWS * TILE);
    ctx.fillStyle = "#6d7178";
    ctx.fillRect(0, 14 * TILE, COLS * TILE, 2 * TILE);
    ctx.fillRect(21 * TILE, 0, TILE, ROWS * TILE);
    ctx.strokeStyle = "#f2e6a8";
    ctx.setLineDash([12, 10]);
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(0, 15 * TILE);
    ctx.lineTo(COLS * TILE, 15 * TILE);
    ctx.moveTo(21.5 * TILE, 0);
    ctx.lineTo(21.5 * TILE, ROWS * TILE);
    ctx.stroke();
    ctx.setLineDash([]);

    // Pond and park
    ctx.fillStyle = "#6aa7c7";
    ctx.beginPath();
    ctx.ellipse(8 * TILE, 25.2 * TILE, 70, 36, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = "#8ec4dc";
    ctx.beginPath();
    ctx.ellipse(7.4 * TILE, 24.8 * TILE, 28, 12, 0, 0, Math.PI * 2);
    ctx.fill();

    [[16, 8], [18, 10], [24, 9], [34, 13], [6, 16], [15, 23], [25, 22], [4, 24]].forEach(([x, y]) => {
      drawTree(ctx, x * TILE, y * TILE);
    });

    BUILDINGS.forEach((b) => drawBuilding(ctx, b, state));

    // Town square marker
    ctx.fillStyle = "#efe2c4";
    ctx.beginPath();
    ctx.arc(21.5 * TILE, 15 * TILE, 18, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = "#2f6b4f";
    ctx.font = "bold 11px Trebuchet MS, sans-serif";
    ctx.textAlign = "center";
    ctx.fillText("Square", 21.5 * TILE, 15 * TILE + 4);

    drawPlayer(ctx, player, state);
    ctx.restore();

    // soft day tint, drawn in screen pixels after the world transform
    ctx.save();
    ctx.setTransform(1, 0, 0, 1, 0, 0);
    ctx.fillStyle = "rgba(255, 236, 190, " + (0.04 + Math.sin(time / 4000) * 0.02) + ")";
    ctx.fillRect(0, 0, ctx.canvas.width, ctx.canvas.height);
    ctx.restore();
  }

  const ZOOM = 0.74;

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

  root.MapleTown = {
    TILE,
    COLS,
    ROWS,
    BUILDINGS,
    doorOf,
    solidAt,
    nearestPlace,
    drawWorld,
    cameraFor,
    spawn: { x: 21.5 * TILE, y: 16.4 * TILE },
  };
})(typeof window !== "undefined" ? window : globalThis);
