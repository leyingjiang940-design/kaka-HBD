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
  function photoMat(name) {
    const mat = new THREE.MeshBasicMaterial({ color: 0xf6ecdd });
    fileLoader.load('assets/' + name + '?v=4', (tex) => {
      tex.colorSpace = THREE.SRGBColorSpace;
      tex.anisotropy = 8;
      mat.map = tex;
      mat.color.set(0xffffff);
      mat.needsUpdate = true;
    });
    return mat;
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
  const sph = (r, mat, x, y, z, sx, sy, sz) => {
    const m = new THREE.Mesh(new THREE.SphereGeometry(r, 24, 18), mat);
    m.position.set(x, y, z);
    if (sx) m.scale.set(sx, sy, sz);
    return m;
  };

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

  /* ── mascots ───────────────────────────────────────────── */
  function makeBear() {
    const g = new THREE.Group();
    const fur = M.bear(), muz = M.bearM();
    const eye = new THREE.MeshStandardMaterial({ color: 0x0a0a0c, roughness: .3 });

    // body + belly
    const body = sph(0.46, fur, 0, 0.52, 0, 1, 1.06, .92); g.add(body);
    const belly = sph(0.26, muz, 0, 0.46, 0.3, 1, 1.1, .5); g.add(belly);

    // head
    const head = sph(0.33, fur, 0, 1.14, 0.02, 1.02, .96, 1); g.add(head);
    // ears
    const e1 = sph(0.13, fur, -0.24, 1.4, 0); e1.scale.set(1, 1, .6); g.add(e1);
    const e2 = sph(0.13, fur, 0.24, 1.4, 0); e2.scale.set(1, 1, .6); g.add(e2);
    const i1 = sph(0.07, muz, -0.24, 1.4, 0.07); i1.scale.set(1, 1, .5); g.add(i1);
    const i2 = sph(0.07, muz, 0.24, 1.4, 0.07); i2.scale.set(1, 1, .5); g.add(i2);
    // muzzle + nose + eyes (kept proud of the head sphere, or they vanish)
    const mz = sph(0.17, muz, 0, 1.09, 0.25, 1.1, .8, .7); g.add(mz);
    const nose = sph(0.055, new THREE.MeshStandardMaterial({ color: 0x1a1012, roughness: .4 }), 0, 1.13, 0.38);
    nose.scale.set(1.3, .85, .8); g.add(nose);
    g.add(sph(0.045, eye, -0.12, 1.27, 0.325));
    g.add(sph(0.045, eye, 0.12, 1.27, 0.325));
    // arms
    const a1 = sph(0.15, fur, -0.42, 0.6, 0.06, .8, 1.3, .8); g.add(a1);
    const a2 = sph(0.15, fur, 0.42, 0.6, 0.06, .8, 1.3, .8); g.add(a2);
    g.userData.armR = a2; g.userData.armL = a1;
    g.add(sph(0.08, muz, -0.44, 0.35, 0.08));
    g.add(sph(0.08, muz, 0.44, 0.35, 0.08));
    // legs
    const l1 = sph(0.19, fur, -0.22, 0.17, 0.16, 1, .8, 1.15); g.add(l1);
    const l2 = sph(0.19, fur, 0.22, 0.17, 0.16, 1, .8, 1.15); g.add(l2);
    // scarf
    const scarf = new THREE.Mesh(new THREE.TorusGeometry(0.26, 0.075, 12, 26), M.red());
    scarf.rotation.x = Math.PI / 2; scarf.position.y = 0.92; g.add(scarf);
    const tail = box(0.14, 0.3, 0.08, M.red(), 0.16, 0.78, -0.34); tail.rotation.z = .3; g.add(tail);

    g.traverse(o => { if (o.isMesh) { o.castShadow = true; o.receiveShadow = true; } });
    return g;
  }

  function makeRabbit() {
    const g = new THREE.Group();
    const fur = M.rabbit(), inner = M.rabbitE();
    const eye = new THREE.MeshStandardMaterial({ color: 0x0a0a0c, roughness: .3 });

    const body = sph(0.34, fur, 0, 0.4, 0, .95, 1.12, .9); g.add(body);
    const head = sph(0.27, fur, 0, 0.88, 0.04, 1.05, 1, 1); g.add(head);
    // long ears
    const earL = new THREE.Mesh(new THREE.CapsuleGeometry(0.085, 0.42, 6, 14), fur);
    earL.position.set(-0.14, 1.32, 0.01); earL.rotation.z = 0.19; g.add(earL);
    const earR = new THREE.Mesh(new THREE.CapsuleGeometry(0.085, 0.42, 6, 14), fur);
    earR.position.set(0.14, 1.32, 0.01); earR.rotation.z = -0.19; g.add(earR);
    const iL = new THREE.Mesh(new THREE.CapsuleGeometry(0.045, 0.32, 6, 12), inner);
    iL.position.set(-0.145, 1.32, 0.075); iL.rotation.z = 0.19; g.add(iL);
    const iR = new THREE.Mesh(new THREE.CapsuleGeometry(0.045, 0.32, 6, 12), inner);
    iR.position.set(0.145, 1.32, 0.075); iR.rotation.z = -0.19; g.add(iR);
    g.userData.earL = earL; g.userData.earR = earR;
    // face (eyes + nose sit proud of the head, or they get swallowed)
    g.add(sph(0.04, eye, -0.1, 0.92, 0.295));
    g.add(sph(0.04, eye, 0.1, 0.92, 0.295));
    const nose = sph(0.035, inner, 0, 0.85, 0.30); nose.scale.set(1.2, .9, .8); g.add(nose);
    // feet + tail
    const f1 = sph(0.12, fur, -0.14, 0.08, 0.12, 1.3, .7, 1.4); g.add(f1);
    const f2 = sph(0.12, fur, 0.14, 0.08, 0.12, 1.3, .7, 1.4); g.add(f2);
    const tl = sph(0.11, fur, 0, 0.34, -0.34); g.add(tl);
    // bow
    const bowL = new THREE.Mesh(new THREE.ConeGeometry(0.11, 0.19, 4), inner);
    bowL.position.set(-0.11, 0.63, 0.32); bowL.rotation.z = Math.PI / 2; g.add(bowL);
    const bowR = new THREE.Mesh(new THREE.ConeGeometry(0.11, 0.19, 4), inner);
    bowR.position.set(0.11, 0.63, 0.32); bowR.rotation.z = -Math.PI / 2; g.add(bowR);

    g.traverse(o => { if (o.isMesh) { o.castShadow = true; o.receiveShadow = true; } });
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

    const scene = new THREE.Scene();
    scene.background = new THREE.Color(C.ink);
    scene.fog = new THREE.Fog(0x0a0a0c, 26, 62);

    const camera = new THREE.PerspectiveCamera(38, 1, 0.1, 120);
    const room = new THREE.Group();
    scene.add(room);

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

    const warmLight = new THREE.PointLight(C.warm, 14, 11, 2);
    warmLight.position.set(-1.6, 2.3, 0.6); scene.add(warmLight);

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

    /* balloon cluster — hung from the bunting cord in the back-right
       corner so it never sits on top of the neon script */
    const balloonCols = [0xe0344a, 0xf4efe7, 0xb3122b, 0x1a1a20, 0xd9a441];
    const bx = 4.85, bz = -5.2;
    for (let i = 0; i < 11; i++) {
      const b = new THREE.Mesh(
        new THREE.SphereGeometry(0.33, 18, 14),
        new THREE.MeshStandardMaterial({
          color: balloonCols[i % 5], roughness: .3, metalness: .05,
        })
      );
      b.scale.set(1, 1.16, 1);
      const a = (i / 11) * Math.PI * 2;
      const rad = 0.4 + (i % 3) * 0.2;
      b.position.set(bx + Math.cos(a) * rad, 3.05 + (i % 4) * 0.24, bz + Math.sin(a) * rad * 0.4);
      b.castShadow = true;
      room.add(b);
      // string up to the bunting cord
      const s = new THREE.Line(
        new THREE.BufferGeometry().setFromPoints([
          new THREE.Vector3(b.position.x, b.position.y + 0.34, b.position.z),
          new THREE.Vector3(bx + Math.cos(a) * 0.5, 4.62, -5.72 + Math.sin(a) * 0.18),
        ]),
        new THREE.LineBasicMaterial({ color: 0x6b6058, transparent: true, opacity: .55 })
      );
      room.add(s);
    }

    /* 心形气球——飘在房间最上面，和照片里的一样 */
    const heartBalloons = [];
    function heartBalloon(x, y, z, color, s) {
      const g = new THREE.Group();
      g.position.set(x, y, z);
      const mat = new THREE.MeshStandardMaterial({ color, roughness: .28, metalness: .05 });
      const l = new THREE.Mesh(new THREE.SphereGeometry(0.22, 18, 14), mat);
      l.position.set(-0.13, 0.06, 0); l.scale.set(1, 1.1, 1); g.add(l);
      const r = new THREE.Mesh(new THREE.SphereGeometry(0.22, 18, 14), mat);
      r.position.set(0.13, 0.06, 0); r.scale.set(1, 1.1, 1); g.add(r);
      const tip = new THREE.Mesh(new THREE.ConeGeometry(0.245, 0.32, 20), mat);
      tip.position.set(0, -0.2, 0); tip.rotation.x = Math.PI; g.add(tip);
      g.add(new THREE.Line(
        new THREE.BufferGeometry().setFromPoints([
          new THREE.Vector3(0, -0.36, 0), new THREE.Vector3(0, -1.15, 0),
        ]),
        new THREE.LineBasicMaterial({ color: 0x6b6058, transparent: true, opacity: .5 })
      ));
      g.scale.setScalar(s || 1);
      g.userData.baseY = y;
      g.traverse(o => { if (o.isMesh) o.castShadow = true; });
      room.add(g); heartBalloons.push(g);
      return g;
    }
    heartBalloon(-5.85, 4.45, -4.9, C.cream, .95);
    heartBalloon(-5.05, 4.68, -5.0, C.red, .75);
    heartBalloon(-4.35, 4.28, -4.8, C.gold, .62);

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
    const merch = new THREE.Group();
    merch.position.set(-1.35, 0.78, -0.15);
    merch.rotation.y = -0.55;
    const skin = new THREE.MeshStandardMaterial({ color: 0xf2d8c8, roughness: .85 });
    const hairM = new THREE.MeshStandardMaterial({ color: 0x140e0e, roughness: .82 });
    const suit = new THREE.MeshStandardMaterial({ color: 0xf6f1e8, roughness: .8 });
    const inkM = new THREE.MeshStandardMaterial({ color: 0x141419, roughness: .8 });
    // 亚克力底座 + 红边
    merch.add(cyl(0.24, 0.26, 0.035, 24, M.dark(), 0, 0.018, 0));
    const baseRing = new THREE.Mesh(new THREE.TorusGeometry(0.238, 0.009, 6, 30), M.red());
    baseRing.rotation.x = Math.PI / 2; baseRing.position.y = 0.037; merch.add(baseRing);
    // 腿和黑鞋
    merch.add(box(0.11, 0.17, 0.11, suit, -0.09, 0.13, 0.01));
    merch.add(box(0.11, 0.17, 0.11, suit, 0.09, 0.13, 0.01));
    merch.add(box(0.12, 0.05, 0.15, inkM, -0.09, 0.055, 0.035));
    merch.add(box(0.12, 0.05, 0.15, inkM, 0.09, 0.055, 0.035));
    // 白色西装身体 + 黑内搭 + 红领带
    merch.add(sph(0.2, suit, 0, 0.36, 0, 1, 1.18, .86));
    merch.add(box(0.1, 0.24, 0.03, inkM, 0, 0.38, 0.135));
    const tie = box(0.055, 0.15, 0.02, M.red(), 0, 0.37, 0.155); tie.rotation.z = 0.06; merch.add(tie);
    // 右手（可挥手）
    const armR = new THREE.Group();
    armR.position.set(0.2, 0.44, 0.03);
    armR.add(cyl(0.055, 0.06, 0.24, 12, suit, 0.02, -0.11, 0));
    armR.add(sph(0.06, skin, 0.02, -0.24, 0));
    armR.rotation.z = -0.2;
    merch.add(armR);
    // 左手自然垂着
    const armL = cyl(0.055, 0.06, 0.24, 12, suit, -0.2, 0.33, 0.03);
    armL.rotation.z = 0.22; merch.add(armL);
    merch.add(sph(0.06, skin, -0.225, 0.22, 0.03));
    // 头 + 头发
    const head = sph(0.19, skin, 0, 0.63, 0.015, 1.03, 1, .98); merch.add(head);
    merch.add(sph(0.205, hairM, 0, 0.66, -0.06, 1.02, 1, .95));
    const hairCap = new THREE.Mesh(
      new THREE.SphereGeometry(0.2, 20, 14, 0, Math.PI * 2, 0, Math.PI * 0.55), hairM);
    hairCap.position.set(0, 0.66, 0.01); merch.add(hairCap);
    // 刘海 + 鬓角
    [[-0.09, 0.72, 0.155, .06], [0, 0.735, 0.165, .07], [0.09, 0.72, 0.155, .06]].forEach(p => {
      const h = sph(p[3], hairM, p[0], p[1], p[2], 1.15, .8, .55); merch.add(h);
    });
    merch.add(cyl(0.03, 0.03, 0.19, 8, hairM, -0.185, 0.56, 0.05));
    merch.add(cyl(0.03, 0.03, 0.19, 8, hairM, 0.185, 0.56, 0.05));
    // 红瞳 + 金丝眼镜
    [-1, 1].forEach(sx => {
      const eye = sph(0.024, new THREE.MeshStandardMaterial({ color: 0x8c1f2c, roughness: .35 }), sx * 0.065, 0.645, 0.185, 1, 1.15, .5);
      merch.add(eye);
      merch.add(sph(0.007, new THREE.MeshBasicMaterial({ color: 0xffffff }), sx * 0.07, 0.655, 0.2));
      const rim = new THREE.Mesh(new THREE.TorusGeometry(0.046, 0.005, 6, 18), M.gold());
      rim.position.set(sx * 0.065, 0.645, 0.196); merch.add(rim);
    });
    merch.add(box(0.052, 0.006, 0.006, M.gold(), 0, 0.648, 0.196));
    // 腮红 + 嘴 + 胸口玫瑰
    merch.add(sph(0.026, new THREE.MeshStandardMaterial({ color: 0xd98a90, roughness: .9 }), -0.11, 0.585, 0.165, 1.3, .7, .35));
    merch.add(sph(0.026, new THREE.MeshStandardMaterial({ color: 0xd98a90, roughness: .9 }), 0.11, 0.585, 0.165, 1.3, .7, .35));
    merch.add(box(0.035, 0.008, 0.008, new THREE.MeshStandardMaterial({ color: 0xa3545c, roughness: .7 }), 0, 0.575, 0.19));
    const rose = new THREE.Group();
    rose.position.set(-0.1, 0.47, 0.15);
    rose.add(sph(0.035, M.red(), 0, 0, 0));
    rose.add(sph(0.028, M.redDp(), 0.025, 0.012, 0.01));
    rose.add(sph(0.026, M.red(), -0.026, 0.018, 0.008));
    merch.add(rose);
    // 小铭牌
    const plateTex = canvasTex(256, 64, (g, w, h) => {
      g.fillStyle = '#0a0a0c'; g.fillRect(0, 0, w, h);
      g.strokeStyle = '#d9a441'; g.lineWidth = 3; g.strokeRect(4, 4, w - 8, h - 8);
      g.fillStyle = '#f4efe7'; g.textAlign = 'center'; g.textBaseline = 'middle';
      g.font = '22px "Noto Serif SC",Georgia,serif';
      g.fillText('陆沉 · 五周年 · 40cm', w / 2, h / 2 + 1);
    });
    const plate = new THREE.Mesh(new THREE.PlaneGeometry(0.34, 0.085),
      new THREE.MeshBasicMaterial({ map: plateTex }));
    plate.rotation.x = -Math.PI / 2; plate.position.set(0, 0.04, 0.22); merch.add(plate);
    merch.traverse(o => { if (o.isMesh) o.castShadow = true; });
    merch.userData.armR = armR;
    merch.userData.head = head;
    room.add(tag(merch, 'merch'));

    /* 小卡：第一张照片，立在蛋糕右边 */
    const cardG = new THREE.Group();
    cardG.position.set(0.16, 0.79, 0.92);
    cardG.rotation.y = -0.52;
    cardG.add(box(0.46, 0.74, 0.026, M.cream(), 0, 0.37, 0));
    const cardPhoto = new THREE.Mesh(
      new THREE.PlaneGeometry(0.4, 0.64),
      photoMat('card.jpg')
    );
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

    /* 回忆胶卷：挂在后墙上的一面胶片相纸墙，六张照片排成两排 */
    const filmStrip = new THREE.Group();
    filmStrip.position.set(2.95, 1.62, -5.66);
    filmStrip.add(box(1.9, 1.14, 0.03,
      new THREE.MeshStandardMaterial({ color: 0x0c0c10, roughness: .8 }), 0, 0, 0));
    for (let i = 0; i < 6; i++) {
      const px = -0.6 + (i % 3) * 0.6;
      const py = 0.28 - Math.floor(i / 3) * 0.56;
      filmStrip.add(box(0.34, 0.42, 0.012, M.cream(), px, py, 0.018));
      const photo = new THREE.Mesh(
        new THREE.PlaneGeometry(0.3, 0.38),
        photoMat('memory-' + (i + 1) + '.jpg')
      );
      photo.position.set(px, py, 0.026);
      filmStrip.add(photo);
    }
    filmStrip.traverse(o => { if (o.isMesh) o.castShadow = true; });
    room.add(tag(filmStrip, 'film'));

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

    /* 扭蛋：胶囊分上下两半，转手柄后掉出来，开壳时分开 */
    const capTopMat = new THREE.MeshStandardMaterial({ color: C.cream, roughness: .35, transparent: true });
    const capBotMat = new THREE.MeshStandardMaterial({ color: C.red, roughness: .4, transparent: true });
    const cap = new THREE.Group();
    const capTop = new THREE.Mesh(
      new THREE.SphereGeometry(0.1, 16, 10, 0, Math.PI * 2, 0, Math.PI / 2), capTopMat);
    const capBot = new THREE.Mesh(
      new THREE.SphereGeometry(0.1, 16, 10, 0, Math.PI * 2, Math.PI / 2, Math.PI / 2), capBotMat);
    const capSeam = new THREE.Mesh(new THREE.TorusGeometry(0.1, 0.011, 6, 20),
      new THREE.MeshStandardMaterial({ color: C.gold, roughness: .4, metalness: .5 }));
    capSeam.rotation.x = Math.PI / 2;
    cap.add(capTop, capBot, capSeam);
    cap.visible = false;
    room.add(cap);
    let capOpenT = -1;

    /* ── cutscene engine ──────────────────────────────────── */
    const fx = Object.create(null);
    const FX_DUR = { letter: 3.4, wish: 1.6, merch: 2.8, film: 2.4, card: 2.4, gacha: 3.4, coffee: 3.2, bear: 2.0, rabbit: 2.0 };
    const easeOut = (x) => 1 - Math.pow(1 - x, 3);

    function trigger(id) {
      if (!(id in FX_DUR)) return;
      fx[id] = 0;
      if (id === 'gacha') {
        capBotMat.color.setHex([C.red, C.cream, C.gold][(Math.random() * 3) | 0]);
        capTopMat.color.setHex(C.cream);
        capTopMat.opacity = 1; capBotMat.opacity = 1;
        capTop.position.set(0, 0, 0); capBot.position.set(0, 0, 0);
        capTop.rotation.z = 0; capOpenT = -1;
      }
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

    /* gacha / capsule machine — "扭蛋" corner */
    const gacha = new THREE.Group();
    gacha.position.set(4.5, 0, 2.9);
    // 中空柜体：前面留出玻璃窗，扭蛋真的看得见
    gacha.add(box(1.0, 1.7, 0.08, M.dark(), 0, 0.85, -0.36));
    gacha.add(box(0.08, 1.7, 0.8, M.dark(), -0.46, 0.85, 0));
    gacha.add(box(0.08, 1.7, 0.8, M.dark(), 0.46, 0.85, 0));
    gacha.add(box(1.0, 0.08, 0.8, M.dark(), 0, 1.66, 0));
    gacha.add(box(1.0, 0.42, 0.8, M.dark(), 0, 0.21, 0));
    gacha.add(box(0.13, 1.2, 0.08, M.dark(), -0.435, 1.1, 0.4));
    gacha.add(box(0.13, 1.2, 0.08, M.dark(), 0.435, 1.1, 0.4));
    gacha.add(box(1.0, 0.13, 0.06, M.dark(), 0, 1.635, 0.4));
    gacha.add(box(1.0, 0.26, 0.06, M.dark(), 0, 0.55, 0.4));
    gacha.add(box(1.06, 0.1, 0.86, M.red(), 0, 1.74, 0));
    const gGlass = box(0.74, 0.9, 0.06, M.glass(), 0, 1.12, 0.42); gacha.add(gGlass);
    for (let i = 0; i < 12; i++) {
      const c = new THREE.Mesh(new THREE.SphereGeometry(0.08, 10, 8),
        new THREE.MeshStandardMaterial({
          color: [C.red, C.cream, C.gold, 0x2a2a33][i % 4], roughness: .5,
        }));
      c.position.set(-0.28 + (i % 4) * 0.19, 0.9 + Math.floor(i / 4) * 0.22, 0.3);
      gacha.add(c);
    }
    gacha.add(box(0.9, 0.06, 0.06, M.gold(), 0, 0.52, 0.42));
    // 摇柄：扭的时候会真的转
    const crank = new THREE.Group();
    crank.position.set(0.3, 0.36, 0.43);
    const crankDisc = new THREE.Mesh(new THREE.CylinderGeometry(0.078, 0.078, 0.05, 16), M.gold());
    crankDisc.rotation.x = Math.PI / 2; crank.add(crankDisc);
    crank.add(box(0.16, 0.035, 0.03, M.dark(), 0.07, 0, 0.04));
    crank.traverse(o => { if (o.isMesh) o.castShadow = true; });
    gacha.add(crank);
    gacha.traverse(o => { if (o.isMesh) o.castShadow = true; });
    room.add(tag(gacha, 'gacha'));

    /* plants */
    function plant(x, z, s) {
      const g = new THREE.Group();
      g.position.set(x, 0, z); g.scale.setScalar(s);
      const pot = cyl(0.24, 0.19, 0.36, 14, M.redDp(), 0, 0.18, 0); pot.castShadow = true; g.add(pot);
      for (let i = 0; i < 7; i++) {
        const lf = new THREE.Mesh(new THREE.SphereGeometry(0.3, 10, 8),
          new THREE.MeshStandardMaterial({ color: 0x1f3327, roughness: .9 }));
        const a = (i / 7) * Math.PI * 2;
        lf.scale.set(.42, 1.5, .9);
        lf.position.set(Math.cos(a) * 0.16, 0.66 + (i % 3) * 0.14, Math.sin(a) * 0.16);
        lf.rotation.z = Math.cos(a) * 0.5; lf.rotation.x = Math.sin(a) * 0.5;
        lf.castShadow = true; g.add(lf);
      }
      return g;
    }
    room.add(plant(5.2, 4.7, 1.1));
    room.add(plant(-5.3, -5.2, 0.85));
    room.add(plant(-4.6, 4.4, 0.75));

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
    rabbit.position.set(-2.2, 0, -0.2);
    rabbit.rotation.y = -0.45;
    rabbit.scale.setScalar(1.0);
    room.add(tag(rabbit, 'rabbit'));

    /* a second, smaller rabbit peeking from behind the counter */
    const bunny2 = makeRabbit();
    bunny2.position.set(3.15, 0, -0.15);
    bunny2.rotation.y = -0.7;
    bunny2.scale.setScalar(0.82);
    room.add(tag(bunny2, 'rabbit'));

    /* 🐻🐇 easter eggs on the floor near the counter */
    const eggMat = [M.red(), M.cream(), M.gold()];
    [[3.7, 3.5], [4.3, 3.9], [3.2, 4.2], [5.0, 3.2]].forEach((p, i) => {
      const e = new THREE.Mesh(new THREE.SphereGeometry(0.14, 14, 12), eggMat[i % 3]);
      e.scale.set(1, 1.3, 1);
      e.position.set(p[0], 0.16, p[1]);
      e.castShadow = true; e.receiveShadow = true;
      room.add(e);
    });

    /* wall clock */
    const wallClock = new THREE.Group();
    wallClock.position.set(3.55, 2.55, -5.72);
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
        pos: new THREE.Vector3(-3.08, 1.22, -2.38), pin: 0, lift: 56,
        html: '<p>小圆桌上摆着一台拍立得，按一下就能留下今天。</p><p>墙上那三张照片，就是从这里拍出来的。</p><span class="q">“留一个位置，是怕你不好意思站过来。”</span>',
        htmlEn: '<p>A Polaroid sits on the little round table — one press keeps today.</p><p>The three photos on the wall came from right here.</p><span class="q">“I left a spot empty, in case you felt shy about standing there.”</span>' },
      { id: 'letter', en: 'letter', cn: '一封信', enName: 'A letter', icon: '💌',
        pos: new THREE.Vector3(-1.15, 1.62, 1.05), pin: 0, lift: 24,
        html: '<p>卡卡，生日快乐呀！</p>' +
              '<p>你是一个特别好的人，真诚又热忱，身边的人跟你相处都会觉得很温暖。祝你接下来运动一切顺利，训练和比赛都顺顺利利，想达成的目标都一步步靠近。愿你天天开心，没有烦恼，新的一岁被好事和好运围着转。</p>' +
              '<span class="q">生日快乐，要一直闪闪发光呀！</span>',
        htmlEn: '<p>Kaka, happy birthday!</p>' +
              '<p>You are such a good person — sincere and warm, and everyone around you feels it. May your sports go smoothly: training and competitions all the way, every goal moving a step closer. May you be happy every day, free of worries, and surrounded by good things and good luck in this new year.</p>' +
              '<span class="q">Happy birthday — keep shining, always.</span>' },
      { id: 'wish', en: 'wish', cn: '许愿', enName: 'Make a wish', icon: '🎂',
        pos: new THREE.Vector3(-0.6, 1.75, 0.4), pin: 0,
        html: '<p>蛋糕顶上立着一块小牌子。熊说，把愿望写在 <strong>牌子上</strong>，今年的每一天都会替你记着。</p><span class="q">“生日快乐不是关于变老，<br />是关于还能再多一岁。”</span>',
        htmlEn: '<p>A little sign stands on top of the cake. Bear says to write your wish <strong>on the sign</strong> — every day this year will remember it for you.</p><span class="q">“A birthday isn\'t about getting older —<br />it\'s about getting one more year.”</span>' },
      { id: 'merch', en: 'merch', cn: '陆沉的谷子', enName: "Lu Chen's merch", icon: '🌹',
        pos: new THREE.Vector3(-1.35, 1.68, -0.15), pin: 0, lift: 38,
        html: '<p>蛋糕左边坐着一位 <strong>40cm 的陆沉</strong>，五周年的大娃，今天也来给你过生日。</p>' +
              '<p>他不说话，就安安静静坐在桌上，替你看住蛋糕顶上那块小牌子。</p>' +
              '<span class="q">“坐在这里，<br />就已经很像一句生日快乐了。”</span>',
        htmlEn: '<p>To the left of the cake sits a <strong>40cm Lu Chen</strong> — the fifth-anniversary plush, here for your birthday too.</p>' +
              '<p>He does not talk. He just sits quietly on the table, keeping an eye on the little sign on the cake.</p>' +
              '<span class="q">“Just sitting here<br />already sounds like a happy birthday.”</span>' },
      { id: 'film', en: 'film', cn: '回忆胶卷', enName: 'Memory film', icon: '🎞️',
        pos: new THREE.Vector3(2.95, 2.32, -5.6), pin: 0, lift: 18,
        html: '<p>后墙上挂着一面回忆胶片墙，六张照片都收在里面。</p>' +
              '<div class="filmstrip">' +
              [1, 2, 3, 4, 5, 6].map(n =>
                '<figure><img src="assets/memory-' + n + '.jpg" alt="回忆 ' + n + '" /></figure>'
              ).join('') +
              '</div>' +
              '<p>熊说：想冲洗的时候再冲洗，不着急。</p>',
        htmlEn: '<p>A wall of memory film hangs on the back wall — all six photos from that day.</p>' +
              '<div class="filmstrip">' +
              [1, 2, 3, 4, 5, 6].map(n =>
                '<figure><img src="assets/memory-' + n + '.jpg" alt="memory ' + n + '" /></figure>'
              ).join('') +
              '</div>' +
              '<p>Bear says: develop them whenever you feel like it. No rush.</p>' },
      { id: 'card', en: 'photocard', cn: '小卡', enName: 'Photocard', icon: '🎴',
        pos: new THREE.Vector3(0.16, 1.55, 0.92), pin: 0, lift: 24,
        html: '<p>桌上立着一张只此一张的小卡。</p>' +
              '<figure class="modal__photo"><img src="assets/card.jpg" alt="小卡" />' +
              '<figcaption>小卡 · 只此一张</figcaption></figure>',
        htmlEn: '<p>On the table stands a photocard — the only one in the world.</p>' +
              '<figure class="modal__photo"><img src="assets/card.jpg" alt="photocard" />' +
              '<figcaption>the one and only</figcaption></figure>' },
      { id: 'gacha', en: 'capsule', cn: '扭蛋机', enName: 'Capsule machine', icon: '🎰',
        pos: new THREE.Vector3(4.5, 2.2, 2.9), pin: 0,
        html: '<p>扭蛋机今天只吐一张纸条。</p>',
        htmlEn: '<p>The capsule machine only gives out one slip today.</p>' },
      { id: 'coffee', en: 'coffee', cn: '咖啡馆', enName: 'The coffee bar', icon: '☕',
        pos: new THREE.Vector3(4.9, 1.45, 0.12), pin: 0,
        html: '<p>咖啡机今天只出两种：<strong>「刚好」</strong>和<strong>「再等一下」</strong>。</p><p>熊给你留了第二杯，说第二杯要慢慢喝。</p>',
        htmlEn: '<p>The coffee machine makes only two things today: <strong>“just right”</strong> and <strong>“wait a little longer”</strong>.</p><p>Bear saved the second cup for you — the second cup is meant to be sipped slowly.</p>' },
      { id: 'bear', en: 'bear', cn: '熊店长', enName: 'Mr. Bear', icon: '🐻',
        pos: new THREE.Vector3(1.55, 1.45, 1.75), pin: 0, lift: 150,
        html: '<p>熊店长看起来很凶，其实在柜台后面偷偷数你今天笑了几次。</p><span class="q">“欢迎光临。<br />今天这里只有你一个人是客人，其他人都是我请的。”</span>',
        htmlEn: '<p>Mr. Bear looks fierce, but behind the counter he is secretly counting how many times you smiled today.</p><span class="q">“Welcome in.<br />You are the only guest today — everyone else is someone I invited.”</span>' },
      { id: 'rabbit', en: 'rabbit', cn: '兔小姐', enName: 'Miss Rabbit', icon: '🐇',
        pos: new THREE.Vector3(-2.2, 1.05, -0.2), pin: 0, lift: 110,
        html: '<p>兔小姐负责把灯串绕三圈——绕得越多，房间越亮。</p><p>她说这是给自己的生日礼物，虽然今天是 <strong>kaka</strong> 的。</p>',
        htmlEn: '<p>Miss Rabbit wound the fairy lights three times — the more loops, the brighter the room.</p><p>She says it is her own birthday gift, even though today belongs to <strong>kaka</strong>.</p>' },
    ];

    /* ── camera rig ───────────────────────────────────────── */
    const rig = {
      base: new THREE.Vector3(-8.6, 6.5, 12.4),
      tgtBase: new THREE.Vector3(-0.1, 1.5, -0.4),
      yaw: 0, pitch: 0, zoom: 1,
      yawT: 0, pitchT: 0, zoomT: 1,
    };
    const state = { scroll: 0, dragYaw: 0, dragPitch: 0 };
    /* portrait screens get a wider lens and a longer pull-back so the
       bear, the rabbit and the cake all stay in frame */
    const lens = { fov: 38, dist: 1, shift: 0 };

    /* ── close-up focus: 镜头推进，物件自己慢慢转 360° ──────── */
    const FOCUS = {
      polaroid: { d: 2.15, y: 0.95, z: -2.36, az: 0.92 },
      letter:   { d: 2.0,  y: 0.88, z: 1.02, p: 0.5 },
      wish:     { d: 2.8,  y: 1.3,  z: 0.4,  p: 0.15 },
      merch:    { d: 2.0,  y: 1.15, z: -0.15 },
      film:     { d: 4.8, y: 1.62, z: -4.55, az: 0.1, p: 0.05, fov: 52 },
      card:     { d: 1.55, y: 1.05, z: 0.92 },
      gacha:    { d: 3.6,  y: 1.05, z: 2.9,  az: 0.15, p: 0.1, fov: 60 },
      coffee:   { d: 2.4,  y: 1.32, z: 0.05, fov: 46 },
      bear:     { d: 4.6,  y: 1.2,  z: 1.75, p: 0.12 },
      rabbit:   { d: 3.9,  y: 1.0,  z: -0.2, p: 0.12 },
    };
    const focus = {
      id: null, blend: 0, spin: 0, pitch: 0.18, dist: 1.6, az: null, fov: 34,
      target: new THREE.Vector3(), lastTouch: 0,
    };
    const _roomPos = new THREE.Vector3(), _roomTgt = new THREE.Vector3();
    const _fPos = new THREE.Vector3(), _fDir = new THREE.Vector3();

    function applyCamera() {
      const s = rig;
      // scroll pushes the camera in and slightly around
      const sc = state.scroll;
      const inZ = 1 - sc * 0.24;
      const orbit = sc * 0.5;
      const radius = Math.hypot(s.base.x, s.base.z) * inZ * s.zoom * lens.dist;
      const ang = Math.atan2(s.base.z, s.base.x) + orbit + state.dragYaw;
      const y = s.base.y * (1 - sc * 0.16) + state.dragPitch * 4.2;
      _roomPos.set(
        Math.cos(ang) * radius,
        Math.max(1.4, y),
        Math.sin(ang) * radius
      );
      _roomTgt.copy(s.tgtBase);
      _roomTgt.x += state.dragYaw * 1.6 + lens.shift;
      _roomTgt.y += state.dragPitch * 1.2;

      const blend = focus.blend;
      if (blend > 0.001) {
        if (focus.az != null) _fDir.set(Math.sin(focus.az), 0, Math.cos(focus.az));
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

      const fv = lens.fov + ((focus.fov || 34) - lens.fov) * blend;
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
      } else {
        lens.fov = 38; lens.dist = 1; lens.shift = 0;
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
      rabbit.rotation.y = -0.45 + Math.sin(t * 0.8) * 0.1;
      rabbit.rotation.z = Math.sin(t * 1.7) * 0.02;
      bunny2.position.y = Math.sin(t * 1.8 + 1.4) * 0.016;
      bunny2.rotation.y = -0.7 + Math.sin(t * 0.6 + 2) * 0.09;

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
        merch.userData.armR.rotation.z = -0.2 - Math.abs(Math.sin(e * 7)) * 1.05;
        merch.userData.head.rotation.z = Math.sin(e * 6) * 0.06;
      } else {
        merch.position.y = 0.78;
        merch.rotation.y = -0.55;
        merch.rotation.z = Math.sin(t * 0.9) * 0.008;
        merch.userData.armR.rotation.z = -0.2;
        merch.userData.head.rotation.z = 0;
      }

      /* 胶卷：转起来，慢慢停，墙上的胶片也跟着晃 */
      if (fx.film !== undefined) {
        reel.rotation.z -= dt * 11 * (1 - fx.film / FX_DUR.film);
        filmStrip.rotation.z = Math.sin(fx.film * 2.6) * 0.035 * (1 - fx.film / FX_DUR.film);
      } else {
        filmStrip.rotation.z = 0;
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

      /* 扭蛋：先转手柄，胶囊再掉出来，弹两下停住 */
      if (fx.gacha !== undefined) {
        const e = fx.gacha;
        crank.rotation.z = -e * 16;
        if (e < 0.42) {
          cap.visible = false;
        } else {
          cap.visible = true;
          const de = e - 0.42;
          if (de < 0.55) {
            const f = de / 0.55;
            cap.position.set(4.5, 1.16 - f * f * 0.98, 3.34);
          } else {
            const f = Math.min(1, (de - 0.55) / 1.6);
            cap.position.set(4.5 + Math.sin(f * 7) * 0.08,
              0.18 + Math.abs(Math.sin(f * 9)) * 0.09, 3.34 + f * 0.22);
          }
          cap.rotation.x += dt * 5;
        }
      } else {
        cap.visible = false;
        crank.rotation.z += (0 - crank.rotation.z) * Math.min(1, dt * 6);
      }
      /* 开壳：上下两半分开、淡出 */
      if (capOpenT >= 0) {
        capOpenT += dt;
        const k = Math.min(1, capOpenT / 0.7);
        capTop.position.y = k * 0.2;
        capTop.rotation.z = k * 0.55;
        capBot.position.y = -k * 0.07;
        capTopMat.opacity = 1 - k;
        capBotMat.opacity = 1 - k;
        if (capOpenT > 1.1) {
          capOpenT = -1;
          capTop.position.y = 0; capBot.position.y = 0;
          capTop.rotation.z = 0;
          capTopMat.opacity = 1; capBotMat.opacity = 1;
        }
      }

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

      /* 心形气球慢慢飘 */
      heartBalloons.forEach((b, i) => {
        b.position.y = b.userData.baseY + Math.sin(t * 0.9 + i * 1.7) * 0.075;
        b.rotation.z = Math.sin(t * 0.7 + i) * 0.05;
      });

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
        const arm = bear.userData.armR;
        arm.position.y = 0.6 + Math.abs(Math.sin(e * 9)) * 0.26;
        arm.rotation.z = -0.5 - Math.abs(Math.sin(e * 9)) * 0.7;
        bear.scale.set(1.12, 1.12 + Math.sin(e * 16) * 0.03, 1.12);
      } else {
        const arm = bear.userData.armR;
        arm.position.y = 0.6; arm.rotation.z = 0;
        if (bear.scale.y !== 1.12) bear.scale.set(1.12, 1.12, 1.12);
      }

      /* 兔：原地蹦一下，耳朵跟着甩 */
      if (fx.rabbit !== undefined) {
        const e = fx.rabbit;
        rabbit.position.y += Math.abs(Math.sin(e * 7)) * 0.42;
        rabbit.rotation.y = -0.45 + Math.sin(e * 5) * 0.2;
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
      const wantFocus = focus.id ? 1 : 0;
      focus.blend += (wantFocus - focus.blend) * Math.min(1, dt * 5);
      if (Math.abs(focus.blend - wantFocus) < 0.0015) focus.blend = wantFocus;
      if (focus.id) {
        if (t - focus.lastTouch > 2.4) focus.spin += dt * 0.62;
        const sg = spinGroups[focus.id];
        if (sg) sg.obj.rotation.y = sg.base + focus.spin;
        if (focus.id === 'film') filmStrip.position.z = -5.66 + focus.blend * 1.11;
      } else if (!dragState.active && !dragState.moved) {
        // slow camera drift when idle (stops once you drag it yourself)
        state.dragYaw += (Math.sin(t * 0.22) * 0.035 - state.dragYaw) * dt * 0.9;
        state.dragPitch += (Math.sin(t * 0.17) * 0.012 - state.dragPitch) * dt * 0.9;
      }
      applyCamera();
      renderer.render(scene, camera);
    }

    /* ── drag interaction ─────────────────────────────────── */
    const dragState = { active: false, x: 0, y: 0, moved: false };
    function onDown(e) {
      dragState.active = true;
      dragState.x = e.clientX; dragState.y = e.clientY;
      try { canvas.setPointerCapture(e.pointerId); } catch (_) { /* synthetic pointers */ }
    }
    function onMove(e) {
      if (!dragState.active) return;
      const dx = e.clientX - dragState.x;
      const dy = e.clientY - dragState.y;
      dragState.x = e.clientX; dragState.y = e.clientY;
      if (Math.abs(dx) + Math.abs(dy) > 1) dragState.moved = true;
      if (focus.id) {
        // 近景：横向拖动转物件，纵向拖动抬低镜头
        focus.spin -= dx * 0.009;
        focus.pitch = Math.max(-0.12, Math.min(0.85, focus.pitch + dy * 0.0025));
        focus.lastTouch = t;
      } else {
        state.dragYaw += dx * 0.0042;
        state.dragPitch += dy * 0.0022;
        state.dragPitch = Math.max(-0.16, Math.min(0.16, state.dragPitch));
        state.dragYaw = Math.max(-0.55, Math.min(0.55, state.dragYaw));
      }
    }
    function onUp() { dragState.active = false; }
    canvas.addEventListener('pointerdown', onDown);
    window.addEventListener('pointermove', onMove);
    window.addEventListener('pointerup', onUp);
    window.addEventListener('pointercancel', onUp);

    /* ── picking: 直接点 3D 物件本体 ───────────────────────── */
    const raycaster = new THREE.Raycaster();
    const _ndc = new THREE.Vector2();
    function pick(cx, cy) {
      const w = renderer.domElement.clientWidth, h = renderer.domElement.clientHeight;
      _ndc.set((cx / w) * 2 - 1, -(cy / h) * 2 + 1);
      raycaster.setFromCamera(_ndc, camera);
      const hits = raycaster.intersectObjects(pickables, false);
      return hits.length ? hits[0].object.userData.hot : null;
    }

    /* ── 近景观察：每个物件都能凑近、转 360° ─────────────── */
    const spinGroups = {
      polaroid: { obj: polaroidCam, base: 0.92 },
      letter:   { obj: letterG, base: 0.34 },
      wish:     { obj: cake, base: 0 },
      merch:    { obj: merch, base: -0.55 },
      film:     { obj: filmStrip, base: 0 },
      card:     { obj: cardG, base: -0.52 },
      gacha:    { obj: gacha, base: 0 },
      coffee:   { obj: cup, base: 0 },
      bear:     { obj: bear, base: -0.9 },
      rabbit:   { obj: rabbit, base: -0.45 },
    };

    function setFocus(id) {
      const a = anchors.find(x => x.id === id);
      if (!a) return;
      // 换一个物件看时，把上一个转过的物件摆回原位
      if (focus.id && focus.id !== id) {
        const prev = spinGroups[focus.id];
        if (prev) prev.obj.rotation.y = prev.base;
        if (focus.id === 'film') filmStrip.position.z = -5.66;
      }
      const f = FOCUS[id] || { d: 1.6, y: a.pos.y, z: a.pos.z };
      focus.id = id;
      focus.spin = 0;
      focus.pitch = f.p == null ? 0.18 : f.p;
      focus.dist = f.d;
      focus.az = f.az == null ? null : f.az;
      focus.fov = f.fov || 34;
      focus.target.set(a.pos.x, f.y, f.z);
      focus.lastTouch = t;
    }
    function clearFocus() {
      const sg = spinGroups[focus.id];
      if (sg) sg.obj.rotation.y = sg.base;
      filmStrip.position.z = -5.66;
      focus.id = null;
    }

    /* ── public API ───────────────────────────────────────── */
    return {
      renderer, scene, camera, anchors,
      update,
      resize,
      project,
      pick,
      interact: trigger,
      focus: setFocus,
      unfocus: clearFocus,
      openCapsule() { capOpenT = 0; },
      ejectPhoto() { ejectT = 0; },
      get focusId() { return focus.id; },
      setCakeWish(txt) { drawPlaque(txt); },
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
      resetView() { state.dragYaw = 0; state.dragPitch = 0; dragState.moved = false; },
      setScroll(p) { state.scroll = Number.isFinite(p) ? Math.max(0, Math.min(1, p)) : 0; },
      get dragging() { return dragState.active; },
      getView() {
        return {
          yaw: state.dragYaw, pitch: state.dragPitch, moved: dragState.moved,
          focus: focus.id, spin: focus.spin,
        };
      },
    };
  }

  window.CafeScene = { init, C };
})();
