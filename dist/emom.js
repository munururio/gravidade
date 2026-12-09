import { icon, mascot, ribbon, roundsLabel } from './ui.js';

const STORE = 'gravidade-emom-workouts-v1';
const HISTORY = 'gravidade-emom-history-v1';
const HISTORY_LIMIT = 8;
const SOUND = 'gravidade-emom-sound-v1';
const PREP = 3000;
const MAX_MINUTES = 120;
const PRESET = { id: 'cindy', name: 'Cindy alternado', minutes: 20, mode: 'emom', steps: [
  { name: 'Barra fixa', kind: 'reps', amount: 5 },
  { name: 'Flexão', kind: 'reps', amount: 10 },
  { name: 'Agachamento', kind: 'reps', amount: 15 }
]};
const row = () => ({ name: '', kind: 'reps', amount: '5' });
const newDraft = () => ({ id: '', name: '', minutes: '12', mode: 'emom', steps: [row()] });
const html = (v) => String(v ?? '').replace(/[&<>"']/g, c => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'})[c]);
const clone = (v) => JSON.parse(JSON.stringify(v));
const id = () => globalThis.crypto?.randomUUID?.() ?? `w-${Date.now()}-${Math.random().toString(36).slice(2)}`;
const clock = (n) => `${String(Math.floor(n / 60)).padStart(2,'0')}:${String(n % 60).padStart(2,'0')}`;
const dose = s => s.kind === 'seconds' ? `${s.amount} s` : `${s.amount} rep${Number(s.amount) === 1 ? '' : 's'}`;
const icons = {
  play: icon('play', 1.9), pause: icon('pause', 2), plus: icon('plus', 2), minus: icon('minus', 2),
  up: icon('up', 2), down: icon('down', 2), x: icon('x', 2), check: icon('check', 2.2), edit: icon('edit'),
  copy: icon('copy'), trash: icon('trash'), sound: icon('sound'), mute: icon('mute'), stop: icon('stop', 2),
  pulse: icon('pulse', 2), clock: icon('clock', 2), free: icon('free', 2), loop: icon('loop', 2)
};

export function normalizeWorkout(draft) {
  const name = String(draft?.name ?? '').trim(), minutes = Number(draft?.minutes);
  if (!name || name.length > 56) throw Error('Digite um nome de até 56 caracteres para o treino.');
  if (!Number.isInteger(minutes) || minutes < 1 || minutes > MAX_MINUTES) throw Error('A duração deve ficar entre 1 e 120 minutos inteiros.');
  const mode = draft.mode ?? 'emom';
  if (!['emom', 'amrap'].includes(mode)) throw Error('Escolha EMOM ou AMRAP.');
  if (!Array.isArray(draft.steps) || !draft.steps.length || draft.steps.length > 24) throw Error('Adicione de 1 a 24 exercícios.');
  const steps = draft.steps.map((s, i) => {
    const name = String(s.name ?? '').trim(), amount = Number(s.amount), kind = s.kind;
    if (!name || name.length > 56) throw Error(`Dê um nome ao exercício ${i + 1} (até 56 caracteres).`);
    const limit = kind === 'seconds' ? 60 : 999;
    if (!['seconds', 'reps'].includes(kind) || !Number.isInteger(amount) || amount < 1 || amount > limit) throw Error(`No exercício ${i + 1}, use um número inteiro de 1 a ${limit} ${kind === 'seconds' ? 'segundos' : 'repetições'}.`);
    return { name, kind, amount };
  });
  // treino montado a partir de uma habilidade guarda o id dela (para oferecer o registro da marca no fim)
  const skill = typeof draft.skill === 'string' && /^[a-z0-9-]{1,40}$/.test(draft.skill) ? draft.skill : null;
  return { id: draft.id || id(), name, minutes, steps, mode, ...(skill ? { skill } : {}) };
}
export function describeTime(workout, elapsed, marked = new Set()) {
  if (elapsed < PREP) return { phase: 'prep', index: 0, sec: Math.ceil((PREP - elapsed) / 1000), used: 0, left: workout.minutes * 60, progress: 0 };
  const used = Math.min(workout.minutes * 60_000, Math.max(0, elapsed - PREP));
  if (used >= workout.minutes * 60_000) return { phase: 'done', index: workout.minutes - 1, sec: 0, used, left: 0, progress: 1 };
  const index = Math.floor(used / 60_000), second = (used % 60_000) / 1000, current = workout.steps[index % workout.steps.length];
  const rest = marked.has(index) || (current.kind === 'seconds' && second >= current.amount);
  return { phase: rest ? 'rest' : 'work', index, sec: Math.ceil(60 - second), used,
    left: Math.ceil((workout.minutes * 60_000 - used) / 1000), progress: second / 60,
    workLeft: !rest && current.kind === 'seconds' ? Math.ceil(current.amount - second) : null };
}

// Free pace inherits the same monotonic session clock. Only explicit completions
// change its exercise index, even after a minute boundary or while paused.
export function startFreePace(timed) {
  if (!['work','rest'].includes(timed.phase)) return null;
  return { startedAt: timed.used, first: timed.index + Number(timed.phase === 'rest'), completed: 0 };
}
export function describeFree(workout, elapsed, free) {
  const timed = describeTime(workout, elapsed);
  const seconds = timed.left;
  return { ...timed, phase: timed.phase === 'done' ? 'done' : 'work',
    index: free.first + free.completed, sec: seconds,
    progress: timed.used / (workout.minutes * 60_000),
    rounds: Math.floor(free.completed / workout.steps.length) };
}
export function advanceFree(workout, elapsed, free) {
  return describeFree(workout, elapsed, free).phase === 'done'
    ? free : { ...free, completed: free.completed + 1 };
}
const validHistory = h => h && typeof h.name === 'string' && h.name.length <= 56 &&
  Number.isFinite(h.date) && Math.abs(h.date) < 8.64e15 &&
  Number.isInteger(h.seconds) && h.seconds >= 0 && h.seconds <= MAX_MINUTES*60 &&
  Number.isInteger(h.minutes) && Number.isInteger(h.total) && h.minutes >= 0 &&
  h.total >= 1 && h.total <= MAX_MINUTES && h.minutes <= h.total &&
  typeof h.complete === 'boolean' && (h.free === null || (
    h.free && Number.isFinite(h.free.startedAt) && h.free.startedAt >= 0 && Number.isInteger(h.free.completed) && h.free.completed >= 0 &&
    Number.isInteger(h.free.rounds) && h.free.rounds >= 0 && h.free.rounds <= h.free.completed
  ));
const historyMode = h => h.amrap ? 'AMRAP' : h.free ? (h.free.startedAt > 0 ? 'EMOM + AMRAP' : 'AMRAP') : 'EMOM';
const freeStats = f => `${f.rounds} volta${f.rounds === 1 ? '' : 's'} inteira${f.rounds === 1 ? '' : 's'} · ${f.completed} exercício${f.completed === 1 ? '' : 's'} concluído${f.completed === 1 ? '' : 's'}`;
const dateLabel = n => new Date(n).toLocaleDateString('pt-BR', {day:'2-digit',month:'short'});

// Cápsulas na ordem do rodízio: o número tem a cor das barras daquele exercício.
const caps = (w) => `<ol class="caps" aria-label="Exercícios, um por minuto, nesta ordem">${w.steps.map((s,i) =>
  `<li class="cap"><i class="cap-n ex-${i % 5}" aria-hidden="true">${i+1}</i><span>${html(s.name)}</span><b>${dose(s)}</b></li>`).join('')}</ol>`;
const modeLabel = w => w.mode === 'amrap' ? 'AMRAP' : 'EMOM';
const loopText = (n, minutes) => `1 volta = ${n} exercício${n === 1 ? '' : 's'} · repita até acabar os ${minutes} min`;
const loop = (n, minutes) => `<div class="emom-loop-row">${ribbon(n, n)}<span class="emom-loop" aria-hidden="true">${icons.loop}</span></div><p>${loopText(n, minutes)}</p>`;
const plan = (w) => `<div class="emom-plan">${w.mode === 'amrap' ? loop(w.steps.length, w.minutes)
  : `${ribbon(w.minutes, w.steps.length)}<p>${w.minutes} min · ${roundsLabel(w.minutes, w.steps.length)}</p>`}</div>`;
const heroMeta = (w, preset) => preset ? 'Uma variação do Cindy: um exercício por minuto.'
  : w.mode === 'amrap' ? `${w.steps.length} exercício${w.steps.length === 1 ? '' : 's'} em sequência, quantas voltas der.`
  : `${w.steps.length} exercício${w.steps.length === 1 ? '' : 's'} em rodízio, um por minuto.`;
const MODE_TEXT = {
  emom: { desc: 'Um exercício por minuto. Terminou as reps, descansa até virar o minuto.', rule: 'Ao acabar a lista, o próximo minuto volta ao primeiro.' },
  amrap: { desc: 'A lista em sequência, sem esperar o minuto. Valem quantas voltas couberem no tempo.', rule: 'Ao acabar a lista, conta uma volta e recomeça do primeiro.' }
};

export function mountEmom(root, opts = {}) {
  root.classList.add('emom-app');
  let saved = [], recent = [], sound = false, persist = true, draft, editing = false, session, interval, ctx, wake, lastNote = '', completion = null, lastMinute = null;
  try {
    const raw = JSON.parse(localStorage.getItem(STORE) || '[]');
    if (Array.isArray(raw)) saved = raw.flatMap(w => { try { return [normalizeWorkout(w)]; } catch { return []; } });
    sound = localStorage.getItem(SOUND) === '1';
  } catch { persist = false; }
  try { const raw = JSON.parse(localStorage.getItem(HISTORY) || '[]'); if (Array.isArray(raw)) recent = raw.filter(validHistory).slice(0,HISTORY_LIMIT); } catch {}
  const remember = () => { try { localStorage.setItem(STORE, JSON.stringify(saved)); } catch { persist = false; } };
  const control = (label, glyph, act, extra = '', cls = '') => `<button type="button" class="icon-btn ${cls}" title="${label}" aria-label="${label}" data-emom="${act}" ${extra}>${glyph}</button>`;

  // O cartão claro: o treino pronto pra começar, com o mascote na borda.
  const linked = w => (w.skill && opts.skillName?.(w.skill)) || null;
  const heroCard = (w, preset) => `<article class="card surface-hero emom-hero" aria-labelledby="emom-hero-title">${mascot()}
    <div class="emom-hero-top"><span class="hero-chip">Pronto pra treinar</span><span class="emom-min">${modeLabel(w)} · ${w.minutes} min</span></div>
    <h2 class="emom-hero-title" id="emom-hero-title">${html(w.name)}</h2>
    <p class="emom-hero-meta">${linked(w) ? `Preparatórios de ${html(linked(w))}, ${w.mode === 'amrap' ? 'quantas voltas der' : 'um por minuto'}.` : heroMeta(w, preset)}</p>
    ${caps(w)}
    ${plan(w)}
    <div class="emom-hero-actions">
      <button type="button" class="btn btn-primary btn-lg" data-emom="start" data-id="${html(w.id)}">${icons.play} Iniciar treino</button>
      <button type="button" class="btn btn-secondary btn-lg emom-side" data-emom="${preset ? 'copy' : 'edit'}" data-id="${html(w.id)}">${preset ? `${icons.copy} Duplicar` : `${icons.edit} Editar`}</button>
    </div>
  </article>`;
  const libraryCard = (w, preset = false) => `<article class="card emom-card">
    <div class="emom-card-head"><h3>${html(w.name)}</h3><span class="emom-min">${modeLabel(w)} · ${w.minutes} min</span></div>
    ${linked(w) ? `<p class="emom-card-link">${icon('star', 2)} Preparação para ${html(linked(w))}</p>` : ''}
    ${caps(w)}
    ${plan(w)}
    <div class="emom-card-actions">
      <button type="button" class="btn btn-secondary btn-md" data-emom="start" data-id="${html(w.id)}">${icons.play} Iniciar</button>
      <button type="button" class="btn btn-ghost btn-md" data-emom="${preset ? 'copy' : 'edit'}" data-id="${html(w.id)}">${preset ? `${icons.copy} Duplicar` : `${icons.edit} Editar`}</button>
    </div>
  </article>`;
  const recap = h => h.free ? (h.minutes ? `${h.minutes} min EMOM · ` : '') + freeStats(h.free) : `${h.minutes}/${h.total} min de EMOM decorridos`;
  const landing = () => {
    const library = [...saved.slice(1).map(w => libraryCard(w)), ...(saved.length ? [libraryCard(PRESET, true)] : [])];
    root.innerHTML = `<div class="screen-head emom-intro">
      <div><h1 class="screen-title">Treinos</h1><p class="screen-sub">EMOM ou AMRAP, com cronômetro.</p></div>
      <button class="btn btn-secondary btn-md emom-new" type="button" data-emom="new">${icons.plus} Novo treino</button>
    </div>
    <div class="emom-columns"><div class="emom-main">
    ${completion ? `<section class="card emom-summary rise" role="status">
      <span class="badge-icon ${completion.complete ? 'tone-success' : 'tone-muted'}">${completion.complete ? icons.check : icons.stop}</span>
      <div class="emom-summary-copy"><p class="eyebrow">${completion.complete ? 'Tempo concluído' : 'Sessão encerrada'}</p><h3>${html(completion.name)}</h3>
      <p><b>${clock(completion.seconds)}</b> de sessão · ${html(recap(completion))}</p>
      ${completion.skill && opts.openSkill && opts.skillName?.(completion.skill) ? `<button type="button" class="btn btn-secondary btn-md emom-log" data-emom="log-skill">${icons.plus} Registrar marca em ${html(opts.skillName(completion.skill))}</button>` : ''}</div>
      ${control('Fechar resumo', icons.x, 'dismiss')}</section>` : ''}
    <div class="emom-feature has-mascot">${heroCard(saved[0] || PRESET, !saved.length)}</div>
    ${library.length ? `<section class="section" aria-labelledby="emom-library-heading"><div class="section-head"><h2 class="eyebrow" id="emom-library-heading">Outros treinos</h2><span class="section-count">${library.length}</span></div><div class="emom-library">${library.join('')}</div></section>` : ''}
    </div><div class="emom-aside">
    <section class="section emom-recent" aria-labelledby="emom-history-heading">
      <div class="section-head"><h2 class="eyebrow" id="emom-history-heading">Histórico recente</h2>${recent.length ? `<span class="section-count">${recent.length}</span>` : ''}</div>
      ${recent.length ? `<ul class="card emom-history">${recent.map(h => `<li>
        <span class="badge-icon is-sm ${h.complete ? 'tone-success' : 'tone-muted'}" aria-hidden="true">${h.complete ? icons.check : icons.stop}</span>
        <div class="emom-history-main"><b>${html(h.name)}</b><p>${historyMode(h)} · ${h.complete ? 'Tempo concluído' : 'Encerrado antes do fim'}</p><p class="emom-history-recap">${html(recap(h))}</p></div>
        <div class="emom-record-time"><b>${clock(h.seconds)}</b><p>${html(dateLabel(h.date))}</p></div></li>`).join('')}</ul>`
      : `<div class="card emom-empty"><span class="badge-icon" aria-hidden="true">${icons.clock}</span><div><b>Nenhuma sessão ainda</b><p>Seus treinos aparecem aqui depois da primeira sessão.</p></div></div>`}
    </section>
    ${!persist ? '<p class="notice emom-persist">Este navegador não está salvando dados entre visitas.</p>' : ''}
    </div></div>`;
  };

  const preview = () => {
    const value = Number(draft.minutes), n = draft.steps.length;
    if (!n || !Number.isInteger(value) || value < 1 || value > MAX_MINUTES) return `<p class="emom-plan-empty">Escolha de 1 a 120 minutos.</p>`;
    return draft.mode === 'amrap' ? loop(n, value) : `${ribbon(value, n)}<p>${value} min · ${roundsLabel(value, n)}</p>`;
  };
  const stepper = (attrs, value, unit, label) => `<div class="stepper">
    <button type="button" class="icon-btn is-secondary" data-emom="step" data-dir="-1" aria-label="Diminuir ${label}">${icons.minus}</button>
    <input class="input" ${attrs} type="number" inputmode="numeric" step="1" value="${html(value)}">
    <button type="button" class="icon-btn is-secondary" data-emom="step" data-dir="1" aria-label="Aumentar ${label}">${icons.plus}</button>
    <span class="stepper-unit" data-unit>${unit}</span></div>`;
  const renderEditor = (focusIndex) => {
    const n = draft.steps.length;
    root.innerHTML = `<section class="emom-editor rise">
      <div class="screen-head"><div><p class="screen-sub emom-editor-kicker">${editing ? 'Seu treino' : 'Treinos'}</p><h2 class="screen-title">${editing ? 'Editar treino' : 'Novo treino'}</h2></div>${control('Cancelar edição', icons.x, 'cancel', '', 'is-secondary')}</div>
      ${draft.skill && opts.skillName?.(draft.skill) ? `<p class="emom-linked">${icon('star', 2)}<span>Montado a partir de <b>${html(opts.skillName(draft.skill))}</b>. Ajuste à vontade.</span></p>` : ''}
      <form class="emom-form" autocomplete="off" novalidate>
      <div class="card emom-overview">
        <div class="field"><span class="field-label" id="emom-mode-label">Formato</span>
          <div class="seg" role="radiogroup" aria-labelledby="emom-mode-label">
            <label${draft.mode !== 'amrap' ? ' data-on' : ''}><input type="radio" name="mode" value="emom"${draft.mode !== 'amrap' ? ' checked' : ''}>EMOM</label>
            <label${draft.mode === 'amrap' ? ' data-on' : ''}><input type="radio" name="mode" value="amrap"${draft.mode === 'amrap' ? ' checked' : ''}>AMRAP</label>
          </div>
          <p class="emom-mode-desc">${MODE_TEXT[draft.mode === 'amrap' ? 'amrap' : 'emom'].desc}</p>
        </div>
        <label class="field"><span class="field-label">Nome do treino</span><input class="input" name="name" maxlength="56" placeholder="Ex.: Barra e core" value="${html(draft.name)}"></label>
        <div class="field"><span class="field-label" id="emom-duration-label">Duração</span>${stepper('name="minutes" min="1" max="120" aria-labelledby="emom-duration-label"', draft.minutes, 'min', 'a duração')}</div>
        <div class="emom-plan" data-duration aria-live="polite">${preview()}</div>
      </div>
      <div class="section-head emom-order-head"><h3 class="eyebrow">Ordem dos exercícios</h3><span class="section-count">${n} de 24</span></div>
      <p class="emom-rule">${MODE_TEXT[draft.mode === 'amrap' ? 'amrap' : 'emom'].rule}</p>
      <ol class="emom-steps">${draft.steps.map((s,i) => `<li class="card emom-step" data-index="${i}">
        <div class="emom-step-head">
          <span class="emom-step-title"><i class="cap-n ex-${i % 5}" aria-hidden="true">${i+1}</i><span>Exercício ${i+1}</span></span>
          <div class="emom-step-actions">
            ${control(`Mover exercício ${i+1} para cima`,icons.up,'up',i === 0 ? 'disabled' : '','is-sm')}
            ${control(`Mover exercício ${i+1} para baixo`,icons.down,'down',i === n-1 ? 'disabled' : '','is-sm')}
            ${control(`Remover exercício ${i+1}`,icons.trash,'remove',n === 1 ? 'disabled' : '','is-sm')}
          </div>
        </div>
        <input class="input" data-field="name" maxlength="56" placeholder="Ex.: Flexão" aria-label="Nome do exercício ${i+1}" value="${html(s.name)}">
        <div class="emom-step-dose">
          <div class="seg is-compact" role="radiogroup" aria-label="Unidade do exercício ${i+1}">
            <label${s.kind === 'reps' ? ' data-on' : ''}><input type="radio" name="kind-${i}" value="reps" data-field="kind"${s.kind === 'reps' ? ' checked' : ''}>Reps</label>
            <label${s.kind === 'seconds' ? ' data-on' : ''}><input type="radio" name="kind-${i}" value="seconds" data-field="kind"${s.kind === 'seconds' ? ' checked' : ''}>Segundos</label>
          </div>
          ${stepper(`data-field="amount" min="1" max="${s.kind === 'seconds' ? '60' : '999'}" aria-label="Quantidade do exercício ${i+1}"`, s.amount, s.kind === 'seconds' ? 's' : 'reps', `a quantidade do exercício ${i+1}`)}
        </div>
      </li>`).join('')}</ol>
      <button type="button" class="btn btn-secondary btn-lg btn-block emom-add" data-emom="add" ${n >= 24 ? 'disabled' : ''}>${icons.plus} Adicionar exercício</button>
      <p class="notice" role="alert" data-error hidden></p>
      <div class="emom-editor-foot">
        <button class="btn btn-primary btn-lg btn-block" type="submit">${icons.check} Salvar treino</button>
        <button type="button" class="btn btn-ghost btn-md" data-emom="cancel">Cancelar</button>
        ${editing ? `<button type="button" class="btn btn-ghost btn-md emom-delete" data-emom="delete" data-id="${html(draft.id)}">${icons.trash} Excluir treino</button>` : ''}
      </div>
      </form></section>`;
    if (Number.isInteger(focusIndex)) root.querySelector(`[data-index="${focusIndex}"] input[data-field="name"]`)?.focus();
  };
  const elapsed = () => session.paused == null ? Math.max(0, performance.now() - session.anchor) : session.paused;
  const ensureAudio = async () => {
    if (!sound) return;
    try { const Audio = globalThis.AudioContext || globalThis.webkitAudioContext; if (!Audio) return; ctx ||= new Audio(); await ctx.resume(); } catch {}
  };
  const ping = (freq = 660) => {
    if (!sound || ctx?.state !== 'running') return;
    try {
      const tone = ctx.createOscillator(), volume = ctx.createGain(), start = ctx.currentTime;
      tone.frequency.value = freq; volume.gain.setValueAtTime(0.09, start);
      volume.gain.exponentialRampToValueAtTime(0.002, start + .19);
      tone.connect(volume); volume.connect(ctx.destination); tone.start(start); tone.stop(start + .2);
    } catch {}
  };
  const lockScreen = async () => {
    if (!session || session.paused != null || document.visibilityState !== 'visible') return;
    try { if (typeof window.GravidadeAndroid?.wake === 'function') { window.GravidadeAndroid.wake(true); return; } } catch {}
    if (wake) return;
    const active = session;
    try {
      const lock = await navigator.wakeLock?.request('screen');
      if (!lock) return;
      if (session !== active || session.paused != null || wake) { await lock.release(); return; }
      wake = lock; lock.addEventListener('release', () => { if (wake === lock) wake = null; });
    } catch {}
  };
  const unlockScreen = () => {
    try { window.GravidadeAndroid?.wake?.(false); } catch {}
    const lock = wake; wake = null; lock?.release().catch(() => {});
  };
  // Cronômetro: cartão escuro com o relógio e o rodízio; cartão claro com o exercício de agora e a ação.
  const renderClock = () => {
    const w = session.workout;
    lastMinute = null;
    root.innerHTML = `<section class="emom-timer rise" data-phase="prep" aria-label="Cronômetro ${modeLabel(w)}">
      <div class="card emom-clock-card">
        <div class="emom-timer-top">
          <p class="emom-phase"><span class="emom-phase-icon" data-phase-icon aria-hidden="true">${icons.clock}</span><span data-phase-label role="status"></span></p>
          ${control(sound ? 'Desativar som' : 'Ativar som', sound ? icons.sound : icons.mute, 'sound', `aria-pressed="${sound}"`, 'is-secondary')}
        </div>
        <div class="emom-inline-clock"><span data-clock role="timer" aria-label="Tempo deste minuto"></span></div>
        <p class="emom-clock-caption" data-clock-caption>Tempo restante neste minuto</p>
        <div class="emom-meter" aria-hidden="true"><div class="emom-meter-track"><i data-meter></i><div class="emom-meter-ticks"></div></div><b data-playhead></b></div>
        <div class="emom-meter-labels"><span data-minute></span><span><span data-total-label>Total: </span><b data-total></b></span></div>
        <div class="emom-session" data-ribbon>${ribbon(w.minutes, w.steps.length, () => 'next')}</div>
      </div>
      <article class="card surface-hero emom-now">
        <div class="emom-now-top"><span class="hero-chip">Agora</span><span class="emom-now-routine" data-routine></span></div>
        <div class="emom-now-line"><h3 data-current></h3><p class="emom-target" data-dose></p></div>
        <p class="emom-now-hint" data-work></p>
        <p class="emom-mode-hint" data-mode-hint hidden>AMRAP: faça quantas voltas conseguir no tempo restante.</p>
        <p class="emom-upnext"><span>A seguir</span><b data-next></b></p>
        <button type="button" class="btn btn-primary btn-lg btn-block" data-emom="advance" hidden>${icons.check} Concluir exercício</button>
        <button type="button" class="btn btn-primary btn-lg btn-block" data-emom="mark" hidden>${icons.check} Terminei as reps</button>
      </article>
      <div class="emom-timer-actions">
        <button type="button" class="btn btn-secondary btn-lg" data-emom="pause">${icons.pause} Pausar</button>
        <button type="button" class="btn btn-ghost btn-lg" data-emom="stop">${icons.stop} Encerrar</button>
      </div>
      <button type="button" class="btn btn-ghost btn-md emom-free-toggle" data-emom="free" hidden>${icons.loop} Seguir em AMRAP</button>
    </section>`;
    setText('[data-routine]', w.name);
    update();
  };
  const setText = (selector, value) => { const el = root.querySelector(selector); if (el && el.textContent !== value) el.textContent = value; };
  const finish = (complete) => {
    if (!session) return;
    const {workout, free} = session;
    const t = describeTime(workout, elapsed(), session.marked);
    const seconds = Math.floor(t.used / 1000);
    complete = complete || t.phase === 'done';
    const status = free ? { ...free, rounds: Math.floor(free.completed / workout.steps.length) } : null;
    completion = { name: workout.name, date: Date.now(), seconds,
      minutes: Math.floor(Math.min(t.used, free?.startedAt ?? t.used) / 60_000), total: workout.minutes, complete, free: status,
      ...(workout.mode === 'amrap' ? { amrap: true } : {}), ...(workout.skill ? { skill: workout.skill } : {}) };
    if (seconds > 0 || status?.completed) {
      recent = [completion,...recent].slice(0,HISTORY_LIMIT);
      try { localStorage.setItem(HISTORY,JSON.stringify(recent)); } catch { persist = false; }
    }
    if (complete) ping(990);
    clearInterval(interval); unlockScreen(); session = null; landing();
    root.querySelector('.emom-summary')?.scrollIntoView?.({ block: 'nearest' });
  };
  function update() {
    if (!session) return;
    // AMRAP: terminada a contagem, a sessão já começa no ritmo livre, do primeiro exercício, sem minuto de EMOM antes
    if (session.workout.mode === 'amrap' && !session.free && describeTime(session.workout, elapsed()).phase !== 'prep') {
      session.free = { startedAt: 0, first: 0, completed: 0 }; lastMinute = null;
      if (session.paused == null) ping(880);
    }
    const {workout:w, free} = session, paused = session.paused != null;
    const t = free ? describeFree(w, elapsed(), free) : describeTime(w, elapsed(), session.marked);
    if (t.phase === 'done') { finish(true); return; }
    const current = w.steps[t.index % w.steps.length], next = w.steps[(t.index + 1) % w.steps.length];
    const toneMark = free ? `free-${t.index}` : t.phase === 'prep' ? `prep-${t.sec}` : `${t.index}-${t.phase}`;
    if (!paused && toneMark !== lastNote) { lastNote = toneMark; if (!free) ping(t.phase === 'work' ? 880 : t.phase === 'rest' ? 440 : 560); }
    const phase = paused ? 'paused' : t.phase;
    const panel = root.querySelector('.emom-timer');
    if (panel.dataset.mode !== (free ? 'free' : 'emom')) panel.dataset.mode = free ? 'free' : 'emom';
    if (panel.dataset.phase !== phase || !panel.dataset.iconReady) {
      panel.dataset.phase = phase;
      panel.dataset.iconReady = 'true';
      panel.querySelector('[data-phase-icon]').innerHTML = ({ prep:icons.clock, work:icons.pulse, rest:icons.check, paused:icons.pause })[phase];
    }
    const urgent = (!paused && (t.phase === 'work' || t.phase === 'rest') && t.sec <= 5);
    if (panel.hasAttribute('data-final') !== urgent) panel.toggleAttribute('data-final', urgent);
    setText('[data-phase-label]', paused ? 'Em pausa' : free ? 'AMRAP' : ({prep:'Prepare-se',work:'Em execução',rest:'Em descanso'})[phase]);
    const clockEl = panel.querySelector('[data-clock]');
    const clockLabel = free ? 'Tempo restante da sessão' : 'Tempo deste minuto';
    if (clockEl.getAttribute('aria-label') !== clockLabel) clockEl.setAttribute('aria-label',clockLabel);
    setText('[data-clock]', clock(t.sec));
    setText('[data-clock-caption]', free ? 'Tempo restante da sessão' : t.phase === 'prep' ? 'Tempo até o início' : 'Tempo restante neste minuto');
    setText('[data-minute]', free ? `${free.completed} concluído${free.completed === 1 ? '' : 's'}` : t.phase === 'prep' ? 'Preparação' : `Minuto ${t.index+1} de ${w.minutes}`);
    setText('[data-current]', current.name); setText('[data-dose]', dose(current));
    setText('[data-work]', paused ? 'Retome quando estiver pronto.' : free ? 'Conclua cada exercício para avançar.' : t.phase === 'prep' ? 'Posicione-se para o primeiro exercício.' : t.phase === 'rest' ? 'O próximo exercício começa na virada.' : t.workLeft == null ? 'Terminou as reps? Marque para iniciar o descanso.' : `Faltam ${t.workLeft} s para o descanso.`);
    setText('[data-next]', free || t.index + 1 < w.minutes ? `${next.name} · ${dose(next)}` : 'Fim do treino');
    setText('[data-total]', free ? `${t.rounds} volta${t.rounds === 1 ? '' : 's'}` : clock(t.left));
    setText('[data-total-label]', free ? 'AMRAP: ' : 'Total: ');
    panel.querySelector('[data-mode-hint]').hidden = !free;
    const progress = t.phase === 'prep' ? t.sec/(PREP/1000) : 1-t.progress;
    const meter = panel.querySelector('.emom-meter');
    const segment = Math.max(0,Math.min(12,Math.ceil(progress * 12)));
    meter.style.setProperty('--meter-remaining', `${segment * 100 / 12}%`);
    // o rodízio da sessão: minutos passados acesos, o de agora em destaque, os seguintes apagados
    const minute = t.phase === 'prep' ? -1 : Math.min(w.minutes - 1, Math.floor(t.used / 60_000));
    if (minute !== lastMinute) {
      lastMinute = minute;
      panel.querySelectorAll('[data-ribbon] i').forEach((bar, i) => { bar.dataset.m = i < minute ? 'done' : i === minute ? 'now' : 'next'; });
    }
    const mark = panel.querySelector('[data-emom="mark"]');
    mark.hidden = !!free || !(t.phase === 'work' && current.kind === 'reps');
    mark.disabled = paused;
    const advance = panel.querySelector('[data-emom="advance"]');
    advance.hidden = !free;
    advance.disabled = paused;
    const switchMode = panel.querySelector('[data-emom="free"]');
    switchMode.hidden = !!free || t.phase === 'prep';
    switchMode.disabled = paused;
  }
  const start = w => { draft = null; completion = null; lastNote = ''; session = {workout: clone(w), anchor: performance.now(), paused: null, free: null, marked: new Set()}; ensureAudio(); renderClock(); interval = setInterval(update, 100); lockScreen(); root.querySelector('.emom-timer')?.scrollIntoView?.({block:'nearest'}); };
  root.addEventListener('input', e => {
    if (!draft) return;
    if (e.target.name === 'mode') {
      // trocar o formato redesenha o editor (texto, prévia); o rascunho guarda tudo o que já foi digitado
      draft.mode = e.target.value; renderEditor();
      root.querySelector('input[name="mode"]:checked')?.focus({preventScroll:true});
      return;
    }
    const item = e.target.closest('[data-index]');
    if (item && e.target.dataset.field) draft.steps[Number(item.dataset.index)][e.target.dataset.field] = e.target.value;
    else if (e.target.name === 'name' || e.target.name === 'minutes') draft[e.target.name] = e.target.value;
    if (e.target.name === 'minutes') root.querySelector('[data-duration]').innerHTML = preview();
    if (e.target.dataset.field === 'kind') {
      item.querySelector('[data-field="amount"]').max = e.target.value === 'seconds' ? '60' : '999';
      item.querySelector('[data-unit]').textContent = e.target.value === 'seconds' ? 's' : 'reps';
      item.querySelectorAll('[data-field="kind"]').forEach(r => r.parentElement.toggleAttribute('data-on', r.checked));
    }
  });
  root.addEventListener('submit', e => {
    if (!e.target.matches('.emom-form')) return;
    e.preventDefault();
    try {
      const workout = normalizeWorkout(draft), pos = saved.findIndex(w => w.id === workout.id);
      if (pos >= 0) saved[pos] = workout; else saved.unshift(workout);
      remember(); draft = null; landing(); window.scrollTo(0, 0);
    } catch (err) {
      const alert = root.querySelector('[data-error]'); alert.textContent = err.message; alert.hidden = false;
    }
  });
  root.addEventListener('click', e => {
    const button = e.target.closest('[data-emom]');
    if (!button || button.disabled) return;
    const act = button.dataset.emom, workout = button.dataset.id === 'cindy' ? PRESET : saved.find(w => w.id === button.dataset.id);
    const i = Number(button.closest('[data-index]')?.dataset.index);
    const openEditor = () => { renderEditor(); window.scrollTo(0, 0); root.querySelector('[name="name"]').focus({preventScroll:true}); };
    switch (act) {
      case 'new': draft = newDraft(); editing = false; openEditor(); break;
      case 'copy': draft = {...clone(PRESET), id:'', name:'Cindy alternado (cópia)'}; editing = false; openEditor(); break;
      case 'edit': if (workout) { draft = clone(workout); editing = true; openEditor(); } break;
      case 'cancel': draft = null; landing(); window.scrollTo(0, 0); break;
      case 'add': if (draft.steps.length < 24) { draft.steps.push(row()); renderEditor(draft.steps.length-1); } break;
      case 'remove': if (draft.steps.length > 1) { draft.steps.splice(i,1); renderEditor(Math.min(i,draft.steps.length-1)); } break;
      case 'up': case 'down': {
        const next = i + (act === 'up' ? -1 : 1);
        if (next >= 0 && next < draft.steps.length) { [draft.steps[i],draft.steps[next]] = [draft.steps[next],draft.steps[i]]; renderEditor(next); }
        break;
      }
      case 'step': {
        // [−] e [+]: mexem no campo do lado e avisam como se fosse digitado
        const input = button.parentElement.querySelector('input');
        const min = Number(input.min) || 1, max = Number(input.max) || 999;
        const value = Number(input.value), base = Number.isFinite(value) && input.value !== '' ? Math.round(value) : min;
        input.value = String(Math.max(min, Math.min(max, base + Number(button.dataset.dir))));
        input.dispatchEvent(new Event('input', { bubbles: true }));
        break;
      }
      case 'delete': if (workout && confirm(`Excluir “${workout.name}” dos seus treinos?`)) { saved = saved.filter(w => w.id !== workout.id); remember(); draft = null; landing(); window.scrollTo(0, 0); } break;
      case 'dismiss': completion = null; landing(); break;
      case 'log-skill': if (completion?.skill) opts.openSkill?.(completion.skill); break;
      case 'start': if (workout && !session) start(workout); break;
      case 'stop': finish(false); break;
      case 'pause':
        if (!session) break;
        if (session.paused == null) {
          session.paused = elapsed(); unlockScreen(); button.innerHTML = `${icons.play} Retomar`;
        } else {
          session.anchor = performance.now()-session.paused; session.paused = null; ensureAudio(); lockScreen(); button.innerHTML = `${icons.pause} Pausar`;
        }
        update(); break;
      case 'free': if (session && !session.free && session.paused == null) {
        session.free = startFreePace(describeTime(session.workout, elapsed(), session.marked));
        if (session.free) { lastMinute = null; update(); root.querySelector('[data-emom="advance"]')?.focus({preventScroll:true}); }
      } break;
      case 'advance': if (session?.free && session.paused == null) {
        session.free = advanceFree(session.workout, elapsed(), session.free); update();
      } break;
      case 'mark': if (session && !session.free && session.paused == null) {
        const t = describeTime(session.workout, elapsed(), session.marked);
        if (t.phase === 'work' && session.workout.steps[t.index % session.workout.steps.length].kind === 'reps') { session.marked.add(t.index); update(); }
      } break;
      case 'sound':
        sound = !sound; try { localStorage.setItem(SOUND,sound ? '1' : '0'); } catch {}
        button.innerHTML = sound ? icons.sound : icons.mute;
        button.title = sound ? 'Desativar som' : 'Ativar som';
        button.setAttribute('aria-label',button.title);
        button.setAttribute('aria-pressed',String(sound));
        ensureAudio().then(() => ping()); break;
    }
  });
  document.addEventListener('visibilitychange', () => { if (session && document.visibilityState === 'visible') { update(); lockScreen(); } });
  landing();
  return {
    // abre o editor com um rascunho vindo de fora (ex.: preparatórios de uma habilidade); não interrompe uma sessão
    openDraft(d) {
      if (session) return false;
      completion = null; editing = false;
      draft = { id: '', name: String(d.name ?? ''), minutes: String(d.minutes ?? '12'), mode: d.mode === 'amrap' ? 'amrap' : 'emom',
        steps: (d.steps ?? []).slice(0, 24).map(x => ({ name: String(x.name ?? ''), kind: x.kind === 'seconds' ? 'seconds' : 'reps', amount: String(x.amount ?? '5') })), ...(d.skill ? { skill: d.skill } : {}) };
      if (!draft.steps.length) draft.steps = [row()];
      renderEditor(); window.scrollTo(0, 0);
      return true;
    }
  };
}
