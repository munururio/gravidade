import {describeTime,normalizeWorkout,startFreePace,describeFree,advanceFree} from '../dist/emom.js';
import {test} from 'node:test';
import assert from 'node:assert/strict';
const w = normalizeWorkout({ name:' Teste ', minutes:'3', steps:[{name:'Prancha',kind:'seconds',amount:'25'},{name:'Flexão',kind:'reps',amount:'8'}] });
test('normaliza nome, duração e quantidade',()=>{
 assert.equal(w.name,'Teste'); assert.equal(w.minutes,3); assert.equal(w.steps[0].amount,25); assert.equal(w.steps[1].amount,8);
});
test('rejeita duração e dose inválidas',()=>{
 for(const minutes of [0,121,2.5,'']) assert.throws(()=>normalizeWorkout({...w,minutes}));
 for(const amount of [0,61,1.2,'']) assert.throws(()=>normalizeWorkout({...w,steps:[{...w.steps[0],amount}]}));
 assert.throws(()=>normalizeWorkout({...w,steps:[{...w.steps[0],name:' '}]}));
});
test('contagem regressiva não consome o primeiro minuto',()=>{
 assert.equal(describeTime(w,0).sec,3); assert.equal(describeTime(w,2999).phase,'prep');
 assert.equal(describeTime(w,3000).phase,'work'); assert.equal(describeTime(w,3000).sec,60);
});
test('tempo de execução vira descanso, reps exigem marcação',()=>{
 assert.equal(describeTime(w,27999).workLeft,1); assert.equal(describeTime(w,28000).phase,'rest');
 assert.equal(describeTime(w,63000).index,1); assert.equal(describeTime(w,63000).phase,'work');
 assert.equal(describeTime(w,73000,new Set([1])).phase,'rest');
});
test('saltos de relógio não atrasam minutos e o fechamento fica no total',()=>{
 assert.equal(describeTime(w,133111).index,2); assert.equal(describeTime(w,133111).left,50);
 assert.equal(describeTime(w,400000).phase,'done'); assert.equal(describeTime(w,400000).used,180000);
});
test('troca para ritmo livre mantém exercício e relógio original',()=>{
 const free = startFreePace(describeTime(w,73000));
 assert.equal(free.first,1);
 assert.equal(describeFree(w,73000,free).sec,110);
 assert.equal(describeFree(w,133000,free).sec,50);
 assert.equal(describeFree(w,133000,free).index,1);
});
test('troca durante o descanso passa para o próximo sem dar crédito',()=>{
 const free = startFreePace(describeTime(w,28000));
 assert.equal(free.first,1);
 assert.equal(free.completed,0);
 assert.equal(startFreePace(describeTime(w,2999)),null);
});
test('ritmo livre só conta exercícios marcados e não pontua depois do fim',()=>{
 let free = startFreePace(describeTime(w,73000));
 free = advanceFree(w,75000,free);
 assert.equal(describeFree(w,78000,free).rounds,0);
 assert.equal(describeFree(w,78000,free).index,2);
 free = advanceFree(w,80000,free);
 assert.equal(describeFree(w,88000,free).rounds,1);
 assert.equal(describeFree(w,88000,free).index,3);
 assert.equal(describeFree(w,183000,free).phase,'done');
 assert.deepEqual(advanceFree(w,183000,free),free);
});
test('formato: treinos antigos viram EMOM, AMRAP é aceito, valor estranho é recusado',()=>{
 assert.equal(w.mode,'emom');
 assert.equal(normalizeWorkout({...w,mode:'amrap'}).mode,'amrap');
 assert.throws(()=>normalizeWorkout({...w,mode:'tabata'}));
});
test('treino ligado a uma habilidade guarda o id; id estranho é descartado',()=>{
 assert.equal(normalizeWorkout({...w,skill:'front-lever'}).skill,'front-lever');
 assert.equal(normalizeWorkout({...w,skill:'<script>'}).skill,undefined);
 assert.equal(normalizeWorkout(w).skill,undefined);
});
