// 학생 화면: 방 번호 → 이름 → 얼굴 그리기 → 놀이
const app = $('#app');
let code = (new URLSearchParams(location.search).get('c') || '').replace(/\D/g, '').slice(0, 6);
let me = null, view = { v: 'wait' }, step = 'connect', draft = { name: '', color: Math.random() * FELT.length | 0, draw: [] };
let peer, conn, lastPong = 0, retryT, timerT, pad = null, editing = false, tries = 0;

const idKey = () => 'irumpyo.me.' + code;
const newId = () => Array.from(crypto.getRandomValues(new Uint8Array(12)), b => b.toString(16).padStart(2, '0')).join('');
function myId() { let id = load(idKey(), null); if (!id) store(idKey(), id = newId()); return id; }
const send = m => { if (conn?.open) conn.send(m); };

/* ---------- 연결 ---------- */
function connect() {
  clearTimeout(retryT);
  try { peer?.destroy(); } catch { }
  conn = null;
  const p = peer = new Peer();
  const again = () => { if (p !== peer) return; peer = null; try { p.destroy(); } catch { } conn = null; tries++; showOffline(); retryT = setTimeout(connect, 2500); };
  const giveUp = setTimeout(again, 15000);
  p.on('open', () => {
    const c = p.connect(PEER_PREFIX + code, { serialization: 'json', reliable: true });
    c.on('open', () => { clearTimeout(giveUp); if (p !== peer) return; conn = c; tries = 0; lastPong = Date.now(); c.send({ t: 'hello', id: myId() }); });
    c.on('data', m => { if (p === peer) { lastPong = Date.now(); onMsg(m); } });
    c.on('close', () => { clearTimeout(giveUp); again(); });
    c.on('error', () => { clearTimeout(giveUp); again(); });
  });
  p.on('error', e => { if (conn?.open && e.type === 'network') return; clearTimeout(giveUp); again(); });
}
setInterval(() => {
  if (!conn?.open) return;
  send({ t: 'ping' });
  if (Date.now() - lastPong > 12000) connect();
}, 3000);
document.addEventListener('visibilitychange', () => { if (!document.hidden && code && step !== 'code') conn?.open ? send({ t: 'ping' }) : connect(); });

function onMsg(m) {
  if (!m || typeof m !== 'object') return;
  hideOffline();
  if (m.t === 'new') {
    me = null; editing = false;
    if (m.kicked) { draft.draw = []; return showName('선생님이 이름표를 뗐어요. 다시 만들어 주세요.'); }
    if (step !== 'draw' && step !== 'name') showName();
  } else if (m.t === 'me') {
    if (editing && !m.saved) return; // 고치는 중에 다시 연결된 것이라 그리던 그림을 지켜요
    me = { name: m.name, color: cleanColor(m.color), draw: cleanDraw(m.draw) };
    draft = { ...me, draw: me.draw.map(s => [...s]) }; editing = false;
    if (view.v === 'wait') showView();
  } else if (m.t === 'nameok') { if (step === 'name') showDraw(); }
  else if (m.t === 'dup') { showName(m.off ? null : `'${draft.name}' 이름이 벌써 있어요. 성이나 숫자를 붙여 주세요.`, m.off); }
  else if (m.t === 'full') { showName('이 반은 자리가 꽉 찼어요. 선생님께 말해 주세요.'); }
  else if (m.t === 'view') {
    view = m.view; view.endAt = view.ms ? Date.now() + view.ms : 0;
    if (!me) return;
    if (editing) { if (view.v === 'wait') return; if (pad?.strokes.length) sendCard(); editing = false; }
    showView();
  }
}
function showOffline() {
  if (step === 'code') return;
  let b = $('#net'); if (!b) { b = document.createElement('div'); b.id = 'net'; b.setAttribute('role', 'status'); document.body.append(b); }
  b.textContent = tries > 3 ? '아직 연결이 안 돼요. 방 번호와 와이파이를 확인해 주세요.' : '큰 화면을 찾고 있어요…';
  if (step === 'connect') showConnect();
}
const hideOffline = () => $('#net')?.remove();

/* ---------- 화면 ---------- */
function render(name, html) { step = name; clearInterval(timerT); if (name !== 'draw') pad = null; app.className = (name === 'code' ? 'start s-' : 's-') + name; app.innerHTML = html; }

function showCode(msg) {
  render('code', `${logoHTML()}
    <a class="quiet" href="host.html">선생님 화면 열기</a>${palHTML('wide')}${palHTML('bloom')}${sceneHTML(`<form class="held"><label for="c">큰 화면에 있는 번호 6개</label>
    <div class="row"><input id="c" class="big-in" inputmode="numeric" autocomplete="off" maxlength="6" placeholder="000000"><button class="btn go">들어가기</button></div>
    ${msg ? `<p class="warn" role="alert">${esc(msg)}</p>` : ''}</form>`)}`);
  $('form').onsubmit = e => {
    e.preventDefault(); const v = $('#c').value.replace(/\D/g, '');
    if (v.length !== 6) return showCode('번호 6개를 모두 눌러 주세요.');
    code = v; history.replaceState(null, '', '?c=' + code); showConnect(); connect();
  };
}
function showConnect() {
  render('connect', `${logoHTML()}<p class="say">들어가는 중이에요</p>${tries > 3 ? '<button class="btn plain">번호 다시 쓰기</button>' : ''}${palHTML('wide')}`);
  const b = $('.btn'); if (b) b.onclick = () => { const p = peer; peer = null; clearTimeout(retryT); p?.destroy(); hideOffline(); showCode(); };
}
function showName(msg, mine) {
  render('name', `<form class="tagform" style="--felt:${FELT[draft.color]}">
    <label for="n">내 이름</label>
    <input id="n" class="big-in" maxlength="${NAME_MAX}" autocomplete="off" enterkeyhint="next" value="${esc(draft.name)}">
    ${msg ? `<p class="warn">${esc(msg)}</p>` : ''}
    <div class="felts" role="group" aria-label="이름표 색">${FELT.map((c, i) => `<button type="button" aria-label="색 ${i + 1}" aria-pressed="${i === draft.color}" data-c="${i}" style="--c:${c}"></button>`).join('')}</div>
    ${mine ? `<p class="warn">'${esc(draft.name)}' 이름표가 벌써 있어요. 내가 만든 거예요?</p><div class="row"><button type="button" class="btn go" id="yes">네, 내 거예요</button><button type="button" class="btn plain" id="no">아니요</button></div>`
      : '<button class="btn go">얼굴 그리러 가기</button>'}
    </form>`);
  const f = $('form'), n = $('#n');
  n.oninput = () => { draft.name = cleanName(n.value); };
  $$('.felts button').forEach(b => b.onclick = () => { draft.color = +b.dataset.c; f.style.setProperty('--felt', FELT[draft.color]); $$('.felts button').forEach(x => x.setAttribute('aria-pressed', x === b)); });
  f.onsubmit = e => { e.preventDefault(); draft.name = cleanName(n.value); if (!draft.name) return showName('이름을 써 주세요.'); if (!mine) send({ t: 'name', name: draft.name }); };
  if (mine) { $('#yes').onclick = () => send({ t: 'claim', name: draft.name }); $('#no').onclick = () => showName('성이나 숫자를 붙여서 다르게 써 주세요.'); }
}
function showDraw() {
  render('draw', `<h2>${me ? '얼굴을 고쳐요' : '내 얼굴을 그려요'}</h2>
    <div class="frames" role="group" aria-label="얼굴 틀">${[...FRAMES, { name: '틀 없이' }].map((f, i) => `<button type="button" data-f="${i}" aria-label="${f.name}">${f.s ? `<svg viewBox="22 34 156 148" aria-hidden="true"><polyline points="${f.s.slice(2).join(' ')}"/></svg>` : '틀<br>없이'}</button>`).join('')}</div>
    <div class="padbox"><canvas id="pad" aria-label="그림 그리는 곳"></canvas></div>
    <div class="tools"><div class="inks" role="group" aria-label="색">${INKS.map((c, i) => `<button type="button" data-i="${i}" aria-label="${INK_NAMES[i]}" class="${i ? '' : 'eraser'}" style="--c:${c}">${i ? '' : '지우개'}</button>`).join('')}</div>
    <div class="row"><button class="btn plain" id="thick" aria-label="굵기 바꾸기"><i></i></button><button class="btn plain" id="undo">되돌리기</button><button class="btn go" id="done">다 그렸어요</button></div>
    <p class="warn" id="dw" role="status"></p></div>`);
  const had = frameOf(draft.draw);
  pad = makePad($('#pad'), had < 0 ? draft.draw : draft.draw.slice(1), () => $('#dw').textContent = '그림이 꽉 찼어요. 되돌리기를 누르면 더 그릴 수 있어요.');
  const frame = i => { pad.setFrame(FRAMES[i]?.s); $$('.frames button').forEach(b => b.setAttribute('aria-pressed', +b.dataset.f === i)); };
  $$('.frames button').forEach(b => b.onclick = () => frame(+b.dataset.f));
  frame(had >= 0 ? had : draft.draw.length ? FRAMES.length : 0);
  const widths = [7, 13, 24]; let w = 0;
  const pick = i => { pad.ink = i; $$('.inks button').forEach(b => b.setAttribute('aria-pressed', +b.dataset.i === i)); };
  const thick = () => { pad.width = widths[w]; $('#thick i').style.cssText = `width:${widths[w] + 3}px;height:${widths[w] + 3}px`; };
  $$('.inks button').forEach(b => b.onclick = () => pick(+b.dataset.i));
  $('#thick').onclick = () => { w = (w + 1) % 3; thick(); };
  $('#undo').onclick = () => { pad.undo(); $('#dw').textContent = ''; };
  $('#done').onclick = () => {
    if (!pad.strokes.length) return $('#dw').textContent = '눈, 코, 입을 그려 주세요.';
    if (!conn?.open) return $('#dw').textContent = '연결되면 다시 눌러 주세요. 그림은 그대로 있어요.';
    sendCard();
  };
  pick(1); thick();
}
function sendCard() { draft.draw = cleanDraw(pad.all()); send({ t: 'card', name: draft.name, color: draft.color, draw: draft.draw }); }

function makePad(cv, strokes, onFull) {
  const ctx = cv.getContext('2d'), P = { strokes: strokes.map(s => [...s]), ink: 1, width: 7 };
  let cur = null, pid = null, k = 1, full = false;
  const size = () => P.all().reduce((a, s) => a + s.length, 0);
  P.all = () => P.frame ? [[...P.frame], ...P.strokes] : P.strokes;
  P.setFrame = f => { P.frame = f; paint(); };
  let under; const seg = s => Crayon.stroke(ctx, s, under);
  const paint = () => { ctx.setTransform(k, 0, 0, k, 0, 0); under = Crayon.paper(ctx, P.frame, cv.width); ctx.fillStyle = under; ctx.fillRect(0, 0, 200, 200); P.strokes.forEach(seg); };
  const fit = () => { const r = cv.clientWidth * Math.min(devicePixelRatio || 1, 2); if (r) { cv.width = cv.height = r; k = r / 200; paint(); } };
  const at = e => { const r = cv.getBoundingClientRect(); return [e.clientX - r.left, e.clientY - r.top].map(v => Math.max(0, Math.min(200, Math.round(v / r.width * 200)))); };
  cv.onpointerdown = e => {
    if (pid !== null) return; e.preventDefault();
    if (size() > MAX_DRAW - 20) return onFull();
    pid = e.pointerId; try { cv.setPointerCapture(pid); } catch { } full = false;
    cur = [P.ink, P.ink ? P.width : Math.max(14, P.width * 2), ...at(e)]; P.strokes.push(cur); seg(cur);
  };
  cv.onpointermove = e => {
    if (e.pointerId !== pid || !cur || full) return;
    for (const ev of e.getCoalescedEvents?.().length ? e.getCoalescedEvents() : [e]) {
      const [x, y] = at(ev), n = cur.length;
      if (Math.hypot(x - cur[n - 2], y - cur[n - 1]) < 3) continue;
      cur.push(x, y); seg([cur[0], cur[1], cur[n - 2], cur[n - 1], x, y]);
    }
    if (size() >= MAX_DRAW) { full = true; onFull(); }
  };
  cv.onpointerup = cv.onpointercancel = e => { if (e.pointerId === pid) { pid = cur = null; } };
  P.undo = () => { P.strokes.pop(); cur = null; paint(); };
  new ResizeObserver(fit).observe(cv); fit();
  return P;
}

const bar = () => view.endAt ? '<div class="bar"><i></i></div>' : '';
function runBar() {
  const i = $('.bar i'); if (!i) return; const total = view.total || view.ms;
  const f = () => { i.style.setProperty('--left', Math.max(0, (view.endAt - Date.now()) / total)); }; f(); timerT = setInterval(f, 100);
}
function showView() {
  const V = view;
  if (V.v === 'wait') {
    render('wait', `<div class="mytag">${tagHTML(me, false, 480)}</div><p class="say">${esc(V.msg || '큰 화면을 봐요')}</p>
      <div class="row"><button class="btn plain" id="edit">얼굴 고치기</button><button class="btn plain" id="other">나 아니에요</button></div>${palHTML('wide')}`);
    $('#edit').onclick = () => { editing = true; draft = { ...me, draw: me.draw.map(s => [...s]) }; showDraw(); };
    $('#other').onclick = () => { if (!confirm(`${me.name} 친구가 아닌가요? 새 이름표를 만들어요.`)) return; store(idKey(), newId()); me = null; draft = { name: '', color: Math.random() * FELT.length | 0, draw: [] }; view = { v: 'wait' }; showConnect(); connect(); };
  } else if (V.v === 'pick') {
    render('pick', `${bar()}<h2>누구 얼굴일까요?</h2><div class="names">${V.opts.map((o, i) => `<button data-i="${i}">${esc(o)}</button>`).join('')}</div>`);
    choose('.names button', V.r);
  } else if (V.v === 'two') {
    render('two', `${bar()}<div class="duo">${[V.a, V.b].map((o, i) => `<button data-i="${i}" class="side${i}">${doodleHTML(o)}<b>${esc(o)}</b></button>`).join('')}</div>`);
    choose('.duo button', V.r);
  } else if (V.v === 'pull') {
    const T = V.team ? '백군' : '청군';
    render('pull', `<div class="pullbox team${V.team}"><h2>나는 ${T}</h2><p class="say">${V.go ? '왼쪽 오른쪽 번갈아 눌러요' : '선생님이 시작하면 눌러요'}</p>
      <div class="pulls"><button data-i="0" ${V.go ? '' : 'disabled'}>왼쪽</button><button data-i="1" ${V.go ? '' : 'disabled'}>오른쪽</button></div></div>`);
    if (V.go) {
      let last = -1, n = 0; const bs = $$('.pulls button');
      bs.forEach((b, i) => b.onpointerdown = e => { e.preventDefault(); if (i === last) return; last = i; n++; bs[i].classList.remove('next'); bs[1 - i].classList.add('next'); });
      timerT = setInterval(() => { if (n) { send({ t: 'pull', r: V.r, n }); n = 0; } }, 150);
    }
  } else { // say: 큰 글자 한마디
    render('say', `<div class="shout ${V.ok === true ? 'ok' : V.ok === false ? 'no' : ''}"><h1>${esc(V.title)}</h1>${V.sub ? `<p class="say">${esc(V.sub)}</p>` : ''}</div>`);
  }
  runBar();
}
function choose(sel, r) {
  const bs = $$(sel); const mark = i => { bs.forEach((b, j) => { b.disabled = true; b.classList.toggle('on', j === i); }); };
  if (Number.isInteger(view.chosen)) mark(view.chosen);
  bs.forEach((b, i) => b.onclick = () => { if (!conn?.open) return; view.chosen = i; send({ t: 'ans', r, a: i }); mark(i); });
}

keepAwake();
if (code.length === 6) { showConnect(); connect(); } else showCode();
