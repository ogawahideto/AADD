'use strict';
/* ───────── 水の計算（1次元の浅水流）。左=西=ロックポート、右=東=ミシガン湖 ───────── */
const N = 200, DX = 0.5, G = 66;
const GATE = 14, DAM0 = 121, DAM1 = 127, MOUTH = 180;   // 列の番号
const DEEP = -9, SILL_MIN = 2.2, SILL_GOOD = 5.6, DIG_TIME = 80;
const U_FAST = 4.5;           // これより速いと船が進めない
const clamp = (v, a, b) => v < a ? a : v > b ? b : v;
const lerp = (a, b, t) => a + (b - a) * t;
const smooth = t => { t = clamp(t, 0, 1); return t * t * (3 - 2 * t); };

function surface(x) {          // もとの地面
  if (x < 7) return -11;
  if (x < 63.5) return 1.6 + 2.6 * Math.exp(-((x - 44) ** 2) / 260) + 0.14 * Math.sin(x * 0.5) + 0.05 * Math.sin(x * 1.3);
  if (x < 90) return -5;
  return -8.2;
}
const rockTop = x => x < 33 ? 0.6 + 0.12 * Math.sin(x * 0.4) : lerp(0.6, -12, smooth((x - 33) / 11));

class Sim {
  constructor(jit = [0, 0, 0]) {
    this.b = new Float64Array(N); this.h = new Float64Array(N); this.c = new Float64Array(N);
    this.u = new Float64Array(N + 1); this.q = new Float64Array(N + 1);
    for (let i = 0; i < N; i++) { const x = (i + .5) * DX; this.b[i] = surface(x); if (i >= DAM1) this.h[i] = Math.max(0, -this.b[i]); }
    this.gate = 0; this.cur = -1; this.op = false; this.t = 0;
    this.storms = [{ t: 20 + jit[0], d: 6, q: 66 }, { t: 45 + jit[1], d: 6.5, q: 84 }, { t: 71 + jit[2], d: 7.5, q: 102 }];
    this.boats = [{ t: 2.5 }, { t: 28 }, { t: 53.5 }].map(s => ({ ...s, x: 101, st: 0 }));   // 0待ち 1航行 2通過 3あきらめ
    this.sew = 0; this.leak = 0; this.end = 85; this.rain = 0; this.out = 0;
  }
  sill() { let m = -99; for (let i = GATE; i < DAM0; i++) if (this.b[i] > m) { m = this.b[i]; this.si = i; } return -m; }
  step(dt) {
    const { b, h, c, u, q } = this;
    let rain = 0;
    if (this.op) {
      this.t += dt;
      for (const s of this.storms) { const k = (this.t - s.t) / s.d; if (k > 0 && k < 1) rain = s.q * Math.min(1, k * 5, (1 - k) * 4); }
    }
    this.rain = rain;
    // 下水と雨水が街の川へ入る
    const sq = 5, i0 = 134, i1 = 168, n = i1 - i0;
    for (let i = i0; i < i1; i++) {
      const add = (sq + 2 + rain) * dt / (n * DX), mass = (sq + rain * .55) * dt / (n * DX);
      c[i] = (c[i] * h[i] + mass) / (h[i] + add); h[i] += add;
    }
    const count = this.op && this.t > 4;      // 注水の揺れがおさまってから数える
    if (count) this.sew +=(sq + rain * .55) * dt;
    // 流速
    for (let i = GATE + 1; i < N; i++) {
      const e0 = b[i - 1] + h[i - 1], e1 = b[i] + h[i], hf = Math.max(e0, e1) - Math.max(b[i - 1], b[i]);
      if (hf < 0.02) { u[i] = 0; q[i] = 0; continue; }
      let v = u[i] - dt * G * (e1 - e0) / DX;
      v /= 1 + dt * Sim.FR * Math.abs(v) / Math.pow(hf, 1.33) + dt * 0.12;
      v = clamp(v, -26, 26); u[i] = v;
      let f = v * hf;
      const d = f > 0 ? i - 1 : i;
      f = clamp(f, -h[d] * DX / dt * .45, h[d] * DX / dt * .45);
      q[i] = f;
    }
    // 細かいさざ波を粘りで消す（水面がギザギザになるのを防ぐ）
    for (let i = GATE + 1, p = u[GATE + 1]; i < N - 1; i++) {
      const w = u[i]; if (q[i] && q[i - 1] && q[i + 1]) u[i] += .22 * (p - 2 * w + u[i + 1]); p = w;
    }
    const hg = h[GATE];
    q[GATE] = -Math.min(this.gate * Sim.CD * hg * Math.sqrt(2 * G * hg), hg * DX / dt * .45);
    this.out = lerp(this.out, -q[GATE], .02);
    // 水と汚れを運ぶ
    const m = this.m || (this.m = new Float64Array(N));
    for (let i = GATE; i < N; i++) m[i] = c[i] * h[i];
    for (let i = GATE; i < N; i++) {
      const f = q[i]; if (!f) continue;
      const src = f > 0 ? i - 1 : i, mf = f * c[src] * dt / DX;
      h[i] += f * dt / DX; m[i] += mf;
      if (i > GATE) { h[i - 1] -= f * dt / DX; m[i - 1] -= mf; }
      if (i === MOUTH && count)this.leak = Math.max(0, this.leak + mf * DX);
    }
    for (let i = GATE; i < N; i++) { if (h[i] < 1e-6) h[i] = 0; c[i] = h[i] > 1e-4 ? clamp(m[i] / h[i], 0, 1) : 0; }
    // 湖: 水位は一定、汚れは少しずつ薄まる
    for (let i = MOUTH; i < N; i++) c[i] *= 1 - dt * .16;
    for (let i = MOUTH + 1; i < N; i++) { const d = (c[i - 1] - c[i]) * Math.min(.4, dt * 9); c[i] += d; c[i - 1] -= d; }
    h[N - 1] = -b[N - 1]; h[N - 2] = -b[N - 2];
    let s = 0; for (let i = 168; i < 178; i++) s += u[i]; this.cur = -s / 10;    // 西向きを正
    if (this.op) this.runBoats(dt);
  }
  runBoats(dt) {
    for (const s of this.boats) {
      if (s.st === 0 && this.t > s.t) { s.st = 1; }
      if (s.st !== 1) continue;
      s.stop = this.cur > Sim.UF;
      if (!s.stop) s.x -= dt * 3.6;
      if (s.x < 66) s.st = 2; else if (this.t > s.t + 16.5) s.st = 3;
    }
  }
  kept() { return this.sew > 0 ? clamp(1 - this.leak / this.sew, 0, 1) : 1; }
  passed() { return this.boats.filter(s => s.st === 2).length; }
  score() { return Math.round(70 * clamp((this.kept() - .55) / .37, 0, 1) + 10 * this.passed()); }
  rainIn() { for (const s of this.storms) if (this.t < s.t + s.d) return Math.max(0, s.t - this.t); return 99; }
}

Sim.FR = .08; Sim.CD = .36; Sim.UF = U_FAST;     // 底の摩擦、水門の大きさ、船が進める速さの上限

/* ───────── ことば ───────── */
const T = {
  ja: {
    back: '‹ 一覧', info: '史実', title: '川を逆さに流せ', start: '掘りはじめる',
    lead: '1890年代のシカゴ。<br>下水は川から湖へ流れ、<br>街はその湖の水を飲んでいる。<br>西へ水路を掘り、川の向きを変えよう。',
    sill: 'いちばん浅い所の深さ', tick1: '水が通る', tick2: '嵐にも強い', time: '訴えられるまで', breach: '土手を切って、水を入れる',
    zfast: '船が止まる', zok: '湖から西へ', zbad: '湖へ逆もどり', gopen: '← 開ける', gshut: '閉める',
    kept: '湖を守った', ships: '船', storm: '嵐', again: 'もう一度', info2: '史実を読む',
    dig1: '地面をなぞって、<br>点線（湖の水面）より深く掘る', dig2: '岩だ。なぞると爆薬が並ぶ', dig3: '赤い印が、いちばん浅い所。<br>流れる水の量はここで決まる',
    dig4: '水は通る。<br>もっと深ければ嵐にも耐える', dig5: '十分な深さ！ 土手を切ろう', digEnd: '時間切れ。<br>いまの深さで土手を切ろう',
    fill: '1900年1月2日、水が水路へ流れこむ', op1: '1月17日、水門を開く日。<br>下の輪を左へ引き、針を緑に保とう', op2: '船が来た。<br>針が赤に入ると、船は進めない',
    st1: '嵐が来る！ 雨が降る前に、<br>水門を大きく開けておこう', st2: 'また嵐。水門は効くまで数秒かかる。<br>早めに開けよう', st3: '最大の嵐！<br>早く、大きく開けよう',
    rain: '大雨。下水があふれて川へ', calm: '雨が上がった。<br>水門を絞って、次の船を通そう', calmEnd: '嵐を越えた',
    shipStop: '流れが速すぎて船が進めない。<br>少し閉めよう', back2: '汚れた水が湖へ向かっている。<br>もっと開けて！',
    chi: 'シカゴ川', lake: 'ミシガン湖', lock: '水門', level: '湖の水面', here: '最も浅い',
    r3: '川は逆さに流れ、湖は澄んだ', r2: '向きは変わった。嵐にはもう一歩', r1: '川はまだ、湖へもどりたがっている',
    rk: '湖を守った割合', rb: '通れた船', rd: '水路の深さ', rp: '点', best: '最高',
    aSill: '次は赤い印を追って、全体を同じ深さに掘ろう。1か所でも浅いと、そこで流れが細る。', aStorm: '雲が見えたら、雨が降る前に水門を大きく開けてみよう。水門の効き目が街に届くまで数秒かかる。',
    aShip: '船がいる間は水門を少し絞り、針を緑へもどそう。', aWon: '湖より低い溝を1本通しただけで、川は自分の重さで向きを変えた。',
    why: '湖の水面より低い水路を西の低地まで掘れば、水は低いほうへ流れる。シカゴは飲み水を守るため、地形のほうを変えた。',
    ai: 'このアプリは、AI（Claude）が調べて作りました。', low: 'ー', depth: v => v <= 0 ? 'まだ湖より高い' : v < SILL_MIN ? 'もう少し' : v < SILL_GOOD ? '水が通る' : '嵐にも強い',
    about: `<h2>1900年1月2日、<br>何が起きたか</h2>
<p>シカゴの衛生区の理事たちが、凍える朝、予告なしに仮の土手を切り、シカゴ川の水を新しい水路へ入れた。下流のミズーリ州側から差し止めを求められる前に、水を流してしまおうとしたとされる。</p>
<p>西の端にあるロックポートの水門が開き、水が全面的に流れだしたのは1月17日。こうして、湖へ注いでいた川の流れは逆になった。</p>
<h3>なぜ必要だったか</h3><p>下水は川からミシガン湖へ入り、街はその湖から飲み水を取っていた。1871年にも古い運河を深くして川を逆に流したが、ひと季節しか続かなかった。</p>
<h3>どう掘ったか</h3><p>水路の長さは約28マイル（約45km）。終わりの約15マイルは岩盤で、ダイナマイトも使われた。レールの上を動く蒸気ショベルの使い方は、のちのパナマ運河にも受け継がれた。</p>
<h3>下流の街は</h3><p>下水は消えず、下流へ向かった。ミズーリ州はイリノイ州を訴えたが、連邦最高裁は1906年、被害の証明が足りないとして退けた。流す前の下水をきれいにする処理場が、シカゴ側にでき始めたのは1920年代のことだ。</p>
<h3>いまも「嵐の前に開ける」</h3><p>現在の管理者は、嵐の予報が出ると、ロックポートからの放流を増やして水位を下げておく。船のための深さは残す。極端な大雨では、いまも水を湖へ逃がすことがある。</p>
<h3>史実とのちがい</h3><ul>
<li>何年もかかった工事を80秒ほどに縮めた。「訴えられるまで」の時計は演出。</li>
<li>断面図の縦は大きく引きのばしてある。深さ、流れの速さ、嵐の強さは遊びのための値で、実測値ではない。</li>
<li>1月2日の注水と17日の水門の開放を、続けて起きたように見せている。</li>
<li>3回の嵐と3隻の船は創作。嵐の前に水位を下げる操作は現在の運用を参考にしたもので、1900年の記録ではない。</li>
<li>湖の水がすぐ澄むのも誇張。水路の幅や深さは資料によって数字が違うため、ここには書いていない。</li></ul>`
  },
  en: {
    back: '‹ All apps', info: 'History', title: 'Reverse the River', start: 'Start digging',
    lead: 'Chicago, 1890s. Sewage runs down the river into the lake, and the whole city drinks from that lake. Dig a canal west and turn the river around.',
    sill: 'Depth at the shallowest spot', tick1: 'water gets through', tick2: 'storm-ready', time: 'Until they sue', breach: 'Break the dam, let the water in',
    zfast: 'Ships stop', zok: 'Away from lake', zbad: 'Back to lake', gopen: '← Open', gshut: 'Shut',
    kept: 'Lake saved', ships: 'Ships', storm: 'Storms', again: 'Play again', info2: 'The history',
    dig1: 'Drag through the ground. Dig below the dotted line, the lake’s level', dig2: 'Rock! Drag across it to lay dynamite', dig3: 'The red marker is the shallowest spot. It limits the whole flow',
    dig4: 'Water will get through. Deeper will hold up in storms', dig5: 'Deep enough! Break the dam', digEnd: 'Time’s up. Break the dam at this depth',
    fill: 'January 2, 1900: water pours into the canal', op1: 'January 17: open the gate. Pull the wheel left and keep the needle in the green', op2: 'A ship! It can’t move if the needle is in the red',
    st1: 'Storm coming! Open the gate wide before the rain, to lower the water', st2: 'Another storm. The gate takes seconds to act, so open early', st3: 'The biggest storm! Open early, open wide',
    rain: 'Downpour. Sewers are spilling into the river', calm: 'The rain has stopped. Ease the gate for the next ship', calmEnd: 'You rode out the storm',
    shipStop: 'The current is too fast for the ship. Close the gate a little', back2: 'Dirty water is heading for the lake. Open up!',
    chi: 'Chicago River', lake: 'Lake Michigan', lock: 'Gate', level: 'Lake level', here: 'Shallowest',
    r3: 'The river runs backward, and the lake runs clear', r2: 'The river turned, but the storms got some back', r1: 'The river still wants to go back to the lake',
    rk: 'Sewage kept out', rb: 'Ships through', rd: 'Canal depth', rp: 'pts', best: 'Best',
    aSill: 'Next time, chase the red marker and dig every part equally deep. One shallow spot chokes the whole canal.', aStorm: 'When you see the cloud, open the gate wide before the rain falls. It takes a few seconds for the city to feel it.',
    aShip: 'While a ship is in the river, ease the gate until the needle is back in the green.', aWon: 'One trench cut lower than the lake, and the river turned around under its own weight.',
    why: 'Cut a channel lower than the lake, all the way to low ground in the west, and the water runs that way. To protect its drinking water, Chicago changed the lie of the land.',
    ai: 'Researched and made by an AI (Claude).', depth: v => v <= 0 ? 'still above the lake' : v < SILL_MIN ? 'a little more' : v < SILL_GOOD ? 'water gets through' : 'storm-ready',
    about: `<h2>What happened on January 2, 1900</h2>
<p>On a freezing morning, without notice, trustees of Chicago’s Sanitary District had a temporary dam broken and let the Chicago River into their new canal. They are said to have hurried because they feared a court order sought by Missouri, downstream.</p>
<p>The full flow came on January 17, when the works at Lockport, at the western end, were opened. The river that had emptied into the lake now ran away from it.</p>
<h3>Why it was needed</h3><p>Sewage went down the river into Lake Michigan, and the city took its drinking water from the same lake. In 1871 an older canal had been deepened to turn the river, but that lasted only one season.</p>
<h3>How it was dug</h3><p>The canal was about 28 miles (45 km) long. The last 15 miles or so were rock, and dynamite was used there. Its way of working with steam shovels on rails was later taken up at the Panama Canal.</p>
<h3>And the towns downstream?</h3><p>The sewage did not vanish. It went downstream. Missouri sued Illinois, but in 1906 the U.S. Supreme Court dismissed the case because the harm had not been proved. Only in the 1920s did the Chicago side begin building plants to treat its sewage before releasing it.</p>
<h3>Still opening the gate before the storm</h3><p>When a storm is forecast, today’s operators release more water at Lockport to lower the waterway in advance, while leaving enough depth for boats. In extreme rain, water is still sometimes let out into the lake.</p>
<h3>Where this game differs</h3><ul>
<li>Years of work are squeezed into about 80 seconds. The “until they sue” clock is a dramatic device.</li>
<li>The cross-section is stretched vertically. Depths, current speeds and storm sizes are game values, not measurements.</li>
<li>Filling the canal on January 2 and opening the gate on January 17 are shown back to back.</li>
<li>The three storms and three ships are invented. Lowering the water before a storm is based on present-day practice, not on records from 1900.</li>
<li>The lake clears far too quickly here. Sources disagree on the canal’s width and depth, so we give no figures.</li></ul>`
  }
};
let lang = (navigator.language || 'en').toLowerCase().startsWith('ja') ? 'ja' : 'en';
const $ = id => document.getElementById(id);
const tr = k => T[lang][k];

/* ───────── 音 ───────── */
const A = {
  on: true, ctx: null,
  init() {
    if (this.ctx) { this.ctx.resume(); return; }
    const C = window.AudioContext || window.webkitAudioContext; if (!C) return;
    const a = this.ctx = new C(); this.out = a.createGain(); this.out.gain.value = this.on ? .7 : 0; this.out.connect(a.destination);
    const n = this.noise = a.createBuffer(1, a.sampleRate * 2, a.sampleRate), d = n.getChannelData(0);
    for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
    const loop = (type, f, q) => { const s = a.createBufferSource(), b = a.createBiquadFilter(), g = a.createGain(); s.buffer = n; s.loop = true; b.type = type; b.frequency.value = f; b.Q.value = q; g.gain.value = 0; s.connect(b).connect(g).connect(this.out); s.start(); return { b, g }; };
    this.water = loop('bandpass', 400, .6); this.rain = loop('highpass', 3000, .3); this.digN = loop('lowpass', 260, 2);
  },
  set(l, v, f) { if (!this.ctx) return; const t = this.ctx.currentTime; l.g.gain.setTargetAtTime(v, t, .12); if (f) l.b.frequency.setTargetAtTime(f, t, .15); },
  burst(f, d, v) { if (!this.ctx) return; const a = this.ctx, t = a.currentTime, s = a.createBufferSource(), b = a.createBiquadFilter(), g = a.createGain(); s.buffer = this.noise; b.type = 'lowpass'; b.frequency.setValueAtTime(f, t); b.frequency.exponentialRampToValueAtTime(50, t + d); g.gain.setValueAtTime(v, t); g.gain.exponentialRampToValueAtTime(.001, t + d); s.connect(b).connect(g).connect(this.out); s.start(t, Math.random()); s.stop(t + d); },
  tone(f, d, v, w = 0, type = 'triangle') { if (!this.ctx) return; const a = this.ctx, t = a.currentTime + w, o = a.createOscillator(), g = a.createGain(); o.type = type; o.frequency.value = f; g.gain.setValueAtTime(0.0001, t); g.gain.linearRampToValueAtTime(v, t + .04); g.gain.setValueAtTime(v, t + d * .6); g.gain.exponentialRampToValueAtTime(.001, t + d); o.connect(g).connect(this.out); o.start(t); o.stop(t + d); },
  horn() { this.tone(147, 1, .13, 0, 'sawtooth'); this.tone(185, 1, .1, 0, 'sawtooth'); },
  mute(m) { this.on = !m; if (this.ctx) this.out.gain.value = m ? 0 : .7; }
};

/* ───────── ゲームの進行 ───────── */
const calm = matchMedia('(prefers-reduced-motion: reduce)').matches;
const cv = $('cv'), ctx = cv.getContext('2d');
let W = 0, H = 0, dpr = 1, sim, phase = 'intro', gt = 0, digT = 0, dug = 0, blasted = 0, charges = [], parts = [], flow = [], shake = 0;
let ptr = { on: false, x: 40, y: 3 }, keys = {}, breachT = 0, fillT = 0, gateGoal = 0, cam = { l: 0, r: 100 }, signKey = '', holdSign = 0, glass = 1, lastSt = [], best = 0;
try { best = +localStorage.getItem('aadd-0102-best') || 0; } catch (e) { /* 保存できない環境でも遊べる */ }
const game = window.__game = { done: false, won: false, phase, sill: 0, current: 0, gate: 0, rainIn: 99, raining: 0, kept: 1, ships: 0, score: 0, digLeft: DIG_TIME, Sim };

function reset() {
  sim = new Sim([0, 1, 2].map(() => Math.random() * 1.6 - .8));
  for (let i = 0; i < 3500; i++) sim.step(.008);
  digT = dug = blasted = breachT = fillT = gateGoal = 0; charges = []; parts = []; lastSt = [0, 0, 0]; glass = 1; signKey = ''; holdSign = 0;
  ptr = { on: false, x: 48, y: 4 };
  flow = Array.from({ length: 90 }, () => ({ x: Math.random() * 100, k: Math.random(), a: Math.random() }));
  game.done = game.won = false; game.score = 0;
}
function setPhase(p) {
  phase = game.phase = p;
  $('intro').hidden = p !== 'intro'; $('digp').hidden = p !== 'dig'; $('gatep').hidden = !(p === 'op' || p === 'fill');
  $('stats').hidden = p !== 'op'; $('result').hidden = p !== 'end'; $('sign').hidden = p === 'intro' || p === 'end';
}
function say(k, hot, hold = 0) {
  if (signKey === k || (gt < holdSign && !hot)) return;
  signKey = k; holdSign = gt + hold; $('sign').innerHTML = tr(k); $('sign').classList.toggle('hot', !!hot);
}
function begin() { A.init(); reset(); setPhase('dig'); say('dig1', false, 3); cv.focus({ preventScroll: true }); }

function dig(dt) {
  if (keys.ArrowLeft) ptr.x -= 26 * dt; if (keys.ArrowRight) ptr.x += 26 * dt;
  if (keys.ArrowUp) ptr.y += 11 * dt; if (keys.ArrowDown) ptr.y -= 11 * dt;
  ptr.x = clamp(ptr.x, 5, 66); ptr.y = clamp(ptr.y, -10.5, 7);
  const act = (ptr.on || keys[' ']) && digT < DIG_TIME;
  if (digT > 0 || act) digT = Math.min(DIG_TIME, digT + dt);
  let working = false;
  if (act) {
    const target = Math.max(DEEP, ptr.y - .4), c = Math.floor(ptr.x / DX), cols = []; let rock = null;
    const lo = c < GATE + 9 ? GATE : c - 5, hi = c > DAM0 - 10 ? DAM0 - 1 : c + 5;   // 端は掘り残さない
    for (let i = lo; i <= hi; i++) {
      if (sim.b[i] <= target + .02) continue;
      const rt = rockTop((i + .5) * DX);
      if (sim.b[i] > rt + .02) cols.push([i, Math.max(rt, target)]); else if (Math.abs(i - c) < 4 || lo === GATE) rock = rock === null || Math.abs(i - c) < Math.abs(rock - c) ? i : rock;
    }
    if (cols.length) {
      working = true; const per = Math.min(6.5, 42 / (cols.length * DX)) * dt;
      for (const [i, lim] of cols) { const n = Math.max(lim, sim.b[i] - per); dug += (sim.b[i] - n) * DX; sim.b[i] = n; }
      if (!calm && Math.random() < .5) { const x = ptr.x + Math.random() * 4 - 2, i = clamp(Math.floor(x / DX), GATE, DAM0 - 1); parts.push({ x, y: sim.b[i], vx: (Math.random() - .5) * 9, vy: 6 + Math.random() * 9, r: 1.5 + Math.random() * 2.5, l: .8, c: '#8d4f2c' }); }
    } else if (rock !== null && !charges.some(k => Math.abs(k.i - rock) < 5) && gt - (dig.last || -1) > .16) {
      dig.last = gt; charges.push({ i: rock, t: .75, lim: target }); A.tone(900, .05, .05, 0, 'square');
    }
    if (charges.length) working = true;
  }
  A.ctx && A.set(A.digN, act && working ? .5 : 0);
  dig.act = act && working;
  for (const k of charges) {
    k.t -= dt; if (k.t > 0) continue;
    k.dead = true; blasted++;
    for (let i = Math.max(GATE, k.i - 6); i <= Math.min(DAM0 - 1, k.i + 6); i++) {
      const d = 1 - ((i - k.i) / 6.5) ** 2; sim.b[i] = Math.min(sim.b[i], Math.max(k.lim, DEEP, sim.b[i] - 3.7 * Math.sqrt(d)));
    }
    boom((k.i + .5) * DX, sim.b[k.i] + 1, 9, .28);
  }
  charges = charges.filter(k => !k.dead);
  const s = game.sill = sim.sill();
  const left = game.digLeft = DIG_TIME - digT, ok = s >= SILL_MIN || left <= 0;
  $('breach').disabled = !ok; $('breach').classList.toggle('now', s >= SILL_GOOD || left <= 0);
  $('sillV').textContent = tr('depth')(s);
  $('sillfill').style.width = clamp(s / -DEEP, 0, 1) * 100 + '%'; $('timefill').style.width = left / DIG_TIME * 100 + '%';
  if (left <= 0) say('digEnd', true); else if (s >= SILL_GOOD) say('dig5', true); else if (s >= SILL_MIN) say('dig4');
  else if (blasted > 6) say('dig3'); else if (charges.length || blasted) say('dig2', false, 2); else if (dug > 60) say('dig3');
}
function boom(x, y, n, v) {
  A.burst(900, .5, v); if (calm) return; shake = Math.min(6, shake + 3);
  for (let i = 0; i < n; i++) parts.push({ x, y, vx: (Math.random() - .5) * 22, vy: 5 + Math.random() * 17, r: 2 + Math.random() * 3, l: .9, c: i % 3 ? '#d8cba3' : '#8f845f' });
  for (let i = 0; i < 3; i++) parts.push({ x, y, vx: (Math.random() - .5) * 5, vy: 3 + Math.random() * 4, r: 9 + Math.random() * 8, l: 1.1, smoke: 1 });
}
function breach() {
  if (phase !== 'dig' || $('breach').disabled) return;
  A.init(); charges = []; A.set(A.digN, 0);
  for (let i = GATE; i < DAM0; i++) sim.b[i] = Math.min(sim.b[i], -SILL_MIN);   // 掘り残しは作業員が最低限だけ通す
  game.sill = sim.sill();
  setPhase('fill'); breachT = fillT = 0; boom(62, 0, 22, .8); holdSign = 0; say('fill', false, 4);
}
function step(dt) {
  gt += dt;
  if (phase === 'dig') dig(dt);
  if (phase === 'fill') {
    breachT += dt; fillT += dt;
    for (let i = DAM0; i < DAM1; i++) sim.b[i] = Math.max(-5.6, sim.b[i] - dt * 11);
    if (fillT > 3 && ((sim.h[GATE + 2] + sim.b[GATE + 2] > -1.4 && sim.cur < 5) || fillT > 9)) { sim.op = true; setPhase('op'); holdSign = 0; say('op1', false, 4); }
  }
  if (phase === 'op' || phase === 'fill') {
    if (keys.ArrowLeft || keys.ArrowUp) gateGoal += .75 * dt; if (keys.ArrowRight || keys.ArrowDown) gateGoal -= .75 * dt;
    gateGoal = clamp(gateGoal, 0, 1);
  }
  sim.gate += clamp(gateGoal - sim.gate, -1.6 * dt, 1.6 * dt);
  const sub = Math.max(1, Math.ceil(dt / .0085)); for (let i = 0; i < sub; i++) sim.step(dt / sub);
  let g = 0; for (let i = 186; i < 196; i++) g += sim.c[i]; glass = lerp(glass, clamp(g / 10 * 1.6, 0, 1), dt * 1.2);
  if (phase === 'op' || phase === 'fill') gauges();
  if (phase === 'op') operate();
  Object.assign(game, { current: sim.cur, gate: sim.gate, rainIn: sim.op ? sim.rainIn() : 99, raining: sim.rain, kept: sim.kept(), ships: sim.passed(), t: sim.t });
  if (A.ctx) { const v = Math.abs(sim.cur); A.set(A.water, phase === 'dig' ? .03 : clamp(v / 14, .03, .42), 260 + v * 70); A.set(A.rain, sim.rain / 260); }
  for (const p of flow) {
    const i = clamp(Math.floor(p.x / DX), 0, N - 1); p.x += (sim.u[i] || 0) * dt; p.a += dt * .4;
    if (p.a > 1 || p.x < 7 || p.x > 99.5 || sim.h[i] < .15) { p.x = (phase === 'op' || phase === 'fill') ? 7 + Math.random() * 92 : 64 + Math.random() * 35; p.k = Math.random(); p.a = 0; }
  }
  for (const p of parts) { p.l -= dt; p.x += p.vx * dt; p.y += p.vy * dt; if (!p.smoke) p.vy -= 32 * dt; }
  if (parts.length) parts = parts.filter(p => p.l > 0);
  shake *= Math.exp(-dt * 9);
}
function operate() {
  const t = sim.t, boats = sim.boats, st = sim.storms;
  boats.forEach((b, i) => { if (b.st !== lastSt[i]) { if (b.st === 1) { A.horn(); if (i === 0) say('op2', false, 2); } if (b.st === 2) { A.tone(523, .25, .15); A.tone(784, .4, .15, .12); } lastSt[i] = b.st; } });
  const k = st.findIndex(s => t > s.t - 7 && t < s.t), r = sim.rain > 0;
  if (k >= 0) { if (signKey !== 'st' + (k + 1)) A.burst(160, 1.6, .5); say('st' + (k + 1), true); }
  else if (r) { const bad = sim.cur < 0 && gateGoal < .85; if (!bad && signKey === 'back2') holdSign = 0; say(bad ? 'back2' : 'rain', bad); }
  else if (boats.some(b => b.st === 1 && b.stop)) say('shipStop', true);
  else if (sim.cur < 0 && t > 6 && gateGoal < .85) say('back2', true);
  else if (t > st[2].t + st[2].d) say('calmEnd');
  else if (t > st[0].t) { holdSign = 0; say('calm'); }
  else if (signKey !== 'op1' && signKey !== 'op2') say(t < 6 ? 'op2' : 'op1');
  $('keptV').textContent = Math.round(sim.kept() * 100) + '%'; $('shipV').textContent = sim.passed() + '/3';
  $('stormV').textContent = st.filter(s => t > s.t + s.d).length + '/3';
  if (t > sim.end) finish();
}
function gauges() {
  $('needle').style.left = gx(sim.cur) + '%';
  const g = gateGoal, r0 = 30, w = $('slider').clientWidth - 60, kx = r0 + (1 - g) * w;
  $('knob').style.left = kx + 'px'; $('knob').style.transform = `rotate(${-g * 300}deg)`; $('sfill').style.width = (w + 60 - kx + 30) + 'px';
  document.querySelector('.sl.l').style.opacity = g > .68 ? 0 : 1; document.querySelector('.sl.r').style.opacity = g < .3 ? 0 : 1;
  $('slider').setAttribute('aria-valuenow', Math.round(g * 100));
}
const gx = c => clamp(100 - (c + 4) / 13 * 100, 1, 99);       // 針の位置: 左ほど西向きに速い
function finish() {
  const s = game.score = sim.score(); game.won = s >= 80; setPhase('end');
  A.set(A.water, .12); A.set(A.rain, 0);
  (game.won ? [392, 494, 587, 784] : [330, 392, 440]).forEach((f, i) => A.tone(f, .9, .16, i * .16));
  const nb = Math.max(best, s); best = nb; try { localStorage.setItem('aadd-0102-best', nb); } catch (e) { /* 同上 */ }
  showResult(); game.done = true;
}
function showResult() {
  const s = game.score;
  $('rh').textContent = tr(s >= 80 ? 'r3' : s >= 45 ? 'r2' : 'r1');
  $('rs').innerHTML = `<div><b>${Math.round(sim.kept() * 100)}%</b>${tr('rk')}</div><div><b>${sim.passed()}/3</b>${tr('rb')}</div><div><b>${s}</b>${tr('rp')}（${tr('best')} ${best}）</div>`.replace(/（/, lang === 'ja' ? '（' : ' (').replace(/）/, lang === 'ja' ? '）' : ')');
  $('radv').textContent = tr(sim.sill() < 4.6 && s < 95 ? 'aSill' : sim.kept() < .9 ? 'aStorm' : sim.passed() < 3 ? 'aShip' : 'aWon');
}

/* ───────── 絵 ───────── */
let yL = 0, ys = 20, tex, texB;
const X = x => (x - cam.l) / (cam.r - cam.l) * W, Y = y => yL - y * ys;
const TW = 1600, TH = 1080, TTOP = 6, TBOT = -21;
function rng(s) { return () => (s = (s * 16807) % 2147483647) / 2147483647; }
function makeTex() {
  const mk = () => { const c = document.createElement('canvas'); c.width = TW; c.height = TH; return c; };
  tex = mk(); texB = mk(); const g = tex.getContext('2d'), r = rng(77), px = x => x / 100 * TW, py = y => (TTOP - y) / (TTOP - TBOT) * TH;
  g.fillStyle = '#b8683a'; g.fillRect(0, 0, TW, TH);
  for (let y = 3; y > -21; y -= 1.1) { g.strokeStyle = r() < .5 ? 'rgba(92,44,20,.28)' : 'rgba(240,180,120,.22)'; g.lineWidth = 2 + r() * 5; g.beginPath(); for (let x = 0; x <= 100; x += 2) g.lineTo(px(x), py(y + .5 * Math.sin(x * .13 + y) + r() * .12)); g.stroke(); }
  for (let i = 0; i < 520; i++) { g.fillStyle = r() < .5 ? '#8a4a27' : '#dba06c'; g.beginPath(); g.ellipse(r() * TW, r() * TH, 2 + r() * 5, 2 + r() * 4, r() * 3, 0, 7); g.fill(); }
  // 石灰岩
  g.save(); g.beginPath(); g.moveTo(0, TH); for (let x = 0; x <= 100; x += .5) g.lineTo(px(x), py(x < 44 ? rockTop(x) : -12 - (x - 44) * .1)); g.lineTo(TW, TH); g.clip();
  g.fillStyle = '#d6c99f'; g.fillRect(0, 0, TW, TH);
  for (let y = 1.5, k = 0; y > -21; y -= 1.15, k++) for (let x = -4 + (k % 2) * 2.4; x < 100;) { const w = 3 + r() * 3.4; g.fillStyle = ['#e2d7b1', '#cdbf92', '#d9cca2', '#c3b68d'][Math.floor(r() * 4)]; g.fillRect(px(x) + 1.5, py(y) + 1.5, px(w) - 3, 1.15 / (TTOP - TBOT) * TH - 3); x += w; }
  g.restore(); g.strokeStyle = '#7d6b42'; g.lineWidth = 4; g.beginPath(); for (let x = 0; x < 45; x += .5) g.lineTo(px(x), py(rockTop(x))); g.stroke();
  // 表土
  g.fillStyle = '#4b3a2a'; g.beginPath(); g.moveTo(0, 0); for (let x = 0; x <= 100; x += .5) g.lineTo(px(x), py((x < 63.5 ? surface(Math.max(7.1, x)) : 2) - .55)); g.lineTo(TW, 0); g.fill();
  const b = texB.getContext('2d'); b.drawImage(tex, 0, 0); b.fillStyle = 'rgba(28,26,34,.62)'; b.fillRect(0, 0, TW, TH);
}
function drawTex(t) { const s = TW / 100; ctx.drawImage(t, cam.l * s, 0, (cam.r - cam.l) * s, TH, 0, Y(TTOP), W, (TTOP - TBOT) * ys); }
const BLD = (() => { const r = rng(1900), a = []; let x = 63.6; while (x < 88.6) { const w = 2.2 + r() * 2.4; a.push({ x, w: Math.min(w, 89.4 - x), h: 2 + r() * 2.6 + (x > 73 && x < 84 ? 1.7 : 0), roof: r(), s: Math.floor(r() * 99) + 1 }); x += w + (r() < .25 ? .5 : 0); } return a; })();
const STACK = [66.2, 71.5, 79.4, 86.3];

function resize() {
  dpr = Math.min(2, window.devicePixelRatio || 1); W = innerWidth; H = innerHeight; cv.width = W * dpr; cv.height = H * dpr;
  const ph = H < 560 ? 118 : 172, area = H - ph - 54, gp = clamp(area * .64, 130, 560); ys = gp / 15.6; yL = H - ph - 10.4 * ys;
}
function col(c) { c = clamp(Math.sqrt(Math.max(0, c)) * 1.15 - .08, 0, 1); return `rgb(${lerp(40, 98, c) | 0},${lerp(158, 74, c) | 0},${lerp(178, 24, c) | 0})`; }
function groundPath(a, b0) { // 列a..b0の地面
  ctx.beginPath(); ctx.moveTo(X(a * DX), H); for (let i = a; i < b0; i++) { ctx.lineTo(X(i * DX), Y(sim.b[i])); ctx.lineTo(X((i + 1) * DX), Y(sim.b[i])); } ctx.lineTo(X(b0 * DX), H); ctx.closePath();
}
function draw(time) {
  const zoomIn = phase === 'dig' && W < 700; const L = zoomIn ? 3 : 0, R = zoomIn ? 76 : 100;
  cam.l = lerp(cam.l, L, .07); cam.r = lerp(cam.r, R, .07);
  ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  if (shake > .3) ctx.translate((Math.random() - .5) * shake, (Math.random() - .5) * shake);
  const gloom = sim.op ? clamp(1 - Math.abs(sim.rainIn() - 0) / 7, 0, 1) * (phase === 'op' ? 1 : 0) : 0;
  const sky = ctx.createLinearGradient(0, 0, 0, Y(0));
  const mix = (a, b) => `rgb(${a.map((v, i) => lerp(v, b[i], gloom) | 0)})`;
  sky.addColorStop(0, mix([62, 91, 112], [38, 48, 58])); sky.addColorStop(.6, mix([146, 160, 165], [74, 86, 94])); sky.addColorStop(1, mix([243, 196, 148], [120, 124, 122]));
  ctx.fillStyle = sky; ctx.fillRect(-9, -9, W + 18, H + 18);
  // 西の低地
  ctx.fillStyle = mix([112, 126, 128], [70, 80, 86]); ctx.beginPath(); ctx.moveTo(-9, H); for (let x = -2; x <= 64; x += 2) ctx.lineTo(X(x), Y(3.4 + 1.1 * Math.sin(x * .17) + .5 * Math.sin(x * .4))); ctx.lineTo(X(64), H); ctx.fill();
  city(time, mix);
  // 掘った溝と川の奥の壁
  ctx.save(); ctx.beginPath(); ctx.moveTo(X(7), H); for (let x = 7; x < 63.4; x += .5) ctx.lineTo(X(x), Y(surface(x))); ctx.lineTo(X(63.5), Y(2)); ctx.lineTo(X(90), Y(2)); ctx.lineTo(X(90), H); ctx.closePath(); ctx.clip(); drawTex(texB); ctx.restore();
  // 下水の口
  for (const x of [69, 75, 81]) {
    const e = Y(sim.b[x * 2] + sim.h[x * 2]), w = X(x + .9) - X(x); ctx.fillStyle = '#6b5220'; const fl = 1 + sim.rain / 22; ctx.fillRect(X(x) - w * .45 * fl, Y(1.1), w * .9 * fl, Math.max(0, e - Y(1.1)));
    ctx.fillStyle = '#2a2320'; ctx.beginPath(); ctx.ellipse(X(x), Y(1.1), w * 1.1, w * 1.1, 0, 0, 7); ctx.fill(); ctx.strokeStyle = '#8b8376'; ctx.lineWidth = 2; ctx.stroke();
  }
  boats(time); crib();
  // 水
  for (let i = GATE; i < N; i++) {
    if (sim.h[i] < .04) continue; const x0 = X(i * DX), x1 = X((i + 1) * DX);
    const eL = i > GATE && sim.h[i - 1] > .04 ? (sim.b[i] + sim.h[i] + sim.b[i - 1] + sim.h[i - 1]) / 2 : sim.b[i] + sim.h[i], eR = i < N - 1 && sim.h[i + 1] > .04 ? (sim.b[i] + sim.h[i] + sim.b[i + 1] + sim.h[i + 1]) / 2 : sim.b[i] + sim.h[i];
    ctx.fillStyle = col(sim.c[i]); ctx.globalAlpha = .9; ctx.beginPath(); ctx.moveTo(x0, Y(eL)); ctx.lineTo(x1 + .5, Y(eR)); ctx.lineTo(x1 + .5, Y(sim.b[i]) + 1); ctx.lineTo(x0, Y(sim.b[i]) + 1); ctx.fill();
    ctx.globalAlpha = .55; ctx.strokeStyle = '#e8f6f4'; ctx.lineWidth = 1.5; ctx.beginPath(); ctx.moveTo(x0, Y(eL)); ctx.lineTo(x1, Y(eR)); ctx.stroke();
  }
  ctx.globalAlpha = 1; ctx.lineCap = 'round'; ctx.lineWidth = W < 700 ? 2 : 2.6;
  for (const p of flow) {
    const i = clamp(Math.floor(p.x / DX), 0, N - 1); if (sim.h[i] < .25) continue; const v = sim.u[i] || 0, y = Y(sim.b[i] + sim.h[i] * (.12 + p.k * .74)), len = clamp(v * .32, -4, 4) * W / 100;
    ctx.strokeStyle = `rgba(240,252,250,${.75 * Math.sin(Math.PI * clamp(p.a, 0, 1))})`; ctx.beginPath(); ctx.moveTo(X(p.x), y); ctx.lineTo(X(p.x) - len, y); ctx.stroke();
  }
  // 手前の地面
  ctx.save(); groundPath(GATE, N); ctx.clip(); drawTex(tex); ctx.restore();
  ctx.strokeStyle = '#2c2019'; ctx.lineWidth = 2; ctx.beginPath(); for (let i = GATE; i < N; i++) ctx.lineTo(X((i + .5) * DX), Y(sim.b[i])); ctx.stroke();
  valley(time);
  if (phase === 'dig') digging(time); else gateDraw();
  for (const p of parts) { ctx.globalAlpha = clamp(p.l, 0, 1) * (p.smoke ? .5 : 1); ctx.fillStyle = p.smoke ? '#e9e4da' : p.c; ctx.beginPath(); ctx.arc(X(p.x), Y(p.y), p.smoke ? p.r * (2 - p.l) : p.r, 0, 7); ctx.fill(); }
  ctx.globalAlpha = 1; if (phase === 'op') weather(time);
  labels();
}
function city(time, mix) {
  const w = x => X(x) - X(0), base = Y(1.9), u = Math.min(ys, 26);
  for (const s of STACK) { ctx.fillStyle = mix([70, 72, 78], [44, 50, 56]); ctx.fillRect(X(s), base - 9.4 * u, w(.7), 9.4 * u); if (!calm) for (let i = 0; i < 7; i++) { const k = (time * .11 + i / 7 + s) % 1; ctx.fillStyle = `rgba(66,62,66,${.36 * (1 - k)})`; ctx.beginPath(); ctx.arc(X(s + .35) - k * 46, base - 9.4 * u - k * 62, 4 + k * 17, 0, 7); ctx.fill(); } }
  for (const b of BLD) {
    const x = X(b.x), bw = w(b.w), h = b.h * u, r = rng(b.s * 991); ctx.fillStyle = mix(b.s % 2 ? [54, 66, 78] : [72, 66, 72], [33, 41, 48]); ctx.fillRect(x, base - h, bw + .6, h);
    if (b.roof > .7) { ctx.beginPath(); ctx.moveTo(x, base - h); ctx.lineTo(x + bw / 2, base - h - u * 1.1); ctx.lineTo(x + bw, base - h); ctx.fill(); }
    const st = W < 700 ? 6 : 11; for (let yy = base - h + st * .8; yy < base - st * .6; yy += st) for (let xx = x + st * .4; xx < x + bw - st * .5; xx += st * .85) if (r() < .42) { ctx.fillStyle = 'rgba(255,206,116,.85)'; ctx.fillRect(xx, yy, st * .34, st * .46); }
  }
  ctx.fillStyle = '#3d3a38'; ctx.fillRect(X(63.5), base - 2, w(26.5), 4);
}
function crib() {     // 取水所と、街の飲み水
  const x = X(95.6), u = W < 700 ? 12 : 24, e = Y(0); ctx.fillStyle = '#58493d'; ctx.fillRect(x - u * .7, e - u * .7, u * 1.4, u * 4.2); ctx.fillStyle = '#e9e2d0'; ctx.fillRect(x - u * .55, e - u * 1.7, u * 1.1, u); ctx.fillStyle = '#a63f2c'; ctx.beginPath(); ctx.moveTo(x - u * .8, e - u * 1.7); ctx.lineTo(x, e - u * 2.5); ctx.lineTo(x + u * .8, e - u * 1.7); ctx.fill();
  if (phase === 'intro' || phase === 'dig') return;
  const gw = W < 700 ? 22 : 34, gh = gw * 1.35, gx0 = x - gw / 2 - (W < 700 ? 1 : 0), gy = e - u * 2.8 - gh; ctx.fillStyle = 'rgba(255,255,255,.35)'; const cup = k => { ctx.beginPath(); ctx.moveTo(gx0 + k * gw * .06, gy + gh * k); ctx.lineTo(gx0 + gw - k * gw * .06, gy + gh * k); ctx.lineTo(gx0 + gw * .86, gy + gh); ctx.lineTo(gx0 + gw * .14, gy + gh); ctx.closePath(); };
  cup(0); ctx.fill(); cup(.2); ctx.fillStyle = col(glass * glass); ctx.fill(); cup(0); ctx.strokeStyle = '#fff'; ctx.lineWidth = 2; ctx.stroke();
}
function boats(time) {
  for (const b of sim.boats) {
    if (b.st !== 1) continue; const i = clamp(Math.floor(b.x / DX), 0, N - 1), u = W < 700 ? 9 : 17, x = X(b.x), y = Y(sim.b[i] + sim.h[i]) + (calm ? 0 : Math.sin(time * 3) * 1.2);
    ctx.save(); ctx.translate(x, y); if (b.stop && !calm) ctx.rotate(Math.sin(time * 11) * .05);
    ctx.fillStyle = '#1f2d3a'; ctx.beginPath(); ctx.moveTo(-u * 2.3, -u * .9); ctx.lineTo(u * 2.1, -u * .8); ctx.lineTo(u * 1.8, u * .5); ctx.lineTo(-u * 1.7, u * .5); ctx.fill(); ctx.fillStyle = '#f3efe2'; ctx.fillRect(-u * 1.1, -u * 1.7, u * 2.4, u * .85); ctx.fillStyle = '#b0482f'; ctx.fillRect(-u * .1, -u * 3, u * .6, u * 1.35);
    if (b.stop) { ctx.fillStyle = '#f2b632'; ctx.beginPath(); ctx.arc(0, -u * 4.6, u * 1.1, 0, 7); ctx.fill(); ctx.fillStyle = '#1b2126'; ctx.fillRect(-u * .16, -u * 5.2, u * .32, u * .75); ctx.fillRect(-u * .16, -u * 4.25, u * .32, u * .3); }
    ctx.restore();
  }
}
function valley(time) {
  const w = X(7); if (w < 0) return; ctx.save(); ctx.beginPath(); ctx.rect(-9, Y(-7.6), w + 9, H); ctx.clip(); drawTex(tex); ctx.restore();
  const o = clamp(sim.out / 60, 0, 1), lv = -7.6 + .35 + o * 1.5, y = Y(lv), c = col(sim.c[GATE]);
  ctx.fillStyle = phase === 'dig' || phase === 'intro' ? col(.05) : c; ctx.fillRect(-9, y, w + 9, Y(-8.4) - y);
  if (o > .02) { const e = Y(sim.b[GATE] + sim.h[GATE] * .75), th = 3 + o * w * .8; ctx.fillStyle = c; ctx.beginPath(); ctx.moveTo(w + 1, e); ctx.quadraticCurveTo(w - th, e, w - th * 1.05, y + 2); ctx.lineTo(w + 1, y + 2); ctx.fill(); ctx.fillStyle = 'rgba(255,255,255,.75)'; for (let i = 0; i < 7; i++) { ctx.beginPath(); ctx.arc(w - th * (i / 6), y + (calm ? 0 : Math.sin(time * 13 + i * 2) * 2.5), 2 + o * 4, 0, 7); ctx.fill(); } }
}
function gateDraw() {
  const x = X(7), w = Math.max(5, X(1) - X(0)), top = Y(3.6), bot = Y(sim.b[GATE]), lift = sim.gate * (bot - Y(1)) * .8;
  ctx.fillStyle = '#26333b'; ctx.fillRect(x - w * .9, top, w * .45, bot - top); ctx.fillRect(x + w * .5, top, w * .45, bot - top); ctx.fillRect(x - w * 1.3, top - 6, w * 2.7, 8);
  ctx.fillStyle = '#f2b632'; ctx.fillRect(x - w * .4, Y(1) - lift, w * .85, bot - Y(1)); ctx.fillStyle = '#6b4a08'; for (let k = 0; k < 4; k++) ctx.fillRect(x - w * .4, Y(1) - lift + (bot - Y(1)) * (k + .5) / 4, w * .85, 2);
}
function digging(time) {
  // 湖の水面の高さ
  ctx.setLineDash([9, 6]); ctx.strokeStyle = '#eafcff'; ctx.lineWidth = 2.5; ctx.beginPath(); ctx.moveTo(X(7), Y(0)); ctx.lineTo(X(63.5), Y(0)); ctx.stroke(); ctx.setLineDash([]);
  // 仮の土手
  ctx.fillStyle = 'rgba(20,32,40,.35)'; for (let k = 0; k < 6; k++) ctx.fillRect(X(60.5 + k * .5), Y(2.8), Math.max(1.5, X(.22) - X(0)), 7.8 * ys);
  // 最も浅い所
  sim.sill(); const sx = X((sim.si + .5) * DX), sy = Y(sim.b[sim.si]) - 7 - (calm ? 0 : Math.abs(Math.sin(time * 4)) * 6);
  if (digT > 0) { ctx.fillStyle = '#e23c2a'; ctx.strokeStyle = '#fff'; ctx.lineWidth = 2; ctx.beginPath(); ctx.moveTo(sx, sy); ctx.lineTo(sx - 9, sy - 15); ctx.lineTo(sx + 9, sy - 15); ctx.closePath(); ctx.stroke(); ctx.fill(); }
  for (const k of charges) { const x = X((k.i + .5) * DX), y = Y(sim.b[k.i]); ctx.fillStyle = '#c3372a'; ctx.fillRect(x - 2.5, y - 9, 5, 11); ctx.fillStyle = Math.sin(k.t * 40) > 0 ? '#fff3b0' : '#f2b632'; ctx.beginPath(); ctx.arc(x, y - 11, 3.4, 0, 7); ctx.fill(); }
  // 蒸気ショベル
  const px = X(ptr.x), py = Y(ptr.y), u = W < 700 ? 9 : 13, sxm = clamp(ptr.x + 5, 10, 60), base = Y(surface(sxm)), mx = X(sxm);
  ctx.strokeStyle = '#1c2429'; ctx.lineWidth = u * .42; ctx.beginPath(); ctx.moveTo(mx - u, base - u * 1.8); ctx.lineTo(px + u * .4, Math.min(base - u * 3, py - u * 2)); ctx.lineTo(px, py - u * .4); ctx.stroke();
  ctx.fillStyle = '#7d2f22'; ctx.fillRect(mx - u * 1.5, base - u * 2.7, u * 3.6, u * 2); ctx.fillStyle = '#1c2429'; ctx.fillRect(mx - u * 1.8, base - u * .8, u * 4.2, u * .45); ctx.fillRect(mx + u * 1.1, base - u * 4, u * .6, u * 1.4); for (let k = 0; k < 4; k++) { ctx.beginPath(); ctx.arc(mx - u * 1.3 + k * u, base - u * .3, u * .36, 0, 7); ctx.fill(); }
  const jig = dig.act && !calm ? Math.sin(time * 30) * 2 : 0; ctx.fillStyle = '#f2b632'; ctx.strokeStyle = '#1c2429'; ctx.lineWidth = 2; ctx.beginPath(); ctx.moveTo(px - u * 1.1, py - u * .8 + jig); ctx.lineTo(px + u * 1.1, py - u * .8 + jig); ctx.lineTo(px + u * .8, py + u * .6 + jig); ctx.lineTo(px - u * .8, py + u * .6 + jig); ctx.closePath(); ctx.fill(); ctx.stroke();
  if (digT === 0) { const k = calm ? .5 : (time * .5) % 1, hx = X(lerp(56, 38, k)), hy = Y(-1.5); ctx.strokeStyle = 'rgba(255,255,255,.9)'; ctx.lineWidth = 4; ctx.beginPath(); ctx.moveTo(X(56), hy); ctx.lineTo(hx, hy); ctx.stroke(); ctx.fillStyle = '#fff'; ctx.beginPath(); ctx.arc(hx, hy, 11, 0, 7); ctx.fill(); }
}
function weather(time) {
  const t = sim.t; sim.storms.forEach((s, n) => {
    const a = t - (s.t - 7); if (a < 0 || t > s.t + s.d + 2.5) return; const k = smooth(a / 7), cx = X(lerp(-18, 77, k)), z = (W < 700 ? 36 : H < 560 ? 46 : 74) * (1 + n * .16), cy = Math.max(Y(1.9) - Math.min(ys, 26) * 9.6, (H < 560 ? 84 : W < 700 ? 168 : 160) + z * .62), al = clamp((s.t + s.d + 2.5 - t) / 2.5, 0, 1);
    if (sim.rain > 0) { ctx.strokeStyle = 'rgba(205,228,238,.65)'; ctx.lineWidth = 1.6; ctx.beginPath(); for (let i = 0; i < 26 + n * 12; i++) { const rx = cx + ((i * 73) % 100 / 50 - 1) * z * 1.7, f = calm ? (i * .37) % 1 : (time * 2.1 + i * .37) % 1, ry = lerp(cy, Y(0), f); ctx.moveTo(rx, ry); ctx.lineTo(rx - 3, ry + 13); } ctx.stroke(); }
    ctx.globalAlpha = al; for (const [dx, dy, r, c] of [[-1.1, .1, .62, '#2b353e'], [1.1, .12, .6, '#2b353e'], [-.4, -.25, .8, '#34414b'], [.5, -.2, .74, '#34414b'], [0, .16, .82, '#28323a']]) { ctx.fillStyle = c; ctx.beginPath(); ctx.ellipse(cx + dx * z, cy + dy * z, r * z * 1.15, r * z * .72, 0, 0, 7); ctx.fill(); }
    ctx.globalAlpha = 1;
  });
}
function labels() {
  const f = W < 700 ? 12 : 15; ctx.font = `700 ${f}px Rockwell,"Hiragino Sans","Yu Gothic UI",sans-serif`;
  const put = (s, x, y, al) => { if (al === 'center') x = Math.min(x, W - 6 - ctx.measureText(s).width / 2); ctx.textAlign = al; ctx.lineWidth = 3.5; ctx.strokeStyle = 'rgba(24,26,30,.8)'; ctx.lineJoin = 'round'; ctx.strokeText(s, x, y); ctx.fillStyle = '#fff'; ctx.fillText(s, x, y); };
  put(tr('chi'), X(W < 700 && phase === 'dig' ? 69.6 : 76), Y(-6.2), 'center');
  if (X(100) < W + 4) put(tr('lake'), W - 6, Y(-9.4), 'right');
  if (phase === 'dig') put(tr('level'), X(8), Y(0) - 7, 'left'); else if (phase !== 'intro') put(tr('lock'), 6, Y(4.3), 'left');
}

/* ───────── 操作 ───────── */
function toWorld(e) { ptr.x = cam.l + e.clientX / W * (cam.r - cam.l); ptr.y = (yL - e.clientY) / ys; }
cv.addEventListener('pointerdown', e => { if (phase !== 'dig') return; A.init(); try { cv.setPointerCapture(e.pointerId); } catch (x) { /* 合成イベント */ } toWorld(e); ptr.on = true; if (ptr.x > 60.5 && ptr.x < 64 && !$('breach').disabled) breach(); });
cv.addEventListener('pointermove', e => { if (phase === 'dig' && (ptr.on || e.pointerType === 'mouse')) toWorld(e); });
for (const n of ['pointerup', 'pointercancel']) addEventListener(n, () => { ptr.on = false; sl = false; });
let sl = false; const S = $('slider');
const slide = e => { const r = S.getBoundingClientRect(); gateGoal = clamp(1 - (e.clientX - r.left - 30) / (r.width - 60), 0, 1); };
S.addEventListener('pointerdown', e => { sl = true; try { S.setPointerCapture(e.pointerId); } catch (x) { /* 合成イベント */ } slide(e); });
S.addEventListener('pointermove', e => { if (sl) slide(e); });
addEventListener('keydown', e => {
  if (!$('about').hidden) { if (e.key === 'Escape') $('about').hidden = true; return; }
  if (phase !== 'dig' && phase !== 'op' && phase !== 'fill') return;
  if (e.key.startsWith('Arrow') || (e.key === ' ' && e.target.tagName !== 'BUTTON')) { keys[e.key] = true; e.preventDefault(); }
  if (e.key === 'Enter' && phase === 'dig' && e.target.tagName !== 'BUTTON' && e.target.tagName !== 'A') breach();
});
addEventListener('keyup', e => { delete keys[e.key]; }); addEventListener('blur', () => { keys = {}; ptr.on = false; });
$('start').onclick = begin; $('again').onclick = begin; $('breach').onclick = breach;
$('info').onclick = $('more').onclick = () => { $('about').hidden = false; $('aboutBody').scrollTop = 0; $('close').focus({ preventScroll: true }); };
$('close').onclick = () => { $('about').hidden = true; };
$('snd').onclick = () => { A.mute(A.on); $('snd').setAttribute('aria-pressed', A.on); };
$('lang').onclick = () => { lang = lang === 'ja' ? 'en' : 'ja'; apply(); };
function apply() {
  document.documentElement.lang = lang; document.title = tr('title'); $('lang').textContent = lang === 'ja' ? 'EN' : '日本語';
  document.querySelectorAll('[data-t]').forEach(e => { e.innerHTML = tr(e.dataset.t); });
  $('aboutBody').innerHTML = tr('about'); $('snd').setAttribute('aria-label', lang === 'ja' ? '音' : 'Sound'); S.setAttribute('aria-label', lang === 'ja' ? '水門' : 'Gate');
  if (signKey) $('sign').innerHTML = tr(signKey); if (phase === 'end') showResult();
}
{ const p = v => v / -DEEP * 100 + '%'; $('tick1').style.left = $('tl1').style.left = p(SILL_MIN); $('tick2').style.left = $('tl2').style.left = p(SILL_GOOD);
  const a = gx(U_FAST), b = gx(0), z = (c, l, r) => { const s = document.querySelector('.z.' + c).style; s.left = l + '%'; s.width = r - l + '%'; }; z('fast', 0, a); z('ok', a, b); z('bad', b, 100); }

let last = 0;
function frame(ms) {
  const t = ms / 1000, dt = Math.min(.05, t - last || .016); last = t;
  if ($('about').hidden) { step(dt); }
  draw(t); requestAnimationFrame(frame);
}
addEventListener('resize', resize);
makeTex(); reset(); resize(); setPhase('intro'); apply(); requestAnimationFrame(frame);
