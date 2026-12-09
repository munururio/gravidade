// Aba Habilidades: céu → constelação → habilidade, mais a avaliação inicial.
// Rotas no endereço (#habilidades, #habilidades/c/puxar, #habilidades/h/barra, #habilidades/avaliacao) para o voltar funcionar.
import { REGIONS, REGION, SKILLS, SKILL, LEVELS, LANDMARKS, criterion, shortCriterion, sideLabel, unitLabel, childrenOf, skillsIn } from './catalog.js';
import * as P from './progress.js';
import { regionSvg, miniSvg, masteryStar, pip, sparkline, DEFS, LEVEL_COLOR } from './sky.js';
import { icon, mascot } from './ui.js';

const esc = v => String(v ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]);
const MONTHS = ['jan', 'fev', 'mar', 'abr', 'mai', 'jun', 'jul', 'ago', 'set', 'out', 'nov', 'dez'];
const date = t => { const d = new Date(t); return `${String(d.getDate()).padStart(2, '0')} ${MONTHS[d.getMonth()]}`; };
const lvName = n => n ? LEVELS[n - 1].label : 'Sem nível';
// critério no meio da frase: depois de dois-pontos, minúscula ("Bronze: de costas para a parede…")
const inline = t => /^[A-ZÀ-Ú][a-zà-ú]/.test(t) ? t[0].toLowerCase() + t.slice(1) : t;
const GENERIC_SAFE = 'Aqueça antes, progrida aos poucos e pare se sentir dor nas articulações (cansaço muscular é outra coisa).';

export function mountSkills(root, opts = {}) {
  let s = P.load(localStorage);
  let route = { v: 'sky' }, focusPath = null, openPaths = new Set(), fresh = 0, pending = null, assess = null, wantRecord = false;
  const stack = [location.hash || '#habilidades'];
  const scrolls = new Map();
  root.classList.add('sk');
  if (!document.querySelector('.sky-defs')) document.body.insertAdjacentHTML('afterbegin', DEFS);
  const toastEl = document.createElement('div');
  toastEl.className = 'toast'; toastEl.setAttribute('role', 'status'); toastEl.hidden = true;
  document.body.append(toastEl);
  let toastTimer;
  const toast = (msg, undo) => {
    clearTimeout(toastTimer);
    toastEl.innerHTML = `<span>${esc(msg)}</span>${undo ? '<button type="button" class="toast-undo">Desfazer</button>' : ''}`;
    toastEl.hidden = false; toastEl.classList.remove('is-out');
    toastEl.querySelector('.toast-undo')?.addEventListener('click', () => { undo(); hideToast(); }, { once: true });
    toastTimer = setTimeout(hideToast, undo ? 6000 : 3200);
  };
  const hideToast = () => { toastEl.classList.add('is-out'); setTimeout(() => { toastEl.hidden = true; }, 220); };
  const commit = (next, keepFresh = false) => { s = next; P.save(localStorage, s); if (!keepFresh) fresh = 0; render(); };

  // ---------- rotas ----------
  const parse = hash => {
    const parts = hash.replace(/^#habilidades\/?/, '').split('/').filter(Boolean);
    if (parts[0] === 'avaliacao') return { v: 'assess' };
    if (parts[0] === 'c' && REGION.has(parts[1])) return { v: 'region', id: parts[1] };
    if (parts[0] === 'h' && SKILL.has(parts[1])) return { v: 'skill', id: parts[1] };
    return { v: 'sky' };
  };
  const hashOf = r => r.v === 'region' ? `#habilidades/c/${r.id}` : r.v === 'skill' ? `#habilidades/h/${r.id}` : r.v === 'assess' ? '#habilidades/avaliacao' : '#habilidades';
  const parentOf = r => r.v === 'skill' ? { v: 'region', id: SKILL.get(r.id).region } : { v: 'sky' };
  const go = path => { scrolls.set(location.hash, window.scrollY); location.hash = `#habilidades${path ? '/' + path : ''}`; };
  function sync() {
    const hash = location.hash.startsWith('#habilidades') ? location.hash : '#habilidades';
    const back = stack.length > 1 && stack.at(-2) === hash;
    if (back) stack.pop(); else if (stack.at(-1) !== hash) stack.push(hash);
    const next = parse(hash);
    const changed = hashOf(next) !== hashOf(route);
    if (changed && next.v !== 'region') { focusPath = null; }
    if (changed && next.v === 'region' && route.v !== 'skill') { focusPath = null; openPaths = new Set(); }
    if (changed && next.v === 'assess' && !assess) startAssess();
    route = next; fresh = 0; pending = null;
    render();
    if (changed) {
      window.scrollTo(0, back ? scrolls.get(hash) ?? 0 : 0);
      root.querySelector('.sk-title')?.focus({ preventScroll: true });
    }
    if (wantRecord) { wantRecord = false; focusRecord(); }
  }
  const up = () => {
    if (route.v === 'sky') return false;
    if (stack.length > 1) history.back();
    else { location.replace(hashOf(parentOf(route))); }
    return true;
  };

  // ---------- peças ----------
  const chev = icon('chevron', 2);
  const row = (id, sub, end = '', state) => {
    const k = SKILL.get(id), lv = P.level(s, id);
    return `<button type="button" class="sk-row" data-go="h/${id}"><span class="sk-row-pip">${pip(lv, state ?? P.standing(s, id), P.training(s, id))}</span><span class="sk-row-main"><b>${esc(k.name)}</b>${sub ? `<small>${sub}</small>` : ''}</span>${end ? `<span class="sk-row-end">${end}</span>` : ''}${chev}</button>`;
  };
  const nextTarget = id => {
    const k = SKILL.get(id), lv = P.level(s, id);
    return lv >= 4 ? 'Nível máximo. Agora é manter e refinar.' : `${lv ? `${lvName(lv)} → ` : 'Primeira meta, '}${lvName(lv + 1)}: ${inline(criterion(k, lv + 1))}`;
  };
  const top = (crumb, label) => `<div class="sk-top"><button type="button" class="icon-btn is-secondary" data-act="up" aria-label="${label}">${icon('back', 2)}</button><p class="sk-crumb">${crumb}</p></div>`;
  const totalPill = (lit, n) => `<p class="sk-total">${pip(lit ? 1 : 0, lit ? 'conquered' : 'reachable')}<span><b>${lit}</b> de ${n}</span><span class="sr-only"> habilidades com nível</span></p>`;

  // cartão claro: um por tela, com o mascote na borda
  function hero({ chip, aside = '', title, meta, primary, side = '' }) {
    return `<div class="has-mascot"><article class="card surface-hero sk-hero">${mascot()}
      <div class="sk-hero-top"><span class="hero-chip">${chip}</span>${aside ? `<span class="sk-hero-aside">${aside}</span>` : ''}</div>
      <h2 class="sk-hero-title">${title}</h2>
      ${meta ? `<p class="sk-hero-meta">${meta}</p>` : ''}
      <div class="sk-hero-actions">${primary}${side}</div>
    </article></div>`;
  }
  const openBtn = id => `<button type="button" class="icon-btn is-lg is-secondary" data-go="h/${id}" aria-label="Abrir ${esc(SKILL.get(id).name)}" title="Abrir">${icon('chevron', 2)}</button>`;
  const focusHero = (id, chip = 'Em treino') => {
    const k = SKILL.get(id);
    return hero({ chip, aside: REGION.get(k.region).name, title: esc(k.name), meta: esc(nextTarget(id)),
      primary: k.kind === 'mob' ? `<button type="button" class="btn btn-primary btn-lg" data-go="h/${id}">Atualizar nível ${icon('arrow', 2)}</button>`
        : `<button type="button" class="btn btn-primary btn-lg" data-act="record" data-id="${id}">${icon('plus', 2)} Registrar marca</button>`,
      side: openBtn(id) });
  };
  const challengeHero = (id, why, chip = 'Próximo desafio') => {
    const k = SKILL.get(id);
    return hero({ chip, aside: REGION.get(k.region).name, title: esc(k.name), meta: `${esc(why)} Meta Bronze: ${esc(inline(criterion(k, 1)))}.`,
      primary: `<button type="button" class="btn btn-primary btn-lg" data-act="train-on" data-id="${id}">Começar a treinar ${icon('arrow', 2)}</button>`, side: openBtn(id) });
  };
  const trainingIds = (region = null) => {
    // o mais recente primeiro: ordem dos marcos, depois a do catálogo
    const ids = SKILLS.filter(k => P.training(s, k.id) && (!region || k.region === region)).map(k => k.id);
    const last = id => s.events.reduce((t, e) => e.id === id ? Math.max(t, e.t) : t, 0);
    return ids.sort((a, b) => last(b) - last(a));
  };

  // ---------- céu ----------
  function viewSky() {
    const c = P.counts(s), tr = trainingIds(), recs = P.recommend(s, { limit: 4 });
    const fresh = c.lit === 0 && !tr.length;
    let heroHtml, heroId = null;
    if (fresh) heroHtml = hero({ chip: 'Comece aqui', aside: 'uns 3 min', title: 'Mapeie seu ponto de partida',
      meta: 'Marque o que você já consegue em cada constelação. Só entra o que você marcar.',
      primary: `<button type="button" class="btn btn-primary btn-lg" data-act="assess">Começar a avaliação ${icon('arrow', 2)}</button>` });
    else if (tr.length) { heroId = tr[0]; heroHtml = focusHero(tr[0]); }
    else if (recs.length) { heroId = recs[0].id; heroHtml = challengeHero(recs[0].id, recs[0].why); }
    else heroHtml = hero({ chip: 'Céu completo', title: 'Todas as estrelas acesas', meta: 'Agora é subir cada uma até Mestre.', primary: `<button type="button" class="btn btn-primary btn-lg" data-go="c/puxar">Abrir constelações</button>` });
    const levels = [1, 2, 3, 4].map(n => `<span class="sk-lv" style="--c:${LEVEL_COLOR[n]}"><i></i>${c.byLevel[n]}<span class="sr-only"> ${LEVELS[n - 1].label}</span></span>`).join('');
    const tiles = REGIONS.map(r => {
      const ids = skillsIn(r.id).map(k => k.id), rc = P.counts(s, ids);
      return `<button type="button" class="sk-tile" data-go="c/${r.id}" aria-label="${r.name}: ${rc.lit} de ${rc.total} com nível${rc.training ? `, ${rc.training} em treino` : ''}">
        <span class="sk-tile-sky">${miniSvg(s, r.id)}</span><span class="sk-tile-name">${r.name}</span><span class="sk-tile-count"><b>${rc.lit}</b>/${rc.total}</span></button>`;
    }).join('');
    const others = tr.filter(id => id !== heroId);
    const goals = s.goals.map(g => {
      const miss = P.pathTo(s, g).length, lv = P.level(s, g);
      return row(g, lv ? `${lvName(lv)} conquistado` : miss ? `Faltam ${miss} etapa${miss === 1 ? '' : 's'} antes` : 'Já está ao alcance', icon('flag', 2));
    });
    const list = recs.filter(r => r.id !== heroId).slice(0, 3);
    const events = s.events.slice(-6).reverse();
    return `
    <div class="screen-head"><div><h1 class="screen-title sk-title" tabindex="-1">Habilidades</h1><p class="screen-sub">Um mapa do que você pode se tornar.</p></div>${totalPill(c.lit, c.total)}</div>
    ${s.migrated && !s.migrated.seen ? `<div class="card sk-notice"><span class="badge-icon">${icon('star', 2)}</span><p>Trouxe ${s.migrated.n} habilidade${s.migrated.n === 1 ? '' : 's'} da versão anterior como Bronze. Vale revisar o nível de cada uma: o catálogo agora tem níveis.</p><button type="button" class="icon-btn" data-act="dismiss-migration" aria-label="Fechar aviso">${icon('x', 2)}</button></div>` : ''}
    <section class="card sk-sky" aria-labelledby="sk-sky-title">
      <div class="sk-sky-head"><h2 class="eyebrow" id="sk-sky-title">Atlas celeste</h2><p class="sk-levels" aria-label="Estrelas por nível">${levels}</p></div>
      <div class="sk-tiles">${tiles}</div>
    </section>
    ${heroHtml}
    ${others.length ? `<section class="section"><div class="section-head"><h2 class="eyebrow">Também em treino</h2><span class="section-count">${others.length}</span></div><div class="card sk-list">${others.map(id => row(id, esc(nextTarget(id)))).join('')}</div></section>` : ''}
    ${goals.length ? `<section class="section"><div class="section-head"><h2 class="eyebrow">Objetivos</h2></div><div class="card sk-list">${goals.join('')}</div></section>` : ''}
    ${list.length ? `<section class="section"><div class="section-head"><h2 class="eyebrow">Próximos desafios</h2></div><div class="card sk-list">${list.map(r => row(r.id, esc(r.why))).join('')}</div></section>` : ''}
    ${events.length ? `<section class="section"><div class="section-head"><h2 class="eyebrow">Marcos recentes</h2></div><ol class="card sk-timeline">${events.map(e => `<li><span class="sk-when">${date(e.t)}</span>${pip(e.to, e.to ? 'conquered' : 'reachable')}<span><b>${esc(SKILL.get(e.id).name)}</b> ${e.to > e.from ? `chegou a ${lvName(e.to)}` : e.to ? `revisado para ${lvName(e.to)}` : 'voltou para sem nível'}</span></li>`).join('')}</ol></section>` : ''}
    ${!fresh ? `<div class="sk-foot"><button type="button" class="btn btn-ghost btn-md" data-act="assess">${icon('map', 1.9)} ${s.assessed ? 'Refazer a avaliação' : 'Fazer a avaliação inicial'}</button></div>` : ''}`;
  }

  // ---------- constelação ----------
  function viewRegion(id) {
    const r = REGION.get(id), list = skillsIn(id), ids = list.map(k => k.id), c = P.counts(s, ids);
    const { L, svg } = regionSvg(s, id, { focusPath });
    const hits = L.nodes.map(n => {
      const k = n.s, lv = P.level(s, k.id), st = P.standing(s, k.id);
      const label = `${k.name}: ${lv ? lvName(lv) : st === 'distant' ? 'ainda distante' : 'ao alcance'}${P.training(s, k.id) ? ', em treino' : ''}${P.isGoal(s, k.id) ? ', objetivo' : ''}`;
      return `<button type="button" class="sk-hit" data-go="h/${k.id}" style="--x:${(n.x / L.W * 100).toFixed(2)}%;--y:${(n.y / L.H * 100).toFixed(2)}%" aria-label="${esc(label)}"></button>`;
    }).join('');
    const tr = trainingIds(id), rec = P.recommend(s, { region: id, limit: 1 })[0];
    let heroHtml;
    if (tr.length) heroHtml = focusHero(tr[0]);
    else if (rec) heroHtml = challengeHero(rec.id, rec.why, `Próximo em ${r.name}`);
    else {
      const up = list.filter(k => P.level(s, k.id) && P.level(s, k.id) < 4).sort((a, b) => P.level(s, a.id) - P.level(s, b.id))[0];
      heroHtml = up ? hero({ chip: 'Próximo nível', aside: r.name, title: esc(up.name), meta: esc(nextTarget(up.id)),
        primary: `<button type="button" class="btn btn-primary btn-lg" data-act="train-on" data-id="${up.id}">Treinar para ${lvName(P.level(s, up.id) + 1)}</button>`, side: openBtn(up.id) })
        : hero({ chip: 'Constelação completa', title: `${r.name} inteira em Mestre`, meta: 'Cada estrela no brilho máximo.', primary: `<button type="button" class="btn btn-primary btn-lg" data-act="up">Voltar ao céu</button>` });
    }
    const paths = r.paths.map(p => {
      const ps = list.filter(k => k.path === p.id).sort((a, b) => a.alt - b.alt), peak = ps.at(-1), open = openPaths.has(p.id);
      const dots = ps.map(k => `<i style="--c:${P.level(s, k.id) ? LEVEL_COLOR[P.level(s, k.id)] : P.training(s, k.id) ? '#ff7a33' : P.standing(s, k.id) === 'reachable' ? '#ffe4c9' : '#4a426e'}"></i>`).join('');
      const lit = ps.filter(k => P.level(s, k.id)).length;
      return `<div class="sk-path${focusPath === p.id ? ' is-focus' : ''}">
        <button type="button" class="sk-path-head" data-act="path" data-path="${p.id}" aria-expanded="${open}">
          <span class="sk-path-name"><b>${p.name}</b><small>${lit}/${ps.length} · rumo a ${esc(peak.name)}</small></span>
          <span class="sk-dots" aria-hidden="true">${dots}</span>${icon('down', 2)}
        </button>
        ${open ? `<div class="sk-path-list">${ps.map(k => row(k.id, P.level(s, k.id) ? `${lvName(P.level(s, k.id))}${P.training(s, k.id) ? ' · em treino' : ''}` : P.training(s, k.id) ? 'Em treino' : P.standing(s, k.id) === 'reachable' ? 'Ao alcance' : 'Ainda distante')).join('')}</div>` : ''}
      </div>`;
    }).join('');
    return `${top('Atlas celeste', 'Voltar ao céu')}
    <div class="screen-head"><div><h1 class="screen-title sk-title" tabindex="-1">${r.name}</h1><p class="screen-sub">${r.blurb}</p></div>${totalPill(c.lit, c.total)}</div>
    <div class="sk-region-body"><div class="sk-region-main">
    <section class="card sk-chart" aria-label="Constelação ${r.name}">
      <div class="sk-canvas" style="aspect-ratio:${L.W}/${L.H}">${svg}${hits}</div>
      <ul class="sk-legend" aria-label="Legenda">
        <li>${pip(0, 'distant')}Distante</li><li>${pip(0, 'reachable')}Ao alcance</li><li>${pip(0, 'reachable', true)}Em treino</li><li class="sk-legend-lv">${[1, 2, 3, 4].map(n => pip(n)).join('')}Bronze → Mestre</li>
      </ul>
    </section></div><div class="sk-region-side">
    ${heroHtml}
    <section class="section"><div class="section-head"><h2 class="eyebrow">Caminhos</h2><span class="section-count">toque para destacar</span></div><div class="card sk-paths">${paths}</div></section>
    </div></div>`;
  }

  // ---------- habilidade ----------
  function viewSkill(id) {
    const k = SKILL.get(id), r = REGION.get(k.region), path = r.paths.find(p => p.id === k.path);
    const lv = P.level(s, id), tr = P.training(s, id), st = P.standing(s, id), goal = P.isGoal(s, id);
    const chip = tr ? 'Em treino' : lv ? lvName(lv) : st === 'reachable' ? 'Ao alcance' : 'Ainda distante';
    let primary;
    if (k.kind !== 'mob' && (tr || lv === 4)) primary = `<button type="button" class="btn btn-primary btn-lg" data-act="record" data-id="${id}">${icon('plus', 2)} Registrar marca</button>`;
    else if (!tr && lv < 4) primary = `<button type="button" class="btn btn-primary btn-lg" data-act="train-on" data-id="${id}">${k.kind === 'mob' ? 'Praticar esta' : 'Treinar esta'} ${icon('arrow', 2)}</button>`;
    else primary = `<button type="button" class="btn btn-primary btn-lg" data-act="to-ladder">Atualizar nível</button>`;
    const ladder = [4, 3, 2, 1].map(n => `<button type="button" class="sk-step${lv >= n ? ' is-on' : ''}" data-act="level" data-level="${n}" aria-pressed="${lv === n}">
      ${pip(n)}<span class="sk-step-main"><b>${LEVELS[n - 1].label}</b><small>${esc(criterion(k, n))}</small></span>${lv === n ? `<span class="sk-step-now">atual</span>` : lv > n ? icon('check', 2.2) : ''}</button>`).join('')
      + `<button type="button" class="sk-step is-zero" data-act="level" data-level="0" aria-pressed="${lv === 0}"><span class="sk-step-main"><b>Ainda não</b><small>Nenhum nível por enquanto</small></span>${lv === 0 ? `<span class="sk-step-now">atual</span>` : ''}</button>`;
    const recs = s.records[id] ?? [], bestMark = P.best(s, id);
    const unit = k.kind === 'hold' ? 'segundos' : k.unit ?? 'repetições';
    const fmt = m => `${m.v}${k.kind === 'hold' ? ' s' : ` ${unitLabel(k, m.v)}`}${m.s > 1 ? ` × ${m.s} séries` : ''}`;
    const stepper = (name, value, min, max, label) => `<div class="stepper"><button type="button" class="icon-btn is-secondary" data-act="step" data-dir="-1" aria-label="Diminuir ${label}">${icon('minus', 2)}</button><input class="input" name="${name}" type="number" inputmode="numeric" min="${min}" max="${max}" step="1" value="${value}" aria-label="${label}"><button type="button" class="icon-btn is-secondary" data-act="step" data-dir="1" aria-label="Aumentar ${label}">${icon('plus', 2)}</button></div>`;
    const lastV = recs.at(-1)?.v ?? (k.kind === 'hold' ? 10 : 5);
    const records = k.kind === 'mob' ? '' : `<section class="card sk-card sk-records" id="sk-records" aria-labelledby="sk-rec-title">
      <div class="sk-card-head"><h2 class="sk-card-title" id="sk-rec-title">Marcas</h2>${bestMark ? `<p class="sk-best">Melhor: <b>${fmt(bestMark)}</b></p>` : ''}</div>
      ${recs.length > 1 ? `<div class="sk-spark">${sparkline(recs)}<p><span>${date(recs[0].t)}</span><span>${date(recs.at(-1).t)}</span></p></div>` : ''}
      ${pending ? `<div class="sk-suggest" role="status"><p>Essa marca atinge <b>${lvName(pending)}</b> (${esc(criterion(k, pending))}). Subir de nível?</p><div><button type="button" class="btn btn-primary btn-md" data-act="suggest-yes">Subir para ${lvName(pending)}</button><button type="button" class="btn btn-ghost btn-md" data-act="suggest-no">Agora não</button></div></div>` : ''}
      <form class="sk-record-form" data-form="record" novalidate>
        <div class="field"><span class="field-label">Melhor série (${unit}${k.side ? ` ${sideLabel(k)}` : ''})</span>${stepper('v', lastV, 1, k.kind === 'hold' ? 600 : 999, 'valor da melhor série')}</div>
        <div class="field"><span class="field-label">Séries assim</span>${stepper('sets', 1, 1, 10, 'número de séries')}</div>
        <button type="submit" class="btn btn-primary btn-md sk-record-save">${icon('check', 2.2)} Registrar</button>
      </form>
      ${recs.length ? `<ul class="sk-record-list">${recs.slice(-5).reverse().map(m => `<li><span>${date(m.t)}</span><b>${fmt(m)}</b><button type="button" class="icon-btn is-sm" data-act="record-del" data-t="${m.t}" aria-label="Apagar marca de ${date(m.t)}">${icon('x', 2)}</button></li>`).join('')}</ul>` : '<p class="sk-empty">Registre a sua melhor série de hoje para acompanhar a evolução.</p>'}
    </section>`;
    const reqRows = k.req.map(([rid, min]) => {
      const has = P.level(s, rid), ok = has >= min;
      return row(rid, `Precisa de ${lvName(min)}${SKILL.get(rid).region !== k.region ? ` · ${REGION.get(SKILL.get(rid).region).name}` : ''}`, ok ? `<span class="sk-ok">${icon('check', 2.4)}</span>` : `<span class="sk-has">${has ? lvName(has) : 'ainda não'}</span>`);
    }).join('');
    const recRows = k.rec.map(([rid, min]) => row(rid, `Ajuda ter ${lvName(min)}${SKILL.get(rid).region !== k.region ? ` · ${REGION.get(SKILL.get(rid).region).name}` : ''}`, P.level(s, rid) >= min ? `<span class="sk-ok">${icon('check', 2.4)}</span>` : '')).join('');
    const route = P.pathTo(s, id);
    const dose = ([, kind, amount]) => kind === 'seconds' ? `${amount} s` : `${amount} rep${amount === 1 ? '' : 's'}`;
    const kids = childrenOf(id);
    return `${top(`${r.name} · ${path.name}`, `Voltar para ${r.name}`)}
    ${hero({ chip, aside: lv && tr ? lvName(lv) : '', title: `<span class="sk-title" tabindex="-1">${esc(k.name)}</span>`, meta: esc(k.d),
      primary, side: `<button type="button" class="icon-btn is-lg is-secondary sk-goal" data-act="goal" aria-pressed="${goal}" aria-label="${goal ? 'Tirar dos objetivos' : 'Marcar como objetivo'}" title="${goal ? 'Objetivo' : 'Marcar como objetivo'}">${icon('flag', 2)}</button>` })}
    <p class="sk-tags">${[k.eq, ...k.cap].map(t => `<span>${esc(t)}</span>`).join('')}</p>
    <section class="card sk-card sk-mastery" id="sk-ladder" aria-labelledby="sk-lv-title">
      <div class="sk-mastery-top">${masteryStar(lv, tr, fresh)}<div><p class="eyebrow">Seu nível</p><h2 id="sk-lv-title">${lv ? lvName(lv) : 'Ainda sem nível'}</h2><p class="sk-next">${esc(nextTarget(id))}</p></div></div>
      <p class="sk-valid"><b>Conta quando:</b> ${esc(k.q)}</p>
      <div class="sk-ladder" role="group" aria-label="Escolher nível de domínio">${ladder}</div>
      ${tr ? `<button type="button" class="btn btn-ghost btn-md sk-stop" data-act="train-off">Tirar de "em treino"</button>` : ''}
      <p class="sk-fine">Marcos do Gravidade, baseados em critérios comuns de progressão. Não são padrões oficiais de desempenho.</p>
    </section>
    ${records}
    <section class="card sk-card sk-how" aria-labelledby="sk-how-title">
      <h2 class="sk-card-title" id="sk-how-title">Como chegar lá</h2>
      ${route.length && !lv ? `<p class="eyebrow">O que falta, em ordem</p><ol class="sk-route">${route.map(p => `<li><button type="button" data-go="h/${p.id}">${pip(p.has, P.standing(s, p.id), P.training(s, p.id))}<span><b>${esc(SKILL.get(p.id).name)}</b><small>${lvName(p.need)}${p.has ? ` · você está em ${lvName(p.has)}` : ''}${SKILL.get(p.id).region !== k.region ? ` · ${REGION.get(SKILL.get(p.id).region).name}` : ''}</small></span>${chev}</button></li>`).join('')}</ol>` : ''}
      ${route.length && !lv ? '' : k.req.length ? `<p class="eyebrow">Necessário</p><div class="sk-list sk-list-flat">${reqRows}</div>` : `<p class="sk-free">Sem pré-requisito: dá para começar por aqui.</p>`}
      ${k.rec.length ? `<p class="eyebrow">Ajuda ter</p><div class="sk-list sk-list-flat">${recRows}</div>` : ''}
      <p class="eyebrow">Exercícios preparatórios</p>
      <ul class="sk-prep">${k.prep.map(p => `<li><span>${esc(p[0])}</span><b>${dose(p)}</b></li>`).join('')}</ul>
      <button type="button" class="btn btn-secondary btn-lg btn-block" data-act="workout">${icon('clock', 2)} Montar treino com estes</button>
    </section>
    <details class="card sk-details"><summary>Técnica ${icon('down', 2)}</summary><ul>${k.tips.map(t => `<li>${esc(t)}</li>`).join('')}</ul></details>
    <details class="card sk-details"><summary>Erros comuns ${icon('down', 2)}</summary><ul>${k.err.map(t => `<li>${esc(t)}</li>`).join('')}</ul></details>
    <details class="card sk-details"><summary>Segurança ${icon('down', 2)}</summary><p>${esc(k.safe ? `${k.safe} ${GENERIC_SAFE}` : GENERIC_SAFE)}</p></details>
    ${kids.length ? `<section class="section"><div class="section-head"><h2 class="eyebrow">Depois desta</h2></div><div class="card sk-list">${kids.map(cid => row(cid, `${REGION.get(SKILL.get(cid).region).name} · precisa de ${lvName(SKILL.get(cid).req.find(([x]) => x === id)[1])} aqui`)).join('')}</div></section>` : ''}`;
  }

  // ---------- avaliação ----------
  function startAssess() {
    const answers = new Map();
    for (const r of REGIONS) for (const id of LANDMARKS[r.id]) answers.set(id, P.level(s, id));
    assess = { step: 0, answers, extras: new Set() };
  }
  function viewAssess() {
    if (!assess) startAssess();
    const steps = REGIONS.length, onExtras = assess.step >= steps;
    const dots = [...REGIONS.map((r, i) => `<i class="${i < assess.step ? 'is-done' : i === assess.step ? 'is-now' : ''}" title="${r.name}"></i>`), `<i class="${onExtras ? 'is-now' : ''}"></i>`].join('');
    if (onExtras) {
      const preview = Object.assign(P.empty(), { skills: Object.fromEntries([...assess.answers].filter(([, lv]) => lv).map(([id, lv]) => [id, { lv }])) });
      const answered = [...assess.answers].filter(([, lv]) => lv).map(([id]) => id);
      const prior = P.priorFoundations(preview, answered).filter(id => !P.level(s, id));
      return `${top('Avaliação inicial', 'Sair da avaliação')}
      <div class="sk-progress" aria-label="Etapa final">${dots}</div>
      <h1 class="screen-title sk-title" tabindex="-1">Fundamentos</h1>
      <p class="screen-sub sk-assess-sub">${prior.length ? 'Pelo que você marcou, talvez já faça estes também. Marque só os que você consegue com boa técnica: entram como Bronze.' : 'Tudo certo. Nada mais para conferir.'}</p>
      ${prior.length ? `<div class="sk-extras-head"><button type="button" class="btn btn-ghost btn-md" data-act="extras-all">${assess.extras.size === prior.length ? 'Desmarcar todos' : 'Marcar todos'}</button></div>
      <div class="card sk-list">${prior.map(id => `<label class="sk-check"><input type="checkbox" data-extra="${id}"${assess.extras.has(id) ? ' checked' : ''}>${pip(assess.extras.has(id) ? 1 : 0)}<span class="sk-row-main"><b>${esc(SKILL.get(id).name)}</b><small>Bronze: ${esc(criterion(SKILL.get(id), 1))}</small></span></label>`).join('')}</div>` : ''}
      <div class="sk-assess-nav"><button type="button" class="btn btn-secondary btn-lg" data-act="assess-back">Voltar</button><button type="button" class="btn btn-primary btn-lg" data-act="assess-done">${icon('check', 2.2)} Salvar no meu céu</button></div>`;
    }
    const r = REGIONS[assess.step];
    const qs = LANDMARKS[r.id].map(id => {
      const k = SKILL.get(id), sel = assess.answers.get(id) ?? 0;
      return `<div class="card sk-q"><p class="sk-q-name"><b>${esc(k.name)}</b></p><p class="sk-q-valid">${esc(k.q)}</p>
        <div class="sk-q-opts" role="group" aria-label="${esc(k.name)}">
          <button type="button" data-act="ans" data-id="${id}" data-lv="0" aria-pressed="${sel === 0}"><b>Não</b><small>ainda</small></button>
          ${[1, 2, 3, 4].map(n => `<button type="button" data-act="ans" data-id="${id}" data-lv="${n}" aria-pressed="${sel === n}" style="--c:${LEVEL_COLOR[n]}"><b>${esc(shortCriterion(k, n))}</b><small>${LEVELS[n - 1].label}</small></button>`).join('')}
        </div>
        <p class="sk-q-crit">${sel ? `${LEVELS[sel - 1].label}: ${esc(criterion(k, sel))}` : '&nbsp;'}</p></div>`;
    }).join('');
    return `${top('Avaliação inicial', 'Sair da avaliação')}
    <div class="sk-progress" aria-label="Constelação ${assess.step + 1} de ${steps}">${dots}</div>
    <h1 class="screen-title sk-title" tabindex="-1">${r.name}</h1>
    <p class="screen-sub sk-assess-sub">${assess.step === 0 ? 'Para cada habilidade, escolha o que você consegue hoje com boa técnica. Os números são repetições ou segundos. Na dúvida, fique com o de baixo; dá para mudar depois.' : 'O que você consegue hoje com boa técnica? Pule o que não treina.'}</p>
    <div class="sk-qs">${qs}</div>
    <div class="sk-assess-nav">${assess.step ? `<button type="button" class="btn btn-secondary btn-lg" data-act="assess-back">Voltar</button>` : `<button type="button" class="btn btn-ghost btn-lg" data-act="up">Agora não</button>`}<button type="button" class="btn btn-primary btn-lg" data-act="assess-next">${assess.step === steps - 1 ? 'Quase lá' : 'Próxima'} ${icon('arrow', 2)}</button></div>`;
  }
  function finishAssess() {
    let n = s, changed = 0;
    for (const [id, lv] of assess.answers) if (lv !== P.level(n, id)) { n = P.setLevel(n, id, lv); changed++; }
    for (const id of assess.extras) if (!P.level(n, id)) { n = P.setLevel(n, id, 1); changed++; }
    n = P.markAssessed(n);
    assess = null;
    commit(n);
    location.replace('#habilidades');
    stack.length = 0; stack.push('#habilidades');
    const lit = P.counts(n).lit;
    toast(changed ? `Céu atualizado: ${lit} estrela${lit === 1 ? '' : 's'} acesa${lit === 1 ? '' : 's'}.` : 'Nada mudou no seu céu.');
  }

  // ---------- render ----------
  function render() {
    const html = route.v === 'region' ? viewRegion(route.id) : route.v === 'skill' ? viewSkill(route.id) : route.v === 'assess' ? viewAssess() : viewSky();
    root.innerHTML = `<div class="sk-view" data-view="${route.v}">${html}</div>`;
  }

  // ---------- ações ----------
  function setLevelWithUndo(id, lv) {
    const before = s, from = P.level(s, id);
    if (from === lv) return;
    fresh = lv > from ? lv : 0;
    commit(P.setLevel(s, id, lv), true);
    toast(lv > from ? `${SKILL.get(id).name}: ${lvName(lv)}` : `${SKILL.get(id).name} revisado para ${lvName(lv)}`, () => commit(before));
  }
  root.addEventListener('click', e => {
    const el = e.target.closest('[data-go],[data-act]');
    if (!el || !root.contains(el)) return;
    if (el.dataset.go) { go(el.dataset.go); return; }
    const act = el.dataset.act, id = el.dataset.id ?? route.id;
    switch (act) {
      case 'up': up(); break;
      case 'assess': startAssess(); go('avaliacao'); break;
      case 'dismiss-migration': commit(P.dismissMigration(s)); break;
      case 'train-on': {
        const before = s;
        commit(P.setTraining(s, id, true));
        toast(`${SKILL.get(id).name} em treino`, () => commit(before));
        break;
      }
      case 'train-off': commit(P.setTraining(s, id, false)); toast('Tirado de "em treino"'); break;
      case 'goal': {
        const on = !P.isGoal(s, id);
        commit(P.toggleGoal(s, id));
        toast(on ? 'Marcado como objetivo: a rota aparece no mapa' : 'Saiu dos objetivos');
        break;
      }
      case 'record':
        if (route.v !== 'skill' || route.id !== id) { wantRecord = true; go(`h/${id}`); }
        else focusRecord();
        break;
      case 'to-ladder': root.querySelector('#sk-ladder')?.scrollIntoView({ behavior: 'smooth', block: 'start' }); break;
      case 'level': setLevelWithUndo(route.id, Number(el.dataset.level)); break;
      case 'path': {
        const p = el.dataset.path;
        if (openPaths.has(p)) { openPaths.delete(p); if (focusPath === p) focusPath = null; }
        else { openPaths.add(p); focusPath = p; }
        render();
        root.querySelector(`[data-path="${p}"]`)?.focus({ preventScroll: true });
        break;
      }
      case 'step': {
        const input = el.parentElement.querySelector('input');
        const min = Number(input.min) || 1, max = Number(input.max) || 999;
        const v = Number(input.value), base = Number.isFinite(v) && input.value !== '' ? Math.round(v) : min;
        input.value = String(Math.max(min, Math.min(max, base + Number(el.dataset.dir))));
        break;
      }
      case 'suggest-yes': {
        const lv = pending; pending = null; setLevelWithUndo(route.id, lv);
        // leva até a estrela para ver o novo halo acender
        root.querySelector('#sk-ladder')?.scrollIntoView({ behavior: matchMedia('(prefers-reduced-motion: reduce)').matches ? 'auto' : 'smooth', block: 'start' });
        break;
      }
      case 'suggest-no': pending = null; render(); break;
      case 'record-del': commit(P.removeRecord(s, route.id, Number(el.dataset.t))); break;
      case 'workout': {
        const k = SKILL.get(route.id);
        const draft = { id: '', name: `Preparação: ${k.name}`.slice(0, 56), minutes: String(Math.min(30, Math.max(6, k.prep.length * 4))), mode: 'emom', skill: k.id,
          steps: k.prep.map(([name, kind, amount]) => ({ name, kind, amount: String(amount) })) };
        if (opts.train && !opts.train(draft)) toast('Termine o treino em andamento antes de montar outro.');
        break;
      }
      case 'ans': assess.answers.set(el.dataset.id, Number(el.dataset.lv)); render(); root.querySelector(`[data-act="ans"][data-id="${el.dataset.id}"][data-lv="${el.dataset.lv}"]`)?.focus({ preventScroll: true }); break;
      case 'assess-next': assess.step++; render(); window.scrollTo(0, 0); root.querySelector('.sk-title')?.focus({ preventScroll: true }); break;
      case 'assess-back': assess.step = Math.max(0, assess.step - 1); render(); window.scrollTo(0, 0); break;
      case 'extras-all': {
        const boxes = [...root.querySelectorAll('[data-extra]')], all = boxes.every(b => assess.extras.has(b.dataset.extra));
        boxes.forEach(b => all ? assess.extras.delete(b.dataset.extra) : assess.extras.add(b.dataset.extra));
        render(); break;
      }
      case 'assess-done': finishAssess(); break;
    }
  });
  root.addEventListener('change', e => {
    const box = e.target.closest('[data-extra]');
    if (!box || !assess) return;
    box.checked ? assess.extras.add(box.dataset.extra) : assess.extras.delete(box.dataset.extra);
    render();
    root.querySelector(`[data-extra="${box.dataset.extra}"]`)?.focus({ preventScroll: true });
  });
  root.addEventListener('submit', e => {
    if (!e.target.matches('[data-form="record"]')) return;
    e.preventDefault();
    const id = route.id, v = Number(e.target.elements.v.value), sets = Math.round(Number(e.target.elements.sets.value) || 1);
    if (!Number.isFinite(v) || v <= 0) { e.target.elements.v.focus(); return; }
    const before = s;
    const next = P.addRecord(s, id, { v: Math.round(v * 10) / 10, s: sets });
    pending = P.suggestion(next, id, { v, s: sets }) || null;
    commit(next);
    toast('Marca registrada', () => { pending = null; commit(before); });
    root.querySelector(pending ? '.sk-suggest .btn-primary' : '.sk-record-save')?.focus({ preventScroll: true });
  });
  function focusRecord() {
    const el = root.querySelector('#sk-records');
    if (!el) return;
    el.scrollIntoView({ behavior: matchMedia('(prefers-reduced-motion: reduce)').matches ? 'auto' : 'smooth', block: 'center' });
    el.querySelector('input[name="v"]')?.focus({ preventScroll: true });
  }

  // começa onde o endereço manda
  route = parse(location.hash.startsWith('#habilidades') ? location.hash : '#habilidades');
  if (route.v === 'assess') startAssess();
  render();
  return {
    sync, up,
    isHome: () => route.v === 'sky',
    hash: () => hashOf(route),
    home: () => { if (route.v !== 'sky') { location.replace('#habilidades'); stack.length = 0; stack.push('#habilidades'); } },
    open: (id, { record = false } = {}) => { wantRecord = record; if (location.hash === `#habilidades/h/${id}`) sync(); else go(`h/${id}`); },
    name: id => SKILL.get(id)?.name ?? null
  };
    }
