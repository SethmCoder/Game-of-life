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

  function picture(kind) {
    const art = {
      hatch: "<svg viewBox='0 0 220 78' aria-hidden='true'><rect width='220' height='78' fill='#d7e7ea'/><rect x='28' y='40' width='150' height='18' rx='6' fill='#1f5c6b'/><path d='M48 40 L78 22 H132 L158 40' fill='#2f7d8c'/><circle cx='62' cy='60' r='8' fill='#1c2830'/><circle cx='146' cy='60' r='8' fill='#1c2830'/><rect x='86' y='26' width='28' height='12' fill='#f3efe6'/></svg>",
      sedan: "<svg viewBox='0 0 220 78' aria-hidden='true'><rect width='220' height='78' fill='#efe4d4'/><rect x='18' y='42' width='176' height='16' rx='6' fill='#b85c38'/><path d='M46 42 L74 24 H138 L168 42' fill='#d48462'/><circle cx='58' cy='60' r='8' fill='#1c2830'/><circle cx='154' cy='60' r='8' fill='#1c2830'/><rect x='84' y='28' width='24' height='12' fill='#f3efe6'/><rect x='112' y='28' width='24' height='12' fill='#f3efe6'/></svg>",
      bus: "<svg viewBox='0 0 220 78' aria-hidden='true'><rect width='220' height='78' fill='#e7efe6'/><rect x='36' y='24' width='148' height='32' rx='6' fill='#2f6b4f'/><rect x='48' y='30' width='28' height='12' fill='#f3efe6'/><rect x='84' y='30' width='28' height='12' fill='#f3efe6'/><rect x='120' y='30' width='28' height='12' fill='#f3efe6'/><circle cx='68' cy='58' r='7' fill='#1c2830'/><circle cx='150' cy='58' r='7' fill='#1c2830'/></svg>",
      alone: "<svg viewBox='0 0 220 78' aria-hidden='true'><rect width='220' height='78' fill='#e4eef2'/><rect x='62' y='18' width='96' height='48' fill='#1f5c6b'/><rect x='74' y='28' width='18' height='14' fill='#f3efe6'/><rect x='104' y='28' width='18' height='14' fill='#f3efe6'/><rect x='98' y='46' width='16' height='20' fill='#d7e7ea'/></svg>",
      roommates: "<svg viewBox='0 0 220 78' aria-hidden='true'><rect width='220' height='78' fill='#f3eadc'/><rect x='36' y='22' width='148' height='44' fill='#b85c38'/><rect x='50' y='32' width='22' height='14' fill='#f3efe6'/><rect x='84' y='32' width='22' height='14' fill='#f3efe6'/><rect x='118' y='32' width='22' height='14' fill='#f3efe6'/><rect x='152' y='46' width='16' height='20' fill='#efe4d4'/></svg>",
      family: "<svg viewBox='0 0 220 78' aria-hidden='true'><rect width='220' height='78' fill='#e7efe6'/><path d='M40 40 L110 14 L180 40 V66 H40 Z' fill='#2f6b4f'/><rect x='96' y='42' width='18' height='24' fill='#f3efe6'/><rect x='58' y='40' width='16' height='12' fill='#d7e7ea'/><rect x='140' y='40' width='16' height='12' fill='#d7e7ea'/></svg>",
      condo: "<svg viewBox='0 0 220 78' aria-hidden='true'><rect width='220' height='78' fill='#e8e4f0'/><rect x='70' y='10' width='80' height='58' fill='#3d4f78'/><rect x='82' y='20' width='14' height='10' fill='#f3efe6'/><rect x='106' y='20' width='14' height='10' fill='#f3efe6'/><rect x='82' y='38' width='14' height='10' fill='#f3efe6'/><rect x='106' y='38' width='14' height='10' fill='#f3efe6'/><rect x='98' y='52' width='16' height='16' fill='#d7e7ea'/></svg>",
      townhouse: "<svg viewBox='0 0 220 78' aria-hidden='true'><rect width='220' height='78' fill='#efe6d8'/><rect x='42' y='28' width='44' height='40' fill='#8a5a3b'/><rect x='90' y='18' width='44' height='50' fill='#b85c38'/><rect x='138' y='28' width='44' height='40' fill='#8a5a3b'/><rect x='52' y='38' width='12' height='10' fill='#f3efe6'/><rect x='104' y='30' width='12' height='10' fill='#f3efe6'/><rect x='152' y='38' width='12' height='10' fill='#f3efe6'/><rect x='104' y='50' width='14' height='18' fill='#f3efe6'/></svg>",
      house: "<svg viewBox='0 0 220 78' aria-hidden='true'><rect width='220' height='78' fill='#e7efe6'/><path d='M46 38 L110 12 L174 38 V66 H46 Z' fill='#2f6b4f'/><rect x='98' y='42' width='20' height='24' fill='#f3efe6'/><rect x='62' y='42' width='18' height='14' fill='#d7e7ea'/><rect x='140' y='42' width='18' height='14' fill='#d7e7ea'/><rect x='168' y='22' width='10' height='16' fill='#5c6b73'/></svg>",
      office: "<svg viewBox='0 0 220 78' aria-hidden='true'><rect width='220' height='78' fill='#e7eef2'/><rect x='0' y='58' width='220' height='20' fill='#d5e0e4'/><rect x='58' y='42' width='104' height='8' fill='#1f5c6b'/><rect x='70' y='50' width='8' height='16' fill='#163f4b'/><rect x='142' y='50' width='8' height='16' fill='#163f4b'/><rect x='92' y='22' width='36' height='20' rx='2' fill='#2f7d8c'/><rect x='98' y='26' width='24' height='12' fill='#f3efe6'/><circle cx='148' cy='28' r='7' fill='#b85c38'/><rect x='140' y='35' width='16' height='14' rx='4' fill='#b85c38'/></svg>",
      kitchen: "<svg viewBox='0 0 220 78' aria-hidden='true'><rect width='220' height='78' fill='#f6eadf'/><rect x='0' y='58' width='220' height='20' fill='#ead9c8'/><rect x='36' y='40' width='148' height='18' fill='#b85c38'/><rect x='52' y='28' width='28' height='12' rx='2' fill='#1c2830'/><circle cx='118' cy='30' r='9' fill='#1f5c6b'/><rect x='114' y='18' width='8' height='8' fill='#5c6b73'/><circle cx='156' cy='28' r='7' fill='#2f6b4f'/><rect x='148' y='35' width='16' height='14' rx='4' fill='#2f6b4f'/></svg>",
      clinic: "<svg viewBox='0 0 220 78' aria-hidden='true'><rect width='220' height='78' fill='#e7f2ee'/><rect x='62' y='16' width='96' height='52' fill='#2f6b4f'/><rect x='98' y='28' width='10' height='28' fill='#f3efe6'/><rect x='89' y='37' width='28' height='10' fill='#f3efe6'/><rect x='74' y='50' width='16' height='18' fill='#d7e7ea'/><circle cx='176' cy='34' r='8' fill='#1f5c6b'/><rect x='166' y='43' width='20' height='18' rx='5' fill='#1f5c6b'/></svg>",
      mortgage: "<svg viewBox='0 0 220 78' aria-hidden='true'><rect width='220' height='78' fill='#eef2ea'/><path d='M28 40 L78 16 L128 40 V66 H28 Z' fill='#1f5c6b'/><rect x='68' y='44' width='16' height='22' fill='#f3efe6'/><rect x='146' y='18' width='48' height='46' rx='3' fill='#fffdf8' stroke='#b85c38' stroke-width='3'/><rect x='154' y='28' width='32' height='4' fill='#b85c38'/><rect x='154' y='38' width='32' height='4' fill='#ddd4c4'/><rect x='154' y='48' width='22' height='4' fill='#ddd4c4'/></svg>",
      mortgageShort: "<svg viewBox='0 0 220 78' aria-hidden='true'><rect width='220' height='78' fill='#f3eadc'/><path d='M28 40 L78 16 L128 40 V66 H28 Z' fill='#b85c38'/><rect x='68' y='44' width='16' height='22' fill='#f3efe6'/><rect x='146' y='18' width='48' height='46' rx='3' fill='#fffdf8' stroke='#1f5c6b' stroke-width='3'/><rect x='154' y='28' width='32' height='4' fill='#1f5c6b'/><rect x='154' y='38' width='22' height='4' fill='#ddd4c4'/><rect x='154' y='48' width='16' height='4' fill='#ddd4c4'/></svg>",
      health: "<svg viewBox='0 0 220 78' aria-hidden='true'><rect width='220' height='78' fill='#e7f2ee'/><circle cx='110' cy='39' r='22' fill='#2f6b4f'/><rect x='104' y='26' width='12' height='26' fill='#f3efe6'/><rect x='97' y='33' width='26' height='12' fill='#f3efe6'/></svg>",
      homebill: "<svg viewBox='0 0 220 78' aria-hidden='true'><rect width='220' height='78' fill='#f3eadc'/><path d='M48 40 L110 16 L172 40 V66 H48 Z' fill='#b85c38'/><rect x='128' y='28' width='18' height='10' fill='#1f5c6b'/></svg>",
    };
    return art[kind] || "";
  }

  root.LifeUI = { el, button, drawChart, listing, picture, E, C };
})(typeof window !== "undefined" ? window : globalThis);
