// Preparação comum dos testes: variáveis falsas, loja em memória e Gemini falso.
import { createHmac } from 'node:crypto';
import { usarLojaDeTeste, criarLojaMemoria } from '../netlify/lib/loja.mjs';
import { usarGeminiDeTeste } from '../netlify/lib/gemini.mjs';

export const SEGREDO = 'segredo-de-teste-webhook';

export function preparar() {
  Object.assign(process.env, {
    WEBHOOK_SECRET: SEGREDO,
    APP_SECRET: 'segredo-da-app-para-testes-1234567890',
    PRODUCT_CV1: '1001',
    PRODUCT_CV2: '1002',
    PRODUCT_CARTA: '1003',
    GEMINI_API_KEY: 'chave-falsa',
    GEMINI_MODEL: 'gemini-teste-flash',
    ALLOW_TEST: '',
  });
  usarLojaDeTeste(criarLojaMemoria());
  const chamadas = [];
  usarGeminiDeTeste(async (url, opcoes) => {
    chamadas.push({ url, corpo: JSON.parse(opcoes.body) });
    const resposta = { perfil: 'Profissional dedicado.', experiencias: [], formacao: [], competencias: ['Excel'], idiomas: [], extras: [], pessoal: { nome: 'X' } };
    return new Response(JSON.stringify({ candidates: [{ content: { parts: [{ text: JSON.stringify(resposta) }] } }] }), { status: 200 });
  });
  return chamadas;
}

export function evento(extra = {}) {
  return {
    event: 'payment_confirmed',
    order_id: 'ESC20260530460582',
    timestamp: '2026-05-30T19:49:21.93Z',
    source: 'escalepay',
    version: '3.1.2',
    webhook_id: 'c2c2c0d8-teste',
    test: false,
    customer: { name: 'João Silva', email: 'joao@email.com', customer_phone: '258840000001', customer_whatsapp: '258840000001', country: 'MZ' },
    product: { id: '1001', title: 'CV 1 página', type: 'ebook' },
    payment: { amount: 149, currency: 'MZN', method: 'mpesa' },
    order_bumps: [],
    ...extra,
  };
}

export function pedidoWebhook(dados, { assinatura, segredoTexto } = {}) {
  const corpo = JSON.stringify(dados);
  const headers = { 'content-type': 'application/json' };
  if (assinatura !== null) headers['x-escalepay-signature'] = assinatura ?? createHmac('sha256', SEGREDO).update(corpo).digest('hex');
  if (segredoTexto) headers['x-webhook-secret'] = segredoTexto;
  return new Request('http://local/api/webhook', { method: 'POST', headers, body: corpo });
}

export function post(caminho, dados) {
  return new Request('http://local' + caminho, { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify(dados) });
}

export async function lerResposta(res) {
  return JSON.parse(await res.text());
}
