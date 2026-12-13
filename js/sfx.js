/* ============================================================
   sfx.js — 全部音效都用 WebAudio 现场合成，不依赖任何音频文件
   window.Sfx.play(name)   播放一个音效；名字不认识就安静地跳过
   window.Sfx.unlock()     在用户手势里解锁音频（浏览器自动播放策略）
   ============================================================ */
(function () {
  'use strict';

  const AC = window.AudioContext || window.webkitAudioContext;
  let ctx = null, master = null, noiseBuf = null;
  let muted = false;
  const lastAt = Object.create(null);   // 同名音效限流，别一帧里叠十几声
  let lastQueued = 0;                   // 音频还没解锁时，最多排队一声

  function ensure() {
    if (ctx || !AC) return ctx;
    try {
      ctx = new AC();
      const comp = ctx.createDynamicsCompressor();
      comp.threshold.value = -16; comp.knee.value = 18; comp.ratio.value = 5;
      comp.attack.value = 0.004; comp.release.value = 0.18;
      master = ctx.createGain();
      master.gain.value = muted ? 0 : 0.85;
      master.connect(comp); comp.connect(ctx.destination);
      // 两秒白噪声：纸响 / 沙沙 / 电机声都从它滤出来
      const len = Math.floor(ctx.sampleRate * 2);
      noiseBuf = ctx.createBuffer(1, len, ctx.sampleRate);
      const d = noiseBuf.getChannelData(0);
      for (let i = 0; i < len; i++) d[i] = Math.random() * 2 - 1;
    } catch (err) { ctx = null; }
    return ctx;
  }

  function wake() {
    if (ctx && ctx.state === 'suspended') { try { ctx.resume(); } catch (err) { /* 忽略 */ } }
  }

  /* 一个带音高滑动 + 音量包络的振荡器 */
  function tone(o) {
    const t0 = ctx.currentTime + (o.t || 0);
    const dur = o.dur || 0.2;
    const osc = ctx.createOscillator();
    osc.type = o.type || 'sine';
    osc.frequency.setValueAtTime(o.f, t0);
    if (o.f2) osc.frequency.exponentialRampToValueAtTime(Math.max(20, o.f2), t0 + dur);
    if (o.vib) {                                   // 颤音：兔小姐的 boing
      const lfo = ctx.createOscillator(), lg = ctx.createGain();
      lfo.frequency.value = o.vibF || 9; lg.gain.value = o.vib;
      lfo.connect(lg); lg.connect(osc.frequency);
      lfo.start(t0); lfo.stop(t0 + dur + 0.05);
    }
    const g = ctx.createGain();
    const a = o.attack == null ? 0.006 : o.attack;
    const v = o.vol == null ? 0.2 : o.vol;
    g.gain.setValueAtTime(0.0001, t0);
    g.gain.exponentialRampToValueAtTime(v, t0 + a);
    g.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
    let node = osc;
    if (o.lp) {
      const f = ctx.createBiquadFilter();
      f.type = 'lowpass'; f.frequency.value = o.lp;
      osc.connect(f); node = f;
    }
    node.connect(g); g.connect(master);
    osc.start(t0); osc.stop(t0 + dur + 0.03);
  }

  /* 一段滤过的白噪声 */
  function noise(o) {
    const t0 = ctx.currentTime + (o.t || 0);
    const dur = o.dur || 0.2;
    const src = ctx.createBufferSource();
    src.buffer = noiseBuf; src.loop = true;
    const f = ctx.createBiquadFilter();
    f.type = o.type || 'bandpass';
    f.frequency.setValueAtTime(o.f || 2000, t0);
    if (o.f2) f.frequency.exponentialRampToValueAtTime(o.f2, t0 + dur);
    f.Q.value = o.q == null ? 1 : o.q;
    const g = ctx.createGain();
    const a = o.attack == null ? 0.004 : o.attack;
    const v = o.vol == null ? 0.2 : o.vol;
    g.gain.setValueAtTime(0.0001, t0);
    g.gain.exponentialRampToValueAtTime(v, t0 + a);
    g.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
    src.connect(f); f.connect(g); g.connect(master);
    src.start(t0, Math.random() * 1.5); src.stop(t0 + dur + 0.03);
  }

  /* ── 音效库：每个可交互的东西都有自己的声音 ───────────────── */
  const BANK = {
    /* 界面 */
    tap() { tone({ f: 720, f2: 520, dur: 0.07, vol: 0.12, type: 'triangle' }); },
    pop() {                                     // 气泡冒出来
      tone({ f: 480, f2: 980, dur: 0.09, vol: 0.2 });
      noise({ f: 2600, dur: 0.04, vol: 0.05, q: 2 });
    },
    tick() {                                    // 工具条小按钮
      noise({ type: 'highpass', f: 5200, dur: 0.03, vol: 0.07 });
      tone({ f: 1500, f2: 1100, dur: 0.04, vol: 0.06 });
    },
    tab() {                                     // 底部标签切换
      tone({ f: 620, dur: 0.09, vol: 0.13, type: 'triangle' });
      tone({ f: 930, dur: 0.12, vol: 0.1, t: 0.05 });
    },
    mode() { tone({ f: 440, f2: 660, dur: 0.16, vol: 0.13, type: 'triangle' }); },
    open() {                                    // 卡片展开
      noise({ f: 700, f2: 3200, dur: 0.26, vol: 0.09, q: 0.8, attack: 0.05 });
      tone({ f: 392, f2: 587, dur: 0.22, vol: 0.1, t: 0.03 });
    },
    close() {
      noise({ f: 3000, f2: 600, dur: 0.22, vol: 0.08, q: 0.8, attack: 0.02 });
      tone({ f: 520, f2: 330, dur: 0.18, vol: 0.09 });
    },
    back() {                                    // 返回房间
      tone({ f: 587, dur: 0.1, vol: 0.12, type: 'triangle' });
      tone({ f: 392, dur: 0.14, vol: 0.11, t: 0.08, type: 'triangle' });
    },
    enter() {                                   // 进门：门铃 + 一小段暖和弦
      tone({ f: 1318.5, dur: 1.1, vol: 0.16 });
      tone({ f: 1975.5, dur: 0.9, vol: 0.09 });
      tone({ f: 1046.5, dur: 1.2, vol: 0.12, t: 0.16 });
      tone({ f: 1318.5, dur: 1.3, vol: 0.12, t: 0.32 });
      tone({ f: 1568, dur: 1.5, vol: 0.13, t: 0.48 });
      tone({ f: 261.6, dur: 1.6, vol: 0.12, type: 'triangle', t: 0.05 });
    },
    night() {                                   // 夜间模式
      tone({ f: 196, dur: 0.5, vol: 0.14, type: 'triangle' });
      tone({ f: 293.7, dur: 0.6, vol: 0.1, t: 0.08 });
    },
    zoom() { tone({ f: 900, f2: 1200, dur: 0.05, vol: 0.05, type: 'triangle' }); },
    sparkle() {                                 // ✨ 撒星星
      const notes = [1568, 2093, 2637, 3136, 2349];
      for (let i = 0; i < 9; i++) {
        const f = notes[(Math.random() * notes.length) | 0];
        tone({ f, dur: 0.5 + Math.random() * 0.4, vol: 0.05 + Math.random() * 0.04, t: i * 0.07 + Math.random() * 0.05 });
      }
      noise({ type: 'highpass', f: 6000, dur: 0.9, vol: 0.025, attack: 0.2 });
    },
    pin() {                                     // 留言贴上去
      noise({ type: 'highpass', f: 3000, dur: 0.04, vol: 0.1 });
      tone({ f: 880, f2: 660, dur: 0.12, vol: 0.12, type: 'triangle' });
      tone({ f: 1320, dur: 0.25, vol: 0.07, t: 0.08 });
    },
    type() {                                    // 信：一个字一个字写出来
      noise({ type: 'highpass', f: 3800, dur: 0.022, vol: 0.05 });
      tone({ f: 240 + Math.random() * 60, dur: 0.03, vol: 0.05, type: 'triangle' });
    },

    /* 房间里的物件 */
    merch() {                                   // 谷子：软软的一声「嗯」+ 绒布摩擦
      tone({ f: 340, f2: 430, dur: 0.2, vol: 0.16, type: 'triangle', lp: 1400, attack: 0.03 });
      tone({ f: 430, f2: 380, dur: 0.18, vol: 0.12, type: 'triangle', lp: 1400, t: 0.2, attack: 0.02 });
      noise({ f: 1800, dur: 0.32, vol: 0.06, q: 0.6, attack: 0.08 });
    },
    bear() {                                    // 熊店长：低低的一声「噢——」
      tone({ f: 210, f2: 150, dur: 0.34, vol: 0.2, type: 'sawtooth', lp: 700, attack: 0.04 });
      tone({ f: 105, f2: 80, dur: 0.34, vol: 0.14, type: 'triangle', attack: 0.04 });
      noise({ f: 500, dur: 0.2, vol: 0.04, q: 0.5, attack: 0.05 });
    },
    rabbit() {                                  // 兔小姐：蹦一下「boing」
      tone({ f: 300, f2: 920, dur: 0.32, vol: 0.16, vib: 26, vibF: 22, attack: 0.01 });
      tone({ f: 600, f2: 1500, dur: 0.2, vol: 0.06, t: 0.02 });
    },
    coco() {                                    // 椰子宝宝：吱吱两声
      tone({ f: 980, f2: 1480, dur: 0.09, vol: 0.13, type: 'triangle' });
      tone({ f: 1180, f2: 1720, dur: 0.1, vol: 0.12, type: 'triangle', t: 0.12 });
    },
    wish() {                                    // 蛋糕：一串小铃
      [1046.5, 1318.5, 1568, 2093].forEach((f, i) => {
        tone({ f, dur: 0.9, vol: 0.12, t: i * 0.09 });
        tone({ f: f * 2.01, dur: 0.4, vol: 0.04, t: i * 0.09 });
      });
    },
    chime() {                                   // 愿望写到牌子上
      tone({ f: 1568, dur: 0.7, vol: 0.13 });
      tone({ f: 2349, dur: 0.9, vol: 0.1, t: 0.1 });
      tone({ f: 3136, dur: 0.6, vol: 0.05, t: 0.1 });
    },
    coffee() {                                  // 咖啡：杯碟叮一声 + 倒水
      tone({ f: 2350, dur: 0.5, vol: 0.1 });
      tone({ f: 3520, dur: 0.3, vol: 0.05 });
      tone({ f: 1960, dur: 0.45, vol: 0.08, t: 0.06 });
      noise({ f: 900, f2: 1800, dur: 0.9, vol: 0.07, q: 1.4, attack: 0.15, t: 0.35 });
    },
    card() {                                    // 小卡：纸片翻动
      noise({ f: 3200, f2: 5200, dur: 0.28, vol: 0.09, q: 0.7, attack: 0.06 });
      noise({ f: 2200, dur: 0.12, vol: 0.05, q: 1, t: 0.24 });
    },
    film() {                                    // 回忆录：片盘转起来
      noise({ f: 1400, f2: 3400, dur: 0.36, vol: 0.09, q: 0.9, attack: 0.05 });
      tone({ f: 180, f2: 120, dur: 0.2, vol: 0.05, type: 'triangle' });
    },
    slide() {                                   // 卷轴拉开一张
      noise({ f: 1600, f2: 3600, dur: 0.26, vol: 0.08, q: 0.9, attack: 0.04 });
    },
    letter() {                                  // 信：纸从信封里抽出来
      noise({ f: 2400, f2: 4600, dur: 0.5, vol: 0.08, q: 0.7, attack: 0.1 });
      tone({ f: 660, f2: 880, dur: 0.3, vol: 0.07, type: 'triangle', t: 0.3 });
    },
    polaroid() {                                // 拍立得：机身咔哒
      noise({ type: 'highpass', f: 3000, dur: 0.05, vol: 0.12 });
      tone({ f: 220, f2: 140, dur: 0.08, vol: 0.12, type: 'square', lp: 900 });
    },

    /* 扭蛋机 */
    gacha() {                                   // 摇手柄：棘轮咔咔咔
      for (let i = 0; i < 9; i++) {
        noise({ type: 'highpass', f: 2600, dur: 0.03, vol: 0.09, t: i * 0.055 });
        tone({ f: 320, f2: 240, dur: 0.035, vol: 0.07, type: 'square', lp: 1200, t: i * 0.055 });
      }
    },
    capOut() {                                  // 胶囊从肚口钻出来
      tone({ f: 520, f2: 1100, dur: 0.12, vol: 0.16 });
      noise({ f: 1800, dur: 0.06, vol: 0.07, q: 1.5 });
    },
    roll() {                                    // 沿着弹道滚：塑料壳磕金属轨
      for (let i = 0; i < 12; i++) {
        const t = i * 0.19 + Math.random() * 0.05;
        tone({ f: 900 + Math.random() * 500, f2: 700, dur: 0.045, vol: 0.05 + Math.random() * 0.03, type: 'triangle', t });
        noise({ f: 2400, dur: 0.03, vol: 0.035, q: 2, t });
      }
      noise({ f: 900, f2: 1500, dur: 2.3, vol: 0.03, q: 0.7, attack: 0.2 });
    },
    drop() {                                    // 掉进空档，弹两下
      tone({ f: 190, f2: 90, dur: 0.14, vol: 0.2, type: 'triangle' });
      noise({ f: 1200, dur: 0.05, vol: 0.08, q: 1 });
      tone({ f: 210, f2: 110, dur: 0.1, vol: 0.12, type: 'triangle', t: 0.24 });
      tone({ f: 230, f2: 130, dur: 0.08, vol: 0.07, type: 'triangle', t: 0.42 });
    },
    grab() {                                    // 蹲下来拿到手里
      noise({ f: 500, f2: 1500, dur: 0.22, vol: 0.07, q: 0.8, attack: 0.08 });
      tone({ f: 300, f2: 420, dur: 0.14, vol: 0.1, type: 'triangle', t: 0.2 });
    },
    crack() {                                   // 胶囊掀开
      noise({ type: 'highpass', f: 2800, dur: 0.06, vol: 0.14 });
      tone({ f: 1200, f2: 700, dur: 0.07, vol: 0.12, type: 'triangle' });
      tone({ f: 700, f2: 1300, dur: 0.12, vol: 0.1, t: 0.07 });
    },
    slip() {                                    // 纸条冒出来
      noise({ f: 3000, f2: 5200, dur: 0.3, vol: 0.08, q: 0.8, attack: 0.08 });
      tone({ f: 880, dur: 0.4, vol: 0.08, t: 0.12 });
      tone({ f: 1318.5, dur: 0.5, vol: 0.08, t: 0.2 });
    },

    /* 拍立得 */
    shutter() {
      noise({ type: 'highpass', f: 3200, dur: 0.04, vol: 0.16 });
      tone({ f: 260, f2: 150, dur: 0.06, vol: 0.14, type: 'square', lp: 1100 });
      noise({ type: 'highpass', f: 2200, dur: 0.05, vol: 0.1, t: 0.09 });
      tone({ f: 200, f2: 120, dur: 0.07, vol: 0.1, type: 'square', lp: 900, t: 0.09 });
    },
    eject() {                                   // 电机嗡嗡 + 相纸滑出来
      tone({ f: 150, f2: 132, dur: 0.85, vol: 0.07, type: 'sawtooth', lp: 600, attack: 0.05 });
      noise({ f: 1100, f2: 1700, dur: 0.85, vol: 0.06, q: 1.2, attack: 0.05 });
      noise({ f: 3400, dur: 0.08, vol: 0.08, q: 1, t: 0.86 });
    },

    /* 小卡撕拉 */
    rustle() { noise({ f: 3600 + Math.random() * 1200, dur: 0.07, vol: 0.05, q: 0.8, attack: 0.02 }); },
    rip() {
      for (let i = 0; i < 7; i++) noise({ f: 2800 + Math.random() * 2400, dur: 0.05, vol: 0.1, q: 0.9, t: i * 0.035 });
      tone({ f: 523, dur: 0.5, vol: 0.1, t: 0.26 });
      tone({ f: 784, dur: 0.6, vol: 0.1, t: 0.34 });
    },
    stick() {
      noise({ f: 1800, f2: 900, dur: 0.16, vol: 0.07, q: 1 });
      tone({ f: 400, f2: 300, dur: 0.1, vol: 0.08, type: 'triangle' });
    },
  };

  function play(name, gap) {
    if (muted || !AC) return;
    const fn = BANK[name];
    if (!fn) return;
    const now = performance.now();
    if (lastAt[name] && now - lastAt[name] < (gap == null ? 45 : gap)) return;   // 同名限流
    if (!ensure()) return;
    if (ctx.state !== 'running') {
      wake();
      if (ctx.state !== 'running' && now - lastQueued < 150) return;            // 还没解锁，别攒一堆
      lastQueued = now;
    }
    lastAt[name] = now;
    try { fn(); } catch (err) { /* 音效出错不能影响交互 */ }
  }

  window.Sfx = {
    play,
    unlock() { if (ensure()) wake(); },
    get state() { return ctx ? ctx.state : 'none'; },
    get muted() { return muted; },
    setMuted(v) {
      muted = !!v;
      if (master) master.gain.value = muted ? 0 : 0.85;
    },
    names: Object.keys(BANK),
  };

  // 任何一次点按 / 按键都顺手解锁音频
  ['pointerdown', 'keydown', 'touchstart'].forEach(ev =>
    window.addEventListener(ev, () => { if (ensure()) wake(); }, { capture: true, passive: true }));
})();
