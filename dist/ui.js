// Peças visuais compartilhadas entre Habilidades e EMOM: ícones, mascote e o rodízio do EMOM.
// Tudo em SVG embutido (a edição Android não carrega imagens externas nem data: URIs).

const PATHS = {
  play: '<path d="M8 5.5v13a1 1 0 0 0 1.5.86l10.4-6.5a1 1 0 0 0 0-1.72L9.5 4.64A1 1 0 0 0 8 5.5Z"/>',
  pause: '<path d="M9 5v14M15 5v14"/>',
  plus: '<path d="M12 5v14M5 12h14"/>',
  minus: '<path d="M5 12h14"/>',
  up: '<path d="m6 14 6-6 6 6"/>',
  down: '<path d="m6 10 6 6 6-6"/>',
  x: '<path d="m6 6 12 12M18 6 6 18"/>',
  check: '<path d="m5 12.5 4.2 4.2L19 7"/>',
  edit: '<path d="m14 5 5 5M5 19l4-1L20 7a2.1 2.1 0 0 0-3-3L6 15z"/>',
  copy: '<rect x="8.5" y="8.5" width="11" height="11" rx="3"/><path d="M15.5 8.5V7a2.5 2.5 0 0 0-2.5-2.5H7A2.5 2.5 0 0 0 4.5 7v6A2.5 2.5 0 0 0 7 15.5h1.5"/>',
  trash: '<path d="M5 7h14M10 7V5h4v2M7 7l1 12h8l1-12"/>',
  sound: '<path d="M5 9h4l4-4v14l-4-4H5zM16 9c2 2 2 4 0 6M19 6c4 4 4 8 0 12"/>',
  mute: '<path d="M5 9h4l4-4v14l-4-4H5zM17 10l4 4m0-4-4 4"/>',
  stop: '<rect x="6.5" y="6.5" width="11" height="11" rx="2.5"/>',
  pulse: '<path d="M2 12h5l2.5-5 4 10 2.5-5H22"/>',
  clock: '<circle cx="12" cy="13" r="8"/><path d="M12 9v4l2.5 2M9.5 2.5h5"/>',
  arrow: '<path d="M5 12h14m-5-5 5 5-5 5"/>',
  chevron: '<path d="m9 6 6 6-6 6"/>',
  back: '<path d="m15 6-6 6 6 6"/>',
  star: '<path d="m12 3 2.2 6.8L21 12l-6.8 2.2L12 21l-2.2-6.8L3 12l6.8-2.2z"/>',
  map: '<path d="M9 4 3 6v14l6-2 6 2 6-2V4l-6 2-6-2Zm0 0v14m6-12v14"/>',
  info: '<circle cx="12" cy="12" r="9"/><path d="M12 11v5M12 7.6v.1"/>',
  lock: '<rect x="5.5" y="10.5" width="13" height="10" rx="2.5"/><path d="M8.5 10.5V8a3.5 3.5 0 0 1 7 0v2.5"/>',
  flag: '<path d="M7 20V4m0 1h11l-2.8 4L18 13H7"/>',
  dot: '<circle cx="12" cy="12" r="3.2" fill="currentColor" stroke="none"/>',
  free: '<path d="M4 17c3-6 6-10 8-10s3 3 3 5-1 5 1 5 3-3 4-5"/>',
  loop: '<path d="m17 2.5 3 3-3 3"/><path d="M4 11.5v-2a4 4 0 0 1 4-4h12"/><path d="m7 21.5-3-3 3-3"/><path d="M20 12.5v2a4 4 0 0 1-4 4H4"/>',
  mountain: '<path d="M3 19 9.5 8l3.5 5.5L15.5 10 21 19Z"/>',
  puxar: '<path d="M5 5h14M8 9l4-4 4 4M12 5v14"/>',
  empurrar: '<path d="M5 19h14M8 15l4 4 4-4M12 5v14"/>',
  core: '<circle cx="12" cy="12" r="7"/><circle cx="12" cy="12" r="2"/><path d="M12 2v3m0 14v3M2 12h3m14 0h3"/>',
  pernas: '<path d="M8 4v7l-4 8h5l4-7 2 7h5l-3-9V4M8 4h9"/>'
};
export const icon = (name, width = 1.8) =>
  `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="${width}" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${PATHS[name]}</svg>`;

// O mascote: um planetinha laranja de faixa roxa, primo do mascote do Atlas. No Atlas ele fica de pé
// na borda do cartão claro; aqui ele segura a borda e passa o queixo por cima, como numa barra fixa.
// A linha y = 66 do desenho coincide com a borda do cartão: a cabeça some atrás dela, as mãos ficam na frente.
let mascotCount = 0;
export function mascot() {
  const clip = `gm-clip-${++mascotCount}`;
  return `<svg class="mascot" viewBox="0 0 120 76" aria-hidden="true" focusable="false">
  <defs><clipPath id="${clip}"><rect width="120" height="66"/></clipPath></defs>
  <path fill="#FFC94A" d="m12 16 2.6 6.4 6.4 2.6-6.4 2.6-2.6 6.4-2.6-6.4-6.4-2.6 6.4-2.6z"/>
  <path fill="#FF4F7B" d="m108 6 2 5 5 2-5 2-2 5-2-5-5-2 5-2z"/>
  <g clip-path="url(#${clip})"><g class="mascot-head">
    <circle cx="60" cy="48" r="31" fill="#FF7A33"/>
    <path fill="#E85F1C" d="M91 48a31 31 0 0 1-56.8 17.1A29.1 29.1 0 0 0 83.5 31.1a31 31 0 0 1 7.5 16.9z"/>
    <ellipse cx="44" cy="25" rx="7" ry="3.8" fill="#fff" opacity=".35" transform="rotate(-28 44 25)"/>
    <path fill="none" stroke="#8B6CFF" stroke-width="8" d="M30.2 40.5Q60 27.5 89.8 40.5"/>
    <path fill="none" stroke="#8B6CFF" stroke-width="4.6" stroke-linecap="round" d="M88 36q9-1 15-9M89 40q10 2 17-1"/>
    <path fill="none" stroke="#fff" stroke-width="1.6" stroke-linecap="round" opacity=".35" d="M40 36.2Q60 30 80 36.2"/>
    <ellipse cx="49" cy="50" rx="6" ry="7" fill="#fff"/><ellipse cx="71" cy="50" rx="6" ry="7" fill="#fff"/>
    <circle cx="50" cy="48" r="3.5" fill="#1B1730"/><circle cx="72" cy="48" r="3.5" fill="#1B1730"/>
    <circle cx="51.3" cy="46.5" r="1.2" fill="#fff"/><circle cx="73.3" cy="46.5" r="1.2" fill="#fff"/>
    <circle cx="40.5" cy="58" r="3.8" fill="#FF4F7B" opacity=".55"/><circle cx="79.5" cy="58" r="3.8" fill="#FF4F7B" opacity=".55"/>
    <path fill="none" stroke="#1B1730" stroke-width="2.4" stroke-linecap="round" d="M55.5 59.5q4.5 4 9 0"/>
  </g></g>
  <g fill="#FF7A33"><rect x="13" y="59" width="21" height="14" rx="7"/><rect x="86" y="59" width="21" height="14" rx="7"/></g>
  <path fill="none" stroke="#C9531A" stroke-width="1.6" stroke-linecap="round" d="M19.5 66v4.5M23.5 66v4.5M27.5 66v4.5M92.5 66v4.5M96.5 66v4.5M100.5 66v4.5"/>
</svg>`;
}

// O rodízio: uma barra por minuto, na cor do exercício daquele minuto.
// state(i) devolve um atributo opcional por minuto (usado pelo cronômetro: feito / agora / depois).
export function ribbon(minutes, stepCount, state) {
  const gap = minutes <= 30 ? 3 : minutes <= 60 ? 2 : 1;
  const bars = Array.from({ length: minutes }, (_, i) =>
    `<i class="ex-${(i % stepCount) % 5}"${state ? ` data-m="${state(i)}"` : ''}></i>`).join('');
  return `<div class="ribbon"${minutes > 40 ? ' data-dense' : ''} style="--rgap:${gap}px" aria-hidden="true">${bars}</div>`;
}

export const roundsLabel = (minutes, stepCount) => {
  const rounds = Math.floor(minutes / stepCount), extra = minutes % stepCount;
  if (!rounds) return `${extra} exercício${extra === 1 ? '' : 's'}`;
  return `${rounds} volta${rounds === 1 ? '' : 's'} completa${rounds === 1 ? '' : 's'}${extra ? ` + ${extra} exercício${extra === 1 ? '' : 's'}` : ''}`;
};
