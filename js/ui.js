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
    const scene = (body) => "<svg viewBox='0 0 320 180' preserveAspectRatio='xMidYMid slice' aria-hidden='true'>" + body + "</svg>";
    const art = {
      hatch: scene("<rect width='320' height='180' fill='#b9d4dc'/><rect y='118' width='320' height='62' fill='#8aa3a8'/><rect y='128' width='320' height='8' fill='#f3efe6'/><circle cx='268' cy='42' r='18' fill='#f4e2b0'/><rect x='18' y='78' width='36' height='40' fill='#6f8f78'/><rect x='54' y='96' width='28' height='12' fill='#d7e7ea'/><path d='M62 112 L118 78 H188 L236 112 Z' fill='#2f7d8c'/><rect x='48' y='108' width='196' height='28' rx='10' fill='#1f5c6b'/><rect x='124' y='84' width='34' height='24' fill='#f3efe6'/><rect x='164' y='84' width='28' height='24' fill='#e7f0f2'/><circle cx='92' cy='138' r='16' fill='#1c2830'/><circle cx='214' cy='138' r='16' fill='#1c2830'/><circle cx='92' cy='138' r='7' fill='#d7e7ea'/><circle cx='214' cy='138' r='7' fill='#d7e7ea'/>"),
      sedan: scene("<rect width='320' height='180' fill='#e7d3b4'/><rect y='118' width='320' height='62' fill='#b7a48a'/><rect y='128' width='320' height='8' fill='#fff8ee'/><circle cx='48' cy='40' r='16' fill='#f4e2b0'/><rect x='250' y='70' width='42' height='48' fill='#8a6a52'/><path d='M42 112 L92 74 H196 L268 112 Z' fill='#d48462'/><rect x='28' y='108' width='252' height='30' rx='10' fill='#b85c38'/><rect x='104' y='80' width='36' height='26' fill='#f3efe6'/><rect x='146' y='80' width='36' height='26' fill='#f3efe6'/><circle cx='86' cy='140' r='16' fill='#1c2830'/><circle cx='230' cy='140' r='16' fill='#1c2830'/><circle cx='86' cy='140' r='7' fill='#efe4d4'/><circle cx='230' cy='140' r='7' fill='#efe4d4'/>"),
      bus: scene("<rect width='320' height='180' fill='#d5e4d4'/><rect y='120' width='320' height='60' fill='#9aaf9a'/><rect x='28' y='46' width='8' height='78' fill='#5c6b73'/><rect x='18' y='40' width='28' height='16' fill='#1f5c6b'/><rect x='58' y='62' width='220' height='62' rx='10' fill='#2f6b4f'/><rect x='74' y='74' width='40' height='24' fill='#f3efe6'/><rect x='124' y='74' width='40' height='24' fill='#f3efe6'/><rect x='174' y='74' width='40' height='24' fill='#f3efe6'/><rect x='236' y='78' width='28' height='36' fill='#d7e7ea'/><circle cx='104' cy='128' r='16' fill='#1c2830'/><circle cx='232' cy='128' r='16' fill='#1c2830'/>"),
      alone: scene("<rect width='320' height='180' fill='#c5dbe4'/><rect y='132' width='320' height='48' fill='#8eaa8a'/><rect x='86' y='46' width='148' height='96' fill='#1f5c6b'/><rect x='108' y='66' width='28' height='24' fill='#f3efe6'/><rect x='152' y='66' width='28' height='24' fill='#f3efe6'/><rect x='196' y='66' width='20' height='24' fill='#d7e7ea'/><rect x='140' y='100' width='32' height='42' fill='#d7e7ea'/><rect x='54' y='108' width='28' height='34' fill='#6f8f78'/>"),
      roommates: scene("<rect width='320' height='180' fill='#f0dfc4'/><rect y='134' width='320' height='46' fill='#c4b08a'/><rect x='36' y='52' width='248' height='90' fill='#b85c38'/><rect x='56' y='70' width='36' height='26' fill='#f3efe6'/><rect x='108' y='70' width='36' height='26' fill='#f3efe6'/><rect x='160' y='70' width='36' height='26' fill='#f3efe6'/><rect x='212' y='70' width='36' height='26' fill='#f3efe6'/><rect x='142' y='104' width='32' height='38' fill='#efe4d4'/><circle cx='78' cy='128' r='8' fill='#1f5c6b'/><circle cx='242' cy='128' r='8' fill='#1f5c6b'/>"),
      family: scene("<rect width='320' height='180' fill='#d5e6d2'/><rect y='136' width='320' height='44' fill='#8eaa8a'/><path d='M48 92 L160 28 L272 92 V150 H48 Z' fill='#2f6b4f'/><rect x='140' y='104' width='36' height='46' fill='#f3efe6'/><rect x='78' y='100' width='32' height='24' fill='#d7e7ea'/><rect x='206' y='100' width='32' height='24' fill='#d7e7ea'/><rect x='248' y='58' width='14' height='28' fill='#5c6b73'/><circle cx='70' cy='148' r='10' fill='#1f5c6b'/><circle cx='92' cy='150' r='8' fill='#b85c38'/>"),
      condo: scene("<rect width='320' height='180' fill='#d5d0e4'/><rect y='140' width='320' height='40' fill='#9aa3b0'/><rect x='96' y='22' width='128' height='128' fill='#3d4f78'/><rect x='116' y='40' width='24' height='18' fill='#f3efe6'/><rect x='156' y='40' width='24' height='18' fill='#f3efe6'/><rect x='196' y='40' width='12' height='18' fill='#d7e7ea'/><rect x='116' y='70' width='24' height='18' fill='#f3efe6'/><rect x='156' y='70' width='24' height='18' fill='#f3efe6'/><rect x='116' y='100' width='24' height='18' fill='#f3efe6'/><rect x='156' y='100' width='24' height='18' fill='#d7e7ea'/><rect x='144' y='124' width='28' height='26' fill='#d7e7ea'/><rect x='40' y='88' width='40' height='62' fill='#6d7894'/><rect x='240' y='78' width='44' height='72' fill='#6d7894'/>"),
      townhouse: scene("<rect width='320' height='180' fill='#efe0cc'/><rect y='140' width='320' height='40' fill='#c4b08a'/><rect x='28' y='70' width='84' height='80' fill='#8a5a3b'/><rect x='118' y='42' width='84' height='108' fill='#b85c38'/><rect x='208' y='70' width='84' height='80' fill='#8a5a3b'/><rect x='48' y='88' width='22' height='16' fill='#f3efe6'/><rect x='148' y='64' width='22' height='16' fill='#f3efe6'/><rect x='248' y='88' width='22' height='16' fill='#f3efe6'/><rect x='146' y='108' width='28' height='42' fill='#f3efe6'/>"),
      house: scene("<rect width='320' height='180' fill='#d7e8d4'/><rect y='138' width='320' height='42' fill='#8eaa8a'/><path d='M52 90 L160 28 L268 90 V152 H52 Z' fill='#2f6b4f'/><rect x='142' y='106' width='36' height='46' fill='#f3efe6'/><rect x='82' y='102' width='32' height='24' fill='#d7e7ea'/><rect x='206' y='102' width='32' height='24' fill='#d7e7ea'/><rect x='236' y='52' width='16' height='30' fill='#5c6b73'/>"),
      office: scene("<rect width='320' height='180' fill='#d5e3ea'/><rect y='128' width='320' height='52' fill='#b7c6cc'/><rect x='28' y='28' width='70' height='100' fill='#8eabc0'/><rect x='40' y='42' width='18' height='14' fill='#f3efe6'/><rect x='66' y='42' width='18' height='14' fill='#f3efe6'/><rect x='40' y='66' width='18' height='14' fill='#f3efe6'/><rect x='118' y='96' width='150' height='14' fill='#1f5c6b'/><rect x='132' y='110' width='12' height='28' fill='#163f4b'/><rect x='240' y='110' width='12' height='28' fill='#163f4b'/><rect x='168' y='62' width='52' height='34' rx='3' fill='#2f7d8c'/><rect x='178' y='70' width='32' height='18' fill='#f3efe6'/><circle cx='236' cy='70' r='12' fill='#b85c38'/><rect x='222' y='82' width='28' height='24' rx='8' fill='#b85c38'/>"),
      kitchen: scene("<rect width='320' height='180' fill='#f3e0cc'/><rect y='130' width='320' height='50' fill='#d8c2a8'/><rect x='24' y='36' width='272' height='28' fill='#8a5a3b'/><rect x='36' y='42' width='40' height='16' fill='#f3efe6'/><rect x='28' y='92' width='264' height='38' fill='#b85c38'/><rect x='52' y='70' width='48' height='22' rx='3' fill='#1c2830'/><circle cx='168' cy='74' r='16' fill='#1f5c6b'/><rect x='160' y='52' width='16' height='12' fill='#5c6b73'/><circle cx='236' cy='72' r='12' fill='#2f6b4f'/><rect x='222' y='84' width='28' height='24' rx='8' fill='#2f6b4f'/>"),
      clinic: scene("<rect width='320' height='180' fill='#d7ebe4'/><rect y='136' width='320' height='44' fill='#9bb8ae'/><rect x='78' y='28' width='164' height='118' fill='#2f6b4f'/><rect x='142' y='52' width='18' height='48' fill='#f3efe6'/><rect x='126' y='68' width='50' height='18' fill='#f3efe6'/><rect x='108' y='104' width='28' height='42' fill='#d7e7ea'/><rect x='40' y='78' width='28' height='68' fill='#8eabc0'/><circle cx='262' cy='86' r='14' fill='#1f5c6b'/><rect x='246' y='100' width='32' height='30' rx='10' fill='#1f5c6b'/>"),
      mortgage: scene("<rect width='320' height='180' fill='#dce6d8'/><rect y='138' width='320' height='42' fill='#9aaf9a'/><path d='M28 96 L108 36 L188 96 V152 H28 Z' fill='#1f5c6b'/><rect x='90' y='108' width='28' height='44' fill='#f3efe6'/><rect x='214' y='42' width='78' height='96' rx='6' fill='#fffdf8' stroke='#b85c38' stroke-width='4'/><rect x='228' y='60' width='50' height='6' fill='#b85c38'/><rect x='228' y='78' width='50' height='6' fill='#ddd4c4'/><rect x='228' y='96' width='36' height='6' fill='#ddd4c4'/><rect x='228' y='114' width='28' height='6' fill='#ddd4c4'/>"),
      mortgageShort: scene("<rect width='320' height='180' fill='#f0e2cc'/><rect y='138' width='320' height='42' fill='#c4b08a'/><path d='M28 96 L108 36 L188 96 V152 H28 Z' fill='#b85c38'/><rect x='90' y='108' width='28' height='44' fill='#f3efe6'/><rect x='214' y='42' width='78' height='96' rx='6' fill='#fffdf8' stroke='#1f5c6b' stroke-width='4'/><rect x='228' y='60' width='50' height='6' fill='#1f5c6b'/><rect x='228' y='78' width='36' height='6' fill='#ddd4c4'/><rect x='228' y='96' width='28' height='6' fill='#ddd4c4'/>"),
      health: scene("<rect width='320' height='180' fill='#d7ebe4'/><rect y='136' width='320' height='44' fill='#9bb8ae'/><rect x='70' y='30' width='180' height='116' fill='#2f6b4f'/><rect x='146' y='52' width='22' height='58' fill='#f3efe6'/><rect x='128' y='70' width='58' height='22' fill='#f3efe6'/><rect x='40' y='86' width='22' height='60' fill='#8eabc0'/>"),
      career: scene("<rect width='320' height='180' fill='#d5e3ea'/><rect y='128' width='320' height='52' fill='#b7c6cc'/><rect x='36' y='36' width='110' height='92' fill='#1f5c6b'/><rect x='174' y='52' width='110' height='76' fill='#b85c38'/><rect x='58' y='56' width='28' height='20' fill='#f3efe6'/><rect x='196' y='70' width='28' height='20' fill='#f3efe6'/><circle cx='160' cy='78' r='16' fill='#2f6b4f'/>"),
      partner: scene("<rect width='320' height='180' fill='#f0dfc4'/><rect y='134' width='320' height='46' fill='#c4b08a'/><rect x='70' y='58' width='180' height='84' fill='#b85c38'/><rect x='96' y='76' width='32' height='24' fill='#f3efe6'/><rect x='192' y='76' width='32' height='24' fill='#f3efe6'/><circle cx='132' cy='124' r='10' fill='#1f5c6b'/><circle cx='188' cy='124' r='10' fill='#1f5c6b'/>"),
      child: scene("<rect width='320' height='180' fill='#d5e6d2'/><rect y='136' width='320' height='44' fill='#8eaa8a'/><path d='M48 92 L160 28 L272 92 V150 H48 Z' fill='#2f6b4f'/><rect x='142' y='104' width='36' height='46' fill='#f3efe6'/><circle cx='108' cy='128' r='12' fill='#1f5c6b'/><circle cx='206' cy='132' r='9' fill='#b85c38'/>"),
      homebill: scene("<rect width='320' height='180' fill='#f0e2cc'/><rect y='138' width='320' height='42' fill='#c4b08a'/><path d='M48 96 L160 34 L272 96 V152 H48 Z' fill='#b85c38'/><rect x='140' y='108' width='34' height='44' fill='#f3efe6'/><rect x='214' y='62' width='36' height='18' fill='#1f5c6b'/><path d='M214 62 L250 48' stroke='#1c2830' stroke-width='4'/>"),
    };
    return art[kind] || "";
  }

  root.LifeUI = { el, button, drawChart, listing, picture, E, C };
})(typeof window !== "undefined" ? window : globalThis);
