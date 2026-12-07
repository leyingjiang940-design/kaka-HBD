/* ============================================================
   app.js — hotspots, modals, guestbook, scroll choreography
   ============================================================ */
(function () {
  'use strict';

  const canvas = document.getElementById('gl');
  const stage  = document.getElementById('stage');
  const hotLayer = document.getElementById('hotspots');
  const loader = document.getElementById('loader');
  const hero   = document.getElementById('hero');
  const roombar = document.getElementById('roombar');

  const cafe = CafeScene.init(canvas);
  const anchors = cafe.anchors;
  window.__cafe = cafe;
  let langEn = false;

  /* ── build hotspot labels ─────────────────────────────── */
  const hotEls = [];
  anchors.forEach((a, i) => {
    const el = document.createElement('div');
    el.className = 'hot';
    el.dataset.id = a.id;
    el.innerHTML =
      '<span class="hot__halo"></span>' +
      '<span class="hot__stem"></span>' +
      '<div class="hot__tag"><span class="hot__en">' + a.en + '</span>' +
      '<span class="hot__cn">' + a.cn + '</span></div>';
    hotLayer.appendChild(el);
    hotEls.push({ el, tag: el.querySelector('.hot__tag'), def: a, visible: false });
    // 拖拽视角时如果刚好从标签上划过，不要误触进入近景
    let hx = 0, hy = 0;
    el.addEventListener('pointerdown', (e) => { hx = e.clientX; hy = e.clientY; });
    el.addEventListener('click', (e) => {
      if (Math.hypot(e.clientX - hx, e.clientY - hy) > 8) return;
      e.stopPropagation(); hit(a);
    });
  });

  /* ── modal ─────────────────────────────────────────────── */
  const modal = document.getElementById('modal');
  const mIcon = document.getElementById('modalIcon');
  const mTitle = document.getElementById('modalTitle');
  const mEn = document.getElementById('modalEn');
  const mBody = document.getElementById('modalBody');

  /* 扭蛋纸条：不要编号，一次只随机抽一张 */
  const GACHA = [
    '奶茶/咖啡一杯，随时兑',
    '一顿饭我请客，地点你挑',
    '陪你逛街一次，全程不抱怨',
    '听你吐槽一小时，只听不插嘴',
    '今日特权：你说了算，我服从',
    '陪伴散步一次，晚风搭子已就位',
    '好运加倍卡：本周事事顺利',
    '宜摸鱼卡：今天允许你不卷',
    '愿你想吃的都能吃到，想做的都有回应',
    '心愿签：一个小愿望，我陪你实现',
    '干饭运满分：接下来顿顿都香',
    '新的阶段稳扎稳打，想去的地方都能抵达',
    '今日专属搭子，全程在线',
    '今日份情绪保镖，负责哄你开心',
    '唱一句歌给我听',
    '发一张你今天的自拍',
    '讲一个笑话，不好笑也算完成',
    '免费再扭一次',
    '小零食一包，即刻领取',
  ];
  const GACHA_EN = [
    'A milk tea / coffee, redeemable anytime',
    'A meal on me — you pick the place',
    'One shopping trip together, no complaints',
    'One hour of listening to you vent, no interruptions',
    "Today's privilege: you decide, I obey",
    'One walk together — your evening-breeze buddy is ready',
    'Luck doubled: everything goes smoothly this week',
    "Official slacking card: you're allowed not to grind today",
    'May everything you crave find you, and every wish get an answer',
    "Wish tag: one small wish, and I'll help make it happen",
    'Full marks for eating well: every meal ahead tastes great',
    'Steady steps into the new chapter — may every place you want to go be reachable',
    "Today's exclusive companion, online all day",
    "Today's emotional bodyguard, in charge of cheering you up",
    'Sing me a line',
    'Send me a selfie from today',
    'Tell me a joke — even if it is not funny, it still counts',
    'One free spin',
    'A pack of snacks, claim it now',
  ];
  function drawStrip(en) {
    const arr = en ? GACHA_EN : GACHA;
    return arr[(Math.random() * arr.length) | 0];
  }
  function gachaHtml(text, en) {
    return '<p class="gacha__lead">' + (en
      ? 'The capsule machine only gives one slip today —'
      : '扭蛋机今天只吐一张纸条——') + '</p>' +
      '<div class="gacha__slip"><span class="gacha__cap">🎟️</span>' +
      '<span class="gacha__text">' + escapeHtml(text) + '</span></div>' +
      '<button class="gacha__again" type="button" data-repull>' + (en ? 'spin again' : '再扭一次') + '</button>';
  }

  /* 信：一个字一个字慢慢写出来 */
  let typeTimer = null;
  function stopTyping() {
    if (typeTimer) { clearInterval(typeTimer); typeTimer = null; }
  }
  function typeLetter(html) {
    stopTyping();
    mBody.innerHTML = html;
    const blocks = [...mBody.querySelectorAll('p, .q')];
    if (!blocks.length) return;
    const full = blocks.map(el => el.textContent);
    blocks.forEach(el => { el.textContent = ''; el.style.visibility = 'hidden'; });
    let bi = 0, ci = 0;
    typeTimer = setInterval(() => {
      if (bi >= blocks.length) { stopTyping(); return; }
      blocks[bi].style.visibility = 'visible';
      ci++;
      blocks[bi].textContent = full[bi].slice(0, ci);
      if (ci >= full[bi].length) { bi++; ci = 0; }
    }, 26);
  }

  let currentAnchor = null;
  function openModal(a, opts) {
    opts = opts || {};
    currentAnchor = a;
    stopTyping();
    if (opts.fx !== false) cafe.interact(a.id);
    mIcon.textContent = a.icon;
    mTitle.textContent = langEn && a.enName ? a.enName : a.cn;
    mEn.textContent = a.en;
    if (a.id === 'gacha') mBody.innerHTML = gachaHtml(drawStrip(langEn), langEn);
    else if (a.id === 'wish') mBody.innerHTML = wishHtml();
    else if (a.id === 'letter') typeLetter(langEn && a.htmlEn ? a.htmlEn : a.html);
    else mBody.innerHTML = langEn && a.htmlEn ? a.htmlEn : a.html;
    modal.hidden = false;
    hotEls.forEach(h => h.el.classList.toggle('is-active', h.def.id === a.id));
    document.body.style.overflow = 'hidden';
    if (a.id === 'gacha') cafe.openCapsule();
  }
  function closeModal() {
    stopTyping();
    modal.hidden = true;
    currentAnchor = null;
    hotEls.forEach(h => h.el.classList.remove('is-active'));
    document.body.style.overflow = '';
  }

  /* ── 近景观察：点一下先凑近，物件自己转 360°，再动手 ───── */
  const focusBar = document.getElementById('focusBar');
  const focusIcon = document.getElementById('focusIcon');
  const focusName = document.getElementById('focusName');
  const focusHint = document.getElementById('focusHint');
  const focusGo = document.getElementById('focusGo');
  const focusBack = document.getElementById('focusBack');
  let focusId = null;

  const ACT_CN = { polaroid: '拍照', gacha: '扭一个', wish: '许愿' };
  const ACT_EN = { polaroid: 'take a photo', gacha: 'spin one', wish: 'make a wish' };
  const actText = (a) => (langEn ? ACT_EN[a.id] : ACT_CN[a.id]) || (langEn ? 'open card' : '打开卡片');
  const hintText = () => (langEn ? 'drag to spin · 360° view' : '拖动旋转 · 360° 观察');

  function enterFocus(a) {
    focusId = a.id;
    cafe.focus(a.id);
    document.body.classList.add('is-focus');
    hotLayer.classList.add('is-off');
    focusIcon.textContent = a.icon;
    focusName.textContent = langEn && a.enName ? a.enName : a.cn;
    focusHint.textContent = hintText();
    focusGo.textContent = actText(a);
    focusBar.hidden = false;
  }
  function exitFocus() {
    if (!focusId) return;
    focusId = null;
    cafe.unfocus();
    document.body.classList.remove('is-focus');
    focusBar.hidden = true;
  }
  focusBack.addEventListener('click', exitFocus);

  /* 点物件本体 = 实际操作；点按钮 = 打开卡片 */
  function performAction(id) {
    if (id === 'polaroid') { openCamera(); return; }
    if (id === 'gacha') { spinGacha(); return; }
    cafe.interact(id);
  }
  focusGo.addEventListener('click', () => {
    const a = anchors.find(x => x.id === focusId);
    if (!a) return;
    if (a.id === 'polaroid') { openCamera(); return; }
    if (a.id === 'gacha') { spinGacha(); return; }
    openModal(a, { fx: a.id !== 'wish' });
  });

  /* 扭蛋：摇柄转、胶囊掉、开壳，再给我一张纸条 */
  let gachaTimer = 0;
  function spinGacha() {
    cafe.interact('gacha');
    clearTimeout(gachaTimer);
    gachaTimer = setTimeout(() => {
      const a = anchors.find(x => x.id === 'gacha');
      if (a) openModal(a, { fx: false });
    }, 1350);
  }

  /* 点一个热点 = 先进入近景，不再直接弹卡片 */
  function hit(a) {
    if (focusId === a.id) { performAction(a.id); return; }
    enterFocus(a);
  }

  /* ── 许愿：把愿望写到蛋糕顶上的小牌牌 ───────────────── */
  const wishes = [];
  function wishHtml() {
    const t = langEn
      ? { lead: 'Write a wish — it will appear on the little sign on top of the cake.',
          ph: 'write down your wish…', add: 'write it on the sign',
          empty: 'The sign on the cake is still blank. Write the first wish.' }
      : { lead: '在蛋糕顶上的小牌牌写一句愿望吧，写完字就会出现在牌子上。',
          ph: '写下你的愿望…', add: '写到牌子上',
          empty: '蛋糕上的小牌子还是空的，写第一句愿望吧。' };
    return '<p class="wish__lead">' + t.lead + '</p>' +
      '<div class="wish__form"><input id="wishInput" maxlength="32" placeholder="' + t.ph + '" />' +
      '<button type="button" data-wish>' + t.add + '</button></div>' +
      (wishes.length
        ? '<div class="wish__list">' + wishes.map((w, i) =>
            '<div class="wish__item">' + (i === 0 ? '♡ ' : '· ') + escapeHtml(w) + '</div>').join('') + '</div>'
        : '<div class="wish__empty">' + t.empty + '</div>');
  }

  modal.querySelectorAll('[data-close]').forEach(b => b.addEventListener('click', closeModal));
  window.addEventListener('keydown', (e) => {
    if (e.key !== 'Escape') return;
    if (!modal.hidden) { closeModal(); return; }
    if (!shot.hidden) return;
    if (focusId) exitFocus();
  });
  mBody.addEventListener('click', (e) => {
    if (e.target.closest('[data-repull]')) {
      mBody.innerHTML = gachaHtml(drawStrip(langEn), langEn);
      cafe.interact('gacha');
      setTimeout(() => cafe.openCapsule(), 1250);
    }
    if (e.target.closest('[data-wish]')) {
      const inp = document.getElementById('wishInput');
      const v = inp && inp.value.trim();
      if (!v) { if (inp) inp.focus(); return; }
      wishes.unshift(v);
      if (wishes.length > 5) wishes.pop();
      cafe.setCakeWish(v);
      mBody.innerHTML = wishHtml();
      if (focusId === 'wish') {
        focusHint.textContent = (langEn ? 'written on the sign · ' : '已写到牌子上 · ') + v;
      }
    }
  });

  /* ── scroll choreography ───────────────────────────────── */
  const roomSect = document.getElementById('room');
  let roomActive = false;

  function onScroll() {
    const vh = window.innerHeight;
    const top = window.scrollY;

    // hero fades once we leave the first screen
    if (top > vh * 0.42) hero.classList.add('is-hidden');
    else hero.classList.remove('is-hidden');

    // 房间这一段是钉住的：进来之后它占满整屏，直到你想继续往下走
    const roomTop = roomSect.offsetTop;
    const roomEnd = roomTop + roomSect.offsetHeight;
    roomActive = top > vh * 0.46 && top < roomEnd - vh * 0.92;
    if (roomActive) roombar.classList.add('is-on');
    else roombar.classList.remove('is-on');

    // camera push-in follows how deep we are into the room
    const p = Math.max(0, Math.min(1, (top - roomTop + vh * 0.15) / (roomSect.offsetHeight + vh * 0.1)));
    cafe.setScroll(p);

    // reveal blocks
    document.querySelectorAll('.rv').forEach(el => {
      const r = el.getBoundingClientRect();
      if (r.top < vh * 0.86) el.classList.add('is-in');
    });
  }
  window.addEventListener('scroll', onScroll, { passive: true });

  /* ── nav smooth scroll + active state ─────────────────── */
  const navLinks = Array.from(document.querySelectorAll('.nav a'));
  navLinks.forEach(a => {
    a.addEventListener('click', (e) => {
      e.preventDefault();
      const t = document.getElementById(a.dataset.nav);
      if (t) t.scrollIntoView({ behavior: 'smooth', block: 'start' });
    });
  });
  function markNav() {
    const y = window.scrollY + window.innerHeight * 0.4;
    navLinks.forEach(a => {
      const t = document.getElementById(a.dataset.nav);
      const on = t && y >= t.offsetTop && y < t.offsetTop + t.offsetHeight;
      a.style.color = on ? 'var(--cream)' : '';
      a.style.borderColor = on ? 'var(--red-deep)' : '';
    });
  }
  window.addEventListener('scroll', markNav, { passive: true });

  /* ── tear-off postcard ─────────────────────────────────── */
  const postcard = document.getElementById('postcard');
  const tearBtn = document.getElementById('tear');
  let torn = false;
  function updateTearLabel() {
    tearBtn.textContent = torn ? (langEn ? 'opened' : '已拆开') : (langEn ? '✂ tear' : '✂ 撕开');
  }
  tearBtn.addEventListener('click', () => {
    torn = true;
    postcard.classList.add('is-torn');
    updateTearLabel();
    tearBtn.disabled = true;
    tearBtn.style.background = 'var(--red)';
    tearBtn.style.color = 'var(--cream)';
  });

  /* ── guestbook ─────────────────────────────────────────── */
  const wall = document.getElementById('wallGrid');
  const gbook = document.getElementById('gbook');
  const gname = document.getElementById('gname');
  const gmsg  = document.getElementById('gmsg');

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
  function noteEl(n, m, e, seed, i) {
    const el = document.createElement('article');
    el.className = 'note rv' + (seed ? ' rv-d' + ((i % 3) + 1) : '');
    el.innerHTML =
      '<p class="note__msg">' + escapeHtml(m) + '</p>' +
      '<p class="note__by"><span class="note__emoji">' + e + '</span>' + escapeHtml(n) + '</p>';
    return el;
  }
  function renderNotes() {
    wall.innerHTML = '';
    userNotes.forEach(x => wall.appendChild(noteEl(x.n, x.m, x.e, false, 0)));
    (langEn ? seedsEn : seedsCn).forEach((s, i) => wall.appendChild(noteEl(s.n, s.m, s.e, true, i)));
    requestAnimationFrame(() => {
      wall.querySelectorAll('.note').forEach(el => el.classList.add('is-in'));
    });
  }
  function addNote(n, m, e) {
    userNotes.unshift({ n, m, e });
    renderNotes();
  }
  function escapeHtml(s) {
    return String(s).replace(/[&<>"']/g, c =>
      ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  }

  renderNotes();

  gbook.addEventListener('submit', (e) => {
    e.preventDefault();
    const n = gname.value.trim() || (langEn ? 'an anonymous friend' : '一位匿名朋友');
    const m = gmsg.value.trim();
    if (!m) { gmsg.focus(); return; }
    addNote(n, m, '🎀');
    gname.value = ''; gmsg.value = '';
    gmsg.blur();
  });

  /* add reveal classes to static blocks */
  document.querySelectorAll('.sect__head, .roomcopy, .cardwrap, .gbook').forEach((el, i) => {
    el.classList.add('rv');
    if (i % 3 === 1) el.classList.add('rv-d1');
    if (i % 3 === 2) el.classList.add('rv-d2');
  });

  /* ── 拍立得：真的去要相机 ─────────────────────────────── */
  const shot = document.getElementById('shot');
  const shotVideo = document.getElementById('shotVideo');
  const shotHint = document.getElementById('shotHint');
  const shotGo = document.getElementById('shotGo');
  const shotCancel = document.getElementById('shotCancel');
  const shotDone = document.getElementById('shotDone');
  const shotImg = document.getElementById('shotImg');
  const shotDoneHint = document.getElementById('shotDoneHint');
  const shotDownload = document.getElementById('shotDownload');
  const shotRetake = document.getElementById('shotRetake');
  const shotKeep = document.getElementById('shotKeep');
  let camStream = null, shotCloseTimer = 0;

  function resetShotResult() {
    shotDone.hidden = true;
    shotImg.removeAttribute('src');
  }

  async function startCamera() {
    shotGo.disabled = true;
    shotHint.textContent = langEn ? 'opening the camera…' : '正在打开相机…';
    try {
      if (!navigator.mediaDevices || !navigator.mediaDevices.getUserMedia) throw new Error('no camera api');
      camStream = await navigator.mediaDevices.getUserMedia({
        video: { facingMode: 'user', width: { ideal: 1280 }, height: { ideal: 960 } },
        audio: false,
      });
      if (shot.hidden) {   // 等授权的时候已经关掉了
        camStream.getTracks().forEach(t => t.stop());
        camStream = null;
        return;
      }
      shotVideo.srcObject = camStream;
      await shotVideo.play();
      shotHint.textContent = langEn ? 'line up the shot · press the red shutter' : '对准镜头 · 按下红色快门';
      shotGo.disabled = false;
    } catch (err) {
      shotHint.textContent = langEn
        ? 'No camera permission? That is all right — the photo wall is saved for you.'
        : '没有相机权限也没关系，照片墙一直给你留着';
      shotGo.disabled = true;
      shotCloseTimer = setTimeout(closeCamera, 2400);
    }
  }

  /* 点拍立得就直接开相机：不再先弹一张说明卡片 */
  async function openCamera() {
    if (!shot.hidden) return;
    shot.hidden = false;
    resetShotResult();
    document.body.style.overflow = 'hidden';
    await startCamera();
  }

  function stopStream() {
    if (camStream) { camStream.getTracks().forEach(t => t.stop()); camStream = null; }
    shotVideo.srcObject = null;
  }

  function closeCamera() {
    clearTimeout(shotCloseTimer);
    shot.hidden = true;
    shot.classList.remove('is-flash');
    document.body.style.overflow = '';
    stopStream();
    resetShotResult();
  }

  function shoot() {
    if (!camStream) return;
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

    shot.classList.add('is-flash');
    shotCloseTimer = setTimeout(() => {
      shot.classList.remove('is-flash');
      stopStream();
      const p2 = n => String(n).padStart(2, '0');
      const d = new Date();
      shotImg.src = url;
      shotDownload.href = url;
      shotDownload.download = 'kaka-polaroid-' + d.getFullYear() + p2(d.getMonth() + 1) + p2(d.getDate()) +
        '-' + p2(d.getHours()) + p2(d.getMinutes()) + p2(d.getSeconds()) + '.png';
      shotDownload.textContent = langEn ? 'download photo' : '下载照片';
      shotRetake.textContent = langEn ? 'retake' : '重拍';
      shotKeep.textContent = langEn ? 'done' : '完成';
      shotDoneHint.textContent = langEn ? 'the polaroid rolled out — yours to keep' : '拍立得吐出来了，照片归你';
      shotDone.hidden = false;
    }, 480);
  }

  shotGo.addEventListener('click', shoot);
  shotCancel.addEventListener('click', closeCamera);
  shotKeep.addEventListener('click', closeCamera);
  shotRetake.addEventListener('click', () => {
    clearTimeout(shotCloseTimer);
    resetShotResult();
    startCamera();
  });
  window.addEventListener('keydown', (e) => {
    if (e.key === 'Escape' && !shot.hidden) closeCamera();
  });

  /* ── 直接点 3D 物件本体 ───────────────────────────────── */
  let downX = 0, downY = 0, downT = 0;
  canvas.addEventListener('pointerdown', (e) => {
    downX = e.clientX; downY = e.clientY; downT = Date.now();
  });
  window.addEventListener('pointerup', (e) => {
    if (!roomActive && !focusId) return;
    if (e.target.closest && e.target.closest('.hot, .modal, .tools')) return;
    if (Math.abs(e.clientX - downX) > 8 || Math.abs(e.clientY - downY) > 8) return;
    if (Date.now() - downT > 500) return;

    // 先看是不是正好点在某个小光点上（这样不会被后面的物件抢走）
    let id = null, nd = 18;
    for (const a of anchors) {
      const p = cafe.project(a.pos);
      if (!p.visible) continue;
      const d = Math.hypot(p.x - e.clientX, p.y - e.clientY);
      if (d < nd) { nd = d; id = a.id; }
    }
    // 否则点 3D 模型本体
    if (!id) id = cafe.pick(e.clientX, e.clientY);
    // 再退一步：离得最近的那个也算（手抖也能点中）
    if (!id) {
      let bd = 36;
      for (const a of anchors) {
        const p = cafe.project(a.pos);
        if (!p.visible) continue;
        const d = Math.hypot(p.x - e.clientX, p.y - e.clientY);
        if (d < bd) { bd = d; id = a.id; }
      }
    }
    if (!id) return;
    const a = anchors.find(x => x.id === id);
    if (!a) return;
    // 近景里再点同一个物件 = 直接操作；点别处 = 换一个近景
    if (focusId === id) performAction(id);
    else enterFocus(a);
  });

  /* ── 右下角控制条 ─────────────────────────────────────── */
  const EN_COPY = {
    '.hero__kicker': 'a birthday gift for kaka · a little cafe that opens today only',
    '.hero__sub': 'Birthday Cafe <i>·</i> open today only',
    '.hero__scroll span:last-child': 'scroll down, make a wish',
    '#room .sect__title': 'Ten little secrets hide in the room',
    '#room .sect__en': 'click anything that glows',
    '.roomcopy p': '🐻 blew up every balloon, 🐇 wound the lights three times.<br />They hid what they wanted to say in every corner of this room.',
    '[data-nav="room"]': 'room',
    '[data-nav="cards"]': 'cards',
    '[data-nav="wall"]': 'wall',
    '.roombar__hint': '<span class="roombar__dot"></span>drag to look around <i>·</i> click the glowing things',
    '#cards .sect__title': 'Tear a little card open',
    '#wall .sect__title': 'Guestbook wall',
    '.postcard__quote': '“A birthday isn\'t about getting older,<br />it\'s about getting one more year.”',
    '.postcard__sign': '— Bear &amp; Rabbit',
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
    gname.placeholder = en ? 'your name' : '你的名字';
    gmsg.placeholder = en ? 'leave a little note…' : '写一句想说的话…';
    updateTearLabel();
    renderNotes();
    if (currentAnchor && !modal.hidden) openModal(currentAnchor, { fx: false });
    // 近景操作条跟着换语言
    if (focusId) {
      const a = anchors.find(x => x.id === focusId);
      if (a) {
        focusName.textContent = en && a.enName ? a.enName : a.cn;
        focusHint.textContent = hintText();
        focusGo.textContent = actText(a);
      }
    }
    // 相机结果页也换语言
    if (!shotDone.hidden) {
      shotDoneHint.textContent = en ? 'the polaroid rolled out — yours to keep' : '拍立得吐出来了，照片归你';
      shotDownload.textContent = en ? 'download photo' : '下载照片';
      shotRetake.textContent = en ? 'retake' : '重拍';
      shotKeep.textContent = en ? 'done' : '完成';
    }
    document.documentElement.lang = en ? 'en' : 'zh-CN';
  }

  function burst() {
    const emojis = ['🐻', '🐇', '🎈', '🎂', '🎀', '💌', '✨'];
    for (let i = 0; i < 16; i++) {
      const s = document.createElement('span');
      s.className = 'confetti';
      s.textContent = emojis[i % emojis.length];
      s.style.left = (50 + (Math.random() - 0.5) * 48) + 'vw';
      s.style.animationDelay = (Math.random() * 0.5) + 's';
      s.style.fontSize = (18 + Math.random() * 26) + 'px';
      document.body.appendChild(s);
      setTimeout(() => s.remove(), 3800);
    }
  }

  let night = false, fsStep = 0;
  document.getElementById('tools').addEventListener('click', (e) => {
    const b = e.target.closest('.tool');
    if (!b) return;
    const k = b.dataset.tool;
    if (k === 'lang') {
      langEn = !langEn;
      b.textContent = langEn ? '中' : 'EN';
      b.classList.toggle('is-on', langEn);
      applyLang(langEn);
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
      exitFocus();
      cafe.resetView();
    }
  });

  /* ── hotspot projection loop ───────────────────────────── */
  /* The halo stays pinned to the 3D object; the label above it slides
     up/down when two secrets would otherwise overlap. */
  const _placed = [];

  function updateHotspots() {
    const w = canvas.clientWidth, h = canvas.clientHeight;

    // labels only live inside the pinned room (and hide in close-up)
    const off = !roomActive || !!focusId;
    if (hotLayer.classList.contains('is-off') !== off) {
      hotLayer.classList.toggle('is-off', off);
    }
    if (off) {
      for (const it of hotEls) it.el.style.opacity = '0';
      return;
    }

    const list = [];

    for (let i = 0; i < hotEls.length; i++) {
      const { el, def } = hotEls[i];
      const p = cafe.project(def.pos);
      const on = p.visible && p.x > -60 && p.x < w + 60 && p.y > -40 && p.y < h + 40;
      if (!on) {
        el.style.opacity = '0';
        continue;
      }
      list.push({ el, tag: hotEls[i].tag, def, x: p.x, y: p.y, depth: p.depth });
    }

    // nearest first, so the closest secret wins the spot it wants
    list.sort((a, b) => a.depth - b.depth);

    const HALF_W = 44, LABEL_H = 42, GAP = 10;
    _placed.length = 0;

    for (const it of list) {
      // the label sits above its anchor; --d is how far it gets pushed.
      // `lift` raises it further so tall mascots keep their faces clear.
      const lift = it.def.lift || 0;
      let d = lift;
      for (let attempt = 0; attempt < 10; attempt++) {
        const ly = it.y - 13 - d - LABEL_H;
        if (ly < 8) { d = lift; break; }
        const hit = _placed.find(r =>
          Math.abs(r.x - it.x) < HALF_W * 2 &&
          Math.abs(r.y - ly) < LABEL_H + GAP);
        if (!hit) break;
        d += LABEL_H + GAP;
      }

      // keep the tag on screen: slide it sideways and stretch the stem
      let tx = 0;
      const half = (it.tag.offsetWidth || 70) / 2 + 6;
      if (it.x + half > w - 4) tx = (w - 4 - half) - it.x;
      else if (it.x - half < 4) tx = (4 + half) - it.x;

      it.el.style.setProperty('--d', d.toFixed(0) + 'px');
      it.el.style.setProperty('--tx', tx.toFixed(1) + 'px');
      it.el.style.opacity = '1';
      it.el.style.transform =
        'translate(-50%,-50%) translate(' + it.x.toFixed(1) + 'px,' + it.y.toFixed(1) + 'px)';
      it.el.style.zIndex = String(1000 - Math.round(it.depth * 100));
      _placed.push({ x: it.x + tx, y: it.y - 13 - d - LABEL_H });
    }
  }

  /* ── main loop ─────────────────────────────────────────── */
  let framesDrawn = 0;
  function loop() {
    cafe.update();
    updateHotspots();
    framesDrawn++;
    if (framesDrawn === 3) loader.classList.add('is-gone');
    requestAnimationFrame(loop);
  }

  /* the room is up as soon as the first frames are drawn —
     fonts may still be swapping in, they don't gate the scene */
  let booted = false;
  function boot() {
    if (booted) return;
    booted = true;
    onScroll(); markNav();
    loop();
    setTimeout(() => loader.classList.add('is-gone'), 2200);
  }
  if (document.fonts && document.fonts.ready) {
    document.fonts.ready.then(() => setTimeout(boot, 120));
    setTimeout(boot, 700); // fallback
  } else {
    setTimeout(boot, 200);
  }

  /* re-project on resize */
  window.addEventListener('resize', () => { cafe.resize(); onScroll(); });
})();
