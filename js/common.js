// 선생님 화면과 학생 화면이 함께 쓰는 것들
const PEER_PREFIX = 'irumpyo-nolja-';
const FELT = ['#FFD23F', '#FF93B4', '#7CC9F5', '#FF9A4D', '#C7A8F5', '#BCE35F', '#FFFFFF', '#5FD9C0'];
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
function svgDraw(d) {
  return '<svg viewBox="0 0 200 200" aria-hidden="true">' + (d || []).map(s => {
    let p = `M${s[2]} ${s[3]}`;
    if (s.length === 4) p += 'l.1 0'; else for (let i = 4; i < s.length; i += 2) p += `L${s[i]} ${s[i + 1]}`;
    return `<path d="${p}" fill="none" stroke="${INKS[s[0]]}" stroke-width="${s[1]}" stroke-linecap="round" stroke-linejoin="round"/>`;
  }).join('') + '</svg>';
}
// 이름표. back=true면 뒤집힌 모습(누군지 안 보임)
function tagHTML(p, back) {
  const size = p.name.length <= 3 ? 24 : p.name.length === 4 ? 20 : p.name.length === 5 ? 16 : 13.5;
  return `<span class="tag${back ? ' back' : ''}" style="--felt:${FELT[p.color]}"><span class="tag-in">` +
    (back ? '<span class="tag-q">?</span>' : `<span class="face">${svgDraw(p.draw)}</span><span class="tag-name" style="font-size:${size}cqw">${esc(p.name)}</span>`) +
    '</span></span>';
}
const faceHTML = p => `<span class="dot" style="--felt:${FELT[p.color]}">${svgDraw(p.draw)}</span>`;

async function keepAwake() {
  const on = async () => { try { if (document.visibilityState === 'visible') await navigator.wakeLock?.request('screen'); } catch { } };
  document.addEventListener('visibilitychange', on); on();
}
