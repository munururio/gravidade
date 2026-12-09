import { test } from 'node:test';
import assert from 'node:assert/strict';
import { SKILLS, SKILL, REGIONS, REGION, LANDMARKS, V1_IDS, LEVELS, criterion, shortCriterion, levelForMark, parseCriterion } from '../dist/catalog.js';

test('catálogo: ids únicos e tamanho dentro do pedido (50–80)', () => {
  assert.equal(new Set(SKILLS.map(s => s.id)).size, SKILLS.length);
  assert.ok(SKILLS.length >= 50 && SKILLS.length <= 80, `tem ${SKILLS.length}`);
});
test('catálogo: toda habilidade aponta para região e caminho que existem', () => {
  for (const s of SKILLS) {
    const r = REGION.get(s.region);
    assert.ok(r, `${s.id}: região ${s.region}`);
    assert.ok(r.paths.some(p => p.id === s.path), `${s.id}: caminho ${s.path}`);
    assert.ok(s.alt >= 1 && s.alt <= 8, `${s.id}: altitude`);
    assert.ok(['reps', 'hold', 'mob'].includes(s.kind), `${s.id}: tipo`);
  }
  for (const r of REGIONS) for (const p of r.paths) assert.ok(SKILLS.some(s => s.path === p.id), `caminho vazio ${p.id}`);
});
test('catálogo: pré-requisitos e recomendados existem, com nível válido, e não formam ciclo', () => {
  for (const s of SKILLS) for (const [id, lv] of [...s.req, ...s.rec]) {
    assert.ok(SKILL.has(id), `${s.id} → ${id}`);
    assert.ok(Number.isInteger(lv) && lv >= 1 && lv <= 4, `${s.id} → ${id}: nível ${lv}`);
    assert.notEqual(id, s.id);
  }
  const state = new Map();
  const visit = id => {
    if (state.get(id) === 'ok') return;
    assert.notEqual(state.get(id), 'open', `ciclo passando por ${id}`);
    state.set(id, 'open');
    for (const [r] of SKILL.get(id).req) visit(r);
    state.set(id, 'ok');
  };
  SKILLS.forEach(s => visit(s.id));
});
test('catálogo: pré-requisito necessário fica abaixo no céu (altitude menor)', () => {
  for (const s of SKILLS) for (const [id] of s.req) assert.ok(SKILL.get(id).alt < s.alt || SKILL.get(id).region !== s.region, `${id} (${SKILL.get(id).alt}) → ${s.id} (${s.alt})`);
});
test('catálogo: quatro critérios por habilidade, conteúdo completo', () => {
  for (const s of SKILLS) {
    assert.equal(s.m.length, 4, s.id);
    for (const k of ['name', 'short', 'q', 'd', 'eq']) assert.ok(s[k] && s[k].length > 1, `${s.id}.${k}`);
    assert.ok(s.tips.length >= 2 && s.err.length >= 2, `${s.id}: dicas e erros`);
    assert.ok(s.cap.length >= 1, `${s.id}: capacidades`);
    if (s.kind === 'mob') assert.ok(s.m.every(m => !parseCriterion(m)), `${s.id}: mobilidade descreve posição, não número`);
  }
});
test('catálogo: preparatórios cabem num treino EMOM (seg ≤ 60, reps ≤ 999)', () => {
  for (const s of SKILLS) {
    assert.ok(s.prep.length >= 1, `${s.id}: sem preparatório`);
    for (const [name, kind, amount] of s.prep) {
      assert.ok(name.length <= 56, `${s.id}: nome longo`);
      assert.ok(['reps', 'seconds'].includes(kind), `${s.id}: ${kind}`);
      assert.ok(Number.isInteger(amount) && amount >= 1 && amount <= (kind === 'seconds' ? 60 : 999), `${s.id}: ${name} ${amount}`);
    }
  }
});
test('catálogo: avaliação e migração só citam habilidades existentes', () => {
  for (const ids of Object.values(LANDMARKS)) for (const id of ids) assert.ok(SKILL.has(id), id);
  for (const r of REGIONS) assert.ok(LANDMARKS[r.id]?.length, r.id);
  for (const id of Object.values(V1_IDS)) assert.ok(SKILL.has(id), id);
});
test('critérios: texto legível e leitura de marcas', () => {
  const barra = SKILL.get('barra'), pistol = SKILL.get('pistol'), tfl = SKILL.get('tfl'), hollow = SKILL.get('hollow');
  assert.equal(criterion(barra, 1), '1 rep');
  assert.equal(criterion(barra, 3), '3 séries de 8 reps');
  assert.equal(criterion(barra, 4), '15 reps seguidas');
  assert.equal(criterion(pistol, 2), '5 reps por perna');
  assert.equal(criterion(tfl, 3), '3 séries de 10 s');
  assert.equal(criterion(hollow, 1), 'Grupado, 20 s');
  assert.equal(shortCriterion(barra, 3), '3×8');
  assert.equal(shortCriterion(tfl, 1), '5 s');
  assert.equal(shortCriterion(hollow, 1), LEVELS[0].label);
  assert.equal(levelForMark(barra, { v: 9, s: 1 }), 2);
  assert.equal(levelForMark(barra, { v: 8, s: 3 }), 3);
  assert.equal(levelForMark(barra, { v: 16, s: 1 }), 4);  // 15 seguidas é o critério Mestre
  assert.equal(levelForMark(hollow, { v: 50, s: 1 }), 3);
  assert.equal(levelForMark(SKILL.get('pancake'), { v: 99, s: 1 }), 0);  // mobilidade não sobe por número
});
