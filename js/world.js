(function (root) {
  const Data = root.SeattleData;

  const MAP = { w: 1680, h: 1120 };

  const NEIGHBORHOODS = [
    { name: "Ballard", x: 430, y: 70, w: 280, h: 150, color: "#d7e4c8" },
    { name: "University District", x: 1080, y: 70, w: 420, h: 220, color: "#d9e3c4" },
    { name: "Belltown", x: 300, y: 250, w: 250, h: 150, color: "#e4ddd0" },
    { name: "Pike Place", x: 250, y: 430, w: 230, h: 180, color: "#ead7c4" },
    { name: "Downtown", x: 500, y: 400, w: 340, h: 280, color: "#e7e1d6" },
    { name: "Capitol Hill", x: 900, y: 360, w: 420, h: 340, color: "#dce6cf" },
    { name: "Waterfront", x: 180, y: 620, w: 220, h: 160, color: "#d5e2ea" },
    { name: "Auto row", x: 560, y: 820, w: 320, h: 180, color: "#e3ddd2" },
  ];

  const ROADS = [
    { x: 220, y: 500, w: 1180, h: 28 },
    { x: 640, y: 160, w: 28, h: 760 },
    { x: 980, y: 180, w: 28, h: 420 },
    { x: 360, y: 300, w: 28, h: 420 },
    { x: 1120, y: 160, w: 28, h: 280 },
    { x: 640, y: 860, w: 220, h: 28 },
    { x: 300, y: 700, w: 360, h: 24 },
  ];

  function createWorld(canvas) {
    const ctx = canvas.getContext("2d");
    const player = {
      x: Data.PLACES.family.doorX,
      z: Data.PLACES.family.doorZ,
      yaw: 0,
      driving: false,
      stage: "child",
    };
    let viewW = 1;
    let viewH = 1;

    function resize() {
      const parent = canvas.parentElement;
      const w = Math.max(1, (parent && parent.clientWidth) || window.innerWidth);
      const h = Math.max(1, (parent && parent.clientHeight) || window.innerHeight);
      const ratio = Math.min(window.devicePixelRatio || 1, 2);
      canvas.width = Math.floor(w * ratio);
      canvas.height = Math.floor(h * ratio);
      canvas.style.width = w + "px";
      canvas.style.height = h + "px";
      ctx.setTransform(ratio, 0, 0, ratio, 0, 0);
      viewW = w;
      viewH = h;
    }

    function setStage(stage) {
      player.stage = stage;
    }

    function nearestPlace() {
      let best = null;
      let bestD = 42;
      Object.keys(Data.PLACES).forEach((id) => {
        const place = Data.PLACES[id];
        const d = Math.hypot(player.x - place.doorX, player.z - place.doorZ);
        if (d < bestD) {
          bestD = d;
          best = { id: place.id, name: place.name, district: place.district, x: place.doorX, z: place.doorZ };
        }
      });
      return best;
    }

    function districtName() {
      if (player.x < 250) return player.z > 600 ? "Waterfront" : "Pike Place";
      if (player.x > 1080 && player.z < 300) return "University District";
      if (player.x > 880) return "Capitol Hill";
      if (player.z > 800) return "Auto row";
      if (player.z < 230) return "Ballard";
      if (player.x < 500 && player.z < 400) return "Belltown";
      return "Downtown";
    }

    function blocked(x, z) {
      return x < 40 || z < 40 || x > MAP.w - 40 || z > MAP.h - 40 || x < 150;
    }

    function update(dt, input) {
      const drive = !!input.driving;
      player.driving = drive;
      const speed = drive ? 280 : 150;
      let mx = 0;
      let mz = 0;
      if (input.forward) mz -= 1;
      if (input.back) mz += 1;
      if (input.left) mx -= 1;
      if (input.right) mx += 1;
      const len = Math.hypot(mx, mz);
      if (len > 0) {
        mx = (mx / len) * speed * dt;
        mz = (mz / len) * speed * dt;
        if (!blocked(player.x + mx, player.z)) player.x += mx;
        if (!blocked(player.x, player.z + mz)) player.z += mz;
      }
    }

    function mapScale() {
      return Math.max(0.7, Math.min(1.35, Math.min(viewW / 980, viewH / 720)));
    }

    function camera() {
      const scale = mapScale();
      const shownW = viewW / scale;
      const shownH = viewH / scale;
      const x = MAP.w <= shownW ? (MAP.w - shownW) / 2 : Math.max(0, Math.min(MAP.w - shownW, player.x - shownW / 2));
      const y = MAP.h <= shownH ? (MAP.h - shownH) / 2 : Math.max(0, Math.min(MAP.h - shownH, player.z - shownH / 2));
      return { x, y, scale };
    }

    function label(text, x, y, size, color) {
      ctx.font = "bold " + size + "px Trebuchet MS, sans-serif";
      ctx.lineWidth = 4;
      ctx.strokeStyle = "rgba(255,255,255,0.92)";
      ctx.strokeText(text, x, y);
      ctx.fillStyle = color;
      ctx.fillText(text, x, y);
    }

    function drawPerson(x, y, color, scale) {
      ctx.fillStyle = color;
      ctx.beginPath();
      ctx.arc(x, y, 9 * scale, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = "#f0c7a0";
      ctx.beginPath();
      ctx.arc(x, y - 11 * scale, 6 * scale, 0, Math.PI * 2);
      ctx.fill();
    }

    function render() {
      const cam = camera();
      ctx.clearRect(0, 0, viewW, viewH);
      ctx.fillStyle = "#8fbc8a";
      ctx.fillRect(0, 0, viewW, viewH);
      ctx.save();
      ctx.scale(cam.scale, cam.scale);
      ctx.translate(-cam.x, -cam.y);

      ctx.fillStyle = "#8fbc8a";
      ctx.fillRect(0, 0, MAP.w, MAP.h);
      ctx.fillStyle = "#3e7ea6";
      ctx.fillRect(0, 0, 160, MAP.h);
      label("Elliott Bay", 18, 80, 22, "#f4f7fb");

      NEIGHBORHOODS.forEach((hood) => {
        ctx.fillStyle = hood.color;
        ctx.fillRect(hood.x, hood.y, hood.w, hood.h);
      });

      ROADS.forEach((road) => {
        ctx.fillStyle = "#6d7780";
        ctx.fillRect(road.x, road.y, road.w, road.h);
        ctx.strokeStyle = "#f2d36b";
        ctx.setLineDash([10, 10]);
        ctx.beginPath();
        if (road.w > road.h) {
          ctx.moveTo(road.x + 8, road.y + road.h / 2);
          ctx.lineTo(road.x + road.w - 8, road.y + road.h / 2);
        } else {
          ctx.moveTo(road.x + road.w / 2, road.y + 8);
          ctx.lineTo(road.x + road.w / 2, road.y + road.h - 8);
        }
        ctx.stroke();
        ctx.setLineDash([]);
      });

      Object.keys(Data.PLACES).forEach((id) => {
        const place = Data.PLACES[id];
        const w = place.w || 54;
        const h = place.h || 40;
        ctx.fillStyle = place.color || "#c9b39a";
        ctx.fillRect(place.x - w / 2, place.z - h / 2, w, h);
        ctx.strokeStyle = "#3d4c58";
        ctx.strokeRect(place.x - w / 2, place.z - h / 2, w, h);
        ctx.fillStyle = "#e8c15a";
        ctx.beginPath();
        ctx.arc(place.doorX, place.doorZ, 6, 0, Math.PI * 2);
        ctx.fill();
      });

      drawPerson(Data.PLACES.parents.doorX - 10, Data.PLACES.parents.doorZ, "#8a4d6d", 1);
      drawPerson(Data.PLACES.parents.doorX + 12, Data.PLACES.parents.doorZ + 4, "#3d5a80", 1.05);
      drawPerson(Data.PLACES.instructor.doorX, Data.PLACES.instructor.doorZ, "#c47a22", 1.05);

      if (player.driving) {
        ctx.fillStyle = "#c44536";
        ctx.fillRect(player.x - 16, player.z - 10, 32, 20);
      } else {
        const scale = player.stage === "child" ? 0.86 : player.stage === "teen" ? 0.96 : 1.06;
        drawPerson(player.x, player.z, "#2b5f86", scale);
      }

      Object.keys(Data.PLACES).forEach((id) => {
        const place = Data.PLACES[id];
        const w = place.w || 54;
        const h = place.h || 40;
        label(place.name, place.x - w / 2, place.z - h / 2 - 8, 12, "#173044");
      });

      NEIGHBORHOODS.forEach((hood) => {
        label(hood.name, hood.x + 12, hood.y + hood.h - 12, 16, "#244056");
      });

      ctx.restore();
    }

    window.addEventListener("resize", resize);
    if (window.ResizeObserver) new ResizeObserver(resize).observe(canvas.parentElement || canvas);
    resize();

    return {
      player, resize, update, render, nearestPlace, districtName, setStage,
    };
  }

  root.SeattleWorld = { createWorld };
})(typeof window !== "undefined" ? window : globalThis);
