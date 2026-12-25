(function (root) {
  const THREE = root.THREE;
  const Data = root.SeattleData;

  const colliders = [];
  const places = [];
  const labels = [];

  function terrainHeight(x, z) {
    if (x < -50) return -2.4;
    let h = 0.2;
    if (x < -10) h = 0.15 + (x + 50) * 0.035;
    const hill = Math.max(0, (x - 168) / 78);
    h += hill * hill * 15;
    if (x > 250 && z < -18) h += 3.2;
    h += Math.sin(x * 0.028) * 0.18 + Math.cos(z * 0.022) * 0.14;
    return h;
  }

  function addCollider(x, z, w, d) {
    colliders.push({ minX: x - w / 2, maxX: x + w / 2, minZ: z - d / 2, maxZ: z + d / 2 });
  }

  function onPier(x, z) {
    return x > -90 && x < -48 && z > -10 && z < 24;
  }

  function blocked(x, z, radius) {
    if (x < -96 || x > 355 || z < -88 || z > 205) return true;
    if (x < -50 && !onPier(x, z)) return true;
    for (let i = 0; i < colliders.length; i++) {
      const c = colliders[i];
      if (x + radius > c.minX && x - radius < c.maxX && z + radius > c.minZ && z - radius < c.maxZ) return true;
    }
    return false;
  }

  function mat(color, extras) {
    return new THREE.MeshLambertMaterial(Object.assign({ color }, extras || {}));
  }

  function box(w, h, d, color) {
    const mesh = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), mat(color));
    mesh.castShadow = true;
    mesh.receiveShadow = true;
    return mesh;
  }

  function makeLabel(text, fill, bg) {
    const canvas = document.createElement("canvas");
    canvas.width = 512;
    canvas.height = 128;
    const ctx = canvas.getContext("2d");
    ctx.fillStyle = bg || "rgba(18, 32, 42, 0.82)";
    ctx.fillRect(8, 24, 496, 80);
    ctx.fillStyle = fill || "#f4f7fb";
    ctx.font = "bold 40px Trebuchet MS, sans-serif";
    ctx.textAlign = "center";
    ctx.textBaseline = "middle";
    ctx.fillText(text, 256, 66);
    const tex = new THREE.CanvasTexture(canvas);
    const sprite = new THREE.Sprite(new THREE.SpriteMaterial({ map: tex, transparent: true, depthTest: true }));
    sprite.scale.set(9, 2.2, 1);
    labels.push(sprite);
    return sprite;
  }

  function addWindows(group, w, h, d) {
    const winMat = mat(0xb7d4e4);
    const cols = Math.max(2, Math.floor(w / 3.4));
    const rows = Math.max(2, Math.floor(h / 3.6));
    for (let r = 0; r < rows; r++) {
      for (let c = 0; c < cols; c++) {
        const wx = -w / 2 + 1.5 + c * ((w - 2.4) / Math.max(1, cols - 1));
        const wy = 1.8 + r * ((h - 3.2) / Math.max(1, rows - 1));
        const front = new THREE.Mesh(new THREE.BoxGeometry(1.05, 1.25, 0.1), winMat);
        front.position.set(wx, wy, d / 2 + 0.05);
        group.add(front);
        const back = front.clone();
        back.position.z = -d / 2 - 0.05;
        group.add(back);
      }
    }
  }

  function addBuilding(scene, x, z, w, d, h, color) {
    const y = terrainHeight(x, z);
    const group = new THREE.Group();
    const body = box(w, h, d, color);
    body.position.y = h / 2;
    group.add(body);
    addWindows(group, w, h, d);
    const roof = box(w + 0.35, 0.4, d + 0.35, 0x31404c);
    roof.position.y = h + 0.18;
    group.add(roof);
    group.position.set(x, y, z);
    scene.add(group);
    addCollider(x, z, w + 0.8, d + 0.8);
    return group;
  }

  function addTree(scene, x, z, scale) {
    if (blocked(x, z, 0.4)) return;
    const y = terrainHeight(x, z);
    const s = scale || 1;
    const trunk = new THREE.Mesh(new THREE.CylinderGeometry(0.16 * s, 0.24 * s, 1.5 * s, 6), mat(0x5a3b24));
    trunk.position.set(x, y + 0.75 * s, z);
    scene.add(trunk);
    const leaves = new THREE.Mesh(new THREE.ConeGeometry(1.15 * s, 3.1 * s, 7), mat(0x1f5a38));
    leaves.position.set(x, y + 2.6 * s, z);
    scene.add(leaves);
  }

  function addStreet(scene, x, z, w, d) {
    const y = terrainHeight(x, z) + 0.05;
    const road = new THREE.Mesh(new THREE.BoxGeometry(w, 0.1, d), mat(0x3d434b));
    road.position.set(x, y, z);
    road.receiveShadow = true;
    scene.add(road);
    if (w > d) {
      const walkN = new THREE.Mesh(new THREE.BoxGeometry(w, 0.12, 1.5), mat(0xc5bfb4));
      walkN.position.set(x, y + 0.04, z + d / 2 + 0.85);
      scene.add(walkN);
      const walkS = walkN.clone();
      walkS.position.z = z - d / 2 - 0.85;
      scene.add(walkS);
    } else {
      const walkE = new THREE.Mesh(new THREE.BoxGeometry(1.5, 0.12, d), mat(0xc5bfb4));
      walkE.position.set(x + w / 2 + 0.85, y + 0.04, z);
      scene.add(walkE);
      const walkW = walkE.clone();
      walkW.position.x = x - w / 2 - 0.85;
      scene.add(walkW);
    }
  }

  function addLamp(scene, x, z) {
    const y = terrainHeight(x, z);
    const pole = new THREE.Mesh(new THREE.CylinderGeometry(0.08, 0.1, 4.4, 6), mat(0x2b3138));
    pole.position.set(x, y + 2.2, z);
    scene.add(pole);
    const lamp = new THREE.Mesh(new THREE.SphereGeometry(0.2, 8, 8), mat(0xf2e2a8));
    lamp.position.set(x, y + 4.45, z);
    scene.add(lamp);
  }

  function addParkedCar(scene, x, z, color) {
    const y = terrainHeight(x, z);
    const car = box(1.7, 0.7, 3.4, color);
    car.position.set(x, y + 0.45, z);
    scene.add(car);
  }

  function addPlaceMarker(scene, place) {
    const doorX = place.doorX != null ? place.doorX : place.x;
    const doorZ = place.doorZ != null ? place.doorZ : place.z + 7;
    const doorY = terrainHeight(doorX, doorZ);
    const pad = new THREE.Mesh(new THREE.CylinderGeometry(1.35, 1.35, 0.12, 16), mat(0xe8c15a));
    pad.position.set(doorX, doorY + 0.14, doorZ);
    scene.add(pad);
    const label = makeLabel(place.name, "#fff8e8", "rgba(28, 52, 68, 0.88)");
    label.position.set(place.x, terrainHeight(place.x, place.z) + 11, place.z);
    scene.add(label);
    places.push({
      id: place.id,
      name: place.name,
      district: place.district,
      x: doorX,
      z: doorZ,
    });
  }

  function buildNeedle(scene) {
    const x = 6;
    const z = -74;
    const y = terrainHeight(x, z) + 1.2;
    const group = new THREE.Group();
    for (let i = 0; i < 3; i++) {
      const leg = new THREE.Mesh(new THREE.CylinderGeometry(0.32, 0.65, 30, 6), mat(0xd9dde2));
      const a = (i / 3) * Math.PI * 2;
      leg.position.set(Math.cos(a) * 3.4, 15, Math.sin(a) * 3.4);
      group.add(leg);
    }
    const saucer = new THREE.Mesh(new THREE.CylinderGeometry(8, 6.4, 2.6, 18), mat(0xf0f3f6));
    saucer.position.y = 30;
    group.add(saucer);
    const top = new THREE.Mesh(new THREE.CylinderGeometry(0.35, 1.3, 9, 8), mat(0xcfd6dc));
    top.position.y = 35.5;
    group.add(top);
    group.position.set(x, y, z);
    scene.add(group);
    const label = makeLabel("Space Needle", "#f7fbff", "rgba(40, 58, 74, 0.8)");
    label.position.set(x, y + 44, z);
    scene.add(label);
  }

  function buildWheel(scene) {
    const x = -72;
    const z = 8;
    const group = new THREE.Group();
    const rim = new THREE.Mesh(new THREE.TorusGeometry(9.5, 0.3, 8, 28), mat(0xe8eef4));
    rim.rotation.y = Math.PI / 2;
    group.add(rim);
    for (let i = 0; i < 10; i++) {
      const a = (i / 10) * Math.PI * 2;
      const cabin = box(1.15, 1.15, 1.15, 0xc45c4a);
      cabin.position.set(0, Math.sin(a) * 9.5, Math.cos(a) * 9.5);
      group.add(cabin);
    }
    group.position.set(x, 11, z);
    scene.add(group);
    const label = makeLabel("Great Wheel", "#fff8e8", "rgba(28, 52, 68, 0.88)");
    label.position.set(x, 24, z);
    scene.add(label);
  }

  function buildPikePlace(scene) {
    addBuilding(scene, -2, 30, 26, 14, 8.5, 0xb23a32);
    const sign = makeLabel("PUBLIC MARKET", "#fff4d8", "#9b1d2a");
    sign.scale.set(12, 2.8, 1);
    sign.position.set(-2, terrainHeight(-2, 22) + 12.5, 22.2);
    scene.add(sign);
    const clock = new THREE.Mesh(new THREE.CylinderGeometry(1.4, 1.4, 0.35, 18), mat(0xf2efe6));
    clock.rotation.x = Math.PI / 2;
    clock.position.set(-2, terrainHeight(-2, 21.5) + 14.4, 21.6);
    scene.add(clock);
    for (let i = 0; i < 6; i++) {
      const stall = box(3, 2.2, 2.2, i % 2 ? 0xd9a15b : 0xc9844a);
      const sx = -14 + i * 5;
      stall.position.set(sx, terrainHeight(sx, 18.5) + 1.15, 18.5);
      scene.add(stall);
    }
  }

  function buildCity(scene) {
    const groundGeo = new THREE.PlaneGeometry(520, 360, 96, 72);
    groundGeo.rotateX(-Math.PI / 2);
    const pos = groundGeo.attributes.position;
    for (let i = 0; i < pos.count; i++) {
      const x = pos.getX(i) + 128;
      const z = pos.getZ(i) + 52;
      pos.setX(i, x);
      pos.setZ(i, z);
      pos.setY(i, terrainHeight(x, z));
    }
    groundGeo.computeVertexNormals();
    const ground = new THREE.Mesh(groundGeo, mat(0x6a875c));
    ground.receiveShadow = true;
    scene.add(ground);

    const water = new THREE.Mesh(
      new THREE.PlaneGeometry(150, 340),
      mat(0x2c6d8e, { transparent: true, opacity: 0.94 })
    );
    water.rotation.x = -Math.PI / 2;
    water.position.set(-118, -1.55, 52);
    scene.add(water);

    const pier = box(46, 0.55, 30, 0x8d8578);
    pier.position.set(-70, -0.15, 8);
    scene.add(pier);

    addStreet(scene, -28, 8, 16, 150);
    addStreet(scene, 40, 8, 11, 140);
    addStreet(scene, 70, 8, 11, 140);
    addStreet(scene, 100, 8, 11, 140);
    addStreet(scene, 130, 8, 11, 140);
    addStreet(scene, 88, -8, 150, 11);
    addStreet(scene, 88, 22, 170, 11);
    addStreet(scene, 88, 50, 150, 11);
    addStreet(scene, 198, 18, 12, 130);
    addStreet(scene, 160, 22, 70, 11);
    addStreet(scene, 92, 118, 12, 90);
    addStreet(scene, 92, 158, 90, 12);

    const downtown = [
      [25, -28, 14, 16, 30, 0x6d7d8c],
      [55, -28, 14, 16, 44, 0x4f6274],
      [115, -28, 14, 16, 50, 0x3f5366],
      [25, 6, 14, 14, 22, 0x8a7564],
      [55, 6, 14, 14, 28, 0x5c6e80],
      [85, 6, 14, 14, 20, 0x6b5a4c],
      [115, 6, 14, 14, 34, 0x516476],
      [145, 6, 14, 14, 24, 0x7b6a5a],
      [55, 36, 14, 14, 26, 0x4e6270],
      [85, 36, 14, 14, 16, 0x7d6b5c],
      [145, 36, 14, 14, 20, 0x6e7f8c],
    ];
    downtown.forEach((b) => addBuilding(scene, b[0], b[1], b[2], b[3], b[4], b[5]));

    addBuilding(scene, 85, -28, 14, 16, 18, 0x2f5278);
    addBuilding(scene, 115, 36, 14, 14, 13, 0x2f6b4f);
    addBuilding(scene, 145, -28, 14, 16, 20, 0x4a5564);
    addBuilding(scene, 25, 36, 14, 14, 12, 0x6b4c7a);
    addBuilding(scene, 25, -48, 13, 11, 20, 0x5a6d80);
    addBuilding(scene, 252, 16, 10, 9, 6.5, 0xd7b089);
    addBuilding(scene, 292, 40, 15, 11, 8, 0xc9b48a);
    addBuilding(scene, 318, -10, 16, 12, 9, 0x8aa0b4);
    addBuilding(scene, 268, 50, 11, 11, 13, 0xb08978);
    addBuilding(scene, 300, -44, 11, 10, 6.5, 0xc4a07a);
    addBuilding(scene, 118, 176, 20, 12, 7, 0x4d5966);
    addBuilding(scene, 228, 6, 9, 8, 6.4, 0xc9a37a);
    addBuilding(scene, 234, 36, 9, 8, 6.4, 0xb9926e);
    addBuilding(scene, 276, -4, 9, 8, 6.2, 0xd0ae86);
    addBuilding(scene, 246, -26, 10, 9, 6.5, 0xc29a74);
    addBuilding(scene, 176, 40, 12, 10, 10, 0x7a8680);
    addBuilding(scene, 176, -4, 12, 10, 12, 0x667684);

    buildPikePlace(scene);
    buildNeedle(scene);
    buildWheel(scene);

    for (let i = 0; i < 22; i++) addTree(scene, 214 + (i % 6) * 16, -46 + Math.floor(i / 6) * 26, 0.95);
    for (let i = 0; i < 8; i++) addTree(scene, -36, -36 + i * 14, 1);
    for (let i = 0; i < 10; i++) addLamp(scene, 40 + (i % 5) * 30, -16 + Math.floor(i / 5) * 40);
    addParkedCar(scene, 46, 16, 0x3d6d8c);
    addParkedCar(scene, 76, 28, 0xc9c2b4);
    addParkedCar(scene, 106, -2, 0x8b3d3d);
    addParkedCar(scene, 204, 30, 0x4e6b52);

    [
      ["1st Ave", 40, 8],
      ["2nd Ave", 70, 8],
      ["Pike St", 88, -8],
      ["Pine St", 88, 22],
      ["Broadway", 198, 18],
      ["Alaskan Way", -28, 8],
    ].forEach((row) => {
      const label = makeLabel(row[0], "#eef4f8", "rgba(20, 40, 32, 0.75)");
      label.scale.set(8, 1.9, 1);
      label.position.set(row[1], terrainHeight(row[1], row[2]) + 6.2, row[2]);
      scene.add(label);
    });

    Object.keys(Data.PLACES).forEach((id) => addPlaceMarker(scene, Data.PLACES[id]));
  }

  function makePerson(stage) {
    const group = new THREE.Group();
    const scale = stage === "child" ? 0.74 : stage === "teen" ? 0.9 : 1;
    const body = new THREE.Mesh(new THREE.CapsuleGeometry(0.36, 0.85, 4, 8), mat(0x2f6f9a));
    body.position.y = 0.92;
    group.add(body);
    const head = new THREE.Mesh(new THREE.SphereGeometry(0.3, 12, 12), mat(0xf0c7a0));
    head.position.y = 1.72;
    group.add(head);
    group.scale.setScalar(scale);
    return group;
  }

  function makeCar() {
    const group = new THREE.Group();
    const body = box(2.2, 0.7, 4.2, 0xc44536);
    body.position.y = 0.55;
    group.add(body);
    const cabin = box(1.9, 0.7, 2, 0x9ec4d8);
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
    scene.fog = new THREE.Fog(0x93a9b6, 140, 420);
    scene.background = new THREE.Color(0x8aa4b5);

    const camera = new THREE.PerspectiveCamera(52, 1, 0.1, 700);
    scene.add(new THREE.HemisphereLight(0xdde7ef, 0x5d6b52, 1));
    const sun = new THREE.DirectionalLight(0xfff4dd, 0.72);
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
    const car = makeCar();
    scene.add(car);

    let lookYaw = -Math.PI / 2;
    let lookPitch = 0.18;
    let dragging = false;
    let lastX = 0;
    let lastY = 0;

    function resize() {
      const w = canvas.clientWidth || window.innerWidth;
      const h = canvas.clientHeight || window.innerHeight;
      renderer.setSize(w, h, false);
      camera.aspect = w / Math.max(1, h);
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
      if (player.x < 22) return "Pike Place";
      if (player.x < 168) return player.z > 100 ? "Auto row" : "Downtown";
      if (player.z < -20) return "Ballard edge";
      return "Capitol Hill";
    }

    function updateLabels() {
      labels.forEach((label) => {
        const dist = camera.position.distanceTo(label.position);
        label.visible = dist > 16;
        if (!label.userData.base) label.userData.base = { x: label.scale.x, y: label.scale.y };
        const s = Math.max(0.7, Math.min(1.2, dist / 36));
        label.scale.set(label.userData.base.x * s, label.userData.base.y * s, 1);
      });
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

      const camDist = drive ? 13 : 11;
      const camHeight = drive ? 6.2 : 5.6;
      camera.position.set(
        player.x - Math.sin(lookYaw) * camDist,
        y + camHeight + lookPitch * 5,
        player.z - Math.cos(lookYaw) * camDist
      );
      camera.lookAt(player.x, y + 1.8, player.z);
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
      lookPitch = Math.max(-0.15, Math.min(0.55, lookPitch + (event.clientY - lastY) * 0.003));
      lastX = event.clientX;
      lastY = event.clientY;
    });
    canvas.addEventListener("pointerup", () => { dragging = false; });
    window.addEventListener("resize", resize);
    resize();

    return {
      player,
      resize,
      update,
      render,
      nearestPlace,
      districtName,
      setStage,
      terrainHeight,
    };
  }

  root.SeattleWorld = { createWorld, terrainHeight };
})(typeof window !== "undefined" ? window : globalThis);
