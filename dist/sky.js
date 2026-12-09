// Representação visual: o céu. Gera SVG a partir do catálogo e do progresso, sem saber de eventos ou rotas.
// Altura no céu = dificuldade (fundamentos perto do horizonte), brilho da estrela = nível de domínio.
import { REGION, SKILL, skillsIn, LEVELS } from './catalog.js';
import { level, training, standing, isGoal, pathTo } from './progress.js';

export const LEVEL_COLOR = ['#7a72a6', '#e0915a', '#dcd8f2', '#ffc94a', '#ff8fc7'];
const W = 360, ROW = 50, TOP = 58, BOTTOM = 70;

// semente determinística: o mesmo céu desenha sempre as mesmas estrelas de fundo
const rand = seed => { let h = 2166136261; for (const c of seed) h = Math.imul(h ^ c.charCodeAt(0), 16777619); return () => ((h = Math.imul(h ^ (h >>> 15), 2246822507) ^ Math.imul(h ^ (h >>> 13), 3266489909)) >>> 0) / 4294967296; };
const f = n => n.toFixed(1);

export function layout(regionId) {
  const region = REGION.get(regionId), list = skillsIn(regionId);
  const lo = Math.min(...list.map(s => s.alt)), hi = Math.max(...list.map(s => s.alt));
  const H = Math.round(TOP + (hi - lo) * ROW + BOTTOM);
  const px = Object.fromEntries(region.paths.map(p => [p.id, p.x]));
  const nodes = list.map(s => ({ s, x: 22 + (s.x ?? px[s.path]) * (W - 44), y: H - BOTTOM - (s.alt - lo) * ROW }));
  const byId = new Map(nodes.map(n => [n.s.id, n]));
  const headers = region.paths.map(p => {
    const own = nodes.filter(n => n.s.path === p.id && n.s.x == null);
    const top = (own.length ? own : nodes.filter(n => n.s.path === p.id)).reduce((a, b) => a.y < b.y ? a : b);
    if (p.base) return { id: p.id, name: p.name, x: 22 + p.x * (W - 44), y: H - 12, base: true };
    return { id: p.id, name: p.name, x: 22 + p.x * (W - 44), y: top.y - 24 };
  });
  return { W, H, nodes, byId, headers, region };
}

const sparkle = (r, inner = .38) => {
  const pts = [];
  for (let k = 0; k < 8; k++) { const a = -Math.PI / 2 + k * Math.PI / 4, rr = k % 2 ? r * inner : r; pts.push(`${f(Math.cos(a) * rr)} ${f(Math.sin(a) * rr)}`); }
  return `M${pts.join('L')}Z`;
};
export const DEFS = `<svg class="sky-defs" width="0" height="0" aria-hidden="true" focusable="false"><defs>
  ${LEVEL_COLOR.map((c, i) => `<radialGradient id="sky-g${i}"><stop offset="0" stop-color="${c}" stop-opacity="${i ? .55 : .3}"/><stop offset="1" stop-color="${c}" stop-opacity="0"/></radialGradient>`).join('')}
  <radialGradient id="sky-gr"><stop offset="0" stop-color="#ffe4c9" stop-opacity=".42"/><stop offset="1" stop-color="#ffe4c9" stop-opacity="0"/></radialGradient>
  <radialGradient id="sky-gt"><stop offset="0" stop-color="#ff7a33" stop-opacity=".5"/><stop offset="1" stop-color="#ff7a33" stop-opacity="0"/></radialGradient>
  <linearGradient id="sky-mestre" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#ff8fc7"/><stop offset="1" stop-color="#b7a5ff"/></linearGradient>
  <linearGradient id="spark-fill" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#ff7a33" stop-opacity=".28"/><stop offset="1" stop-color="#ff7a33" stop-opacity="0"/></linearGradient>
</defs></svg>`;

// Uma estrela. state: distant | reachable | conquered; lv 0–4; tr em treino; goal objetivo; scale para o céu inteiro.
export function starSvg({ x, y, state, lv, tr, goal, scale = 1, cls = '' }) {
  const k = scale, parts = [];
  if (state === 'distant' && !tr) parts.push(`<circle r="${f(2.5 * k)}" fill="${LEVEL_COLOR[0]}" opacity=".85"/>`);
  else if (lv > 0) {
    parts.push(`<circle r="${f((13 + lv * 3) * k)}" fill="url(#sky-g${lv})"/>`);
    if (lv === 4) parts.push(`<circle r="${f(11 * k)}" fill="none" stroke="url(#sky-mestre)" stroke-width="${f(1.2 * k)}" opacity=".9"/>`);
    parts.push(`<path d="${sparkle((6 + lv * 1.3) * k)}" fill="${LEVEL_COLOR[lv]}"/>`);
  } else if (tr) {
    parts.push(`<circle r="${f(12 * k)}" fill="url(#sky-gt)"/><circle r="${f(4.2 * k)}" fill="#ff7a33"/>`);
  } else parts.push(`<circle r="${f(11 * k)}" fill="url(#sky-gr)"/><circle r="${f(3.8 * k)}" fill="#ffe4c9"/>`);
  if (tr && scale >= 1) parts.push(`<circle class="sky-pulse" r="13" fill="none" stroke="#ff7a33" stroke-width="1.5"/>`);
  if (goal && scale >= 1) parts.push(`<circle r="17" fill="none" stroke="#ffc94a" stroke-width="1.2" stroke-dasharray="2.5 3.5" opacity=".9"/>`);
  return `<g class="sky-star ${cls}" transform="translate(${f(x)} ${f(y)})">${parts.join('')}</g>`;
}

const splitLabel = t => {
  if (t.length <= 11 || !t.includes(' ')) return [t];
  const mid = t.length / 2; let best = -1;
  for (let i = 0; i < t.length; i++) if (t[i] === ' ' && (best < 0 || Math.abs(i - mid) < Math.abs(best - mid))) best = i;
  return [t.slice(0, best), t.slice(best + 1)];
};
const textWidth = t => t.length * 6.4;

function backdrop(L, seed, horizon = true) {
  const r = rand(seed), dots = [];
  for (let i = 0; i < 46; i++) dots.push(`<circle cx="${f(r() * L.W)}" cy="${f(r() * (L.H - 40))}" r="${f(.5 + r() * .9)}" opacity="${(.12 + r() * .38).toFixed(2)}"/>`);
  // o horizonte é a montanha das versões anteriores, agora como silhueta topográfica no pé do céu
  const ridge = (o, amp, ph) => {
    const pts = []; for (let i = 0; i <= 36; i++) { const x = i / 36 * L.W; pts.push(`${f(x)} ${f(L.H - 26 - o + Math.sin(i * .55 + ph) * amp + Math.sin(i * 1.7 + ph * 2) * amp * .4)}`); }
    return `<path d="M${pts.join('L')}"/>`;
  };
  return `<g class="sky-dust" fill="#ffffff">${dots.join('')}</g>${horizon ? `<g class="sky-ridge">${ridge(0, 5, 1)}${ridge(9, 6, 2.4)}${ridge(19, 7, .3)}</g>` : ''}`;
}

// A constelação de uma região, com rótulos. opts: focusPath (destaca um caminho), goalIds (rota até objetivos)
export function regionSvg(s, regionId, { focusPath = null } = {}) {
  const L = layout(regionId);
  // rota dos objetivos: o objetivo e o que falta para ele, nesta região
  const route = new Set();
  for (const g of s.goals) { if (SKILL.get(g).region !== regionId) continue; route.add(g); pathTo(s, g).forEach(p => route.add(p.id)); }
  const dim = n => focusPath && n.s.path !== focusPath;
  const lines = [];
  for (const n of L.nodes) for (const [rid] of n.s.req) {
    const a = L.byId.get(rid);
    if (!a) continue;
    const lit = level(s, rid) > 0 && level(s, n.s.id) > 0, open = level(s, rid) > 0;
    const goal = route.has(n.s.id) && (route.has(rid) || level(s, rid) > 0);
    const cls = goal ? 'is-goal' : lit ? 'is-lit' : open ? 'is-open' : '';
    lines.push(`<line class="sky-line ${cls}${dim(n) || dim(a) ? ' is-dim' : ''}" x1="${f(a.x)}" y1="${f(a.y)}" x2="${f(n.x)}" y2="${f(n.y)}"/>`);
  }
  for (const n of L.nodes) for (const [rid] of n.s.rec) {
    const a = L.byId.get(rid);
    if (a) lines.push(`<line class="sky-line is-rec${dim(n) || dim(a) ? ' is-dim' : ''}" x1="${f(a.x)}" y1="${f(a.y)}" x2="${f(n.x)}" y2="${f(n.y)}"/>`);
  }
  const stars = L.nodes.map(n => starSvg({ x: n.x, y: n.y, state: standing(s, n.s.id), lv: level(s, n.s.id), tr: training(s, n.s.id), goal: isGoal(s, n.s.id), cls: dim(n) ? 'is-dim' : '' }));
  const labels = L.nodes.map(n => {
    const lines = splitLabel(n.s.short), w = Math.max(...lines.map(textWidth));
    let x = n.x, anchor = 'middle';
    if (x - w / 2 < 4) { x = 4; anchor = 'start'; } else if (x + w / 2 > L.W - 4) { x = L.W - 4; anchor = 'end'; }
    const st = training(s, n.s.id) ? 'training' : level(s, n.s.id) ? 'lit' : standing(s, n.s.id);
    return `<text class="sky-label${dim(n) ? ' is-dim' : ''}" data-state="${st}" x="${f(x)}" y="${f(n.y + 25)}" text-anchor="${anchor}">${lines.map((t, i) => `<tspan x="${f(x)}" dy="${i ? 13 : 0}">${t}</tspan>`).join('')}</text>`;
  });
  const heads = L.headers.map(h => `<text class="sky-path${focusPath && focusPath !== h.id ? ' is-dim' : ''}${focusPath === h.id ? ' is-focus' : ''}" x="${f(Math.min(Math.max(h.x, 34), L.W - 34))}" y="${f(h.y)}" text-anchor="middle">${h.name.toUpperCase()}</text>`);
  return { L, svg: `<svg class="sky-svg" viewBox="0 0 ${L.W} ${L.H}" aria-hidden="true" focusable="false">${backdrop(L, regionId)}<g>${lines.join('')}</g>${heads.join('')}${stars.join('')}${labels.join('')}</svg>` };
}

// Miniatura de uma constelação para o céu inteiro (sem rótulos)
export function miniSvg(s, regionId) {
  const L = layout(regionId);
  const lines = [];
  for (const n of L.nodes) for (const [rid] of n.s.req) {
    const a = L.byId.get(rid); if (!a) continue;
    const lit = level(s, rid) > 0 && level(s, n.s.id) > 0;
    lines.push(`<line class="sky-line ${lit ? 'is-lit' : level(s, rid) > 0 ? 'is-open' : ''}" vector-effect="non-scaling-stroke" x1="${f(a.x)}" y1="${f(a.y)}" x2="${f(n.x)}" y2="${f(n.y)}"/>`);
  }
  for (const n of L.nodes) for (const [rid] of n.s.rec) {
    const a = L.byId.get(rid);
    if (a) lines.push(`<line class="sky-line is-rec" vector-effect="non-scaling-stroke" x1="${f(a.x)}" y1="${f(a.y)}" x2="${f(n.x)}" y2="${f(n.y)}"/>`);
  }
  const stars = L.nodes.map(n => starSvg({ x: n.x, y: n.y, state: standing(s, n.s.id), lv: level(s, n.s.id), tr: training(s, n.s.id), scale: 2.1 }));
  // largura fixa (o céu inteiro tem a mesma escala em todas as constelações), altura recortada nas estrelas
  const ys = L.nodes.map(n => n.y), pad = 24;
  // altura mínima comum: constelações baixas (Mobilidade) não ficam ampliadas em relação às outras
  const lo = Math.min(...ys) - pad, hi = Math.max(...ys) + pad, h = Math.max(hi - lo, 300), y0 = (lo + hi) / 2 - h / 2, x0 = 0, w = L.W;
  return `<svg class="sky-mini" viewBox="${f(x0)} ${f(y0)} ${f(w)} ${f(h)}" preserveAspectRatio="xMidYMid meet" aria-hidden="true" focusable="false"><g>${lines.join('')}</g>${stars.join('')}</svg>`;
}

// A estrela grande da página de habilidade: um halo por nível, aceso conforme você domina.
export function masteryStar(lv, tr, fresh = 0) {
  const rings = [1, 2, 3, 4].map(n => {
    const on = lv >= n, r = 20 + n * 10;
    const stroke = !on ? '#4a426e' : n === 4 ? 'url(#sky-mestre)' : LEVEL_COLOR[n];
    return `<circle class="ms-ring${on ? ' is-on' : ''}${fresh === n ? ' is-new' : ''}" r="${r}" fill="none" stroke="${stroke}" stroke-width="${on ? 2.4 : 1.2}" ${on ? '' : 'stroke-dasharray="2 5"'}/>`;
  }).join('');
  const core = lv > 0 ? `<circle r="${18 + lv * 3}" fill="url(#sky-g${lv})"/><path class="ms-core" d="${sparkle(12 + lv * 2)}" fill="${LEVEL_COLOR[lv]}"/>`
    : tr ? `<circle r="20" fill="url(#sky-gt)"/><circle r="7" fill="#ff7a33"/>` : `<circle r="16" fill="url(#sky-gr)"/><circle r="6" fill="#ffe4c9"/>`;
  const burst = fresh ? Array.from({ length: 8 }, (_, i) => { const a = i * Math.PI / 4; return `<path class="ms-burst" style="--dx:${f(Math.cos(a) * 46)}px;--dy:${f(Math.sin(a) * 46)}px" d="${sparkle(4)}" fill="${LEVEL_COLOR[fresh] ?? '#ffc94a'}"/>`; }).join('') : '';
  return `<svg class="mastery-star" viewBox="-62 -62 124 124" aria-hidden="true" focusable="false">${rings}${core}${burst}</svg>`;
}

// Pequeno ícone de estrela no nível dado (listas, legendas)
export function pip(lv, state = lv ? 'conquered' : 'reachable', tr = false) {
  return `<svg class="pip" viewBox="-12 -12 24 24" aria-hidden="true" focusable="false">${starSvg({ x: 0, y: 0, state, lv, tr, scale: .9 })}</svg>`;
}

// Evolução das marcas ao longo do tempo
export function sparkline(records, unit) {
  if (!records?.length) return '';
  const w = 300, h = 70, pad = 8, vs = records.map(r => r.v), lo = Math.min(...vs), hi = Math.max(...vs);
  const x = i => records.length === 1 ? w / 2 : pad + i * (w - pad * 2) / (records.length - 1);
  const y = v => hi === lo ? h / 2 : h - pad - (v - lo) / (hi - lo) * (h - pad * 2 - 6);
  const pts = records.map((r, i) => `${f(x(i))} ${f(y(r.v))}`);
  const area = `M${f(x(0))} ${h}L${pts.join('L')}L${f(x(records.length - 1))} ${h}Z`;
  return `<svg class="spark" viewBox="0 0 ${w} ${h}" preserveAspectRatio="none" aria-hidden="true" focusable="false">
    <path d="${area}" fill="url(#spark-fill)"/><path d="M${pts.join('L')}" fill="none" stroke="#ff9a62" stroke-width="2" stroke-linejoin="round" vector-effect="non-scaling-stroke"/>
    ${records.map((r, i) => `<circle cx="${f(x(i))}" cy="${f(y(r.v))}" r="${i === records.length - 1 ? 3.5 : 2.2}" fill="${i === records.length - 1 ? '#ffc94a' : '#ff9a62'}" vector-effect="non-scaling-stroke"/>`).join('')}
  </svg>`;
}
export { LEVELS };
