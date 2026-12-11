// 선생님 화면과 학생 화면이 함께 쓰는 것들
const PEER_PREFIX = 'irumpyo-nolja-';
const FELT = ['#F5BE2E', '#F39DB4', '#6F9BEA', '#F08A3C', '#BBA3E0', '#A9CF5B', '#FFFFFF', '#E9705A']; // 색종이
const INKS = ['#FFFFFF', '#1B1B1B', '#7A4A2B', '#E8372C', '#FF8A1F', '#FFD000', '#2FA84F', '#2B7DE0', '#8A4FD0', '#FF7FA8', '#FFD9B8', '#9AA3A8'];
const INK_NAMES = ['지우개', '검정', '갈색', '빨강', '주황', '노랑', '초록', '파랑', '보라', '분홍', '살구', '회색'];
const MAX_DRAW = 3000; // 그림 한 장의 숫자 개수 한도 (한 번에 보낼 수 있는 크기에 맞춤)
const NAME_MAX = 6;

const $ = (s, el = document) => el.querySelector(s);
const $$ = (s, el = document) => [...el.querySelectorAll(s)];
const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const shuffle = a => { a = [...a]; for (let i = a.length - 1; i > 0; i--) { const j = Math.random() * (i + 1) | 0; [a[i], a[j]] = [a[j], a[i]]; } return a; };
const cleanName = s => String(s ?? '').replace(/\s+/g, '').slice(0, NAME_MAX);
const cleanColor = c => Number.isInteger(c) && c >= 0 && c < FELT.length ? c : 0;
const load = (k, d) => { try { return JSON.parse(localStorage.getItem(k)) ?? d; } catch { return d; } };
const store = (k, v) => { try { localStorage.setItem(k, JSON.stringify(v)); return true; } catch { return false; } };

// 그림 = 획의 배열. 획 = [색, 굵기, x, y, x, y, ...] (좌표 0~200)
function cleanDraw(raw) {
  const out = []; let n = 0;
  if (!Array.isArray(raw)) return out;
  for (const s of raw) {
    if (!Array.isArray(s) || s.length < 4) continue;
    const t = s.slice(0, MAX_DRAW).map(v => Math.max(0, Math.min(200, Math.round(Number(v) || 0))));
    if (t.length % 2) t.pop();
    t[0] = Math.min(t[0], INKS.length - 1); t[1] = Math.max(2, Math.min(t[1], 40));
    if ((n += t.length) > MAX_DRAW + 100) break;
    out.push(t);
  }
  return out;
}
// 얼굴 틀: 그림의 첫 획으로 들어가요. 지우개로 문질러도 틀은 남아요
const FRAMES = [['둥근 얼굴', 57, 61, 2, 0], ['갸름한 얼굴', 50, 66, 2, .1], ['네모난 얼굴', 56, 58, 3.6, 0], ['뾰족한 턱', 57, 64, 2, .34]].map(([name, rx, ry, n, chin]) => {
  const s = [1, 5], cy = 106, bend = v => Math.sign(v) * Math.abs(v) ** (2 / n);
  const at = a => { const y = bend(Math.sin(a)), x = bend(Math.cos(a)) * (1 - chin * Math.max(0, y) ** 1.5); return [100 + x * rx, cy + y * ry]; };
  const ear = side => Array.from({ length: 8 }, (_, i) => (i / 7 - .5) * 3.5).map(a => [100 + side * (rx + 11 * Math.cos(a)), cy + 13 * Math.sin(a)]);
  const P = Math.PI, arc = (a, b) => Array.from({ length: 15 }, (_, i) => at(a + (b - a) * i / 14));
  for (const [x, y] of [...ear(1), ...arc(.22, P - .22), ...ear(-1).reverse(), ...arc(P + .22, 2 * P - .22), ear(1)[0]]) s.push(Math.round(x), Math.round(y));
  return { name, s };
});
const frameOf = d => d.length ? FRAMES.findIndex(f => f.s.length === d[0].length && f.s.every((v, i) => v === d[0][i])) : -1;
const svgDraw = (d, size) => `<img src="${Crayon.drawing(d, size)}" alt="">`;
// 이름표. back=true면 뒤집힌 모습(누군지 안 보임)
function tagHTML(p, back, size) {
  const fs = p.name.length <= 3 ? 20 : p.name.length === 4 ? 18 : p.name.length === 5 ? 15.5 : 13;
  return `<span class="tag${back ? ' back' : ''} c${(p.color + p.name.length) % 3}" style="--felt:${FELT[p.color]}"><span class="tag-in">` +
    (back ? `<img class="tag-q" src="${Crayon.art('q', 100, 150, [['선', '#1D1B1A', 15, 'M20 44C22 4 84 6 82 46C80 72 50 72 50 102'], ['선', '#1D1B1A', 19, 'M50 134l1 1']])}" alt="">`
      : `<span class="face">${svgDraw(p.draw, size)}</span><span class="tag-name" style="font-size:${fs}cqw">${esc(p.name)}</span>`) + '</span></span>';
}
const faceHTML = p => `<span class="dot" style="--felt:${FELT[p.color]}">${svgDraw(p.draw, 200)}</span>`;

async function keepAwake() {
  const on = async () => { try { if (document.visibilityState === 'visible') await navigator.wakeLock?.request('screen'); } catch { } };
  document.addEventListener('visibilitychange', on); on();
}
