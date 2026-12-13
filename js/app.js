/* ============================================================
   app.js — 点击式导航 / 热点 / 气泡+药丸 / 物件卡片 / 扭蛋 / 撕拉 / 留言墙
   全程不滚动：首页点「进入房间」，之后用底部标签切换 房间 / 小卡 / 留言墙
   ============================================================ */
(function () {
  'use strict';

  const $ = (id) => document.getElementById(id);
  const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
  const escapeHtml = (s) => String(s).replace(/[&<>"']/g, c =>
    ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));

  const canvas = $('gl');
  const hotLayer = $('hotspots');
  const loader = $('loader');
  const sfx = (n, gap) => { if (window.Sfx) window.Sfx.play(n, gap); };   // 音效合成在 js/sfx.js

  const cafe = CafeScene.init(canvas);
  const anchors = cafe.anchors;
  window.__cafe = cafe;

  let viewer = null;
  try { viewer = CafeViewer.init($('viewer')); } catch (err) { viewer = null; }

  let langEn = false;
  let home = true;            // 还在首页
  let tab = 'room';           // room | cards | wall
  let focusId = null;         // 正在近景看哪个物件
  let fpOn = false;           // 第一人称
  let tourOn = false, tourIdx = -1, tourTimer = 0;

  const byId = (id) => anchors.find(a => a.id === id);
  const nameOf = (a) => (langEn && a.enName ? a.enName : a.cn);
  const actLabel = (a) => (langEn ? (a.actEn || 'open') : (a.act || '打开'));

  /* ── 热点：每个物件一个发光小点 ───────────────────────── */
  const hotEls = anchors.map((a) => {
    const el = document.createElement('div');
    el.className = 'hot';
    el.dataset.id = a.id;
    el.innerHTML = '<span class="hot__halo"></span>' +
      '<div class="hot__tag">' + a.icon + ' ' + a.cn + '<b>' + a.en + '</b></div>';
    hotLayer.appendChild(el);
    // 拖拽视角时刚好从光点上划过，不要误触
    let hx = 0, hy = 0;
    el.addEventListener('pointerdown', (e) => {
      hx = e.clientX; hy = e.clientY;
      cafe.beginDrag(e);          // 从光点上起手拖动也要能转视角
    });
    el.addEventListener('click', (e) => {
      e.stopPropagation();
      if (home || tab !== 'room') return;
      if (Math.hypot(e.clientX - hx, e.clientY - hy) > 8) return;
      hit(a);
    });
    return { el, a };
  });

  /* ── 气泡 + 药丸按钮 ─────────────────────────────────── */
  const bubble = $('bubble'), bubbleText = $('bubbleText');
  const actPill = $('actPill'), actIcon = $('actIcon'), actName = $('actName'), actText = $('actText');
  const backPill = $('backPill'), backText = $('backText');
  const roomHintText = $('roomHintText');

  function roomHintCopy() {
    if (fpOn) return langEn ? 'first-person · drag to look around · click things to say hi'
      : '第一人称 · 拖动画面转头 · 点击物件打个招呼';
    return langEn ? 'drag to look around · click anything that glows'
      : '拖动画面转动视角 · 点击发光的小物开始互动';
  }

  function showSay(a) {
    bubbleText.textContent = (langEn && a.sayEn) || a.say || '';
    bubble.hidden = !bubbleText.textContent;
    actIcon.textContent = a.icon;
    actName.textContent = nameOf(a);
    actText.textContent = actLabel(a);
    actPill.hidden = false;
  }

  function enterFocus(a) {
    focusId = a.id;
    gachaUi = -1;
    sfx('pop');
    if (!fpOn) cafe.focus(a.id);              // 第一人称只冒气泡，不动镜头
    if (a.id === 'film' && cafe.scrollStep === 0) cafe.setScrollStep(1);   // 凑近看的时候先把第一张拉开
    if (a.id !== 'polaroid' && a.id !== 'gacha') cafe.interact(a.id);       // 物件自己也动一下
    document.body.classList.add('is-focus');
    hotLayer.classList.add('is-off');
    backPill.hidden = false;
    showSay(a);
  }

  function exitFocus() {
    if (!focusId) return;
    sfx('back');
    if (focusId === 'gacha' && cafe.gachaState() >= 3) cafe.resetCapsule();   // 蛋还在手里：放回去
    focusId = null;
    cafe.unfocus();
    document.body.classList.remove('is-focus');
    bubble.hidden = true;
    actPill.hidden = true;
    backPill.hidden = true;
  }

  function hit(a) {
    stopTour();
    if (focusId === a.id) perform(a);
    else enterFocus(a);
  }

  function perform(a) {
    if (a.id === 'polaroid') { openCamera(); return; }   // 点一下直接开相机
    if (a.id === 'gacha') { gachaStep(); return; }       // 扭蛋机有自己的流程
    openObjCard(a);
  }

  /* 扭蛋：摇手柄 → 蛋落进空档 → 自己蹲下拿 → 打开 → 看纸条 */
  function gachaStep() {
    const s = cafe.gachaState();
    if (s === 0) { cafe.interact('gacha'); return; }
    if (s === 2) { cafe.grabCapsule(); return; }
    if (s === 4) { cafe.openCapsule(); return; }
    if (s === 6) { const a = byId('gacha'); if (a) openObjCard(a); }
  }

  actPill.addEventListener('click', () => {
    const a = byId(focusId);
    if (!a) return;
    stopTour();
    perform(a);
  });
  backPill.addEventListener('click', () => { stopTour(); exitFocus(); });

  /* ── 点 3D 画面：物件本体 / 光点 / 照片 ───────────────── */
  const objcard = $('objcard');
  const lightbox = $('lightbox');
  const shot = $('shot');

  let downX = 0, downY = 0, downT = 0, downOnCanvas = false;
  canvas.addEventListener('pointerdown', (e) => {
    downX = e.clientX; downY = e.clientY; downT = performance.now();
    downOnCanvas = true;
    stopTour();
  });
  window.addEventListener('pointerup', (e) => {
    if (!downOnCanvas) return;
    downOnCanvas = false;
    if (home || tab !== 'room') return;
    if (!objcard.hidden || !lightbox.hidden || !shot.hidden) return;
    if (Math.abs(e.clientX - downX) > 8 || Math.abs(e.clientY - downY) > 8) return;
    if (performance.now() - downT > 500) return;
    onStageClick(e.clientX, e.clientY);
  });
  window.addEventListener('pointercancel', () => { downOnCanvas = false; });

  function nearestAnchor(x, y, maxD) {
    let id = null, nd = maxD;
    for (const a of anchors) {
      const p = cafe.project(a.pos);
      if (!p.visible) continue;
      const d = Math.hypot(p.x - x, p.y - y);
      if (d < nd) { nd = d; id = a.id; }
    }
    return id;
  }

  function onStageClick(x, y) {
    // 1) 正好点在某个光点上  2) 点在 3D 物件本体上  3) 手抖：离最近的也算
    let id = nearestAnchor(x, y, 20), photo = 0, roll = 0;
    if (!id) {
      const p = cafe.pick(x, y);
      if (p) { id = p.id; photo = p.photo || 0; roll = p.roll || 0; }
    }
    if (!id) id = nearestAnchor(x, y, 40);
    if (!id) { if (focusId) exitFocus(); return; }
    const a = byId(id);
    if (!a) return;
    if (a.id === 'film' && photo > 0) {      // 点到卷轴里的照片：直接放大
      if (focusId !== 'film') enterFocus(a);
      openLightbox(refList(a), photo - 1);
      return;
    }
    if (a.id === 'film' && roll) {           // 点到纸卷：再拉开一张；全拉开了就卷回去
      if (focusId !== 'film') { hit(a); return; }
      if (cafe.scrollStep >= 6) cafe.setScrollStep(0); else cafe.stepScroll(1);
      return;
    }
    hit(a);
  }

  /* ── 物件卡片：左边 3D 展示台，右边说明 + 互动 + 参考图 ── */
  const ocKicker = $('ocKicker'), ocTitle = $('ocTitle'), ocBody = $('ocBody'), ocRefs = $('ocRefs'), ocHint = $('ocHint');
  let cardAnchor = null;

  /* 扭蛋：10 条鼓励 + 5 条奖品，每次随机一张，可以重复 */
  const GACHA = [
    { cn: '又长大一岁啦，别急着证明什么，你已经做得很好了。',
      en: 'One year older — no need to prove anything. You are already doing great.' },
    { cn: '新的一岁，愿你想去的地方都能到达，想爱的人都在身边。',
      en: 'A new year of life: may every place you want to go be reachable, and everyone you love be right beside you.' },
    { cn: '记得哦，你的存在本身，就是一件很美好的事。',
      en: 'Remember: your existence, all by itself, is a beautiful thing.' },
    { cn: '慢慢来也没关系，花有花期，你有你自己的节奏。',
      en: 'It is fine to take it slow — flowers have their season, and you have your own rhythm.' },
    { cn: '愿你永远有「说走就走」的勇气，和「被人放在心上」的运气。',
      en: 'May you always have the courage to go at a whim, and the luck of being held dear by someone.' },
    { cn: '新的一岁，继续做那个闪闪发光、独一无二的自己吧。',
      en: 'This new year, keep being that shining, one-of-a-kind you.' },
    { cn: '所有美好都会按时抵达，你只管大胆往前走。',
      en: 'Everything good will arrive on time — just keep walking forward, boldly.' },
    { cn: '别怕犯错，也别怕重来，你比自己以为的要强大得多。',
      en: 'Do not be afraid of mistakes, or of starting over. You are far stronger than you think.' },
    { cn: '新岁愿望：兜里有钱，心里有爱，眼里有光。',
      en: 'New-year wish: money in your pocket, love in your heart, light in your eyes.' },
    { cn: '生日快乐！今天你最大，所有愿望统统实现。',
      en: 'Happy birthday! Today you rule — every wish comes true.' },
    { prize: true, cn: '🧋 奶茶自由券 ×1—— 想喝什么随便点，我来买单。',
      en: '🧋 Bubble-tea freedom pass ×1 — order whatever you like, it is on me.' },
    { prize: true, cn: '🍰 生日蛋糕一块—— 口味造型你挑，我负责安排。',
      en: '🍰 One slice of birthday cake — you pick the flavor and the look, I will arrange it.' },
    { prize: true, cn: '🍜 大餐兑换券 ×1—— 餐厅任选，你坐下来只管吃。',
      en: '🍜 Big-meal voucher ×1 — pick any restaurant; just sit down and eat.' },
    { prize: true, cn: '🎬 电影票两张—— 片子你选，爆米花我包，陪你看完。',
      en: '🎬 Two movie tickets — you choose the film, popcorn is on me, and I will watch it with you.' },
    { prize: true, cn: '🌟 万能许愿券 ×1—— 任意一个愿望，说到做到，长期有效。',
      en: '🌟 All-purpose wish pass ×1 — any one wish, I will make it happen, no expiry.' },
  ];
  const gacha = { idx: -1, count: 0 };
  /* 扭蛋机每个阶段的气泡 / 药丸文案 */
  const GACHA_UI = [
    { cn: '熊：扭一个，今天手气好。', en: 'Bear: spin one — luck is on your side today.', act: '扭一个', actEn: 'spin one' },
    { cn: '熊：转呀转，蛋要出来啦……', en: 'Bear: round and round, here it comes…', act: '转呀转…', actEn: 'spinning…' },
    { cn: '熊：蛋掉进空档里了，蹲下来拿吧。', en: 'Bear: it dropped into the bay — crouch down and grab it.', act: '蹲下拿蛋', actEn: 'crouch and grab' },
    { cn: '熊：拿到了。', en: 'Bear: got it.', act: '…', actEn: '…' },
    { cn: '熊：打开看看里面写了什么。', en: 'Bear: open it and see what it says.', act: '打开它', actEn: 'open it' },
    { cn: '熊：打开啦。', en: 'Bear: it is open.', act: '…', actEn: '…' },
    { cn: '熊：纸条上写着——', en: 'Bear: the slip says —', act: '看纸条', actEn: 'read the slip' },
  ];
  let gachaUi = -1;

  const wishes = [];
  let lastShot = null;

  const REF_EN = {
    film: 'Memory ',
    card: 'Photocard · one of a kind',
    merch: 'Lu Chen · 5th anniv. · 40cm',
  };
  function refList(a) {
    return (a.refs || []).map((r) => ({
      src: r.src,
      cap: r.cap,
      capEn: a.id === 'film' ? REF_EN.film + String(r.cap).replace(/\D/g, '') : (REF_EN[a.id] || r.cap),
    }));
  }

  function openObjCard(a) {
    cardAnchor = a;
    stopTyping();
    sfx('open');
    objcard.hidden = false;                   // 先显示，卡片才有尺寸
    ocKicker.textContent = a.en;
    ocTitle.textContent = nameOf(a);
    ocHint.textContent = langEn ? 'drag to rotate · scroll to zoom' : '拖动旋转 · 滚轮缩放';
    renderCard(a);
    if (viewer) {
      viewer.setModel(a.id, {
        scrollO: a.id === 'film' ? cafe.scrollOpen : 1,
        onClick: () => {
          if (a.id === 'wish') { const i = $('wishInput'); if (i) i.focus(); sfx('tap'); return; }
          if (a.id === 'gacha') { spinGacha(); return; }
          if (a.id === 'film') { stepScroll(1); return; }
          cafe.interact(a.id);
        },
        onScroll: (o, done) => {
          cafe.setScrollOpen(o);
          if (done) { cafe.snapScroll(); if (viewer) viewer.setScrollOpen(cafe.scrollOpen); }
          syncScrollUi();
        },
      });
      viewer.start();
    }
  }

  function closeObjCard() {
    if (objcard.hidden) return;
    stopTyping();
    sfx('close');
    const wasGacha = cardAnchor && cardAnchor.id === 'gacha';
    objcard.hidden = true;
    cardAnchor = null;
    if (viewer) { viewer.stop(); viewer.clearModel(); }
    if (wasGacha) cafe.resetCapsule();
  }
  /* 胶囊一打开，就掉一张纸条出来 */
  cafe.onCapsuleOpened(() => {
    gacha.idx = (Math.random() * GACHA.length) | 0;
    gacha.count++;
    const a = byId('gacha');
    if (a) openObjCard(a);
  });
  objcard.querySelectorAll('[data-close]').forEach(b => b.addEventListener('click', closeObjCard));

  function renderCard(a) {
    const en = langEn;
    const html = en && a.htmlEn ? a.htmlEn : a.html;
    let extra = '';
    if (a.id === 'wish') extra = wishHtml();
    else if (a.id === 'gacha') extra = gachaHtml();
    else if (a.id === 'film') extra = scrollHtml();
    else if (a.id === 'card') {
      extra = '<div class="oc-actions"><button class="oc-btn" type="button" data-goto-cards>' +
        (en ? 'go tear it open' : '去撕开') + '</button></div>';
    } else if (a.id !== 'letter' && a.id !== 'polaroid') {
      extra = '<div class="oc-actions"><button class="oc-btn" type="button" data-play>' +
        actLabel(a) + '</button></div>';
    }
    if (a.id === 'letter') typeLetter(html);
    else { stopTyping(); ocBody.innerHTML = html + extra; }
    renderRefs(refList(a));
  }

  function renderRefs(refs) {
    ocRefs._refs = refs;
    if (!refs.length) { ocRefs.innerHTML = ''; return; }
    ocRefs.innerHTML = '<p class="objcard__refsLabel">' + (langEn ? 'reference' : '参考图') + '</p><div class="refs">' +
      refs.map((r, i) => '<button class="ref' + (refs.length === 1 ? ' ref--wide' : '') + '" type="button" data-ref="' + i + '">' +
        '<img src="' + r.src + '" alt="" loading="lazy" /><span>' +
        escapeHtml((langEn && r.capEn) || r.cap || '') + '</span></button>').join('') + '</div>';
  }

  /* 许愿：写到蛋糕顶上的小牌子里 */
  function wishHtml() {
    const t = langEn
      ? { lead: 'Write a wish — it will appear on the little sign on top of the cake.',
          ph: 'write down your wish…', add: 'write it on the sign',
          empty: 'The sign on the cake is still blank. Write the first wish.' }
      : { lead: '在蛋糕顶上的小牌牌写一句愿望吧，写完字就会出现在牌子上。',
          ph: '写下你的愿望…', add: '写到牌子上',
          empty: '蛋糕上的小牌子还是空的，写第一句愿望吧。' };
    return '<p>' + t.lead + '</p>' +
      '<div class="wish__form"><input id="wishInput" maxlength="32" placeholder="' + t.ph + '" />' +
      '<button type="button" data-wish>' + t.add + '</button></div>' +
      (wishes.length
        ? '<div class="wish__list">' + wishes.map((w, i) =>
            '<div class="wish__item">' + (i === 0 ? '♡ ' : '· ') + escapeHtml(w) + '</div>').join('') + '</div>'
        : '<p class="oc-note">' + t.empty + '</p>');
  }
  function addWish() {
    const inp = $('wishInput');
    const v = inp && inp.value.trim();
    if (!v) { if (inp) inp.focus(); return; }
    wishes.unshift(v);
    if (wishes.length > 5) wishes.pop();
    cafe.setCakeWish(v);
    if (viewer) viewer.hop();
    if (cardAnchor) renderCard(cardAnchor);
  }

  /* 扭蛋 */
  function gachaHtml() {
    const en = langEn;
    let h = '';
    if (gacha.idx >= 0) {
      const s = GACHA[gacha.idx];
      h += '<div class="gacha__slip"><span class="gacha__kind' + (s.prize ? ' gacha__kind--prize' : '') + '">' +
        (s.prize ? (en ? '🎁 Prize capsule' : '🎁 奖品扭蛋') : (en ? '🎀 Cheer capsule' : '🎀 鼓励扭蛋')) +
        '</span><div>' + escapeHtml(en ? s.en : s.cn) + '</div></div>';
    } else {
      h += '<p class="oc-note">' + (en
        ? 'Turn the knob — the capsule drops, pops open, and out comes a slip.'
        : '转一下手柄，胶囊掉出来、弹开，就给你一张纸条。') + '</p>';
    }
    h += '<div class="oc-actions"><button class="oc-btn" type="button" data-spin>' +
      (gacha.idx < 0 ? (en ? 'spin one' : '扭一个') : (en ? 'spin again' : '再扭一次')) + '</button></div>';
    if (gacha.count > 1) {
      h += '<p class="gacha__count">' + (en ? 'capsules opened: ' : '已经扭开 ' ) + gacha.count +
        (en ? '' : ' 个') + '</p>';
    }
    return h;
  }
  function spinGacha() {
    if (!cardAnchor || cardAnchor.id !== 'gacha') return;
    closeObjCard();            // 关掉卡片，回到机器前
    cafe.resetCapsule();
    cafe.interact('gacha');    // 再摇一次
  }

  /* 卷轴：一张一张拉开，可以直接拖 */
  function scrollHtml() {
    const en = langEn;
    const k = cafe.scrollStep;
    let dots = '';
    for (let i = 1; i <= 6; i++) dots += '<i' + (i <= k ? ' class="on"' : '') + '></i>';
    return '<p class="oc-note">' + (en
      ? 'Drag the scroll sideways to pull it open — one photo at a time.'
      : '横向拖动卷轴，一张一张拉开；也可以直接点下面的按钮。') + '</p>' +
      '<div class="scroll__dots">' + dots + '<span class="scroll__n">' + k + ' / 6</span></div>' +
      '<div class="oc-actions"><button class="oc-btn" type="button" data-scroll="1">' + (en ? 'pull one more' : '拉开一张') +
      '</button><button class="oc-btn oc-btn--ghost" type="button" data-scroll="-1">' + (en ? 'roll it back' : '卷回去') +
      '</button></div>';
  }
  function syncScrollUi() {
    const k = cafe.scrollStep;
    ocBody.querySelectorAll('.scroll__dots i').forEach((d, i) => d.classList.toggle('on', i < k));
    const n = ocBody.querySelector('.scroll__n');
    if (n) n.textContent = k + ' / 6';
  }
  function stepScroll(d) {
    if (cafe.scrollStep >= 6 && d > 0) cafe.setScrollStep(0);   // 全拉开了，再点就卷回去
    else cafe.stepScroll(d);
    if (viewer && viewer.id === 'film') viewer.setScrollOpen(cafe.scrollOpen);
    syncScrollUi();
  }

  ocBody.addEventListener('click', (e) => {
    const a = cardAnchor;
    if (!a) return;
    const t = e.target;
    if (t.closest('[data-wish]')) { addWish(); return; }
    if (t.closest('[data-spin]')) { spinGacha(); return; }
    if (t.closest('[data-play]')) { cafe.interact(a.id); if (viewer) viewer.hop(); return; }
    if (t.closest('[data-goto-cards]')) { closeObjCard(); setTab('cards'); return; }
    const sc = t.closest('[data-scroll]');
    if (sc) stepScroll(+sc.dataset.scroll);
  });
  ocBody.addEventListener('keydown', (e) => {
    if (e.key === 'Enter' && e.target.id === 'wishInput') { e.preventDefault(); addWish(); }
  });
  ocRefs.addEventListener('click', (e) => {
    const b = e.target.closest('[data-ref]');
    if (!b || !ocRefs._refs) return;
    openLightbox(ocRefs._refs, +b.dataset.ref);
  });

  /* ── 信：一个字一个字慢慢写出来 ───────────────────────── */
  let typeTimer = null;
  function stopTyping() {
    if (typeTimer) { clearInterval(typeTimer); typeTimer = null; }
  }
  function typeLetter(html) {
    stopTyping();
    ocBody.innerHTML = html;
    const blocks = [...ocBody.querySelectorAll('p, .q')];
    if (!blocks.length) return;
    const full = blocks.map(el => el.textContent);
    blocks.forEach(el => { el.textContent = ''; el.style.visibility = 'hidden'; });
    let bi = 0, ci = 0;
    typeTimer = setInterval(() => {
      if (bi >= blocks.length) { stopTyping(); return; }
      blocks[bi].style.visibility = 'visible';
      ci++;
      if (ci % 2 === 0) sfx('type', 40);                 // 写字的嗒嗒声
      blocks[bi].textContent = full[bi].slice(0, ci);
      if (ci >= full[bi].length) { bi++; ci = 0; }
    }, 26);
  }

  /* ── 照片放大 ─────────────────────────────────────────── */
  const lbImg = $('lightboxImg'), lbCap = $('lightboxCap'), lbPrev = $('lightboxPrev'), lbNext = $('lightboxNext');
  let lbList = [], lbIdx = 0;
  function showLb() {
    const r = lbList[lbIdx];
    lbImg.src = r.src;
    lbCap.textContent = (langEn && r.capEn) || r.cap || '';
    const multi = lbList.length > 1;
    lbPrev.hidden = !multi;
    lbNext.hidden = !multi;
  }
  function openLightbox(list, i) {
    if (!list || !list.length) return;
    lbList = list;
    lbIdx = clamp(i, 0, list.length - 1);
    showLb();
    lightbox.hidden = false;
    sfx('zoom');
  }
  function closeLightbox() {
    if (lightbox.hidden) return;
    lightbox.hidden = true;
    lbImg.removeAttribute('src');
    sfx('close');
  }
  function stepLb(d) {
    if (lightbox.hidden || lbList.length < 2) return;
    lbIdx = (lbIdx + d + lbList.length) % lbList.length;
    showLb();
    sfx('tick');
  }
  $('lightboxX').addEventListener('click', closeLightbox);
  lbPrev.addEventListener('click', () => stepLb(-1));
  lbNext.addEventListener('click', () => stepLb(1));
  lightbox.addEventListener('click', (e) => {
    if (e.target === lightbox || e.target.classList.contains('lightbox__fig')) closeLightbox();
  });

  /* ── 首页：点一下进门 ─────────────────────────────────── */
  $('enterRoom').addEventListener('click', () => {
    if (!home) return;
    home = false;
    document.body.classList.remove('is-home');
    cafe.setEnter(1);
    sfx('enter');                                       // 门铃 + 暖和弦
  });

  /* ── 底部标签：房间 / 小卡 / 留言墙 ───────────────────── */
  const tabBtns = [...document.querySelectorAll('#tabs [data-tab]')];
  const panelCards = $('panelCards'), panelWall = $('panelWall');
  function setTab(t) {
    tab = t;
    sfx('tab');
    tabBtns.forEach(b => b.classList.toggle('is-on', b.dataset.tab === t));
    panelCards.hidden = t !== 'cards';
    panelWall.hidden = t !== 'wall';
    document.body.classList.toggle('is-panel', t !== 'room');
    if (t !== 'room') { stopTour(); exitFocus(); }
  }
  tabBtns.forEach(b => b.addEventListener('click', () => setTab(b.dataset.tab)));

  /* ── 右上角：演示 / 第一人称 ──────────────────────────── */
  const modeTour = $('modeTour'), modeFp = $('modeFp');
  function setFp(on) {
    if (on !== fpOn) sfx('mode');
    fpOn = on;
    cafe.setMode(on ? 'fp' : 'room');
    modeFp.classList.toggle('is-on', on);
    roomHintText.textContent = roomHintCopy();
    if (on) { stopTour(); exitFocus(); }
  }
  function startTour() {
    setFp(false);
    sfx('mode');
    tourOn = true;
    tourIdx = -1;
    modeTour.classList.add('is-on');
    nextTour();
  }
  function nextTour() {
    if (!tourOn) return;
    tourIdx++;
    if (tourIdx >= anchors.length) { stopTour(true); return; }
    enterFocus(anchors[tourIdx]);
    tourTimer = setTimeout(nextTour, 3200);
  }
  function stopTour(exit) {
    if (!tourOn) return;
    tourOn = false;
    clearTimeout(tourTimer);
    modeTour.classList.remove('is-on');
    if (exit) exitFocus();
  }
  modeTour.addEventListener('click', () => { if (tourOn) stopTour(true); else startTour(); });
  modeFp.addEventListener('click', () => setFp(!fpOn));

  /* ── 小卡：按住虚线撕开 ───────────────────────────────── */
  const tear = $('tear');
  const tearCard = tear.querySelector('.tear__card');
  const tearGrip = $('tearGrip'), tearHint = $('tearHint'), tearReset = $('tearReset');
  let tearP = 0, tearDone = false, tearDrag = null, tearRaf = 0;

  const tearCopy = () => ({
    idle: langEn ? 'Press the dotted line at the top and tear to the right' : '按住顶部的虚线，向右撕开',
    drag: langEn ? 'keep tearing…' : '继续往右撕…',
    soon: langEn ? 'almost there — let go!' : '快撕开了，松手！',
    done: langEn ? 'Torn open — a line was hiding on the back.' : '撕开啦 · 背面藏着一句话',
  });
  function setTear(p, restX, dy) {
    tearP = p;
    const W = tearCard.clientWidth || 270;
    const rx = restX || 0, ry = dy || 0;
    tear.style.setProperty('--p', p.toFixed(4));
    tear.style.setProperty('--z', p > 0.004 ? '7px' : '0px');
    tear.style.setProperty('--dx', rx.toFixed(1) + 'px');
    tear.style.setProperty('--dy', (ry * 0.6 + Math.abs(rx) * 0.08).toFixed(1) + 'px');
    tear.style.setProperty('--a', (rx / W * 18).toFixed(2) + 'deg');
  }
  function tweenTear(to, dur, done) {
    cancelAnimationFrame(tearRaf);
    const from = tearP, t0 = performance.now();
    const step = (now) => {
      const k = Math.min(1, (now - t0) / dur);
      const e = 1 - Math.pow(1 - k, 3);
      setTear(from + (to - from) * e, 0, 0);
      if (k < 1) tearRaf = requestAnimationFrame(step);
      else if (done) done();
    };
    tearRaf = requestAnimationFrame(step);
  }
  function finishTear() {
    tearDone = true;
    sfx('rip');
    setTear(1, 0, 0);
    tear.classList.add('is-done');
    tearReset.hidden = false;
    tearHint.textContent = tearCopy().done;
  }
  function resetTear() {
    sfx('stick');
    cancelAnimationFrame(tearRaf);
    tearDrag = null;
    tearDone = false;
    tear.classList.remove('is-done');
    tearReset.hidden = true;
    setTear(0, 0, 0);
    tearHint.textContent = tearCopy().idle;
  }
  tearCard.addEventListener('pointerdown', (e) => {
    if (tearDone || e.target.closest('.tear__grip')) return;
    sfx('rustle', 90);
    cancelAnimationFrame(tearRaf);
    tearDrag = { id: e.pointerId, x: e.clientX, y: e.clientY, p0: tearP };
    try { tearCard.setPointerCapture(e.pointerId); } catch (_) { /* 合成事件 */ }
  });
  // 拖到卡片外面松手也要算数，所以监听挂在 window 上（指针事件会冒泡上来）
  window.addEventListener('pointermove', (e) => {
    if (!tearDrag || e.pointerId !== tearDrag.id) return;
    const W = tearCard.clientWidth || 270;
    const dx = e.clientX - tearDrag.x, dy = e.clientY - tearDrag.y;
    const p = clamp(tearDrag.p0 + dx / W, 0, 1);
    setTear(p, dx - (p - tearDrag.p0) * W, dy);
    if (Math.abs(e.clientX - tearDrag.x) > 6) sfx('rustle', 110);   // 撕的时候纸一直在响
    const c = tearCopy();
    tearHint.textContent = p > 0.55 ? c.soon : c.drag;
  });
  function endTearDrag(e) {
    if (!tearDrag || (e && e.pointerId !== tearDrag.id)) return;
    tearDrag = null;
    if (tearP > 0.55) tweenTear(1, 220, finishTear);
    else tweenTear(0, 260, () => { tearHint.textContent = tearCopy().idle; });
  }
  window.addEventListener('pointerup', endTearDrag);
  window.addEventListener('pointercancel', endTearDrag);
  tearGrip.addEventListener('click', () => { if (!tearDone) tweenTear(1, 620, finishTear); });
  tearReset.addEventListener('click', resetTear);

  /* ── 留言墙 ───────────────────────────────────────────── */
  const wall = $('wallGrid'), gbook = $('gbook'), gname = $('gname'), gmsg = $('gmsg');
  const seedsCn = [
    { n: '妈妈',   m: '今年你又长大一岁，妈妈少操一点心，多骄傲一点。', e: '🌷' },
    { n: '小鹿',   m: '每年都想给你写点什么，今年先写：别太懂事。',     e: '🦌' },
    { n: '熊 🐻',  m: '我把气球都吹起来了，房间够亮吧？许愿的时候记得看我。', e: '🐻' },
    { n: '兔 🐇',  m: '灯串我绕了三圈，第四圈留给下一个生日。',           e: '🐇' },
    { n: '阿泽',   m: '祝你生日快乐，也祝你生日快乐之外的每一天。',       e: '🎈' },
    { n: '小鱼',   m: '咖啡我请了，蛋糕你也别跟我抢。',                   e: '🐟' },
  ];
  const seedsEn = [
    { n: 'Mom',        m: 'You are a year older this year — let me worry a little less and be a little prouder.', e: '🌷' },
    { n: 'Deer',       m: 'Every year I want to write you something. This year: do not be so understanding.', e: '🦌' },
    { n: 'Bear 🐻',    m: 'I blew up all the balloons — bright enough? Remember to look at me when you make a wish.', e: '🐻' },
    { n: 'Rabbit 🐇',  m: 'I wound the lights three times; the fourth loop is saved for your next birthday.', e: '🐇' },
    { n: 'Aze',        m: 'Happy birthday — and happy every day that is not your birthday too.', e: '🎈' },
    { n: 'Little Fish', m: 'Coffee is on me. And do not fight me for the cake.', e: '🐟' },
  ];
  const userNotes = [];
  function noteEl(n, m, e, isNew) {
    const el = document.createElement('article');
    el.className = 'note' + (isNew ? ' is-new' : '');
    el.innerHTML = '<p class="note__msg">' + escapeHtml(m) + '</p>' +
      '<p class="note__by"><span class="note__emoji">' + e + '</span>' + escapeHtml(n) + '</p>';
    return el;
  }
  function renderNotes(justAdded) {
    wall.innerHTML = '';
    userNotes.forEach((x, i) => wall.appendChild(noteEl(x.n, x.m, x.e, justAdded && i === 0)));
    (langEn ? seedsEn : seedsCn).forEach(s => wall.appendChild(noteEl(s.n, s.m, s.e, false)));
  }
  renderNotes(false);
  gbook.addEventListener('submit', (e) => {
    e.preventDefault();
    const n = gname.value.trim() || (langEn ? 'an anonymous friend' : '一位匿名朋友');
    const m = gmsg.value.trim();
    if (!m) { gmsg.focus(); return; }
    userNotes.unshift({ n, m, e: '🎀' });
    renderNotes(true);
    sfx('pin');
    gname.value = ''; gmsg.value = '';
    gmsg.blur();
  });

  /* ── 拍立得：点开直接就是相机 ─────────────────────────── */
  const shotVideo = $('shotVideo'), shotHint = $('shotHint'), shotGo = $('shotGo'), shotCancel = $('shotCancel');
  const shotDone = $('shotDone'), shotImg = $('shotImg'), shotDoneHint = $('shotDoneHint');
  const shotDownload = $('shotDownload'), shotRetake = $('shotRetake'), shotKeep = $('shotKeep');
  let camStream = null, shotTimer = 0, camState = 'idle';   // idle | opening | ready | fail | done

  function shotCopy() {
    return langEn
      ? { opening: 'opening the camera…', ready: 'line up the shot · press the red shutter',
          fail: 'No camera permission? That is all right — the photo wall is saved for you.',
          done: 'the polaroid rolled out — yours to keep', dl: 'download photo', again: 'retake', keep: 'done' }
      : { opening: '正在打开相机…', ready: '对准镜头 · 按下红色快门',
          fail: '没有相机权限也没关系，照片墙一直给你留着',
          done: '拍立得吐出来了，照片归你', dl: '下载照片', again: '重拍', keep: '完成' };
  }
  function paintShot() {
    const c = shotCopy();
    if (camState === 'opening') shotHint.textContent = c.opening;
    else if (camState === 'ready') shotHint.textContent = c.ready;
    else if (camState === 'fail') shotHint.textContent = c.fail;
    if (!shotDone.hidden) {
      shotDoneHint.textContent = c.done;
      shotDownload.textContent = c.dl;
      shotRetake.textContent = c.again;
      shotKeep.textContent = c.keep;
    }
  }
  function resetShotResult() {
    shotDone.hidden = true;
    shotImg.removeAttribute('src');
  }
  async function startCamera() {
    camState = 'opening';
    shotGo.disabled = true;
    paintShot();
    try {
      if (!navigator.mediaDevices || !navigator.mediaDevices.getUserMedia) throw new Error('no camera api');
      camStream = await navigator.mediaDevices.getUserMedia({
        video: { facingMode: 'user', width: { ideal: 1280 }, height: { ideal: 960 } },
        audio: false,
      });
      if (shot.hidden) {             // 等授权的时候已经关掉了
        camStream.getTracks().forEach(t => t.stop());
        camStream = null;
        return;
      }
      shotVideo.srcObject = camStream;
      await shotVideo.play();
      camState = 'ready';
      shotGo.disabled = false;
      paintShot();
    } catch (err) {
      camState = 'fail';
      shotGo.disabled = true;
      paintShot();
      shotTimer = setTimeout(closeCamera, 2400);
    }
  }
  async function openCamera() {
    if (!shot.hidden) return;
    sfx('polaroid');                                     // 机身咔哒一声
    shot.hidden = false;
    resetShotResult();
    await startCamera();
  }
  function stopStream() {
    if (camStream) { camStream.getTracks().forEach(t => t.stop()); camStream = null; }
    shotVideo.srcObject = null;
  }
  function closeCamera() {
    clearTimeout(shotTimer);
    if (!shot.hidden) sfx('close');
    shot.hidden = true;
    shot.classList.remove('is-flash');
    camState = 'idle';
    stopStream();
    resetShotResult();
  }
  function shoot() {
    if (!camStream) return;
    sfx('shutter');
    const vw = shotVideo.videoWidth || 640;
    const vh = shotVideo.videoHeight || 480;
    const cv = document.createElement('canvas');
    cv.width = 600; cv.height = 750;
    const g = cv.getContext('2d');
    g.fillStyle = '#f4efe7'; g.fillRect(0, 0, 600, 750);

    // 相纸中间那一块：自拍镜像，轻微暖调
    const dw = 520, dh = 520 * (vh / vw);
    g.save();
    g.translate(300, 300);
    g.scale(-1, 1);
    g.drawImage(shotVideo, -dw / 2, -dh / 2, dw, dh);
    g.restore();
    g.fillStyle = 'rgba(224,52,74,.09)';
    g.fillRect(40, 40, 520, 520);
    g.strokeStyle = 'rgba(20,16,18,.16)'; g.lineWidth = 3;
    g.strokeRect(40, 40, 520, 520);

    // 手写风格的落款
    g.fillStyle = '#2a2226'; g.textAlign = 'center';
    g.font = 'italic 30px Georgia,serif';
    g.fillText('kaka · 2026', 300, 650);
    g.fillStyle = '#b3122b'; g.font = '18px "Segoe UI",sans-serif';
    g.fillText('🐻  &  🐇', 300, 700);

    // 照片贴到房间里的拍立得上，同时让相纸真的从机身滑出来
    cafe.setPolaroidPhoto(cv);
    cafe.ejectPhoto();
    const url = cv.toDataURL('image/png');
    lastShot = url;

    shot.classList.add('is-flash');
    shotTimer = setTimeout(() => {
      shot.classList.remove('is-flash');
      stopStream();
      const p2 = n => String(n).padStart(2, '0');
      const d = new Date();
      shotImg.src = url;
      shotDownload.href = url;
      shotDownload.download = 'kaka-polaroid-' + d.getFullYear() + p2(d.getMonth() + 1) + p2(d.getDate()) +
        '-' + p2(d.getHours()) + p2(d.getMinutes()) + p2(d.getSeconds()) + '.png';
      camState = 'done';
      shotDone.hidden = false;
      paintShot();
    }, 480);
  }
  shotGo.addEventListener('click', shoot);
  shotCancel.addEventListener('click', closeCamera);
  shotKeep.addEventListener('click', closeCamera);
  shotRetake.addEventListener('click', () => {
    clearTimeout(shotTimer);
    resetShotResult();
    sfx('tick');
    startCamera();
  });
  shotDownload.addEventListener('click', () => sfx('tick'));

  /* ── 键盘 ─────────────────────────────────────────────── */
  window.addEventListener('keydown', (e) => {
    if (e.key === 'Escape') {
      if (!lightbox.hidden) { closeLightbox(); return; }
      if (!shot.hidden) { closeCamera(); return; }
      if (!objcard.hidden) { closeObjCard(); return; }
      if (focusId) { stopTour(); exitFocus(); }
      return;
    }
    if (e.key === 'ArrowLeft') stepLb(-1);
    if (e.key === 'ArrowRight') stepLb(1);
  });

  /* ── 中 / EN ──────────────────────────────────────────── */
  const EN_COPY = {
    '.hero__kicker': 'a birthday gift for kaka <span>·</span> a little cafe that opens today only',
    '.enter__txt': 'enter the room',
    '.home__hint': 'one click and you are in · no scrolling',
    '.topbar__sub': 'Birthday Cafe <i>·</i> open today only',
    '#modeTour': 'tour',
    '#modeFp': 'first-person',
    '[data-tab="room"] span': 'room',
    '[data-tab="cards"] span': 'cards',
    '[data-tab="wall"] span': 'wall',
    '#panelCards .sect__title': 'Tear one card open',
    '#panelWall .sect__title': 'Guestbook wall',
    '.tear__quote': '“A birthday isn\'t about getting older,<br />it\'s about getting one more year.”',
    '.tear__sign': '— Bear &amp; Rabbit',
    '.tear__grip': '✂ tear',
    '.tear__reset': 'stick it back and tear again',
    '.gbook__submit': 'pin it up',
    '.end__line': 'Open today only — just for you.',
    '.loader__label': 'opening up…',
  };
  const CN_COPY = {};
  Object.keys(EN_COPY).forEach(k => {
    const el = document.querySelector(k);
    if (el) CN_COPY[k] = el.innerHTML;
  });

  function applyLang(en) {
    langEn = en;
    Object.keys(EN_COPY).forEach(k => {
      const el = document.querySelector(k);
      if (el) el.innerHTML = en ? EN_COPY[k] : CN_COPY[k];
    });
    backText.textContent = en ? 'back to room' : '返回房间';
    roomHintText.textContent = roomHintCopy();
    gname.placeholder = en ? 'your name' : '你的名字';
    gmsg.placeholder = en ? 'leave a little note…' : '写一句想说的话…';
    tearHint.textContent = tearDone ? tearCopy().done : tearCopy().idle;
    ocHint.textContent = en ? 'drag to rotate · scroll to zoom' : '拖动旋转 · 滚轮缩放';
    renderNotes(false);
    if (focusId) { const a = byId(focusId); if (a) showSay(a); }
    if (cardAnchor) { ocTitle.textContent = nameOf(cardAnchor); renderCard(cardAnchor); }
    paintShot();
    document.documentElement.lang = en ? 'en' : 'zh-CN';
  }

  /* ── 右下角控制条 ─────────────────────────────────────── */
  let night = false, fsStep = 0;
  const toolsEl = $('tools');
  const narrowMQ = window.matchMedia('(max-width: 560px)');
  toolsEl.addEventListener('click', (e) => {
    const b = e.target.closest('.tool');
    if (!b) return;
    const k = b.dataset.tool;
    const toolSnd = { more: 'tick', lang: 'tick', night: 'night', font: 'tick', emoji: 'sparkle', reset: 'back' };
    if (toolSnd[k]) sfx(toolSnd[k]);
    if (k === 'more') {
      toolsEl.classList.toggle('is-open');
      b.setAttribute('aria-expanded', toolsEl.classList.contains('is-open') ? 'true' : 'false');
      return;
    }
    if (narrowMQ.matches) {
      toolsEl.classList.remove('is-open');
      toolsEl.querySelector('.tools__toggle').setAttribute('aria-expanded', 'false');
    }
    if (k === 'lang') {
      applyLang(!langEn);
      b.textContent = langEn ? '中' : 'EN';
      b.classList.toggle('is-on', langEn);
    } else if (k === 'night') {
      night = !night;
      cafe.setNight(night);
      document.body.classList.toggle('is-night', night);
      b.classList.toggle('is-on', night);
    } else if (k === 'font') {
      fsStep = (fsStep + 1) % 3;
      document.body.classList.remove('fs-1', 'fs-2');
      if (fsStep) document.body.classList.add('fs-' + fsStep);
      b.classList.toggle('is-on', fsStep > 0);
    } else if (k === 'emoji') {
      burst();
    } else if (k === 'reset') {
      stopTour();
      exitFocus();
      cafe.resetView();
    }
  });
  // 点工具条以外的地方，把展开的工具条收起来
  document.addEventListener('pointerdown', (e) => {
    if (!toolsEl.classList.contains('is-open')) return;
    if (toolsEl.contains(e.target)) return;
    toolsEl.classList.remove('is-open');
    toolsEl.querySelector('.tools__toggle').setAttribute('aria-expanded', 'false');
  });

  /* 点 ✨：小星星 / 小爱心 / 雪花从上方落下（预渲染柔光精灵 + 三档景深） */
  function burst() {
    const cv = document.createElement('canvas');
    cv.className = 'fx-canvas';
    document.body.appendChild(cv);
    const dpr = Math.min(2, window.devicePixelRatio || 1);
    const W = window.innerWidth, H = window.innerHeight;
    cv.width = W * dpr; cv.height = H * dpr;
    cv.style.width = W + 'px'; cv.style.height = H + 'px';
    const g2 = cv.getContext('2d');
    g2.setTransform(dpr, 0, 0, dpr, 0, 0);

    const PAL = {
      star: ['#ffe9c2', '#ffd489', '#fff7e8'],
      heart: ['#ff9eb4', '#e0344a', '#ffc6d2'],
      snow: ['#ffffff', '#fff3e4', '#ffe7d2'],
    };
    const SPR = {}, SS = 128;
    function sprite(kind, color) {
      const key = kind + color;
      if (SPR[key]) return SPR[key];
      const c = document.createElement('canvas');
      c.width = c.height = SS;
      const g = c.getContext('2d');
      const cx = SS / 2, r = SS * 0.3;
      const halo = g.createRadialGradient(cx, cx, 0, cx, cx, SS * 0.5);
      halo.addColorStop(0, color);
      halo.addColorStop(.28, color + '99');
      halo.addColorStop(1, 'rgba(0,0,0,0)');
      g.fillStyle = halo;
      g.fillRect(0, 0, SS, SS);
      g.translate(cx, cx);
      const body = g.createRadialGradient(0, -r * .25, r * .1, 0, 0, r * 1.05);
      body.addColorStop(0, '#ffffff');
      body.addColorStop(.35, color);
      body.addColorStop(1, color);
      g.fillStyle = body; g.strokeStyle = color;
      if (kind === 'star') {
        g.beginPath();
        for (let i = 0; i < 10; i++) {
          const rr = i % 2 ? r * .42 : r;
          const a = (i / 10) * Math.PI * 2 - Math.PI / 2;
          const x = Math.cos(a) * rr, y = Math.sin(a) * rr;
          i ? g.lineTo(x, y) : g.moveTo(x, y);
        }
        g.closePath(); g.fill();
        g.beginPath(); g.arc(0, 0, r * .16, 0, 7);
        g.fillStyle = '#fffdf6'; g.fill();
      } else if (kind === 'heart') {
        g.beginPath();
        g.moveTo(0, r * .95);
        g.bezierCurveTo(-r * 1.65, -r * .35, -r * .45, -r * 1.4, 0, -r * .42);
        g.bezierCurveTo(r * .45, -r * 1.4, r * 1.65, -r * .35, 0, r * .95);
        g.closePath(); g.fill();
        g.beginPath(); g.ellipse(-r * .4, -r * .45, r * .16, r * .1, -0.6, 0, 7);
        g.fillStyle = 'rgba(255,255,255,.85)'; g.fill();
      } else {
        g.lineWidth = SS * 0.028; g.lineCap = 'round';
        for (let i = 0; i < 6; i++) {
          const a = i * Math.PI / 3;
          const x = Math.cos(a), y = Math.sin(a);
          g.beginPath(); g.moveTo(0, 0); g.lineTo(x * r, y * r); g.stroke();
          for (const da of [.6, -.6]) {
            g.beginPath();
            g.moveTo(x * r * .52, y * r * .52);
            g.lineTo(x * r * .52 + Math.cos(a + da) * r * .3, y * r * .52 + Math.sin(a + da) * r * .3);
            g.stroke();
          }
        }
      }
      SPR[key] = c;
      return c;
    }

    /* 远 / 中 / 近三档，大小、速度、透明度都不同，才有空气感 */
    const LAYERS = [
      { n: 46, size: [4, 9],   alpha: [.35, .55], vy: [42, 68] },
      { n: 54, size: [7, 13],  alpha: [.60, .82], vy: [66, 100] },
      { n: 34, size: [11, 20], alpha: [.85, 1],   vy: [92, 138] },
    ];
    const parts = [];
    LAYERS.forEach((L) => {
      for (let i = 0; i < L.n; i++) {
        const kind = Math.random() < .48 ? 'star' : (Math.random() < .55 ? 'heart' : 'snow');
        const pal = PAL[kind];
        parts.push({
          kind, color: pal[i % pal.length],
          x: Math.random() * (W + 140) - 70,
          y: -10 - Math.random() * 120,
          size: L.size[0] + Math.random() * (L.size[1] - L.size[0]),
          vy: L.vy[0] + Math.random() * (L.vy[1] - L.vy[0]),
          alpha: L.alpha[0] + Math.random() * (L.alpha[1] - L.alpha[0]),
          swayA: 10 + Math.random() * 46,
          swayF: .45 + Math.random() * 1.05,
          ph: Math.random() * Math.PI * 2,
          rot: Math.random() * Math.PI * 2,
          rv: (Math.random() - .5) * 1.2,
          delay: Math.random() * 1.4,
          life: 8 + Math.random() * 4,
        });
      }
    });
    const t0 = performance.now();
    function frame(now) {
      const t = (now - t0) / 1000;
      g2.clearRect(0, 0, W, H);
      let alive = false;
      for (const p of parts) {
        const tt = t - p.delay;
        if (tt < 0) { alive = true; continue; }
        const y = p.y + p.vy * tt;
        if (y > H + 80 || tt > p.life) continue;
        alive = true;
        const x = p.x + Math.sin(tt * p.swayF + p.ph) * p.swayA + Math.sin(t * .5) * 12;
        const fadeIn = Math.min(1, tt / .6);
        const fadeOut = Math.min(1, (p.life - tt) / 1.4);
        const tw = .8 + .2 * Math.sin(tt * 2.4 + p.ph);
        g2.save();
        g2.translate(x, y);
        g2.rotate(p.rot + p.rv * tt);
        g2.globalAlpha = p.alpha * fadeIn * fadeOut * tw;
        g2.drawImage(sprite(p.kind, p.color),
          -p.size * 1.15, -p.size * 1.15, p.size * 2.3, p.size * 2.3);
        g2.restore();
      }
      if (alive) requestAnimationFrame(frame);
      else cv.remove();
    }
    requestAnimationFrame(frame);
  }

  /* ── 每帧：热点 / 气泡 / 药丸 跟着 3D 物件走 ──────────── */
  const _drop = new THREE.Vector3();
  function updateHud() {
    const w = canvas.clientWidth, h = canvas.clientHeight;
    const inRoom = !home && tab === 'room';
    const off = !inRoom || !!focusId;
    if (hotLayer.classList.contains('is-off') !== off) hotLayer.classList.toggle('is-off', off);

    if (!off) {
      for (const it of hotEls) {
        const p = cafe.project(it.a.pos);
        const on = p.visible && p.x > -40 && p.x < w + 40 && p.y > -40 && p.y < h + 40;
        it.el.style.opacity = on ? '1' : '0';
        if (on) {
          it.el.style.transform = 'translate(' + p.x.toFixed(1) + 'px,' + p.y.toFixed(1) + 'px)';
          it.el.style.zIndex = String(1000 - Math.round(p.depth * 100));
        }
      }
    }

    if (!focusId || !objcard.hidden) return;
    const a = byId(focusId);
    if (!a) return;

    // 扭蛋机：文案跟着流程走；蛋拿到手里之后，气泡和药丸固定在屏幕上下
    if (focusId === 'gacha') {
      const s = cafe.gachaState();
      if (s !== gachaUi) {
        gachaUi = s;
        const u = GACHA_UI[s];
        bubbleText.textContent = langEn ? u.en : u.cn;
        bubble.hidden = !bubbleText.textContent;
        actText.textContent = langEn ? u.actEn : u.act;
        actPill.hidden = s === 1 || s === 3 || s === 5;      // 正在转 / 正在拿 / 正在开
      }
      if (s >= 3) {
        const bh = bubble.offsetHeight || 52, ph = actPill.offsetHeight || 44;
        bubble.style.opacity = '1'; actPill.style.opacity = '1';
        bubble.style.left = (w / 2).toFixed(1) + 'px';
        bubble.style.top = (76 + bh).toFixed(1) + 'px';
        actPill.style.left = (w / 2).toFixed(1) + 'px';
        actPill.style.top = (h - 150).toFixed(1) + 'px';
        return;
      }
    }

    // 卷轴：拉开之后气泡和药丸固定在屏幕上下，别挡住照片
    if (focusId === 'film' && cafe.scrollOpen > 0.3) {
      const bh = bubble.offsetHeight || 52, ph = actPill.offsetHeight || 44;
      bubble.style.opacity = '1'; actPill.style.opacity = '1';
      bubble.style.left = (w / 2).toFixed(1) + 'px';
      bubble.style.top = (76 + bh).toFixed(1) + 'px';
      actPill.style.left = (w / 2).toFixed(1) + 'px';
      actPill.style.top = (h - 150).toFixed(1) + 'px';
      return;
    }

    const p = cafe.project(a.pos);
    const shown = p.visible ? '1' : '0';
    bubble.style.opacity = shown;
    actPill.style.opacity = shown;
    if (!p.visible) return;

    // 气泡在物件上方（夹在顶栏和标签之间）
    const bw = bubble.offsetWidth || 200, bh = bubble.offsetHeight || 52;
    const bx = clamp(p.x, bw / 2 + 10, w - bw / 2 - 10);
    const by = clamp(p.y - (a.lift || 0), 76 + bh, h - 130);
    bubble.style.left = bx.toFixed(1) + 'px';
    bubble.style.top = by.toFixed(1) + 'px';

    // 药丸在物件下方
    _drop.set(a.pos.x, a.pos.y - (a.drop || 0.5), a.pos.z);
    const q = cafe.project(_drop);
    const pw = actPill.offsetWidth || 210, ph = actPill.offsetHeight || 44;
    const px = clamp(q.x, pw / 2 + 10, w - pw / 2 - 10);
    const py = clamp(q.y, 96 + ph / 2, h - 92 - ph / 2);
    actPill.style.left = px.toFixed(1) + 'px';
    actPill.style.top = Math.max(py, by + 18 + ph / 2).toFixed(1) + 'px';
  }

  /* ── main loop ─────────────────────────────────────────── */
  let framesDrawn = 0, lastStep = -1;
  function loop() {
    cafe.update();
    updateHud();
    if (focusId === 'film' || (cardAnchor && cardAnchor.id === 'film')) {
      const k = cafe.scrollStep;
      if (k !== lastStep) { lastStep = k; syncScrollUi(); }
    }
    framesDrawn++;
    if (framesDrawn === 3) loader.classList.add('is-gone');
    requestAnimationFrame(loop);
  }

  /* 房间画出来就算开门，字体慢一点也不等它 */
  let booted = false;
  function boot() {
    if (booted) return;
    booted = true;
    loop();
    setTimeout(() => loader.classList.add('is-gone'), 2200);
  }
  if (document.fonts && document.fonts.ready) {
    document.fonts.ready.then(() => setTimeout(boot, 120));
    setTimeout(boot, 700);
  } else {
    setTimeout(boot, 200);
  }

  window.addEventListener('resize', () => cafe.resize());
})();
