// 선생님(큰 화면): 방을 열고, 이름표를 모으고, 놀이를 진행해요
const root = $('#root'), dlg = $('#dlg');
const KEY = 'irumpyo.classes', MAX_KIDS = 40;
let classes = load(KEY, []), cls = null, players = [], peer = null, netOK = false, mute = load('irumpyo.mute', false);
let game = null, R = 0, tickT = null;
const guests = new Set(); // 들어왔지만 아직 이름표가 없는 기기
const GAMES = {};

const on = p => p.bot || !!p.conn?.open;
const here = () => players.filter(on);
function save() {
  cls.players = players.filter(p => !p.bot).map(({ id, name, color, draw, shown }) => ({ id, name, color, draw, shown }));
  if (!store(KEY, classes)) toast('저장 공간이 꽉 차서 저장하지 못했어요. 안 쓰는 반을 지워 주세요.');
}
function toast(t) {
  $('.toast')?.remove();
  const d = document.createElement('div');
  d.className = 'toast'; d.setAttribute('role', 'status'); d.textContent = t;
  document.body.append(d); setTimeout(() => d.remove(), 4000);
}

/* ---------- 소리 ---------- */
let ac;
function beep(...notes) {
  if (mute) return;
  try {
    ac ??= new AudioContext(); if (ac.state === 'suspended') ac.resume();
    let t = ac.currentTime;
    for (const [f, d] of notes) {
      const o = ac.createOscillator(), g = ac.createGain();
      o.type = 'triangle'; o.frequency.value = f;
      g.gain.setValueAtTime(.16, t); g.gain.exponentialRampToValueAtTime(.001, t + d);
      o.connect(g).connect(ac.destination); o.start(t); o.stop(t + d); t += d * .7;
    }
  } catch { }
}
const S = {
  pop: () => beep([620, .1], [880, .12]), tada: () => beep([523, .15], [659, .15], [784, .15], [1047, .35]),
  tick: () => beep([440, .12]), go: () => beep([880, .4]),
};

/* ---------- 첫 화면 ---------- */
function showStart(making = !classes.length) {
  root.className = 'start'; delete root.dataset.g;
  root.innerHTML = `${logoHTML()}<a class="quiet" href="index.html">학생으로 들어가기</a>${palHTML('wide')}${palHTML('bloom')}` + sceneHTML(making
    ? `<form class="held"><label for="cn">우리 반 이름은</label>
      <div class="row"><input id="cn" class="big-in" maxlength="16" autocomplete="off" placeholder="화요일 3시 반"><button class="btn go">반 만들기</button></div>
      ${classes.length ? '<button type="button" class="less" id="back">만들어 둔 반 보기</button>' : ''}</form>`
    : `<section class="held"><div class="row top"><h2>어느 반이에요?</h2><button class="btn go" id="mk">새 반 만들기</button></div>
      <ul class="classes">${classes.map((c, i) => `<li><button class="open" data-i="${i}"><b>${esc(c.name)}</b><span>이름표 ${c.players.length}개</span></button>
        <button class="less del" data-i="${i}" aria-label="${esc(c.name)} 지우기">지우기</button></li>`).join('')}</ul></section>`);
  btn('#mk', () => { showStart(true); $('#cn').focus(); }); btn('#back', () => showStart());
  if (making) $('form').onsubmit = e => {
    e.preventDefault();
    const name = $('#cn').value.trim(); if (!name) return $('#cn').focus();
    let code; do code = String(100000 + crypto.getRandomValues(new Uint32Array(1))[0] % 900000); while (classes.some(c => c.code === code));
    classes.unshift({ code, name, players: [] }); store(KEY, classes); openClass(classes[0]);
  };
  $$('.open').forEach(b => b.onclick = () => openClass(classes[b.dataset.i]));
  $$('.del').forEach(b => b.onclick = () => {
    const c = classes[b.dataset.i];
    if (!confirm(`'${c.name}' 반과 이름표 ${c.players.length}개를 지울까요? 되돌릴 수 없어요.`)) return;
    classes.splice(b.dataset.i, 1); store(KEY, classes); showStart();
  });
}

/* ---------- 방 열기 ---------- */
function openClass(c) {
  cls = c; history.replaceState(null, '', '#' + c.code);
  players = c.players.map(p => ({ ...p, name: cleanName(p.name), color: cleanColor(p.color), draw: cleanDraw(p.draw) }));
  root.className = 'room';
  // 왼쪽은 메뉴판(글과 버튼), 오른쪽은 놀이 화면(그림과 얼굴만)
  root.innerHTML = `<aside class="menu"><h1>${esc(c.name)}</h1>
      <nav aria-label="놀이 고르기"><button data-g="board">이름표 게시판</button><button data-g="quiz">누구 얼굴일까?</button><button data-g="two">둘 중 하나</button><button data-g="pull">줄다리기</button></nav>
      <div id="ctl"></div>
      <footer><p id="net" role="status"></p><p class="codechip">방 번호 <b>${c.code}</b></p>
      <div class="tiny"><button id="bots"></button><button id="snd"></button><button id="full">크게 보기</button><button id="leave">나가기</button></div></footer></aside>
    <main id="stage"></main>`;
  $$('nav button').forEach(b => b.onclick = () => startGame(b.dataset.g));
  const snd = $('#snd'), label = () => { snd.textContent = mute ? '소리 켜기' : '소리 끄기'; };
  label(); snd.onclick = () => { mute = !mute; store('irumpyo.mute', mute); label(); };
  $('#full').onclick = () => document.fullscreenElement ? document.exitFullscreen() : document.documentElement.requestFullscreen?.();
  $('#leave').onclick = () => {
    if (here().some(p => !p.bot) && !confirm('나가면 학생들 연결이 끊어져요. 나갈까요?')) return;
    location.href = 'host.html';
  };
  $('#bots').onclick = toggleBots; botLabel();
  startGame('board'); openPeer(); keepAwake();
}
function openPeer() {
  const p = peer = new Peer(PEER_PREFIX + cls.code);
  netLabel();
  p.on('open', () => { netOK = true; netLabel(); });
  p.on('connection', guest);
  p.on('disconnected', () => {
    netOK = false; netLabel();
    setTimeout(() => { if (p === peer && !p.destroyed && p.disconnected) p.reconnect(); }, 2000);
  });
  p.on('error', e => {
    if (['peer-unavailable', 'webrtc'].includes(e.type)) return;
    netOK = false; netLabel(e.type === 'unavailable-id' ? '방을 여는 중이에요. 다른 창에 이 반이 열려 있으면 닫아 주세요' : '');
    if (e.type === 'unavailable-id' || p.destroyed) setTimeout(() => { if (p === peer) { try { p.destroy(); } catch { } openPeer(); } }, 3000);
  });
}
function netLabel(t) { const n = $('#net'); if (n) n.textContent = t || (netOK ? '' : '인터넷에 연결하는 중이에요'); }

/* ---------- 학생 기기 ---------- */
function guest(c) {
  let id = null; c.seen = Date.now();
  const who = () => players.find(p => p.id === id);
  const sendMe = saved => { const p = who(); c.send({ t: 'me', saved, name: p.name, color: p.color, draw: p.draw }); push(p); };
  const attach = p => {
    if (p.conn && p.conn !== c) { const old = p.conn; p.conn = null; old.close(); }
    p.conn = c; guests.delete(c);
  };
  c.on('open', () => { if (guests.size > MAX_KIDS * 2) return c.close(); guests.add(c); game?.roster?.(); });
  c.on('data', m => {
    c.seen = Date.now();
    if (!m || typeof m !== 'object') return;
    if (m.t === 'ping') return c.send({ t: 'pong' });
    if (m.t === 'hello') {
      if (id || typeof m.id !== 'string' || !/^[0-9a-f]{24}$/.test(m.id)) return;
      id = m.id;
      const p = who();
      if (p) { attach(p); sendMe(); game?.roster?.(); } else c.send({ t: 'new' });
      return;
    }
    if (!id) return;
    if (m.t === 'name' || m.t === 'card') {
      const name = cleanName(m.name), twin = players.find(p => p.name === name && p.id !== id);
      if (!name) return;
      if (twin) return c.send({ t: 'dup', off: !on(twin) });
      let p = who();
      if (!p && players.filter(x => !x.bot).length >= MAX_KIDS) return c.send({ t: 'full' });
      if (m.t === 'name') return c.send({ t: 'nameok' });
      const draw = cleanDraw(m.draw); if (!draw.length) return;
      const fresh = !p;
      if (fresh) players.push(p = { id, shown: false });
      Object.assign(p, { name, color: cleanColor(m.color), draw });
      attach(p); save(); if (fresh) S.pop();
      sendMe(true); game?.roster?.();
    } else if (m.t === 'claim') {
      const p = players.find(p => p.name === cleanName(m.name));
      if (!p || on(p) || who()) return c.send({ t: 'dup', off: false });
      p.id = id; attach(p); save(); sendMe(true); game?.roster?.();
    } else {
      const p = who(); if (p && p.conn === c) game?.on?.(p, m);
    }
  });
  const bye = () => gone(c);
  c.on('close', bye); c.on('error', bye);
}
function gone(c) {
  guests.delete(c);
  const p = players.find(p => p.conn === c); if (p) p.conn = null;
  game?.roster?.();
}
setInterval(() => {
  const t = Date.now();
  for (const c of [...guests, ...players.map(p => p.conn)]) if (c && t - c.seen > 15000) { gone(c); c.close(); }
}, 4000);

// 학생 한 명에게 보여줄 화면을 정해요. 끊겼다 돌아와도 같은 화면이 다시 가요.
function setView(p, v) { p.view = v; push(p); }
function push(p) {
  const v = p.view || { v: 'wait' };
  if (p.bot) return botPlay(p, v);
  if (p.conn?.open) p.conn.send({ t: 'view', view: v.end ? { ...v, ms: Math.max(1, v.end - Date.now()) } : v });
}
const allView = v => players.forEach(p => setView(p, v));

/* ---------- 놀이 바꾸기, 시간 ---------- */
function startGame(g) {
  clearInterval(tickT); game?.stop?.(); R++;
  $$('nav button').forEach(b => b.setAttribute('aria-current', b.dataset.g === g));
  root.dataset.g = g; game = GAMES[g](); game.start();
}
function countdown(end, total, done) {
  clearInterval(tickT);
  const f = () => {
    const left = end - Date.now(), i = $('.bar i');
    if (i) i.style.setProperty('--left', Math.max(0, left / total));
    if (left <= 0) { clearInterval(tickT); done(); }
  };
  tickT = setInterval(f, 100); f();
}
// 놀이 화면에 보일 그림과, 메뉴판에 보일 글과 버튼
const stage = (html, ctl) => { $('#stage').innerHTML = html; $('#ctl').innerHTML = ctl; $('#ctl').scrollTop = 0; };
const BAR = '<div class="bar"><i></i></div>';
const solo = kind => `<div class="solo">${palHTML(kind)}</div>`;
const btn = (sel, fn) => { const b = $(sel); if (b) b.onclick = fn; };
const needKids = n => here().length < n;
function notEnough(title) {
  stage(solo('wide'), `<h2>${title}</h2><p>두 명부터 할 수 있어요. 학생들이 이름표를 만들면 시작해 주세요.</p>
    <button class="btn go" id="gb">게시판 보기</button><button class="btn plain" id="tb">연습 친구와 하기</button>`);
  btn('#gb', () => startGame('board')); btn('#tb', toggleBots);
}
// n개의 이름표가 상자 안에 가장 크게 들어가는 [칸 수, 너비]
function bestCols(n, w, h, gap = 14, ratio = 1.22) {
  let best = 1, bw = 0;
  for (let c = 1; c <= n; c++) {
    const r = Math.ceil(n / c), tw = Math.min((w - gap * (c - 1)) / c, (h - gap * (r - 1)) / r / ratio);
    if (tw > bw) { bw = tw; best = c; }
  }
  return [best, Math.floor(Math.min(bw, 260))];
}
// 고르는 놀이에서 몇 명이 답했는지 보여주고, 모두 답하면 바로 다음으로
function countAnswers(ans, inn, r, done) {
  const c = $('#cnt'); if (c && ans.size) c.textContent = `${ans.size}명이 골랐어요`;
  const need = [...inn].filter(p => on(p) && players.includes(p));
  if (need.length && need.every(p => ans.has(p))) setTimeout(() => { if (r === R) done(); }, 500);
}

/* ---------- 이름표 게시판 ---------- */
GAMES.board = () => {
  let ro;
  const G = {
    start() {
      allView({ v: 'wait', msg: '큰 화면에 이름표가 붙었어요' });
      const url = new URL('./?c=' + cls.code, location.href).href;
      const local = location.protocol === 'file:' || /^(localhost|127\.|\[::1)/.test(location.hostname);
      const q = qrcode(0, 'M'); q.addData(url); q.make();
      const qr = q.createSvgTag({ scalable: true, margin: 2 });
      stage(`<div class="wall"><div class="tags" id="tags"></div><div class="empty" id="empty">${palHTML('peak')}${palHTML('bloom')}<div class="paper"><div class="qr">${qr}</div></div></div></div>`,
        `<h2>카메라로 찍어요</h2><button class="qr" id="qr" aria-label="학생이 들어오는 QR 코드 크게 보기">${qr}</button>
          <p class="code" aria-label="방 번호">${cls.code}</p>
          ${local ? '<p class="warn">지금은 이 컴퓨터에서만 열려요. 인터넷 주소로 열어야 학생들이 들어올 수 있어요.</p>' : ''}<p id="cnt" role="status"></p><button class="btn plain" id="showall"></button>`);
      btn('#qr', () => { dlg.innerHTML = `<div class="qr">${qr}</div><p class="code">${cls.code}</p><button class="btn plain" id="cl">닫기</button>`; btn('#cl', () => dlg.close()); dlg.showModal(); });
      ro = new ResizeObserver(() => G.layout()); ro.observe($('#tags')); G.roster();
      btn('#showall', () => { const h = players.some(p => !p.shown); players.forEach(p => p.shown = h); save(); G.roster(); });
    },
    stop() { ro?.disconnect(); },
    layout() {
      const t = $('#tags'); if (!t || !players.length) return;
      const [c, w] = bestCols(players.length, t.clientWidth - 14, t.clientHeight - 14);
      t.style.gridTemplateColumns = `repeat(${c},${Math.max(w, 70)}px)`;
    },
    roster() {
      const t = $('#tags'); if (!t) return;
      const drawing = [...guests].filter(c => c.open).length, n = here().length;
      $('#cnt').textContent = n ? `${n}명이 들어왔어요${drawing ? `, ${drawing}명은 만드는 중이에요` : ''}`
        : drawing ? `${drawing}명이 이름표를 만들고 있어요` : players.length ? '친구들을 기다리고 있어요' : '이름표를 만들면 여기에 붙어요';
      $('#empty').hidden = !!players.length; $('#qr').hidden = !players.length;
      const sa = $('#showall'); sa.hidden = !players.length;
      sa.textContent = players.some(p => !p.shown) ? '모두 공개하기' : '모두 가리기';
      const before = new Set($$('[data-k]', t).map(e => e.dataset.k)), first = !G.drawn; G.drawn = true;
      t.innerHTML = players.map((p, i) => `<button data-k="${esc(p.id)}" data-i="${i}" style="--tilt:${[-1.2, .6, 1.4, -.5, .9][i % 5]}deg" class="pin${on(p) ? '' : ' off'}${!first && !before.has(p.id) ? ' drop' : ''}" aria-label="${p.shown ? esc(p.name) : '가려진 이름표'}">${tagHTML(p, !p.shown)}</button>`).join('');
      $$('button', t).forEach(b => b.onclick = () => openTag(players[b.dataset.i]));
      G.layout();
    },
  };
  return G;
};
function openTag(p) {
  if (!p) return;
  const draw = () => {
    dlg.innerHTML = `<div class="bigtag">${tagHTML(p, !p.shown, 640)}</div><div class="row">
      <button class="btn go" id="fl">${p.shown ? '가리기' : '누구인지 공개하기'}</button><button class="btn plain" id="rm">이름표 떼기</button><button class="btn plain" id="cl">닫기</button></div>`;
    btn('#fl', () => { p.shown = !p.shown; save(); if (p.shown) S.pop(); draw(); game?.roster?.(); });
    btn('#cl', () => dlg.close());
    btn('#rm', () => {
      if (!confirm(`${p.shown ? `'${p.name}'` : '이'} 이름표를 뗄까요? 그림이 지워지고 처음부터 다시 만들어야 해요.`)) return;
      const c = p.conn; players = players.filter(x => x !== p);
      if (c?.open) { guests.add(c); c.send({ t: 'new', kicked: true }); }
      save(); botLabel(); dlg.close(); game?.roster?.();
    });
  };
  draw(); if (!dlg.open) dlg.showModal();
}
dlg.onclick = e => { if (e.target === dlg) dlg.close(); };

/* ---------- 누구 얼굴일까? ---------- */
GAMES.quiz = () => {
  const SEC = 25000, score = new Map();
  let queue = [], i = -1, T, opts, ans, inn, r, open = false;
  let place = null, cast = [], found = new Set(); // 놀이터나 교실에 나온 친구들
  const G = {
    start() {
      allView({ v: 'wait', msg: '얼굴 맞히기를 준비해요' });
      if (needKids(2)) return notEnough('누구 얼굴일까?');
      const hidden = here().filter(p => !p.shown); queue = shuffle(hidden.length ? hidden : here());
      const some = () => shuffle(here()).slice(0, 12).map((p, i) => ({ p, i }));
      stage(`<div class="doors">${['yard', 'room'].map(k => `<button data-p="${k}" aria-label="${PLACES.name(k)}로 가기">${PLACES.draw(k, some(), { only: 'all' })}</button>`).join('')}</div>`,
        `<h2>누구 얼굴일까?</h2><p>어디로 갈까요? 놀이터나 교실 그림을 눌러요.</p><button class="btn plain" id="go">얼굴만 보고 맞히기</button>`);
      btn('#go', next); $$('[data-p]').forEach(b => b.onclick = () => { place = b.dataset.p; gather(); scene(); });
    },
    on(p, m) {
      if (m.t !== 'ans' || !open || m.r !== r || !inn.has(p) || ans.has(p) || !Number.isInteger(m.a) || m.a < 0 || m.a >= opts.length) return;
      ans.set(p, m.a); S.tick(); G.roster();
    },
    roster() { if (open) countAnswers(ans, inn, r, reveal); else if ($('.play')) { gather(); scene(); } },
    resize() { if ($('.play')) scene(); },
  };
  // 빈 자리에 친구를 채워요. 자리보다 친구가 많으면 모두 찾은 뒤 다음 친구들이 나와요
  function gather() {
    cast = cast.filter(c => players.includes(c.p));
    const left = shuffle(here().filter(p => !found.has(p) && !cast.some(c => c.p === p)));
    if (left.length && cast.length && cast.every(c => found.has(c.p))) cast = [];
    for (let k = 0; k < PLACES.size(place) && left.length; k++) if (!cast.some(c => c.i === k)) cast.push({ p: left.pop(), i: k });
  }
  function scene() {
    const todo = cast.filter(c => !found.has(c.p));
    players.forEach(p => setView(p, { v: 'wait', msg: '큰 화면에서 놀고 있어요. 내가 어디 있는지는 비밀이에요' }));
    const s = $('#stage');
    stage(`<div class="play">${PLACES.draw(place, cast, { named: p => found.has(p), tall: s.clientHeight / s.clientWidth * 1300 / 640 })}</div>`,
      `<h2>${todo.length ? '궁금한 친구를 눌러요' : '모두 찾았어요'}</h2>${found.size && todo.length ? `<p>${found.size}명 찾았어요</p>` : ''}${todo.length ? '<button class="btn go" id="any">아무나 고르기</button>' : ''}${found.size ? `<button class="btn ${todo.length ? 'plain' : 'go'}" id="fin">결과 보기</button>` : ''}`);
    const go = p => { if (p && players.includes(p)) ask(p); };
    $$('.kid[role]').forEach(g => {
      const p = players.find(x => x.id === g.dataset.k);
      g.onclick = () => go(p); g.onkeydown = e => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); go(p); } };
    });
    btn('#any', () => go(shuffle(todo)[0].p)); btn('#fin', finish);
  }
  function next() {
    do i++; while (queue[i] && !players.includes(queue[i]));
    queue[i] ? ask(queue[i]) : finish();
  }
  function ask(who) {
    T = who;
    const online = shuffle(here().filter(p => p !== T)), rest = shuffle(players.filter(p => p !== T && !on(p)));
    opts = shuffle([T, ...[...online, ...rest].slice(0, 3)]);
    ans = new Map(); inn = new Set(online); r = ++R; open = true;
    const end = Date.now() + SEC;
    stage(place ? `<div class="zoom">${PLACES.draw(place, cast, { only: T, view: PLACES.near(place, cast.find(c => c.p === T).i) })}</div>` : `<div class="mid-box"><div class="poster">${svgDraw(T.draw, 800)}</div></div>`,
      `<h2>누구일까요?</h2>${BAR}<ul class="opts">${opts.map(o => `<li>${esc(o.name)}</li>`).join('')}</ul><p id="cnt" role="status">기기에서 이름을 골라요</p><button class="btn go" id="rv">정답 보기</button>`);
    btn('#rv', reveal);
    players.forEach(p => setView(p, p === T ? { v: 'say', title: '쉿!', sub: '내 그림이 나왔어요. 모르는 척해요' }
      : inn.has(p) ? { v: 'pick', r, opts: opts.map(o => o.name), end, total: SEC } : { v: 'wait', msg: '다음 그림부터 함께해요' }));
    countdown(end, SEC, reveal);
  }
  function reveal() {
    if (!open) return;
    open = false; clearInterval(tickT); S.tada(); T.shown = true; save();
    const k = opts.indexOf(T), right = [...ans].filter(([, a]) => a === k).map(([p]) => p);
    right.forEach(p => score.set(p, (score.get(p) || 0) + 1));
    players.forEach(p => setView(p, p === T ? { v: 'say', title: '나였어요', sub: `${right.length}명이 알아봤어요. 손을 흔들어 인사해요` }
      : !inn.has(p) ? { v: 'wait' }
        : ans.get(p) === k ? { v: 'say', ok: true, title: '맞았어요', sub: `${T.name} 친구예요` }
          : { v: 'say', title: T.name, sub: '정답은 이 친구였어요. 이제 얼굴을 기억해요' }));
    found.add(T); if (place) gather();
    const more = place ? cast.some(c => !found.has(c.p)) : queue.slice(i + 1).some(p => players.includes(p));
    stage(`<div class="mid-box"><div class="reveal">${tagHTML(T, false, 800)}</div></div>`,
      `<h2>${right.length ? `${right.length}명이 알아봤어요` : '아무도 몰랐어요'}</h2>${right.length ? `<div class="faces">${right.map(p => `<span class="who">${p.shown ? faceHTML(p) : ''}${esc(p.name)}</span>`).join('')}</div>` : '<p>자기소개를 부탁해 볼까요?</p>'}
      <button class="btn go" id="nx">${place ? more ? '다른 친구 찾기' : '모두 보기' : more ? '다음 그림' : '결과 보기'}</button>`);
    btn('#nx', place ? scene : next); $('#nx').focus({ focusVisible: false });
  }
  function finish() {
    R++;
    const top = Math.max(0, ...score.values()), best = [...score].filter(([p, s]) => s === top && players.includes(p)).map(([p]) => p);
    allView({ v: 'wait', msg: '친구들 얼굴을 알게 됐어요' });
    best.forEach(p => setView(p, { v: 'say', ok: true, title: '눈썰미 왕', sub: `${top}명을 알아봤어요` })); S.tada();
    stage(best.length ? `<div class="mid-box winners n${Math.min(best.length, 8)}">${best.slice(0, 8).map(p => tagHTML(p, false, 480)).join('')}</div>` : solo('peak'),
      `${best.length ? `<h2>눈썰미 왕</h2><p>친구 ${top}명을 알아봤어요</p>` : '<h2>이제 서로 알아볼 수 있어요</h2>'}<button class="btn go" id="bd">게시판 보기</button><button class="btn plain" id="ag">다시 하기</button>`);
    btn('#bd', () => startGame('board')); btn('#ag', () => startGame('quiz'));
  }
  return G;
};

/* ---------- 둘 중 하나 ---------- */
GAMES.two = () => {
  const SEC = 15000, log = [];
  let deck = [], q, ans, inn, r, open = false, kind = 'easy';
  const G = {
    start() {
      allView({ v: 'wait', msg: '둘 중 하나를 준비해요' });
      if (needKids(2)) return notEnough('둘 중 하나');
      stage(solo('bloom'), `<h2>둘 중 하나</h2><p>나와 통하는 친구는 누구일까요?</p>
        <button class="btn go" data-d="easy">쉬운 질문</button><button class="btn go" data-d="think">생각하는 질문</button>
        <details><summary>질문 직접 만들기</summary><form class="own"><input id="qa" maxlength="12" autocomplete="off" aria-label="왼쪽" placeholder="떡볶이"><input id="qb" maxlength="12" autocomplete="off" aria-label="오른쪽" placeholder="순대"><button class="btn plain">이 질문으로 하기</button></form></details>`);
      $$('[data-d]').forEach(b => b.onclick = () => { kind = b.dataset.d; deck = shuffle(QUESTIONS[kind]); next(); });
      $('.own').onsubmit = e => {
        e.preventDefault(); const a = $('#qa').value.trim(), b = $('#qb').value.trim();
        if (a && b) next([a, b]); else toast('양쪽 칸을 모두 써 주세요.');
      };
    },
    on(p, m) {
      if (m.t !== 'ans' || !open || m.r !== r || !inn.has(p) || ans.has(p) || (m.a !== 0 && m.a !== 1)) return;
      ans.set(p, m.a); S.tick(); G.roster();
    },
    roster() { if (open) countAnswers(ans, inn, r, reveal); },
  };
  const sides = extra => `<div class="arena">${[0, 1].map(s => `<section class="side${s}"><h2>${doodleHTML(q[s])}<span>${esc(q[s])}</span></h2>${extra ? extra(s) : ''}</section>`).join('')}</div>`;
  function next(own) {
    if (!own && !deck.length) deck = shuffle(QUESTIONS[kind]);
    q = own || deck.pop();
    ans = new Map(); inn = new Set(here()); r = ++R; open = true;
    const end = Date.now() + SEC;
    stage(sides(), `<h2>하나만 고른다면?</h2>${BAR}<p id="cnt" role="status">기기에서 하나를 골라요</p><button class="btn go" id="rv">이름표 나누기</button>`);
    btn('#rv', reveal);
    players.forEach(p => setView(p, inn.has(p) ? { v: 'two', r, a: q[0], b: q[1], end, total: SEC } : { v: 'wait', msg: '다음 질문부터 함께해요' }));
    countdown(end, SEC, reveal);
  }
  function reveal() {
    if (!open) return;
    open = false; clearInterval(tickT); S.tada(); log.push(ans);
    const g = [0, 1].map(s => [...ans].filter(([p, a]) => a === s && players.includes(p)).map(([p]) => p));
    stage(`<div class="shown">${sides(s => `<p class="num">${g[s].length}명</p><div class="crowd">${g[s].map((p, i) => `<span class="mini" style="animation-delay:${i * 45}ms">${tagHTML(p)}</span>`).join('')}</div>`)}</div>`,
      '<h2>왜 골랐는지 물어볼까요?</h2><button class="btn go" id="nx">다음 질문</button><button class="btn plain" id="fin">통하는 친구 보기</button>');
    $$('.crowd').forEach((c, s) => { const w = bestCols(g[s].length || 1, c.clientWidth - 8, c.clientHeight - 8, 10)[1]; c.style.setProperty('--w', Math.max(40, Math.min(w, 170)) + 'px'); });
    players.forEach(p => {
      if (!inn.has(p)) return setView(p, { v: 'wait' });
      if (!ans.has(p)) return setView(p, { v: 'say', title: '시간이 지났어요', sub: '다음에는 꼭 골라 봐요' });
      const s = ans.get(p), f = shuffle(g[s].filter(x => x !== p)).map(x => x.name);
      setView(p, { v: 'say', title: q[s], sub: f.length ? `나와 똑같이 고른 친구: ${f.slice(0, 5).join(', ')}${f.length > 5 ? ` 외 ${f.length - 5}명` : ''}` : '나만 골랐어요. 왜 골랐는지 들려줘요' });
    });
    btn('#nx', () => next()); btn('#fin', finish); $('#nx').focus({ focusVisible: false });
  }
  function finish() {
    const ps = here(), pairs = [];
    for (let a = 0; a < ps.length; a++) for (let b = a + 1; b < ps.length; b++) {
      const same = log.filter(l => l.has(ps[a]) && l.get(ps[a]) === l.get(ps[b])).length;
      if (same) pairs.push({ a: ps[a], b: ps[b], same });
    }
    const sorted = shuffle(pairs).sort((x, y) => y.same - x.same);
    ps.forEach(p => {
      const m = sorted.find(x => x.a === p || x.b === p);
      setView(p, m ? { v: 'say', ok: true, title: (m.a === p ? m.b : m.a).name, sub: `나와 가장 잘 통하는 친구예요. ${m.same}번 똑같이 골랐어요` } : { v: 'say', title: '개성 만점', sub: '나만의 생각이 있는 친구예요' });
    });
    // 같은 아이가 계속 나오지 않게, 겹치지 않는 짝으로 세 쌍만 큰 화면에
    const used = new Set(), show = [];
    for (const x of sorted) if (show.length < 3 && !used.has(x.a) && !used.has(x.b)) { used.add(x.a).add(x.b); show.push(x); }
    S.tada();
    stage(show.length ? `<div class="mid-box pairs n${show.length}">${show.map(x => `<div class="pair"><span>${tagHTML(x.a)}${tagHTML(x.b)}</span><p>${x.same}번 똑같이 골랐어요</p></div>`).join('')}</div>` : solo('bloom'),
      `<h2>${show.length ? '마음이 통했어요' : '모두 다르게 골랐어요'}</h2><p>${show.length ? '나와 가장 잘 통하는 친구는 내 기기에서 확인해요' : '질문을 더 해 볼까요?'}</p><button class="btn go" id="mo">질문 더 하기</button><button class="btn plain" id="bd">게시판 보기</button>`);
    btn('#mo', () => next()); btn('#bd', () => startGame('board'));
  }
  return G;
};

/* ---------- 줄다리기 ---------- */
GAMES.pull = () => {
  const SEC = 25000, wins = [0, 0];
  let team = new Map(), r, go = false, pos = 0, total = 0, timers = [], last = new Map();
  const name = t => t ? '백군' : '청군';
  const members = t => [...team].filter(([p, x]) => x === t && players.includes(p) && on(p)).map(([p]) => p);
  const G = {
    start() {
      allView({ v: 'wait', msg: '줄다리기를 준비해요' });
      if (needKids(2)) return notEnough('줄다리기');
      split(); ready();
    },
    stop() { timers.forEach(clearTimeout); go = false; },
    on(p, m) {
      if (m.t !== 'pull' || !go || m.r !== r || !team.has(p) || !Number.isInteger(m.n) || m.n < 1) return;
      // 한 사람이 1초에 14번까지만 인정하고, 팀 인원으로 나눠서 인원이 달라도 공평해요
      const now = Date.now(), n = Math.min(m.n, Math.max(1, Math.ceil((now - (last.get(p) || now - 150)) / 1000 * 14)));
      last.set(p, now);
      const t = team.get(p); total += n;
      pos += (t ? 1 : -1) * n / Math.max(1, members(t).length) * 2.4;
      pos = Math.max(-100, Math.min(100, pos)); rope();
      if (Math.abs(pos) === 100) end();
    },
    roster() {
      let added = false;
      for (const p of here()) if (!team.has(p)) { team.set(p, members(0).length > members(1).length ? 1 : 0); added = true; }
      if (added && $('#go')) ready();
    },
  };
  const rope = () => { const e = $('#rope'); if (e) e.style.transform = `translateX(${pos * .16}%)`; };
  function split() { team = new Map(); wins[0] = wins[1] = 0; shuffle(here()).forEach((p, i) => team.set(p, i % 2)); }
  const pullers = t => `<div class="pullers t${t}">${members(t).map((p, i) => `<span class="pl" style="--i:${i}">${faceHTML(p)}</span>`).join('')}</div>`;
  const field = () => `<div class="field"><i class="mid"></i><div id="rope">${pullers(0)}<i class="knot"></i>${pullers(1)}</div></div>`;
  const heads = () => `<div class="heads">${[0, 1].map(t => `<div class="t${t}"><h2>${name(t)}</h2><p>${members(t).length}명, ${wins[t]}번 이김</p></div>`).join('')}</div>`;
  function ready() {
    timers.forEach(clearTimeout); go = false; pos = 0; total = 0; last = new Map(); r = ++R;
    players.forEach(p => setView(p, team.has(p) ? { v: 'pull', team: team.get(p), r } : { v: 'wait' }));
    stage(`<div class="tug">${heads()}${field()}</div>`, '<h2>줄다리기</h2><p>왼쪽, 오른쪽을 번갈아 눌러 당겨요</p><button class="btn go" id="go">시작</button><button class="btn plain" id="re">팀 다시 나누기</button>');
    btn('#go', () => {
      $('#ctl').innerHTML = '<h2>준비</h2>'; $('.tug').insertAdjacentHTML('beforeend', '<p id="cd" role="status">3</p>'); S.tick();
      timers = [2, 1].map((n, i) => setTimeout(() => { $('#cd').textContent = n; S.tick(); }, 1000 * (i + 1)));
      timers.push(setTimeout(run, 3000));
    });
    btn('#re', () => { split(); ready(); });
  }
  function run() {
    go = true; S.go();
    const e = Date.now() + SEC;
    $('#cd')?.remove(); $('#ctl').innerHTML = `<h2>당겨요</h2>${BAR}<p>왼쪽, 오른쪽을 번갈아 눌러요</p>`; $('.tug').classList.add('on');
    players.forEach(p => setView(p, team.has(p) ? { v: 'pull', team: team.get(p), r, go: true, end: e, total: SEC } : { v: 'wait', msg: '다음 판부터 함께해요' }));
    countdown(e, SEC, end);
  }
  function end() {
    if (!go) return;
    go = false; clearInterval(tickT); S.tada();
    const w = Math.abs(pos) < 1 ? -1 : pos > 0 ? 1 : 0; if (w >= 0) wins[w]++;
    players.forEach(p => setView(p, !team.has(p) ? { v: 'wait' } : w < 0 ? { v: 'say', title: '비겼어요', sub: '두 팀 모두 힘이 세요' }
      : team.get(p) === w ? { v: 'say', ok: true, title: '이겼어요', sub: '상대 팀에게 박수를 보내요' } : { v: 'say', title: '아쉬워요', sub: '잘 당겼어요. 한 판 더 해 봐요' }));
    $('.tug').classList.remove('on'); $('.heads').outerHTML = heads();
    $('#ctl').innerHTML = `<h2>${w < 0 ? '비겼어요' : name(w) + ' 승리'}</h2><p>모두 합쳐 ${total}번 당겼어요</p><button class="btn go" id="ag">한 판 더</button><button class="btn plain" id="re">팀 다시 나누기</button>`;
    btn('#ag', ready); btn('#re', () => { split(); ready(); });
  }
  return G;
};

/* ---------- 연습 친구 (선생님이 혼자 미리 해 볼 때, 저장되지 않아요) ---------- */
const botLabel = () => { const b = $('#bots'); if (b) b.textContent = players.some(p => p.bot) ? '연습 친구 빼기' : '연습 친구 넣기'; };
function toggleBots() {
  if (players.some(p => p.bot)) { players.forEach(p => p.bot && clearInterval(p.t)); players = players.filter(p => !p.bot); }
  else ['단추', '구름이', '콩콩', '달님', '보리차', '솜사탕', '도토리', '반짝이'].forEach((name, i) => {
    if (!players.some(p => p.name === name)) players.push({ id: 'bot' + i, bot: true, name, color: i, draw: botFace(i), shown: false });
  });
  botLabel();
  const g = $('nav [aria-current=true]').dataset.g;
  if (g === 'board') game.roster(); else startGame(g);
}
function botFace(i) {
  const P = Math.PI, hair = [1, 2, 3, 6, 8, 4, 7, 9][i], rx = 52 + i % 3 * 7;
  const arc = (c, w, cx, cy, x, y, a, b) => { const s = [c, w]; for (let k = 0; k <= 20; k++) { const t = a + (b - a) * k / 20; s.push(cx + x * Math.cos(t), cy + y * Math.sin(t)); } return s; };
  const d = [arc(10, 40, 100, 110, 34, 36, 0, 2 * P), [10, 40, 85, 110, 115, 110], arc(1, 5, 100, 110, rx, 60, 0, 2 * P), arc(hair, 24, 100, 98, rx + 2, 56, P * 1.02, P * 1.98)];
  if (i % 4 === 1) d.push([hair, 22, 40, 100, 36, 160], [hair, 22, 160, 100, 164, 160]);
  if (i % 4 === 2) d.push(arc(hair, 22, 45, 45, 10, 10, 0, 6.3), arc(hair, 22, 155, 45, 10, 10, 0, 6.3));
  if (i % 4 === 3) d.push(arc(7, 5, 78, 108, 15, 15, 0, 6.3), arc(7, 5, 122, 108, 15, 15, 0, 6.3), [7, 5, 93, 108, 107, 108]);
  d.push([1, 11, 78, 108], [1, 11, 122, 108], i % 2 ? arc(3, 6, 100, 132, 18, 14, .2, P - .2) : arc(3, 9, 100, 140, 9, 8, 0, 6.3), [9, 13, 62, 130], [9, 13, 138, 130]);
  return cleanDraw(d);
}
function botPlay(p, v) {
  clearInterval(p.t); const g = game, live = () => game === g && players.includes(p);
  if (v.v === 'pick' || v.v === 'two') p.t = setTimeout(() => { if (live()) g.on(p, { t: 'ans', r: v.r, a: Math.random() * (v.opts?.length || 2) | 0 }); }, 1500 + Math.random() * 5000);
  if (v.v === 'pull' && v.go) p.t = setInterval(() => { if (!live()) return clearInterval(p.t); if (Math.random() < .8) g.on(p, { t: 'pull', r: v.r, n: 1 }); }, 200 + Math.random() * 80);
}

let sizeT; addEventListener('resize', () => { clearTimeout(sizeT); sizeT = setTimeout(() => game?.resize?.(), 200); });
addEventListener('pagehide', () => peer?.destroy());
addEventListener('pageshow', e => { if (e.persisted) location.reload(); });
const again = classes.find(c => c.code === location.hash.slice(1));
again ? openClass(again) : showStart();
