(function (root) {
  const E = root.LifeEngine;
  const C = root.LifeContent;

  function el(html) {
    const wrap = document.createElement("div");
    wrap.innerHTML = html.trim();
    return wrap.firstElementChild;
  }

  function button(label, onClick, ghost) {
    const btn = document.createElement("button");
    btn.type = "button";
    btn.textContent = label;
    if (ghost) btn.className = "ghost";
    btn.addEventListener("click", onClick);
    return btn;
  }

  function drawChart(canvas, series, color) {
    const ctx = canvas.getContext("2d");
    const w = canvas.width = canvas.clientWidth || 480;
    const h = canvas.height = 160;
    ctx.clearRect(0, 0, w, h);
    if (!series.length) return;
    if (series.length === 1) series = [series[0], series[0]];
    const min = Math.min.apply(null, series);
    const max = Math.max.apply(null, series);
    const span = Math.max(1, max - min);
    ctx.strokeStyle = color || "#1f5c6b";
    ctx.lineWidth = 2;
    ctx.beginPath();
    series.forEach((value, i) => {
      const x = series.length === 1 ? 8 : 8 + (i / (series.length - 1)) * (w - 16);
      const y = h - 12 - ((value - min) / span) * (h - 24);
      if (i === 0) ctx.moveTo(x, y);
      else ctx.lineTo(x, y);
    });
    ctx.stroke();
  }

  function listing(title, meta, actions) {
    const card = el("<article class='listing'><header><strong></strong><span class='muted'></span></header><p class='muted'></p><div class='row'></div></article>");
    card.querySelector("strong").textContent = title;
    card.querySelector("header span").textContent = meta;
    const row = card.querySelector(".row");
    actions.forEach((action) => row.appendChild(action));
    return card;
  }

  root.LifeUI = { el, button, drawChart, listing, E, C };
})(typeof window !== "undefined" ? window : globalThis);
