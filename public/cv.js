// CVCerto — desenho do CV (modelos Moderno e Clássico), paginação A4 e PDF.
// A4 a 96 dpi = 794 × 1123 px. Todo o texto passa por esc() antes de ir para o HTML.

export const A4_L = 794;
export const A4_A = 1123;
const MARGEM = 44; // margem de topo/fundo de cada página (px)

export function esc(v) {
  return String(v ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
}

const tem = (v) => String(v ?? '').trim() !== '';
// "2019 – 2019" (um só ano) → "2019"
const periodo = (a, b) => [...new Set([a, b].filter(tem).map((x) => String(x).trim()))].map(esc).join(' – ');
const fotoSegura = (f) => (typeof f === 'string' && (/^data:image\/(jpeg|png|webp);base64,[A-Za-z0-9+/=]+$/.test(f) || /^\/img\/[a-z0-9-]+\.(jpg|png|webp)$/.test(f)) ? f : '');

export const CORES = ['#1e3a5f', '#0f4c45', '#334155', '#5b2333', '#3730a3'];

export function cvVazio() {
  return {
    pessoal: { nome: '', titulo: '', email: '', telefone: '', localidade: '', linkedin: '', nascimento: '', nacionalidade: '', estadoCivil: '', bi: '', foto: '' },
    perfil: '',
    experiencias: [],
    formacao: [],
    competencias: [],
    idiomas: [],
    extras: [],
    referencias: [],
    referenciasDisponiveis: false,
  };
}

function blocoExperiencias(cv) {
  const itens = (cv.experiencias || []).filter((e) => tem(e.cargo) || tem(e.empresa));
  if (!itens.length) return '';
  return `<h2 class="cv-h">Experiência profissional</h2>` + itens.map((e) => `
    <div class="cv-q cv-item">
      <div class="cv-linha"><strong>${esc(e.cargo)}</strong><span class="cv-data">${periodo(e.inicio, e.fim)}</span></div>
      <div class="cv-sub">${[e.empresa, e.local].filter(tem).map(esc).join(' · ')}</div>
      ${(e.tarefas || []).filter(tem).length ? `<ul>${e.tarefas.filter(tem).map((t) => `<li>${esc(t)}</li>`).join('')}</ul>` : ''}
    </div>`).join('');
}

function blocoFormacao(cv) {
  const itens = (cv.formacao || []).filter((f) => tem(f.curso) || tem(f.instituicao));
  if (!itens.length) return '';
  return `<h2 class="cv-h">Formação académica</h2>` + itens.map((f) => `
    <div class="cv-q cv-item">
      <div class="cv-linha"><strong>${esc(f.curso)}</strong><span class="cv-data">${periodo(f.inicio, f.fim)}</span></div>
      <div class="cv-sub">${[f.instituicao, f.local].filter(tem).map(esc).join(' · ')}</div>
      ${tem(f.detalhes) ? `<p>${esc(f.detalhes)}</p>` : ''}
    </div>`).join('');
}

/**
 * Título da secção de extras: as atividades (voluntariado, desporto… — `tipo: 'atividade'`, vindas das perguntas
 * para quem ainda não trabalhou) nunca ficam debaixo de "Certificações".
 */
export function tituloExtras(cv, padrao) {
  const itens = (cv.extras || []).filter((x) => tem(x.titulo));
  const ativ = itens.filter((x) => x.tipo === 'atividade').length;
  if (!ativ) return padrao;
  return ativ === itens.length ? 'Atividades e projetos' : 'Cursos e outras atividades';
}

/** Curso "simples" (só o nome, sem escola nem detalhes): vai como lista leve, não como um título a negrito. */
const extraSimples = (x) => !tem(x.entidade) && !tem(x.detalhes);

function blocoExtras(cv, titulo = 'Formação complementar') {
  const itens = (cv.extras || []).filter((x) => tem(x.titulo));
  if (!itens.length) return '';
  const lado = `<h3 class="cv-h">${tituloExtras(cv, titulo)}</h3>` + itens.map((x) => `<div class="cv-q cv-comp cv-lado-extra">${esc(x.titulo)}${tem(x.ano) ? ` (${esc(x.ano)})` : ''}${tem(x.entidade) ? `<small>${esc(x.entidade)}</small>` : ''}</div>`).join('');
  return paraMover('extras', `<h2 class="cv-h">${tituloExtras(cv, titulo)}</h2>` + itens.map((x) => extraSimples(x) ? `
    <div class="cv-q cv-item cv-extra cv-extra-simples"><ul><li>${esc(x.titulo)}${tem(x.ano) ? ` (${esc(x.ano)})` : ''}</li></ul></div>` : `
    <div class="cv-q cv-item cv-extra">
      <div class="cv-linha"><strong>${esc(x.titulo)}</strong><span class="cv-data">${esc(x.ano)}</span></div>
      ${tem(x.entidade) ? `<div class="cv-sub">${esc(x.entidade)}</div>` : ''}
      ${tem(x.detalhes) ? `<p>${esc(x.detalhes)}</p>` : ''}
    </div>`).join(''), lado);
}

/**
 * Cursos e referências: ficam na coluna principal, mas levam uma versão para a barra lateral (num <template>,
 * fora da página). Num CV comprido, `equilibrarColunas` passa-os para a barra — pedido do dono (dez. 2026):
 * "a parte lateral fica vazia".
 */
const paraMover = (grupo, html, lado) => html.replace(/<(h2|div)( class=")/g, `<$1 data-mover="${grupo}"$2`)
  + `<template data-lado="${grupo}">${lado}</template>`;

function refsLado(refs, titulo) {
  return `<h3 class="cv-h">${titulo}</h3>` + refs.map((r) => `<div class="cv-q cv-comp cv-lado-ref"><strong>${esc(r.nome)}</strong>${tem(r.cargo) || tem(r.empresa) ? `<small>${[r.cargo, r.empresa].filter(tem).map(esc).join(' · ')}</small>` : ''}${tem(r.contacto) ? `<small>${valorContacto(r.contacto)}</small>` : ''}</div>`).join('');
}

function blocoPerfil(cv) {
  return tem(cv.perfil) ? `<h2 class="cv-h">Perfil profissional</h2><div class="cv-q"><p class="cv-perfil">${esc(cv.perfil)}</p></div>` : '';
}

/** Dados pessoais opcionais (comuns nos CVs de Moçambique e Angola). */
function dadosPessoais(p) {
  return [
    ['Data de nascimento', p.nascimento],
    ['Nacionalidade', p.nacionalidade],
    ['Estado civil', p.estadoCivil],
    ['Carta de condução', p.conducao],
    ['BI', p.bi],
  ].filter(([, v]) => tem(v));
}

function blocoDadosLateral(p) {
  const d = dadosPessoais(p);
  return d.length ? `<h3 class="cv-h">Dados pessoais</h3><div class="cv-q">${d.map(([k, v]) => `<div class="cv-contacto"><small>${k}</small>${esc(v)}</div>`).join('')}</div>` : '';
}

function linhaDados(p) {
  const d = dadosPessoais(p);
  return d.length ? `<div class="cv-dados">${d.map(([k, v]) => `${k}: ${esc(v)}`).join(' &nbsp;·&nbsp; ')}</div>` : '';
}

function blocoReferencias(cv, titulo = 'Referências') {
  const refs = (cv.referencias || []).filter((r) => tem(r.nome));
  if (refs.length) {
    return paraMover('refs', `<h2 class="cv-h">${titulo}</h2>` + refs.map((r) => `
      <div class="cv-q cv-item cv-ref">
        <strong>${esc(r.nome)}</strong>
        ${tem(r.cargo) || tem(r.empresa) ? `<div class="cv-sub">${[r.cargo, r.empresa].filter(tem).map(esc).join(' · ')}</div>` : ''}
        ${tem(r.contacto) ? `<div>${valorContacto(r.contacto)}</div>` : ''}
      </div>`).join(''), refsLado(refs, titulo));
  }
  return cv.referenciasDisponiveis ? `<h2 class="cv-h">${titulo}</h2><div class="cv-q"><p>Disponíveis mediante solicitação.</p></div>` : '';
}

function contactos(p) {
  return [
    ['Telefone', p.telefone],
    ['E-mail', p.email],
    ['Localidade', p.localidade],
    ['LinkedIn', p.linkedin],
  ].filter(([, v]) => tem(v));
}

/**
 * Escapa o valor. O e-mail fica INTEIRO numa linha (pedido do dono, dez. 2026: "rosario@ / gmail.com" partido
 * parecia desarrumado): `.cv-email` não parte e `encaixarEmails` encolhe-lhe a letra se não couber.
 * Noutros endereços só deixa mudar de linha depois de "/".
 */
function valorContacto(v) {
  if (/^\S+@\S+\.\S+$/.test(String(v).trim())) return `<span class="cv-email">${esc(String(v).trim())}</span>`;
  return esc(v).replace(/\//g, '/<wbr>');
}

/** E-mails que não cabem na largura: letra mais pequena (até 70 %); se nem assim couber, pode partir no "@". */
function encaixarEmails(el) {
  for (const e of el.querySelectorAll('.cv-email')) {
    e.style.fontSize = '';
    e.style.whiteSpace = '';
    const pai = e.parentElement;
    if (!pai || !e.offsetWidth) continue;
    const cs = getComputedStyle(pai);
    const livre = pai.clientWidth - (parseFloat(cs.paddingLeft) || 0) - (parseFloat(cs.paddingRight) || 0);
    const largura = e.scrollWidth;
    if (largura <= livre + 0.5) continue;
    const r = livre / largura;
    if (r >= 0.7) e.style.fontSize = `${Math.floor(parseFloat(getComputedStyle(e).fontSize) * r * 0.98 * 10) / 10}px`;
    else e.style.whiteSpace = 'normal';
  }
}

const PARTICULAS = new Set(['de', 'da', 'das', 'do', 'dos', 'e', 'van', 'von']);
/**
 * Nome com maiúsculas certas ("rosario custodio" → "Rosario Custodio"; "ANA DA SILVA" → "Ana da Silva").
 * Só mexe em palavras escritas todas em minúsculas ou todas em maiúsculas; "McDonald" fica como está.
 */
export function nomeBonito(nome) {
  if (!tem(nome)) return nome;
  return String(nome).trim().replace(/\s+/g, ' ').split(' ').map((w, i) => {
    const baixo = w.toLocaleLowerCase('pt');
    if (w !== baixo && w !== w.toLocaleUpperCase('pt')) return w; // já tem maiúsculas e minúsculas
    if (i > 0 && PARTICULAS.has(baixo)) return baixo;
    return baixo.replace(/(^|[-'’])(\p{L})/gu, (_, a, l) => a + l.toLocaleUpperCase('pt'));
  }).join(' ');
}

/** Iniciais do nome ("Marta Exemplo Sitoe" → "MS"; "ana da silva" → "AS"): primeiro e último nome. */
export function iniciais(nome) {
  const w = String(nome || '').trim().split(/\s+/).filter((x) => x && !PARTICULAS.has(x.toLocaleLowerCase('pt')) && /\p{L}/u.test(x));
  if (!w.length) return '';
  const l = (x) => x.match(/\p{L}/u)[0].toLocaleUpperCase('pt');
  return w.length === 1 ? l(w[0]) : l(w[0]) + l(w[w.length - 1]);
}

/** Um número: "852085974" → "+258 85 208 5974" (Moçambique), "923456789" → "+244 923 456 789" (Angola). */
function umTelefone(t) {
  const d = t.replace(/[\s.\-()]/g, '');
  let m = d.match(/^(?:\+?258|00258)?(8[2-7]\d{7})$/);
  if (m) return `+258 ${m[1].slice(0, 2)} ${m[1].slice(2, 5)} ${m[1].slice(5)}`;
  m = d.match(/^(?:\+?244|00244)?(9\d{8})$/);
  if (m) return `+244 ${m[1].slice(0, 3)} ${m[1].slice(3, 6)} ${m[1].slice(6)}`;
  return t.trim();
}
/** Telefones bem escritos, mesmo vários na mesma linha ("84 449 0705 / 843613273"). Outros valores ficam iguais. */
export function telefoneBonito(v) {
  if (!tem(v) || /@/.test(v)) return v;
  return String(v).split(/(\s*[\/,;|]\s*|\s+ou\s+)/).map((x, i) => (i % 2 ? x : umTelefone(x))).join('');
}

/** Só no desenho (o CV guardado não muda): nome com maiúsculas certas e telefones formatados. */
export function arrumarDados(cv) {
  if (!cv) return cv;
  const p = cv.pessoal || {};
  return {
    ...cv,
    pessoal: { ...p, nome: nomeBonito(p.nome), telefone: telefoneBonito(p.telefone) },
    referencias: (cv.referencias || []).map((r) => ({ ...r, nome: nomeBonito(r.nome), contacto: telefoneBonito(r.contacto) })),
  };
}

function modeloModerno(cv, cor) {
  const p = cv.pessoal || {};
  const foto = fotoSegura(p.foto);
  const comp = (cv.competencias || []).filter(tem);
  const idi = (cv.idiomas || []).filter((i) => tem(i.idioma));
  return `
  <div class="cv cv-moderno" style="--cor:${esc(cor)}">
    <aside class="cv-lado cv-coluna">
      ${foto ? `<div class="cv-q"><img class="cv-foto" src="${foto}" alt=""></div>` : ''}
      ${contactos(p).length ? `<h3 class="cv-h">Contactos</h3><div class="cv-q">${contactos(p).map(([k, v]) => `<div class="cv-contacto"><small>${k}</small>${valorContacto(v)}</div>`).join('')}</div>` : ''}
      ${blocoDadosLateral(p)}
      ${comp.length ? marcarTroca(`<h3 class="cv-h">Competências</h3>${comp.map((c) => `<div class="cv-q cv-comp">${esc(c)}</div>`).join('')}`, 'lado', 'comp') : ''}
      ${idi.length ? marcarTroca(`<h3 class="cv-h">Idiomas</h3>${idi.map((i) => `<div class="cv-q cv-idioma"><span>${esc(i.idioma)}</span>${tem(i.nivel) ? `<small>${esc(i.nivel)}</small>` : ''}</div>`).join('')}`, 'lado', 'ling') : ''}
    </aside>
    <div class="cv-principal cv-coluna">
      <header class="cv-q cv-topo">
        <h1>${esc(p.nome) || 'O teu nome'}</h1>
        ${tem(p.titulo) ? `<div class="cv-titulo">${esc(p.titulo)}</div>` : ''}
      </header>
      ${blocoPerfil(cv)}${blocoExperiencias(cv)}${blocoFormacao(cv)}${trocaPrincipal(cv, { form: false })}${blocoExtras(cv)}${blocoReferencias(cv)}
    </div>
  </div>`;
}

function modeloClassico(cv) {
  const p = cv.pessoal || {};
  const foto = fotoSegura(p.foto);
  const comp = (cv.competencias || []).filter(tem);
  const idi = (cv.idiomas || []).filter((i) => tem(i.idioma));
  return `
  <div class="cv cv-classico">
    <div class="cv-coluna">
      <header class="cv-q cv-topo ${foto ? 'com-foto' : ''}">
        ${foto ? `<img class="cv-foto" src="${foto}" alt="">` : ''}
        <div>
          <h1>${esc(p.nome) || 'O teu nome'}</h1>
          ${tem(p.titulo) ? `<div class="cv-titulo">${esc(p.titulo)}</div>` : ''}
          <div class="cv-contactos">${contactos(p).map(([, v]) => esc(v)).join(' &nbsp;·&nbsp; ')}</div>
          ${linhaDados(p)}
        </div>
      </header>
      ${blocoPerfil(cv)}${blocoExperiencias(cv)}${blocoFormacao(cv)}
      ${comp.length ? `<h2 class="cv-h">Competências</h2><div class="cv-q"><p>${comp.map(esc).join(' · ')}</p></div>` : ''}
      ${idi.length ? `<h2 class="cv-h">Idiomas</h2><div class="cv-q"><p>${idi.map((i) => `${esc(i.idioma)}${tem(i.nivel) ? ` (${esc(i.nivel)})` : ''}`).join(' · ')}</p></div>` : ''}
      ${blocoExtras(cv)}${blocoReferencias(cv)}
    </div>
  </div>`;
}

/** Cor clara (fundo suave) a partir da cor principal, sem depender de funções CSS recentes. */
function corClara(hex, alfa = 0.08) {
  const m = /^#([0-9a-f]{6})$/i.exec(hex || '');
  if (!m) return 'rgba(30,58,95,.08)';
  const n = parseInt(m[1], 16);
  return `rgba(${(n >> 16) & 255},${(n >> 8) & 255},${n & 255},${alfa})`;
}

function listasLaterais(cv) {
  const comp = (cv.competencias || []).filter(tem);
  const idi = (cv.idiomas || []).filter((i) => tem(i.idioma));
  return `
    ${comp.length ? marcarTroca(`<h3 class="cv-h">Competências</h3>${comp.map((c) => `<div class="cv-q cv-comp">${esc(c)}</div>`).join('')}`, 'lado', 'comp') : ''}
    ${idi.length ? marcarTroca(`<h3 class="cv-h">Idiomas</h3>${idi.map((i) => `<div class="cv-q cv-idioma"><span>${esc(i.idioma)}</span>${tem(i.nivel) ? `<small>${esc(i.nivel)}</small>` : ''}</div>`).join('')}`, 'lado', 'ling') : ''}`;
}

// Executivo: faixa de topo colorida com nome e contactos; corpo em duas colunas.
function modeloExecutivo(cv, cor) {
  const p = cv.pessoal || {};
  const foto = fotoSegura(p.foto);
  return `
  <div class="cv cv-executivo" style="--cor:${esc(cor)};--cor-clara:${corClara(cor, 0.07)}">
    <header class="ex-topo">
      <div>
        <h1>${esc(p.nome) || 'O teu nome'}</h1>
        ${tem(p.titulo) ? `<div class="cv-titulo">${esc(p.titulo)}</div>` : ''}
        <div class="ex-contactos">${contactos(p).map(([, v]) => `<span>${valorContacto(v)}</span>`).join('')}</div>
      </div>
      ${foto ? `<img class="cv-foto" src="${foto}" alt="">` : ''}
    </header>
    <div class="ex-corpo">
      <div class="cv-coluna ex-principal">${blocoPerfil(cv)}${blocoExperiencias(cv)}${blocoFormacao(cv)}${trocaPrincipal(cv, { form: false })}${blocoReferencias(cv)}</div>
      <aside class="cv-coluna ex-lado">${blocoDadosLateral(p)}${listasLaterais(cv)}${blocoExtras(cv)}</aside>
    </div>
  </div>`;
}

// Minimalista: uma coluna, muito espaço branco, datas numa coluna à esquerda.
function modeloMinimalista(cv, cor) {
  const p = cv.pessoal || {};
  const foto = fotoSegura(p.foto);
  const comp = (cv.competencias || []).filter(tem);
  const idi = (cv.idiomas || []).filter((i) => tem(i.idioma));
  const item = (data, titulo, sub, corpo) => `
    <div class="cv-q cv-item mi-item">
      <div class="mi-data">${data}</div>
      <div><strong>${titulo}</strong>${sub ? `<div class="cv-sub">${sub}</div>` : ''}${corpo}</div>
    </div>`;
  const exps = (cv.experiencias || []).filter((e) => tem(e.cargo) || tem(e.empresa));
  const forms = (cv.formacao || []).filter((f) => tem(f.curso) || tem(f.instituicao));
  const extras = (cv.extras || []).filter((x) => tem(x.titulo));
  return `
  <div class="cv cv-minimalista" style="--cor:${esc(cor)}">
    <div class="cv-coluna">
      <header class="cv-q mi-topo">
        <div>
          <h1>${esc(p.nome) || 'O teu nome'}</h1>
          ${tem(p.titulo) ? `<div class="cv-titulo">${esc(p.titulo)}</div>` : ''}
          <div class="cv-contactos">${contactos(p).map(([, v]) => valorContacto(v)).join('<span class="mi-sep">/</span>')}</div>
          ${linhaDados(p)}
        </div>
        ${foto ? `<img class="cv-foto" src="${foto}" alt="">` : ''}
      </header>
      ${tem(cv.perfil) ? `<h2 class="cv-h">Perfil</h2><div class="cv-q"><p class="cv-perfil">${esc(cv.perfil)}</p></div>` : ''}
      ${exps.length ? `<h2 class="cv-h">Experiência</h2>${exps.map((e) => item(periodo(e.inicio, e.fim), esc(e.cargo), [e.empresa, e.local].filter(tem).map(esc).join(' · '),
        (e.tarefas || []).filter(tem).length ? `<ul>${e.tarefas.filter(tem).map((t) => `<li>${esc(t)}</li>`).join('')}</ul>` : '')).join('')}` : ''}
      ${forms.length ? `<h2 class="cv-h">Formação</h2>${forms.map((f) => item(periodo(f.inicio, f.fim), esc(f.curso), [f.instituicao, f.local].filter(tem).map(esc).join(' · '), tem(f.detalhes) ? `<p>${esc(f.detalhes)}</p>` : '')).join('')}` : ''}
      ${comp.length ? `<h2 class="cv-h">Competências</h2><div class="cv-q"><p>${comp.map(esc).join(' · ')}</p></div>` : ''}
      ${idi.length ? `<h2 class="cv-h">Idiomas</h2><div class="cv-q"><p>${idi.map((i) => `${esc(i.idioma)}${tem(i.nivel) ? ` (${esc(i.nivel)})` : ''}`).join(' · ')}</p></div>` : ''}
      ${extras.length ? `<h2 class="cv-h">${tituloExtras(cv, 'Formação complementar')}</h2>${extras.map((x) => item(esc(x.ano), esc(x.titulo), esc(x.entidade), tem(x.detalhes) ? `<p>${esc(x.detalhes)}</p>` : '')).join('')}` : ''}
      ${(cv.referencias || []).some((r) => tem(r.nome))
        ? `<h2 class="cv-h">Referências</h2>${cv.referencias.filter((r) => tem(r.nome)).map((r) => item('', esc(r.nome), [r.cargo, r.empresa].filter(tem).map(esc).join(' · '), tem(r.contacto) ? `<div>${valorContacto(r.contacto)}</div>` : '')).join('')}`
        : blocoReferencias(cv)}
    </div>
  </div>`;
}

// Elegante: foto e nome no topo, barra lateral clara à direita, títulos com detalhe de cor.
function modeloElegante(cv, cor) {
  const p = cv.pessoal || {};
  const foto = fotoSegura(p.foto);
  return `
  <div class="cv cv-elegante" style="--cor:${esc(cor)};--cor-clara:${corClara(cor, 0.08)}">
    <div class="cv-coluna el-principal">
      <header class="cv-q el-topo">
        ${foto ? `<img class="cv-foto" src="${foto}" alt="">` : ''}
        <div>
          <h1>${esc(p.nome) || 'O teu nome'}</h1>
          ${tem(p.titulo) ? `<div class="cv-titulo">${esc(p.titulo)}</div>` : ''}
        </div>
      </header>
      ${blocoPerfil(cv)}${blocoExperiencias(cv)}${blocoFormacao(cv)}${trocaPrincipal(cv, { form: false })}${blocoExtras(cv)}${blocoReferencias(cv)}
    </div>
    <aside class="cv-coluna el-lado">
      ${contactos(p).length ? `<h3 class="cv-h">Contactos</h3><div class="cv-q">${contactos(p).map(([k, v]) => `<div class="cv-contacto"><small>${k}</small>${valorContacto(v)}</div>`).join('')}</div>` : ''}
      ${blocoDadosLateral(p)}
      ${listasLaterais(cv)}
    </aside>
  </div>`;
}

/** Mistura a cor com branco (t = 0..1) para a barra lateral do Azul Executivo. */
function clarear(hex, t) {
  const m = /^#([0-9a-f]{6})$/i.exec(hex || '');
  const n = m ? parseInt(m[1], 16) : 0x1e3a5f;
  const c = [(n >> 16) & 255, (n >> 8) & 255, n & 255].map((v) => Math.round(v + (255 - v) * t));
  return `rgb(${c.join(',')})`;
}


/** Cores do Azul Executivo: a paleta original (azul-petróleo) com a cor padrão; senão, a cor escolhida. */
function coresAzul(cor) {
  if (!cor || cor === CORES[0]) return { faixa: '#1b2e3a', lado: '#3e6475' };
  return { faixa: cor, lado: clarear(cor, 0.22) };
}

/**
 * Topo do Azul Executivo. Com foto: foto GRANDE na coluna da esquerda, a meio caminho entre a faixa
 * escura e a barra lateral (como no modelo original). Sem foto: a faixa fica mais baixa e o nome
 * passa para a esquerda — o modelo adapta-se, sem círculo vazio.
 */
function azTopo(p) {
  const foto = fotoSegura(p.foto);
  return `
    <div class="az-tira"></div>
    <header class="az-topo">
      <div class="az-nome">
        <h1>${esc(p.nome) || 'O teu nome'}</h1>
        ${tem(p.titulo) ? `<div class="cv-titulo">${esc(p.titulo)}</div>` : ''}
      </div>
    </header>
    ${foto ? `<img class="az-foto" src="${foto}" alt="">` : ''}`;
}

/** Barra lateral do Azul Executivo: contactos, dados, competências, formação e línguas. */
function azLado(cv) {
  const p = cv.pessoal || {};
  const comp = (cv.competencias || []).filter(tem);
  const idi = (cv.idiomas || []).filter((i) => tem(i.idioma));
  const forms = (cv.formacao || []).filter((f) => tem(f.curso) || tem(f.instituicao));
  return `
    ${contactos(p).length ? `<h3 class="cv-h">Contactos</h3><div class="cv-q az-contactos">${contactos(p).map(([, v]) => `<div>${valorContacto(v)}</div>`).join('')}</div>` : ''}
    ${blocoDadosLateral(p)}
    ${comp.length ? marcarTroca(`<h3 class="cv-h">Competências</h3>${comp.map((c) => `<div class="cv-q cv-comp">${esc(c)}</div>`).join('')}`, 'lado', 'comp') : ''}
    ${forms.length ? marcarTroca(`<h3 class="cv-h">Formação académica</h3>${forms.map((f) => `
      <div class="cv-q az-form"><div class="cv-linha"><strong>${esc(f.curso)}</strong><span class="cv-data">${periodo(f.inicio, f.fim)}</span></div>${tem(f.instituicao) ? `<div class="az-inst">${esc(f.instituicao)}</div>` : ''}</div>`).join('')}`, 'lado') : ''}
    ${idi.length ? marcarTroca(`<h3 class="cv-h">Línguas</h3>${idi.map((i) => `<div class="cv-q cv-idioma"><span>${esc(i.idioma)}</span>${tem(i.nivel) ? `<small>${esc(i.nivel)}</small>` : ''}</div>`).join('')}`, 'lado', 'ling') : ''}`;
}

// Azul Executivo (modelo validado da Curriculum Certo): faixa de topo azul-escura com foto e nome,
// barra lateral azul com contactos/competências/formação/línguas, experiência com marcadores.
function modeloAzul(cv, cor) {
  const p = cv.pessoal || {};
  return `
  <div class="cv cv-azul ${fotoSegura(p.foto) ? 'com-foto' : 'sem-foto'}" style="--cor:${coresAzul(cor).faixa};--cor-lado:${coresAzul(cor).lado}">
    ${azTopo(p)}
    <div class="az-corpo">
      <aside class="cv-coluna az-lado">${azLado(cv)}</aside>
      <div class="cv-coluna az-principal">${blocoPerfil(cv)}${blocoExperiencias(cv)}${trocaPrincipal(cv)}${blocoExtras(cv)}${blocoReferencias(cv)}</div>
    </div>
  </div>`;
}

/**
 * Assinatura no fim da carta (pedido do dono: "tem de ser tipo uma assinatura"): o nome escrito à mão
 * (letra Great Vibes, servida por nós, licença OFL), uma linha e, por baixo, o nome por extenso.
 * Sem contactos: já estão no topo/na barra da carta.
 */
function rubrica(nome) {
  const partes = String(nome || '').trim().split(/\s+/).filter(Boolean);
  return partes.length > 2 ? `${partes[0]} ${partes[partes.length - 1]}` : partes.join(' ');
}
function assinatura(p, classe = '') {
  return `<div class="cv-q assinatura ${classe}">${tem(p.nome) ? `<div class="assin-rubrica">${esc(rubrica(p.nome))}</div>` : '<div class="assin-espaco"></div>'}<div class="assin-linha"></div>${tem(p.nome) ? `<div class="assin-nome">${esc(p.nome)}</div>` : ''}</div>`;
}

/** Carta de candidatura no estilo Azul Executivo (igual ao CV, para irem juntos). */
function cartaAzul(cv, c, { cor, data }) {
  const p = cv.pessoal || {};
  return `
  <div class="cv cv-azul cv-carta-azul ${fotoSegura(p.foto) ? 'com-foto' : 'sem-foto'}" style="--cor:${coresAzul(cor).faixa};--cor-lado:${coresAzul(cor).lado}">
    ${azTopo(p)}
    <div class="az-corpo">
      <aside class="cv-coluna az-lado">${azLado(cv)}</aside>
      <div class="cv-coluna az-principal">
        ${tem(data) ? `<p class="cv-q carta-data">${esc(data)}</p>` : ''}
        ${tem(c.empresa) ? `<p class="cv-q az-dest"><strong>Direcção de Recursos Humanos</strong><br>${esc(c.empresa)}</p>` : ''}
        ${tem(c.assunto) ? `<p class="cv-q az-assunto"><strong>Assunto: ${esc(c.assunto.replace(/^assunto:\s*/i, ''))}</strong></p>` : ''}
        ${tem(c.saudacao) ? `<p class="cv-q">${esc(c.saudacao)}</p>` : ''}
        ${(c.paragrafos || []).filter(tem).map((t) => `<p class="cv-q carta-par">${esc(t)}</p>`).join('')}
        ${tem(c.despedida) ? `<p class="cv-q carta-fim">${esc(c.despedida)}</p>` : ''}
        ${assinatura(p)}
      </div>
    </div>
  </div>`;
}

// ---------------------------------------------------------------------------------------------
// Modelos validados da Curriculum Certo (reproduzidos com as proporções das imagens do dono).
// Todos têm versão SEM foto pensada de propósito (sem círculos vazios).
// ---------------------------------------------------------------------------------------------

/** "Rita Macuácua" → ["Rita", "Macuácua"] (primeiro nome e o resto). */
function partirNome(nome) {
  const partes = String(nome || '').trim().split(/\s+/).filter(Boolean);
  return [partes[0] || 'O teu', partes.slice(1).join(' ') || (partes.length ? '' : 'nome')];
}

function listaSimples(titulo, itens, classe = 'cv-comp') {
  const html = itens.length ? `<h3 class="cv-h">${titulo}</h3>${itens.map((c) => `<div class="cv-q ${classe}">${esc(c)}</div>`).join('')}` : '';
  return titulo === 'Competências' ? marcarTroca(html, 'lado', 'comp') : html;
}

/**
 * Formação que pode mudar de coluna: nos modelos com barra lateral, a formação está na barra, mas o CV
 * leva também uma cópia escondida para a coluna principal. `paginar()` mede as duas colunas e fica com
 * a versão que as deixa mais equilibradas (CV com pouca experiência → formação na coluna principal, sem
 * meia folha vazia); a outra é apagada. O conteúdo é o mesmo, só muda de sítio.
 */
const marcarTroca = (html, onde, grupo = 'form') => html.replace(/<(h[23]|div|p)( class=")/g, `<$1 data-troca="${onde}" data-grupo="${grupo}"${onde === 'principal' ? ' hidden' : ''}$2`);
/** Versões para a coluna principal (escondidas até `paginar()` decidir): formação, competências e línguas numa linha. */
function trocaPrincipal(cv, { form = true } = {}) {
  const comp = (cv.competencias || []).filter(tem);
  const idi = (cv.idiomas || []).filter((i) => tem(i.idioma));
  return (form ? marcarTroca(blocoFormacao(cv), 'principal', 'form') : '')
    + (comp.length ? marcarTroca(`<h2 class="cv-h">Competências</h2><p class="cv-q cv-lista-linha">${comp.map(esc).join(' · ')}</p>`, 'principal', 'comp') : '')
    + (idi.length ? marcarTroca(`<h2 class="cv-h">Línguas</h2><p class="cv-q cv-lista-linha">${idi.map((i) => esc(i.idioma) + (tem(i.nivel) ? ` (${esc(i.nivel)})` : '')).join(' · ')}</p>`, 'principal', 'ling') : '');
}

function formacaoLateral(cv, classe) {
  const forms = (cv.formacao || []).filter((f) => tem(f.curso) || tem(f.instituicao));
  return forms.length ? marcarTroca(`<h3 class="cv-h">Formação académica</h3>${forms.map((f) => `
    <div class="cv-q ${classe}"><div class="cv-linha"><strong>${esc(f.curso)}</strong><span class="cv-data">${periodo(f.inicio, f.fim)}</span></div>${tem(f.instituicao) ? `<div class="lt-inst">${esc(f.instituicao)}</div>` : ''}</div>`).join('')}`, 'lado') : '';
}

function idiomasComNivel(cv) {
  const idi = (cv.idiomas || []).filter((i) => tem(i.idioma));
  return idi.length ? marcarTroca(`<h3 class="cv-h">Línguas</h3>${idi.map((i) => `<div class="cv-q cv-idioma"><span>${esc(i.idioma)}</span>${tem(i.nivel) ? `<small>${esc(i.nivel)}</small>` : ''}</div>`).join('')}`, 'lado', 'ling') : '';
}

function contactosSimples(p, titulo = 'Contactos') {
  return contactos(p).length ? `<h3 class="cv-h">${titulo}</h3><div class="cv-q lt-contactos">${contactos(p).map(([, v]) => `<div>${valorContacto(v)}</div>`).join('')}</div>` : '';
}

function dadosSimples(p) {
  const d = dadosPessoais(p);
  return d.length ? `<h3 class="cv-h">Dados pessoais</h3><div class="cv-q lt-contactos">${d.map(([k, v]) => `<div>${k}: ${esc(v)}</div>`).join('')}</div>` : '';
}

function coresModelo(cor, padrao, outra) {
  return !cor || cor === CORES[0] ? padrao : outra(cor);
}

// Petróleo e Cobre — barra lateral petróleo com foto redonda no topo; nome com o primeiro nome
// em negrito e o apelido fino; traço e pontos cor de cobre. (Secretariado, administração e escritório)
function modeloPetroleo(cv, cor) {
  const p = cv.pessoal || {};
  const foto = fotoSegura(p.foto);
  const c = coresModelo(cor, { lado: '#17383f', acento: '#c47f3e' }, (x) => ({ lado: x, acento: '#c47f3e' }));
  const [nome1, nome2] = partirNome(p.nome);
  return `
  <div class="cv cv-petroleo ${foto ? 'com-foto' : 'sem-foto'}" style="--cor:${c.lado};--acento:${c.acento}">
    <aside class="cv-coluna pe-lado">
      ${foto ? `<div class="cv-q pe-foto-cel"><img class="cv-foto" src="${foto}" alt=""></div>` : ''}
      ${contactosSimples(p)}
      ${dadosSimples(p)}
      ${formacaoLateral(cv, 'lt-form')}
      ${listaSimples('Competências', (cv.competencias || []).filter(tem))}
      ${idiomasComNivel(cv)}
    </aside>
    <div class="cv-coluna pe-principal">
      <header class="cv-q pe-topo">
        <h1><b>${esc(nome1)}</b> ${esc(nome2)}</h1>
        ${tem(p.titulo) ? `<div class="cv-titulo">${esc(p.titulo)}</div>` : ''}
        <i class="pe-traco"></i>
      </header>
      ${blocoPerfil(cv)}${blocoExperiencias(cv)}${trocaPrincipal(cv)}${blocoExtras(cv)}${blocoReferencias(cv)}
    </div>
  </div>`;
}

// Ardósia com Oval — faixa ardósia no topo, foto OVAL entre a faixa e a barra lateral clara,
// línguas com barras de nível. (Saúde, enfermagem e cuidados)
const NIVEL_BARRA = { Nativo: 100, Nativa: 100, Fluente: 90, Avançado: 80, Intermédio: 60, Básico: 35 };
function modeloArdosia(cv, cor) {
  const p = cv.pessoal || {};
  const foto = fotoSegura(p.foto);
  const c = coresModelo(cor, { faixa: '#3d4154', lado: '#dfe0e5' }, (x) => ({ faixa: x, lado: '#e3e5ea' }));
  const idi = (cv.idiomas || []).filter((i) => tem(i.idioma));
  return `
  <div class="cv cv-ardosia ${foto ? 'com-foto' : 'sem-foto'}" style="--cor:${c.faixa};--cor-lado:${c.lado}">
    <header class="ar-topo">
      <div class="ar-nome"><h1>${esc(p.nome) || 'O teu nome'}</h1>${tem(p.titulo) ? `<div class="cv-titulo">${esc(p.titulo)}</div>` : ''}</div>
    </header>
    ${foto ? `<img class="ar-foto" src="${foto}" alt="">` : ''}
    <div class="ar-corpo">
      <aside class="cv-coluna ar-lado">
        ${contactosSimples(p)}
        ${dadosSimples(p)}
        ${idi.length ? marcarTroca(`<h3 class="cv-h">Línguas</h3>${idi.map((i) => `<div class="cv-q ar-lingua"><span>${esc(i.idioma)}</span><i style="--n:${NIVEL_BARRA[i.nivel] || 55}%"></i></div>`).join('')}`, 'lado', 'ling') : ''}
        ${listaSimples('Competências', (cv.competencias || []).filter(tem), 'cv-comp ar-traco')}
      </aside>
      <div class="cv-coluna ar-principal">${blocoPerfil(cv)}${blocoFormacao(cv)}${blocoExperiencias(cv)}${trocaPrincipal(cv, { form: false })}${blocoExtras(cv, 'Certificações')}${blocoReferencias(cv)}</div>
    </div>
  </div>`;
}

// Terracota — barra lateral cor de tijolo, foto grande "a cavalo" entre a barra e a parte branca,
// nome em duas cores. (Atendimento, comércio e serviços)
function modeloTerracota(cv, cor) {
  const p = cv.pessoal || {};
  const foto = fotoSegura(p.foto);
  const c = coresModelo(cor, { lado: '#a8532b' }, (x) => ({ lado: x }));
  const [nome1, nome2] = partirNome(p.nome);
  return `
  <div class="cv cv-terracota ${foto ? 'com-foto' : 'sem-foto'}" style="--cor:${c.lado}">
    ${foto ? `<img class="te-foto" src="${foto}" alt="">` : ''}
    <aside class="cv-coluna te-lado">
      ${contactosSimples(p)}
      ${dadosSimples(p)}
      ${listaSimples('Competências', (cv.competencias || []).filter(tem))}
      ${idiomasComNivel(cv)}
    </aside>
    <div class="cv-coluna te-principal">
      <header class="cv-q te-topo">
        <h1>${esc(nome1)} <span>${esc(nome2)}</span></h1>
        ${tem(p.titulo) ? `<div class="cv-titulo">${esc(p.titulo)}</div>` : ''}
      </header>
      ${blocoPerfil(cv)}${blocoExperiencias(cv)}${blocoFormacao(cv)}${trocaPrincipal(cv, { form: false })}${blocoExtras(cv)}${blocoReferencias(cv)}
    </div>
  </div>`;
}

// ---------------------------------------------------------------------------------------------
// Modelos 19, 15 e 13 da Curriculum Certo (reproduzidos das imagens do dono, com as mesmas
// proporções e cores). Cada um tem versão SEM foto e carta a combinar.
// ---------------------------------------------------------------------------------------------

/** Referências numa só linha ("Dr. Hélio Massango, Administrador, Grupo Savana · +258 …"), como nos modelos 19, 15 e 13. */
function blocoReferenciasLinha(cv, titulo = 'Referências') {
  const refs = (cv.referencias || []).filter((r) => tem(r.nome));
  if (refs.length) {
    return paraMover('refs', `<h2 class="cv-h">${titulo}</h2>` + refs.map((r) => `<div class="cv-q cv-ref-linha">${[r.nome, r.cargo, r.empresa].filter(tem).map(esc).join(', ')}${tem(r.contacto) ? ` · ${valorContacto(r.contacto)}` : ''}</div>`).join(''), refsLado(refs, titulo));
  }
  return cv.referenciasDisponiveis ? `<h2 class="cv-h">${titulo}</h2><div class="cv-q"><p>Disponíveis mediante solicitação.</p></div>` : '';
}

/** Linha do tempo (Carvão com Círculo): "(2013 – 2017)" · TÍTULO · instituição, com traço e pontos. */
function caLinhaTempo(titulo, itens) {
  return itens.length ? `<h2 class="cv-h">${titulo}</h2>${itens.map((x) => `
    <div class="cv-q cv-item ca-tempo">
      ${x.periodo ? `<div class="ca-periodo">(${x.periodo})</div>` : ''}
      <div class="ca-cargo">${esc(x.titulo)}</div>
      ${x.sub ? `<div class="cv-sub">${x.sub}</div>` : ''}
      ${x.tarefas?.length ? `<ul>${x.tarefas.map((t) => `<li>${esc(t)}</li>`).join('')}</ul>` : ''}
    </div>`).join('')}` : '';
}
const itensFormacao = (cv) => (cv.formacao || []).filter((f) => tem(f.curso) || tem(f.instituicao))
  .map((f) => ({ periodo: periodo(f.inicio, f.fim), titulo: f.curso || f.instituicao, sub: tem(f.curso) ? esc(f.instituicao) : '', tarefas: [] }));
const itensExperiencia = (cv) => (cv.experiencias || []).filter((e) => tem(e.cargo) || tem(e.empresa))
  .map((e) => ({ periodo: periodo(e.inicio, e.fim), titulo: e.cargo || e.empresa, sub: [tem(e.cargo) ? e.empresa : '', e.local].filter(tem).map(esc).join(' — '), tarefas: (e.tarefas || []).filter(tem) }));
const itensExtras = (cv) => (cv.extras || []).filter((x) => tem(x.titulo)).map((x) => ({ periodo: esc(x.ano), titulo: x.titulo, sub: esc(x.entidade), tarefas: [] }));

function caLado(cv) {
  const p = cv.pessoal || {};
  return `
      ${tem(cv.perfil) ? marcarTroca(`<h3 class="cv-h">Perfil profissional</h3><div class="cv-q ca-perfil">${esc(cv.perfil)}</div>`, 'lado', 'perfil') : ''}
      ${contactosSimples(p)}
      ${dadosSimples(p)}
      ${listaSimples('Competências', (cv.competencias || []).filter(tem))}
      ${idiomasComNivel(cv)}`;
}
function caTopo(p) {
  const [nome1, nome2] = partirNome(p.nome);
  return `<header class="cv-q ca-topo"><h1><b>${esc(nome1)}</b><span>${esc(nome2)}</span></h1>${tem(p.titulo) ? `<div class="cv-titulo">${esc(p.titulo)}</div>` : ''}</header>`;
}

// Modelo 19 — Carvão com Círculo: coluna escura com foto circular grande a sair por cima;
// nome com o apelido fino; formação e experiência numa linha do tempo. (Secretariado e assessoria)
function modeloCarvao(cv, cor) {
  const p = cv.pessoal || {};
  const foto = fotoSegura(p.foto);
  const lado = coresModelo(cor, '#313439', (x) => x);
  return `
  <div class="cv cv-carvao ${foto ? 'com-foto' : 'sem-foto'}" style="--cor:${lado}">
    <div class="ca-fundo"></div>
    ${foto ? `<img class="ca-foto" src="${foto}" alt="">` : ''}
    <aside class="cv-coluna ca-lado">${caLado(cv)}</aside>
    <div class="cv-coluna ca-principal">
      ${caTopo(p)}
      ${marcarTroca(blocoPerfil(cv), 'principal', 'perfil')}
      ${caLinhaTempo('Formação Académica', itensFormacao(cv))}
      ${caLinhaTempo('Experiência Profissional', itensExperiencia(cv))}
      ${trocaPrincipal(cv, { form: false })}
      ${caLinhaTempo(tituloExtras(cv, 'Cursos e Certificações').replace(/ (\S)/g, (m, l) => (l === 'e' ? m : ` ${l.toUpperCase()}`)), itensExtras(cv))}
      ${blocoReferenciasLinha(cv)}
    </div>
  </div>`;
}

function tlLado(cv) {
  const p = cv.pessoal || {};
  const foto = fotoSegura(p.foto);
  return `
      ${foto ? `<div class="cv-q tl-foto-cel"><img class="tl-foto" src="${foto}" alt=""></div>` : ''}
      ${contactosSimples(p)}
      ${formacaoLateral(cv, 'tl-form')}
      ${listaSimples('Competências', (cv.competencias || []).filter(tem))}
      ${idiomasComNivel(cv)}
      ${dadosSimples(p)}`;
}
function tlTopo(p) {
  const [nome1, nome2] = partirNome(p.nome);
  return `<header class="cv-q tl-topo"><h1>${esc(nome1)}${nome2 ? `<br>${esc(nome2)}` : ''}</h1>${tem(p.titulo) ? `<div class="cv-titulo">${esc(p.titulo)}</div>` : ''}</header>`;
}

// Modelo 15 — Telha e Linho: barra lateral linho com foto retangular e faixas de título cor de
// telha; datas à esquerda de uma linha vertical. (Ofícios, indústria e áreas técnicas)
function modeloTelha(cv, cor) {
  const p = cv.pessoal || {};
  const foto = fotoSegura(p.foto);
  const acento = coresModelo(cor, '#88431c', (x) => x);
  const exps = (cv.experiencias || []).filter((e) => tem(e.cargo) || tem(e.empresa));
  return `
  <div class="cv cv-telha ${foto ? 'com-foto' : 'sem-foto'}" style="--cor:${acento}">
    <aside class="cv-coluna tl-lado">${tlLado(cv)}</aside>
    <div class="cv-coluna tl-principal">
      ${tlTopo(p)}
      ${blocoPerfil(cv)}
      ${exps.length ? `<h2 class="cv-h">Experiência profissional</h2>${exps.map((e) => `
      <div class="cv-q cv-item tl-exp">
        <div class="tl-quando">${periodo(e.inicio, e.fim).replace(' – ', ' –<br>')}</div>
        <div class="tl-oque"><strong>${esc(e.cargo || e.empresa)}</strong>${tem(e.cargo) && tem(e.empresa) ? `<div class="cv-sub">${esc(e.empresa)}</div>` : ''}
        ${(e.tarefas || []).filter(tem).length ? `<ul>${e.tarefas.filter(tem).map((t) => `<li>${esc(t)}</li>`).join('')}</ul>` : ''}</div>
      </div>`).join('')}` : ''}
      ${trocaPrincipal(cv)}
      ${blocoExtras(cv, 'Certificações')}
      ${blocoReferenciasLinha(cv)}
    </div>
  </div>`;
}

function vaLado(cv) {
  const p = cv.pessoal || {};
  return `
      ${contactosSimples(p)}
      ${formacaoLateral(cv, 'va-form')}
      ${listaSimples('Competências', (cv.competencias || []).filter(tem))}
      ${idiomasComNivel(cv)}
      ${dadosSimples(p)}
      <div class="cv-q va-reserva"></div>`;
}
function vaTopo(p) {
  const [nome1, nome2] = partirNome(p.nome);
  return `<header class="cv-q va-topo"><h1>${esc(nome1)}${nome2 ? `<br>${esc(nome2)}` : ''}</h1>${tem(p.titulo) ? `<div class="cv-titulo">${esc(p.titulo)}</div>` : ''}</header>`;
}
const vaDecoracao = '<div class="va-forma1"></div><div class="va-forma2"></div><div class="va-onda"></div>';

// Modelo 13 — Círculo Verde-Água: fundo claro, foto circular com aro verde-escuro, formas
// geométricas no canto e onda no fundo. (Design, comunicação e áreas criativas)
function modeloVerdeAgua(cv, cor) {
  const p = cv.pessoal || {};
  const foto = fotoSegura(p.foto);
  const verde = coresModelo(cor, '#0f4645', (x) => x);
  return `
  <div class="cv cv-verdeagua ${foto ? 'com-foto' : 'sem-foto'}" style="--cor:${verde}">
    ${vaDecoracao}
    <aside class="cv-coluna va-lado">
      ${foto ? `<div class="cv-q va-foto-cel"><img class="va-foto" src="${foto}" alt=""></div>` : ''}
      ${vaLado(cv)}
    </aside>
    <div class="cv-coluna va-principal">
      ${vaTopo(p)}
      ${blocoPerfil(cv)}${blocoExperiencias(cv)}${trocaPrincipal(cv)}${blocoExtras(cv)}${blocoReferenciasLinha(cv)}
      <div class="cv-q va-reserva"></div>
    </div>
  </div>`;
}

/** Corpo da carta (igual nos 3 modelos novos): data, destinatário, assunto, texto e assinatura. */
function corpoCarta(p, c, data, classe) {
  return `
        ${tem(data) ? `<p class="cv-q carta-data">${esc(data)}</p>` : ''}
        ${tem(c.empresa) ? `<p class="cv-q ${classe}-dest"><strong>Recursos Humanos</strong><br>${esc(c.empresa)}</p>` : ''}
        ${tem(c.assunto) ? `<p class="cv-q ${classe}-assunto">Assunto: <strong>${esc(c.assunto.replace(/^assunto:\s*/i, ''))}</strong></p>` : ''}
        ${tem(c.saudacao) ? `<p class="cv-q">${esc(c.saudacao)}</p>` : ''}
        ${(c.paragrafos || []).filter(tem).map((t) => `<p class="cv-q carta-par">${esc(t)}</p>`).join('')}
        ${tem(c.despedida) ? `<p class="cv-q carta-fim">${esc(c.despedida)}</p>` : ''}
        ${assinatura(p)}`;
}
function cartaCarvao(cv, c, { cor, data }) {
  const p = cv.pessoal || {};
  const foto = fotoSegura(p.foto);
  return `
  <div class="cv cv-carvao cv-carta-carvao ${foto ? 'com-foto' : 'sem-foto'}" style="--cor:${coresModelo(cor, '#313439', (x) => x)}">
    <div class="ca-fundo"></div>
    ${foto ? `<img class="ca-foto" src="${foto}" alt="">` : ''}
    <aside class="cv-coluna ca-lado">${caLado(cv)}</aside>
    <div class="cv-coluna ca-principal">${caTopo(p)}${corpoCarta(p, c, data, 'ca')}</div>
  </div>`;
}
function cartaTelha(cv, c, { cor, data }) {
  const p = cv.pessoal || {};
  return `
  <div class="cv cv-telha cv-carta-telha ${fotoSegura(p.foto) ? 'com-foto' : 'sem-foto'}" style="--cor:${coresModelo(cor, '#88431c', (x) => x)}">
    <aside class="cv-coluna tl-lado">${tlLado(cv)}</aside>
    <div class="cv-coluna tl-principal">${tlTopo(p)}${corpoCarta(p, c, data, 'tl')}</div>
  </div>`;
}
function cartaVerdeAgua(cv, c, { cor, data }) {
  const p = cv.pessoal || {};
  const foto = fotoSegura(p.foto);
  return `
  <div class="cv cv-verdeagua cv-carta-verdeagua ${foto ? 'com-foto' : 'sem-foto'}" style="--cor:${coresModelo(cor, '#0f4645', (x) => x)}">
    ${vaDecoracao}
    <aside class="cv-coluna va-lado">${foto ? `<div class="cv-q va-foto-cel"><img class="va-foto" src="${foto}" alt=""></div>` : ''}${vaLado(cv)}</aside>
    <div class="cv-coluna va-principal">${vaTopo(p)}${corpoCarta(p, c, data, 'va')}<div class="cv-q va-reserva"></div></div>
  </div>`;
}


// Cartas a combinar com Petróleo, Ardósia e Terracota: a mesma barra lateral e o mesmo cabeçalho do CV.
function cartaPetroleo(cv, c, { cor, data }) {
  const p = cv.pessoal || {};
  const foto = fotoSegura(p.foto);
  const k = coresModelo(cor, { lado: '#17383f', acento: '#c47f3e' }, (x) => ({ lado: x, acento: '#c47f3e' }));
  const [nome1, nome2] = partirNome(p.nome);
  return `
  <div class="cv cv-petroleo cv-carta-petroleo ${foto ? 'com-foto' : 'sem-foto'}" style="--cor:${k.lado};--acento:${k.acento}">
    <aside class="cv-coluna pe-lado">
      ${foto ? `<div class="cv-q pe-foto-cel"><img class="cv-foto" src="${foto}" alt=""></div>` : ''}
      ${contactosSimples(p)}
      ${formacaoLateral(cv, 'lt-form')}
    </aside>
    <div class="cv-coluna pe-principal">
      <header class="cv-q pe-topo">
        <h1><b>${esc(nome1)}</b> ${esc(nome2)}</h1>
        ${tem(p.titulo) ? `<div class="cv-titulo">${esc(p.titulo)}</div>` : ''}
        <i class="pe-traco"></i>
      </header>
      ${corpoCarta(p, c, data, 'pe')}
    </div>
  </div>`;
}
function cartaArdosia(cv, c, { cor, data }) {
  const p = cv.pessoal || {};
  const foto = fotoSegura(p.foto);
  const k = coresModelo(cor, { faixa: '#3d4154', lado: '#dfe0e5' }, (x) => ({ faixa: x, lado: '#e3e5ea' }));
  return `
  <div class="cv cv-ardosia cv-carta-ardosia ${foto ? 'com-foto' : 'sem-foto'}" style="--cor:${k.faixa};--cor-lado:${k.lado}">
    <header class="ar-topo">
      <div class="ar-nome"><h1>${esc(p.nome) || 'O teu nome'}</h1>${tem(p.titulo) ? `<div class="cv-titulo">${esc(p.titulo)}</div>` : ''}</div>
    </header>
    ${foto ? `<img class="ar-foto" src="${foto}" alt="">` : ''}
    <div class="ar-corpo">
      <aside class="cv-coluna ar-lado">${contactosSimples(p)}${formacaoLateral(cv, 'lt-form')}</aside>
      <div class="cv-coluna ar-principal">${corpoCarta(p, c, data, 'ar')}</div>
    </div>
  </div>`;
}
function cartaTerracota(cv, c, { cor, data }) {
  const p = cv.pessoal || {};
  const foto = fotoSegura(p.foto);
  const k = coresModelo(cor, { lado: '#a8532b' }, (x) => ({ lado: x }));
  const [nome1, nome2] = partirNome(p.nome);
  return `
  <div class="cv cv-terracota cv-carta-terracota ${foto ? 'com-foto' : 'sem-foto'}" style="--cor:${k.lado}">
    ${foto ? `<img class="te-foto" src="${foto}" alt="">` : ''}
    <aside class="cv-coluna te-lado">${contactosSimples(p)}${formacaoLateral(cv, 'lt-form')}</aside>
    <div class="cv-coluna te-principal">
      <header class="cv-q te-topo">
        <h1>${esc(nome1)} <span>${esc(nome2)}</span></h1>
        ${tem(p.titulo) ? `<div class="cv-titulo">${esc(p.titulo)}</div>` : ''}
      </header>
      ${corpoCarta(p, c, data, 'te')}
    </div>
  </div>`;
}

// ---------------------------------------------------------------------------------------------
// Modelos ATS (lidos sem problemas pelos sistemas automáticos das empresas): uma coluna, só preto e
// cinzento, sem foto, sem ícones. Cada secção só aparece se a pessoa tiver informação para ela;
// os programas que estão nas competências (Excel, Word…) passam para "Informática" (só mudam de sítio).
// ---------------------------------------------------------------------------------------------
const RE_INFORMATICA = /\b(excel|word|power ?point|office|outlook|access|primavera|sap|phc|quickbooks|sage|windows|linux|photoshop|illustrator|indesign|figma|canva|autocad|corel|internet|inform[aá]tica|computador|sistemas? inform|google (docs|sheets|drive)|teams|zoom)\b/i;
function partirCompetencias(cv) {
  const todas = (cv.competencias || []).filter(tem);
  return { chave: todas.filter((c) => !RE_INFORMATICA.test(c)), informatica: todas.filter((c) => RE_INFORMATICA.test(c)) };
}
const atsContactos = (p) => [p.localidade, p.telefone, p.email, p.linkedin].filter(tem);
const atsIdiomas = (cv) => (cv.idiomas || []).filter((i) => tem(i.idioma));
const atsExps = (cv) => (cv.experiencias || []).filter((e) => tem(e.cargo) || tem(e.empresa));
const atsForms = (cv) => (cv.formacao || []).filter((f) => tem(f.curso) || tem(f.instituicao));
const atsExtras = (cv) => (cv.extras || []).filter((x) => tem(x.titulo));
const atsRefs = (cv) => (cv.referencias || []).filter((r) => tem(r.nome));

function atsItemExp(e) {
  return `<div class="cv-q at-item">
      <div class="at-l"><b>${esc(e.cargo || e.empresa)}</b><span class="at-d">${periodo(e.inicio, e.fim)}</span></div>
      ${tem(e.cargo) && (tem(e.empresa) || tem(e.local)) ? `<div class="at-s">${[e.empresa, e.local].filter(tem).map(esc).join(' — ')}</div>` : ''}
      ${(e.tarefas || []).filter(tem).length ? `<ul>${e.tarefas.filter(tem).map((t) => `<li>${esc(t)}</li>`).join('')}</ul>` : ''}
    </div>`;
}
function atsItemForm(f) {
  return `<div class="cv-q at-item">
      <div class="at-l"><b>${esc(f.curso || f.instituicao)}</b><span class="at-d">${periodo(f.inicio, f.fim)}</span></div>
      ${tem(f.curso) && (tem(f.instituicao) || tem(f.local)) ? `<div class="at-s">${[f.instituicao, f.local].filter(tem).map(esc).join(', ')}</div>` : ''}
      ${tem(f.detalhes) ? `<div>${esc(f.detalhes)}</div>` : ''}
    </div>`;
}
const atsExtra = (x) => `<div class="at-l"><span><b>${esc(x.titulo)}</b>${tem(x.entidade) ? ` — ${esc(x.entidade)}` : ''}</span><span class="at-d">${esc(x.ano)}</span></div>${tem(x.detalhes) ? `<div class="at-s">${esc(x.detalhes)}</div>` : ''}`;
const atsLinhas = (pares) => pares.map(([a, b]) => `<div class="at-lin"><span>${esc(a)}</span>${tem(b) ? `<span>${esc(b)}</span>` : ''}</div>`).join('');
const atsRef = (r) => `<div><b>${esc(r.nome)}</b>${tem(r.cargo) || tem(r.empresa) ? `<br>${[r.cargo, r.empresa].filter(tem).map(esc).join(', ')}` : ''}${tem(r.contacto) ? `<br><span class="at-nw">${valorContacto(r.contacto)}</span>` : ''}</div>`;

/** Secções comuns aos modelos ATS A e B, cada uma só se houver informação. */
function atsSeccoes(cv, t) {
  const { chave, informatica } = partirCompetencias(cv);
  const idi = atsIdiomas(cv);
  const dados = dadosPessoais(cv.pessoal || {});
  const refs = atsRefs(cv);
  const h = (x) => `<h2 class="cv-h">${x}</h2>`;
  const blocos = [];
  if (tem(cv.perfil)) blocos.push(h(t.perfil), `<div class="cv-q"><p class="at-perfil">${esc(cv.perfil)}</p></div>`);
  if (chave.length) blocos.push(h(t.chave), `<div class="cv-q at-colunas">${chave.map((c) => `<div>${esc(c)}</div>`).join('')}</div>`);
  if (atsExps(cv).length) blocos.push(h(t.exp), ...atsExps(cv).map(atsItemExp));
  if (atsForms(cv).length) blocos.push(h(t.form), ...atsForms(cv).map(atsItemForm));
  if (atsExtras(cv).length) blocos.push(h(tituloExtras(cv, t.cursos)), `<div class="cv-q at-extras">${atsExtras(cv).map(atsExtra).join('')}</div>`);
  // Informática e Idiomas lado a lado quando há os dois (poupa espaço); senão, cada um ocupa a largura toda
  const info = informatica.length ? `<div>${h(t.info)}${atsLinhas(informatica.map((c) => [c, '']))}</div>` : '';
  const idiomas = idi.length ? `<div>${h(t.idiomas)}${atsLinhas(idi.map((i) => [i.idioma, i.nivel]))}</div>` : '';
  if (info || idiomas) blocos.push(`<div class="cv-q at-dois ${info && idiomas ? '' : 'at-um'}">${info}${idiomas}</div>`);
  if (dados.length) blocos.push(h(t.adicional), `<div class="cv-q"><p>${dados.map(([k, v]) => `${k}: ${esc(v)}`).join('  ·  ')}</p></div>`);
  if (refs.length) blocos.push(h(t.refs), `<div class="cv-q at-dois">${refs.map(atsRef).join('')}</div>`);
  else if (cv.referenciasDisponiveis) blocos.push(h(t.refs), '<div class="cv-q"><p>Disponíveis mediante solicitação.</p></div>');
  return blocos.join('');
}

// ATS A — Clássico executivo: serifado, nome centrado, linha dupla, títulos sublinhados.
function modeloAtsClassico(cv) {
  const p = cv.pessoal || {};
  return `
  <div class="cv cv-ats cv-atsclassico" data-respiro-max="1.9">
    <div class="cv-coluna at-col">
      <header class="cv-q at-topo"><h1>${esc(p.nome || 'O teu nome')}</h1>${tem(p.titulo) ? `<div class="cv-titulo">${esc(p.titulo)}</div>` : ''}<div class="at-cont">${atsContactos(p).map(valorContacto).join('  |  ')}</div></header>
      ${atsSeccoes(cv, { perfil: 'Perfil profissional', chave: 'Competências-chave', exp: 'Experiência profissional', form: 'Formação académica', cursos: 'Cursos e certificações', info: 'Informática', idiomas: 'Idiomas', adicional: 'Informações adicionais', refs: 'Referências' })}
    </div>
  </div>`;
}

// ATS B — Moderno sóbrio: sem serifa, nome grande à esquerda, títulos com linha fina.
function modeloAtsModerno(cv) {
  const p = cv.pessoal || {};
  return `
  <div class="cv cv-ats cv-atsmoderno" data-respiro-max="1.9">
    <div class="cv-coluna at-col">
      <header class="cv-q at-topo"><h1>${esc(p.nome || 'O teu nome')}</h1>${tem(p.titulo) ? `<div class="cv-titulo">${esc(p.titulo)}</div>` : ''}<div class="at-cont">${atsContactos(p).map(valorContacto).join('   •   ')}</div></header>
      ${atsSeccoes(cv, { perfil: 'Perfil', chave: 'Competências-chave', exp: 'Experiência profissional', form: 'Formação', cursos: 'Cursos e certificações', info: 'Informática', idiomas: 'Idiomas', adicional: 'Informações adicionais', refs: 'Referências' })}
    </div>
  </div>`;
}

// ATS C — Organizado: nome da secção à esquerda e conteúdo à direita, linhas finas entre secções.
function modeloAtsOrganizado(cv) {
  const p = cv.pessoal || {};
  const { chave, informatica } = partirCompetencias(cv);
  const idi = atsIdiomas(cv);
  const dados = dadosPessoais(p);
  const refs = atsRefs(cv);
  // cada linha é um bloco (.cv-q) para a paginação poder passar de página entre itens
  const sec = (titulo, itens) => itens.map((x, i) => `<div class="cv-q oc-sec ${i ? 'oc-cont' : ''}"><h2>${i ? '' : titulo}</h2><div>${x}</div></div>`).join('');
  return `
  <div class="cv cv-ats cv-atsorganizado" data-respiro-max="1.9">
    <div class="cv-coluna at-col">
      <header class="cv-q at-topo oc-topo"><div><h1>${esc(p.nome || 'O teu nome')}</h1>${tem(p.titulo) ? `<div class="cv-titulo">${esc(p.titulo)}</div>` : ''}</div><div class="at-cont">${atsContactos(p).map((c) => `<div>${valorContacto(c)}</div>`).join('')}</div></header>
      ${tem(cv.perfil) ? sec('Perfil', [`<p>${esc(cv.perfil)}</p>`]) : ''}
      ${chave.length ? sec('Competências', [`<div class="at-colunas">${chave.map((c) => `<div>${esc(c)}</div>`).join('')}</div>`]) : ''}
      ${sec('Experiência', atsExps(cv).map((e) => atsItemExp(e).replace('class="cv-q at-item"', 'class="at-item"')))}
      ${sec('Formação', atsForms(cv).map((f) => atsItemForm(f).replace('class="cv-q at-item"', 'class="at-item"')))}
      ${atsExtras(cv).length ? sec(tituloExtras(cv, 'Cursos e certificações'), [atsExtras(cv).map(atsExtra).join('')]) : ''}
      ${informatica.length || idi.length ? sec(informatica.length && idi.length ? 'Informática e idiomas' : informatica.length ? 'Informática' : 'Idiomas', [`<div class="oc-pares">${atsLinhas([...informatica.map((c) => [c, '']), ...idi.map((i) => [i.idioma, i.nivel])])}</div>`]) : ''}
      ${dados.length ? sec('Adicional', [`<p>${dados.map(([k, v]) => `${k}: ${esc(v)}`).join('  ·  ')}</p>`]) : ''}
      ${refs.length ? sec('Referências', [`<div class="at-dois">${refs.map(atsRef).join('')}</div>`]) : cv.referenciasDisponiveis ? sec('Referências', ['<p>Disponíveis mediante solicitação.</p>']) : ''}
    </div>
  </div>`;
}

/** Carta a combinar com os modelos ATS: o mesmo cabeçalho, texto limpo, sem cor. */
function cartaAts(cv, c, { data, modelo }) {
  const p = cv.pessoal || {};
  const sep = modelo === 'atsclassico' ? '  |  ' : '   •   ';
  return `
  <div class="cv cv-ats cv-${modelo} cv-carta-ats" data-respiro-max="1.5">
    <div class="cv-coluna at-col">
      <header class="cv-q at-topo ${modelo === 'atsorganizado' ? 'oc-topo' : ''}">${modelo === 'atsorganizado'
        ? `<div><h1>${esc(p.nome)}</h1>${tem(p.titulo) ? `<div class="cv-titulo">${esc(p.titulo)}</div>` : ''}</div><div class="at-cont">${atsContactos(p).map((x) => `<div>${valorContacto(x)}</div>`).join('')}</div>`
        : `<h1>${esc(p.nome)}</h1>${tem(p.titulo) ? `<div class="cv-titulo">${esc(p.titulo)}</div>` : ''}<div class="at-cont">${atsContactos(p).map(valorContacto).join(sep)}</div>`}</header>
      ${corpoCarta(p, c, data, 'at')}
    </div>
  </div>`;
}

export const MODELOS = [
  { id: 'azul', nome: 'Azul Executivo', descricao: 'Faixa azul-escura e barra lateral azul' },
  { id: 'petroleo', nome: 'Petróleo e Cobre', descricao: 'Barra lateral petróleo com pormenor em cobre' },
  { id: 'ardosia', nome: 'Ardósia com Oval', descricao: 'Foto oval sobre cabeçalho ardósia' },
  { id: 'terracota', nome: 'Terracota', descricao: 'Foto grande sobre a barra lateral' },
  { id: 'carvao', nome: 'Carvão com Círculo', descricao: 'Coluna escura com foto circular grande' },
  { id: 'telha', nome: 'Telha e Linho', descricao: 'Faixas de título cor de telha e barra lateral clara' },
  { id: 'verdeagua', nome: 'Círculo Verde-Água', descricao: 'Foto circular com aro verde e formas nos cantos' },
  { id: 'atsmoderno', nome: 'ATS Moderno', descricao: 'Simples, sem cor: lido pelos sistemas automáticos das empresas', ats: true },
  { id: 'atsclassico', nome: 'ATS Clássico', descricao: 'Formal e tradicional, sem cor nem foto', ats: true },
  { id: 'atsorganizado', nome: 'ATS Organizado', descricao: 'Secções à esquerda, conteúdo à direita, sem cor', ats: true },
  { id: 'moderno', nome: 'Moderno', descricao: 'Barra lateral colorida' },
  { id: 'executivo', nome: 'Executivo', descricao: 'Faixa de topo, duas colunas' },
  { id: 'elegante', nome: 'Elegante', descricao: 'Lateral clara à direita' },
  { id: 'minimalista', nome: 'Minimalista', descricao: 'Limpo, com datas à esquerda' },
  { id: 'classico', nome: 'Clássico', descricao: 'Uma coluna, tradicional' },
];

/**
 * Estilos FIXOS (decisão do dono): aparecem SEMPRE entre os 5 que o cliente vê para escolher,
 * seja qual for a área. Os outros lugares mudam conforme a área (ver modelosParaEscolher).
 * Para trocar um estilo fixo, basta mudar esta lista.
 */
export const MODELOS_FIXOS = ['azul', 'petroleo', 'atsmoderno']; // Petróleo e Cobre sempre (pedido do dono, dez. 2026)

/**
 * A carta de condução não é um curso: sai de "Formação complementar" e passa para os dados pessoais
 * ("Carta de condução: Ligeiros"). Só no desenho — o CV guardado não muda (a carta de candidatura lê-a dos extras).
 */
export function conducaoNosDados(cv) {
  const ex = cv?.extras || [];
  const i = ex.findIndex((x) => /^\s*carta de condu[cç][aã]o/i.test(x?.titulo || ''));
  if (i < 0) return cv;
  const resto = ex[i].titulo.replace(/^\s*carta de condu[cç][aã]o\s*[:(–-]?\s*/i, '').replace(/\)\s*$/, '').trim();
  const valor = resto ? resto[0].toUpperCase() + resto.slice(1) : 'Sim';
  const pessoal = cv.pessoal || {};
  return { ...cv, pessoal: { ...pessoal, conducao: tem(pessoal.conducao) ? pessoal.conducao : valor }, extras: ex.filter((_, j) => j !== i) };
}

export function htmlCV(cv, { modelo = 'moderno', cor = CORES[0] } = {}) {
  cv = arrumarDados(conducaoNosDados(cv));
  switch (modelo) {
    case 'classico': return modeloClassico(cv);
    case 'executivo': return modeloExecutivo(cv, cor);
    case 'minimalista': return modeloMinimalista(cv, cor);
    case 'elegante': return modeloElegante(cv, cor);
    case 'azul': return modeloAzul(cv, cor);
    case 'petroleo': return modeloPetroleo(cv, cor);
    case 'ardosia': return modeloArdosia(cv, cor);
    case 'terracota': return modeloTerracota(cv, cor);
    case 'carvao': return modeloCarvao(cv, cor);
    case 'telha': return modeloTelha(cv, cor);
    case 'verdeagua': return modeloVerdeAgua(cv, cor);
    case 'atsclassico': return modeloAtsClassico(cv);
    case 'atsmoderno': return modeloAtsModerno(cv);
    case 'atsorganizado': return modeloAtsOrganizado(cv);
    default: return modeloModerno(cv, cor);
  }
}

/**
 * Carta de candidatura TRADICIONAL (decisão do dono: a mesma para todos os CVs): remetente no canto
 * superior direito, data, destinatário, assunto em negrito, parágrafos justificados, linha para assinar.
 * Só preto, letra serifada, A4. Os modelos de carta "a combinar" ficam disponíveis com { aCombinar: true }.
 */
function cartaTradicional(cv, c, { data }) {
  const p = cv.pessoal || {};
  const telefones = String(p.telefone || '').trim();
  return `
  <div class="cv cv-carta-tradicional" data-respiro-max="1.6">
    <div class="cv-coluna ct-col">
      <header class="cv-q ct-remetente">
        <strong>${esc(p.nome)}</strong>
        ${tem(p.localidade) ? `<div>${esc(p.localidade)}</div>` : ''}
        ${tem(telefones) ? `<div>${esc(telefones)}</div>` : ''}
        ${tem(p.email) ? `<div>${valorContacto(p.email)}</div>` : ''}
      </header>
      ${tem(data) ? `<p class="cv-q ct-data">${esc(data)}</p>` : ''}
      ${tem(c.empresa) || tem(c.destinatario) ? `<p class="cv-q ct-dest">${tem(c.destinatario) ? `À ${esc(String(c.destinatario).replace(/^(à|ao|a)\s+/i, ''))}<br>` : 'À Direcção de Recursos Humanos<br>'}${esc(c.empresa)}</p>` : ''}
      ${tem(c.assunto) ? `<p class="cv-q ct-assunto"><strong>Assunto: ${esc(String(c.assunto).replace(/^assunto:\s*/i, ''))}</strong></p>` : ''}
      ${tem(c.saudacao) ? `<p class="cv-q">${esc(c.saudacao)}</p>` : ''}
      ${(c.paragrafos || []).filter(tem).map((t) => `<p class="cv-q carta-par">${esc(t)}</p>`).join('')}
      ${tem(c.despedida) ? `<p class="cv-q">${esc(c.despedida)}</p>` : ''}
      ${assinatura(p, 'ct-assinatura')}
    </div>
  </div>`;
}

export function htmlCarta(cv, carta, { cor = CORES[0], data = '', modelo = '', aCombinar = false } = {}) {
  cv = arrumarDados(cv);
  const p = cv.pessoal || {};
  const c = carta || {};
  if (!aCombinar) return cartaTradicional(cv, c, { data });
  if (modelo === 'azul') return cartaAzul(cv, c, { cor, data });
  if (modelo === 'carvao') return cartaCarvao(cv, c, { cor, data });
  if (modelo === 'telha') return cartaTelha(cv, c, { cor, data });
  if (modelo === 'verdeagua') return cartaVerdeAgua(cv, c, { cor, data });
  if (modelo === 'petroleo') return cartaPetroleo(cv, c, { cor, data });
  if (modelo === 'ardosia') return cartaArdosia(cv, c, { cor, data });
  if (modelo === 'terracota') return cartaTerracota(cv, c, { cor, data });
  if (/^ats/.test(modelo)) return cartaAts(cv, c, { data, modelo });
  return `
  <div class="cv cv-carta" style="--cor:${esc(cor)}">
    <div class="cv-coluna">
      <header class="cv-q carta-topo">
        <h1>${esc(p.nome)}</h1>
        <div class="cv-contactos">${contactos(p).map(([, v]) => esc(v)).join(' &nbsp;·&nbsp; ')}</div>
      </header>
      <p class="cv-q carta-data">${esc(data)}</p>
      ${tem(c.empresa) ? `<p class="cv-q">À atenção de: <strong>${esc(c.empresa)}</strong></p>` : ''}
      ${tem(c.assunto) ? `<p class="cv-q"><strong>Assunto: ${esc(c.assunto.replace(/^assunto:\s*/i, ''))}</strong></p>` : ''}
      ${tem(c.saudacao) ? `<p class="cv-q">${esc(c.saudacao)}</p>` : ''}
      ${(c.paragrafos || []).filter(tem).map((t) => `<p class="cv-q carta-par">${esc(t)}</p>`).join('')}
      ${tem(c.despedida) ? `<p class="cv-q carta-fim">${esc(c.despedida)}</p>` : ''}
      ${assinatura(p)}
    </div>
  </div>`;
}

// ---------------- paginação ----------------
// Mede o CV real (794 px de largura) e:
//  1) num plano de 1 página, encolhe um pouco a letra até caber;
//  2) empurra para a página seguinte qualquer bloco que ficasse cortado ao meio;
//  3) diz quantas páginas são — o PDF terá EXATAMENTE esse número (sem página em branco).

function alturaConteudo(el) {
  let max = 0;
  for (const col of el.querySelectorAll('.cv-coluna')) {
    const ultimo = col.lastElementChild;
    if (ultimo) max = Math.max(max, ultimo.offsetTop + ultimo.offsetHeight);
  }
  return max + MARGEM;
}

/** Passa as tarefas de um bloco que já não cabem para a página seguinte. Devolve false se não der (fica inteiro). */
function partirEntrePaginas(b, topo, limite, alvo) {
  const itens = [...b.querySelectorAll('li')];
  if (itens.length < 2) return false;
  const caixa = b.getBoundingClientRect();
  const k = caixa.height ? b.offsetHeight / caixa.height : 1; // (o CV pode estar à escala no ecrã)
  const posicao = (li) => topo + (li.getBoundingClientRect().top - caixa.top) * k;
  const j = itens.findIndex((li) => posicao(li) + li.offsetHeight > limite);
  if (j < 1) return false; // o cargo nunca fica sozinho no fim da página
  const li = itens[j];
  li.style.marginTop = `${alvo - posicao(li) + (parseFloat(getComputedStyle(li).marginTop) || 0)}px`;
  return true;
}

function empurrarBlocos(el) {
  for (const col of el.querySelectorAll('.cv-coluna')) {
    const blocos = [...col.querySelectorAll(':scope > .cv-h, :scope > .cv-q, :scope > header')];
    blocos.forEach((b, i) => {
      const topo = b.offsetTop;
      // um título deve ficar junto do bloco seguinte
      const fim = b.classList.contains('cv-h') && blocos[i + 1] ? blocos[i + 1].offsetTop + Math.min(blocos[i + 1].offsetHeight, 60) : topo + b.offsetHeight;
      const pagina = Math.floor(topo / A4_A);
      const limite = (pagina + 1) * A4_A - MARGEM;
      if (fim <= limite) return;
      const alvo = (pagina + 1) * A4_A + MARGEM;
      // pedido do dono (dez. 2026): um trabalho comprido não salta inteiro para a página seguinte (deixava um
      // buraco no fim da página): o cargo e pelo menos 2 tarefas ficam, as outras tarefas passam para a seguinte
      if (b.classList.contains('cv-q') && partirEntrePaginas(b, topo, limite, alvo)) return;
      if (b.offsetHeight < A4_A - 2 * MARGEM) {
        b.style.marginTop = `${alvo - topo + (parseFloat(getComputedStyle(b).marginTop) || 0)}px`;
      }
    });
  }
}

/** Ajusta o elemento .cv para N páginas. Devolve { paginas, cabe }. */
function medir(el, escala, respiro) {
  el.style.setProperty('--escala', String(escala));
  el.style.setProperty('--respiro', String(respiro));
  el.style.minHeight = '';
  el.style.height = '';
  el.querySelectorAll('[style*="margin-top"]').forEach((b) => { b.style.marginTop = ''; });
  encaixarEmails(el);
  empurrarBlocos(el);
  barraNaSegundaPagina(el);
  return alturaConteudo(el);
}

/**
 * Pedido do dono (dez. 2026: "a parte lateral fica vazia"): num CV de 2+ páginas em que a barra lateral
 * acaba na 1.ª, as últimas secções da barra (ex.: cursos, referências) passam para o topo da 2.ª página,
 * desde que a 1.ª continue bem preenchida (≥ 60 %) e a coluna principal vá mais abaixo (nunca cria páginas).
 */
function barraNaSegundaPagina(el) {
  const lado = el.querySelector('.cv-coluna[data-barra]');
  if (!lado) return;
  const princ = [...el.querySelectorAll('.cv-coluna')].find((c) => c !== lado);
  if (!princ) return;
  const fimLado = fundoColuna(lado), fimPrinc = fundoColuna(princ);
  if (fimLado >= A4_A - MARGEM || fimPrinc < A4_A + 200) return;
  const titulos = [...lado.children].filter((x) => x.classList.contains('cv-h') && !x.hidden && x.offsetHeight);
  let escolhido = null;
  for (let i = titulos.length - 1; i > 0; i--) {
    const t = titulos[i];
    if (t.offsetTop < 0.6 * A4_A) break;
    if (A4_A + MARGEM + (fimLado - t.offsetTop) > fimPrinc) break;
    escolhido = t;
  }
  if (escolhido) escolhido.style.marginTop = `${A4_A + MARGEM - escolhido.offsetTop + (parseFloat(getComputedStyle(escolhido).marginTop) || 0)}px`;
}

/** Procura o maior valor em [lo, hi] para o qual cabe(valor) é verdade (cabe(lo) já é verdade). */
function procurar(lo, hi, cabe) {
  if (cabe(hi)) return hi;
  for (let i = 0; i < 7; i++) {
    const meio = (lo + hi) / 2;
    if (cabe(meio)) lo = meio;
    else hi = meio;
  }
  return Math.floor(lo * 1000) / 1000; // arredondar sempre para BAIXO (para cima podia não caber)
}

const LETRA_MIN = 0.8;   // pode encolher a letra até 80 %
const LETRA_MAX = 1.12;  // e aumentar até 112 % (mais parecia cartaz)
const RESPIRO_MAX_1 = 2.0; // espaço entre secções numa página (pedido do dono, dez. 2026: com 3,6 os buracos
                           // entre secções pareciam artificiais; numa folha de verdade sobra papel em baixo)
const RESPIRO_MAX_N = 1.6; // em várias páginas (para não ficar esticado)

/**
 * Ajusta o CV à folha A4, de forma "inteligente":
 *  - decide quantas páginas usar (se passar só um pouco de uma página, comprime para uma);
 *  - se o conteúdo não cabe, encolhe a letra só o necessário;
 *  - se sobra espaço, aumenta um pouco a letra e depois o espaço entre secções,
 *    para a folha ficar bem preenchida em vez de metade em branco;
 *  - nunca corta blocos ao meio e diz o número exato de páginas (sem página em branco).
 * Devolve { paginas, cabe }.
 */
/** Fundo do conteúdo de uma coluna (último elemento visível). */
function fundoColuna(col) {
  for (let u = col.lastElementChild; u; u = u.previousElementSibling) {
    if (!u.hidden && u.offsetHeight) return u.offsetTop + u.offsetHeight;
  }
  return 0;
}

/**
 * Equilíbrio das colunas: perfil, formação, competências e línguas podem estar na barra lateral ou na
 * coluna principal. Experimenta passar cada parte (por esta ordem) para a coluna principal e só a deixa lá
 * se as colunas ficarem mais equilibradas. No fim apaga as versões que não ficaram (nada repetido).
 */
function equilibrarColunas(el) {
  const doGrupo = (onde, g) => [...el.querySelectorAll(`[data-troca="${onde}"][data-grupo="${g}"]`)];
  const grupos = ['perfil', 'form', 'comp', 'ling'];
  const escolha = {};
  let colLado = null, colPrinc = null;
  for (const g of grupos) {
    const lado = doGrupo('lado', g), princ = doGrupo('principal', g);
    if (lado.length && princ.length) { colLado = lado[0].closest('.cv-coluna'); colPrinc = princ[0].closest('.cv-coluna'); break; }
  }
  if (colLado && colPrinc) {
    const medida = () => { medir(el, 1, 1); return [fundoColuna(colLado), fundoColuna(colPrinc)]; };
    let [a, b] = medida();
    for (const g of grupos) {
      const lado = doGrupo('lado', g), princ = doGrupo('principal', g);
      if (!lado.length || !princ.length) continue;
      lado.forEach((x) => { x.hidden = true; });
      princ.forEach((x) => { x.hidden = false; });
      const [a2, b2] = medida();
      if (Math.abs(a2 - b2) < Math.abs(a - b) && Math.max(a2, b2) <= Math.max(a, b)) { escolha[g] = 'principal'; a = a2; b = b2; }
      else { lado.forEach((x) => { x.hidden = false; }); princ.forEach((x) => { x.hidden = true; }); }
    }
    // CV comprido: cursos e depois referências passam para a barra lateral, se as colunas ficarem mais equilibradas
    for (const g of ['extras', 'refs']) {
      const tpl = el.querySelector(`template[data-lado="${g}"]`);
      const princ = [...el.querySelectorAll(`[data-mover="${g}"]`)];
      if (!tpl || !princ.length || b <= a) continue;
      const novos = [...tpl.content.cloneNode(true).children];
      novos.forEach((x) => colLado.appendChild(x));
      princ.forEach((x) => { x.hidden = true; });
      const [a2, b2] = medida();
      if (Math.abs(a2 - b2) < Math.abs(a - b) && Math.max(a2, b2) <= Math.max(a, b)) {
        escolha[g] = 'lado'; a = a2; b = b2; princ.forEach((x) => x.remove());
      } else { novos.forEach((x) => x.remove()); princ.forEach((x) => { x.hidden = false; }); }
    }
  }
  el.querySelectorAll('template[data-lado]').forEach((x) => x.remove());
  if (colLado) colLado.dataset.barra = '1';
  for (const g of grupos) {
    const fica = escolha[g] || 'lado';
    el.querySelectorAll(`[data-troca][data-grupo="${g}"]`).forEach((x) => { if (x.dataset.troca !== fica) x.remove(); });
  }
  el.querySelectorAll('[data-troca]').forEach((x) => { x.hidden = false; });
  el.dataset.formacao = escolha.form || 'lado';
  el.dataset.mudou = Object.keys(escolha).join(' ');
}

export function paginar(el, maxPaginas) {
  equilibrarColunas(el);
  const capacidade = (n) => n * A4_A;
  const natural = medir(el, 1, 1);
  let alvo = Math.max(1, Math.ceil((natural - 2) / A4_A));
  if (alvo > 1 && medir(el, 0.88, 1) <= capacidade(alvo - 1)) alvo -= 1;
  alvo = Math.min(alvo, maxPaginas);
  const cap = capacidade(alvo);

  let escala = 1;
  let respiro = 1;
  if (medir(el, 1, 1) > cap) {
    escala = medir(el, LETRA_MIN, 1) > cap ? LETRA_MIN : procurar(LETRA_MIN, 1, (e) => medir(el, e, 1) <= cap);
  } else {
    escala = procurar(1, LETRA_MAX, (e) => medir(el, e, 1) <= cap);
    // cada modelo pode limitar o espaço extra (ex.: os ATS não ficam com secções muito afastadas)
    const maxModelo = Number(el.dataset.respiroMax) || Infinity;
    respiro = procurar(1, Math.min(maxModelo, alvo === 1 ? RESPIRO_MAX_1 : RESPIRO_MAX_N), (r) => medir(el, escala, r) <= cap);
  }
  // Proteção final: se por qualquer razão não couber, reduz o espaço e depois a letra.
  let altura = medir(el, escala, respiro);
  for (let i = 0; i < 40 && altura > cap && (respiro > 1 || escala > LETRA_MIN); i++) {
    if (respiro > 1) respiro = Math.max(1, Math.round((respiro - 0.05) * 1000) / 1000);
    else escala = Math.max(LETRA_MIN, Math.round((escala - 0.01) * 1000) / 1000);
    altura = medir(el, escala, respiro);
  }
  const paginas = Math.max(1, Math.ceil((altura - 2) / A4_A));
  el.style.minHeight = `${paginas * A4_A}px`;
  el.style.height = `${paginas * A4_A}px`;
  return { paginas, cabe: paginas <= maxPaginas, escala, respiro };
}

// ---------------- PDF ----------------

const carregados = {};
export function carregarScript(src) {
  if (!carregados[src]) {
    carregados[src] = new Promise((ok, falha) => {
      const s = document.createElement('script');
      s.src = src;
      s.onload = ok;
      s.onerror = () => { delete carregados[src]; falha(new Error('Não foi possível carregar ' + src + '. Verifica a internet.')); };
      document.head.appendChild(s);
    });
  }
  return carregados[src];
}

/**
 * Gera e descarrega um PDF A4 a partir de HTML (.cv), com exatamente as
 * páginas necessárias. Cada página é uma imagem de 794×1123 px.
 */
/**
 * Letra da carta: Times New Roman. Os telemóveis não a têm, por isso usamos a Tinos (servida por nós,
 * /fonts, licença OFL), que tem exatamente as mesmas medidas: a carta fica igual no computador e no telemóvel.
 * Só é descarregada quando há uma carta para mostrar, e tem de estar pronta antes de medir a folha.
 */
let letraCarta = null;
export function carregarLetraCarta() {
  if (!letraCarta) {
    letraCarta = typeof document !== 'undefined' && document.fonts?.load
      ? Promise.all(['400 14px Tinos', '700 14px Tinos', '400 30px Assinatura'].map((f) => document.fonts.load(f))).then(() => true, () => true)
      : Promise.resolve(true);
    letraCarta.then(() => { letraCarta.pronta = true; });
  }
  return letraCarta;
}
export const letraCartaPronta = () => Boolean(letraCarta?.pronta);
/** true se o documento precisa das letras da carta (Times/Tinos ou a assinatura) antes de ser medido. */
export const precisaLetraCarta = (html) => /cv-carta-tradicional|assin-rubrica/.test(html);

export async function descarregarPDF(html, { maxPaginas, nomeFicheiro }) {
  if (precisaLetraCarta(html)) await carregarLetraCarta();
  await Promise.all([carregarScript('/vendor/html2canvas.min.js'), carregarScript('/vendor/jspdf.umd.min.js')]);
  const palco = document.createElement('div');
  palco.className = 'palco-pdf';
  palco.innerHTML = html;
  document.body.appendChild(palco);
  try {
    const el = palco.firstElementChild;
    await esperarImagens(el);
    const { paginas, cabe } = paginar(el, maxPaginas);
    if (!cabe) throw new Error(`O teu documento tem ${paginas} páginas, mas o plano permite ${maxPaginas}. Encurta alguns textos e tenta de novo.`);

    let canvas;
    for (const escala of [2, 1.5, 1]) {
      try {
        canvas = await window.html2canvas(el, { scale: escala, width: A4_L, height: paginas * A4_A, windowWidth: A4_L, backgroundColor: '#ffffff', logging: false });
        break;
      } catch (e) {
        if (escala === 1) throw e;
      }
    }
    const linhas = linhasDeTexto(el);
    const { jsPDF } = window.jspdf;
    const pdf = new jsPDF({ orientation: 'portrait', unit: 'mm', format: 'a4', compress: true });
    const alturaPx = canvas.height / paginas;
    for (let i = 0; i < paginas; i++) {
      const pag = document.createElement('canvas');
      pag.width = canvas.width;
      pag.height = Math.round(alturaPx);
      const ctx = pag.getContext('2d');
      ctx.fillStyle = '#fff';
      ctx.fillRect(0, 0, pag.width, pag.height);
      ctx.drawImage(canvas, 0, Math.round(i * alturaPx), canvas.width, Math.round(alturaPx), 0, 0, pag.width, pag.height);
      if (i > 0) pdf.addPage('a4', 'portrait');
      pdf.addImage(pag.toDataURL('image/jpeg', 0.92), 'JPEG', 0, 0, 210, 297);
      escreverTextoInvisivel(pdf, linhas.filter((l) => l.pagina === i));
    }
    pdf.save(nomeFicheiro);
    return paginas;
  } finally {
    palco.remove();
  }
}

function esperarImagens(el) {
  return Promise.all([...el.querySelectorAll('img')].map((img) => (img.complete ? null : new Promise((r) => { img.onload = img.onerror = r; }))));
}

/**
 * Texto real no PDF: o desenho do CV é uma imagem (fica igual ao que se vê no ecrã), mas por cima
 * vai o mesmo texto, invisível e no mesmo sítio. Assim, os sistemas automáticos que as empresas
 * usam para ler CVs (e a pesquisa / copiar do leitor de PDF) conseguem ler o nome, os contactos,
 * a experiência… Agrupa as palavras por linha, pela ordem do documento (cada coluna fica junta).
 */
function linhasDeTexto(el) {
  const base = el.getBoundingClientRect();
  const linhas = [];
  let atual = null;
  const andar = document.createTreeWalker(el, NodeFilter.SHOW_TEXT);
  const intervalo = document.createRange();
  for (let no = andar.nextNode(); no; no = andar.nextNode()) {
    const pai = no.parentElement;
    if (!pai || getComputedStyle(pai).visibility === 'hidden') continue;
    for (const m of no.textContent.matchAll(/\S+/g)) {
      intervalo.setStart(no, m.index);
      intervalo.setEnd(no, m.index + m[0].length);
      const q = intervalo.getClientRects()[0];
      if (!q || !q.width) continue;
      const x = q.left - base.left;
      const y = q.top - base.top;
      if (atual && Math.abs(atual.y - y) < q.height * 0.5 && x >= atual.fimX - 2 && x - atual.fimX < q.height * 2) {
        atual.texto += (x - atual.fimX < 1.5 ? '' : ' ') + m[0]; // colado (ex.: e-mail partido depois do @) → sem espaço
        atual.fimX = x + q.width;
      } else {
        atual = { texto: m[0], x, y, fimX: x + q.width, altura: q.height, pagina: Math.floor((y + q.height / 2) / A4_A) };
        linhas.push(atual);
      }
    }
  }
  return linhas;
}

function escreverTextoInvisivel(pdf, linhas) {
  const mm = 210 / A4_L; // 1 px do CV em mm
  for (const l of linhas) {
    const yNaPagina = l.y - l.pagina * A4_A;
    pdf.setFontSize(Math.max(4, l.altura * 0.75 * 0.8)); // altura da caixa (px) → tamanho da letra (pt)
    try {
      pdf.text(l.texto, l.x * mm, yNaPagina * mm, { renderingMode: 'invisible', baseline: 'top', maxWidth: 0 });
    } catch { /* caracteres que a letra do PDF não tem: essa linha fica só na imagem */ }
  }
}
