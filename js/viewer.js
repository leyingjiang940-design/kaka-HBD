/* ============================================================
   viewer.js — 物件卡片左侧的 3D 展示台
   拖动旋转 · 滚轮 / 双指缩放 · 点一下模型会蹦一下
   ============================================================ */
(function () {
  'use strict';

  function init(canvas) {
    const renderer = new THREE.WebGLRenderer({ canvas, antialias: true, alpha: true });
    renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
    renderer.outputColorSpace = THREE.SRGBColorSpace;
    renderer.toneMapping = THREE.ACESFilmicToneMapping;
    renderer.toneMappingExposure = 1.12;
    renderer.shadowMap.enabled = true;
    renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    renderer.localClippingEnabled = true;

    const scene = new THREE.Scene();
    const camera = new THREE.PerspectiveCamera(30, 1, 0.1, 80);

    scene.add(new THREE.AmbientLight(0xffffff, 1.15));
    scene.add(new THREE.HemisphereLight(0xfff4ea, 0x2a1a20, 0.9));
    const key = new THREE.DirectionalLight(0xfff2e4, 1.9);
    key.position.set(-3, 6, 5); key.castShadow = true;
    key.shadow.mapSize.set(1024, 1024);
    key.shadow.camera.left = -3; key.shadow.camera.right = 3;
    key.shadow.camera.top = 3; key.shadow.camera.bottom = -3;
    key.shadow.camera.far = 20; key.shadow.bias = -0.001;
    scene.add(key);
    const rim = new THREE.DirectionalLight(0xe0344a, 0.9);
    rim.position.set(4, 2.5, -4); scene.add(rim);

    /* 展台 */
    const stage = new THREE.Group(); scene.add(stage);
    const disc = new THREE.Mesh(new THREE.CylinderGeometry(1.25, 1.32, 0.1, 56),
      new THREE.MeshStandardMaterial({ color: 0xfbf6ee, roughness: .6 }));
    disc.position.y = -0.05; disc.receiveShadow = true; stage.add(disc);
    const ring = new THREE.Mesh(new THREE.TorusGeometry(1.26, 0.02, 8, 64),
      new THREE.MeshStandardMaterial({ color: 0xe0344a, roughness: .5 }));
    ring.rotation.x = Math.PI / 2; ring.position.y = 0.002; stage.add(ring);

    const pivot = new THREE.Group(); scene.add(pivot);
    const holder = new THREE.Group(); pivot.add(holder);

    const clipPlane = new THREE.Plane(new THREE.Vector3(0, 1, 0), 0);
    const clipLocal = new THREE.Plane(new THREE.Vector3(0, 1, 0), 0);

    let model = null, modelId = null, onClick = null;
    let k0 = 1, height = 1, radius = 1, baseDist = 6, zoom = 1, baseY = 0;
    let active = false, raf = 0, last = 0, t = 0, lastTouch = -1e9;
    const anim = { hop: -1, kick: 0, scrollO: 1, scrollOT: 1 };
    let onScroll = null;

    function setModel(id, opts) {
      opts = opts || {};
      clearModel();
      const m = window.__cafe.modelFor(id, clipPlane);
      if (!m) return false;
      model = m.group; modelId = id;
      // 量尺寸要在挂到展台之前：holder 还留着上一个模型的缩放和位移，
      // 挂上去再量会量进旧变换里，新模型就被缩得看不见或跑到画布外面
      model.updateMatrixWorld(true);
      const box = new THREE.Box3().setFromObject(model);
      const size = box.getSize(new THREE.Vector3());
      const center = box.getCenter(new THREE.Vector3());
      holder.add(model);
      k0 = 1.5 / Math.max(size.x, size.y, size.z, 0.001);
      holder.scale.setScalar(k0);
      baseY = -box.min.y * k0;
      holder.position.set(-center.x * k0, baseY, -center.z * k0);
      height = size.y * k0;
      radius = 0.5 * size.length() * k0;
      zoom = 1;
      pivot.rotation.set(0.1, opts.yaw == null ? 0.45 : opts.yaw, 0);
      anim.hop = -1; anim.kick = 0;
      anim.scrollO = anim.scrollOT = opts.scrollO == null ? 1 : opts.scrollO;
      onClick = opts.onClick || null;
      onScroll = opts.onScroll || null;
      if (id === 'film') applyScroll(anim.scrollO);
      resize();
      return true;
    }

    function clearModel() {
      if (model) { holder.remove(model); model = null; }
      modelId = null; onClick = null; onScroll = null;
    }

    function applyScroll(o) {
      const xR = window.__cafe.layoutScroll(o, model);
      // 只露出右轴以左：法线 (-1,0,0)，constant = 右轴的 x
      clipLocal.normal.set(-1, 0, 0);
      clipLocal.constant = xR;
      fitFilm(xR);
    }

    /* 卷轴只给「左轴 → 纸卷」这一段取景：拉得越开，镜头越远 */
    function fitFilm(xR) {
      const b = new THREE.Box3(
        new THREE.Vector3(-0.26, -0.8, -0.16),
        new THREE.Vector3(xR + 0.24, 0.62, 0.16));
      const size = b.getSize(new THREE.Vector3()), center = b.getCenter(new THREE.Vector3());
      k0 = 1.5 / Math.max(size.x, size.y, size.z, 0.001);
      holder.scale.setScalar(k0);
      baseY = -b.min.y * k0;
      holder.position.set(-center.x * k0, baseY, -center.z * k0);
      height = size.y * k0;
      radius = 0.5 * size.length() * k0;
      resize();
    }

    function resize() {
      const w = canvas.clientWidth || 320, h = canvas.clientHeight || 320;
      renderer.setSize(w, h, false);
      camera.aspect = w / h;
      camera.updateProjectionMatrix();
      const half = (camera.fov * Math.PI / 180) / 2;
      baseDist = radius / Math.sin(half) * 1.16 * Math.max(1, 0.92 / camera.aspect);
    }

    function hop() { anim.hop = 0; anim.kick = 1; }

    function frame(now) {
      if (!active) { raf = 0; return; }
      raf = requestAnimationFrame(frame);
      // 首帧的 rAF 时间戳可能早于 start() 里记下的 now，dt 不能为负
      const dt = Math.min(0.05, Math.max(0.001, (now - last) / 1000));
      last = now; t += dt;

      if (now - lastTouch > 2600) pivot.rotation.y += dt * 0.3;
      if (anim.kick > 0) {
        pivot.rotation.y += dt * 5.2 * anim.kick;
        anim.kick = Math.max(0, anim.kick - dt * 2.2);
      }

      /* 蹦一下 */
      if (anim.hop >= 0) {
        anim.hop += dt;
        const k = anim.hop / 0.72;
        if (k >= 1) {
          anim.hop = -1;
          holder.position.y = baseY;
          holder.scale.setScalar(k0);
        } else {
          holder.position.y = baseY + Math.abs(Math.sin(k * Math.PI * 2)) * 0.14 * (1 - k * 0.4);
          const sq = 1 + Math.sin(k * Math.PI * 2) * 0.05;
          holder.scale.set(k0 * sq, k0 * (2 - sq), k0 * sq);
        }
      }

      /* 卷轴开合 */
      if (modelId === 'film' && Math.abs(anim.scrollOT - anim.scrollO) > 0.0008) {
        anim.scrollO += (anim.scrollOT - anim.scrollO) * Math.min(1, dt * 5);
        if (Math.abs(anim.scrollOT - anim.scrollO) < 0.001) anim.scrollO = anim.scrollOT;
        applyScroll(anim.scrollO);
      }

      pivot.updateMatrixWorld(true);          // 连 pivot 一起更新，裁剪面才不会慢一帧
      clipPlane.copy(clipLocal).applyMatrix4(holder.matrixWorld);

      const d = baseDist * zoom;
      camera.position.set(0, height * 0.5 + radius * 0.3, d);
      camera.lookAt(0, height * 0.48, 0);
      renderer.render(scene, camera);
    }

    /* ── 交互：拖动旋转 / 双指与滚轮缩放 / 点击 ─────────────── */
    const ptrs = new Map();
    let moved = 0, downT = 0, pinch0 = 0, zoom0 = 1, scrollDrag = null;
    const pinchDist = () => {
      const p = [...ptrs.values()];
      return Math.hypot(p[0].x - p[1].x, p[0].y - p[1].y) || 1;
    };
    canvas.style.touchAction = 'none';
    canvas.addEventListener('pointerdown', (e) => {
      try { canvas.setPointerCapture(e.pointerId); } catch (_) { /* 合成事件 */ }
      ptrs.set(e.pointerId, { x: e.clientX, y: e.clientY });
      lastTouch = performance.now();
      if (ptrs.size === 1) {
        moved = 0; downT = performance.now();
        // 卷轴：横向拖动就是拉开 / 卷回
        scrollDrag = modelId === 'film'
          ? { x: e.clientX, o: anim.scrollOT, w: Math.max(120, canvas.clientWidth * 0.8) } : null;
      } else if (ptrs.size === 2) { pinch0 = pinchDist(); zoom0 = zoom; scrollDrag = null; }
    });
    canvas.addEventListener('pointermove', (e) => {
      const p = ptrs.get(e.pointerId);
      if (!p) return;
      const dx = e.clientX - p.x, dy = e.clientY - p.y;
      p.x = e.clientX; p.y = e.clientY;
      lastTouch = performance.now();
      if (ptrs.size === 1) {
        moved += Math.abs(dx) + Math.abs(dy);
        if (scrollDrag) {
          anim.scrollO = anim.scrollOT = Math.max(0, Math.min(1,
            scrollDrag.o + (e.clientX - scrollDrag.x) / scrollDrag.w));
          applyScroll(anim.scrollO);
          if (onScroll) onScroll(anim.scrollO, false);
        } else {
          pivot.rotation.y += dx * 0.011;
          pivot.rotation.x = Math.max(-0.35, Math.min(0.75, pivot.rotation.x + dy * 0.007));
        }
      } else if (ptrs.size === 2) {
        zoom = Math.max(0.55, Math.min(1.9, zoom0 * pinch0 / pinchDist()));
      }
    });
    function up(e) {
      if (!ptrs.has(e.pointerId)) return;
      const wasSingle = ptrs.size === 1;
      ptrs.delete(e.pointerId);
      lastTouch = performance.now();
      if (wasSingle && scrollDrag && moved >= 6 && onScroll) onScroll(anim.scrollO, true);   // 松手：吸附到整张
      scrollDrag = null;
      if (wasSingle && moved < 6 && performance.now() - downT < 450 && e.type === 'pointerup') {
        hop();
        if (onClick) onClick();
      }
      if (ptrs.size === 1) { moved = 99; }
    }
    canvas.addEventListener('pointerup', up);
    canvas.addEventListener('pointercancel', up);
    canvas.addEventListener('wheel', (e) => {
      e.preventDefault();
      zoom = Math.max(0.55, Math.min(1.9, zoom * (1 + e.deltaY * 0.0012)));
      lastTouch = performance.now();
      if (window.Sfx) window.Sfx.play('zoom', 90);   // 滚轮缩放的小咔哒
    }, { passive: false });

    window.addEventListener('resize', () => { if (active) resize(); });

    return {
      setModel,
      clearModel,
      resize,
      hop,
      start() {
        if (active) return;
        active = true; last = performance.now(); lastTouch = -1e9;
        resize();
        if (!raf) raf = requestAnimationFrame(frame);
      },
      stop() { active = false; },
      setScrollOpen(o, instant) {
        anim.scrollOT = Math.max(0, Math.min(1, o));
        if (instant) { anim.scrollO = anim.scrollOT; if (modelId === 'film') applyScroll(anim.scrollO); }
      },
      get scrollOpen() { return anim.scrollOT; },
      get id() { return modelId; },
    };
  }

  window.CafeViewer = { init };
})();
