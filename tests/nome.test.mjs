// Pedido do dono: um pagamento = o CV de uma pessoa. Depois do 1.º PDF o nome só aceita pequenas correções.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { mesmoNomeCorrigido } from '../public/nome.js';

test('nome fixo: aceita gralhas, acentos e acrescentar/tirar nomes do meio', () => {
  for (const [novo, fixo] of [
    ['João Sitoe', 'Joao Sitoe'],
    ['Albertina Mabunda', 'Albertina Mabnda'],
    ['João Armando Sitoe', 'João Sitoe'],
    ['João Sitoe', 'João Armando Sitoe'],
    ['Tomás Armando Sitoe Júnior', 'Tomás Armando Sitoe'],
    ['TOMÁS ARMANDO SITOE', 'Tomás Armando Sitoe'],
    ['Edson Carlos Nhampossa', 'Edson Carlos Nhampoça'],
    ['qualquer', ''],
  ]) assert.ok(mesmoNomeCorrigido(novo, fixo), `${novo} ≈ ${fixo}`);
});

test('nome fixo: outra pessoa (outro nome próprio ou outro apelido) não passa', () => {
  for (const [novo, fixo] of [
    ['Maria Sitoe', 'João Sitoe'],
    ['João Mabunda', 'João Sitoe'],
    ['Albertina Joaquim Mabunda', 'Tomás Armando Sitoe'],
    ['', 'João Sitoe'],
    ['Carlos Nhampossa', 'Edson Carlos Nhampossa'],
  ]) assert.ok(!mesmoNomeCorrigido(novo, fixo), `${novo} ≠ ${fixo}`);
});
