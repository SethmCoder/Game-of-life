(function (root) {
  const THREE = root.THREE;
  const Data = root.SeattleData;

  const colliders = [];
  const places = [];
  const labels = [];
  const textures = {};

  function onPier(x, z) {
    return x > -102 && x < -42 && z > -20 && z < 36;
  }

  function terrainHeight(x, z) {
    if (onPier(x, z)) return 0.36;
    if (x < -54) return -2.6;
    let h = 0.28;
    if (x < 6) h = 0.18 + (x + 54) * 0.014;
    else h = 0.96;
    if (x > -18 && x < 24 && z > 2 && z < 44) {
      const edge = Math.min(1, (x + 18) / 8, (24 - x) / 8, (z - 2) / 5, (44 - z) / 5);
      h += 1.7 * Math.max(0, edge);
    }
    if (x > 168) {
      const t = Math.min(1, (x - 168) / 120);
      const ease = t * t * (3 - 2 * t);
      h += ease * 15;
      h += Math.sin((z + 6) * 0.04) * 1.05 * ease;
    }
    h += Math.sin(x * 0.026) * 0.07 + Math.sin(z * 0.022) * 0.05;
    return h;
  }

  function addCollider(x, z, w, d) {
    colliders.push({ minX: x - w / 2, maxX: x + w / 2, minZ: z - d / 2, maxZ: z + d / 2 });
  }

  function insideCollider(x, z, radius) {
    for (let i = 0; i < colliders.length; i++) {
      const c = colliders[i];
      if (x + radius > c.minX && x - radius < c.maxX && z + radius > c.minZ && z - radius < c.maxZ) return true;
    }
    return false;
  }

  function blocked(x, z, radius) {
    if (x < -108 || x > 360 || z < -112 || z > 214) return true;
    if (x < -54 && !onPier(x, z)) return true;
    return insideCollider(x, z, radius);
  }

  function canvasTexture(draw, w, h, repeatX, repeatY) {
    const canvas = document.createElement("canvas");
    canvas.width = w;
    canvas.height = h;
    draw(canvas.getContext("2d"), w, h);
    const tex = new THREE.CanvasTexture(canvas);
    tex.wrapS = THREE.RepeatWrapping;
    tex.wrapT = THREE.RepeatWrapping;
    tex.repeat.set(repeatX || 1, repeatY || 1);
    tex.anisotropy = 4;
    return tex;
  }

  function makeTextures() {
    textures.asphalt = canvasTexture((ctx, w, h) => {
      ctx.fillStyle = "#3c424a";
      ctx.fillRect(0, 0, w, h);
      for (let i = 0; i < 220; i++) {
        ctx.fillStyle = "rgba(255,255,255," + (Math.random() * 0.06) + ")";
        ctx.fillRect(Math.random() * w, Math.random() * h, 2, 2);
      }
    }, 128, 128, 8, 8);
    textures.sidewalk = canvasTexture((ctx, w, h) => {
      ctx.fillStyle = "#cfc8ba";
      ctx.fillRect(0, 0, w, h);
      ctx.strokeStyle = "#b7b0a3";
      for (let x = 0; x < w; x += 16) {
        ctx.beginPath(); ctx.moveTo(x, 0); ctx.lineTo(x, h); ctx.stroke();
      }
      for (let y = 0; y < h; y += 16) {
        ctx.beginPath(); ctx.moveTo(0, y); ctx.lineTo(w, y); ctx.stroke();
      }
    }, 64, 64, 6, 6);
    textures.brick = canvasTexture((ctx, w, h) => {
      ctx.fillStyle = "#8a4034";
      ctx.fillRect(0, 0, w, h);
      ctx.fillStyle = "#a35040";
      for (let y = 0; y < h; y += 10) {
        const offset = (y / 10) % 2 ? 8 : 0;
        for (let x = -8; x < w; x += 18) ctx.fillRect(x + offset, y + 1, 16, 8);
      }
      ctx.fillStyle = "#1d3340";
      for (let y = 16; y < h - 8; y += 22) {
        for (let x = 8; x < w - 8; x += 20) {
          ctx.fillStyle = "#7eafc0";
          ctx.fillRect(x, y, 10, 12);
          ctx.strokeStyle = "#3a241c";
          ctx.strokeRect(x, y, 10, 12);
        }
      }
    }, 96, 96, 2, 3);
    textures.glass = canvasTexture((ctx, w, h) => {
      ctx.fillStyle = "#3f5564";
      ctx.fillRect(0, 0, w, h);
      for (let y = 4; y < h; y += 14) {
        for (let x = 4; x < w; x += 12) {
          ctx.fillStyle = ((x + y) % 28 === 0) ? "#e4f1f7" : "#7eabbf";
          ctx.fillRect(x, y, 8, 10);
        }
      }
    }, 64, 96, 2, 3);
    textures.siding = canvasTexture((ctx, w, h) => {
      ctx.fillStyle = "#e2cba8";
      ctx.fillRect(0, 0, w, h);
      ctx.strokeStyle = "#cbb48e";
      for (let y = 0; y < h; y += 6) {
        ctx.beginPath(); ctx.moveTo(0, y); ctx.lineTo(w, y); ctx.stroke();
      }
    }, 64, 64, 2, 2);
    textures.wood = canvasTexture((ctx, w, h) => {
      ctx.fillStyle = "#8b6842";
      ctx.fillRect(0, 0, w, h);
      for (let y = 0; y < h; y += 8) {
        ctx.fillStyle = y % 16 === 0 ? "#755734" : "#9a764c";
        ctx.fillRect(0, y, w, 7);
      }
    }, 64, 64, 10, 6);
    textures.water = canvasTexture((ctx, w, h) => {
      const g = ctx.createLinearGradient(0, 0, w, h);
      g.addColorStop(0, "#1b5a78");
      g.addColorStop(0.5, "#2a7a98");
      g.addColorStop(1, "#174e6a");
      ctx.fillStyle = g;
      ctx.fillRect(0, 0, w, h);
      ctx.strokeStyle = "rgba(226,240,246,0.28)";
      ctx.lineWidth = 2;
      for (let i = 0; i < 22; i++) {
        ctx.beginPath();
        ctx.moveTo(0, 6 + i * 6);
        ctx.bezierCurveTo(28, 2 + i * 6, 78, 12 + i * 6, 128, 6 + i * 6);
        ctx.stroke();
      }
    }, 128, 128, 8, 12);
    textures.market = canvasTexture((ctx, w, h) => {
      ctx.fillStyle = "#9b1d2a";
      ctx.fillRect(0, 0, w, h);
      ctx.fillStyle = "#f3c14a";
      ctx.fillRect(0, 0, w, 10);
      ctx.fillRect(0, h - 10, w, 10);
      ctx.fillStyle = "#fff6de";
      ctx.font = "bold 54px Trebuchet MS, sans-serif";
      ctx.textAlign = "center";
      ctx.fillText("PUBLIC MARKET", w / 2, 68);
      ctx.font = "bold 32px Trebuchet MS, sans-serif";
      ctx.fillText("CENTER", w / 2, 108);
    }, 640, 140, 1, 1);
    textures.stone = canvasTexture((ctx, w, h) => {
      ctx.fillStyle = "#cbb89a";
      ctx.fillRect(0, 0, w, h);
      for (let y = 0; y < h; y += 12) {
        const offset = (y / 12) % 2 ? 10 : 0;
        for (let x = -10; x < w; x += 20) {
          ctx.fillStyle = ((x + y) % 40 === 0) ? "#d8c6a8" : "#c2ad8e";
          ctx.fillRect(x + offset, y + 1, 18, 10);
        }
      }
    }, 80, 80, 3, 4);
    textures.produce = canvasTexture((ctx, w, h) => {
      ctx.fillStyle = "#6b4428";
      ctx.fillRect(0, 0, w, h);
      const colors = ["#d23b32", "#e0b13a", "#3d8a4a", "#e07aa0", "#f0efe6", "#c44536", "#7aa03a"];
      for (let i = 0; i < 48; i++) {
        ctx.fillStyle = colors[i % colors.length];
        ctx.beginPath();
        ctx.arc(8 + (i % 8) * 15, 10 + Math.floor(i / 8) * 14, 5.5, 0, Math.PI * 2);
        ctx.fill();
      }
    }, 128, 96, 1, 1);
    textures.grass = canvasTexture((ctx, w, h) => {
      ctx.fillStyle = "#5d8a4c";
      ctx.fillRect(0, 0, w, h);
      for (let i = 0; i < 80; i++) {
        ctx.fillStyle = i % 2 ? "#6a9856" : "#527a42";
        ctx.fillRect(Math.random() * w, Math.random() * h, 3, 3);
      }
    }, 64, 64, 8, 8);
  }

  function mat(color, extras) {
    return new THREE.MeshLambertMaterial(Object.assign({ color: color }, extras || {}));
  }

  function texMat(map, color) {
    return new THREE.MeshLambertMaterial({ map: map, color: color || 0xffffff });
  }

  function box(w, h, d, material) {
    const mesh = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), material);
    mesh.castShadow = true;
    mesh.receiveShadow = true;
    return mesh;
  }

  function makeLabel(text) {
    const canvas = document.createElement("canvas");
    canvas.width = 512;
    canvas.height = 128;
    const ctx = canvas.getContext("2d");
    ctx.fillStyle = "rgba(18, 32, 42, 0.78)";
    ctx.fillRect(8, 28, 496, 72);
    ctx.fillStyle = "#fff8e8";
    ctx.font = "bold 36px Trebuchet MS, sans-serif";
    ctx.textAlign = "center";
    ctx.textBaseline = "middle";
    ctx.fillText(text, 256, 66);
    const tex = new THREE.CanvasTexture(canvas);
    const sprite = new THREE.Sprite(new THREE.SpriteMaterial({ map: tex, transparent: true }));
    sprite.scale.set(7.2, 1.8, 1);
    labels.push(sprite);
    return sprite;
  }

  function addWindow(group, x, y, z, w, h) {
    const pane = box(w, h, 0.08, mat(0x9ec4d6));
    pane.position.set(x, y, z);
    group.add(pane);
  }

  function addBuilding(scene, x, z, w, d, h, kind, face) {
    face = face || "z+";
    const y = terrainHeight(x, z);
    const group = new THREE.Group();
    const facade = kind === "glass" ? textures.glass : kind === "brick" ? textures.brick : kind === "stone" ? textures.stone : textures.siding;
    const tint = kind === "glass" ? 0xd7e6ef : kind === "stone" ? 0xf0e6d4 : 0xffffff;
    const body = box(w, h, d, texMat(facade, tint));
    body.position.y = h / 2;
    group.add(body);
    const storeColor = kind === "glass" ? 0x1b2c38 : kind === "stone" ? 0x5a4638 : 0x3d261c;
    const store = box(w + 0.16, 3.4, d + 0.16, mat(storeColor));
    store.position.y = 1.7;
    group.add(store);
    const awningColors = [0xb4232c, 0x1c6d88, 0xc47a22, 0x2f6a48, 0x6b3a78];
    const awningColor = awningColors[Math.abs(Math.round(x + z)) % awningColors.length];
    function addStorefront(alongX, sign) {
      const frontW = alongX ? w * 0.78 : d * 0.78;
      const glassFront = box(alongX ? frontW : 0.1, 2.25, alongX ? 0.1 : frontW, mat(0x9ec9da));
      const door = box(alongX ? 1.25 : 0.12, 2.3, alongX ? 0.12 : 1.25, mat(0x2a211c));
      const awning = box(alongX ? w * 0.92 : 1.55, 0.18, alongX ? 1.55 : d * 0.92, mat(awningColor));
      const shopBand = box(alongX ? w * 0.7 : 0.12, 0.42, alongX ? 0.12 : d * 0.7, mat(0xf3e2b8));
      if (alongX) {
        glassFront.position.set(0, 1.65, sign * (d / 2 + 0.08));
        door.position.set(0, 1.2, sign * (d / 2 + 0.1));
        awning.position.set(0, 3.28, sign * (d / 2 + 0.72));
        shopBand.position.set(0, 3.55, sign * (d / 2 + 0.08));
      } else {
        glassFront.position.set(sign * (w / 2 + 0.08), 1.65, 0);
        door.position.set(sign * (w / 2 + 0.1), 1.2, 0);
        awning.position.set(sign * (w / 2 + 0.72), 3.28, 0);
        shopBand.position.set(sign * (w / 2 + 0.08), 3.55, 0);
      }
      group.add(glassFront);
      group.add(door);
      group.add(awning);
      group.add(shopBand);
    }
    addStorefront(true, 1);
    addStorefront(true, -1);
    addStorefront(false, 1);
    addStorefront(false, -1);
    const cornice = box(w + 0.55, 0.38, d + 0.55, mat(kind === "brick" ? 0x6a3428 : 0x2c3844));
    cornice.position.y = h - 0.1;
    group.add(cornice);
    const roof = box(w + 0.35, 0.42, d + 0.35, mat(0x243038));
    roof.position.y = h + 0.28;
    group.add(roof);
    if (h > 22) {
      const mech = box(w * 0.32, 1.8, d * 0.32, mat(0x6a727a));
      mech.position.set(w * 0.16, h + 1.2, 0);
      group.add(mech);
    }
    if (h > 34) {
      const crown = box(w * 0.62, 4.2, d * 0.62, texMat(textures.glass, 0xd5e7f0));
      crown.position.y = h + 2.4;
      group.add(crown);
    }
    addFoundation(scene, x, z, w, d);
    group.position.set(x, y, z);
    scene.add(group);
    addCollider(x, z, w + 0.6, d + 0.6);
    return group;
  }

  function addFoundation(scene, x, z, w, d) {
    const y = terrainHeight(x, z);
    const pad = new THREE.Mesh(new THREE.BoxGeometry(w + 1.8, 0.7, d + 1.8), texMat(textures.sidewalk));
    pad.position.set(x, y - 0.28, z);
    pad.receiveShadow = true;
    scene.add(pad);
  }

  function addHouse(scene, x, z, w, d, wall, roofColor) {
    const y = terrainHeight(x, z);
    const group = new THREE.Group();
    const body = box(w, 5.4, d, texMat(textures.siding, wall));
    body.position.y = 2.7;
    group.add(body);
    const shape = new THREE.Shape();
    const hw = w / 2 + 0.45;
    shape.moveTo(-hw, 0);
    shape.lineTo(0, 2.8);
    shape.lineTo(hw, 0);
    shape.closePath();
    const roofGeo = new THREE.ExtrudeGeometry(shape, { depth: d + 0.7, bevelEnabled: false });
    const roof = new THREE.Mesh(roofGeo, mat(roofColor));
    roof.position.set(0, 5.35, -(d + 0.7) / 2);
    roof.castShadow = true;
    group.add(roof);
    const chimney = box(0.7, 1.8, 0.7, mat(0x7a4a3a));
    chimney.position.set(w * 0.28, 7.1, -d * 0.12);
    group.add(chimney);
    const porch = box(w * 0.62, 0.18, 2.1, mat(0xb08968));
    porch.position.set(0, 0.18, d / 2 + 0.95);
    group.add(porch);
    const postL = box(0.18, 2.4, 0.18, mat(0xf4efe4));
    postL.position.set(-w * 0.24, 1.35, d / 2 + 1.7);
    group.add(postL);
    const postR = postL.clone();
    postR.position.x = w * 0.24;
    group.add(postR);
    const porchRoof = box(w * 0.7, 0.16, 2.3, mat(roofColor));
    porchRoof.position.set(0, 2.65, d / 2 + 1.05);
    group.add(porchRoof);
    const steps = box(1.6, 0.28, 0.9, mat(0xcfc6b8));
    steps.position.set(0, 0.16, d / 2 + 2.15);
    group.add(steps);
    const door = box(1.15, 2.3, 0.12, mat(0x5a3424));
    door.position.set(0, 1.25, d / 2 + 0.08);
    group.add(door);
    addWindow(group, -w * 0.28, 2.9, d / 2 + 0.06, 1.3, 1.4);
    addWindow(group, w * 0.28, 2.9, d / 2 + 0.06, 1.3, 1.4);
    addWindow(group, -w * 0.28, 4.55, d / 2 + 0.06, 1.15, 1.15);
    addWindow(group, w * 0.28, 4.55, d / 2 + 0.06, 1.15, 1.15);
    const shutterL = box(0.18, 1.4, 0.08, mat(0x3d5a48));
    shutterL.position.set(-w * 0.4, 2.9, d / 2 + 0.08);
    group.add(shutterL);
    const shutterR = shutterL.clone();
    shutterR.position.x = w * 0.4;
    group.add(shutterR);
    addFoundation(scene, x, z, w + 1.2, d + 1.2);
    const yard = new THREE.Mesh(new THREE.BoxGeometry(w + 5.5, 0.12, d + 5.2), texMat(textures.grass));
    yard.position.set(x, y + 0.02, z);
    yard.receiveShadow = true;
    scene.add(yard);
    group.position.set(x, y, z);
    scene.add(group);
    addCollider(x, z, w + 0.5, d + 0.5);
  }

  function addTree(scene, x, z, kind) {
    if (blocked(x, z, 0.4)) return;
    const y = terrainHeight(x, z);
    const trunk = new THREE.Mesh(new THREE.CylinderGeometry(0.18, 0.26, 2.1, 6), mat(0x5a3b24));
    trunk.position.set(x, y + 1.05, z);
    scene.add(trunk);
    if (kind === "pine") {
      trunk.scale.set(1, 1.5, 1);
      trunk.position.y = y + 1.55;
      const lower = new THREE.Mesh(new THREE.ConeGeometry(1.7, 3.4, 7), mat(0x1a4d30));
      lower.position.set(x, y + 3.4, z);
      scene.add(lower);
      const mid = new THREE.Mesh(new THREE.ConeGeometry(1.3, 2.8, 7), mat(0x21603a));
      mid.position.set(x, y + 5.2, z);
      scene.add(mid);
      const upper = new THREE.Mesh(new THREE.ConeGeometry(0.85, 2.2, 7), mat(0x2a7044));
      upper.position.set(x, y + 6.8, z);
      scene.add(upper);
    } else {
      const crown = new THREE.Mesh(new THREE.SphereGeometry(1.55, 10, 8), mat(0x3f8248));
      crown.scale.set(1.15, 0.85, 1.1);
      crown.position.set(x, y + 3.5, z);
      scene.add(crown);
      const crown2 = new THREE.Mesh(new THREE.SphereGeometry(1.2, 8, 8), mat(0x4d9154));
      crown2.position.set(x + 0.7, y + 4.2, z - 0.35);
      scene.add(crown2);
      const crown3 = new THREE.Mesh(new THREE.SphereGeometry(0.95, 8, 8), mat(0x356e3c));
      crown3.position.set(x - 0.65, y + 4.0, z + 0.4);
      scene.add(crown3);
    }
  }

  function addStreet(scene, x, z, w, d) {
    const horiz = w >= d;
    const length = horiz ? w : d;
    const width = horiz ? d : w;
    let minY = Infinity;
    let maxY = -Infinity;
    const samples = Math.max(2, Math.round(length / 4));
    for (let i = 0; i <= samples; i++) {
      const t = -length / 2 + (length * i) / samples;
      const h = terrainHeight(horiz ? x + t : x, horiz ? z : z + t);
      minY = Math.min(minY, h);
      maxY = Math.max(maxY, h);
    }
    if (maxY - minY < 0.32) {
      const y = (minY + maxY) / 2 + 0.08;
      const road = new THREE.Mesh(
        new THREE.BoxGeometry(horiz ? length : width, 0.16, horiz ? width : length),
        texMat(textures.asphalt)
      );
      road.position.set(x, y, z);
      road.receiveShadow = true;
      scene.add(road);
      const side = width / 2 + 1.25;
      const walkGeo = new THREE.BoxGeometry(horiz ? length : 2.3, 0.16, horiz ? 2.3 : length);
      const walkA = new THREE.Mesh(walkGeo, texMat(textures.sidewalk));
      const walkB = new THREE.Mesh(walkGeo, texMat(textures.sidewalk));
      if (horiz) {
        walkA.position.set(x, y + 0.05, z + side);
        walkB.position.set(x, y + 0.05, z - side);
      } else {
        walkA.position.set(x + side, y + 0.05, z);
        walkB.position.set(x - side, y + 0.05, z);
      }
      scene.add(walkA);
      scene.add(walkB);
      for (let t = -length / 2 + 3; t < length / 2 - 2; t += 8) {
        const dash = box(horiz ? 2.4 : 0.2, 0.04, horiz ? 0.2 : 2.4, mat(0xe6d27a));
        dash.position.set(horiz ? x + t : x, y + 0.12, horiz ? z : z + t);
        scene.add(dash);
      }
      return;
    }
    const steps = Math.max(1, Math.round(length / 5));
    const step = length / steps;
    for (let i = 0; i < steps; i++) {
      const a = -length / 2 + i * step;
      const b = a + step;
      const mid = (a + b) / 2;
      const x0 = horiz ? x + a : x;
      const z0 = horiz ? z : z + a;
      const x1 = horiz ? x + b : x;
      const z1 = horiz ? z : z + b;
      const xm = horiz ? x + mid : x;
      const zm = horiz ? z : z + mid;
      const y0 = terrainHeight(x0, z0);
      const y1 = terrainHeight(x1, z1);
      const y = (y0 + y1) / 2 + 0.08;
      const rise = y1 - y0;
      const road = new THREE.Mesh(
        new THREE.BoxGeometry(horiz ? step + 0.12 : width, 0.16, horiz ? width : step + 0.12),
        texMat(textures.asphalt)
      );
      road.position.set(xm, y, zm);
      if (horiz) road.rotation.z = Math.atan2(rise, step);
      else road.rotation.x = -Math.atan2(rise, step);
      road.receiveShadow = true;
      scene.add(road);

      const side = width / 2 + 1.25;
      const walkGeo = new THREE.BoxGeometry(horiz ? step + 0.12 : 2.3, 0.16, horiz ? 2.3 : step + 0.12);
      const walkA = new THREE.Mesh(walkGeo, texMat(textures.sidewalk));
      const walkB = new THREE.Mesh(walkGeo, texMat(textures.sidewalk));
      if (horiz) {
        walkA.position.set(xm, y + 0.05, zm + side);
        walkB.position.set(xm, y + 0.05, zm - side);
        walkA.rotation.z = road.rotation.z;
        walkB.rotation.z = road.rotation.z;
      } else {
        walkA.position.set(xm + side, y + 0.05, zm);
        walkB.position.set(xm - side, y + 0.05, zm);
        walkA.rotation.x = road.rotation.x;
        walkB.rotation.x = road.rotation.x;
      }
      scene.add(walkA);
      scene.add(walkB);

      if (i % 2 === 0) {
        const dash = box(horiz ? Math.min(2.4, step * 0.42) : 0.2, 0.04, horiz ? 0.2 : Math.min(2.4, step * 0.42), mat(0xe6d27a));
        dash.position.set(xm, y + 0.12, zm);
        if (horiz) dash.rotation.z = road.rotation.z;
        else dash.rotation.x = road.rotation.x;
        scene.add(dash);
      }
    }
  }

  function addCrosswalk(scene, x, z, alongX) {
    const y = terrainHeight(x, z) + 0.13;
    for (let i = -4; i <= 4; i++) {
      const stripe = box(alongX ? 0.55 : 3.4, 0.03, alongX ? 3.4 : 0.55, mat(0xf4f1e8));
      stripe.position.set(alongX ? x + i * 0.9 : x, y, alongX ? z : z + i * 0.9);
      scene.add(stripe);
    }
  }

  function addLamp(scene, x, z) {
    const y = terrainHeight(x, z);
    const pole = new THREE.Mesh(new THREE.CylinderGeometry(0.08, 0.11, 4.8, 6), mat(0x2b3138));
    pole.position.set(x, y + 2.4, z);
    scene.add(pole);
    const lamp = new THREE.Mesh(new THREE.SphereGeometry(0.24, 8, 8), mat(0xf4e4ae));
    lamp.position.set(x, y + 4.9, z);
    scene.add(lamp);
  }

  function addParkedCar(scene, x, z, color, rot) {
    const y = terrainHeight(x, z);
    const group = new THREE.Group();
    const body = box(1.7, 0.65, 3.5, mat(color));
    body.position.y = 0.48;
    group.add(body);
    const cabin = box(1.5, 0.55, 1.6, mat(0x9ec4d8));
    cabin.position.set(0, 1.0, -0.15);
    group.add(cabin);
    group.position.set(x, y, z);
    group.rotation.y = rot || 0;
    scene.add(group);
  }

  function addPlaceMarker(scene, place) {
    const doorX = place.doorX != null ? place.doorX : place.x;
    const doorZ = place.doorZ != null ? place.doorZ : place.z + 7;
    const doorY = terrainHeight(doorX, doorZ);
    const pad = new THREE.Mesh(new THREE.CylinderGeometry(1.15, 1.15, 0.1, 16), mat(0xe8c15a));
    pad.position.set(doorX, doorY + 0.16, doorZ);
    scene.add(pad);
    const label = makeLabel(place.name);
    label.position.set(place.x, terrainHeight(place.x, place.z) + 13, place.z);
    scene.add(label);
    places.push({ id: place.id, name: place.name, district: place.district, x: doorX, z: doorZ });
  }

  function addSign(scene, map, x, y, z, w, h, rotY) {
    const sign = new THREE.Mesh(new THREE.PlaneGeometry(w, h), new THREE.MeshLambertMaterial({ map: map }));
    sign.position.set(x, y, z);
    sign.rotation.y = rotY || 0;
    scene.add(sign);
    return sign;
  }

  function buildNeedle(scene) {
    const x = 8;
    const z = -78;
    const y = terrainHeight(x, z);
    const lawn = new THREE.Mesh(new THREE.CylinderGeometry(22, 22, 0.22, 28), texMat(textures.grass));
    lawn.position.set(x, y + 0.08, z);
    scene.add(lawn);
    const plaza = new THREE.Mesh(new THREE.CylinderGeometry(11, 11, 0.28, 24), texMat(textures.sidewalk));
    plaza.position.set(x, y + 0.16, z);
    scene.add(plaza);
    const path = new THREE.Mesh(new THREE.BoxGeometry(6, 0.16, 28), texMat(textures.sidewalk));
    path.position.set(x, terrainHeight(x, -56) + 0.1, -56);
    scene.add(path);
    const group = new THREE.Group();
    for (let i = 0; i < 3; i++) {
      const a = (i / 3) * Math.PI * 2 + 0.4;
      const leg = new THREE.Mesh(new THREE.CylinderGeometry(0.42, 1.05, 40, 10), mat(0xe8edf1));
      leg.position.set(Math.cos(a) * 5.2, 20, Math.sin(a) * 5.2);
      leg.rotation.z = Math.cos(a) * 0.12;
      leg.rotation.x = -Math.sin(a) * 0.12;
      group.add(leg);
    }
    const waist = new THREE.Mesh(new THREE.CylinderGeometry(2.2, 3.4, 4.2, 12), mat(0xdfe6eb));
    waist.position.y = 28;
    group.add(waist);
    const saucer = new THREE.Mesh(new THREE.CylinderGeometry(11.4, 8.6, 3.6, 24), mat(0xf7fafc));
    saucer.position.y = 40.2;
    group.add(saucer);
    const halo = new THREE.Mesh(new THREE.TorusGeometry(10.6, 0.38, 10, 28), mat(0xc5ced6));
    halo.rotation.x = Math.PI / 2;
    halo.position.y = 40.2;
    group.add(halo);
    const deck = new THREE.Mesh(new THREE.CylinderGeometry(7.4, 7.4, 1.4, 20), mat(0x8fb4c4));
    deck.position.y = 42.2;
    group.add(deck);
    const spire = new THREE.Mesh(new THREE.CylinderGeometry(0.22, 1.15, 14, 10), mat(0xd5dce2));
    spire.position.y = 49.4;
    group.add(spire);
    group.position.set(x, y, z);
    scene.add(group);
    addCollider(x, z, 9, 9);
    for (let i = 0; i < 10; i++) {
      const a = (i / 10) * Math.PI * 2;
      addTree(scene, x + Math.cos(a) * 18.5, z + Math.sin(a) * 18.5, "leaf");
    }
    addBuilding(scene, 40, -58, 14, 12, 8, "brick");
    addBuilding(scene, -22, -56, 12, 11, 7, "glass");
  }

  function buildWheel(scene) {
    const x = -90;
    const z = 8;
    const group = new THREE.Group();
    const rim = new THREE.Mesh(new THREE.TorusGeometry(12.2, 0.42, 10, 36), mat(0xf3f6f9));
    rim.rotation.y = Math.PI / 2;
    group.add(rim);
    const hub = new THREE.Mesh(new THREE.CylinderGeometry(0.85, 0.85, 2.6, 12), mat(0x8b959e));
    hub.rotation.z = Math.PI / 2;
    group.add(hub);
    for (let i = 0; i < 16; i++) {
      const a = (i / 16) * Math.PI * 2;
      const spoke = new THREE.Mesh(new THREE.CylinderGeometry(0.08, 0.08, 12.0, 6), mat(0xd7dee5));
      spoke.position.set(0, Math.sin(a) * 6.0, Math.cos(a) * 6.0);
      spoke.rotation.x = a;
      group.add(spoke);
      const cabin = box(2.1, 2.2, 1.9, mat(i % 2 ? 0xc44536 : 0xf2c14e));
      cabin.position.set(0, Math.sin(a) * 12.2, Math.cos(a) * 12.2);
      group.add(cabin);
      const cabinGlass = box(1.2, 0.7, 1.55, mat(0x9ec9da));
      cabinGlass.position.set(0, Math.sin(a) * 12.2 + 0.15, Math.cos(a) * 12.2);
      group.add(cabinGlass);
    }
    const supportL = box(0.55, 13.4, 0.55, mat(0x6d7780));
    supportL.position.set(-1.4, -6.2, 0);
    group.add(supportL);
    const supportR = supportL.clone();
    supportR.position.x = 1.4;
    group.add(supportR);
    group.position.set(x, 13.4, z);
    scene.add(group);
    addCollider(x, z, 5, 8);
  }

  function addMarketStall(scene, x, z, rot, awningColor) {
    const y = terrainHeight(x, z);
    const group = new THREE.Group();
    const counter = box(3.4, 1.15, 1.7, mat(0x8a5a34));
    counter.position.y = 0.7;
    group.add(counter);
    const back = box(3.4, 2.4, 0.18, mat(0x5a3424));
    back.position.set(0, 1.7, -0.85);
    group.add(back);
    const canopy = box(3.7, 0.12, 2.3, mat(awningColor));
    canopy.position.set(0, 2.7, 0.05);
    group.add(canopy);
    const produce = box(2.8, 0.28, 1.15, texMat(textures.produce));
    produce.position.set(0, 1.4, 0.15);
    group.add(produce);
    const crateA = box(0.7, 0.38, 0.55, mat(0x6f8f3a));
    crateA.position.set(-0.9, 1.62, 0.2);
    group.add(crateA);
    const crateB = box(0.7, 0.38, 0.55, mat(0xc44536));
    crateB.position.set(0.85, 1.62, 0.15);
    group.add(crateB);
    for (let p = 0; p < 4; p++) {
      const fruit = new THREE.Mesh(new THREE.SphereGeometry(0.14, 8, 6), mat(p % 2 ? 0xe0b13a : 0xd23b32));
      fruit.position.set(-1.05 + p * 0.28, 1.86, 0.28);
      group.add(fruit);
    }
    const flowers = new THREE.Mesh(new THREE.SphereGeometry(0.26, 8, 6), mat(0xe07aa0));
    flowers.position.set(1.15, 1.78, 0.35);
    group.add(flowers);
    group.position.set(x, y, z);
    group.rotation.y = rot;
    scene.add(group);
    const span = Math.abs(Math.sin(rot)) > 0.5 ? [1.8, 3.5] : [3.5, 1.8];
    addCollider(x, z, span[0], span[1]);
  }

  function buildPikePlace(scene) {
    const y = terrainHeight(-2, 28);
    const hall = box(16, 11, 26, texMat(textures.brick));
    hall.position.set(-16, y + 5.5, 28);
    scene.add(hall);
    addCollider(-16, 28, 16.4, 26.4);
    const hallRoof = box(17.2, 0.55, 27.2, mat(0x6b2a24));
    hallRoof.position.set(-16, y + 11.3, 28);
    scene.add(hallRoof);
    const annex = box(9, 8, 14, texMat(textures.brick));
    annex.position.set(17, terrainHeight(17, 32) + 4, 32);
    scene.add(annex);
    addCollider(17, 32, 9.4, 14.4);

    for (let i = 0; i < 7; i++) {
      const cz = 14 + i * 4.2;
      const colL = new THREE.Mesh(new THREE.CylinderGeometry(0.28, 0.32, 6.2, 8), mat(0xefe4d2));
      colL.position.set(-3.4, terrainHeight(-3.4, cz) + 3.1, cz);
      scene.add(colL);
      const colR = colL.clone();
      colR.position.x = 3.6;
      scene.add(colR);
    }
    const arcade = box(9.2, 0.38, 30, mat(0x7a4034));
    arcade.position.set(0.1, terrainHeight(0, 26) + 6.3, 26);
    scene.add(arcade);

    addSign(scene, textures.market, 18.4, terrainHeight(18, 8) + 6.8, 8.2, 16, 3.6, Math.PI / 2);
    const clockFace = new THREE.Mesh(new THREE.CylinderGeometry(1.25, 1.25, 0.28, 24), mat(0xf7f1e4));
    clockFace.rotation.z = Math.PI / 2;
    clockFace.position.set(18.6, terrainHeight(18, 8) + 9.5, 8.2);
    scene.add(clockFace);
    const clockRim = new THREE.Mesh(new THREE.TorusGeometry(1.32, 0.1, 8, 24), mat(0x2a211c));
    clockRim.rotation.y = Math.PI / 2;
    clockRim.position.set(18.75, terrainHeight(18, 8) + 9.5, 8.2);
    scene.add(clockRim);
    const hand = box(0.08, 0.8, 0.08, mat(0x222222));
    hand.position.set(18.82, terrainHeight(18, 8) + 9.75, 8.2);
    scene.add(hand);
    addMarketStall(scene, 12.2, -1.2, -Math.PI / 2, 0xd94b3a);
    addMarketStall(scene, 12.2, 22.6, -Math.PI / 2, 0x3d8a4a);
    addMarketStall(scene, 12.2, 26.8, -Math.PI / 2, 0xe0b13a);
    addMarketStall(scene, 6.6, -1.4, Math.PI / 2, 0xc44536);
    addMarketStall(scene, 6.6, 22.8, Math.PI / 2, 0xb84a7a);
    addSign(scene, textures.market, -7.8, y + 7.4, 14.8, 12, 2.8, Math.PI);

    const colors = [0xd94b3a, 0xe0b13a, 0x3d8a4a, 0xd97a2f, 0xc44536, 0x3d6d8c, 0xb84a7a, 0x2f6f62];
    for (let i = 0; i < 6; i++) {
      addMarketStall(scene, -1.6, 21 + i * 3.4, Math.PI / 2, colors[i % colors.length]);
      addMarketStall(scene, 5.6, 21 + i * 3.4, -Math.PI / 2, colors[(i + 3) % colors.length]);
    }

    const brickStreet = new THREE.Mesh(new THREE.BoxGeometry(22, 0.12, 32), texMat(textures.brick));
    brickStreet.position.set(2, terrainHeight(2, 24) + 0.1, 24);
    scene.add(brickStreet);

    const flowerCart = box(2.2, 1.1, 1.4, mat(0x6b4a32));
    flowerCart.position.set(4.6, terrainHeight(4.6, 19.4) + 0.7, 19.4);
    scene.add(flowerCart);
    const bouquet = box(1.8, 0.7, 1.1, mat(0xe07aa0));
    bouquet.position.set(4.6, terrainHeight(4.6, 19.4) + 1.5, 19.4);
    scene.add(bouquet);
    addCollider(4.6, 19.4, 2.4, 1.6);

    const fishCase = box(2.6, 1.2, 1.3, mat(0xd9e4ea));
    fishCase.position.set(11.2, terrainHeight(11.2, 33) + 0.8, 33);
    scene.add(fishCase);
    addCollider(11.2, 33, 2.8, 1.5);
  }

  function buildWaterfront(scene) {
    const pier = new THREE.Mesh(new THREE.BoxGeometry(58, 0.62, 46), texMat(textures.wood));
    pier.position.set(-74, 0.05, 8);
    pier.receiveShadow = true;
    scene.add(pier);
    const seawall = box(4.2, 2.4, 70, mat(0x8d8680));
    seawall.position.set(-50, -0.4, 8);
    scene.add(seawall);
    for (let i = 0; i < 10; i++) {
      const post = box(0.38, 1.6, 0.38, mat(0x5a4632));
      post.position.set(-101.5, 0.7, -12 + i * 4.6);
      scene.add(post);
      const rail = box(0.12, 0.12, 4.4, mat(0x9aa3ab));
      rail.position.set(-101.5, 1.4, -9.8 + i * 4.6);
      scene.add(rail);
    }
    const railFront = box(54, 0.12, 0.12, mat(0x9aa3ab));
    railFront.position.set(-74, 1.4, -14.4);
    scene.add(railFront);
    const railBack = railFront.clone();
    railBack.position.z = 30.2;
    scene.add(railBack);
    for (let i = 0; i < 5; i++) {
      const bench = box(2.6, 0.2, 0.75, mat(0x6b4a32));
      bench.position.set(-60, 0.62, -8 + i * 8);
      scene.add(bench);
      const lamp = addLamp;
      lamp(scene, -66, -10 + i * 8);
    }
    addBuilding(scene, -42, -10, 12, 10, 8, "brick");
    addBuilding(scene, -42, 26, 12, 10, 7, "brick");
    const kioskColors = [0xc44536, 0x1f6f8b, 0xd7a441];
    for (let i = 0; i < 3; i++) {
      const kx = -68;
      const kz = -8 + i * 12;
      const kiosk = box(3.2, 2.6, 2.6, mat(0xf4efe4));
      kiosk.position.set(kx, 1.7, kz);
      scene.add(kiosk);
      const awning = box(3.6, 0.16, 3.1, mat(kioskColors[i]));
      awning.position.set(kx, 3.1, kz);
      scene.add(awning);
      addCollider(kx, kz, 3.4, 2.8);
    }
    const boat = box(8, 1.4, 2.6, mat(0xf7f8fa));
    boat.position.set(-112, -0.7, -6);
    scene.add(boat);
    const boatCabin = box(2.4, 1.1, 1.8, mat(0x1f6f8b));
    boatCabin.position.set(-111, 0.4, -6);
    scene.add(boatCabin);
    const ferry = box(14, 2.6, 5.2, mat(0xf4f6f8));
    ferry.position.set(-112, -0.5, 18);
    scene.add(ferry);
    const stripe = box(14.1, 0.35, 5.3, mat(0x1f6f8b));
    stripe.position.set(-112, 0.2, 18);
    scene.add(stripe);
    const cabin = box(5.2, 1.8, 3.8, mat(0x1f6f8b));
    cabin.position.set(-110, 1.5, 18);
    scene.add(cabin);
    const funnel = new THREE.Mesh(new THREE.CylinderGeometry(0.45, 0.45, 2.2, 8), mat(0xc44536));
    funnel.position.set(-108, 3.2, 18);
    scene.add(funnel);
    const aquarium = box(14, 6.4, 10, texMat(textures.stone, 0xd7c4a4));
    aquarium.position.set(-72, 3.7, 24);
    scene.add(aquarium);
    addCollider(-72, 24, 14.4, 10.4);
    const aqRoof = box(15, 0.4, 11, mat(0x3a4a52));
    aqRoof.position.set(-72, 7.1, 24);
    scene.add(aqRoof);
    for (let i = 0; i < 4; i++) {
      const pane = box(1.6, 1.8, 0.1, mat(0x8ec4d4));
      pane.position.set(-77.2 + i * 3.2, 3.4, 29.1);
      scene.add(pane);
    }

    function mountain(mx, mz, r, h, color) {
      const peak = new THREE.Mesh(new THREE.ConeGeometry(r, h, 8), mat(color));
      peak.position.set(mx, h * 0.18, mz);
      scene.add(peak);
      const snow = new THREE.Mesh(new THREE.ConeGeometry(r * 0.34, h * 0.3, 8), mat(0xf4f7fa));
      snow.position.set(mx, h * 0.52, mz);
      scene.add(snow);
    }
    const ridge = box(28, 8, 240, mat(0x8ea0ae));
    ridge.position.set(-214, 1.4, 20);
    scene.add(ridge);
    for (let i = 0; i < 16; i++) {
      const mz = -78 + i * 13;
      const h = 16 + (i % 5) * 3.2 + Math.sin(i * 1.3) * 3;
      mountain(-206 - (i % 3) * 7, mz, 14 + (i % 4) * 3, h, i % 2 ? 0xb7c6d2 : 0xc5d2dc);
    }
    mountain(-228, -36, 22, 34, 0xd5dee6);
    mountain(-232, 42, 18, 28, 0xcfd8e0);
  }

  function groundColor(x, z) {
    if (x < -50) return new THREE.Color(0x2a6d8c);
    if (x > -22 && x < 22 && z > 6 && z < 42) return new THREE.Color(0x8a4034);
    if (x < -24) return new THREE.Color(0x6a645c);
    if (x > -8 && x < 28 && z < -42) return new THREE.Color(0x5d8a4c);
    if (x > 156) return new THREE.Color(0x5f8a4e);
    if (z > 100) return new THREE.Color(0x6d7278);
    return new THREE.Color(0xb7b1a6);
  }

  function addLotPad(scene, x, z, w, d) {
    const pad = new THREE.Mesh(new THREE.BoxGeometry(w, 0.08, d), texMat(textures.sidewalk));
    pad.position.set(x, terrainHeight(x, z) + 0.04, z);
    pad.receiveShadow = true;
    scene.add(pad);
  }

  function buildCity(scene) {
    makeTextures();
    const groundGeo = new THREE.PlaneGeometry(560, 400, 120, 86);
    groundGeo.rotateX(-Math.PI / 2);
    const pos = groundGeo.attributes.position;
    const colors = [];
    for (let i = 0; i < pos.count; i++) {
      const x = pos.getX(i) + 128;
      const z = pos.getZ(i) + 52;
      pos.setX(i, x);
      pos.setZ(i, z);
      pos.setY(i, onPier(x, z) ? 0.02 : terrainHeight(x, z));
      const c = groundColor(x, z);
      colors.push(c.r, c.g, c.b);
    }
    groundGeo.setAttribute("color", new THREE.Float32BufferAttribute(colors, 3));
    groundGeo.computeVertexNormals();
    const ground = new THREE.Mesh(groundGeo, new THREE.MeshLambertMaterial({ vertexColors: true }));
    ground.receiveShadow = true;
    scene.add(ground);

    const water = new THREE.Mesh(new THREE.PlaneGeometry(190, 380), texMat(textures.water));
    water.rotation.x = -Math.PI / 2;
    water.position.set(-138, -1.85, 52);
    scene.add(water);

    addStreet(scene, -32, 8, 14, 168);
    addStreet(scene, 40, 8, 12, 156);
    addStreet(scene, 70, 8, 12, 156);
    addStreet(scene, 100, 8, 12, 156);
    addStreet(scene, 130, 8, 12, 156);
    addStreet(scene, 88, -8, 168, 12);
    addStreet(scene, 88, 22, 188, 12);
    addStreet(scene, 88, 50, 168, 12);
    addStreet(scene, 88, -36, 120, 12);
    addStreet(scene, 8, -48, 12, 78);
    addStreet(scene, 198, 22, 13, 148);
    addStreet(scene, 250, 22, 120, 12);
    addStreet(scene, 250, -8, 90, 11);
    addStreet(scene, 292, 22, 12, 90);
    addStreet(scene, 92, 118, 13, 100);
    addStreet(scene, 118, 166, 70, 13);
    addStreet(scene, 160, 22, 86, 12);
    addStreet(scene, -8, 8, 48, 12);
    addStreet(scene, 22, 8, 36, 12);
    addStreet(scene, 2, 24, 7, 28);

    [[40, -8], [70, -8], [100, -8], [130, -8], [40, 22], [70, 22], [100, 22], [130, 22], [40, 50], [100, 50], [198, 22], [250, 22]].forEach((p) => {
      addCrosswalk(scene, p[0], p[1], p[0] === 198 || p[0] === 250 ? false : true);
    });

    const downtown = [
      [25, -28, 12, 14, 42, "stone", "z-"],
      [55, -28, 14, 16, 48, "glass", "z-"],
      [85, -28, 14, 16, 22, "brick", "z-"],
      [115, -28, 15, 16, 68, "glass", "z-"],
      [145, -28, 14, 16, 26, "glass", "z-"],
      [32, -2, 12, 8, 20, "brick", "z-"],
      [55, 6, 14, 14, 28, "glass", "z-"],
      [85, 6, 14, 14, 18, "brick", "z-"],
      [115, 6, 14, 14, 38, "glass", "z-"],
      [145, 6, 14, 14, 24, "brick", "z-"],
      [25, 36, 14, 14, 14, "brick", "z+"],
      [55, 36, 14, 14, 26, "glass", "z+"],
      [85, 36, 14, 14, 16, "brick", "z+"],
      [115, 36, 14, 14, 15, "brick", "z+"],
      [145, 36, 14, 14, 22, "glass", "z+"],
      [25, -48, 13, 11, 26, "glass", "z+"],
      [55, -48, 13, 12, 20, "brick", "z+"],
      [85, -48, 13, 12, 24, "glass", "z+"],
      [115, -48, 13, 12, 18, "brick", "z+"],
      [145, -48, 13, 12, 28, "glass", "z+"],
      [55, 64, 13, 12, 16, "brick", "z-"],
      [85, 64, 13, 12, 20, "glass", "z-"],
      [115, 64, 13, 12, 17, "brick", "z-"],
      [145, 64, 13, 12, 22, "glass", "z-"],
      [176, 40, 12, 10, 14, "brick", "x-"],
      [176, -4, 12, 10, 16, "glass", "x-"],
      [176, 8, 12, 10, 18, "brick", "x-"],
      [-20, -28, 12, 12, 12, "brick", "x+"],
      [-20, 48, 12, 11, 11, "brick", "x+"],
      [-38, -22, 11, 12, 10, "brick", "x+"],
      [-38, 40, 11, 12, 9, "brick", "x+"],
    ];
    downtown.forEach((b) => addBuilding(scene, b[0], b[1], b[2], b[3], b[4], b[5], b[6]));

    const smithY = terrainHeight(25, -28);
    const pyramid = new THREE.Mesh(new THREE.ConeGeometry(7.2, 8.5, 4), mat(0x6a4034));
    pyramid.rotation.y = Math.PI / 4;
    pyramid.position.set(25, smithY + 46.4, -28);
    scene.add(pyramid);

    const columbiaY = terrainHeight(115, -28);
    const setback = box(10, 10, 10, texMat(textures.glass, 0xcfe3ee));
    setback.position.set(115, columbiaY + 73.2, -28);
    scene.add(setback);
    const mast = new THREE.Mesh(new THREE.CylinderGeometry(0.18, 0.28, 8, 8), mat(0xd9dde2));
    mast.position.set(115, columbiaY + 82, -28);
    scene.add(mast);

    addBuilding(scene, 268, 52, 12, 12, 18, "brick");
    addBuilding(scene, 292, 42, 16, 12, 10, "brick");
    addBuilding(scene, 318, -26, 18, 13, 11, "brick");
    addBuilding(scene, 118, 180, 24, 14, 9, "glass");
    const lot = new THREE.Mesh(new THREE.BoxGeometry(64, 0.12, 32), texMat(textures.asphalt));
    lot.position.set(118, terrainHeight(118, 168) + 0.07, 168);
    scene.add(lot);
    for (let i = 0; i < 8; i++) addParkedCar(scene, 92 + (i % 4) * 8, 154 + Math.floor(i / 4) * 8, i % 2 ? 0x3d6d8c : 0xc9c2b4, Math.PI / 2);
    addBuilding(scene, 86, 180, 16, 12, 8, "brick");
    addBuilding(scene, 150, 180, 16, 12, 8, "brick");

    addBuilding(scene, 270, 28, 9, 8, 8, "brick");
    addHouse(scene, 252, 8, 10, 9, 0xf0d2ae, 0x8a3d2c);
    addHouse(scene, 228, 6, 9, 8, 0xe4c49a, 0x3d5a48);
    addHouse(scene, 234, 38, 9, 8, 0xd8b48c, 0x6b3a2c);
    addHouse(scene, 276, -24, 9, 8, 0xedd0aa, 0x4a4038);
    addHouse(scene, 246, -28, 10, 9, 0xe0c09a, 0x7a4030);
    addHouse(scene, 300, -42, 11, 10, 0xd7b48a, 0x3f5344);
    addHouse(scene, 214, 38, 9, 8, 0xe8c8a0, 0x6a4034);
    addHouse(scene, 214, 4, 9, 8, 0xf2d4b0, 0x3f5344);
    addHouse(scene, 276, 38, 9, 8, 0xe6c49c, 0x7a4030);
    addHouse(scene, 328, 40, 10, 9, 0xedd0aa, 0x4a4038);
    addHouse(scene, 328, -24, 9, 8, 0xe0c09a, 0x6b3a2c);

    buildPikePlace(scene);
    buildWaterfront(scene);
    buildNeedle(scene);
    buildWheel(scene);

    for (let i = 0; i < 22; i++) addTree(scene, 208 + (i % 7) * 16, -50 + Math.floor(i / 7) * 30, i % 3 === 0 ? "pine" : "leaf");
    for (let i = 0; i < 8; i++) addTree(scene, 220 + i * 14, 28, "leaf");
    for (let i = 0; i < 7; i++) addTree(scene, 236 + i * 12, -16, i % 2 ? "pine" : "leaf");
    for (let i = 0; i < 12; i++) addTree(scene, -36, -48 + i * 12, "leaf");
    for (let i = 0; i < 10; i++) addTree(scene, 186, -36 + i * 12, "leaf");
    for (let i = 0; i < 8; i++) addTree(scene, 168, 70 + i * 8, "leaf");
    for (let i = 0; i < 9; i++) addTree(scene, 168 + i * 8, 8, "leaf");
    for (let i = 0; i < 7; i++) addTree(scene, 170 + i * 10, 40, "leaf");
    for (let i = 0; i < 16; i++) addLamp(scene, 34 + (i % 8) * 16, -16 + Math.floor(i / 8) * 40);
    for (let i = 0; i < 8; i++) addLamp(scene, 198, -24 + i * 16);
    for (let i = 0; i < 6; i++) addLamp(scene, 214 + i * 18, 30);
    addParkedCar(scene, 46, 18.5, 0x3d6d8c, Math.PI / 2);
    addParkedCar(scene, 76, 26.5, 0xc9c2b4, Math.PI / 2);
    addParkedCar(scene, 106, -12.5, 0x8b3d3d, Math.PI / 2);
    addParkedCar(scene, 136, 26.5, 0x2f4f6f, Math.PI / 2);
    addParkedCar(scene, 46, -12.5, 0x4e6b52, Math.PI / 2);
    addParkedCar(scene, 204, 30, 0x4e6b52, Math.PI / 2);
    addParkedCar(scene, 256, 28, 0xd9d3c7, Math.PI / 2);
    addParkedCar(scene, -28, 20, 0xd9d3c7, 0);

    Object.keys(Data.PLACES).forEach((id) => addPlaceMarker(scene, Data.PLACES[id]));
  }

  function makePerson(stage) {
    const group = new THREE.Group();
    const scale = stage === "child" ? 0.82 : stage === "teen" ? 0.94 : 1.04;
    const body = new THREE.Mesh(new THREE.CapsuleGeometry(0.36, 0.88, 4, 8), mat(0x2b5f86));
    body.position.y = 0.95;
    group.add(body);
    const head = new THREE.Mesh(new THREE.SphereGeometry(0.3, 12, 12), mat(0xf0c7a0));
    head.position.y = 1.76;
    group.add(head);
    const hair = new THREE.Mesh(new THREE.SphereGeometry(0.31, 10, 8), mat(0x3a2a22));
    hair.position.y = 1.88;
    hair.scale.y = 0.55;
    group.add(hair);
    group.scale.setScalar(scale);
    return group;
  }

  function makeCar() {
    const group = new THREE.Group();
    const body = box(2.2, 0.7, 4.2, mat(0xc44536));
    body.position.y = 0.55;
    group.add(body);
    const cabin = box(1.9, 0.7, 2, mat(0x9ec4d8));
    cabin.position.set(0, 1.15, -0.2);
    group.add(cabin);
    group.visible = false;
    return group;
  }

  function createWorld(canvas) {
    const renderer = new THREE.WebGLRenderer({ canvas, antialias: true });
    renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
    renderer.shadowMap.enabled = true;
    renderer.setClearColor(0x8aa4b5, 1);

    const scene = new THREE.Scene();
    scene.fog = new THREE.Fog(0x93a9b6, 190, 520);
    scene.background = new THREE.Color(0x8aa4b5);

    const camera = new THREE.PerspectiveCamera(58, 1, 0.1, 900);
    scene.add(new THREE.HemisphereLight(0xe4eef4, 0x5d6b52, 1.08));
    const sun = new THREE.DirectionalLight(0xfff4dd, 0.82);
    sun.position.set(50, 90, 30);
    sun.castShadow = true;
    scene.add(sun);

    colliders.length = 0;
    places.length = 0;
    labels.length = 0;
    buildCity(scene);

    const player = {
      x: Data.PLACES.family.doorX,
      z: Data.PLACES.family.doorZ,
      yaw: -Math.PI / 2,
      driving: false,
    };
    let person = makePerson("child");
    scene.add(person);
    const instructor = makePerson("adult");
    instructor.traverse((child) => {
      if (child.isMesh && child.material && child.material.color && child.geometry && child.geometry.type === "CapsuleGeometry") {
        child.material = mat(0xc47a22);
      }
    });
    instructor.position.set(Data.PLACES.instructor.x, terrainHeight(Data.PLACES.instructor.x, Data.PLACES.instructor.z), Data.PLACES.instructor.z);
    instructor.rotation.y = Math.PI / 2;
    scene.add(instructor);
    const car = makeCar();
    scene.add(car);

    let lookYaw = player.yaw;
    let lookPitch = 0.12;
    let dragging = false;
    let lastX = 0;
    let lastY = 0;

    function resize() {
      const parent = canvas.parentElement;
      const w = Math.max(1, (parent && parent.clientWidth) || window.innerWidth);
      const h = Math.max(1, (parent && parent.clientHeight) || window.innerHeight);
      renderer.setSize(w, h, false);
      camera.aspect = w / h;
      camera.updateProjectionMatrix();
    }

    function setStage(stage) {
      scene.remove(person);
      person = makePerson(stage);
      scene.add(person);
    }

    function nearestPlace() {
      let best = null;
      let bestD = 8.5;
      places.forEach((place) => {
        const d = Math.hypot(player.x - place.x, player.z - place.z);
        if (d < bestD) {
          bestD = d;
          best = place;
        }
      });
      return best;
    }

    function districtName() {
      if (player.x < -30) return "Waterfront";
      if (player.z < -42 && player.x > -24 && player.x < 48) return "Seattle Center";
      if (player.x < 22) return "Pike Place";
      if (player.x < 168) return player.z > 100 ? "Auto row" : "Downtown";
      if (player.z < -20) return "Ballard edge";
      return "Capitol Hill";
    }

    function updateLabels() {
      labels.forEach((label) => {
        const dist = camera.position.distanceTo(label.position);
        label.visible = dist > 22 && dist < 90;
        if (!label.userData.base) label.userData.base = { x: label.scale.x, y: label.scale.y };
        const s = Math.max(0.55, Math.min(1.0, dist / 42));
        label.scale.set(label.userData.base.x * s, label.userData.base.y * s, 1);
      });
    }

    function cameraSpot(dist) {
      return {
        x: player.x - Math.sin(lookYaw) * dist,
        z: player.z - Math.cos(lookYaw) * dist,
      };
    }

    function update(dt, input) {
      const drive = !!input.driving;
      player.driving = drive;
      const speed = drive ? 42 : 16;
      const radius = drive ? 2.1 : 0.85;
      let mx = 0;
      let mz = 0;
      if (input.forward) { mx += Math.sin(lookYaw); mz += Math.cos(lookYaw); }
      if (input.back) { mx -= Math.sin(lookYaw); mz -= Math.cos(lookYaw); }
      if (input.left) { mx += Math.sin(lookYaw - Math.PI / 2); mz += Math.cos(lookYaw - Math.PI / 2); }
      if (input.right) { mx += Math.sin(lookYaw + Math.PI / 2); mz += Math.cos(lookYaw + Math.PI / 2); }
      const len = Math.hypot(mx, mz);
      if (len > 0) {
        mx = (mx / len) * speed * dt;
        mz = (mz / len) * speed * dt;
        if (!blocked(player.x + mx, player.z, radius)) player.x += mx;
        if (!blocked(player.x, player.z + mz, radius)) player.z += mz;
        player.yaw = Math.atan2(mx, mz);
      }

      const y = terrainHeight(player.x, player.z);
      person.visible = !drive;
      person.position.set(player.x, y, player.z);
      person.rotation.y = player.yaw;
      car.visible = drive;
      car.position.set(player.x, y, player.z);
      car.rotation.y = player.yaw;

      const nearNeedle = Math.hypot(player.x - 8, player.z + 78) < 28;
      const nearPike = player.x > -22 && player.x < 22 && player.z > 6 && player.z < 44;
      const nearWheel = player.x < -58;
      let camDist = drive ? 14 : nearNeedle ? 26 : nearPike ? 9.5 : nearWheel ? 13 : 12.5;
      const cameraBlocked = (x, z) => insideCollider(x, z, 0.85) || (x < -54 && !onPier(x, z));
      while (camDist > 2.6) {
        let clear = true;
        for (let s = 0.7; s <= camDist; s += 0.55) {
          const spot = cameraSpot(s);
          if (cameraBlocked(spot.x, spot.z)) {
            clear = false;
            break;
          }
        }
        if (clear) break;
        camDist -= 0.45;
      }
      const camHeight = drive ? 6.8 : nearNeedle ? 2.8 : nearPike ? 3.2 : 5.8;
      const pitch = lookPitch;
      const lookY = nearNeedle ? y + 11 + pitch * 4 : y + 1.7;
      let camX = player.x - Math.sin(lookYaw) * camDist;
      let camZ = player.z - Math.cos(lookYaw) * camDist;
      let camY = Math.max(terrainHeight(camX, camZ) + 2.4, y + camHeight + pitch * 2.6);
      if (cameraBlocked(camX, camZ)) {
        const sideX = player.x + Math.cos(lookYaw) * 9;
        const sideZ = player.z - Math.sin(lookYaw) * 9;
        const sideX2 = player.x - Math.cos(lookYaw) * 9;
        const sideZ2 = player.z + Math.sin(lookYaw) * 9;
        if (!cameraBlocked(sideX, sideZ)) {
          camX = sideX;
          camZ = sideZ;
          camY = y + 6.2;
        } else if (!cameraBlocked(sideX2, sideZ2)) {
          camX = sideX2;
          camZ = sideZ2;
          camY = y + 6.2;
        } else {
          camX = player.x - Math.sin(lookYaw) * 4;
          camZ = player.z - Math.cos(lookYaw) * 4;
          camY = y + 7.4;
        }
      }
      camera.position.set(camX, camY, camZ);
      camera.lookAt(
        player.x + Math.sin(lookYaw) * (nearNeedle ? 6 : 1.5),
        lookY,
        player.z + Math.cos(lookYaw) * (nearNeedle ? 6 : 1.5)
      );
      updateLabels();
    }

    function render() {
      renderer.render(scene, camera);
    }

    canvas.addEventListener("pointerdown", (event) => {
      dragging = true;
      lastX = event.clientX;
      lastY = event.clientY;
      canvas.setPointerCapture(event.pointerId);
    });
    canvas.addEventListener("pointermove", (event) => {
      if (!dragging) return;
      lookYaw -= (event.clientX - lastX) * 0.005;
      lookPitch = Math.max(-0.08, Math.min(0.85, lookPitch + (event.clientY - lastY) * 0.003));
      lastX = event.clientX;
      lastY = event.clientY;
    });
    canvas.addEventListener("pointerup", () => { dragging = false; });
    window.addEventListener("resize", resize);
    if (window.ResizeObserver) new ResizeObserver(resize).observe(canvas.parentElement || canvas);
    resize();

    return {
      player, resize, update, render, nearestPlace, districtName, setStage, terrainHeight,
    };
  }

  root.SeattleWorld = { createWorld, terrainHeight };
})(typeof window !== "undefined" ? window : globalThis);
