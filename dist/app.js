import { mountSkills } from './skills.js';
import { mountEmom } from './emom.js';
const tabs = [...document.querySelectorAll('[role="tab"]')];
const track = document.querySelector('.dock-track');
let current = 'habilidades', lastHab = '#habilidades';
const scrollByTab = new Map();

// A cápsula ativa mede o botão aceso e desliza até ele (largura e posição), sem números fixos.
function placeMarker() {
  const active = tabs.find(t => t.getAttribute('aria-selected') === 'true');
  if (!active) return;
  track.style.setProperty('--mx', `${active.offsetLeft}px`);
  track.style.setProperty('--mw', `${active.offsetWidth}px`);
}

function show(tab, focus = false) {
  const btn = tabs.find(t => t.dataset.tab === tab) || tabs[0];
  const next = btn.dataset.tab;
  const pane = document.getElementById(btn.getAttribute('aria-controls'));
  const changed = current !== next;
  if (changed) scrollByTab.set(current, window.scrollY);
  for (const t of tabs) {
    const active = t === btn;
    t.setAttribute('aria-selected', String(active));
    t.tabIndex = active ? 0 : -1;
    // os painéis têm id próprio (painel-*): o #emom do endereço não faz o navegador rolar até eles
    document.getElementById(t.getAttribute('aria-controls')).hidden = !active;
  }
  track.dataset.active = next;
  placeMarker();
  if (focus) btn.focus({ preventScroll: true });
  if (changed) {
    current = next;
    window.scrollTo(0, scrollByTab.get(next) || 0);
    if (!matchMedia('(prefers-reduced-motion: reduce)').matches && pane.animate) {
      pane.getAnimations().forEach(a => a.cancel());
      pane.animate([{ opacity: .6, transform: 'translateY(6px)' }, { opacity: 1, transform: 'none' }], { duration: 220, easing: 'cubic-bezier(.2,.7,.2,1)' });
    }
  }
}

// Trocar de aba guarda onde você estava no céu; tocar de novo em Habilidades volta ao céu inteiro.
function select(tab, focus = false) {
  if (tab === 'emom') {
    if (current === 'habilidades') lastHab = location.hash.startsWith('#habilidades') ? location.hash : '#habilidades';
    if (location.hash !== '#emom') history.replaceState(null, '', '#emom');
    show('emom', focus);
  } else if (current === 'habilidades') {
    skills.home();
  } else {
    if (location.hash !== lastHab) history.replaceState(null, '', lastHab);
    show('habilidades', focus);
    skills.sync();
  }
}
for (const t of tabs) {
  t.addEventListener('click', () => select(t.dataset.tab));
  t.addEventListener('keydown', e => {
    if (!['ArrowLeft', 'ArrowRight', 'Home', 'End'].includes(e.key)) return;
    e.preventDefault();
    const i = tabs.indexOf(t), next = e.key === 'Home' ? tabs[0] : e.key === 'End' ? tabs.at(-1) : tabs[1 - i];
    select(next.dataset.tab, true);
  });
}
window.addEventListener('hashchange', () => {
  if (location.hash.startsWith('#emom')) show('emom');
  else { show('habilidades'); skills.sync(); }
});
window.addEventListener('resize', placeMarker);

// No celular, enquanto um campo está focado, o dock sai do caminho do teclado (Atlas faz o mesmo).
const coarse = matchMedia('(pointer: coarse)');
const typing = el => el?.matches?.('input:not([type=radio]):not([type=checkbox]), select, textarea');
document.addEventListener('focusin', e => { if (coarse.matches && typing(e.target)) document.body.dataset.typing = ''; });
document.addEventListener('focusout', () => setTimeout(() => { if (!typing(document.activeElement)) delete document.body.dataset.typing; }, 60));

// As duas abas conversam: uma habilidade monta um treino com seus preparatórios,
// e um treino ligado a uma habilidade oferece registrar a marca no fim.
const skills = mountSkills(document.getElementById('tree-root'), {
  train: draft => { if (!emom.openDraft(draft)) return false; select('emom'); return true; }
});
const emom = mountEmom(document.getElementById('emom-root'), {
  skillName: id => skills.name(id),
  openSkill: id => { select('habilidades'); skills.open(id, { record: true }); }
});

// Botão voltar do Android (MainActivity chama isto): fecha diálogo, sobe um nível no céu ou volta da aba de treinos.
window.gravidadeBack = () => {
  const dialog = document.querySelector('dialog[open]');
  if (dialog) { dialog.close(); return true; }
  if (current === 'emom') { select('habilidades'); return true; }
  return skills.up();
};

show(location.hash.startsWith('#emom') ? 'emom' : 'habilidades');
// mede de novo quando a Sora chega (a largura dos rótulos muda) e só então liga a transição
(document.fonts?.ready ?? Promise.resolve()).then(() => { placeMarker(); requestAnimationFrame(() => { track.dataset.ready = ''; }); });
