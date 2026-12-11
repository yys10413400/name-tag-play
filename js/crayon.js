// 크레용: 종이 결에 걸려 군데군데 비는 선. 아이들 그림, 질문 그림, 제목, 밑줄이 모두 이걸로 그려져요.
const Crayon = (() => {
  const N = 256; let seed = 7;
  const rnd = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
  // 종이 결: 잔 알갱이와 큰 얼룩을 섞어요
  const fine = Float32Array.from({ length: N * N }, rnd), soft = new Float32Array(N * N);
  for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) {
    let a = 0, b = 0;
    for (let j = -1; j <= 1; j++) for (let i = -1; i <= 1; i++) a += fine[((y + j + N) % N) * N + (x + i + N) % N];
    for (let j = -2; j <= 2; j++) for (let i = -2; i <= 2; i++) b += fine[((y + j * 3 + N) % N) * N + (x + i * 3 + N) % N];
    soft[y * N + x] = (a / 9 - .5) * .75 + (b / 25 - .5) * .9 + .5;
  }
  const tiles = new Map();
  function tile(color, cover) {
    const key = color + cover; if (tiles.has(key)) return tiles.get(key);
    const c = document.createElement('canvas'); c.width = c.height = N;
    const g = c.getContext('2d'); g.fillStyle = color; g.fillRect(0, 0, N, N);
    const d = g.getImageData(0, 0, N, N), edge = .5 + (cover - .5) * .34;
    for (let i = 0; i < N * N; i++) d.data[i * 4 + 3] = Math.max(0, Math.min(1, (edge - soft[i]) * 22 + .5)) * 255;
    g.putImageData(d, 0, 0); tiles.set(key, c); return c;
  }
  const ink = (ctx, color, cover) => { const p = ctx.createPattern(tile(color, cover), 'repeat'); p.setTransform(new DOMMatrix().scale(.42)); return p; };

  // path: Path2D. 가운데는 진하게, 가장자리는 성기게 두 번 칠해요
  function line(ctx, color, w, path) {
    ctx.lineCap = ctx.lineJoin = 'round';
    ctx.strokeStyle = ink(ctx, color, .5); ctx.lineWidth = w; ctx.stroke(path);
    ctx.strokeStyle = ink(ctx, color, .93); ctx.lineWidth = w * .76; ctx.stroke(path);
  }
  // 안쪽을 지그재그로 슥슥 칠해요
  function scribble(ctx, color, w, path, W, H) {
    ctx.save(); ctx.clip(path);
    const z = new Path2D(), step = w * .8; let flip = false;
    for (let t = -H; t < W + H; t += step) { const a = [t, -6], b = [t - H * .55, H + 6]; const [p, q] = flip ? [b, a] : [a, b]; t === -H ? z.moveTo(...p) : z.lineTo(...p); z.lineTo(...q); flip = !flip; }
    line(ctx, color, w, z); ctx.restore();
  }
  function canvas(W, H, k) { const c = document.createElement('canvas'); c.width = W * k; c.height = H * k; const g = c.getContext('2d'); g.scale(k, k); return [c, g]; }

  // 그림 재료: ['선', 색, 굵기, 길] ['칠', 색, 굵기, 길] ['종이', 색, 길]
  const made = new Map();
  function art(key, W, H, items, k = 2) {
    if (made.has(key)) return made.get(key);
    const [c, g] = canvas(W, H, k);
    for (const [kind, color, a, b] of items) {
      const path = new Path2D(kind === '종이' ? a : b);
      if (kind === '종이') { g.fillStyle = color; g.fill(path); } else if (kind === '칠') scribble(g, color, a, path, W, H); else line(g, color, a, path);
    }
    const url = c.toDataURL(); made.set(key, url); return url;
  }

  // 아이들 그림 (획 배열)
  // under: 지우개가 지나간 자리에 다시 드러날 바탕(흰 종이와 얼굴 틀)
  function stroke(ctx, s, under) {
    const p = new Path2D(); p.moveTo(s[2], s[3]);
    if (s.length === 4) p.lineTo(s[2] + .1, s[3]); else for (let i = 4; i < s.length; i += 2) p.lineTo(s[i], s[i + 1]);
    if (s[0] === 0) { ctx.lineCap = ctx.lineJoin = 'round'; ctx.strokeStyle = under || '#fff'; ctx.lineWidth = s[1]; ctx.stroke(p); } else line(ctx, INKS[s[0]], s[1], p);
  }
  function paper(ctx, frame, size) {
    const [c, g] = canvas(200, 200, size / 200); g.fillStyle = '#fff'; g.fillRect(0, 0, 200, 200); if (frame) stroke(g, frame);
    const p = ctx.createPattern(c, 'no-repeat'); p.setTransform(new DOMMatrix().scale(200 / c.width)); return p;
  }
  function paint(ctx, d, size) {
    const f = frameOf(d) < 0 ? null : d[0], under = paper(ctx, f, size);
    ctx.fillStyle = under; ctx.fillRect(0, 0, 200, 200); (f ? d.slice(1) : d).forEach(s => stroke(ctx, s, under));
  }
  const kept = new WeakMap();
  function drawing(d, size = 320) {
    let m = kept.get(d); if (!m) kept.set(d, m = {});
    if (!m[size]) { const [c, g] = canvas(200, 200, size / 200); paint(g, d, size); m[size] = c.toDataURL(); }
    return m[size];
  }
  // 얼굴만 가위로 오려요: 선으로 둘러싸인 안쪽과 둘레의 흰 여백만 남겨요
  function cutout(d) {
    let m = kept.get(d); if (!m) kept.set(d, m = {});
    if (m.cut) return m.cut;
    const n = 320, [c, g] = canvas(200, 200, n / 200), [o, h] = canvas(200, 200, n / 200);
    h.lineCap = h.lineJoin = 'round';
    for (const s of d) if (s[0]) { h.lineWidth = s[1] + 10; h.beginPath(); h.moveTo(s[2], s[3]); if (s.length === 4) h.lineTo(s[2] + .1, s[3]); for (let i = 4; i < s.length; i += 2) h.lineTo(s[i], s[i + 1]); h.stroke(); }
    const px = h.getImageData(0, 0, n, n), a = px.data, out = new Uint8Array(n * n), todo = [];
    const go = i => { if (!out[i] && a[i * 4 + 3] < 128) { out[i] = 1; todo.push(i); } };
    for (let i = 0; i < n; i++) { go(i); go(n * (n - 1) + i); go(i * n); go(i * n + n - 1); }
    while (todo.length) { const i = todo.pop(), x = i % n; if (x) go(i - 1); if (x < n - 1) go(i + 1); if (i >= n) go(i - n); if (i < n * (n - 1)) go(i + n); }
    for (let i = 0; i < n * n; i++) if (!out[i]) a[i * 4 + 3] = 255;
    h.putImageData(px, 0, 0);
    paint(g, d, n); g.globalCompositeOperation = 'destination-in'; g.setTransform(1, 0, 0, 1, 0, 0); g.drawImage(o, 0, 0);
    return m.cut = c.toDataURL();
  }
  return { art, drawing, stroke, paper, cutout };
})();

/* ---------- 손으로 쓴 제목 ---------- */
const LETTERS = {
  이: ['M54 50C54 30 12 28 11 52C10 80 56 78 54 50', 'M78 10C79 40 77 64 79 94'],
  름: ['M22 8L77 10L75 27L25 28L24 45L80 43', 'M7 59L95 56', 'M27 70L76 69L74 96L28 97L27 70'],
  표: ['M19 14L83 11', 'M37 15L39 46', 'M66 14L63 45', 'M17 48L85 45', 'M38 58L39 81', 'M64 57L63 80', 'M6 85L95 82'],
  놀: ['M27 5L26 28L80 26', 'M52 33L52 48', 'M7 51L95 48', 'M24 61L77 60L75 76L26 77L26 95L81 93'],
};
function logoHTML() {
  const W = 530, items = []; let x = 0;
  for (const ch of '이름표 놀이') { if (ch === ' ') { x += 34; continue; } for (const d of LETTERS[ch]) { const p = new Path2D(); p.addPath(new Path2D(d), new DOMMatrix().translate(x + 8, 8)); items.push(['선', K, 15, p]); } x += 104 - (ch === '이' ? 6 : 0); }
  return `<h1 class="logo"><img src="${Crayon.art('logo', W + 20, 118, items)}" alt="이름표 놀이"></h1>`;
}

/* ---------- 색종이 친구들: 가위로 오린 몸에 크레용 얼굴 ---------- */
const K = '#1D1B1A', W_ = '#FFFFFF';
const eye = (x, y, r, dx = 0, dy = 0) => [
  ['종이', W_, `M${x - r} ${y - r * .3}L${x - r * .5} ${y - r * .95}L${x + r * .45} ${y - r}L${x + r} ${y - r * .25}L${x + r * .85} ${y + r * .6}L${x + r * .1} ${y + r}L${x - r * .8} ${y + r * .65}Z`],
  ['칠', K, 5, `M${x + dx - r * .45} ${y + dy}a${r * .45} ${r * .45} 0 1 0 ${r * .9} 0a${r * .45} ${r * .45} 0 1 0 ${-r * .9} 0z`],
];
const PALS = {
  // 길쭉한 빨강: 머리카락이 삐죽
  long: [200, 420, [
    ['선', K, 7, 'M74 62C66 40 58 30 48 24'], ['선', K, 7, 'M98 54C98 34 100 22 104 10'], ['선', K, 7, 'M122 60C130 40 140 32 152 28'],
    ['종이', '#E4472F', 'M52 78L78 54L118 50L150 72L162 130L158 250L168 420L36 420L44 260L38 140Z'],
    ...eye(76, 128, 25, 5, 4), ...eye(130, 122, 29, 3, 7), ['선', K, 7, 'M72 188C90 206 116 206 136 184'], ['선', K, 6, 'M92 200L93 214L106 214L107 201'],
  ]],
  // 납작한 노랑: 한쪽 눈을 찡긋
  wide: [360, 260, [
    ['종이', '#F5BE2E', 'M8 260L20 168L62 96L128 52L206 44L282 78L334 148L352 260Z'],
    ['종이', '#F5BE2E', 'M64 100L52 44L112 62Z'], ['종이', '#F5BE2E', 'M252 66L306 34L304 104Z'],
    ...eye(130, 142, 27, 6, -3), ['선', K, 8, 'M204 142C216 128 236 128 248 144'], ['선', K, 7, 'M140 196C164 218 200 218 224 194'],
    ['칠', '#EE7F9B', 9, 'M74 180a17 12 0 1 0 34 0a17 12 0 1 0 -34 0z'], ['칠', '#EE7F9B', 9, 'M258 180a17 12 0 1 0 34 0a17 12 0 1 0 -34 0z'],
  ]],
  // 뾰족한 파랑: 눈이 하나, 이가 삐뚤
  peak: [260, 340, [
    ['종이', '#2E63C8', 'M10 340L52 196L96 84L134 14L168 96L214 212L252 340Z'],
    ...eye(134, 148, 38, -8, 6), ['선', W_, 7, 'M84 232C112 250 152 250 186 228'], ['종이', W_, 'M112 242L128 246L122 264Z'], ['종이', W_, 'M146 246L164 240L160 260Z'],
    ['선', '#F5BE2E', 7, 'M76 290L92 306L108 290L124 306L140 290L156 306L172 290L188 306'],
  ]],
  // 꽃잎 모양 분홍: 깜짝 놀람
  bloom: [280, 300, [
    ['종이', '#2B8F52', 'M128 190L152 190L160 300L122 300Z'],
    ['종이', '#F39DB4', 'M138 8L176 22L188 54L228 46L258 76L248 114L270 148L250 186L212 190L196 224L154 232L132 208L96 226L62 206L58 170L22 152L20 110L50 88L50 48L88 34L112 40Z'],
    ...eye(104, 108, 24, 0, -5), ...eye(168, 106, 24, 0, -5), ['칠', K, 6, 'M122 160a16 20 0 1 0 32 0a16 20 0 1 0 -32 0z'],
  ]],
};
const pal = name => Crayon.art('pal-' + name, PALS[name][0], PALS[name][1], PALS[name][2]);
// 이름표를 두 손으로 든 큰 친구. inner는 이름표(.held)예요
const HERO = '#E4472F';
const sceneHTML = inner => `<div class="scene"><img class="pal" src="${Crayon.art('hero', 1000, 900, [
  ['선', K, 12, 'M330 78C312 44 296 30 270 22'], ['선', K, 12, 'M400 56C396 30 402 16 412 4'], ['선', K, 12, 'M470 66C486 36 500 28 524 24'],
  ['종이', HERO, 'M76 900L96 600L130 300L212 150L340 76L520 54L700 82L826 170L894 330L920 600L944 900Z'],
  ...eye(400, 164, 56, 10, 8), ...eye(560, 158, 64, -8, 12), ['선', K, 12, 'M404 248C446 282 520 284 566 242'], ['선', K, 11, 'M462 270L464 296L490 296L491 272'],
], 1.5)}" alt="">${inner}<img class="pal hands" src="${Crayon.art('hands', 1000, 900, [
  ['종이', HERO, 'M112 352L168 342L186 376L178 414L130 420L104 390Z'], ['종이', HERO, 'M828 322L886 330L900 378L870 412L818 404L808 358Z'],
  ['선', K, 7, 'M146 360L180 362'], ['선', K, 7, 'M148 384L184 386'], ['선', K, 7, 'M814 348L848 346'], ['선', K, 7, 'M812 370L848 370'],
], 1.5)}" alt=""></div>`;
const palHTML = (name, cls = '') => `<img class="pal ${name} ${cls}" src="${pal(name)}" alt="">`;

/* ---------- 질문 그림 (손으로 그린 30개) ---------- */
const DOODLES = (() => {
  const [k, br, r, o, y, g, b, v, p, s, gr] = INKS.slice(1), w = '#fff';
  const c = (x, yy, q, q2 = q) => `M${x - q} ${yy}a${q} ${q2} 0 1 0 ${2 * q} 0a${q} ${q2} 0 1 0 ${-2 * q} 0z`;
  const L = (col, d, t = 7) => ['선', col, t, d], F = (col, d, t = 12) => ['칠', col, t, d], P = (col, d) => ['종이', col, d];
  const dot = (x, yy, col = k, t = 11) => L(col, `M${x} ${yy}l.1 0`, t);
  const S = (col, d) => [F(col, d), L(k, d, 6)];
  const cloud = 'M48 92C22 90 24 56 52 58C54 26 100 20 112 48C140 34 168 56 156 78C154 92 140 94 130 93Z';
  return {
    피자: [...S(y, 'M28 52C76 28 126 28 172 54L98 182Z'), L(br, 'M26 48C76 22 126 22 176 50', 17), F(r, c(78, 82, 13)), F(r, c(124, 84, 13)), F(r, c(99, 126, 12)), L(g, 'M98 62L108 68', 6), L(g, 'M86 108L80 114', 6)],
    치킨: [L(gr, 'M74 128L40 162', 16), dot(34, 158, gr, 22), dot(45, 172, gr, 22), ...S(o, 'M66 132C32 84 74 26 128 38C176 50 182 112 138 134C112 146 88 146 66 132Z'), L(br, 'M96 66C112 56 130 58 142 70', 7), L(br, 'M92 92L104 98', 7), L(br, 'M128 102L140 94', 7)],
    강아지: [...S(s, c(100, 106, 56, 54)), ...S(br, 'M54 66C24 62 14 104 30 130C46 134 54 112 56 92Z'), ...S(br, 'M146 66C176 62 188 102 172 130C156 134 148 112 146 92Z'), dot(80, 98), dot(122, 98), F(k, c(101, 120, 10, 7), 6), L(k, 'M101 126C98 142 84 142 78 134M101 126C104 142 118 142 124 134', 5), F(p, 'M94 141L110 141L106 160L97 160Z', 7)],
    고양이: [...S(o, 'M48 74L44 22L82 48C94 44 108 44 120 48L158 22L154 74C172 120 148 164 100 164C52 164 30 118 48 74Z'), L(br, 'M100 46L100 66M84 50L86 66M116 50L114 66', 6), dot(78, 98), dot(124, 98), F(p, 'M93 114L109 114L101 124Z', 6), L(k, 'M101 124C98 136 86 136 82 130M101 124C104 136 116 136 120 130', 5), L(k, 'M18 108L54 114M16 130L54 126M184 108L148 114M186 130L148 126', 4)],
    여름: [...S(y, c(100, 100, 42)), L(o, 'M100 42L99 14M100 158L102 186M42 100L14 102M158 100L186 98M59 59L40 38M141 59L162 40M59 141L38 160M141 141L160 162', 10), dot(86, 94), dot(114, 94), L(k, 'M84 110C92 120 108 120 116 110', 6)],
    겨울: [L(k, c(100, 138, 46, 42), 7), L(k, c(100, 72, 30), 7), F(k, 'M76 44L80 12L122 14L124 46Z', 10), L(k, 'M64 46L138 47', 9), dot(90, 68, k, 8), dot(110, 68, k, 8), L(o, 'M100 76L120 82', 8), L(r, 'M74 98C92 108 112 108 128 96M118 104L128 134', 13), L(br, 'M56 128L22 100M144 128L178 98', 7), dot(100, 132, k, 8), dot(100, 152, k, 8)],
    딸기: [...S(r, 'M38 72C48 46 84 50 100 60C118 48 154 46 163 74C170 116 126 168 100 182C72 168 30 112 38 72Z'), F(g, 'M100 62L62 70L74 48L54 34L86 36L102 14L116 38L148 34L128 50L140 70Z', 9), ...[[70, 92], [100, 88], [130, 92], [84, 116], [116, 118], [100, 146]].map(([a, d]) => dot(a, d, y, 8))],
    수박: [F(r, 'M22 76L180 70C180 170 30 180 22 76Z'), L(g, 'M18 78C28 186 178 176 184 70', 15), L(k, 'M16 78L186 70', 6), ...[[64, 98], [100, 92], [138, 96], [82, 126], [120, 124]].map(([a, d]) => L(k, `M${a} ${d}l2 7`, 8))],
    바다: [...S(r, 'M100 22L100 104L50 100Z'), ...S(y, 'M108 40L108 102L148 100Z'), L(br, 'M104 14L104 116', 7), ...S(br, 'M44 116L160 114L140 142L64 144Z'), L(b, 'M10 152C28 138 40 138 56 152C74 166 86 138 104 152C120 166 136 138 152 152C168 164 180 148 192 148', 10), L(b, 'M14 176C30 164 44 164 58 176C74 188 90 164 106 176C122 188 138 164 156 176C168 184 180 174 190 174', 10)],
    산: [F(y, c(154, 46, 20)), ...S(g, 'M84 168L138 78L194 168Z'), ...S(g, 'M8 170L76 40L140 170Z'), P(w, 'M57 76L76 40L94 77L84 70L76 80L66 70Z'), L(k, 'M57 76L76 40L94 77L84 70L76 80L66 70Z', 5)],
    라면: [L(y, 'M50 88C54 66 66 66 70 86C74 64 88 64 92 86C96 62 110 64 114 86C118 64 132 64 136 86C140 68 148 70 150 88', 8), L(br, 'M96 74L176 14M112 80L190 34', 7), ...S(r, 'M22 92L180 90C176 140 144 158 136 160L66 162C50 156 24 136 22 92Z'), L(w, 'M50 116C70 130 130 130 150 114', 7), L(gr, 'M60 50C52 40 68 34 60 20M90 46C82 36 98 30 90 16', 5)],
    김밥: [L(k, c(100, 100, 66, 62), 18), ...S(y, 'M78 84L102 82L102 104L80 106Z'), F(o, c(120, 92, 12), 9), F(g, c(92, 122, 13), 9), F(r, c(120, 118, 11), 9), ...[[62, 92], [66, 122], [96, 62], [130, 66], [144, 108], [116, 146], [82, 144]].map(([a, d]) => dot(a, d, gr, 6))],
    축구: [L(k, c(100, 100, 74), 8), F(k, 'M100 70L130 92L118 126L82 126L70 92Z', 9), L(k, 'M100 70L100 28M130 92L170 78M118 126L142 160M82 126L58 160M70 92L30 78', 7), F(k, 'M82 28L118 28L101 42Z', 7), F(k, 'M172 78L172 112L158 94Z', 7), F(k, 'M28 78L28 112L42 94Z', 7)],
    그림: [P(w, 'M24 36L148 28L156 164L32 170Z'), L(k, 'M24 36L148 28L156 164L32 170Z', 6), L(g, 'M40 142C64 118 80 148 104 128C118 118 132 134 142 130', 10), F(y, c(62, 66, 13), 8), L(r, 'M104 106L104 74L122 56L138 72L138 106Z', 7), ...S(b, 'M130 172L168 98L184 106L148 180Z'), F(k, 'M168 98L180 78L184 106Z', 6)],
    초콜릿: [...S(br, 'M46 18L152 14L156 110L48 114Z'), L(k, 'M82 18L84 112M118 16L120 112M48 64L154 60', 5), ...S(r, 'M40 104L62 112L80 102L100 112L120 102L140 110L162 100L166 182L44 186Z'), L(y, 'M62 146L146 142', 9)],
    사탕: [...S(p, 'M62 88L14 58L22 100L12 140L60 114Z'), ...S(p, 'M140 88L186 56L180 100L190 140L140 114Z'), ...S(r, c(100, 100, 44)), L(w, 'M100 100C108 90 120 100 112 112C100 126 78 114 80 96C84 74 112 70 126 84', 8)],
    아침: [F(o, 'M50 126C50 60 152 60 152 126Z'), L(k, 'M50 126C50 60 152 60 152 126', 6), L(y, 'M100 52L100 22M54 68L34 46M148 68L168 46M34 104L8 96M168 104L194 96', 10), L(g, 'M8 130L194 128', 10), L(g, 'M30 152L172 150M58 172L146 171', 8)],
    밤: [...S(y, 'M112 24C66 30 42 70 50 112C60 160 116 180 154 148C114 150 88 122 88 88C88 62 96 40 112 24Z'), L(b, 'M150 40L150 66M137 53L163 53', 7), L(b, 'M168 94L168 112M159 103L177 103', 6), L(b, 'M128 88L128 100M122 94L134 94', 5)],
    공룡: [...S(g, 'M44 42C56 22 90 28 86 54C82 80 78 94 92 98C128 88 152 104 160 126C168 142 180 148 194 146C180 166 160 162 150 152L148 176L130 176L126 154L98 156L96 178L78 178L74 148C52 130 58 92 58 70C46 70 32 62 44 42Z'), dot(62, 46, k, 8), L(o, 'M94 90L104 72L112 90L124 72L132 94L146 82L150 106', 8), L(k, 'M44 60L58 62', 5)],
    유니콘: [L(k, 'M78 62C60 76 40 106 30 124C26 138 42 150 56 142C70 132 82 132 94 130C92 154 84 168 76 184M78 62C92 48 112 46 126 56C158 80 164 130 164 184', 7), ...S(y, 'M82 58L66 8L102 50Z'), L(p, 'M112 50C128 66 120 78 136 88C150 98 138 112 154 124C166 134 154 150 170 162', 15), L(v, 'M124 48C146 60 140 76 156 88C168 98 162 112 174 122', 11), L(k, 'M100 52L112 28L120 52', 6), dot(84, 92, k, 10), dot(44, 130, p, 8)],
    자전거: [L(k, c(48, 130, 36), 8), L(k, c(154, 130, 36), 8), L(r, 'M48 130L78 78L130 76L100 130L48 130M78 78L100 130M154 130L126 58', 9), L(k, 'M126 58L148 50M66 70L92 70', 10), dot(100, 130, k, 14)],
    킥보드: [L(b, 'M36 150L132 148L150 46', 13), L(k, 'M124 42L178 50', 12), ...S(r, c(42, 164, 16)), ...S(r, c(142, 164, 16)), L(y, 'M60 140L112 139', 7)],
    아이스크림: [...S(o, 'M58 98L144 96L102 188Z'), L(br, 'M72 104L114 158M100 100L128 132M130 102L90 160M102 102L78 136', 5), ...S(p, 'M48 96C40 64 62 54 70 56C74 24 128 22 134 54C154 54 162 82 152 96C138 108 128 94 118 102C104 112 96 96 84 104C70 112 60 104 48 96Z'), F(r, c(102, 24, 11), 8), L(w, 'M78 66C82 54 90 48 98 48', 7)],
    케이크: [...S(p, 'M34 92L166 88L168 128L34 132Z'), ...S(y, 'M30 130L170 128L172 172L30 176Z'), L(w, 'M36 94C46 112 56 112 66 96C76 114 88 112 98 94C108 112 120 112 130 94C140 110 154 108 164 92', 9), L(b, 'M70 88L70 50M102 86L102 46M134 86L134 50', 9), L(o, 'M70 38L70 28M102 34L102 24M134 38L134 28', 10)],
    놀이공원: [L(k, 'M100 88L62 184M100 88L140 184', 8), L(b, c(100, 88, 62), 8), L(gr, 'M100 26L100 150M38 88L162 88M56 44L144 132M144 44L56 132', 5), ...[[100, 26, r], [146, 44, y], [162, 88, g], [144, 132, v], [100, 150, o], [56, 132, p], [38, 88, r], [56, 44, g]].map(([a, d, q]) => dot(a, d, q, 22))],
    동물원: [F(br, 'M100 16L122 32L148 28L154 54L180 66L172 92L188 114L166 132L162 160L134 160L112 180L90 164L62 172L50 146L24 138L30 110L12 90L32 70L34 42L62 42L76 22Z', 13), P(o, c(100, 98, 48)), L(k, c(100, 98, 48), 6), dot(82, 88), dot(118, 88), F(k, 'M91 104L109 104L100 114Z', 6), L(k, 'M100 114C96 126 84 126 80 120M100 114C104 126 116 126 120 120', 5)],
    노래하기: [...S(gr, c(74, 64, 34)), L(k, 'M50 50L96 82M60 38L104 68M48 74L70 92', 4), ...S(b, 'M88 94L104 80L160 162L146 176Z'), L(k, 'M140 60L140 22L172 16L172 50', 6), dot(133, 62, k, 16), dot(165, 52, k, 16)],
    춤추기: [...S(s, c(98, 40, 22)), L(k, 'M78 34C84 16 112 14 120 34', 12), L(r, 'M98 66L94 112', 22), L(s, 'M92 78L54 56L44 28M106 78L146 92L164 66', 9), L(b, 'M92 118L62 142L70 180M98 118L130 138L162 128', 12), L(v, 'M24 96C34 106 24 116 34 126M172 150C182 160 172 170 182 180', 6)],
    '비 오는 날': [F(gr, cloud), L(k, cloud, 6), L(b, 'M52 110L44 130M84 108L76 130M116 110L108 130M146 106L138 128M62 146L54 168M96 146L88 168M128 146L120 168', 9)],
    '눈 오는 날': [L(k, cloud, 7), ...[[50, 122], [92, 116], [134, 122], [70, 160], [114, 158]].map(([a, d]) => L(b, `M${a} ${d - 12}L${a} ${d + 12}M${a - 11} ${d - 6}L${a + 11} ${d + 6}M${a + 11} ${d - 6}L${a - 11} ${d + 6}`, 5))],
  };
})();
const doodleHTML = name => Object.hasOwn(DOODLES, name) ? `<img class="doodle" src="${Crayon.art('d-' + name, 200, 200, DOODLES[name])}" alt="">` : '';

/* ---------- 화면 곳곳의 크레용 자국 ---------- */
{
  const wavy = (W, y, a, n) => { let d = `M6 ${y}`; for (let i = 1; i <= n; i++) { const j = Math.sin(i * 12.9) ; d += `L${(6 + (W - 12) * (i + j * .28) / n).toFixed(1)} ${(y + (i % 2 ? -a : a) * (.75 + j * .45)).toFixed(1)}`; }; return d; };
  const set = (n, u) => document.documentElement.style.setProperty(n, `url(${u})`);
  set('--time', Crayon.art('time', 1200, 30, [['선', '#E4472F', 11, wavy(1200, 15, 7, 64)]], 1.5));
  set('--rope', Crayon.art('rope', 900, 26, [['선', '#C08A4B', 18, 'M-20 13L920 13'], ['선', '#7A4A2B', 5, Array.from({ length: 38 }, (_, i) => `M${i * 24} 20L${i * 24 + 12} 6`).join('')]], 1.5));
  set('--midline', Crayon.art('midline', 20, 300, [['선', K, 8, 'M10 8C7 90 13 190 9 292']]));
}
