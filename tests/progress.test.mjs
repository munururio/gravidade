import { test } from 'node:test';
import assert from 'node:assert/strict';
import { empty, migrateV1, load, save, KEY, V1_KEY, level, training, standing, setLevel, setTraining, toggleGoal, addRecord, best, pathTo, recommend, suggestion, priorFoundations, counts } from '../dist/progress.js';
import { SKILLS } from '../dist/catalog.js';

const mem = (init = {}) => { const m = new Map(Object.entries(init)); return { getItem: k => m.get(k) ?? null, setItem: (k, v) => m.set(k, String(v)), map: m }; };

test('migração v1: "done" vira Bronze, "active" vira em treino, nada além disso', () => {
  const s = migrateV1({ remada: 'done', barra: 'done', assistida: 'done', mu: 'active', lixo: 'done', pistol: 'qualquer' }, 1000);
  assert.equal(level(s, 'remada'), 1); assert.equal(level(s, 'barra'), 1); assert.equal(level(s, 'negativa'), 1);
  assert.equal(training(s, 'mu'), true); assert.equal(level(s, 'mu'), 0);
  assert.equal(level(s, 'pistol'), 0); assert.equal(level(s, 'pendurar'), 0);   // não deduz fundamentos
  assert.deepEqual(s.migrated, { n: 3, t: 1000, seen: false });
});
test('load: migra da chave antiga, preserva a antiga e depois lê a nova', () => {
  const store = mem({ [V1_KEY]: JSON.stringify({ pistol: 'done' }) });
  const s = load(store);
  assert.equal(level(s, 'pistol'), 1);
  assert.ok(store.map.has(KEY)); assert.ok(store.map.has(V1_KEY));
  save(store, setLevel(s, 'pistol', 3));
  assert.equal(level(load(store), 'pistol'), 3);
});
test('load: dados corrompidos ou ids desconhecidos não quebram nada', () => {
  assert.deepEqual(load(mem({ [KEY]: '{lixo' })), empty());
  const s = load(mem({ [KEY]: JSON.stringify({ skills: { barra: { lv: 9 }, fantasma: { lv: 2 }, pistol: { lv: 2, tr: true } }, goals: ['mu', 'x'], records: { barra: [{ t: 1, v: -3 }, { t: 2, v: 8, s: 3 }] } }) }));
  assert.equal(level(s, 'barra'), 0); assert.equal(level(s, 'pistol'), 2); assert.equal(training(s, 'pistol'), true);
  assert.deepEqual(s.goals, ['mu']); assert.equal(s.records.barra.length, 1);
});
test('alcance: pré-requisito necessário com nível mínimo, sem bloquear o registro', () => {
  let s = empty();
  assert.equal(standing(s, 'remada'), 'reachable');
  assert.equal(standing(s, 'mu'), 'distant');
  s = setLevel(s, 'mu', 2);                         // dá para registrar mesmo "distante"
  assert.equal(standing(s, 'mu'), 'conquered');
  assert.equal(level(s, 'barra'), 0);               // e não marca nada abaixo sozinho
  s = setLevel(empty(), 'barra', 3);
  assert.equal(standing(s, 'explosiva'), 'reachable');
  assert.equal(standing(s, 'archer'), 'reachable');
});
test('caminho até um objetivo: cadeia de necessários do mais básico ao mais próximo, inclusive de outra região', () => {
  const s = setLevel(empty(), 'barra', 3);
  const ids = pathTo(s, 'mu').map(p => p.id);
  assert.deepEqual(ids.slice(0, 2), ['explosiva', 'alta']);
  assert.ok(ids.includes('barra-dip') && ids.includes('dip') && ids.includes('apoio'));
  assert.ok(ids.indexOf('apoio') < ids.indexOf('dip') && ids.indexOf('dip') < ids.indexOf('barra-dip'));
  assert.ok(!ids.includes('barra'));
});
test('marcas e sugestão de nível: nunca muda o nível sozinho', () => {
  let s = setLevel(empty(), 'barra', 1);
  s = addRecord(s, 'barra', { v: 6, s: 1 }, 10);
  s = addRecord(s, 'barra', { v: 8, s: 3 }, 20);
  assert.deepEqual(best(s, 'barra'), { t: 20, v: 8, s: 3 });
  assert.equal(level(s, 'barra'), 1);
  assert.equal(suggestion(s, 'barra', { v: 8, s: 3 }), 3);
  assert.equal(suggestion(s, 'barra', { v: 1, s: 1 }), 0);
  assert.equal(addRecord(s, 'pancake', { v: 30 }), s);         // mobilidade não tem marca numérica
});
test('nível 4 encerra o "em treino"; objetivo liga e desliga', () => {
  let s = setTraining(empty(), 'pistol', true);
  s = setLevel(s, 'pistol', 4);
  assert.equal(training(s, 'pistol'), false);
  s = toggleGoal(s, 'dragon'); assert.deepEqual(s.goals, ['dragon']);
  s = toggleGoal(s, 'dragon'); assert.deepEqual(s.goals, []);
  assert.equal(s.events.at(-1).to, 4);
});
test('recomendações: só o que está ao alcance, priorizando o objetivo', () => {
  let s = setLevel(empty(), 'barra', 3);
  s = toggleGoal(s, 'mu');
  const rec = recommend(s, { limit: 5 });
  assert.ok(rec.length > 0);
  for (const r of rec) assert.equal(standing(s, r.id), 'reachable');
  assert.ok(['explosiva', 'apoio'].includes(rec[0].id), rec[0].id);
  assert.match(rec[0].why, /Muscle-up/);
});
test('avaliação: oferece fundamentos anteriores sem marcá-los', () => {
  const s = setLevel(empty(), 'barra', 3);
  const prior = priorFoundations(s, ['barra']);
  assert.deepEqual(prior.sort(), ['negativa', 'pendurar'].sort());
  assert.equal(level(s, 'negativa'), 0);
});
test('contagem geral', () => {
  const s = setLevel(setLevel(empty(), 'barra', 3), 'pistol', 1);
  const c = counts(s);
  assert.equal(c.total, SKILLS.length); assert.equal(c.lit, 2); assert.equal(c.byLevel[3], 1);
});
