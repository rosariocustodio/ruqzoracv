// Chamada ao Google Gemini. Só corre no servidor: a chave nunca vai ao navegador.

let fetchGemini = (...args) => fetch(...args);

/** Só para testes: substitui a chamada à Internet por uma falsa. */
export function usarGeminiDeTeste(fn) {
  fetchGemini = fn;
}

export function modeloGemini() {
  return (process.env.GEMINI_MODEL || 'gemini-3.5-flash').trim();
}

function configuracaoRaciocinio(modelo) {
  // Os modelos 2.x usam "thinkingBudget"; os 3.x usam "thinkingLevel".
  // Pedimos o mínimo de "pensamento" para ser rápido e barato.
  if (/gemini-2\./.test(modelo)) return { thinkingBudget: 0 };
  return { thinkingLevel: 'low' };
}

/**
 * Envia um pedido e devolve o objeto JSON da resposta.
 * @param {{sistema:string, utilizador:string, maxTokens:number, temperatura?:number}} o
 */
export async function pedirJSON({ sistema, utilizador, maxTokens, temperatura = 0.4 }) {
  const chave = process.env.GEMINI_API_KEY;
  if (!chave) throw new Error('GEMINI_API_KEY não está configurada no Netlify.');
  const modelo = modeloGemini();
  const url = `https://generativelanguage.googleapis.com/v1beta/models/${encodeURIComponent(modelo)}:generateContent`;
  const corpo = {
    systemInstruction: { parts: [{ text: sistema }] },
    contents: [{ role: 'user', parts: [{ text: utilizador }] }],
    generationConfig: {
      responseMimeType: 'application/json',
      temperature: temperatura,
      maxOutputTokens: maxTokens,
      thinkingConfig: configuracaoRaciocinio(modelo),
    },
  };
  const r = await fetchGemini(url, {
    method: 'POST',
    headers: { 'content-type': 'application/json', 'x-goog-api-key': chave },
    body: JSON.stringify(corpo),
    signal: AbortSignal.timeout(50000),
  });
  const texto = await r.text();
  if (!r.ok) throw new Error(`Gemini respondeu ${r.status}: ${texto.slice(0, 500)}`);
  let dados;
  try {
    dados = JSON.parse(texto);
  } catch {
    throw new Error('Resposta do Gemini não é JSON.');
  }
  const uso = dados.usageMetadata;
  if (uso) console.log(`[gemini] ${modelo} entrada=${uso.promptTokenCount} saida=${uso.candidatesTokenCount} total=${uso.totalTokenCount}`);
  const partes = dados?.candidates?.[0]?.content?.parts || [];
  const saida = partes.filter((p) => !p.thought).map((p) => p.text || '').join('');
  if (!saida) throw new Error('Gemini não devolveu texto (motivo: ' + (dados?.candidates?.[0]?.finishReason || '?') + ').');
  try {
    return JSON.parse(limparCercas(saida));
  } catch {
    throw new Error('O texto do Gemini não é JSON válido.');
  }
}

function limparCercas(t) {
  return t.trim().replace(/^```(?:json)?\s*/i, '').replace(/```\s*$/, '');
}
