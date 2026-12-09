// Progresso do usuário: estado, migração, histórico e o que dá para deduzir dele.
// Nada aqui toca o DOM; o armazenamento entra como parâmetro (localStorage no app, um objeto nos testes).
import { SKILLS, SKILL, LEVELS, V1_IDS, childrenOf, levelForMark } from './catalog.js';

export const KEY = 'gravidade.atlas.v2';
export const V1_KEY = 'gravidade.skill.v1';
const RECORD_LIMIT = 40, EVENT_LIMIT = 80;

// Estado:
// { v: 2,
//   skills:  { [id]: { lv: 0–4, tr: true? } }      nível e "em treino" são independentes
//   goals:   [id]                                    objetivos escolhidos
//   records: { [id]: [{ t, v, s }] }                 marcas: valor da melhor série e número de séries
//   events:  [{ t, id, k: 'lv', from, to }]          marcos (mudanças de nível) para a linha do tempo
//   assessed: t | null, migrated: { n, t, seen } | null }
export const empty = () => ({ v: 2, skills: {}, goals: [], records: {}, events: [], assessed: null, migrated: null });

const clean = raw => {
  const s = empty();
  if (!raw || typeof raw !== 'object') return s;
  for (const [id, e] of Object.entries(raw.skills ?? {})) {
    if (!SKILL.has(id) || !e || typeof e !== 'object') continue;
    const lv = Number.isInteger(e.lv) && e.lv >= 0 && e.lv <= 4 ? e.lv : 0;
    if (lv || e.tr) s.skills[id] = e.tr ? { lv, tr: true } : { lv };
  }
  s.goals = Array.isArray(raw.goals) ? [...new Set(raw.goals.filter(id => SKILL.has(id)))].slice(0, 6) : [];
  for (const [id, list] of Object.entries(raw.records ?? {})) {
    if (!SKILL.has(id) || !Array.isArray(list)) continue;
    const ok = list.filter(r => r && Number.isFinite(r.t) && Number.isFinite(r.v) && r.v > 0 && r.v < 100000 && (r.s == null || (Number.isInteger(r.s) && r.s >= 1 && r.s <= 20)))
      .map(r => ({ t: r.t, v: r.v, s: r.s ?? 1 })).slice(-RECORD_LIMIT);
    if (ok.length) s.records[id] = ok;
  }
  s.events = Array.isArray(raw.events) ? raw.events.filter(e => e && SKILL.has(e.id) && Number.isFinite(e.t) && e.k === 'lv' && Number.isInteger(e.to)).slice(-EVENT_LIMIT) : [];
  s.assessed = Number.isFinite(raw.assessed) ? raw.assessed : null;
  s.migrated = raw.migrated && Number.isInteger(raw.migrated.n) ? { n: raw.migrated.n, t: raw.migrated.t, seen: !!raw.migrated.seen } : null;
  return s;
};

// v1 guardava { id: 'active' | 'done' }. "done" vira Bronze (o usuário revisa), "active" vira em treino.
// Nada é deduzido além do que estava marcado.
export function migrateV1(v1, t = Date.now()) {
  const s = empty();
  if (!v1 || typeof v1 !== 'object' || Array.isArray(v1)) return s;
  let n = 0;
  for (const [old, status] of Object.entries(v1)) {
    const id = V1_IDS[old];
    if (!id || !['active', 'done'].includes(status)) continue;
    const prev = s.skills[id] ?? { lv: 0 };
    if (status === 'done') { prev.lv = Math.max(prev.lv, 1); n++; s.events.push({ t, id, k: 'lv', from: 0, to: 1 }); }
    if (status === 'active' && prev.lv === 0) prev.tr = true;
    s.skills[id] = prev;
  }
  if (Object.keys(s.skills).length) s.migrated = { n, t, seen: false };
  return s;
}

export function load(storage) {
  try {
    const raw = storage.getItem(KEY);
    if (raw) return clean(JSON.parse(raw));
    const old = storage.getItem(V1_KEY);
    // a chave antiga fica intacta: se precisar voltar para a 1.x, nada se perdeu
    if (old) { const s = migrateV1(JSON.parse(old)); save(storage, s); return s; }
  } catch {}
  return empty();
}
export function save(storage, s) { try { storage.setItem(KEY, JSON.stringify(s)); return true; } catch { return false; } }

// ---------- leitura ----------
export const level = (s, id) => s.skills[id]?.lv ?? 0;
export const training = (s, id) => !!s.skills[id]?.tr;
export const isGoal = (s, id) => s.goals.includes(id);
export const unmet = (s, skill) => skill.req.filter(([id, min]) => level(s, id) < min);
// conquered: já tem nível · reachable: pré-requisitos atendidos · distant: falta pré-requisito
export function standing(s, id) {
  const skill = SKILL.get(id);
  if (level(s, id) > 0) return 'conquered';
  return unmet(s, skill).length ? 'distant' : 'reachable';
}
// melhor marca: a maior série; empate, a com mais séries
export const best = (s, id) => (s.records[id] ?? []).reduce((b, r) => (!b || r.v > b.v || (r.v === b.v && r.s > b.s)) ? r : b, null);
export const bestValue = (s, id) => (s.records[id] ?? []).reduce((m, r) => Math.max(m, r.v), 0);

// O que falta para chegar a uma habilidade: pré-requisitos necessários ainda não atendidos,
// em cadeia, do mais básico ao mais próximo. Cada item diz o nível que precisa.
export function pathTo(s, id) {
  const need = new Map(), order = [];
  const visit = (sid, min) => {
    const skill = SKILL.get(sid);
    if (!skill) return;
    if (level(s, sid) >= min) return;
    if (need.has(sid)) { need.set(sid, Math.max(need.get(sid), min)); return; }
    need.set(sid, min);
    for (const [rid, rmin] of skill.req) visit(rid, rmin);
    order.push(sid);
  };
  const target = SKILL.get(id);
  if (!target) return [];
  for (const [rid, rmin] of target.req) visit(rid, rmin);
  return order.map(sid => ({ id: sid, need: need.get(sid), has: level(s, sid) }));
}

export function counts(s, ids = SKILLS.map(k => k.id)) {
  const c = { total: ids.length, lit: 0, training: 0, byLevel: [0, 0, 0, 0, 0] };
  for (const id of ids) { const lv = level(s, id); c.byLevel[lv]++; if (lv) c.lit++; if (training(s, id)) c.training++; }
  return c;
}

// Próximos desafios: habilidades ao alcance que ainda não têm nível nem estão em treino.
// Pontua por: abrir o caminho de um objetivo, continuar algo em que você já evoluiu, e equilibrar constelações.
export function recommend(s, { region = null, limit = 3 } = {}) {
  const goalNeeds = new Set(s.goals.flatMap(g => [g, ...pathTo(s, g).map(p => p.id)]));
  const regionLit = {};
  for (const k of SKILLS) regionLit[k.region] = (regionLit[k.region] ?? 0) + (level(s, k.id) ? 1 : 0);
  const out = [];
  for (const k of SKILLS) {
    if (region && k.region !== region) continue;
    if (level(s, k.id) || training(s, k.id) || standing(s, k.id) !== 'reachable') continue;
    let score = 0, why = '';
    if (goalNeeds.has(k.id)) {
      const goal = s.goals.find(g => g === k.id || pathTo(s, g).some(p => p.id === k.id));
      score += 60; why = goal === k.id ? 'É um dos seus objetivos.' : `Abre o caminho para ${SKILL.get(goal).name}.`;
    }
    const parents = k.req.filter(([id]) => level(s, id) > 0);
    if (parents.length) {
      score += 25 + Math.max(...parents.map(([id]) => level(s, id))) * 4;
      if (!why) { const [pid] = parents.sort((a, b) => level(s, b[0]) - level(s, a[0]))[0]; why = `Continua de ${SKILL.get(pid).name} (${LEVELS[level(s, pid) - 1].label}).`; }
    }
    score += Math.max(0, 8 - (regionLit[k.region] ?? 0)) * 1.5;    // constelações menos exploradas sobem um pouco
    score -= k.alt * 3;                                              // entre parecidas, a mais acessível primeiro
    if (!why) why = k.req.length ? 'Os pré-requisitos já estão em dia.' : 'Um bom ponto de partida.';
    out.push({ id: k.id, score, why });
  }
  return out.sort((a, b) => b.score - a.score).slice(0, limit);
}

// ---------- escrita (devolvem um estado novo) ----------
const copy = s => JSON.parse(JSON.stringify(s));
export function setLevel(s, id, lv, t = Date.now()) {
  if (!SKILL.has(id) || !Number.isInteger(lv) || lv < 0 || lv > 4) return s;
  const n = copy(s), from = level(n, id);
  if (from === lv) return n;
  const e = n.skills[id] ?? { lv: 0 };
  e.lv = lv;
  if (lv === 4) delete e.tr;                    // no topo, "em treino" não tem mais para onde levar
  if (e.lv || e.tr) n.skills[id] = e; else delete n.skills[id];
  n.events = [...n.events, { t, id, k: 'lv', from, to: lv }].slice(-EVENT_LIMIT);
  return n;
}
export function setTraining(s, id, on) {
  if (!SKILL.has(id)) return s;
  const n = copy(s), e = n.skills[id] ?? { lv: 0 };
  if (on) e.tr = true; else delete e.tr;
  if (e.lv || e.tr) n.skills[id] = e; else delete n.skills[id];
  return n;
}
export function toggleGoal(s, id) {
  if (!SKILL.has(id)) return s;
  const n = copy(s);
  n.goals = n.goals.includes(id) ? n.goals.filter(g => g !== id) : [...n.goals, id].slice(-6);
  return n;
}
export function addRecord(s, id, { v, s: sets = 1 }, t = Date.now()) {
  const skill = SKILL.get(id);
  if (!skill || skill.kind === 'mob' || !Number.isFinite(v) || v <= 0 || v >= 100000 || !Number.isInteger(sets) || sets < 1 || sets > 20) return s;
  const n = copy(s);
  n.records[id] = [...(n.records[id] ?? []), { t, v, s: sets }].slice(-RECORD_LIMIT);
  return n;
}
export function removeRecord(s, id, t) {
  const n = copy(s);
  n.records[id] = (n.records[id] ?? []).filter(r => r.t !== t);
  if (!n.records[id].length) delete n.records[id];
  return n;
}
export const markAssessed = (s, t = Date.now()) => ({ ...copy(s), assessed: t });
export const dismissMigration = s => { const n = copy(s); if (n.migrated) n.migrated.seen = true; return n; };

// Sugestão a partir de uma marca nova: o nível que ela atinge, se for maior que o atual.
export function suggestion(s, id, mark) {
  const lv = levelForMark(SKILL.get(id), mark);
  return lv > level(s, id) ? lv : 0;
}
// Fundamentos anteriores de uma habilidade (cadeia de pré-requisitos sem nível), para a avaliação oferecer, sem marcar sozinha.
export function priorFoundations(s, ids) {
  const out = new Set();
  const walk = id => { for (const [rid] of SKILL.get(id).req) { if (!level(s, rid) && !out.has(rid)) { out.add(rid); walk(rid); } } };
  for (const id of ids) if (level(s, id)) walk(id);
  return [...out].filter(id => !ids.includes(id));
}
export { childrenOf };
