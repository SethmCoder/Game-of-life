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
    const parentWidth = canvas.parentElement ? canvas.parentElement.clientWidth : 0;
    const w = canvas.width = Math.max(320, canvas.clientWidth || parentWidth || 480);
    const h = canvas.height = 180;
    ctx.clearRect(0, 0, w, h);
    ctx.fillStyle = "#fffdf8";
    ctx.fillRect(0, 0, w, h);
    if (!series.length) {
      ctx.fillStyle = "#5c6b73";
      ctx.font = "14px Palatino, serif";
      ctx.fillText("No months recorded yet.", 16, 28);
      return { min: 0, max: 0, points: 0 };
    }
    const min = Math.min.apply(null, series);
    const max = Math.max.apply(null, series);
    const span = Math.max(1, max - min);
    ctx.strokeStyle = "#e4dccb";
    ctx.beginPath();
    ctx.moveTo(12, h - 28);
    ctx.lineTo(w - 12, h - 28);
    ctx.stroke();
    ctx.strokeStyle = color || "#1f5c6b";
    ctx.lineWidth = 2;
    ctx.beginPath();
    series.forEach((value, i) => {
      const x = series.length === 1 ? w / 2 : 16 + (i / (series.length - 1)) * (w - 32);
      const y = series.length === 1 ? h / 2 : h - 36 - ((value - min) / span) * (h - 56);
      if (i === 0) ctx.moveTo(x, y);
      else ctx.lineTo(x, y);
    });
    ctx.stroke();
    const last = series[series.length - 1];
    const lastX = series.length === 1 ? w / 2 : w - 16;
    const lastY = series.length === 1 ? h / 2 : h - 36 - ((last - min) / span) * (h - 56);
    ctx.fillStyle = color || "#1f5c6b";
    ctx.beginPath();
    ctx.arc(lastX, lastY, 5, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = "#1c2830";
    ctx.font = "13px Palatino, serif";
    ctx.fillText("Now " + Math.round(last).toLocaleString("en-US"), Math.max(16, lastX - 70), Math.max(18, lastY - 10));
    ctx.fillStyle = "#1c2830";
    ctx.font = "13px Palatino, serif";
    ctx.fillText("Low " + Math.round(min).toLocaleString("en-US"), 16, h - 10);
    ctx.fillText("High " + Math.round(max).toLocaleString("en-US"), w - 120, h - 10);
    return { min, max, points: series.length, change: series[series.length - 1] - series[0] };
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
