/* ============================================================
   scene.js — 3D Birthday Cafe (red / black)
   A cutaway "dollhouse" room: back wall + right wall, checker
   floor, neon sign, cake table, counter, and 🐻 / 🐇 mascots.
   ============================================================ */
(function () {
  'use strict';

  /* ── palette ──────────────────────────────────────────── */
  const C = {
    ink:      0x0a0a0c,
    inkWall:  0x17171d,
    inkWall2: 0x101014,
    inkTrim:  0x22222b,
    floorA:   0x14141a,
    floorB:   0x1f1f27,
    red:      0xe0344a,
    redDeep:  0xb3122b,
    redDark:  0x6e0a1c,
    cream:    0xf4efe7,
    creamDim: 0xd9cfc2,
    gold:     0xd9a441,
    warm:     0xffb27a,
  };

  /* ── tiny texture helpers ─────────────────────────────── */
  function canvasTex(w, h, draw, rx, ry) {
    const cv = document.createElement('canvas');
    cv.width = w; cv.height = h;
    draw(cv.getContext('2d'), w, h);
    const t = new THREE.CanvasTexture(cv);
    t.colorSpace = THREE.SRGBColorSpace;
    if (rx) { t.wrapS = t.wrapT = THREE.RepeatWrapping; t.repeat.set(rx, ry); }
    t.anisotropy = 8;
    return t;
  }

  function checkerTex() {
    return canvasTex(512, 512, (g, w, h) => {
      const n = 4, s = w / n;
      for (let i = 0; i < n; i++) for (let j = 0; j < n; j++) {
        g.fillStyle = (i + j) % 2 ? '#1f1f27' : '#131319';
        g.fillRect(i * s, j * s, s, s);
        // faint grout
        g.strokeStyle = 'rgba(0,0,0,.55)';
        g.lineWidth = 2;
        g.strokeRect(i * s + 1, j * s + 1, s - 2, s - 2);
        // whisper of red in a few tiles
        if ((i * 3 + j) % 7 === 0) {
          g.fillStyle = 'rgba(176,18,43,.055)';
          g.fillRect(i * s, j * s, s, s);
        }
      }
    }, 6, 6);
  }

  function dotWallTex() {
    return canvasTex(256, 256, (g, w, h) => {
      g.fillStyle = '#141419'; g.fillRect(0, 0, w, h);
      g.fillStyle = 'rgba(224,52,74,.16)';
      for (let x = 16; x < w; x += 44)
        for (let y = 16; y < h; y += 44) {
          g.beginPath(); g.arc(x, y, 5.5, 0, 7); g.fill();
        }
    }, 8, 4);
  }

  function neonTex(text, sub) {
    return canvasTex(1024, 384, (g, w, h) => {
      g.clearRect(0, 0, w, h);
      g.textAlign = 'center'; g.textBaseline = 'middle';
      // shrink to fit so the script never clips at the edges
      let size = 150;
      const font = (px) => 'italic 500 ' + px + 'px "Segoe Script","Brush Script MT",Georgia,serif';
      g.font = font(size);
      while (size > 60 && g.measureText(text).width > w - 90) {
        size -= 4; g.font = font(size);
      }
      // halo passes
      for (let i = 6; i > 0; i--) {
        g.shadowColor = 'rgba(224,52,74,' + (0.10 * i).toFixed(3) + ')';
        g.shadowBlur = 30 * i;
        g.fillStyle = '#ff5d70';
        g.fillText(text, w / 2, h / 2 - 34);
      }
      g.shadowBlur = 22; g.shadowColor = '#e0344a';
      g.fillStyle = '#fff3f4';
      g.fillText(text, w / 2, h / 2 - 34);
      // core
      g.shadowBlur = 0;
      g.fillStyle = '#ffffff';
      g.fillText(text, w / 2, h / 2 - 34);
      // subtitle
      g.shadowBlur = 12; g.shadowColor = 'rgba(224,52,74,.85)';
      g.fillStyle = '#ffd7de';
      g.font = '300 34px "Segoe UI",sans-serif';
      g.fillText(sub, w / 2, h / 2 + 82);
    });
  }

  function posterTex(kind) {
    return canvasTex(256, 320, (g, w, h) => {
      g.fillStyle = '#efe8dc'; g.fillRect(0, 0, w, h);
      g.strokeStyle = '#d8cfc0'; g.lineWidth = 6; g.strokeRect(3, 3, w - 6, h - 6);
      if (kind === 0) {
        g.fillStyle = '#1a1a20';
        g.beginPath(); g.arc(w / 2, h / 2 - 30, 54, 0, 7); g.fill();
        g.fillStyle = '#e0344a';
        g.beginPath(); g.arc(w / 2 - 18, h / 2 - 42, 9, 0, 7); g.fill();
        g.beginPath(); g.arc(w / 2 + 18, h / 2 - 42, 9, 0, 7); g.fill();
        g.strokeStyle = '#e0344a'; g.lineWidth = 5;
        g.beginPath(); g.arc(w / 2, h / 2 - 12, 24, 0.2, Math.PI - 0.2); g.stroke();
        g.fillStyle = '#6e6a63'; g.font = 'italic 22px Georgia,serif';
        g.textAlign = 'center'; g.fillText('kaka, 2026', w / 2, h - 44);
      } else {
        g.fillStyle = '#b3122b'; g.fillRect(24, 30, w - 48, h - 110);
        g.fillStyle = '#f4efe7';
        g.beginPath(); g.arc(w / 2, h / 2 - 34, 40, 0, 7); g.fill();
        g.fillStyle = '#6e0a1c'; g.font = 'italic 40px Georgia,serif';
        g.textAlign = 'center'; g.fillText('happy', w / 2, h / 2 - 26);
        g.fillStyle = '#7d766d'; g.font = '18px "Segoe UI",sans-serif';
        g.fillText('birthday cafe', w / 2, h - 34);
      }
    });
  }

  function photoTex() {
    return canvasTex(200, 200, (g, w, h) => {
      const grd = g.createLinearGradient(0, 0, w, h);
      grd.addColorStop(0, '#3a2029'); grd.addColorStop(1, '#141018');
      g.fillStyle = grd; g.fillRect(0, 0, w, h);
      g.fillStyle = 'rgba(244,239,231,.9)';
      g.beginPath(); g.arc(w / 2, h / 2 - 16, 30, 0, 7); g.fill();
      g.beginPath(); g.ellipse(w / 2, h / 2 + 44, 44, 32, 0, 0, 7); g.fill();
      g.fillStyle = '#e0344a';
      g.beginPath(); g.arc(w / 2 - 11, h / 2 - 22, 4, 0, 7); g.fill();
      g.beginPath(); g.arc(w / 2 + 11, h / 2 - 22, 4, 0, 7); g.fill();
    });
  }

  function letterTex() {
    return canvasTex(320, 420, (g, w, h) => {
      g.fillStyle = '#f7f1e4'; g.fillRect(0, 0, w, h);
      g.strokeStyle = 'rgba(110,10,28,.18)'; g.lineWidth = 2;
      for (let y = 96; y < h - 46; y += 30) {
        g.beginPath(); g.moveTo(30, y); g.lineTo(w - 30, y); g.stroke();
      }
      // a few loops that read as handwriting, not as text
      g.strokeStyle = 'rgba(40,28,30,.62)'; g.lineWidth = 3; g.lineCap = 'round';
      for (let r = 0; r < 6; r++) {
        const y = 104 + r * 30;
        g.beginPath();
        for (let x = 34; x < w - 40 - (r % 3) * 42; x += 12) {
          const yy = y - Math.sin(x * 0.35 + r) * 4;
          if (x === 34) g.moveTo(x, yy); else g.lineTo(x, yy);
        }
        g.stroke();
      }
      g.fillStyle = '#b3122b';
      g.beginPath(); g.arc(w - 58, h - 58, 9, 0, 7); g.fill();
      g.strokeStyle = '#b3122b'; g.lineWidth = 2.4;
      g.beginPath(); g.arc(w - 58, h - 58, 17, 0, 7); g.stroke();
    });
  }

  /* 真实照片：直接读 assets 里的图 */
  const fileLoader = new THREE.TextureLoader();
  function fileTex(name) {
    const t = fileLoader.load('assets/' + name);
    t.colorSpace = THREE.SRGBColorSpace;
    t.anisotropy = 8;
    return t;
  }
  /* 照片材质：图片解码完成前先显示暖白底，加载成功再贴上照片
     （避免空纹理被渲染成一块黑） */
  const photoMats = Object.create(null);
  const photoUsers = Object.create(null);
  const photoClones = Object.create(null);
  function photoMat(name) {
    if (photoMats[name]) return photoMats[name];
    const mat = new THREE.MeshBasicMaterial({ color: 0xf6ecdd });
    mat.userData = { photoName: name };
    photoMats[name] = mat;
    fileLoader.load('assets/' + name + '?v=4', (tex) => {
      tex.colorSpace = THREE.SRGBColorSpace;
      tex.anisotropy = 8;
      const img = tex.image;
      const ar = img && img.width && img.height ? img.width / img.height : 1;
      (photoUsers[name] || []).forEach(mesh => coverUV(mesh, ar));
      mat.map = tex;
      mat.color.set(0xffffff);
      mat.needsUpdate = true;
      (photoClones[name] || []).forEach(m => {
        m.map = tex; m.color.set(0xffffff); m.needsUpdate = true;
      });
    });
    return mat;
  }
  /* 按 cover 方式裁切 UV：照片比例和画框不一样时不会被拉变形 */
  function coverUV(mesh, ar) {
    const uv = mesh.geometry.attributes.uv;
    const box = mesh.userData.pw / mesh.userData.ph;
    let su = 1, sv = 1;
    if (ar > box) su = box / ar; else sv = ar / box;
    for (let i = 0; i < uv.count; i++) {
      uv.setXY(i, 0.5 + (uv.getX(i) - 0.5) * su, 0.5 + (uv.getY(i) - 0.5) * sv);
    }
    uv.needsUpdate = true;
  }
  function photoMesh(name, w, h) {
    const m = new THREE.Mesh(new THREE.PlaneGeometry(w, h), photoMat(name));
    m.userData.pw = w; m.userData.ph = h;
    (photoUsers[name] = photoUsers[name] || []).push(m);
    return m;
  }

  /* ── mesh helpers ──────────────────────────────────────── */
  const box = (w, h, d, mat, x, y, z) => {
    const m = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), mat);
    m.position.set(x, y, z); return m;
  };
  const cyl = (rt, rb, h, seg, mat, x, y, z) => {
    const m = new THREE.Mesh(new THREE.CylinderGeometry(rt, rb, h, seg), mat);
    m.position.set(x, y, z); return m;
  };
  const sph = (r, mat, x, y, z, sx, sy, sz, seg) => {
    const n = seg || 24;
    const m = new THREE.Mesh(new THREE.SphereGeometry(r, n, Math.round(n * 0.75)), mat);
    m.position.set(x, y, z);
    if (sx) m.scale.set(sx, sy, sz);
    return m;
  };
  /* 车削体：pts 是 [半径, 高度] 的轮廓，从下往上给，出来就是光滑的梨形 / 葫芦形 */
  const lathe = (pts, mat, seg, sx, sy, sz) => {
    const m = new THREE.Mesh(
      new THREE.LatheGeometry(pts.map(p => new THREE.Vector2(p[0], p[1])), seg || 36), mat);
    if (sx) m.scale.set(sx, sy, sz);
    return m;
  };
  /* 一撮毛 / 一片刘海：泪滴形，根部在原点，尖朝 +y */
  const _tuftCache = Object.create(null);
  function tuft(r, len, mat, flat) {
    const key = r + '|' + len;
    let geo = _tuftCache[key];
    if (!geo) {
      geo = new THREE.LatheGeometry([
        [0, 0], [r * 0.72, len * 0.06], [r, len * 0.3], [r * 0.86, len * 0.56],
        [r * 0.5, len * 0.82], [r * 0.16, len * 0.97], [0, len],
      ].map(p => new THREE.Vector2(p[0], p[1])), 16);
      _tuftCache[key] = geo;
    }
    const m = new THREE.Mesh(geo, mat);
    m.scale.set(1, 1, flat || 1);
    return m;
  }

  const M = {
    wall:   () => new THREE.MeshStandardMaterial({ color: C.inkWall, roughness: .92, metalness: 0 }),
    trim:   () => new THREE.MeshStandardMaterial({ color: C.inkTrim, roughness: .7 }),
    red:    () => new THREE.MeshStandardMaterial({ color: C.red, roughness: .55 }),
    redDp:  () => new THREE.MeshStandardMaterial({ color: C.redDeep, roughness: .6 }),
    cream:  () => new THREE.MeshStandardMaterial({ color: C.cream, roughness: .78 }),
    creamD: () => new THREE.MeshStandardMaterial({ color: C.creamDim, roughness: .8 }),
    dark:   () => new THREE.MeshStandardMaterial({ color: 0x0d0d11, roughness: .95 }),
    wood:   () => new THREE.MeshStandardMaterial({ color: 0x241a1a, roughness: .8 }),
    gold:   () => new THREE.MeshStandardMaterial({ color: C.gold, roughness: .35, metalness: .75 }),
    glass:  () => new THREE.MeshStandardMaterial({ color: 0xffffff, transparent: true, opacity: .22, roughness: .1, metalness: .1 }),
    bear:   () => new THREE.MeshStandardMaterial({ color: 0x342522, roughness: .95 }),
    bearM:  () => new THREE.MeshStandardMaterial({ color: 0xc9b5a4, roughness: .95 }),
    rabbit: () => new THREE.MeshStandardMaterial({ color: 0xf0e7da, roughness: .95 }),
    rabbitE:() => new THREE.MeshStandardMaterial({ color: 0xe0344a, roughness: .85 }),
    glow:   (c, i) => new THREE.MeshBasicMaterial({ color: c }),
  };

  /* ── 毛绒质感 + 通用小部件 ─────────────────────────────── */
  let _plushTex = null, _plushMap = null;
  function plushTex() {      // 细密的短绒凹凸：又短又浅，凑近看是绒，远看是软
    if (_plushTex) return _plushTex;
    _plushTex = canvasTex(512, 512, (g, w, h) => {
      g.fillStyle = '#808080'; g.fillRect(0, 0, w, h);
      for (let i = 0; i < 9000; i++) {
        const x = Math.random() * w, y = Math.random() * h;
        const a = Math.random() * Math.PI * 2, l = 3 + Math.random() * 5;
        const v = 116 + Math.floor(Math.random() * 26);
        g.strokeStyle = 'rgba(' + v + ',' + v + ',' + v + ',.32)';
        g.lineWidth = 1.1;
        g.beginPath(); g.moveTo(x, y);
        g.lineTo(x + Math.cos(a) * l, y + Math.sin(a) * l);
        g.stroke();
      }
    }, 5, 5);
    return _plushTex;
  }
  function plushMap() {      // 颜色上再叠一层极淡的绒毛纹理
    if (_plushMap) return _plushMap;
    _plushMap = canvasTex(512, 512, (g, w, h) => {
      g.fillStyle = '#f3f3f3'; g.fillRect(0, 0, w, h);
      for (let i = 0; i < 9000; i++) {
        const x = Math.random() * w, y = Math.random() * h;
        const a = Math.random() * Math.PI * 2, l = 3 + Math.random() * 6;
        g.strokeStyle = Math.random() < .55 ? 'rgba(255,255,255,.4)' : 'rgba(150,150,150,.1)';
        g.lineWidth = 1.1;
        g.beginPath(); g.moveTo(x, y);
        g.lineTo(x + Math.cos(a) * l, y + Math.sin(a) * l);
        g.stroke();
      }
    }, 6, 6);
    return _plushMap;
  }
  const _white = new THREE.Color(0xffffff);
  function plush(color, o) {
    // 短绒：物理材质 + 一层很轻的绒光（sheen），比纯粗糙的表面更像棉花娃娃
    // 绒光颜色只往白里兑一点点，兑多了红色会发粉、棕色会发灰
    return new THREE.MeshPhysicalMaterial(Object.assign({
      color, roughness: 1, metalness: 0,
      map: plushMap(), bumpMap: plushTex(), bumpScale: .05,
      sheen: .3, sheenRoughness: .78,
      sheenColor: new THREE.Color(color).lerp(_white, .12),
    }, o || {}));
  }

  /* ── 头发壳 / 定向毛片 ─────────────────────────────────── */
  const _bx = new THREE.Vector3(), _by = new THREE.Vector3(), _bz = new THREE.Vector3(), _bm = new THREE.Matrix4();
  /* 整个头套 + 下缘不规则的刘海：edgeFn(方位角) 给出下缘的仰角
     中段往外鼓一点，下缘贴回脸上 */
  function hairShell(rad, hs, edgeFn, prof) {
    // prof.k(仰角, 方位角) 给出壳的厚度（相对脸球的倍数），prof.rimW(方位角) 决定发缘往里收多少
    const p = prof || {};
    const NA = p.na || 360, NY = p.ny || 44, kAt = p.k;
    const rows = NY + 2, pos = [], uv = [], idx = [];
    for (let j = 0; j < rows; j++) {
      const v = Math.min(1, j / NY), isRim = j > NY;
      for (let i = 0; i <= NA; i++) {
        const u = i / NA, ax = -Math.PI + u * Math.PI * 2;
        const ay = Math.PI / 2 + (edgeFn(ax) - Math.PI / 2) * v;
        let k = kAt(ay, ax);
        // 发缘再往里收一圈，绒布头发才不是一张纸
        if (isRim) k -= Math.min(k - 0.99, 0.07) * (p.rimW ? p.rimW(ax) : 1);
        const c = Math.cos(ay);
        pos.push(Math.sin(ax) * c * hs[0] * rad * k, Math.sin(ay) * hs[1] * rad * k, Math.cos(ax) * c * hs[2] * rad * k);
        uv.push(u, v);
      }
    }
    for (let j = 0; j < rows - 1; j++) for (let i = 0; i < NA; i++) {
      const a = j * (NA + 1) + i, b = a + 1, c = a + NA + 1, d = c + 1;
      idx.push(a, c, b, b, c, d);
    }
    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
    geo.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
    geo.setIndex(idx);
    geo.computeVertexNormals();
    // 接缝处两排顶点法线取平均，避免后脑勺出现一条明暗线
    const nrm = geo.attributes.normal;
    for (let j = 0; j < rows; j++) {
      const a = j * (NA + 1), b = a + NA;
      const x = nrm.getX(a) + nrm.getX(b), y = nrm.getY(a) + nrm.getY(b), z = nrm.getZ(a) + nrm.getZ(b);
      const l = Math.hypot(x, y, z) || 1;
      nrm.setXYZ(a, x / l, y / l, z / l); nrm.setXYZ(b, x / l, y / l, z / l);
    }
    geo.userData.kAt = kAt;      // 发缝 / 翘毛要贴着同一张壳
    return geo;
  }
  /* 把一撮毛立到指定位置：dir 是毛尖方向，face 是毛片的正面朝向 */
  function aimedTuft(pos, dir, face, r, len, flat, mat) {
    _by.copy(dir).normalize();
    _bx.crossVectors(_by, face).normalize();
    _bz.crossVectors(_bx, _by).normalize();
    const grp = new THREE.Group();
    grp.position.copy(pos);
    _bm.makeBasis(_bx, _by, _bz);
    grp.quaternion.setFromRotationMatrix(_bm);
    grp.add(tuft(r, len, mat, flat));
    return grp;
  }

  const _eyeMat = new THREE.MeshStandardMaterial({ color: 0x0b0a0d, roughness: .12, metalness: .15 });
  const _hlMat = new THREE.MeshBasicMaterial({ color: 0xffffff });
  const _zAxis = new THREE.Vector3(0, 0, 1);
  const _dir = new THREE.Vector3();
  /* 亮晶晶的眼睛：黑亮眼珠 + 一大一小两颗高光 */
  function glossyEye(r, sx, sy, sz) {
    const g = new THREE.Group(), k = sz || .62;
    g.add(sph(r, _eyeMat, 0, 0, 0, sx || 1, sy || 1.1, k, 20));
    g.add(sph(r * .34, _hlMat, -r * .3, r * .38, r * k * .82, 1, 1, .5, 10));
    g.add(sph(r * .15, _hlMat, r * .32, -r * .3, r * k * .88, 1, 1, .5, 8));
    return g;
  }
  /* 把小部件贴到球面上：ax 左右角、ay 上下角（弧度），roll 是绕法线转的角度 */
  function stick(mesh, r, ax, ay, roll, sc) {
    const k = sc || [1, 1, 1];
    mesh.position.set(r * k[0] * Math.sin(ax) * Math.cos(ay), r * k[1] * Math.sin(ay), r * k[2] * Math.cos(ax) * Math.cos(ay));
    _dir.copy(mesh.position).normalize();
    mesh.quaternion.setFromUnitVectors(_zAxis, _dir);
    if (roll) mesh.rotateZ(roll);
    return mesh;
  }
  /* 蝴蝶结：两个圆润的圈 + 一个结 + 两条飘带 */
  function makeBow(mat, knotMat, s) {
    const b = new THREE.Group();
    [-1, 1].forEach(d => {
      const loop = sph(0.1, mat, d * 0.1, 0.012, 0, 1.12, .78, .42, 20);
      loop.rotation.z = -d * 0.28; b.add(loop);
      const tail = sph(0.05, mat, d * 0.062, -0.125, -0.012, .82, 1.9, .34, 16);
      tail.rotation.z = d * 0.5; b.add(tail);
    });
    b.add(sph(0.046, knotMat || mat, 0, 0, 0.022, 1, 1, .82, 16));
    b.scale.setScalar(s || 1);
    return b;
  }

  /* ── 熊店长：坐着、系红围巾、看起来凶其实很温柔 ─────────── */
  function makeBear() {
    const g = new THREE.Group();
    const fur = plush(0x4b2f27), cream = plush(0xead9c4), red = plush(0xc8243c);
    const dark = new THREE.MeshStandardMaterial({ color: 0x1b1110, roughness: .32 });
    const blush = new THREE.MeshStandardMaterial({ color: 0xf08a84, roughness: .95, transparent: true, opacity: .5, depthWrite: false });

    // 身体：梨形，屁股是坐平的
    g.add(lathe([[0, 0], [0.2, 0], [0.35, 0.045], [0.43, 0.18], [0.445, 0.34], [0.41, 0.52], [0.33, 0.69], [0.21, 0.8], [0, 0.83]], fur, 40, 1, 1, .93));
    g.add(sph(0.3, cream, 0, 0.37, 0.26, .96, 1.14, .68, 32));        // 奶油色肚皮

    // 头
    const head = new THREE.Group(); head.position.set(0, 1.08, 0.03); g.add(head);
    const HS = [1.06, .97, 1];
    head.add(sph(0.36, fur, 0, 0, 0, HS[0], HS[1], HS[2], 40));
    head.add(sph(0.2, fur, 0, -0.11, 0, 2.05, .85, 1.3, 28));        // 腮帮子的毛
    [-1, 1].forEach(s => {                                            // 耳朵
      head.add(sph(0.14, fur, s * 0.27, 0.27, -0.03, 1, 1, .55, 24));
      head.add(sph(0.088, cream, s * 0.27, 0.265, 0.035, 1, 1, .4, 20));
    });
    // 吻部 + 鼻子 + 嘴
    head.add(sph(0.17, cream, 0, -0.085, 0.25, 1.18, .84, .82, 32));
    head.add(sph(0.06, dark, 0, -0.03, 0.385, 1.4, .9, .8, 20));
    const mouth = new THREE.Mesh(new THREE.TorusGeometry(0.052, 0.009, 8, 18, Math.PI), dark);
    mouth.rotation.z = Math.PI; mouth.position.set(0, -0.085, 0.39); head.add(mouth);
    head.add(box(0.012, 0.04, 0.012, dark, 0, -0.062, 0.392));
    // 眼睛 + 眉毛 + 腮红
    [-1, 1].forEach(s => {
      head.add(stick(glossyEye(0.046), 0.36, s * 0.39, 0.2, 0, HS));
      const bg = new THREE.Group();
      const brow = new THREE.Mesh(new THREE.CapsuleGeometry(0.013, 0.07, 4, 8), dark);
      brow.rotation.z = Math.PI / 2; bg.add(brow);
      head.add(stick(bg, 0.362, s * 0.38, 0.43, s * 0.22, HS));
      head.add(stick(sph(0.06, blush, 0, 0, 0, 1.3, .75, .25, 16), 0.362, s * 0.68, -0.06, 0, HS));
    });

    // 红围巾：绕一圈 + 一个结 + 两条垂下来的带子
    const scarf = new THREE.Mesh(new THREE.TorusGeometry(0.265, 0.068, 14, 36), red);
    scarf.rotation.x = Math.PI / 2; scarf.position.set(0, 0.8, 0.01); g.add(scarf);
    g.add(sph(0.075, red, 0.13, 0.79, 0.255, 1, 1, .8, 16));
    [[0.1, 0.16, 0.26], [0.19, -0.12, 0.21]].forEach(([x, rz, len]) => {
      const tg = new THREE.Group(); tg.position.set(x, 0.78, 0.268); tg.rotation.set(-0.5, 0, rz);
      tg.add(box(0.11, len, 0.035, red, 0, -len / 2, 0));
      tg.add(box(0.116, 0.028, 0.042, cream, 0, -len - 0.012, 0));
      g.add(tg);
    });

    // 手臂（肩膀处有轴，可以抬手打招呼）
    const mkArm = (s) => {
      const a = new THREE.Group(); a.position.set(s * 0.37, 0.67, 0.03);
      const up = new THREE.Mesh(new THREE.CapsuleGeometry(0.105, 0.24, 8, 18), fur);
      up.position.set(0, -0.16, 0); a.add(up);
      a.add(sph(0.115, fur, 0, -0.35, 0.01, 1, 1, 1, 20));
      a.add(sph(0.072, cream, 0, -0.36, 0.085, 1, 1, .45, 16));
      a.rotation.z = s * 0.42;
      g.add(a); return a;
    };
    g.userData.armR = mkArm(1); g.userData.armL = mkArm(-1);

    // 腿：坐着，大腿朝前，小脚垂在凳子边
    [-1, 1].forEach(s => {
      const th = new THREE.Mesh(new THREE.CapsuleGeometry(0.112, 0.2, 8, 18), fur);
      th.rotation.x = Math.PI / 2; th.position.set(s * 0.2, 0.118, 0.3); g.add(th);
      g.add(sph(0.128, fur, s * 0.205, 0.125, 0.48, 1, 1.08, .86, 22));
      g.add(sph(0.088, cream, s * 0.205, 0.125, 0.585, 1, 1.12, .32, 18));
    });
    g.add(sph(0.09, fur, 0, 0.2, -0.41, 1, 1, 1, 16));                // 尾巴

    g.userData.head = head;
    g.traverse(o => { if (o.isMesh) { o.castShadow = true; o.receiveShadow = true; } });
    return g;
  }

  /* ── 兔小姐：长耳朵、红蝴蝶结，耳朵会抖 ─────────────────── */
  function makeRabbit() {
    const g = new THREE.Group();
    const fur = plush(0xf7f0e7), cream = plush(0xfffaf4), pink = plush(0xf3a9b0), red = plush(0xd42a44);
    const dark = new THREE.MeshStandardMaterial({ color: 0x1a1012, roughness: .4 });
    const blush = new THREE.MeshStandardMaterial({ color: 0xf58f9a, roughness: .95, transparent: true, opacity: .55, depthWrite: false });

    g.add(lathe([[0, 0], [0.15, 0], [0.27, 0.035], [0.325, 0.15], [0.33, 0.29], [0.295, 0.45], [0.22, 0.58], [0.12, 0.66], [0, 0.68]], fur, 36, 1, 1, .92));
    g.add(sph(0.22, cream, 0, 0.27, 0.2, .95, 1.12, .66, 28));

    const head = new THREE.Group(); head.position.set(0, 0.93, 0.02); g.add(head);
    const HS = [1.1, .95, 1];
    head.add(sph(0.28, fur, 0, 0, 0, HS[0], HS[1], HS[2], 36));
    head.add(sph(0.17, fur, 0, -0.09, 0, 1.85, .8, 1.35, 28));        // 腮帮子
    [-1, 1].forEach(s => {
      head.add(stick(glossyEye(0.042, 1, 1.15, .62), 0.28, s * 0.4, 0.1, 0, HS));
      head.add(stick(sph(0.05, blush, 0, 0, 0, 1.25, .7, .25, 16), 0.282, s * 0.7, -0.14, 0, HS));
      const lash = new THREE.Group();                                  // 外眼角两根睫毛
      const l1 = box(0.036, 0.007, 0.007, dark, 0.018, 0.012, 0); l1.rotation.z = 0.5;
      const l2 = box(0.03, 0.007, 0.007, dark, 0.016, -0.006, 0); l2.rotation.z = 0.1;
      lash.add(l1, l2); lash.scale.x = s;
      head.add(stick(lash, 0.282, s * 0.57, 0.2, 0, HS));
      const w1 = box(0.1, 0.004, 0.004, dark, s * 0.2, -0.055, 0.214); w1.rotation.z = s * 0.14;
      const w2 = box(0.09, 0.004, 0.004, dark, s * 0.195, -0.085, 0.212); w2.rotation.z = -s * 0.1;
      head.add(w1, w2);
    });
    head.add(sph(0.03, pink, 0, -0.03, 0.275, 1.3, .9, .7, 14));      // 鼻子
    [-1, 1].forEach(s => {                                            // 猫猫嘴
      const m = new THREE.Mesh(new THREE.TorusGeometry(0.024, 0.0065, 6, 12, Math.PI), dark);
      m.rotation.z = Math.PI; m.position.set(s * 0.024, -0.075, 0.268); head.add(m);
    });

    // 耳朵（根部有轴，会抖）
    const mkEar = (s) => {
      const e = new THREE.Group(); e.position.set(s * 0.115, 0.2, -0.02);
      const out = new THREE.Mesh(new THREE.CapsuleGeometry(0.078, 0.46, 8, 18), fur);
      out.position.y = 0.3; out.scale.set(1, 1, .7); e.add(out);
      const inn = new THREE.Mesh(new THREE.CapsuleGeometry(0.042, 0.36, 6, 14), pink);
      inn.position.set(0, 0.3, 0.04); inn.scale.set(1, 1, .5); e.add(inn);
      e.rotation.z = -s * 0.19;
      head.add(e); return e;
    };
    g.userData.earL = mkEar(-1); g.userData.earR = mkEar(1);
    const eb = makeBow(red, red, .5); eb.position.set(-0.14, 0.275, 0.05); eb.rotation.z = 0.35; head.add(eb);

    const bow = makeBow(red, red, 1.15); bow.position.set(0, 0.6, 0.215); bow.rotation.x = -0.12; g.add(bow);
    [-1, 1].forEach(s => {                                            // 手
      const a = new THREE.Group(); a.position.set(s * 0.25, 0.5, 0.06); a.rotation.set(-0.5, 0, s * 0.32);
      const up = new THREE.Mesh(new THREE.CapsuleGeometry(0.062, 0.14, 6, 14), fur); up.position.y = -0.1; a.add(up);
      a.add(sph(0.066, fur, 0, -0.2, 0, 1, 1, 1, 16));
      g.add(a);
      g.add(sph(0.105, fur, s * 0.13, 0.07, 0.17, 1.15, .68, 1.75, 20));   // 脚
      g.add(sph(0.06, pink, s * 0.13, 0.045, 0.31, 1.1, .5, .5, 12));
    });
    g.add(sph(0.1, fur, 0, 0.24, -0.3, 1, 1, 1, 18));                 // 尾巴

    g.userData.head = head;
    g.traverse(o => { if (o.isMesh) { o.castShadow = true; o.receiveShadow = true; } });
    return g;
  }

  /* ── 椰子宝宝：圆椰壳、切开的白色果肉、条纹吸管、小椰叶 ───── */
  function makeCoco() {
    const g = new THREE.Group();
    const shellTex = canvasTex(512, 256, (c, w, h) => {
      const grd = c.createLinearGradient(0, 0, 0, h);
      grd.addColorStop(0, '#9a5f33'); grd.addColorStop(.55, '#7f4c2b'); grd.addColorStop(1, '#5e3621');
      c.fillStyle = grd; c.fillRect(0, 0, w, h);
      for (let i = 0; i < 1500; i++) {                                 // 顺着壳走的细纤维
        const x = Math.random() * w, y = Math.random() * h, l = 8 + Math.random() * 24;
        c.strokeStyle = Math.random() < .5 ? 'rgba(52,28,15,.16)' : 'rgba(214,158,104,.13)';
        c.lineWidth = 0.8 + Math.random() * 1.2;
        c.beginPath(); c.moveTo(x, y);
        c.quadraticCurveTo(x + (Math.random() - .5) * 3, y + l / 2, x + (Math.random() - .5) * 3, y + l);
        c.stroke();
      }
    }, 2, 1);
    const shell = new THREE.MeshStandardMaterial({ color: 0xffffff, map: shellTex, bumpMap: shellTex, bumpScale: .3, roughness: .86 });
    const shellD = new THREE.MeshStandardMaterial({ color: 0x4f2d1a, roughness: .9 });
    const flesh = new THREE.MeshStandardMaterial({ color: 0xfffaf0, roughness: .5 });
    const water = new THREE.MeshStandardMaterial({ color: 0xe4f4ef, roughness: .12, metalness: .05 });
    const dark = new THREE.MeshStandardMaterial({ color: 0x2c140e, roughness: .5 });
    const blush = new THREE.MeshStandardMaterial({ color: 0xf5808a, roughness: .95, transparent: true, opacity: .6, depthWrite: false });
    const leaf = new THREE.MeshStandardMaterial({ color: 0x4c9155, roughness: .7, side: THREE.DoubleSide });
    const leafD = new THREE.MeshStandardMaterial({ color: 0x2f6b3c, roughness: .8 });
    const red = plush(0xd42a44);

    // 身体：顶上切开一个口
    const R = 0.34, cy = 0.4, cut = 0.5;
    const body = new THREE.Mesh(new THREE.SphereGeometry(R, 40, 28, 0, Math.PI * 2, cut, Math.PI - cut), shell);
    body.position.y = cy; g.add(body);
    const cutY = cy + R * Math.cos(cut), cutR = R * Math.sin(cut);
    const rim = new THREE.Mesh(new THREE.TorusGeometry(cutR, 0.016, 10, 36), shellD);
    rim.rotation.x = Math.PI / 2; rim.position.y = cutY; g.add(rim);
    const meat = new THREE.Mesh(new THREE.TorusGeometry(cutR - 0.03, 0.036, 12, 36), flesh);
    meat.rotation.x = Math.PI / 2; meat.position.y = cutY - 0.004; g.add(meat);
    const wl = new THREE.Mesh(new THREE.CircleGeometry(cutR - 0.03, 32), water);
    wl.rotation.x = -Math.PI / 2; wl.position.y = cutY - 0.01; g.add(wl);

    // 脸
    [-1, 1].forEach(s => {
      const e = glossyEye(0.06, 1, 1.16, .58); e.position.set(s * 0.118, 0.47, 0.292); e.rotation.y = s * 0.33; g.add(e);
      g.add(sph(0.055, blush, s * 0.215, 0.385, 0.245, 1.2, .68, .35, 16));
    });
    const smile = new THREE.Mesh(new THREE.TorusGeometry(0.036, 0.0095, 8, 16, Math.PI), dark);
    smile.rotation.z = Math.PI; smile.position.set(0, 0.4, 0.338); g.add(smile);

    // 条纹吸管
    const straw = new THREE.Group();
    straw.add(cyl(0.021, 0.021, 0.4, 14, M.red(), 0, 0, 0));
    for (let i = 0; i < 4; i++) straw.add(cyl(0.0225, 0.0225, 0.04, 14, M.cream(), 0, -0.15 + i * 0.1, 0));
    straw.position.set(0.075, 0.86, 0.03); straw.rotation.z = -0.3; g.add(straw);
    g.userData.straw = straw;

    // 两片带叶脉的小椰叶
    const mkLeaf = (len, w, rz, ry, x, y, z) => {
      const lg = new THREE.Group();
      const sh = new THREE.Shape();
      sh.moveTo(0, 0); sh.quadraticCurveTo(w, len * .45, 0, len); sh.quadraticCurveTo(-w, len * .45, 0, 0);
      lg.add(new THREE.Mesh(new THREE.ShapeGeometry(sh, 10), leaf));
      lg.add(box(0.008, len * .9, 0.004, leafD, 0, len * .48, 0.003));
      lg.position.set(x, y, z); lg.rotation.set(0, ry, rz); g.add(lg); return lg;
    };
    g.userData.leaf1 = mkLeaf(0.3, 0.085, 1.0, 0.3, -0.11, 0.7, -0.05);
    g.userData.leaf2 = mkLeaf(0.24, 0.07, 1.5, -0.2, -0.12, 0.7, 0);

    // 耳边一朵扶桑花
    const fl = new THREE.Group();
    for (let i = 0; i < 5; i++) {
      const a = (i / 5) * Math.PI * 2;
      fl.add(sph(0.046, red, Math.cos(a) * 0.045, Math.sin(a) * 0.045, 0, 1, 1, .32, 14));
    }
    fl.add(sph(0.02, M.gold(), 0, 0, 0.012, 1, 1, .8, 10));
    fl.position.set(0.215, 0.62, 0.165); fl.rotation.set(-0.45, 0.75, 0); g.add(fl);

    // 手（肩部有轴，会挥手）和小脚
    const mkArm = (s) => {
      const a = new THREE.Group(); a.position.set(s * 0.3, 0.47, 0.05);
      a.add(sph(0.075, shellD, s * 0.02, -0.08, 0, .85, 1.4, .85, 18));
      a.rotation.z = s * 0.62; g.add(a); return a;
    };
    g.userData.armR = mkArm(1); g.userData.armL = mkArm(-1);
    [-1, 1].forEach(s => g.add(sph(0.1, shellD, s * 0.14, 0.07, 0.1, 1.1, .68, 1.42, 18)));

    g.traverse(o => { if (o.isMesh) { o.castShadow = true; o.receiveShadow = true; } });
    return g;
  }

  /* ── 谷子：陆沉 40cm 棉花娃娃（照着参考照片 1:1 做）──
     圆圆的糯米团脸，厚厚一层深棕绒布头发：左边的刘海又长又尖、一直搭到左眼上，
     右边是一小块圆刘海，中间还垂下一颗小齿；两侧的垂发垂到脸颊，耳朵从垂发下面露出一点。
     红色刺绣圆眼，下面托着一副金丝半框，脸颊三道腮红，嘴是一小段微笑的绣线，
     脖子上一圈厚厚的羊羔毛领，V 口里露出红衬衫。 */
  function makeMerch(plateTex) {
    const g = new THREE.Group();
    /* 照片 → 模型：1px = 0.00112；照片里娃娃歪了约 3.5°，先绕两眼连线中点摆正再量 */
    const PX = 0.00112, TILT = 0.062, TC = Math.cos(TILT), TS = Math.sin(TILT);
    const lv = (x, y) => { const dx = x - 648.5, dy = y - 766; return [648.5 + dx * TC - dy * TS, 766 + dx * TS + dy * TC]; };
    const HCX = 636, HCY = 672, HA = 245, HB = 222;      // 头球中心与半轴（摆正后的像素）
    const R = HA * PX, HS = [1, HB / HA, 0.93];
    const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
    const sm = (t) => { t = clamp(t, 0, 1); return t * t * (3 - 2 * t); };
    const tab = (t, x) => {
      if (x <= t[0][0]) return t[0][1];
      for (let i = 1; i < t.length; i++) if (x <= t[i][0]) { const a = t[i - 1], b = t[i]; return a[1] + (b[1] - a[1]) * (x - a[0]) / (b[0] - a[0]); }
      return t[t.length - 1][1];
    };
    // 脸球上的角度：脸是扁圆的，五官直接按照片像素摆
    const faceAng = (x, y) => {
      const p = lv(x, y), X = (p[0] - HCX) / HA, Y = (HCY - p[1]) / HB;
      const ay = Math.asin(clamp(Y, -0.999, 0.999));
      return [Math.asin(clamp(X / Math.cos(ay), -0.999, 0.999)), ay];
    };
    const faceStick = (m, ax, ay, roll, lift) => stick(m, R + (lift == null ? 0.002 : lift), ax, ay, roll || 0, HS);
    const onFace = (ax, ay, lift) => new THREE.Vector3(
      Math.sin(ax) * Math.cos(ay) * HS[0], Math.sin(ay) * HS[1], Math.cos(ax) * Math.cos(ay) * HS[2]).multiplyScalar(R + (lift == null ? 0.005 : lift));

    const skin = plush(0xf2d9cc, { emissive: 0xf2d9cc, emissiveIntensity: .1 });   // 脸要一直亮亮的，不被发影压灰
    const coat = plush(0xe0d0ba, { bumpScale: .07 });
    const shirt = plush(0x4a1412);
    // 头发：照片里的深棕绒布，顺毛方向有很淡的细纹（房间暖光很亮，底色要压到接近照片里的深棕）
    const hairTex = (base, lo, hi) => canvasTex(256, 256, (c, w, h) => {
      c.fillStyle = base; c.fillRect(0, 0, w, h);
      for (let i = 0; i < 3200; i++) {
        const x = Math.random() * w, y = Math.random() * h, l = 5 + Math.random() * 13;
        c.strokeStyle = Math.random() < .5 ? 'rgba(' + lo + ',' + (.12 + Math.random() * .18) + ')' : 'rgba(' + hi + ',' + (.1 + Math.random() * .16) + ')';
        c.lineWidth = 1 + Math.random() * 1.2;
        c.beginPath(); c.moveTo(x, y); c.lineTo(x + (Math.random() - .5) * 2, y + l); c.stroke();
      }
    }, 7, 1);
    const hair = plush(0xffffff, { map: hairTex('#33211a', '24,14,9', '84,54,36'), side: THREE.DoubleSide, bumpScale: .09, sheen: .05, sheenColor: new THREE.Color(0x6e4a36) });
    const hair2 = plush(0xffffff, { map: hairTex('#402a1d', '26,15,10', '92,60,40'), side: THREE.DoubleSide, bumpScale: .09, sheen: .05, sheenColor: new THREE.Color(0x6e4a36) });   // 翘毛用的那一片，颜色略浅一点才看得出是一片单独的绒布
    const ink = new THREE.MeshStandardMaterial({ color: 0x241a18, roughness: .35 });
    const gold = new THREE.MeshStandardMaterial({ color: 0xa07c2c, roughness: .55, metalness: .2 });
    const eyeRed = new THREE.MeshStandardMaterial({ color: 0x8a1c15, roughness: .8 });
    const eyeRim = new THREE.MeshStandardMaterial({ color: 0x64120e, roughness: .88 });
    const stitch = new THREE.MeshStandardMaterial({ color: 0xc8544a, roughness: .9 });
    const mouthMat = new THREE.MeshStandardMaterial({ color: 0x7a2e22, roughness: .8 });
    const seamMat = new THREE.MeshStandardMaterial({ color: 0x170e09, roughness: 1 });

    // 底座：黑色亚克力圆台 + 红圈
    g.add(cyl(0.29, 0.305, 0.04, 48, M.dark(), 0, 0.02, 0));
    const ring = new THREE.Mesh(new THREE.TorusGeometry(0.294, 0.008, 8, 48), M.red());
    ring.rotation.x = Math.PI / 2; ring.position.y = 0.042; g.add(ring);

    // 坐着的腿 + 圆头小皮鞋
    [-1, 1].forEach(s => {
      const leg = new THREE.Mesh(new THREE.CapsuleGeometry(0.052, 0.09, 6, 14), coat);
      leg.rotation.x = Math.PI / 2; leg.position.set(s * 0.075, 0.095, 0.08); g.add(leg);
      g.add(sph(0.058, ink, s * 0.075, 0.083, 0.172, 1, .8, 1.25, 20));
    });

    // 身体：白色羊羔毛外套
    g.add(lathe([[0, 0.045], [0.125, 0.05], [0.165, 0.1], [0.18, 0.19], [0.172, 0.27], [0.15, 0.33], [0.11, 0.37], [0, 0.38]], coat, 36, 1, 1, .9));
    // 领口：两条厚厚的羊羔毛领从后颈绕到胸前，合成一个 V 口，露出里面的红衬衫
    [-1, 1].forEach(s => {
      const curve = new THREE.CatmullRomCurve3([
        [0, 0.385, -0.14], [s * 0.11, 0.382, -0.1], [s * 0.15, 0.372, 0.0], [s * 0.135, 0.352, 0.09],
        [s * 0.095, 0.328, 0.15], [s * 0.045, 0.31, 0.18], [s * 0.008, 0.303, 0.19],
      ].map(p => new THREE.Vector3(p[0], p[1], p[2])));
      g.add(new THREE.Mesh(new THREE.TubeGeometry(curve, 40, 0.04, 12), coat));
      const up = new THREE.Vector3(0, 1, 0), side = new THREE.Vector3(), off = new THREE.Vector3();
      for (let i = 0; i <= 30; i++) {          // 一圈一圈往外鼓的小毛球，就是羊羔毛那种卷卷的颗粒
        const t = i / 30, p = curve.getPoint(t), a = i * 2.4;
        side.crossVectors(curve.getTangent(t), up).normalize();
        off.copy(up).multiplyScalar(Math.cos(a) * 0.03).addScaledVector(side, Math.sin(a) * 0.03);
        g.add(sph(0.02 + (i % 3) * 0.004, coat, p.x + off.x, p.y + off.y, p.z + off.z, 1, 1, 1, 10));
      }
    });
    g.add(sph(0.05, shirt, 0.006, 0.346, 0.132, 1, .55, .85, 18));

    // 手臂（肩膀处有轴，会挥手）
    const mkArm = (s) => {
      const a = new THREE.Group(); a.position.set(s * 0.165, 0.315, 0.005);
      const sl = new THREE.Mesh(new THREE.CapsuleGeometry(0.05, 0.11, 6, 14), coat); sl.position.y = -0.085; a.add(sl);
      a.add(sph(0.047, skin, 0, -0.195, 0, 1, 1, 1, 16));
      a.rotation.z = s * 0.34; g.add(a); return a;
    };
    g.userData.armR = mkArm(1); g.userData.armL = mkArm(-1);

    // 头：圆圆的糯米团脸
    const head = new THREE.Group(); head.position.set(0, 0.624, 0.01); g.add(head);
    head.add(sph(R, skin, 0, 0, 0, HS[0], HS[1], HS[2], 48));
    // 耳朵：左边那只从垂发下面露出半个圆，右边那只被垂发挡住
    head.add(faceStick(sph(0.036, skin, 0, 0, 0, 1, 1.1, .8, 16), -1.5, -0.447, 0, 0.012));
    head.add(faceStick(sph(0.036, skin, 0, 0, 0, 1, 1.1, .8, 16), 1.5, -0.33, 0, 0.01));

    // 五官：红色刺绣圆眼 + 金丝半框 + 三道腮红 + 一小段微笑
    const EXL = faceAng(577.5, 773.5), EXR = faceAng(720.5, 766), EYE = 25.5 * PX;
    [EXL, EXR].forEach(a => {
      const eg = new THREE.Group();
      eg.add(sph(EYE * 1.16, eyeRim, 0, 0, 0, 1, 1, .12, 28));
      eg.add(sph(EYE, eyeRed, 0, 0, 0.002, 1, 1, .12, 28));
      head.add(faceStick(eg, a[0], a[1]));
    });
    const lens = (a, s, rev) => {
      const pts = [];
      for (let j = 0; j <= 16; j++) { const th = (j / 16) * Math.PI; pts.push(onFace(a[0] + s * 0.236 * Math.cos(th), a[1] + 0.07 - 0.21 * Math.sin(th))); }
      return rev ? pts.reverse() : pts;
    };
    const wire = lens(EXL, -1);
    const e0 = [EXL[0] + 0.236, EXL[1] + 0.07], e1 = [EXR[0] - 0.236, EXR[1] + 0.07];
    for (let i = 1; i < 5; i++) wire.push(onFace(e0[0] + (e1[0] - e0[0]) * i / 5, e0[1] + (e1[1] - e0[1]) * i / 5));
    wire.push(...lens(EXR, 1, true));
    head.add(new THREE.Mesh(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(wire), 140, 0.0036, 6), gold));
    [[555, 816], [740, 806]].forEach(p => {
      const a = faceAng(p[0], p[1]);
      [-0.058, 0, 0.058].forEach(dx => head.add(faceStick(box(0.0058, 0.02, 0.003, stitch, 0, 0, 0), a[0] + dx, a[1], 0)));
    });
    const mg = new THREE.Group(), ma = faceAng(649.5, 812);
    const mouth = new THREE.Mesh(new THREE.TorusGeometry(0.06, 0.0042, 6, 14, 0.9), mouthMat);
    mouth.rotation.z = Math.PI * 1.5 - 0.45; mouth.position.y = 0.054; mg.add(mouth);
    head.add(faceStick(mg, ma[0], ma[1]));

    /* 头发壳：厚度按片子里量出来的侧面轮廓，正面 / 背面薄一点 */
    const K_SIDE = [[1.57, 1.25], [1.4, 1.23], [1.2, 1.2], [0.9, 1.176], [0.7, 1.16], [0.5, 1.146], [0.37, 1.124], [0.25, 1.105],
      [0.15, 1.09], [0.05, 1.085], [-0.05, 1.1], [-0.15, 1.14], [-0.25, 1.18], [-0.35, 1.23], [-0.45, 1.27], [-0.8, 1.27]];
    const kBase = (ay) => 1.06 + 0.19 * sm((ay - 0.05) / 1.2);
    const kAt = (ay, ax) => {
      const a = Math.abs(ax), kb = kBase(ay);
      return kb + (tab(K_SIDE, ay) - kb) * sm((a - 0.6) / 0.5) * (1 - sm((a - 2.1) / 0.7));
    };
    // 照片像素 → 发壳上的角度（迭代几次，解出落在壳上的那一点）
    const shellAng = (x, y) => {
      const p = lv(x, y), X = (p[0] - HCX) / HA, Y = (HCY - p[1]) / HB;
      let k = 1.1, ax = 0, ay = 0;
      for (let i = 0; i < 24; i++) {
        ay = Math.asin(clamp(Y / k, -0.999, 0.999));
        ax = Math.asin(clamp(X / (k * Math.cos(ay)), -0.999, 0.999));
        k = (k + kAt(ay, ax)) / 2;
      }
      return [ax, ay];
    };
    // 刘海下缘：照片里逐列量出来的最低头发像素（左边长垂发 → 小缺口 → 圆刘海 → 中间小齿 → 右刘海 → 右垂发）
    const FRINGE = [
      [342, 721], [360, 712], [376, 713], [380, 736], [390, 757], [400, 777], [410, 787], [420, 797], [430, 804], [442, 807],
      [456, 806], [462, 804], [468, 787], [472, 780], [480, 765], [490, 770], [500, 775], [514, 774], [518, 759], [524, 746],
      [528, 731], [534, 718], [538, 704], [546, 697], [552, 690], [560, 683], [570, 683],
      [572, 756], [580, 755], [588, 755], [590, 737], [596, 734], [600, 730], [606, 725], [612, 720], [618, 714], [624, 705],
      [630, 699], [636, 693], [642, 686], [650, 684], [658, 684], [660, 687], [666, 692], [672, 695], [678, 698], [686, 699],
      [692, 697], [696, 695], [700, 689], [702, 677], [704, 667], [706, 664], [712, 667], [720, 669], [730, 671], [740, 673],
      [750, 676], [760, 677], [770, 678], [780, 679], [790, 681], [798, 685], [804, 691], [810, 700], [814, 713], [818, 722],
      [824, 728], [830, 729], [836, 723], [846, 726], [848, 768], [856, 764], [864, 762], [872, 761], [880, 756], [890, 760],
      [900, 765], [906, 782], [914, 776], [920, 776],
    ];
    const EP = [];
    let lastAx = -9;
    FRINGE.forEach(p => { const a = shellAng(p[0], p[1]); const ax = Math.max(a[0], lastAx + 1e-4); EP.push([ax, a[1]]); lastAx = ax; });
    const BACK = -0.55, NT = 720, ET = new Float32Array(NT + 1);
    for (let i = 0; i <= NT; i++) {
      const ax = -Math.PI + (i / NT) * Math.PI * 2;
      let v;
      if (ax <= EP[0][0]) v = EP[0][1] + (BACK - EP[0][1]) * sm((EP[0][0] - ax) / (EP[0][0] + Math.PI));
      else if (ax >= EP[EP.length - 1][0]) { const e = EP[EP.length - 1]; v = e[1] + (BACK - e[1]) * sm((ax - e[0]) / (Math.PI - e[0])); }
      else { v = EP[EP.length - 1][1]; for (let j = 1; j < EP.length; j++) if (ax <= EP[j][0]) { const a = EP[j - 1], b = EP[j]; v = a[1] + (b[1] - a[1]) * (ax - a[0]) / (b[0] - a[0]); break; } }
      ET[i] = v;
    }
    const edgeFn = (ax) => {
      const f = clamp((ax + Math.PI) / (Math.PI * 2) * NT, 0, NT), i = Math.min(NT - 1, Math.floor(f));
      return ET[i] + (ET[i + 1] - ET[i]) * (f - i);
    };
    head.add(new THREE.Mesh(hairShell(R, HS, edgeFn, { k: kAt, rimW: (ax) => 1 - sm((Math.abs(ax) - 0.35) / 0.45) }), hair));
    const hairPt = (ax, ay, lift) => {
      const k = kAt(ay, ax) + (lift || 0);
      return new THREE.Vector3(Math.sin(ax) * Math.cos(ay) * HS[0] * R * k, Math.sin(ay) * HS[1] * R * k, Math.cos(ax) * Math.cos(ay) * HS[2] * R * k);
    };
    // 两道发缝：头顶一大圈弧线（发帽的边），刘海片的上沿连着右边一个小钩
    const seam = (pts) => new THREE.Mesh(
      new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts.map(p => { const a = shellAng(p[0], p[1]); return hairPt(a[0], a[1], 0.0015); })), 72, 0.0032, 6), seamMat);
    head.add(seam([[460, 630], [476, 606], [495, 588], [514, 569], [551, 541], [589, 519], [626, 503], [664, 494], [701, 494], [739, 503], [764, 519], [789, 544], [808, 575], [820, 600], [826, 625], [826, 650]]));
    head.add(seam([[482, 606], [520, 606], [564, 616], [607, 625], [651, 631], [695, 628], [732, 619], [757, 606], [776, 594], [789, 606], [801, 616], [814, 625], [820, 650], [820, 675], [814, 694]]));
    // 两撮翘毛：照片里是压在发壳上的一小片绒布，边缘有一圈暗线；片子的轮廓之外还有一小截平片伸出去
    const tuftPt = (x, y, lift) => {
      const p = lv(x, y), a = shellAng(x, y), q = hairPt(a[0], a[1], lift);
      const px = HCX + q.x / PX, py = HCY - q.y / PX;                       // 这一点落在照片的哪里
      if (Math.abs(px - p[0]) < 1.5 && Math.abs(py - p[1]) < 1.5) return q;   // 在发壳轮廓之内：贴着壳面
      return new THREE.Vector3((p[0] - HCX) * PX, (HCY - p[1]) * PX, 0);      // 在轮廓之外：一片平片
    };
    const tuft = (tri, lift, mat) => {
      const M = 14, pos = [], uv = [], idx = [], at = {};
      const pt = (i, j) => {
        const key = i * 64 + j;
        if (at[key] != null) return at[key];
        const u = i / M, v = j / M;
        const x = tri[0][0] + (tri[1][0] - tri[0][0]) * u + (tri[2][0] - tri[0][0]) * v;
        const y = tri[0][1] + (tri[1][1] - tri[0][1]) * u + (tri[2][1] - tri[0][1]) * v;
        const p = lv(x, y), q = tuftPt(x, y, lift);
        pos.push(q.x, q.y, q.z); uv.push(p[0] / 900, p[1] / 900);
        return (at[key] = pos.length / 3 - 1);
      };
      for (let i = 0; i < M; i++) for (let j = 0; j < M - i; j++) {
        const a = pt(i, j), b = pt(i + 1, j), c = pt(i, j + 1);
        idx.push(a, b, c);
        if (i + j < M - 1) idx.push(b, pt(i + 1, j + 1), c);
      }
      const geo = new THREE.BufferGeometry();
      geo.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
      geo.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
      geo.setIndex(idx); geo.computeVertexNormals();
      return new THREE.Mesh(geo, mat);
    };
    const tuftSeam = (pts, lift) => new THREE.Mesh(
      new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts.map(p => tuftPt(p[0], p[1], lift))), 48, 0.0028, 6), seamMat);
    const TUFTS = [
      { tri: [[444, 438], [522, 428], [482, 478]], lift: 0.009 },      // 左上角那一小撮
      { tri: [[770, 427], [918, 556], [792, 512]], lift: 0.009 },      // 右上侧那一大撮
    ];
    TUFTS.forEach(t => {
      head.add(tuft(t.tri, t.lift, hair2));
      const e = [[0, 1], [1, 2], [2, 0]].map(k => [0, 1, 2, 3, 4, 5, 6].map(n => {
        const a = t.tri[k[0]], b = t.tri[k[1]];
        return [a[0] + (b[0] - a[0]) * n / 6, a[1] + (b[1] - a[1]) * n / 6];
      }));
      e.forEach(seg => head.add(tuftSeam(seg, t.lift + 0.0015)));
    });

    // 铭牌：立在底座前面
    const plate = new THREE.Group();
    plate.add(box(0.28, 0.072, 0.012, gold, 0, 0, 0));
    const face = new THREE.Mesh(new THREE.PlaneGeometry(0.266, 0.059), new THREE.MeshBasicMaterial({ map: plateTex }));
    face.position.z = 0.007; plate.add(face);
    plate.position.set(0, 0.058, 0.325); plate.rotation.x = -0.42; g.add(plate);

    g.userData.head = head;
    g.traverse(o => { if (o.isMesh) { o.castShadow = true; o.receiveShadow = true; } });
    head.traverse(o => { if (o.isMesh) o.receiveShadow = false; });   // 头发又厚又蓬，会把整张脸罩在阴影里
    return g;
  }


  /* ── the room ──────────────────────────────────────────── */
  function init(canvas) {
    const renderer = new THREE.WebGLRenderer({
      canvas, antialias: true, alpha: false, powerPreference: 'high-performance',
    });
    renderer.setPixelRatio(Math.min(devicePixelRatio || 1, 2));
    renderer.shadowMap.enabled = true;
    renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    renderer.toneMapping = THREE.ACESFilmicToneMapping;
    renderer.toneMappingExposure = 1.06;
    renderer.outputColorSpace = THREE.SRGBColorSpace;
    renderer.localClippingEnabled = true;   // 卷轴用裁剪面实现「拉开 / 合上」

    const scene = new THREE.Scene();
    scene.background = new THREE.Color(C.ink);
    scene.fog = new THREE.Fog(0x0a0a0c, 26, 62);

    const camera = new THREE.PerspectiveCamera(38, 1, 0.1, 120);
    const room = new THREE.Group();
    scene.add(room);

    /* 音效：这里只管喊名字，合成在 js/sfx.js 里 */
    const sfx = (n) => { if (window.Sfx) window.Sfx.play(n); };

    /* lighting */
    scene.add(new THREE.AmbientLight(0x3a2f36, 0.9));
    const hemi = new THREE.HemisphereLight(0xffe2d2, 0x1a1016, 0.5); scene.add(hemi);
    const key = new THREE.DirectionalLight(0xfff0e2, 1.15);
    key.position.set(-6, 12, 9);
    key.castShadow = true;
    key.shadow.mapSize.set(2048, 2048);
    key.shadow.camera.left = -12; key.shadow.camera.right = 12;
    key.shadow.camera.top = 12;   key.shadow.camera.bottom = -12;
    key.shadow.camera.near = 1;  key.shadow.camera.far = 40;
    key.shadow.bias = -0.0012;
    scene.add(key);

    const rim = new THREE.DirectionalLight(0xe0344a, 0.55);
    rim.position.set(8, 5, -8); scene.add(rim);

    const neonLight = new THREE.PointLight(0xe0344a, 26, 16, 2);
    neonLight.position.set(0, 3.4, -5.2); scene.add(neonLight);

    const warmLight = new THREE.PointLight(C.warm, 11, 11, 2);
    warmLight.position.set(-1.9, 3.0, 0.9); scene.add(warmLight);   // 离谷子的头顶远一点，头发才不会被烤成浅棕

    /* floor */
    const floorMat = new THREE.MeshStandardMaterial({
      map: checkerTex(), roughness: 1, metalness: 0, color: 0xffffff,
    });
    const floor = new THREE.Mesh(new THREE.PlaneGeometry(14, 14), floorMat);
    floor.rotation.x = -Math.PI / 2;
    floor.receiveShadow = true;
    room.add(floor);

    /* walls: back (z=-6) + right (x=+6) */
    const wallMat = M.wall();
    const backWall = box(14, 5.4, 0.24, wallMat, 0, 2.7, -6);
    backWall.receiveShadow = true; room.add(backWall);
    const rightWall = box(0.24, 5.4, 14, wallMat, 6, 2.7, 0);
    rightWall.receiveShadow = true; room.add(rightWall);

    // dotted wallpaper inset on back wall
    const wains = box(13.4, 3.2, 0.06, new THREE.MeshStandardMaterial({
      map: dotWallTex(), roughness: .95,
    }), 0, 2.5, -5.86);
    room.add(wains);

    // red dado rail + baseboard
    const rail = box(13.5, 0.16, 0.12, M.redDp(), 0, 1.16, -5.82); room.add(rail);
    const base = box(13.5, 0.22, 0.16, M.trim(), 0, 0.11, -5.8); room.add(base);
    const rail2 = box(0.12, 0.16, 13.5, M.redDp(), 5.82, 1.16, 0); room.add(rail2);
    const base2 = box(0.16, 0.22, 13.5, M.trim(), 5.8, 0.11, 0); room.add(base2);

    // crown moulding
    room.add(box(13.6, 0.14, 0.34, M.trim(), 0, 5.32, -5.82));
    room.add(box(0.34, 0.14, 13.6, M.trim(), 5.82, 5.32, 0));

    /* 天花板：法线朝下，只有镜头在它下面（室内、第一人称、竖屏抬头）才看得见；
       俯视整个房间时背面被剔除，不会把房间挡住 */
    const ceilTex = canvasTex(512, 512, (g, w, h) => {
      g.fillStyle = '#3b161c'; g.fillRect(0, 0, w, h);
      for (let i = 0; i < 300; i++) {                         // 细木纹
        g.strokeStyle = 'rgba(0,0,0,.16)'; g.lineWidth = 1;
        const y = Math.random() * h;
        g.beginPath(); g.moveTo(0, y); g.lineTo(w, y + (Math.random() - .5) * 5); g.stroke();
      }
      g.fillStyle = '#1c0a0d';                                // 一道道深色木梁
      for (let i = 0; i < 4; i++) g.fillRect(0, Math.round(i * h / 4 + h / 9), w, Math.round(h / 24));
    });
    const ceilMat = new THREE.MeshStandardMaterial({ map: ceilTex, roughness: .95, transparent: true, opacity: 0 });
    const ceiling = new THREE.Mesh(new THREE.PlaneGeometry(24, 17), ceilMat);
    ceiling.rotation.x = Math.PI / 2;                         // 法线朝下
    ceiling.position.set(-4, 5.4, 1.5);
    room.add(ceiling);

    /* neon sign on back wall */
    const signTex = neonTex('Happy Birthday', 'Birthday Cafe  ·  open today only');
    const signMat = new THREE.MeshBasicMaterial({
      map: signTex, transparent: true, blending: THREE.AdditiveBlending, depthWrite: false,
    });
    const sign = new THREE.Mesh(new THREE.PlaneGeometry(6.4, 2.4), signMat);
    sign.position.set(-0.2, 3.45, -5.78);
    room.add(sign);

    /* bunting flags across the back wall */
    const flagCols = [C.red, C.cream, C.redDeep, C.gold];
    for (let i = 0; i < 11; i++) {
      const f = new THREE.Mesh(
        new THREE.ConeGeometry(0.17, 0.34, 3),
        new THREE.MeshStandardMaterial({ color: flagCols[i % 4], roughness: .8, side: THREE.DoubleSide })
      );
      f.position.set(-5.2 + i * 1.02, 4.62 - Math.abs(i - 5) * 0.045, -5.74);
      f.rotation.x = Math.PI;
      f.castShadow = true;
      room.add(f);
    }
    // bunting cord
    const cordPts = [];
    for (let i = 0; i <= 20; i++) {
      const t = i / 20, x = -5.4 + t * 10.8;
      cordPts.push(new THREE.Vector3(x, 4.86 - Math.abs(t - .5) * 0.5, -5.74));
    }
    room.add(new THREE.Line(
      new THREE.BufferGeometry().setFromPoints(cordPts),
      new THREE.LineBasicMaterial({ color: 0x4a3f38 })
    ));

    /* fairy lights — catenary strings of glowing bulbs */
    const bulbGeo = new THREE.SphereGeometry(0.065, 10, 8);
    const lights = [];
    function fairyStrand(a, b, sag, count, warmish) {
      const pts = [];
      for (let i = 0; i <= count; i++) {
        const t = i / count;
        const p = new THREE.Vector3().lerpVectors(a, b, t);
        p.y -= Math.sin(t * Math.PI) * sag;
        pts.push(p);
      }
      const curve = new THREE.CatmullRomCurve3(pts);
      room.add(new THREE.Line(
        new THREE.BufferGeometry().setFromPoints(curve.getPoints(60)),
        new THREE.LineBasicMaterial({ color: 0x3a3128 })
      ));
      const mat = new THREE.MeshBasicMaterial({ color: warmish ? 0xffd9b0 : 0xff9aac });
      for (let i = 0; i <= count; i++) {
        const s = new THREE.Mesh(bulbGeo, mat);
        s.position.copy(curve.getPoint(i / count));
        room.add(s);
        lights.push({ mesh: s, phase: Math.random() * 6.28 });
      }
    }
    // the back-wall strand is split in two so it never crosses the neon script
    fairyStrand(new THREE.Vector3(-5.7, 4.05, -5.7), new THREE.Vector3(-3.85, 4.15, -5.7), 0.32, 5, true);
    fairyStrand(new THREE.Vector3(3.45, 4.15, -5.7), new THREE.Vector3(5.7, 4.1, -5.7), 0.24, 5, true);
    fairyStrand(new THREE.Vector3(5.7, 4.1, -5.7), new THREE.Vector3(5.7, 4.1, 5.4), 0.6, 10, true);
    fairyStrand(new THREE.Vector3(-5.6, 4.0, -5.7), new THREE.Vector3(-5.6, 4.0, 2.0), 0.5, 8, false);

    /* 氢气球：全部浮在天花板高度，细线向下垂，轻轻晃 */
    const balloonCols = [0xe0344a, 0xf4efe7, 0xb3122b, 0x1a1a20, 0xd9a441];
    const balloons = [];
    const stringMat = new THREE.LineBasicMaterial({ color: 0x8a7d72, transparent: true, opacity: .6 });
    function balloonString(len) {
      const pts = [];
      for (let i = 0; i <= 12; i++) {
        const k = i / 12;
        pts.push(new THREE.Vector3(Math.sin(k * 2.4) * 0.035, -k * len, Math.cos(k * 1.9) * 0.025));
      }
      return new THREE.Line(new THREE.BufferGeometry().setFromPoints(pts), stringMat);
    }
    function heliumBalloon(x, y, z, color, s, len) {
      const g = new THREE.Group();
      g.position.set(x, y, z);
      const mat = new THREE.MeshStandardMaterial({ color, roughness: .2, metalness: .08 });
      const body = new THREE.Mesh(new THREE.SphereGeometry(0.3, 22, 16), mat);
      body.scale.set(1, 1.18, 1); g.add(body);
      const tip = new THREE.Mesh(new THREE.ConeGeometry(0.165, 0.22, 18), mat);
      tip.position.y = -0.4; tip.rotation.x = Math.PI; g.add(tip);
      const knot = new THREE.Mesh(new THREE.ConeGeometry(0.05, 0.07, 10), mat);
      knot.position.y = -0.54; g.add(knot);
      const shine = new THREE.Mesh(new THREE.SphereGeometry(0.06, 10, 8),
        new THREE.MeshBasicMaterial({ color: 0xffffff, transparent: true, opacity: .35 }));
      shine.position.set(-0.12, 0.14, 0.22); shine.scale.set(1, 1.5, .5); g.add(shine);
      const str = balloonString(len || 1.3); str.position.y = -0.56; g.add(str);
      g.scale.setScalar(s || 1);
      g.userData = { bx: x, by: y, bz: z, ph: Math.random() * 6.28, amp: 0.04 + Math.random() * 0.05, sway: 0.02 + Math.random() * 0.03 };
      g.traverse(o => { if (o.isMesh && o !== shine) o.castShadow = true; });
      room.add(g); balloons.push(g);
      return g;
    }
    /* 避开中间那条视线（霓虹灯牌要看得见），气球分在左后角、右墙和前排 */
    [
      [-4.9, 4.72, -4.3, 0, 1.0, 1.5], [-5.4, 4.8, -3.9, 1, .9, 1.2], [-5.5, 4.6, -3.2, 3, 1.05, 1.7],
      [-4.75, 4.66, -4.9, 4, .85, 1.1],
      [4.4, 4.78, -4.2, 2, 1.0, 1.5],  [5.2, 4.62, -3.2, 1, 1.05, 1.6], [3.6, 4.9, -3.4, 0, .85, 1.2],
      [4.8, 4.86, -1.7, 4, .9, 1.3],  [5.3, 4.58, -0.3, 3, 1.0, 1.5], [3.9, 4.7, 0.9, 1, .85, 1.2],
      [4.7, 4.84, 2.2, 0, .95, 1.4],  [5.3, 4.6, 3.4, 2, .9, 1.3], [3.6, 4.9, 3.6, 4, .8, 1.1],
      [4.25, 4.9, -0.6, 2, .8, 1.2],  [5.2, 4.72, 1.4, 4, .85, 1.2],
      [-2.6, 4.88, 3.9, 2, .8, 1.2], [-1.4, 4.92, 3.4, 1, .85, 1.2], [0.6, 4.96, 4.1, 0, .8, 1.1], [2.2, 4.9, 3.2, 3, .9, 1.3],
    ].forEach(p => heliumBalloon(p[0], p[1], p[2], balloonCols[p[3]], p[4], p[5]));

    /* 心形气球——同样飘在天花板 */
    function heartBalloon(x, y, z, color, s) {
      const g = new THREE.Group();
      g.position.set(x, y, z);
      const mat = new THREE.MeshStandardMaterial({ color, roughness: .22, metalness: .08 });
      const l = new THREE.Mesh(new THREE.SphereGeometry(0.22, 18, 14), mat);
      l.position.set(-0.13, 0.06, 0); l.scale.set(1, 1.1, 1); g.add(l);
      const r = new THREE.Mesh(new THREE.SphereGeometry(0.22, 18, 14), mat);
      r.position.set(0.13, 0.06, 0); r.scale.set(1, 1.1, 1); g.add(r);
      const tip = new THREE.Mesh(new THREE.ConeGeometry(0.245, 0.32, 20), mat);
      tip.position.set(0, -0.2, 0); tip.rotation.x = Math.PI; g.add(tip);
      const str = balloonString(1.25); str.position.y = -0.36; g.add(str);
      g.scale.setScalar(s || 1);
      g.userData = { bx: x, by: y, bz: z, ph: Math.random() * 6.28, amp: 0.06, sway: 0.05 };
      g.traverse(o => { if (o.isMesh) o.castShadow = true; });
      room.add(g); balloons.push(g);
      return g;
    }
    heartBalloon(-5.85, 4.6, -4.9, C.cream, .95);
    heartBalloon(-5.05, 4.82, -5.0, C.red, .75);
    heartBalloon(-4.35, 4.44, -4.8, C.gold, .62);

    /* main table + cake */
    const table = new THREE.Group();
    table.position.set(-0.6, 0, 0.4);
    // cloth
    const cloth = new THREE.Mesh(
      new THREE.CylinderGeometry(1.12, 1.3, 0.78, 40, 1, true),
      new THREE.MeshStandardMaterial({ color: C.cream, roughness: .82, side: THREE.DoubleSide })
    );
    cloth.position.y = 0.39; cloth.castShadow = true; cloth.receiveShadow = true;
    table.add(cloth);
    const clothTop = new THREE.Mesh(new THREE.CircleGeometry(1.12, 40),
      new THREE.MeshStandardMaterial({ color: C.cream, roughness: .8 }));
    clothTop.rotation.x = -Math.PI / 2; clothTop.position.y = 0.78; table.add(clothTop);
    const hem = new THREE.Mesh(new THREE.TorusGeometry(1.29, 0.035, 8, 40),
      new THREE.MeshStandardMaterial({ color: C.red, roughness: .7 }));
    hem.rotation.x = Math.PI / 2; hem.position.y = 0.035; table.add(hem);
    // table top (under cloth)
    const top = cyl(1.05, 1.05, 0.08, 32, M.wood(), 0, 0.74, 0); top.castShadow = true; table.add(top);
    // pedestal
    const ped = cyl(0.14, 0.2, 0.72, 16, M.dark(), 0, 0.36, 0); ped.castShadow = true; table.add(ped);
    const foot = cyl(0.46, 0.5, 0.08, 20, M.dark(), 0, 0.04, 0); table.add(foot);

    // cake: 3 tiers
    const cake = new THREE.Group();
    cake.position.y = 0.82;
    const tiers = [[0.42, 0.24, 0], [0.3, 0.2, 0.24], [0.2, 0.17, 0.44]];
    tiers.forEach(([r, h, y], i) => {
      const t = new THREE.Mesh(
        new THREE.CylinderGeometry(r, r * 1.04, h, 28),
        new THREE.MeshStandardMaterial({ color: i === 1 ? 0xf7f2ea : C.cream, roughness: .62 })
      );
      t.position.y = y + h / 2; t.castShadow = true; t.receiveShadow = true;
      cake.add(t);
      // red drip band
      const band = new THREE.Mesh(new THREE.TorusGeometry(r * 0.99, 0.028, 8, 30),
        new THREE.MeshStandardMaterial({ color: C.red, roughness: .5 }));
      band.rotation.x = Math.PI / 2; band.position.y = y + h - 0.02;
      cake.add(band);
    });
    // strawberries
    for (let i = 0; i < 8; i++) {
      const a = (i / 8) * Math.PI * 2;
      const st = new THREE.Mesh(new THREE.SphereGeometry(0.055, 10, 8),
        new THREE.MeshStandardMaterial({ color: 0xd3223a, roughness: .45 }));
      st.position.set(Math.cos(a) * 0.4, 0.5, Math.sin(a) * 0.4);
      st.scale.y = 1.25; st.castShadow = true;
      cake.add(st);
    }
    // 许愿牌：蛋糕顶上立一块小牌子，许愿时把字写到牌子上
    const plaqueCv = document.createElement('canvas');
    plaqueCv.width = 512; plaqueCv.height = 256;
    const plaqueTex = new THREE.CanvasTexture(plaqueCv);
    plaqueTex.colorSpace = THREE.SRGBColorSpace;
    function drawPlaque(txt) {
      const g = plaqueCv.getContext('2d');
      const word = (txt || '').trim();
      g.clearRect(0, 0, 512, 256);
      g.beginPath();
      g.moveTo(30, 10); g.lineTo(482, 10);
      g.quadraticCurveTo(502, 10, 502, 30); g.lineTo(502, 226);
      g.quadraticCurveTo(502, 246, 482, 246); g.lineTo(30, 246);
      g.quadraticCurveTo(10, 246, 10, 226); g.lineTo(10, 30);
      g.quadraticCurveTo(10, 10, 30, 10);
      g.closePath();
      g.fillStyle = '#fff8ec'; g.fill();
      g.strokeStyle = '#c0273f'; g.lineWidth = 9; g.stroke();
      g.textAlign = 'center'; g.textBaseline = 'middle';
      g.fillStyle = '#8d1b2e';
      if (word) {
        const chars = [...word].slice(0, 32);
        let size = 46, lines = [];
        for (; size >= 30; size -= 4) {
          g.font = '600 ' + size + 'px "PingFang SC","Microsoft YaHei",Georgia,serif';
          lines = []; let cur = '';
          for (const ch of chars) {
            if (cur && g.measureText(cur + ch).width > 440) { lines.push(cur); cur = ch; }
            else cur += ch;
          }
          if (cur) lines.push(cur);
          if (lines.length <= 3) break;
        }
        if (lines.length > 3) { lines = lines.slice(0, 3); lines[2] = lines[2].slice(0, -1) + '…'; }
        const lh = size * 1.3;
        const y0 = 128 - ((lines.length - 1) * lh) / 2;
        lines.forEach((l, i) => g.fillText(l, 256, y0 + i * lh));
      } else {
        g.font = '600 54px "PingFang SC","Microsoft YaHei",Georgia,serif';
        g.fillText('Happy Birthday', 256, 104);
        g.fillStyle = '#e0435a';
        g.font = '40px Georgia,serif';
        g.fillText('♡ kaka', 256, 172);
      }
      plaqueTex.needsUpdate = true;
    }
    drawPlaque('');
    const plaque = new THREE.Group();
    plaque.position.set(0, 0.61, 0.02);
    plaque.add(box(0.016, 0.24, 0.016, M.gold(), 0, 0.12, -0.012));
    plaque.add(box(0.36, 0.2, 0.014, M.cream(), 0, 0.33, -0.01));
    const plaqueFace = new THREE.Mesh(
      new THREE.PlaneGeometry(0.34, 0.18),
      new THREE.MeshBasicMaterial({ map: plaqueTex, transparent: true })
    );
    plaqueFace.position.set(0, 0.33, 0.001);
    plaque.add(plaqueFace);
    plaque.traverse(o => { if (o.isMesh) o.castShadow = true; });
    cake.add(plaque);
    table.add(cake);
    room.add(table);

    /* ── interactive props: each one plays a little cutscene ── */
    const pickables = [];
    function tag(obj, id) {
      obj.traverse(o => { if (o.isMesh) { o.userData.hot = id; pickables.push(o); } });
      return obj;
    }
    tag(cake, 'wish');

    /* 信：压在桌沿，点开之后信纸自己抽出来 */
    const letterG = new THREE.Group();
    letterG.position.set(-1.15, 0.80, 1.02);
    letterG.rotation.y = 0.34;
    const envMat = new THREE.MeshStandardMaterial({ color: 0xf1e8d9, roughness: .82 });
    letterG.add(box(0.46, 0.014, 0.32, envMat, 0, 0, 0));
    const flap = box(0.46, 0.01, 0.19, new THREE.MeshStandardMaterial({ color: 0xe3d5c0, roughness: .82 }), 0, 0.011, -0.07);
    flap.rotation.x = -0.55; letterG.add(flap);
    letterG.add(cyl(0.035, 0.035, 0.016, 12, M.redDp(), 0, 0.014, 0.03));
    letterG.traverse(o => { if (o.isMesh) o.castShadow = true; });
    room.add(tag(letterG, 'letter'));

    const letterPaper = new THREE.Mesh(
      new THREE.PlaneGeometry(0.44, 0.58),
      new THREE.MeshStandardMaterial({ map: letterTex(), roughness: .88, side: THREE.DoubleSide })
    );
    letterPaper.position.set(-1.15, 0.815, 1.02);
    letterPaper.rotation.x = -Math.PI / 2;
    letterPaper.visible = false;
    room.add(tag(letterPaper, 'letter'));

    /* 陆沉的谷子：40cm 大娃坐在蛋糕左边，点一下会抬手打招呼 */
    const plateTex = canvasTex(540, 120, (g, w, h) => {
      g.fillStyle = '#0a0a0c'; g.fillRect(0, 0, w, h);
      g.strokeStyle = '#d9a441'; g.lineWidth = 4; g.strokeRect(6, 6, w - 12, h - 12);
      g.fillStyle = '#f4efe7'; g.textAlign = 'center'; g.textBaseline = 'middle';
      g.font = '38px "Noto Serif SC","Songti SC",Georgia,serif';
      g.fillText('陆沉 · 五周年 · 40cm', w / 2, h / 2 + 2);
    });
    const merch = makeMerch(plateTex);
    merch.position.set(-1.35, 0.78, -0.15);
    merch.rotation.y = -0.55;
    room.add(tag(merch, 'merch'));

    /* 小卡：第一张照片，立在蛋糕右边 */
    const cardG = new THREE.Group();
    cardG.position.set(0.16, 0.79, 0.92);
    cardG.rotation.y = -0.52;
    cardG.add(box(0.46, 0.74, 0.026, M.cream(), 0, 0.37, 0));
    const cardPhoto = photoMesh('card.jpg', 0.4, 0.64);
    cardPhoto.position.set(0, 0.38, 0.022); cardG.add(cardPhoto);
    cardG.add(box(0.24, 0.02, 0.18, M.gold(), 0, 0.01, 0.07));
    cardG.traverse(o => { if (o.isMesh) o.castShadow = true; });
    room.add(tag(cardG, 'card'));

    /* 拍立得：左边小圆桌上放一台真实相机，点它直接拍 */
    const polaroidCam = new THREE.Group();
    polaroidCam.position.set(-3.10, 0.80, -2.36);
    polaroidCam.rotation.y = 0.92;
    polaroidCam.scale.setScalar(1.3);
    polaroidCam.add(box(0.3, 0.21, 0.13, M.cream(), 0, 0.105, 0));
    polaroidCam.add(box(0.3, 0.055, 0.135, M.red(), 0, 0.028, 0));
    polaroidCam.add(box(0.09, 0.05, 0.04, M.dark(), 0.085, 0.20, 0.03));
    const pLensRim = new THREE.Mesh(new THREE.TorusGeometry(0.078, 0.012, 8, 24), M.dark());
    pLensRim.position.set(-0.02, 0.115, 0.068); polaroidCam.add(pLensRim);
    const pLens = new THREE.Mesh(new THREE.CylinderGeometry(0.062, 0.062, 0.045, 20),
      new THREE.MeshStandardMaterial({ color: 0x0b0b10, roughness: .25, metalness: .3 }));
    pLens.rotation.x = Math.PI / 2; pLens.position.set(-0.02, 0.115, 0.072); polaroidCam.add(pLens);
    const pLensGlass = new THREE.Mesh(new THREE.CircleGeometry(0.04, 20),
      new THREE.MeshBasicMaterial({ color: 0x2a3a4a }));
    pLensGlass.position.set(-0.02, 0.115, 0.095); polaroidCam.add(pLensGlass);
    // 深色镜头面板 + 三色条纹（放在右下，别压住镜头）
    polaroidCam.add(box(0.15, 0.15, 0.008, M.dark(), -0.02, 0.115, 0.066));
    [C.red, C.gold, C.creamDim].forEach((col, i) => {
      polaroidCam.add(box(0.055, 0.011, 0.006,
        new THREE.MeshStandardMaterial({ color: col, roughness: .5 }),
        0.1, 0.155 - i * 0.018, 0.068));
    });
    polaroidCam.add(cyl(0.018, 0.018, 0.012, 12, M.creamD(), 0.115, 0.218, 0.02));
    // 正在吐出来的小照片
    polaroidCam.add(box(0.15, 0.012, 0.11, M.cream(), -0.055, 0.006, 0.13));
    // 拍完真的从机身里滑出来的一张相纸
    const ejectMat = new THREE.MeshBasicMaterial({ side: THREE.DoubleSide, transparent: true });
    const ejectPhoto = new THREE.Mesh(new THREE.PlaneGeometry(0.34, 0.42), ejectMat);
    ejectPhoto.rotation.x = -Math.PI / 2;
    ejectPhoto.position.set(0, 0.05, 0.12);
    ejectPhoto.visible = false;
    polaroidCam.add(ejectPhoto);
    let ejectT = -1;
    polaroidCam.traverse(o => { if (o.isMesh) o.castShadow = true; });
    room.add(tag(polaroidCam, 'polaroid'));

    /* 胶卷：吧台上立着一盘，点一下转起来 */
    const reel = new THREE.Group();
    reel.position.set(4.92, 1.28, -0.55);
    const reelMat = new THREE.MeshStandardMaterial({ color: 0x1c1c22, roughness: .55 });
    const disc = new THREE.Mesh(new THREE.CylinderGeometry(0.2, 0.2, 0.035, 28), reelMat);
    disc.rotation.x = Math.PI / 2; reel.add(disc);
    const hub = new THREE.Mesh(new THREE.CylinderGeometry(0.05, 0.05, 0.07, 16), M.gold());
    hub.rotation.x = Math.PI / 2; reel.add(hub);
    for (let i = 0; i < 3; i++) {
      const spoke = box(0.34, 0.028, 0.012, M.creamD(), 0, 0, 0.021);
      spoke.rotation.z = (i / 3) * Math.PI * 0.66; reel.add(spoke);
    }
    const filmRing = new THREE.Mesh(new THREE.TorusGeometry(0.135, 0.012, 8, 26), M.red());
    filmRing.position.z = 0.022; reel.add(filmRing);
    reel.traverse(o => { if (o.isMesh) o.castShadow = true; });
    room.add(tag(reel, 'film'));

    /* 回忆卷轴：挂在后墙上的横向长卷。左轴固定，右轴带着纸卷往右走，
       一次拉开一张；纸面用裁剪面实现「只露出右轴以左」 */
    const SCROLL = { x: 1.72, y: 1.84, z: -5.62, h: 0.6, step: 0.56, n: 6, min: 0.17 };
    SCROLL.len = SCROLL.n * SCROLL.step + 0.1;              // 纸的总长 3.46
    const scrollPlane = new THREE.Plane(new THREE.Vector3(-1, 0, 0), 0);
    const scrollClip = [scrollPlane];
    const scroll = new THREE.Group();
    scroll.position.set(SCROLL.x, SCROLL.y, SCROLL.z);
    const barWood = new THREE.MeshStandardMaterial({ color: 0x2c1d1b, roughness: .55 });
    const rollMat = new THREE.MeshStandardMaterial({ color: 0xeadfcb, roughness: .9 });
    const paperMat = new THREE.MeshStandardMaterial({
      color: 0xf1e6d2, roughness: .92, side: THREE.DoubleSide, clippingPlanes: scrollClip,
    });
    const frameMat = new THREE.MeshStandardMaterial({ color: 0xfffaf0, roughness: .8, clippingPlanes: scrollClip });
    // 墙上的木滑轨 + 两端金色挂座
    const track = box(SCROLL.len + 0.34, 0.06, 0.07, barWood, SCROLL.len / 2, SCROLL.h / 2 + 0.2, -0.06);
    track.name = 'track';
    track.castShadow = true; scroll.add(track);
    [-0.12, SCROLL.len + 0.12].forEach((x, i) => {
      const br = box(0.1, 0.17, 0.1, M.gold(), x, SCROLL.h / 2 + 0.2, -0.05);
      if (i) br.name = 'trackEnd';
      scroll.add(br);
    });
    // 一根竖轴：木芯 + 上下两个金头
    function roller() {
      const g = new THREE.Group();
      g.add(cyl(0.045, 0.045, SCROLL.h + 0.1, 18, barWood, 0, 0, 0));
      [-1, 1].forEach(s => {
        g.add(cyl(0.064, 0.064, 0.06, 16, M.gold(), 0, s * (SCROLL.h / 2 + 0.05), 0));
        g.add(sph(0.05, M.gold(), 0, s * (SCROLL.h / 2 + 0.12), 0));
      });
      return g;
    }
    const leftBar = roller(); scroll.add(leftBar);
    // 右轴：带着纸卷往右走，底下挂个红流苏
    const rollBar = new THREE.Group(); rollBar.name = 'rollBar';
    rollBar.add(roller());
    const rollPaper = cyl(0.075, 0.075, SCROLL.h, 20, rollMat, 0, 0, 0);
    rollPaper.name = 'rollPaper'; rollBar.add(rollPaper);
    const tassel = new THREE.Group();
    tassel.add(sph(0.034, M.gold(), 0, 0, 0));
    tassel.add(cyl(0.01, 0.01, 0.09, 8, M.red(), 0, -0.06, 0));
    tassel.add(cyl(0.034, 0.012, 0.2, 12, M.red(), 0, -0.2, 0));
    tassel.position.y = -SCROLL.h / 2 - 0.17; rollBar.add(tassel);
    scroll.add(rollBar);
    // 纸面 + 红双线边框
    const paper = new THREE.Mesh(new THREE.PlaneGeometry(SCROLL.len, SCROLL.h), paperMat);
    paper.position.set(SCROLL.len / 2, 0, 0);
    paper.receiveShadow = true; scroll.add(paper);
    const borderTex = canvasTex(1024, 178, (g, w, h) => {
      g.clearRect(0, 0, w, h);
      g.strokeStyle = 'rgba(179,18,43,.85)'; g.lineWidth = 4;
      g.strokeRect(8, 8, w - 16, h - 16);
      g.lineWidth = 2; g.strokeStyle = 'rgba(179,18,43,.5)';
      g.strokeRect(17, 17, w - 34, h - 34);
      // 上下两端的金点
      g.fillStyle = 'rgba(217,164,65,.8)';
      for (let x = 40; x < w - 30; x += 44) {
        g.beginPath(); g.arc(x, 27, 2.6, 0, 7); g.fill();
        g.beginPath(); g.arc(x, h - 27, 2.6, 0, 7); g.fill();
      }
    });
    const border = new THREE.Mesh(new THREE.PlaneGeometry(SCROLL.len, SCROLL.h),
      new THREE.MeshBasicMaterial({ map: borderTex, transparent: true, clippingPlanes: scrollClip }));
    border.position.set(SCROLL.len / 2, 0, 0.004);
    scroll.add(border);
    // 六张照片：横着一排
    const scrollPhotos = [];
    for (let i = 0; i < SCROLL.n; i++) {
      const px = 0.05 + SCROLL.step * (i + 0.5);
      const fr = box(0.5, 0.5, 0.012, frameMat, px, 0, 0.01);
      fr.castShadow = true; scroll.add(fr);
      const photo = photoMesh('memory-' + (i + 1) + '.jpg', 0.44, 0.44);
      photo.position.set(px, 0, 0.019);
      photo.userData.photo = i + 1;
      photo.material.clippingPlanes = scrollClip;
      scroll.add(photo);
      scrollPhotos.push(photo);
    }
    let scrollO = 0, scrollOT = 0;          // 默认卷着，等人来拉开
    let lastScrollStep = 0;
    /* 第 k 张照片完全露出来时，卷轴要拉开多少（k=0 就是卷起来） */
    const stepO = (k) => (k <= 0 ? 0 : Math.min(1, (0.67 + SCROLL.step * (k - 1) - SCROLL.min) / (SCROLL.len - SCROLL.min)));
    const stepOf = (o) => {
      const xR = SCROLL.min + o * (SCROLL.len - SCROLL.min);
      return Math.max(0, Math.min(SCROLL.n, Math.round((xR - 0.67) / SCROLL.step) + 1));
    };
    /* 摆放卷轴：o=1 完全拉开，o=0 只剩左轴。grp 是卡片里的克隆时，不动房间的裁剪面 */
    function layoutScroll(o, grp) {
      const g = grp || scroll;
      const xR = SCROLL.min + o * (SCROLL.len - SCROLL.min);
      const rb = g.getObjectByName('rollBar'), rp = g.getObjectByName('rollPaper');
      if (rb) rb.position.x = xR;
      if (rp) { const k = 1 + (1 - o) * 0.9; rp.scale.set(k, 1, k); }
      if (!grp) scrollPlane.constant = SCROLL.x + xR;      // 只露出右轴以左
      return xR;
    }
    layoutScroll(0);
    room.add(tag(scroll, 'film'));
    rollBar.traverse(o => { o.userData.roll = 1; });
    scroll.traverse(o => { o.userData.scrollPart = 1; });

    /* 咖啡：吧台上的杯子，点一下冒热气 */
    const cup = new THREE.Group();
    cup.position.set(4.9, 1.19, 0.12);
    cup.add(cyl(0.072, 0.055, 0.11, 18, M.cream(), 0, 0.055, 0));
    const cupHandle = new THREE.Mesh(new THREE.TorusGeometry(0.034, 0.011, 8, 14), M.cream());
    cupHandle.position.set(0.076, 0.06, 0); cupHandle.rotation.y = Math.PI / 2; cup.add(cupHandle);
    cup.add(cyl(0.064, 0.064, 0.008, 18,
      new THREE.MeshStandardMaterial({ color: 0x3a2318, roughness: .35 }), 0, 0.108, 0));
    cup.traverse(o => { if (o.isMesh) o.castShadow = true; });
    room.add(tag(cup, 'coffee'));

    const steam = [];
    for (let i = 0; i < 4; i++) {
      const s = new THREE.Mesh(new THREE.SphereGeometry(0.032, 8, 6),
        new THREE.MeshBasicMaterial({ color: 0xf4efe7, transparent: true, opacity: 0, depthWrite: false }));
      s.position.set(4.9, 1.3, 0.12);
      s.visible = false;
      room.add(s); steam.push(s);
    }

    /* ── cutscene engine ──────────────────────────────────── */
    const fx = Object.create(null);
    const FX_DUR = { letter: 3.4, wish: 1.6, merch: 2.8, film: 2.4, card: 2.4, coffee: 3.2, bear: 2.0, rabbit: 2.0, coco: 2.2 };
    const easeOut = (x) => 1 - Math.pow(1 - x, 3);

    const FX_SND = { letter: 'letter', wish: 'wish', merch: 'merch', film: 'film', card: 'card',
      coffee: 'coffee', bear: 'bear', rabbit: 'rabbit', coco: 'coco' };
    function trigger(id) {
      if (id === 'gacha') { startGacha(); return; }   // 扭蛋机有自己的状态机
      if (!(id in FX_DUR)) return;
      fx[id] = 0;
      if (FX_SND[id]) sfx(FX_SND[id]);                 // 每个物件有自己的声音
    }


    /* rug under the table */
    const rug = new THREE.Mesh(new THREE.CircleGeometry(2.15, 44),
      new THREE.MeshStandardMaterial({ color: 0x2a1418, roughness: 1 }));
    rug.rotation.x = -Math.PI / 2; rug.position.set(-0.6, 0.006, 0.4);
    rug.receiveShadow = true; room.add(rug);
    const rugRing = new THREE.Mesh(new THREE.RingGeometry(1.72, 1.8, 44),
      new THREE.MeshStandardMaterial({ color: C.redDark, roughness: 1 }));
    rugRing.rotation.x = -Math.PI / 2; rugRing.position.set(-0.6, 0.008, 0.4);
    room.add(rugRing);

    /* counter along the right wall */
    const counter = new THREE.Group();
    counter.position.set(5.05, 0, -2.0);
    const cBody = box(1.5, 1.06, 4.6, M.dark(), 0, 0.53, 0); cBody.castShadow = true; cBody.receiveShadow = true;
    counter.add(cBody);
    const cTop = box(1.66, 0.09, 4.76, M.creamD(), 0, 1.1, 0); cTop.castShadow = true; counter.add(cTop);
    const cEdge = box(1.68, 0.05, 4.78, M.red(), 0, 1.06, 0); counter.add(cEdge);
    // front panel with red inlay
    counter.add(box(0.05, 0.7, 4.3, M.redDp(), -0.76, 0.55, 0));
    // counter stools
    for (let i = 0; i < 3; i++) {
      const st = new THREE.Group();
      st.position.set(-1.5, 0, -1.5 + i * 1.5);
      const seat = cyl(0.3, 0.3, 0.1, 20, M.red(), 0, 0.76, 0); seat.castShadow = true; st.add(seat);
      const pole = cyl(0.05, 0.05, 0.72, 10, M.gold(), 0, 0.38, 0); st.add(pole);
      const f = cyl(0.26, 0.28, 0.04, 16, M.gold(), 0, 0.03, 0); st.add(f);
      counter.add(st);
    }
    // espresso machine
    const esp = new THREE.Group();
    esp.position.set(0.05, 1.15, 1.35);
    esp.add(box(0.85, 0.62, 0.6, M.red(), 0, 0.31, 0));
    esp.add(box(0.9, 0.07, 0.66, M.dark(), 0, 0.66, 0));
    esp.add(box(0.7, 0.2, 0.04, M.gold(), 0, 0.3, 0.31));
    const portaf = cyl(0.06, 0.05, 0.16, 10, M.gold(), -0.18, 0.15, 0.34); esp.add(portaf);
    const portaf2 = cyl(0.06, 0.05, 0.16, 10, M.gold(), 0.18, 0.15, 0.34); esp.add(portaf2);
    const cupG = cyl(0.07, 0.05, 0.1, 12, M.cream(), -0.18, 0.04, 0.42); esp.add(cupG);
    const cupG2 = cyl(0.07, 0.05, 0.1, 12, M.cream(), 0.18, 0.04, 0.42); esp.add(cupG2);
    esp.traverse(o => { if (o.isMesh) o.castShadow = true; });
    counter.add(esp);
    // cups on the counter
    for (let i = 0; i < 5; i++) {
      const c = cyl(0.075, 0.055, 0.12, 14, M.cream(), -0.4 + (i % 3) * 0.3, 1.2, -1.6 + Math.floor(i / 3) * 0.4);
      c.castShadow = true; counter.add(c);
    }
    room.add(counter);

    /* wall shelves above the counter */
    const shelf = new THREE.Group();
    shelf.position.set(5.68, 0, -2.0);
    for (let r = 0; r < 2; r++) {
      const y = 1.85 + r * 0.72;
      shelf.add(box(0.7, 0.06, 3.6, M.wood(), 0, y, 0));
      shelf.add(box(0.06, 0.16, 3.6, M.redDp(), -0.34, y - 0.1, 0));
      for (let i = 0; i < 7; i++) {
        const jx = -1.5 + i * 0.5 + (r % 2) * 0.2;
        const col = [C.red, C.cream, C.gold, C.redDeep, 0x2a2a33][(i + r) % 5];
        const jar = cyl(0.11, 0.11, 0.26, 14,
          new THREE.MeshStandardMaterial({ color: col, roughness: .55 }), -0.05, y + 0.16, jx);
        jar.castShadow = true; shelf.add(jar);
      }
    }
    room.add(shelf);

    /* side table + chairs (left back) */
    const cafeSet = new THREE.Group();
    cafeSet.position.set(-3.4, 0, -2.6);
    const ct = cyl(0.85, 0.85, 0.08, 28, M.cream(), 0, 0.76, 0); ct.castShadow = true; cafeSet.add(ct);
    const ctBase = cyl(0.1, 0.16, 0.72, 12, M.dark(), 0, 0.36, 0); cafeSet.add(ctBase);
    const ctFoot = cyl(0.42, 0.46, 0.05, 18, M.dark(), 0, 0.03, 0); cafeSet.add(ctFoot);
    // little vase
    const vase = cyl(0.125, 0.145, 0.26, 14, M.redDp(), -0.35, 0.93, -0.12); vase.castShadow = true; cafeSet.add(vase);
    for (let i = 0; i < 5; i++) {
      const fx = -0.35 + Math.cos(i * 1.4) * 0.09;
      const fy = 1.2 + (i % 3) * 0.07;
      const fz = -0.12 + Math.sin(i * 1.4) * 0.09;
      const stem = cyl(0.007, 0.007, 0.17, 6, M.dark(), fx, 1.12, fz);
      cafeSet.add(stem);
      const fl = new THREE.Mesh(new THREE.SphereGeometry(0.075, 10, 8),
        new THREE.MeshStandardMaterial({ color: i % 2 ? C.red : C.cream, roughness: .6 }));
      fl.position.set(fx, fy, fz);
      cafeSet.add(fl);
    }
    function chair(x, z, rot) {
      const c = new THREE.Group();
      c.position.set(x, 0, z); c.rotation.y = rot;
      const seat = box(0.62, 0.09, 0.62, M.red(), 0, 0.46, 0); seat.castShadow = true; c.add(seat);
      const back = box(0.62, 0.62, 0.08, M.red(), 0, 0.8, -0.28); back.castShadow = true; c.add(back);
      const backTrim = box(0.5, 0.07, 0.03, M.cream(), 0, 1.02, -0.24); c.add(backTrim);
      [[-.24, -.24], [.24, -.24], [-.24, .24], [.24, .24]].forEach(([lx, lz]) => {
        const l = cyl(0.032, 0.032, 0.46, 8, M.dark(), lx, 0.23, lz); l.castShadow = true; c.add(l);
      });
      return c;
    }
    cafeSet.add(chair(-1.0, 0.2, Math.PI / 2));
    cafeSet.add(chair(1.0, -0.1, -Math.PI / 2));
    room.add(cafeSet);

    /* framed photos + posters — kept clear of the neon script,
       which owns the centre of the back wall */
    const polaroidMat = new THREE.MeshStandardMaterial({ map: photoTex(), roughness: .55 });
    const polaroidFrames = [];

    function frame(x, y, z, w, h, tex, rot, shared) {
      const g = new THREE.Group();
      g.position.set(x, y, z); g.rotation.y = rot || 0;
      const outer = box(w + 0.1, h + 0.1, 0.07, M.trim(), 0, 0, 0); outer.castShadow = true; g.add(outer);
      const inner = box(w, h, 0.03, shared || new THREE.MeshStandardMaterial({
        map: tex, roughness: .55,
      }), 0, 0, 0.05); g.add(inner);
      if (shared) polaroidFrames.push(inner);
      return g;
    }
    room.add(frame(-5.5, 3.4, -5.72, 0.9, 1.12, posterTex(0), 0.06));
    room.add(frame(-4.35, 3.45, -5.72, 0.72, 0.9, posterTex(1), -0.05));
    room.add(frame(-4.05, 2.15, -5.72, 0.62, 0.78, photoTex(), 0.03));

    // polaroid wall cluster (left of the sign) — shares one material so a
    // real camera photo can drop into all three at once
    for (let i = 0; i < 3; i++) {
      const fg = frame(-6.3 + i * 0.6, 1.9 + (i % 2) * 0.5, -5.72, 0.5, 0.62, null, (i - 1) * 0.05, polaroidMat);
      room.add(tag(fg, 'polaroid'));
    }

    /* 扭蛋机：玻璃肚里装满扭蛋 → 摇手柄 → 蛋沿着螺旋弹道转一圈 →
       滑进底座下方的空档 → 自己蹲下来拿 → 打开 */
    const gacha = new THREE.Group();
    gacha.position.set(4.5, 0, 2.9);
    const gRed = M.red(), gDeep = M.redDp(), gDark = M.dark(), gGold = M.gold();
    const gAdd = (m) => { gacha.add(m); return m; };

    // 底座：左半边实心（装手柄），右前方留一个放蛋的空档
    gAdd(box(1.24, 0.62, 0.66, gRed, 0, 0.31, -0.25));
    gAdd(box(0.56, 0.62, 0.5, gRed, -0.34, 0.31, 0.33));
    gAdd(box(0.12, 0.62, 0.5, gRed, 0.56, 0.31, 0.33));
    gAdd(box(0.56, 0.1, 0.5, gDeep, 0.22, 0.05, 0.33));        // 空档的底
    gAdd(box(0.56, 0.2, 0.5, gRed, 0.22, 0.52, 0.33));         // 空档的顶
    gAdd(box(0.55, 0.31, 0.18, gDark, 0.22, 0.26, 0.17));      // 空档里的深色内衬
    gAdd(box(1.28, 0.05, 1.2, gGold, 0, 0.645, 0));            // 腰线
    gAdd(box(0.46, 0.44, 0.02, gDeep, -0.34, 0.33, 0.59));     // 正面饰板
    gAdd(box(0.48, 0.03, 0.03, gGold, -0.34, 0.57, 0.59));

    // 玻璃肚 + 支座 + 口圈 + 提手
    const bellyGlass = new THREE.Mesh(
      new THREE.SphereGeometry(0.46, 40, 28, 0, Math.PI * 2, 0.62, Math.PI - 0.62),
      new THREE.MeshStandardMaterial({
        color: 0xffffff, transparent: true, opacity: .2, roughness: .08, metalness: .1,
        side: THREE.DoubleSide, depthWrite: false,
      }));
    bellyGlass.position.y = 1.2; gacha.add(bellyGlass);
    gAdd(cyl(0.28, 0.34, 0.12, 36, gGold, 0, 0.71, 0));
    const mouth = new THREE.Mesh(new THREE.TorusGeometry(0.267, 0.026, 10, 40), gGold);
    mouth.rotation.x = Math.PI / 2; mouth.position.y = 1.574; gacha.add(mouth);
    const handle = new THREE.Mesh(new THREE.TorusGeometry(0.267, 0.02, 8, 28, Math.PI), gGold);
    handle.position.y = 1.574; gacha.add(handle);

    // 扭蛋：上下两半 + 一圈金边
    const EGG_R = 0.09;
    const eggCols = [[C.red, C.cream], [C.cream, C.red], [C.gold, C.redDeep], [0x2a2a33, C.red]];
    const eggMats = eggCols.map(([a, b]) => [
      new THREE.MeshStandardMaterial({ color: a, roughness: .3 }),
      new THREE.MeshStandardMaterial({ color: b, roughness: .36 }),
    ]);
    const seamMat = new THREE.MeshStandardMaterial({ color: C.gold, roughness: .4, metalness: .5 });
    const eggTopGeo = new THREE.SphereGeometry(EGG_R, 16, 10, 0, Math.PI * 2, 0, Math.PI / 2);
    const eggBotGeo = new THREE.SphereGeometry(EGG_R, 16, 10, 0, Math.PI * 2, Math.PI / 2, Math.PI / 2);
    const seamGeo = new THREE.TorusGeometry(EGG_R, EGG_R * 0.09, 6, 20);
    const slipGeo = new THREE.PlaneGeometry(0.12, 0.075);
    const slipMat = new THREE.MeshStandardMaterial({
      map: canvasTex(256, 160, (c, w, h) => {                 // 纸条：一颗小红心 + 两行字迹
        c.fillStyle = '#fffaf0'; c.fillRect(0, 0, w, h);
        c.strokeStyle = 'rgba(179,18,43,.28)'; c.lineWidth = 3; c.strokeRect(8, 8, w - 16, h - 16);
        c.fillStyle = '#e0344a';
        c.beginPath(); c.moveTo(w / 2, 62);
        c.bezierCurveTo(w / 2 - 44, 30, w / 2 - 18, 8, w / 2, 30);
        c.bezierCurveTo(w / 2 + 18, 8, w / 2 + 44, 30, w / 2, 62); c.fill();
        c.strokeStyle = 'rgba(60,40,44,.5)'; c.lineWidth = 5; c.lineCap = 'round';
        [96, 122].forEach((y, r) => {
          c.beginPath(); c.moveTo(52, y);
          for (let x = 64; x <= w - 52 - r * 34; x += 14) c.lineTo(x, y - Math.sin(x * 0.4 + r) * 4);
          c.stroke();
        });
      }), roughness: .9, side: THREE.DoubleSide,
    });
    function makeEgg(ci) {
      const g = new THREE.Group();
      const seam = new THREE.Mesh(seamGeo, seamMat); seam.rotation.x = Math.PI / 2;
      g.add(new THREE.Mesh(eggTopGeo, eggMats[ci][0]), new THREE.Mesh(eggBotGeo, eggMats[ci][1]), seam);
      return g;
    }
    // 肚里的扭蛋：四层，按六边形排开，中间再塞一颗
    const belly = new THREE.Group(); belly.position.y = 1.2; gacha.add(belly);
    let eggN = 0;
    [[-0.31, 6, 0.202], [-0.155, 7, 0.336], [0, 8, 0.37], [0.155, 7, 0.336]].forEach(([dy, cnt, rr], li) => {
      for (let i = 0; i < cnt; i++) {
        const a = (i / cnt) * Math.PI * 2 + li * 0.5;
        const e = makeEgg(eggN++ % 4);
        e.position.set(Math.sin(a) * rr, dy, Math.cos(a) * rr);
        e.rotation.set(Math.random() * 6.28, Math.random() * 6.28, Math.random() * 6.28);
        belly.add(e);
      }
      if (li === 2) { const e = makeEgg(eggN++ % 4); e.position.set(0, dy, 0); belly.add(e); }
    });

    // 螺旋弹道：从玻璃肚口绕出来，贴着肚皮转一圈多，再从右前方滑下去
    const chutePts = [];
    for (let i = 0; i <= 28; i++) {
      const k = i / 28;
      const a = 1.05 * Math.PI - k * 2.85 * Math.PI;
      const e = Math.min(1, k / 0.2);
      const r = 0.2 + 0.36 * (1 - Math.pow(1 - e, 2));
      chutePts.push(new THREE.Vector3(Math.sin(a) * r, 1.74 - 0.52 * k, Math.cos(a) * r));
    }
    // 弹道末端停在空档右上角外面，蛋从这里斜着滑进空档，不会被轨道挡住
    [[0.4, 1.0, 0.6], [0.46, 0.82, 0.68], [0.48, 0.64, 0.72], [0.46, 0.48, 0.72], [0.42, 0.36, 0.7]]
      .forEach(p => chutePts.push(new THREE.Vector3(p[0], p[1], p[2])));
    const chuteCurve = new THREE.CatmullRomCurve3(chutePts, false, 'catmullrom', 0.5);
    const chuteRail = new THREE.Mesh(new THREE.TubeGeometry(chuteCurve, 240, 0.022, 8, false), gGold);
    chuteRail.position.y = -0.09;                               // 轨道托在胶囊下面
    gacha.add(chuteRail);
    const CHUTE_END = chuteCurve.getPoint(1);
    [0.55, 0.7, 0.85].forEach(k => {                            // 支撑杆
      const p = chuteCurve.getPoint(k), top = p.y - 0.09;
      if (top > 0.72) gAdd(cyl(0.014, 0.014, top - 0.67, 8, gGold, p.x, (top + 0.67) / 2, p.z));
    });

    // 摇柄：转一下，蛋就出发
    const crank = new THREE.Group();
    crank.position.set(-0.34, 0.36, 0.6);
    const crankDisc = new THREE.Mesh(new THREE.CylinderGeometry(0.085, 0.085, 0.05, 20), gGold);
    crankDisc.rotation.x = Math.PI / 2; crank.add(crankDisc);
    crank.add(box(0.19, 0.04, 0.035, gDark, 0.085, 0, 0.045));
    crank.add(sph(0.032, gRed, 0.17, 0, 0.045));
    gacha.add(crank);
    gacha.traverse(o => { if (o.isMesh) o.castShadow = true; });
    room.add(tag(gacha, 'gacha'));

    // 掉出来的那颗：上下两半 + 一张小纸条
    const TRAY = new THREE.Vector3(0.22, 0.19, 0.42);           // 空档里放蛋的位置
    const cap = new THREE.Group(); cap.name = 'cap';
    const capTopMat = new THREE.MeshStandardMaterial({ color: C.cream, roughness: .32 });
    const capBotMat = new THREE.MeshStandardMaterial({ color: C.red, roughness: .36 });
    const capTop = new THREE.Mesh(eggTopGeo, capTopMat); capTop.name = 'capTop';
    const capBot = new THREE.Mesh(eggBotGeo, capBotMat); capBot.name = 'capBot';
    const capSeam = new THREE.Mesh(seamGeo, seamMat); capSeam.rotation.x = Math.PI / 2;
    const slip = new THREE.Mesh(slipGeo, slipMat); slip.name = 'slip'; slip.visible = false;
    capBot.add(capSeam);                 // 金边跟着下半壳一起动
    cap.add(capTop, capBot, slip);
    cap.visible = false;
    gacha.add(cap);
    /* 扭蛋状态机：0 待机 → 1 摇手柄+弹道 → 2 躺在空档里 → 3 蹲下拿 →
       4 拿在手里 → 5 打开 → 6 已经打开 */
    const gS = { s: 0, t: 0, cb: null };
    const gFx = {};                                   // 流程里每个音效只响一次
    const capFrom = new THREE.Vector3(), _hand = new THREE.Vector3(), _fwd = new THREE.Vector3();
    function handPos(out) {
      camera.getWorldDirection(_fwd);
      out.copy(camera.position).addScaledVector(_fwd, 0.9);
      out.y -= 0.1;
      return out;
    }
    function startGacha() {
      if (gS.s !== 0) return false;
      if (focus.id === 'egg') setFocus('gacha');
      const ci = (Math.random() * 4) | 0;
      capTopMat.color.setHex(eggCols[ci][0]);
      capBotMat.color.setHex(eggCols[ci][1]);
      cap.rotation.set(0, 0, 0);
      capTop.position.set(0, 0, 0); capTop.rotation.set(0, 0, 0);
      capBot.position.set(0, 0, 0);
      slip.visible = false;
      for (const k in gFx) delete gFx[k];
      sfx('gacha');                                   // 手柄棘轮咔咔咔
      gS.s = 1; gS.t = 0;
      return true;
    }

    /* plants：叶片用带弧度的尖叶 + 细茎，摆在两侧靠后的角落 */
    const leafMats = [0x24452f, 0x2c5539, 0x1e3a29].map(c =>
      new THREE.MeshStandardMaterial({ color: c, roughness: .88, side: THREE.DoubleSide }));
    const stemMat = new THREE.MeshStandardMaterial({ color: 0x3a5a40, roughness: .9 });
    const veinMat = new THREE.LineBasicMaterial({ color: 0x8fb79a, transparent: true, opacity: .35 });
    function leafGeo(w, len) {
      const sh = new THREE.Shape();
      sh.moveTo(0, 0);
      sh.quadraticCurveTo(w, len * 0.42, 0, len);
      sh.quadraticCurveTo(-w, len * 0.42, 0, 0);
      const geo = new THREE.ShapeGeometry(sh, 8);
      const p = geo.attributes.position;
      for (let i = 0; i < p.count; i++) {
        const x = p.getX(i), y = p.getY(i), t = y / len;
        p.setZ(i, x * x * 6 + Math.sin(t * Math.PI) * 0.03 - t * t * len * 0.12);
      }
      geo.computeVertexNormals();
      return geo;
    }
    const plantArms = [];
    function plant(x, z, s) {
      const g = new THREE.Group();
      g.position.set(x, 0, z); g.scale.setScalar(s);
      const pot = cyl(0.23, 0.17, 0.34, 20, M.redDp(), 0, 0.17, 0);
      pot.castShadow = true; pot.receiveShadow = true; g.add(pot);
      const rim = new THREE.Mesh(new THREE.TorusGeometry(0.228, 0.02, 10, 24), M.redDp());
      rim.rotation.x = Math.PI / 2; rim.position.y = 0.34; g.add(rim);
      const soil = cyl(0.2, 0.2, 0.02, 20,
        new THREE.MeshStandardMaterial({ color: 0x2a1a13, roughness: 1 }), 0, 0.345, 0);
      g.add(soil);
      for (let i = 0; i < 11; i++) {
        const a = i * 2.39996 + 0.4;
        const tilt = 0.26 + (i % 4) * 0.16;
        const stemH = 0.3 + ((i * 7) % 5) * 0.055;
        const len = 0.52 + ((i * 11) % 5) * 0.07;
        const arm = new THREE.Group();
        arm.position.set(0, 0.35, 0);
        arm.rotation.y = a; arm.rotation.z = tilt;
        const stem = cyl(0.006, 0.009, stemH, 6, stemMat, 0, stemH / 2, 0);
        stem.castShadow = true; arm.add(stem);
        const leaf = new THREE.Mesh(leafGeo(0.075 + (i % 3) * 0.012, len), leafMats[i % 3]);
        leaf.position.set(0, stemH, 0);
        leaf.rotation.x = -0.28 - (i % 3) * 0.16;
        leaf.rotation.z = ((i % 2) ? 1 : -1) * 0.12;
        leaf.castShadow = true;
        // 叶脉：沿叶片中线的浅色细线
        const vein = new THREE.BufferGeometry().setFromPoints(
          Array.from({ length: 9 }, (_, k) => {
            const yy = len * (0.04 + k / 8 * 0.9);
            const tt = yy / len;
            return new THREE.Vector3(0, yy,
              Math.sin(tt * Math.PI) * 0.03 - tt * tt * len * 0.12 + 0.008);
          })
        );
        leaf.add(new THREE.Line(vein, veinMat));
        arm.add(leaf);
        plantArms.push({ arm, tilt, phase: x * 1.3 + i * 1.7 });
        g.add(arm);
      }
      return g;
    }
    room.add(plant(5.15, -5.05, 1.05));
    room.add(plant(-5.3, -5.2, 0.85));
    room.add(plant(-5.35, -3.9, 0.78));

    /* 🐻 bear — sitting on a stool near the table */
    const bear = makeBear();
    bear.position.set(1.55, 0.0, 1.75);
    bear.rotation.y = -0.9;
    bear.scale.setScalar(1.12);
    room.add(tag(bear, 'bear'));
    // little stool under the bear
    const bearStool = cyl(0.34, 0.36, 0.1, 18, M.wood(), 1.55, 0.36, 1.75);
    bearStool.castShadow = true; room.add(bearStool);
    [[-.16, -.16], [.16, -.16], [-.16, .16], [.16, .16]].forEach(([lx, lz]) => {
      const l = cyl(0.028, 0.028, 0.36, 8, M.dark(), 1.55 + lx, 0.18, 1.75 + lz);
      l.castShadow = true; room.add(l);
    });
    bear.position.y = 0.41;

    /* 🐇 rabbit — beside the cake, turned to face the viewer */
    const rabbit = makeRabbit();
    rabbit.position.set(-2.75, 0, -0.75);
    rabbit.rotation.y = -0.35;
    rabbit.scale.setScalar(1.0);
    room.add(tag(rabbit, 'rabbit'));

    /* a second, smaller rabbit peeking from behind the counter */
    const bunny2 = makeRabbit();
    bunny2.position.set(3.15, 0, -0.15);
    bunny2.rotation.y = -0.7;
    bunny2.scale.setScalar(0.82);
    room.add(tag(bunny2, 'rabbit'));

    /* 🥥 椰子宝宝 —— 站在桌子左前方，正对着镜头 */
    const coco = makeCoco();
    coco.position.set(-0.3, 0, 2.7);
    coco.rotation.y = -0.6;
    coco.scale.setScalar(1.25);
    room.add(tag(coco, 'coco'));

    /* 🐻🐇 easter eggs on the floor near the counter */
    const eggMat = [M.red(), M.cream(), M.gold()];
    [[3.0, 2.5], [3.3, 3.0], [2.85, 3.3], [3.45, 2.15]].forEach((p, i) => {
      const e = new THREE.Mesh(new THREE.SphereGeometry(0.14, 14, 12), eggMat[i % 3]);
      e.scale.set(1, 1.3, 1);
      e.position.set(p[0], 0.16, p[1]);
      e.castShadow = true; e.receiveShadow = true;
      room.add(e);
    });

    /* wall clock */
    const wallClock = new THREE.Group();
    wallClock.position.set(3.55, 2.85, -5.72);
    const cf = new THREE.Mesh(new THREE.CylinderGeometry(0.32, 0.32, 0.06, 28), M.trim());
    cf.rotation.x = Math.PI / 2; wallClock.add(cf);
    const cc = new THREE.Mesh(new THREE.CircleGeometry(0.26, 28), M.cream());
    cc.position.z = 0.04; wallClock.add(cc);
    const h1 = box(0.02, 0.15, 0.01, M.dark(), 0, 0.07, 0.05); wallClock.add(h1);
    const h2 = box(0.02, 0.21, 0.01, M.redDp(), 0.04, 0.02, 0.05); wallClock.add(h2);
    room.add(wallClock);

    /* ── hotspot anchors (world space) ───────────────────── */
    const anchors = [
      { id: 'polaroid', en: 'polaroid', cn: '拍立得', enName: 'Polaroid', icon: '📷',
        pos: new THREE.Vector3(-3.08, 1.22, -2.38), pin: 0, lift: 56, drop: 0.36,
        say: '兔小姐：笑一个，3、2、1——', sayEn: 'Miss Rabbit: smile — 3, 2, 1…',
        act: '拍一张', actEn: 'take a photo',
        html: '<p>小圆桌上摆着一台拍立得，按一下就能留下今天。</p><p>墙上那三张照片，就是从这里拍出来的。</p><span class="q">“留一个位置，是怕你不好意思站过来。”</span>',
        htmlEn: '<p>A Polaroid sits on the little round table — one press keeps today.</p><p>The three photos on the wall came from right here.</p><span class="q">“I left a spot empty, in case you felt shy about standing there.”</span>' },
      { id: 'letter', en: 'letter', cn: '一封信', enName: 'A letter', icon: '💌',
        pos: new THREE.Vector3(-1.15, 1.62, 1.05), pin: 0, lift: 24, drop: 0.72,
        say: '熊：写了很久的信，你慢慢看。', sayEn: 'Bear: I wrote this for a long time. Take your time.',
        act: '拆开读', actEn: 'open the letter',
        html: '<p>卡卡，生日快乐呀！</p>' +
              '<p>你是一个特别好的人，真诚又热忱，身边的人跟你相处都会觉得很温暖。祝你接下来运动一切顺利，训练和比赛都顺顺利利，想达成的目标都一步步靠近。愿你天天开心，没有烦恼，新的一岁被好事和好运围着转。</p>' +
              '<span class="q">生日快乐，要一直闪闪发光呀！</span>',
        htmlEn: '<p>Kaka, happy birthday!</p>' +
              '<p>You are such a good person — sincere and warm, and everyone around you feels it. May your sports go smoothly: training and competitions all the way, every goal moving a step closer. May you be happy every day, free of worries, and surrounded by good things and good luck in this new year.</p>' +
              '<span class="q">Happy birthday — keep shining, always.</span>' },
      { id: 'wish', en: 'wish', cn: '许愿', enName: 'Make a wish', icon: '🎂',
        pos: new THREE.Vector3(-0.6, 1.75, 0.4), pin: 0, drop: 0.82,
        say: '熊：把愿望写在蛋糕上的小牌子里吧。', sayEn: 'Bear: write your wish on the little sign on the cake.',
        act: '许愿', actEn: 'make a wish',
        html: '<p>蛋糕顶上立着一块小牌子。熊说，把愿望写在 <strong>牌子上</strong>，今年的每一天都会替你记着。</p><span class="q">“生日快乐不是关于变老，<br />是关于还能再多一岁。”</span>',
        htmlEn: '<p>A little sign stands on top of the cake. Bear says to write your wish <strong>on the sign</strong> — every day this year will remember it for you.</p><span class="q">“A birthday isn\'t about getting older —<br />it\'s about getting one more year.”</span>' },
      { id: 'merch', en: 'merch', cn: '陆沉的谷子', enName: "Lu Chen's merch", icon: '🌹',
        pos: new THREE.Vector3(-1.35, 1.68, -0.15), pin: 0, lift: 150, drop: 1.06,
        say: '陆沉：……（他只是安静地看着你）', sayEn: 'Lu Chen: … (he just looks at you quietly)',
        act: '打个招呼', actEn: 'say hi',
        refs: [{ src: 'assets/merch-ref.jpg', cap: '陆沉 · 五周年 · 40cm' }],
        html: '<p>蛋糕左边坐着一位 <strong>40cm 的陆沉</strong>，五周年的大娃，今天也来给你过生日。</p>' +
              '<p>他不说话，就安安静静坐在桌上，替你看住蛋糕顶上那块小牌子。</p>' +
              '<span class="q">“坐在这里，<br />就已经很像一句生日快乐了。”</span>',
        htmlEn: '<p>To the left of the cake sits a <strong>40cm Lu Chen</strong> — the fifth-anniversary plush, here for your birthday too.</p>' +
              '<p>He does not talk. He just sits quietly on the table, keeping an eye on the little sign on the cake.</p>' +
              '<span class="q">“Just sitting here<br />already sounds like a happy birthday.”</span>' },
      { id: 'film', en: 'film', cn: '回忆胶卷', enName: 'Memory film', icon: '🎞️',
        pos: new THREE.Vector3(1.95, 1.84, -5.6), pin: 0, lift: 26, drop: 0.62,
        say: '兔小姐：卷轴里全是那天的照片，拉开看看。', sayEn: 'Miss Rabbit: the scroll holds every photo from that day.',
        act: '拉开卷轴', actEn: 'unroll the scroll',
        refs: [1, 2, 3, 4, 5, 6].map(n => ({ src: 'assets/memory-' + n + '.jpg', cap: '回忆 ' + n })),
        html: '<p>后墙上挂着一卷回忆卷轴，六张照片都收在里面，想看就拉开，看完再卷回去。</p>' +
              '<p>熊说：想冲洗的时候再冲洗，不着急。</p>',
        htmlEn: '<p>A memory scroll hangs on the back wall — all six photos from that day. Unroll it whenever you like, and roll it back when you are done.</p>' +
              '<p>Bear says: develop them whenever you feel like it. No rush.</p>' },
      { id: 'card', en: 'photocard', cn: '小卡', enName: 'Photocard', icon: '🎴',
        pos: new THREE.Vector3(0.16, 1.55, 0.92), pin: 0, lift: 24, drop: 0.62,
        say: '兔小姐：这张小卡只此一张，撕开看看背面。', sayEn: 'Miss Rabbit: this photocard is one of a kind — tear it open.',
        act: '去撕开', actEn: 'tear it open',
        refs: [{ src: 'assets/card.jpg', cap: '小卡 · 只此一张' }],
        html: '<p>桌上立着一张只此一张的小卡。沿着虚线撕开，背面还藏着一句话。</p>',
        htmlEn: '<p>On the table stands a photocard — the only one in the world. Tear along the dotted line; a line is hidden on the back.</p>' },
      { id: 'gacha', en: 'capsule', cn: '扭蛋机', enName: 'Capsule machine', icon: '🎰',
        pos: new THREE.Vector3(4.5, 2.2, 2.9), pin: 0, drop: 1.5,
        say: '熊：扭一个，今天手气好。', sayEn: 'Bear: spin one — luck is on your side today.',
        act: '扭一个', actEn: 'spin one',
        html: '<p>扭蛋机今天只吐一张纸条。</p>',
        htmlEn: '<p>The capsule machine only gives out one slip today.</p>' },
      { id: 'coffee', en: 'coffee', cn: '咖啡馆', enName: 'The coffee bar', icon: '☕',
        pos: new THREE.Vector3(4.9, 1.45, 0.12), pin: 0, drop: 0.3,
        say: '熊：第二杯给你留着，慢慢喝。', sayEn: 'Bear: the second cup is saved for you. Sip it slowly.',
        act: '喝一口', actEn: 'take a sip',
        html: '<p>咖啡机今天只出两种：<strong>「刚好」</strong>和<strong>「再等一下」</strong>。</p><p>熊给你留了第二杯，说第二杯要慢慢喝。</p>',
        htmlEn: '<p>The coffee machine makes only two things today: <strong>“just right”</strong> and <strong>“wait a little longer”</strong>.</p><p>Bear saved the second cup for you — the second cup is meant to be sipped slowly.</p>' },
      { id: 'bear', en: 'bear', cn: '熊店长', enName: 'Mr. Bear', icon: '🐻',
        pos: new THREE.Vector3(1.55, 1.45, 1.75), pin: 0, lift: 150, drop: 1.0,
        say: '熊店长：欢迎光临，今天只有你一位客人。', sayEn: 'Mr. Bear: welcome — you are the only guest today.',
        act: '打个招呼', actEn: 'say hi',
        html: '<p>熊店长看起来很凶，其实在柜台后面偷偷数你今天笑了几次。</p><span class="q">“欢迎光临。<br />今天这里只有你一个人是客人，其他人都是我请的。”</span>',
        htmlEn: '<p>Mr. Bear looks fierce, but behind the counter he is secretly counting how many times you smiled today.</p><span class="q">“Welcome in.<br />You are the only guest today — everyone else is someone I invited.”</span>' },
      { id: 'rabbit', en: 'rabbit', cn: '兔小姐', enName: 'Miss Rabbit', icon: '🐇',
        pos: new THREE.Vector3(-2.75, 1.05, -0.75), pin: 0, lift: 110, drop: 0.6,
        say: '兔小姐：灯串我绕了三圈，够亮吗？', sayEn: 'Miss Rabbit: I wound the lights three times — bright enough?',
        act: '蹦一下', actEn: 'hop',
        html: '<p>兔小姐负责把灯串绕三圈——绕得越多，房间越亮。</p><p>她说这是给自己的生日礼物，虽然今天是 <strong>kaka</strong> 的。</p>',
        htmlEn: '<p>Miss Rabbit wound the fairy lights three times — the more loops, the brighter the room.</p><p>She says it is her own birthday gift, even though today belongs to <strong>kaka</strong>.</p>' },
      { id: 'coco', en: 'coconut', cn: '椰子宝宝', enName: 'Coconut baby', icon: '🥥',
        pos: new THREE.Vector3(-0.3, 1.2, 2.7), pin: 0, lift: 24, drop: 1.2,
        say: '椰子宝宝：今天也要元气满满！', sayEn: 'Coconut baby: stay full of energy today!',
        act: '抱一抱', actEn: 'give a hug',
        html: '<p>椰子宝宝是今天的特邀嘉宾，头顶插着吸管，随时准备被你吸一口。</p>' +
              '<p>它说自己不是水果，是<b>「今天最甜的那一口」</b>。</p>' +
              '<span class="q">“椰子汁给你，蛋糕也给你，生日快乐都给你。”</span>',
        htmlEn: '<p>Coconut baby is today\'s special guest — straw on top, ready whenever you want a sip.</p>' +
              '<p>It says it is not a fruit, it is <b>“the sweetest sip of today”</b>.</p>' +
              '<span class="q">“The coconut water is yours, the cake is yours, and happy birthday is yours too.”</span>' },
    ];

    /* ── camera rig ───────────────────────────────────────── */
    const rig = {
      base: new THREE.Vector3(-8.6, 6.5, 12.4),
      tgtBase: new THREE.Vector3(-0.1, 1.5, -0.4),
      yaw: 0, pitch: 0, zoom: 1,
      yawT: 0, pitchT: 0, zoomT: 1,
    };
    const state = {
      enter: 0, enterT: 0, dragYaw: 0, dragPitch: 0,
      mode: 'room', fp: 0, fpYaw: 0.075, fpPitch: -0.03,
    };
    /* portrait screens get a wider lens and a longer pull-back so the
       bear, the rabbit and the cake all stay in frame */
    const lens = { fov: 38, dist: 1, shift: 0, drop: 0 };

    /* ── close-up focus: 镜头推进，物件自己慢慢转 360° ──────── */
    const FOCUS = {
      polaroid: { d: 2.15, y: 0.95, z: -2.36, az: 0.92 },
      letter:   { d: 2.0,  y: 0.88, z: 1.02, p: 0.5 },
      wish:     { d: 2.8,  y: 1.3,  z: 0.4,  p: 0.15 },
      merch:    { d: 2.9,  y: 1.32, z: -0.15 },
      film:     { d: 3.3,  y: SCROLL.y, z: SCROLL.z + 0.02, x: SCROLL.x + SCROLL.len / 2, az: 0, p: 0.03, fov: 40 },
      card:     { d: 1.55, y: 1.05, z: 0.92 },
      gacha:    { d: 3.6,  y: 1.05, z: 2.9,  az: 0.15, p: 0.1, fov: 60 },
      coffee:   { d: 2.4,  y: 1.32, z: 0.05, fov: 46 },
      bear:     { d: 4.6,  y: 1.2,  z: 1.75, p: 0.12 },
      rabbit:   { d: 3.9,  y: 1.0,  z: -0.75, p: 0.12 },
      coco:     { d: 3.4,  y: 0.72, z: 2.7, p: 0.14 },
    };
    const focus = {
      id: null, blend: 0, spin: 0, orbit: 0, pitch: 0.18, dist: 1.6, az: null, fov: 34,
      target: new THREE.Vector3(), targetT: new THREE.Vector3(), distT: 1.6, lastTouch: 0,
    };
    const filmA = anchors.find(x => x.id === 'film');
    /* 掉进空档的扭蛋：不是常驻物件，只在「蹲下拿蛋」的时候当镜头目标 */
    const PSEUDO = {
      egg: { pos: new THREE.Vector3(4.72, 0.3, 3.32), focus: { d: 1.75, y: 0.34, az: 0.22, p: 0.03, fov: 46 } },
    };
    /* 卷轴近景：镜头跟着拉开的长度走——没拉开时凑近看，拉满了再看全卷 */
    function filmCam(instant) {
      const xR = SCROLL.min + scrollO * (SCROLL.len - SCROLL.min);
      const half = Math.tan((focus.fov * Math.PI / 180) / 2) * camera.aspect;
      const full = Math.max(FOCUS.film.d, (SCROLL.len + 0.4) / (2 * half) * 1.08);
      focus.targetT.set(SCROLL.x + xR / 2, SCROLL.y - 0.1, SCROLL.z + 0.02);
      if (camera.aspect < 1) {
        focus.distT = Math.min(Math.max(xR + 0.9, 1.5), 3.3) / (2 * half) * 1.1;
      } else {
        focus.distT = Math.min(full, Math.max(1.95, (xR + 1.1) / (2 * half) * 1.08));
      }
      if (instant) { focus.target.copy(focus.targetT); focus.dist = focus.distT; }
    }
    const _roomPos = new THREE.Vector3(), _roomTgt = new THREE.Vector3();
    const _fpPos = new THREE.Vector3(), _fpTgt = new THREE.Vector3();
    const _fPos = new THREE.Vector3(), _fDir = new THREE.Vector3();
    const FP = { x: -0.9, y: 1.52, z: 4.5 };

    function applyCamera() {
      const s = rig;
      // 进门之后镜头推近一点
      const sc = state.enter;
      const inZ = 1 - sc * 0.24;
      const orbit = sc * 0.42;
      const radius = Math.hypot(s.base.x, s.base.z) * inZ * s.zoom * lens.dist;
      const ang = Math.atan2(s.base.z, s.base.x) + orbit + state.dragYaw;
      // 竖屏把镜头压到天花板下面，抬头才看得到天花板（否则墙顶以上是一片黑）
      const y = s.base.y * (1 - sc * 0.16) * (1 - 0.09 * lens.drop) + state.dragPitch * 4.2;
      _roomPos.set(
        Math.cos(ang) * radius,
        Math.max(1.4, y),
        Math.sin(ang) * radius
      );
      _roomTgt.copy(s.tgtBase);
      _roomTgt.x += state.dragYaw * 1.6 + lens.shift;
      _roomTgt.y += state.dragPitch * 1.2;

      // 第一人称：站在房间里平视，拖动转头
      if (state.fp > 0.001) {
        const yaw = state.fpYaw, pitch = state.fpPitch;
        _fpPos.set(FP.x, FP.y, FP.z);
        _fpTgt.set(
          FP.x + Math.sin(yaw) * Math.cos(pitch),
          FP.y + Math.sin(pitch),
          FP.z - Math.cos(yaw) * Math.cos(pitch)
        );
        _roomPos.lerp(_fpPos, state.fp);
        _roomTgt.lerp(_fpTgt, state.fp);
      }

      const blend = focus.blend;
      if (blend > 0.001) {
        if (focus.az != null) _fDir.set(Math.sin(focus.az + focus.orbit), 0, Math.cos(focus.az + focus.orbit));
        else _fDir.set(rig.base.x - focus.target.x, 0, rig.base.z - focus.target.z).normalize();
        const d = focus.dist;
        _fPos.copy(focus.target)
          .addScaledVector(_fDir, Math.cos(focus.pitch) * d);
        _fPos.y += Math.sin(focus.pitch) * d + 0.06;
        _fPos.x = Math.max(-5.2, Math.min(5.2, _fPos.x));
        _fPos.z = Math.max(-5.2, Math.min(5.2, _fPos.z));
        _fPos.y = Math.max(0.55, Math.min(4.7, _fPos.y));
        camera.position.lerpVectors(_roomPos, _fPos, blend);
        _roomTgt.lerp(focus.target, blend);
      } else {
        camera.position.copy(_roomPos);
      }
      camera.lookAt(_roomTgt);

      // 镜头降到天花板下面时天花板淡入；俯视时完全不显示
      const co = Math.max(0, Math.min(1, (5.45 - camera.position.y) / 0.25));
      ceilMat.opacity = co; ceiling.visible = co > 0.01;

      const fpFov = camera.aspect < 1 ? 82 : 62;
      const baseFov = lens.fov + (fpFov - lens.fov) * state.fp;
      const fv = baseFov + ((focus.fov || 34) - baseFov) * blend;
      if (Math.abs(camera.fov - fv) > 0.02) {
        camera.fov = fv;
        camera.updateProjectionMatrix();
      }
    }

    /* ── project a world point to screen px ───────────────── */
    const _v = new THREE.Vector3();
    function project(vec) {
      _v.copy(vec).project(camera);
      const w = renderer.domElement.clientWidth;
      const h = renderer.domElement.clientHeight;
      return {
        x: (_v.x * 0.5 + 0.5) * w,
        y: (-_v.y * 0.5 + 0.5) * h,
        visible: _v.z < 1 && _v.x > -1.25 && _v.x < 1.25 && _v.y > -1.25 && _v.y < 1.25,
        depth: _v.z,
      };
    }

    /* ── resize ───────────────────────────────────────────── */
    let lastW = 0, lastH = 0;
    function resize() {
      const w = canvas.clientWidth || window.innerWidth;
      const h = canvas.clientHeight || window.innerHeight;
      if (w === lastW && h === lastH) return;
      lastW = w; lastH = h;
      renderer.setPixelRatio(Math.min(devicePixelRatio || 1, 2));
      renderer.setSize(w, h, false);
      camera.aspect = w / h;

      // a narrow viewport sees a narrow slice of the room — widen the
      // lens and pull back so the whole stage still fits
      const a = camera.aspect;
      if (a < 1.15) {
        const k = Math.min(1, (1.15 - a) / 0.62);      // 0 = desktop, 1 = phone
        lens.fov = 38 + 16 * k;
        lens.dist = 1 + 0.34 * k;
        lens.shift = 1.4 * k;
        lens.drop = k;
      } else {
        lens.fov = 38; lens.dist = 1; lens.shift = 0; lens.drop = 0;
      }
      camera.fov = lens.fov;
      camera.updateProjectionMatrix();
      applyCamera();
    }
    resize();
    window.addEventListener('resize', resize);

    /* ── animate ──────────────────────────────────────────── */
    const clock = new THREE.Clock();
    let t = 0;
    function update() {
      const dt = Math.min(clock.getDelta(), 0.05);
      t += dt;

      resize();   // picks up any viewport change, even without a resize event

      // advance running cutscenes
      for (const k in fx) { fx[k] += dt; if (fx[k] > FX_DUR[k]) delete fx[k]; }

      // idle breathing
      bear.position.y = 0.41 + Math.sin(t * 1.6) * 0.018;
      bear.rotation.y = -0.9 + Math.sin(t * 0.6) * 0.07;
      bear.rotation.z = Math.sin(t * 1.1) * 0.012;
      rabbit.position.y = Math.sin(t * 2.1) * 0.022;
      rabbit.rotation.y = -0.35 + Math.sin(t * 0.8) * 0.1;
      rabbit.rotation.z = Math.sin(t * 1.7) * 0.02;
      bunny2.position.y = Math.sin(t * 1.8 + 1.4) * 0.016;
      bunny2.rotation.y = -0.7 + Math.sin(t * 0.6 + 2) * 0.09;

      /* 绿植：被空调风轻轻吹动 */
      for (const p of plantArms) {
        p.arm.rotation.z = p.tilt
          + Math.sin(t * 0.8 + p.phase) * 0.018
          + Math.sin(t * 2.1 + p.phase * 1.7) * 0.006;
      }

      /* 信：纸张从信封里抽出来，立起来给你读 */
      if (fx.letter !== undefined) {
        const k = easeOut(Math.min(1, fx.letter / 1.15));
        letterPaper.visible = true;
        letterPaper.position.set(-1.15, 0.83 + k * 0.36, 1.05 + k * 0.16);
        letterPaper.rotation.x = -Math.PI / 2 + k * 1.32;
        letterPaper.rotation.y = -0.55 + Math.sin(t * 1.3) * 0.06;
        letterPaper.rotation.z = Math.sin(t * 1.3) * 0.03;
        letterPaper.scale.setScalar(0.9 + k * 0.3);
      } else if (letterPaper.visible) {
        letterPaper.visible = false;
        letterPaper.rotation.set(-Math.PI / 2, 0, 0);
        letterPaper.scale.setScalar(1);
      }

      /* 谷子：小小地蹦一下，抬手跟你打招呼 */
      if (fx.merch !== undefined) {
        const e = fx.merch;
        merch.position.y = 0.78 + Math.abs(Math.sin(e * 5.5)) * 0.07;
        merch.rotation.y = -0.55 + Math.sin(e * 4) * 0.22;
        merch.userData.armR.rotation.z = 0.34 + Math.abs(Math.sin(e * 7)) * 1.4;
        merch.userData.head.rotation.z = Math.sin(e * 6) * 0.06;
      } else {
        merch.position.y = 0.78;
        merch.rotation.y = -0.55;
        merch.rotation.z = Math.sin(t * 0.9) * 0.008;
        merch.userData.armR.rotation.z = 0.34 + Math.sin(t * 1.3) * 0.04;
        merch.userData.head.rotation.z = Math.sin(t * 0.7) * 0.02;
      }

      /* 胶卷：吧台上的片盘转起来，慢慢停 */
      if (fx.film !== undefined) reel.rotation.z -= dt * 11 * (1 - fx.film / FX_DUR.film);
      /* 卷轴：自由拉开 / 合上 */
      if (Math.abs(scrollOT - scrollO) > 0.0005) {
        scrollO += (scrollOT - scrollO) * Math.min(1, dt * 4.2);
        if (Math.abs(scrollOT - scrollO) < 0.001) scrollO = scrollOT;
        layoutScroll(scrollO);
      }
      const sk = stepOf(scrollOT);
      if (sk !== lastScrollStep) { lastScrollStep = sk; sfx('slide'); }   // 每拉开 / 卷回一张响一下
      filmA.pos.x = SCROLL.x + SCROLL.min + scrollO * (SCROLL.len - SCROLL.min);   // 热点跟着纸卷走
      if (focus.id === 'film') {
        filmCam(false);
        focus.target.lerp(focus.targetT, Math.min(1, dt * 6));
        focus.dist += (focus.distT - focus.dist) * Math.min(1, dt * 6);
      }

      /* 小卡：从桌上轻轻浮起来，转个身 */
      if (fx.card !== undefined) {
        const e = fx.card;
        const k = Math.sin(Math.min(1, e / FX_DUR.card) * Math.PI);
        cardG.position.y = 0.79 + k * 0.3;
        cardG.rotation.y = -0.52 + k * 0.8;
        cardG.rotation.z = Math.sin(e * 7) * 0.05 * k;
      } else {
        cardG.position.y = 0.79;
        cardG.rotation.y = -0.52;
        cardG.rotation.z = 0;
      }

      /* 扭蛋机：摇手柄 → 蛋从肚口钻出来，沿弹道转一圈 → 滑进空档 →
         自己蹲下来拿到手里 → 打开 */
      if (gS.s === 1) {
        gS.t += dt;
        const e = gS.t;
        if (e >= 0.5 && !gFx.out) { gFx.out = 1; sfx('capOut'); }     // 胶囊从肚口钻出来
        if (e >= 0.9 && !gFx.roll) { gFx.roll = 1; sfx('roll'); }    // 沿着弹道滚
        crank.rotation.z = e < 0.5 ? -(e / 0.5) * Math.PI * 2 : 0;      // 摇手柄转一整圈
        belly.rotation.y += dt * 4.5 * Math.max(0, 1 - e / 1.1);        // 肚里的蛋跟着晃
        if (e < 0.5) {
          cap.visible = false;
        } else if (e < 0.9) {
          cap.visible = true;                                           // 从玻璃肚口钻出来
          const k = easeOut((e - 0.5) / 0.4);
          chuteCurve.getPoint(0, _hand);
          cap.position.set(_hand.x * k, 1.4 + (_hand.y - 1.4) * k, _hand.z * k);
          cap.rotation.set(0, 0, 0);
        } else {
          const f = Math.min(1, (e - 0.9) / 2.5);
          chuteCurve.getPoint(f, cap.position);
          cap.rotation.x -= dt * 9;                                      // 沿着轨道滚
          cap.rotation.z = Math.sin(f * 20) * 0.25;
          if (f >= 1) { gS.s = 2; gS.t = 0; }
        }
      } else if (gS.s === 2) {
        if (!gFx.drop) { gFx.drop = 1; sfx('drop'); }                   // 掉进空档
        gS.t += dt;                                                     // 掉进空档，弹两下停住
        const k = Math.min(1, gS.t / 0.6);
        cap.position.set(
          CHUTE_END.x + (TRAY.x - CHUTE_END.x) * k,
          CHUTE_END.y + (TRAY.y - CHUTE_END.y) * k * k + Math.abs(Math.sin(k * Math.PI * 2.5)) * 0.06 * (1 - k),
          CHUTE_END.z + (TRAY.z - CHUTE_END.z) * k);
        if (k < 1) cap.rotation.x -= dt * 7 * (1 - k);
        else {
          cap.rotation.x += (0.2 - cap.rotation.x) * Math.min(1, dt * 8);
          cap.rotation.z *= 1 - Math.min(1, dt * 8);
        }
      } else if (gS.s === 3) {
        if (!gFx.grab) { gFx.grab = 1; sfx('grab'); }                   // 蹲下来拿蛋
        gS.t += dt;                                                     // 蹲下来，把蛋拿到手里
        const k = Math.min(1, gS.t / 0.85);
        handPos(_hand);
        cap.position.lerpVectors(capFrom, _hand, easeOut(k));
        cap.position.y += Math.sin(k * Math.PI) * 0.1;
        cap.quaternion.slerp(camera.quaternion, Math.min(1, dt * 5));
        if (k >= 1) { gS.s = 4; gS.t = 0; }
      } else if (gS.s === 4) {
        handPos(_hand);                                                 // 拿在手里，跟着镜头走
        cap.position.lerp(_hand, Math.min(1, dt * 14));
        cap.quaternion.slerp(camera.quaternion, Math.min(1, dt * 8));
      } else if (gS.s === 5) {
        if (!gFx.crack) { gFx.crack = 1; sfx('crack'); }                // 胶囊掀开
        if (gS.t > 0.4 && !gFx.slip) { gFx.slip = 1; sfx('slip'); }     // 纸条冒出来
        gS.t += dt;                                                     // 打开：上半壳掀开，纸条冒出来
        handPos(_hand);
        cap.position.lerp(_hand, Math.min(1, dt * 14));
        cap.quaternion.slerp(camera.quaternion, Math.min(1, dt * 8));
        const k = easeOut(Math.min(1, gS.t / 0.8));
        capTop.position.set(0.075 * k, 0.115 * k, 0);
        capTop.rotation.z = -1.0 * k;
        slip.visible = true;
        slip.position.set(-0.06 * k, 0.03 + 0.085 * k, 0.012);
        slip.scale.setScalar(0.3 + 0.95 * k);
        if (gS.t > 0.95) { gS.s = 6; if (gS.cb) gS.cb(); }
      }
      if (gS.s !== 1) crank.rotation.z += (0 - crank.rotation.z) * Math.min(1, dt * 6);

      /* 拍立得：相纸从机身滑出来 */
      if (ejectT >= 0) {
        ejectT += dt;
        ejectPhoto.visible = true;
        const k = Math.min(1, ejectT / 0.9);
        const eo = 1 - Math.pow(1 - k, 3);
        ejectPhoto.position.set(0, 0.05, 0.12 + eo * 0.4);
        ejectPhoto.rotation.x = -Math.PI / 2 + eo * 0.22;
        if (ejectT > 2.2) { ejectT = -1; ejectPhoto.visible = false; }
      }

      /* 氢气球：贴着天花板轻轻浮动，线跟着晃 */
      for (let i = 0; i < balloons.length; i++) {
        const b = balloons[i], u = b.userData;
        b.position.y = u.by + Math.sin(t * 0.9 + u.ph) * u.amp;
        b.position.x = u.bx + Math.sin(t * 0.45 + u.ph * 1.3) * u.sway;
        b.position.z = u.bz + Math.cos(t * 0.38 + u.ph * 0.7) * u.sway;
        b.rotation.z = Math.sin(t * 0.7 + u.ph) * 0.06;
        b.rotation.x = Math.cos(t * 0.55 + u.ph) * 0.04;
      }

      /* 咖啡：杯子轻轻一抬再落下，热气持续往上飘 */
      if (fx.coffee !== undefined) {
        const k = Math.min(1, fx.coffee / 0.9);
        cup.position.y = 1.19 + Math.sin(k * Math.PI) * 0.16;
        cup.rotation.y = Math.sin(k * Math.PI) * 0.9;
      } else {
        cup.position.y = 1.19; cup.rotation.y = 0;
      }
      const steaming = fx.coffee !== undefined;
      steam.forEach((s, i) => {
        s.visible = steaming;
        if (!steaming) return;
        const ph = (t * 0.5 + i * 0.25) % 1;
        s.position.set(4.9 + Math.sin((t + i) * 1.4) * 0.035, 1.3 + ph * 0.45, 0.12);
        s.scale.setScalar(0.5 + ph * 1.6);
        s.material.opacity = (1 - ph) * 0.5;
      });

      /* 熊：跳两下、挥手 */
      if (fx.bear !== undefined) {
        const e = fx.bear;
        bear.position.y += Math.abs(Math.sin(e * 8)) * 0.14;
        bear.rotation.y = -0.9 + Math.sin(e * 7) * 0.18;
        bear.userData.armR.rotation.z = 0.42 + Math.abs(Math.sin(e * 9)) * 1.9;   // 抬手挥一挥
        bear.scale.set(1.12, 1.12 + Math.sin(e * 16) * 0.03, 1.12);
      } else {
        bear.userData.armR.rotation.z = 0.42 + Math.sin(t * 1.2) * 0.04;
        if (bear.scale.y !== 1.12) bear.scale.set(1.12, 1.12, 1.12);
      }

      /* 椰子宝宝：蹦起来挥手，头顶的吸管跟着晃 */
      if (fx.coco !== undefined) {
        const e = fx.coco;
        coco.position.y = Math.abs(Math.sin(e * 6.5)) * 0.3;
        coco.rotation.y = -0.6 + Math.sin(e * 5) * 0.28;
        coco.userData.armR.rotation.z = 0.62 + Math.abs(Math.sin(e * 9)) * 1.8;
        coco.userData.armL.rotation.z = -0.62 - Math.abs(Math.sin(e * 9 + 0.8)) * 0.7;
        coco.userData.straw.rotation.z = -0.3 + Math.sin(e * 13) * 0.25;
        coco.scale.set(1.25, 1.25 + Math.sin(e * 13) * 0.05, 1.25);
      } else {
        coco.position.y = Math.sin(t * 2.2 + 0.6) * 0.012;
        coco.rotation.y = -0.6 + Math.sin(t * 0.7) * 0.08;
        coco.userData.armR.rotation.z = 0.62 + Math.sin(t * 1.6) * 0.06;
        coco.userData.armL.rotation.z = -0.62;
        coco.userData.straw.rotation.z = -0.3 + Math.sin(t * 2.2) * 0.05;
        if (coco.scale.y !== 1.25) coco.scale.set(1.25, 1.25, 1.25);
      }

      /* 兔：原地蹦一下，耳朵跟着甩 */
      if (fx.rabbit !== undefined) {
        const e = fx.rabbit;
        rabbit.position.y += Math.abs(Math.sin(e * 7)) * 0.42;
        rabbit.rotation.y = -0.35 + Math.sin(e * 5) * 0.2;
        rabbit.userData.earL.rotation.z = 0.19 + Math.sin(e * 12) * 0.4;
        rabbit.userData.earR.rotation.z = -0.19 - Math.sin(e * 12 + 0.6) * 0.4;
      } else {
        rabbit.userData.earL.rotation.z = 0.19;
        rabbit.userData.earR.rotation.z = -0.19;
      }

      // fairy light twinkle
      lights.forEach((l) => {
        const k = 0.72 + 0.28 * (0.5 + 0.5 * Math.sin(t * 2.4 + l.phase));
        l.mesh.material.color.setScalar(k);
      });

      // neon breathe
      neonLight.intensity = 22 + Math.sin(t * 1.3) * 6;
      signMat.opacity = 0.9 + Math.sin(t * 1.3) * 0.1;

      // close-up blend + turntable spin
      state.enter += (state.enterT - state.enter) * Math.min(1, dt * 2.4);
      state.fp += ((state.mode === 'fp' ? 1 : 0) - state.fp) * Math.min(1, dt * 3.2);
      if (Math.abs(state.fp - (state.mode === 'fp' ? 1 : 0)) < 0.001) state.fp = state.mode === 'fp' ? 1 : 0;
      const wantFocus = focus.id ? 1 : 0;
      focus.blend += (wantFocus - focus.blend) * Math.min(1, dt * 5);
      if (Math.abs(focus.blend - wantFocus) < 0.0015) focus.blend = wantFocus;
      if (focus.id) {
        // 扭蛋机在出蛋的时候不转台，免得蛋被转走
        const hold = focus.id === 'gacha' && gS.s !== 0;
        if (t - focus.lastTouch > 2.4 && !hold) focus.spin += dt * 0.62;
        const sg = spinGroups[focus.id];
        if (sg) sg.obj.rotation.y = sg.base + focus.spin;
        if (focus.id === 'egg') focus.orbit = focus.spin;      // 手里拿着蛋：拖动是绕着蛋转
      } else if (state.mode === 'room' && !dragState.active && !dragState.moved) {
        // slow camera drift when idle (stops once you drag it yourself)
        state.dragYaw += (Math.sin(t * 0.22) * 0.035 - state.dragYaw) * dt * 0.9;
        state.dragPitch += (Math.sin(t * 0.17) * 0.012 - state.dragPitch) * dt * 0.9;
      }
      applyCamera();
      renderer.render(scene, camera);
    }

    /* ── drag interaction ─────────────────────────────────── */
    const dragState = { active: false, x: 0, y: 0, moved: false, scroll: null };
    const _p1 = new THREE.Vector3(), _p2 = new THREE.Vector3();
    // 不抢指针：热点光晕上按下时也要能拖（move/up 挂在 window 上，会冒泡上来）
    function beginDrag(e) {
      dragState.active = true;
      dragState.x = e.clientX; dragState.y = e.clientY;
      dragState.scroll = null;
      // 近景看卷轴时，按在卷轴上横向拖 = 拉开 / 卷回
      if (focus.id === 'film') {
        const p = pick(e.clientX, e.clientY);
        if (p && p.part) {
          const a = project(_p1.set(SCROLL.x, SCROLL.y, SCROLL.z));
          const b = project(_p2.set(SCROLL.x + 1, SCROLL.y, SCROLL.z));
          dragState.scroll = { x: e.clientX, o: scrollOT, ppu: Math.max(24, Math.abs(b.x - a.x)), moved: false };
        }
      }
    }
    function onDown(e) {
      beginDrag(e);
      try { canvas.setPointerCapture(e.pointerId); } catch (_) { /* synthetic pointers */ }
    }
    function onMove(e) {
      if (!dragState.active) return;
      const dx = e.clientX - dragState.x;
      const dy = e.clientY - dragState.y;
      dragState.x = e.clientX; dragState.y = e.clientY;
      if (Math.abs(dx) + Math.abs(dy) > 1) dragState.moved = true;
      if (dragState.scroll) {
        // 卷轴：横向拖动就是拉开 / 卷回，跟手
        const sc = dragState.scroll;
        if (Math.abs(e.clientX - sc.x) > 3) sc.moved = true;
        scrollOT = Math.max(0, Math.min(1, sc.o + (e.clientX - sc.x) / sc.ppu / (SCROLL.len - SCROLL.min)));
        scrollO = scrollOT;
        layoutScroll(scrollO);
        focus.lastTouch = t;
        return;
      }
      if (focus.id) {
        // 近景：横向拖动转物件，纵向拖动抬低镜头
        focus.spin -= dx * 0.009;
        focus.pitch = Math.max(-0.12, Math.min(0.85, focus.pitch + dy * 0.0025));
        focus.lastTouch = t;
      } else if (state.mode === 'fp') {
        // 第一人称：拖动就是转头
        state.fpYaw -= dx * 0.0046;
        state.fpPitch = Math.max(-0.5, Math.min(0.5, state.fpPitch + dy * 0.0032));
      } else {
        state.dragYaw += dx * 0.0042;
        state.dragPitch += dy * 0.0022;
        state.dragPitch = Math.max(-0.16, Math.min(0.16, state.dragPitch));
        state.dragYaw = Math.max(-0.55, Math.min(0.55, state.dragYaw));
      }
    }
    function onUp() {
      dragState.active = false;
      const sc = dragState.scroll;
      dragState.scroll = null;
      if (sc && sc.moved) scrollOT = stepO(stepOf(scrollO));     // 松手吸附到整张
    }
    canvas.addEventListener('pointerdown', onDown);
    window.addEventListener('pointermove', onMove);
    window.addEventListener('pointerup', onUp);
    window.addEventListener('pointercancel', onUp);

    /* ── picking: 直接点 3D 物件本体 ───────────────────────── */
    const raycaster = new THREE.Raycaster();
    const _ndc = new THREE.Vector2();
    function shown(o) {
      for (let p = o; p; p = p.parent) if (!p.visible) return false;
      return true;
    }
    function pick(cx, cy) {
      const w = renderer.domElement.clientWidth, h = renderer.domElement.clientHeight;
      _ndc.set((cx / w) * 2 - 1, -(cy / h) * 2 + 1);
      raycaster.setFromCamera(_ndc, camera);
      const hits = raycaster.intersectObjects(pickables, false);
      for (const hit of hits) {
        const o = hit.object;
        if (!shown(o)) continue;                                          // 还没出现的（胶囊、纸条）
        if (o.userData.scrollPart && hit.point.x > scrollPlane.constant + 0.02) continue;   // 被纸卷挡住的
        return {
          id: o.userData.hot, photo: o.userData.photo || 0,
          roll: o.userData.roll || 0, part: o.userData.scrollPart || 0,
        };
      }
      return null;
    }

    /* ── 近景观察：每个物件都能凑近、转 360° ─────────────── */
    const spinGroups = {
      polaroid: { obj: polaroidCam, base: 0.92 },
      letter:   { obj: letterG, base: 0.34 },
      wish:     { obj: cake, base: 0 },
      merch:    { obj: merch, base: -0.55 },
      card:     { obj: cardG, base: -0.52 },
      gacha:    { obj: gacha, base: 0 },
      coffee:   { obj: cup, base: 0 },
      bear:     { obj: bear, base: -0.9 },
      rabbit:   { obj: rabbit, base: -0.35 },
      coco:     { obj: coco, base: -0.6 },
    };

    function setFocus(id) {
      const a = anchors.find(x => x.id === id) || PSEUDO[id];
      if (!a) return;
      // 换一个物件看时，把上一个转过的物件摆回原位
      if (focus.id && focus.id !== id) {
        const prev = spinGroups[focus.id];
        if (prev) prev.obj.rotation.y = prev.base;
      }
      const f = FOCUS[id] || a.focus || { d: 1.6, y: a.pos.y, z: a.pos.z };
      focus.id = id;
      focus.spin = 0;
      focus.orbit = 0;
      focus.pitch = f.p == null ? 0.18 : f.p;
      focus.az = f.az == null ? null : f.az;
      focus.fov = f.fov || 34;
      // 竖屏：按物件宽度把镜头再拉远一点，保证整个物件都在画面里
      let d = f.d;
      if (f.w) {
        const need = f.w / (2 * Math.tan((focus.fov * Math.PI / 180) / 2) * camera.aspect) * 1.1;
        d = Math.max(d, need);
      } else if (camera.aspect < 1) {
        // 竖屏横向视野窄：镜头再退一点，别让物件顶到屏幕两边
        d *= 1 + Math.min(0.3, (1 - camera.aspect) * 0.6);
      }
      focus.dist = d;
      focus.target.set(f.x != null ? f.x : a.pos.x, f.y, f.z != null ? f.z : a.pos.z);
      focus.targetT.copy(focus.target);
      focus.distT = d;
      if (id === 'film') filmCam(true);
      focus.lastTouch = t;
    }
    function clearFocus() {
      const sg = spinGroups[focus.id];
      if (sg) sg.obj.rotation.y = sg.base;
      focus.id = null;
    }

    /* ── 给「物件卡片」用的独立模型：克隆一份，材质各自独立 ─── */
    function modelFor(id, clipPlane) {
      const src = {
        polaroid: polaroidCam, letter: letterG, wish: cake, merch: merch,
        film: scroll, card: cardG, gacha: gacha, coffee: cup,
        bear: bear, rabbit: rabbit, coco: coco,
      }[id];
      if (!src) return null;
      const g = new THREE.Group();
      const c = src.clone(true);
      c.position.set(0, 0, 0);
      const sg = spinGroups[id];
      if (sg) c.rotation.y = sg.base;
      c.traverse(o => {
        if (!o.isMesh) return;
        const srcMat = o.material;
        const m = srcMat.clone();
        const pname = srcMat.userData && srcMat.userData.photoName;
        if (pname) {
          m.userData = { photoName: pname };
          (photoClones[pname] = photoClones[pname] || []).push(m);
          const pm = photoMats[pname];
          if (pm && pm.map) { m.map = pm.map; m.color.set(0xffffff); m.needsUpdate = true; }
        }
        if (clipPlane && srcMat.clippingPlanes && srcMat.clippingPlanes.length) m.clippingPlanes = [clipPlane];
        // 卡片里的卷轴：滑轨也只露出纸卷以左，不然整根杆子会一直伸到画布外面
        if (clipPlane && id === 'film' && (o.name === 'track' || o.name === 'trackEnd')) m.clippingPlanes = [clipPlane];
        o.material = m;
        o.castShadow = true;
      });
      g.add(c);
      const extras = {};
      if (id === 'letter') {
        const p = letterPaper.clone(true);
        p.visible = true;
        p.position.set(0, 0.36, 0.2);
        p.rotation.set(-0.25, -0.9, 0);
        p.scale.setScalar(1.1);
        g.add(p);
      }
      if (id === 'gacha') {
        // 卡片里：机器前面摆一颗已经打开的胶囊
        const cp = c.getObjectByName('cap');
        if (cp) {
          cp.visible = true;
          cp.position.set(0.22, 0.09, 0.86);
          const top = cp.getObjectByName('capTop'), sl = cp.getObjectByName('slip');
          if (top) { top.position.set(0.075, 0.115, 0); top.rotation.z = -1.0; }
          if (sl) { sl.visible = true; sl.position.set(-0.06, 0.115, 0.012); sl.scale.setScalar(1.25); }
        }
      }
      if (id === 'film') extras.scroll = SCROLL;
      return { group: g, extras: extras, id: id };
    }

    /* ── public API ───────────────────────────────────────── */
    canvas.style.touchAction = 'none';   // 触屏上拖动画面是转视角，不是滚页面
    return {
      renderer, scene, camera, anchors,
      update,
      resize,
      project,
      pick,
      modelFor,
      layoutScroll,
      interact: trigger,
      focus: setFocus,
      unfocus: clearFocus,
      gachaState() { return gS.s; },
      grabCapsule() {
        if (gS.s !== 2) return false;
        cap.getWorldPosition(capFrom);
        room.attach(cap);
        PSEUDO.egg.pos.copy(capFrom);
        PSEUDO.egg.focus.az = 0.22 + gacha.rotation.y;
        setFocus('egg');
        gS.s = 3; gS.t = 0;
        return true;
      },
      openCapsule() {
        if (gS.s !== 4) return false;
        gS.s = 5; gS.t = 0;
        return true;
      },
      resetCapsule() {
        if (gS.s === 0) return;
        gS.s = 0; gS.t = 0;
        for (const k in gFx) delete gFx[k];
        cap.visible = false;
        gacha.add(cap);
        cap.position.set(0, 0, 0); cap.rotation.set(0, 0, 0);
        capTop.position.set(0, 0, 0); capTop.rotation.set(0, 0, 0);
        capBot.position.set(0, 0, 0);
        slip.visible = false;
        gacha.rotation.y = 0;
        if (focus.id === 'egg') setFocus('gacha');
        focus.spin = 0;
      },
      onCapsuleOpened(cb) { gS.cb = cb; },
      ejectPhoto() { ejectT = 0; sfx('eject'); },
      get focusId() { return focus.id; },
      setCakeWish(txt) { drawPlaque(txt); sfx('chime'); },
      setPolaroidPhoto(cv) {
        const tex = new THREE.CanvasTexture(cv);
        tex.colorSpace = THREE.SRGBColorSpace;
        tex.anisotropy = 8;
        polaroidMat.map = tex;
        polaroidMat.needsUpdate = true;
        ejectMat.map = tex;
        ejectMat.needsUpdate = true;
      },
      setNight(on) { renderer.toneMappingExposure = on ? 0.58 : 1.06; },
      resetView() {
        state.dragYaw = 0; state.dragPitch = 0; dragState.moved = false;
        state.fpYaw = 0.075; state.fpPitch = -0.03;
      },
      setEnter(p) { state.enterT = Number.isFinite(p) ? Math.max(0, Math.min(1, p)) : 0; },
      setMode(m) { state.mode = m === 'fp' ? 'fp' : 'room'; },
      get mode() { return state.mode; },
      setScrollOpen(o, instant) {
        scrollOT = Number.isFinite(o) ? Math.max(0, Math.min(1, o)) : 1;
        if (instant) { scrollO = scrollOT; layoutScroll(scrollO); }
      },
      get scrollOpen() { return scrollOT; },
      get scrollStep() { return stepOf(scrollOT); },
      setScrollStep(k) { scrollOT = stepO(Math.max(0, Math.min(SCROLL.n, k | 0))); },
      stepScroll(d) { scrollOT = stepO(Math.max(0, Math.min(SCROLL.n, stepOf(scrollOT) + (d || 1)))); },
      snapScroll() { scrollOT = stepO(stepOf(scrollO)); },
      get dragging() { return dragState.active; },
      beginDrag,   // 热点光晕上按下也要能拖动视角
      getView() {
        return {
          yaw: state.dragYaw, pitch: state.dragPitch, moved: dragState.moved,
          focus: focus.id, spin: focus.spin, mode: state.mode, enter: state.enter,
        };
      },
    };
  }

  window.CafeScene = { init, C };
})();
