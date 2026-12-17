// CVCerto — ler um CV antigo SEM IA (custo zero, na hora, no telemóvel).
//
// Regra de ouro: NÃO INVENTAR. Este código só MUDA DE SÍTIO o texto que a pessoa já escreveu
// (ex.: "Vendedor, Loja X, 2019–2021" vai para a Experiência). O que não encontrar fica por
// responder. Cada resposta encontrada é marcada para a pessoa confirmar ("Está certo ✓") ou corrigir.
//
// lerCV(texto)        → respostas do assistente (R) já preenchidas + lista do que foi encontrado
// diagnosticar(...)   → diagnóstico por regras (só factos: o que tem e o que falta)
import { AREAS, NIVEIS, CIDADES_MZ, CIDADES_AO, noGenero } from './assistente.js';

const semAcentos = (t) => String(t || '').normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase();
const limpar = (t) => String(t || '').replace(/[ \t]+/g, ' ').trim();
/** Texto comprido cortado no fim de uma frase (nunca a meio de uma palavra, como "de comunic"). */
function cortarNaFrase(t, max) {
  if (t.length <= max) return t;
  const parte = t.slice(0, max);
  const fim = Math.max(parte.lastIndexOf('. '), parte.endsWith('.') ? parte.length - 1 : -1);
  if (fim > max * 0.5) return parte.slice(0, fim + 1);
  return `${parte.slice(0, parte.lastIndexOf(' '))}…`;
}
const BALA = /^\s*(?:[-–—•·*▪►✓✔>]|\d{1,2}[.)])\s*/;

// ---------------------------------------------------------------- secções
const SECCOES = [
  ['perfil', /^(perfil( profissional)?|resumo( profissional)?|sobre mim|apresentacao)$/],
  ['objetivo', /^(objectivo?s?( profissiona(l|is))?|objetivo?s?( profissiona(l|is))?|objectivo?s? de carreira|objetivo?s? de carreira)$/],
  ['experiencia', /^(experiencias?( profissional| profissionais| de trabalho| laboral)?|historico profissional|percurso profissional|carreira profissional|empregos anteriores)$/],
  ['formacao', /^(formacao( academica| escolar)?( (e|&) (idiomas|linguas))?|habilitacoes( literarias| academicas)?( e profissionais)?|educacao|escolaridade|formacao e educacao|educacao e formacao|educacao e formacao academica|percurso academico)$/],
  ['competencias', /^(competencias( profissionais| tecnicas| pessoais| comportamentais| tecnicas e comportamentais)?|habilidades|aptidoes( pessoais)?|perfil e aptidoes|aptidoes e competencias|qualidades( pessoais)?|caracteristicas pessoais|capacidades|conhecimentos( informaticos| de informatica)?|outros conhecimentos|informatica|competencias digitais|competencias e habilidades)$/],
  ['idiomas', /^(idiomas( falados)?|linguas( faladas| estrangeiras)?|conhecimentos? linguisticos?|linguas e idiomas)$/],
  ['cursos', /^(cursos?( complementares| profissionais)?|certificacoes|certificados|certificacoes e cursos|cursos e certificacoes|cursos e certificados|certificados e cursos|accoes de formacao|acoes de formacao|formacao complementar|formacoes complementares|formacao adicional|outros cursos|qualificacoes)$/],
  // "Principais conquistas": não há sítio para elas no CV, mas não se podem misturar com as tarefas do último trabalho
  ['conquistas', /^((principais )?(conquistas|realizacoes)( profissionais)?)$/],
  ['dados', /^(dados pessoais|informacao pessoal|informacoes pessoais|identificacao)$/],
  ['referencias', /^(referencias( profissionais)?)$/],
  ['contactos', /^(contactos?|contatos?)$/],
];

const SECCOES_JUNTAS = SECCOES.map(([id, re]) => [id, new RegExp(re.source.replace(/ /g, ''))]);
function seccaoDe(linha) {
  const t = semAcentos(linha).replace(/[:：\-–—_*•.]+$/g, '').replace(/^[\d.)\s]+/, '').trim();
  if (!t || t.split(/\s+/).length > 5) return null;
  for (const [id, re] of SECCOES) if (re.test(t)) return id;
  const junto = t.replace(/\s/g, '');
  if (!t.includes(' ') || letrasEspacadas(linha)) for (const [id, re] of SECCOES_JUNTAS) if (re.test(junto)) return id;
  return null;
}

// ---------------------------------------------------------------- datas
const ANO = '(19[5-9]\\d|20[0-4]\\d)';
const MES = '(?:\\d{1,2}[/.-]|(?:jan|fev|mar|abr|mai|jun|jul|ago|set|out|nov|dez)[a-zç]*\\.?[\\s/.-]*(?:de\\s*)?)?';
const ATUAL = '(atual|actual|actualmente|atualmente|presente|hoje|data|momento|presentemente|o presente)';
const RE_PERIODO = new RegExp(`${MES}${ANO}\\s*(?:-|–|—|a|até|ate|ao?)\\s*(?:(?:até|ate)\\s+)?(?:${MES}${ANO}|${ATUAL}[a-z]*)`, 'i');
const RE_DESDE = new RegExp(`(?:desde|de)\\s+${MES}${ANO}`, 'i');
const RE_ANO = new RegExp(ANO);

/** Tira parênteses vazios e pontuação solta nas pontas. */
const aparar = (t) => limpar(String(t).replace(/\(\s*\)|\[\s*\]/g, ' ')).replace(/^[\s()[\]|,;:–—·•-]+|[\s()[\]|,;:–—·•-]+$/g, '').trim();

/** Procura um período numa linha. Devolve { inicio, fim, resto } ou null. */
function periodoDe(linha) {
  let m = linha.match(RE_PERIODO);
  if (m) {
    const anos = m[0].match(new RegExp(ANO, 'g')) || [];
    const atual = new RegExp(ATUAL, 'i').test(m[0]) && anos.length === 1;
    return { inicio: anos[0], fim: atual ? 'Atual' : anos[1] || anos[0], resto: aparar(linha.replace(m[0], ' ')) };
  }
  m = linha.match(new RegExp(`\\s[·•]\\s*${MES}${ANO}\\s*$`, 'i'));
  if (m) { const ano = m[0].match(RE_ANO)[0]; return { inicio: ano, fim: ano, resto: aparar(linha.replace(m[0], ' ')) }; }
  m = linha.match(new RegExp(`\\s\\|\\s*${MES}${ANO}\\s*$`, 'i'));
  if (m) { const ano = m[0].match(RE_ANO)[0]; return { inicio: ano, fim: ano, resto: aparar(linha.replace(m[0], ' ')) }; }
  m = linha.match(RE_DESDE);
  if (m) return { inicio: m[0].match(RE_ANO)[0], fim: 'Atual', resto: aparar(linha.replace(m[0], ' ')) };
  return null;
}

// ---------------------------------------------------------------- contactos e dados pessoais
const RE_EMAIL = /[A-Za-z0-9._%+-]+@[A-Za-z0-9.-]+\.[A-Za-z]{2,}/;
const RE_TEL = /(?:\+?\s?(?:258|244)[\s.-]?)?(?:8[2-7]|9[1-9])(?:[\s.-]?\d){7}(?!\d)/;

function valorDe(texto, rotulos) {
  for (const linha of texto.split('\n')) {
    const t = semAcentos(linha);
    for (const r of rotulos) {
      const i = t.indexOf(r);
      if (i >= 0 && /[:：-]/.test(linha.slice(i + r.length, i + r.length + 4))) {
        const v = limpar(linha.slice(i + r.length).replace(/^[\s:：\-–|]+/, ''));
        if (v) return v;
      }
    }
  }
  // rótulo sozinho numa linha e o valor na linha seguinte (modelos com barra lateral: "Nacionalidade" / "Moçambicana")
  const ls = texto.split('\n').map((l) => l.trim());
  for (let k = 0; k + 1 < ls.length; k++) {
    if (!rotulos.includes(semAcentos(ls[k]).replace(/[\s:：]+$/, ''))) continue;
    const v = ls[k + 1];
    if (v && !/:/.test(v) && !seccaoDe(v) && v.split(/\s+/).length <= 6) return limpar(v);
  }
  return '';
}

function nivelLingua(t) {
  const s = semAcentos(t);
  if (/nativ|materna|mae/.test(s)) return 'Nativo';
  if (/\bc2\b/.test(s)) return 'Fluente';
  if (/\bc1\b/.test(s)) return 'Avançado';
  if (/\bb[12]\b/.test(s)) return 'Intermédio';
  if (/\ba[12]\b/.test(s)) return 'Básico';
  if (/fluent|muito bom|excelente/.test(s)) return 'Fluente';
  if (/avancad|\bbom\b|boa/.test(s)) return 'Avançado';
  if (/intermedi|razoavel|medio|suficiente/.test(s)) return 'Intermédio';
  if (/basic|elementar|fraco|pouco/.test(s)) return 'Básico';
  return '';
}

let CARGOS_SEM_ESPACO = new Map();
function cargosConhecidos() {
  if (!CARGOS_SEM_ESPACO.size) for (const a of Object.values(AREAS)) for (const c of a.cargos || []) for (const v of [noGenero(c, 'Masculino'), noGenero(c, 'Feminino')]) CARGOS_SEM_ESPACO.set(semAcentos(v).replace(/\s/g, ''), v);
  return CARGOS_SEM_ESPACO;
}

const LINGUAS = ['Português', 'Inglês', 'Francês', 'Espanhol', 'Alemão', 'Italiano', 'Swahili', 'Changana', 'Ronga', 'Macua', 'Sena', 'Ndau', 'Chuwabo', 'Xitsua', 'Chope', 'Bitonga', 'Nhungue', 'Yao', 'Maconde', 'Kimbundu', 'Umbundu', 'Kikongo', 'Tchokwe', 'Kwanyama', 'Lingala'];

// ---------------------------------------------------------------- área e nível
const PALAVRAS_AREA = {
  vendas: ['vend', 'caixa', 'loja', 'comerci', 'promot', 'repositor', 'm-pesa', 'mpesa'],
  administracao: ['administrativ', 'secretari', 'recepcionist', 'rececionist', 'escritorio', 'arquiv', 'call center', 'assistente de direc'],
  financas: ['contab', 'financ', 'tesour', 'auditor', 'bancari', 'fiscal'],
  logistica: ['motorista', 'armazem', 'logistic', 'estafeta', 'condutor', 'fiel de'],
  tecnico: ['electric', 'eletric', 'mecanic', 'pedreiro', 'canaliz', 'serralh', 'tecnico de frio', 'soldador', 'carpinteiro'],
  hotelaria: ['cozinh', 'empregad', 'limpeza', 'hotel', 'restaura', 'seguranca', 'barman', 'guarda'],
  educacao_saude: ['professor', 'enfermeir', 'saude', 'explicador', 'educador', 'cuidador', 'medic', 'parteir', 'farmac'],
  informatica: ['informatic', 'programador', 'designer', 'redes', 'software', 'sistemas', 'web'],
};
export function areaDe(texto) {
  const t = semAcentos(texto);
  for (const [area, palavras] of Object.entries(PALAVRAS_AREA)) if (palavras.some((p) => t.includes(p))) return area;
  return '';
}

function nivelDe(linha) {
  const t = semAcentos(linha);
  const depois = (re) => { const m = linha.match(re); return m ? limpar(m[1].split(/\s[-–—]\s/)[0]).replace(/[.,;]$/, '').replace(/\s+\(?(?:19|20)\d{2}\)?$/, '') : ''; }; // "Economia 2021" → "Economia" (o ano já vai para a data)
  if (/doutoramento|doutorado/.test(t)) return { nivel: 'Doutoramento', curso: '', titulo: tituloFormacao(linha) };
  if (/mestrado/.test(t)) return { nivel: 'Mestrado', curso: depois(/mestrado\s+(?:em|de)\s+([^,(\n–—|;]+)/i) };
  if (/bacharelato/.test(t)) return { nivel: 'Bacharelato', curso: depois(/bacharelato\s+(?:em|de)\s+([^,(\n–—|;]+)/i) };
  if (/licenciatura/.test(t)) return { nivel: 'Licenciatura', curso: depois(/licenciatura\s+(?:em|de)\s+([^,(\n–—|;]+)/i) };
  // classes primeiro: "11.ª Classe, Nível Médio do Ensino Geral" é ensino geral, não um curso técnico
  const classe = t.match(/\b(\d{1,2})\s*[ªa.oº°]{0,2}\s*classe\b/) || (/decima segunda classe/.test(t) && [0, '12']) || (/decima classe/.test(t) && [0, '10']) || (/setima classe/.test(t) && [0, '7']);
  if (classe) {
    const n = Number(classe[1]);
    if (n === 12) return { nivel: '12.ª classe', curso: /letras/.test(t) ? 'Letras' : /ciencias/.test(t) ? 'Ciências' : '' };
    if (n === 10 || n === 7) return { nivel: `${n}.ª classe`, curso: '' };
    // outras classes (9.ª, 11.ª…): ficam com as palavras da pessoa
    return { nivel: `${n}.ª classe`, curso: '', titulo: tituloFormacao(linha) };
  }
  if (/tecnico medio|nivel medio|medio tecnico|medio profissional/.test(t)) return { nivel: 'Curso técnico médio', curso: depois(/(?:m[ée]dio)\s+(?:em|de)\s+([^,(\n–—|;]+)/i) };
  if (/tecnico basico|nivel basico|basico profissional/.test(t)) return { nivel: 'Curso técnico básico', curso: depois(/(?:b[áa]sico)\s+(?:em|de)\s+([^,(\n–—|;]+)/i) };
  return null;
}
/** "1986: 11ª Classe, Nível Médio (…) na Escola Secundária X Maputo;" → "11ª Classe, Nível Médio (…)" (o que a pessoa escreveu, sem ano nem escola). */
function tituloFormacao(linha) {
  return limpar(limpar(linha.replace(RE_PERIODO, ' ').replace(/^\s*(?:19|20)\d{2}\s*[:–—-]?\s*/, '')
    .split(/\s(?:na|no|pela|pelo)\s+(?=(?:universidade|instituto|escola|col[ée]gio|faculdade|centro)\b)/i)[0]
    .replace(/[,;]\s*(?:universidade|instituto|escola|col[ée]gio|faculdade|centro)\b.*$/i, '')).replace(/[\s,;:.–—-]+$/, ''));
}
// ordem do nível mais baixo para o mais alto (classes de 1 a 12, depois os cursos)
const ORDEM_NIVEL = [...Array.from({ length: 12 }, (_, i) => `${i + 1}.ª classe`), 'Curso técnico básico', 'Curso técnico médio', 'Bacharelato', 'Licenciatura', 'Mestrado', 'Doutoramento'];

// ---------------------------------------------------------------- leitura principal
/**
 * Lê o texto de um CV e devolve { R, encontrado } onde R são as respostas do assistente
 * (só com o que foi encontrado) e R._import a lista das perguntas pré-preenchidas.
 */
export function lerCV(textoOriginal) {
  const texto = String(textoOriginal || '').replace(/\r/g, '').replace(/[\uE000-\uF8FF]/g, '')
    .replace(/(\d)\s?\u0363/g, '$1ª') // "11ͣ" (a pequenino por cima, do Word) → "11ª"
    .replace(/\bn\s?[◦°]\s?(?=\d)/g, 'n.º ') // "Casa n◦ 46" → "Casa n.º 46"
    // palavras coladas pelo Word: "deGestão" → "de Gestão", "formaçãosobre" → "formação sobre"
    .replace(/\b(de|da|do|das|dos)(?=\p{Lu}\p{Ll})/gu, '$1 ').replace(/([çc][ãa]o|[çc][õo]es)(sobre|para|de|do|da|em|no|na)\b/g, '$1 $2')
    .slice(0, 20000);
  const linhas = prepararLinhas(texto);
  const R = { exps: [], competencias: [], fortes: [], linguas: [], cursos: [], refs: [], formacoesExtra: [], _import: [] };
  const marca = (k) => { if (!R._import.includes(k)) R._import.push(k); };

  // 1) dividir por secções
  const blocos = { topo: [] };
  let atual = 'topo';
  for (const l of linhas) {
    const sec = seccaoDe(l);
    if (sec) { atual = sec; blocos[atual] = blocos[atual] || []; continue; }
    // títulos "Rótulo: conteúdo" na mesma linha (ex.: "Idiomas: Português, Inglês")
    const m = l.match(/^([^:]{3,40}):\s*(.+)$/);
    if (m && seccaoDe(m[1]) && !['dados', 'contactos'].includes(seccaoDe(m[1]))) {
      const s2 = seccaoDe(m[1]);
      blocos[s2] = blocos[s2] || [];
      blocos[s2].push(m[2]);
      continue;
    }
    (blocos[atual] = blocos[atual] || []).push(l);
  }

  // 2) contactos (em qualquer sítio do texto)
  const textoArrumado = linhas.join('\n');
  const email = textoArrumado.match(RE_EMAIL)?.[0];
  if (email) { R.email = email; marca('email'); }
  // todos os números que a pessoa pôs (há quem tenha dois: "84… / 82…")
  // (só os que estão na mesma linha do primeiro: os outros números são das referências)
  const linhaTel = texto.replace(RE_EMAIL, ' ').split('\n').find((l) => RE_TEL.test(l)) || '';
  const tels = [...new Set((linhaTel.match(new RegExp(RE_TEL.source, 'g')) || []).map(limpar))].slice(0, 2);
  if (tels.length) { R.telefone = tels.join(' / '); marca('telefone'); }
  const cidades = [...CIDADES_MZ, ...CIDADES_AO];
  const morada = valorDe(texto, ['residencia', 'morada', 'endereco', 'localidade', 'cidade']);
  const cidade = cidades.find((c) => new RegExp(`\\b${semAcentos(c)}\\b`).test(semAcentos(morada || texto)));
  if (cidade) { R.cidade = cidade; R.pais = CIDADES_AO.includes(cidade) ? 'AO' : 'MZ'; marca('cidade'); }
  else if (morada) { R.cidade = morada.split(',')[0]; marca('cidade'); }
  else {
    const rua = [...(blocos.contactos || []), ...(blocos.topo || [])].find((l) => /^(bairro|av\.?|avenida|rua|quarteir[aã]o|zona)\b/i.test(l));
    if (rua) { R.cidade = rua; marca('cidade'); }
  }

  // 3) dados pessoais
  const valorNasc = valorDe(texto, ['data de nascimento', 'nascido em', 'nascida em', 'nascimento']);
  const nasc = valorNasc.match(/\d{1,2}[/.-]\d{1,2}[/.-]\d{4}/)?.[0];
  // "24 de Novembro de 1963" fica escrito como a pessoa o escreveu
  const nascExtenso = valorNasc.match(/\b\d{1,2}\s+de\s+\p{L}{3,10}\s+de\s+(?:19|20)\d{2}\b/u)?.[0];
  if (nasc) { R.nascimento = nasc.replace(/[.-]/g, '/'); marca('nascimento'); }
  else if (nascExtenso) { R.nascimento = limpar(nascExtenso); marca('nascimento'); }
  const nac = valorDe(texto, ['nacionalidade']).split(/[,;·•|]/)[0].trim();
  if (nac) { R.nacionalidade = nac.charAt(0).toUpperCase() + nac.slice(1).toLowerCase(); marca('nacionalidade'); }
  const ec = valorDe(texto, ['estado civil']).split(/[,;·•|]/)[0].trim();
  if (ec) { R.estadoCivil = ec.charAt(0).toUpperCase() + ec.slice(1).toLowerCase(); marca('estadoCivil'); }

  // 4) nome e título (no topo, antes da primeira secção)
  const ehContacto = (l) => RE_EMAIL.test(l) || RE_TEL.test(l) || /:/.test(l) || /curriculum|curr[ií]culo|^cv$/i.test(l) || ehMorada(l);
  // "Programador | email@…" (título e contactos na mesma linha) → "Programador"
  const topo = (blocos.topo || []).map((l) => (l.includes(' | ') ? l.split(' | ').filter((c) => !ehContacto(c)).join(' | ') : l)).filter((l) => l && !ehContacto(l));
  const candidatoNome = topo.find((l) => /^[\p{L}' .-]{5,60}$/u.test(l) && l.split(/\s+/).length >= 2 && l.split(/\s+/).length <= 6 && !letrasEspacadas(l))
    || nomeNoMeio(linhas, blocos);
  const nomeRotulo = valorDe(texto, ['nome completo', 'nome']);
  if (nomeRotulo && /^[\p{L}' .-]{5,60}$/u.test(nomeRotulo)) {
    R.nome = capitalizarNome(nomeRotulo);
    marca('nome');
  } else if (candidatoNome) {
    R.nome = capitalizarNome(semIniciais(candidatoNome));
    marca('nome');
    const depois = topo[topo.indexOf(candidatoNome) + 1]?.split(' | ')[0];
    if (depois && depois.split(/\s+/).length <= 7 && !periodoDe(depois) && !seccaoDe(depois) && !letrasEspacadas(depois) && !/\d/.test(depois) && /\p{L}{3}/u.test(depois)) {
      R.objetivo = depois === depois.toUpperCase() ? maiuscula(depois.toLowerCase()) : maiuscula(depois);
      marca('objetivo');
    }
  }

  // 5) perfil (as palavras da própria pessoa)
  // o perfil é o perfil; o "objectivo profissional" só serve de perfil quando não há perfil
  const perfil = ((blocos.perfil || []).filter(Boolean).length ? blocos.perfil : blocos.objetivo || []).filter(Boolean).join(' ');
  if (perfil.length > 25) { R.perfilImportado = cortarNaFrase(limpar(perfil), 900); marca('perfil'); }

  // 6) experiência
  const exps = [];
  let e = null;
  const blocoExp = (blocos.experiencia || []).filter(Boolean);
  const temChaveValor = blocoExp.some((l) => /^(empresa|entidade|cargo|fun[cç][aã]o|per[ií]odo)\s*[:：]/i.test(l));
  const novo = () => { e = { tarefas: [] }; exps.push(e); return e; };
  const semDatas = !temChaveValor && !blocoExp.some((l) => periodoDe(l)) && listaDeCargos(blocoExp);
  if (!temChaveValor && blocoExp.some((l) => periodoDe(l))) exps.push(...experienciasPorDatas(blocoExp));
  else if (semDatas) exps.push(...blocoExp.map((l) => { const x = { tarefas: [] }; partirCargoNaEmpresa(x, l); return x; }));
  else for (const l of blocos.experiencia || []) {
    if (!l) continue;
    const kv = l.match(/^(empresa|entidade|local de trabalho|empregador|cargo|fun[cç][aã]o|posi[cç][aã]o|per[ií]odo|data|dura[cç][aã]o|tarefas|actividades|atividades|responsabilidades)\s*[:：-]\s*(.*)$/i);
    if (kv) {
      const k = semAcentos(kv[1]);
      const v = limpar(kv[2]);
      if (/empresa|entidade|local|empregador/.test(k)) { if (!e || e.empresa) novo(); e.empresa = v; }
      else if (/cargo|funcao|posicao/.test(k)) { if (!e || e.cargo) novo(); e.cargo = v; }
      else if (/periodo|data|duracao/.test(k)) { const p = periodoDe(v); if (p) { if (!e) novo(); e.inicio = p.inicio; e.fim = p.fim; } }
      else if (v) { if (!e) novo(); e.tarefas.push(v); }
      continue;
    }
    if (BALA.test(l)) { if (!e) novo(); e.tarefas.push(limpar(l.replace(BALA, ''))); continue; }
    const p = periodoDe(l);
    if (p) {
      if (!e || e.inicio) novo();
      e.inicio = p.inicio; e.fim = p.fim;
      if (p.resto) partirCargoEmpresa(e, p.resto);
      continue;
    }
    // linha comprida sem bala → tarefa; linha curta → cargo/empresa
    if (l.split(/\s+/).length > 9 || (e && (e.cargo || e.empresa) && !pareceCabecalho(l))) { if (!e) novo(); e.tarefas.push(l); continue; }
    if (!e || (e.cargo && e.empresa) || e.tarefas.length) novo();
    partirCargoEmpresa(e, l);
  }
  if (!exps.length) {
    for (const l of linhas) {
      const m = l.match(/(?:trabalhei|trabalho|fui|sou|estive)\s+(?:como\s+)?([\p{L} ]{3,40}?)\s+(?:na|no|da|do|em)\s+(?:empresa\s+)?([\p{L}0-9 .&'-]{2,50}?)\s+(?:de|desde|entre)\s+(\d{4})(?:\s*(?:a|até|ate|-|–|e)\s*(\d{4}))?(.*)$/iu);
      if (!m) continue;
      const resto = limpar(m[5] || '');
      exps.push({ cargo: maiuscula(limpar(m[1])), empresa: capitalizarNome(limpar(m[2])), inicio: m[3], fim: m[4] || (/desde/i.test(l) ? 'Atual' : ''), tarefas: resto.length > 8 ? [maiuscula(resto.replace(/^[,.;\s]+/, ''))] : [] });
    }
  }
  // a experiência mais recente primeiro (muitos CVs listam a mais antiga primeiro)
  const anosOrdem = exps.map((x) => (x.fim === 'Atual' ? 9999 : Number(x.inicio) || 0)).filter(Boolean);
  R._meta = {
    seccoes: Object.keys(blocos).filter((k) => k !== 'topo').length,
    ordemAntiga: anosOrdem.length > 1 && anosOrdem[0] < anosOrdem[anosOrdem.length - 1],
    formatosData: formatosDeData(texto),
    palavras: texto.split(/\s+/).filter(Boolean).length,
  };
  // sem datas não se sabe qual é o mais recente: fica a ordem da pessoa
  // (pelo fim e depois pelo início: "2015 – 2025" vem antes de "2019")
  const fimDe = (x) => (x.fim === 'Atual' ? 9999 : Number(x.fim) || Number(x.inicio) || 0);
  if (!semDatas) exps.sort((a, b) => fimDe(b) - fimDe(a) || (Number(b.inicio) || 0) - (Number(a.inicio) || 0));
  const todas = exps.filter((x) => x.cargo || x.empresa);
  const validas = todas.slice(0, 4);
  // o assistente pergunta por 4 trabalhos; os outros não se perdem: vão para o CV tal como estão
  // CV com muitos trabalhos (pedido do dono, dez. 2026): os mais antigos ficam mais curtos, como num CV
  // profissional, para caber em 2 páginas (os 2 mais recentes com 4 tarefas, os 2 seguintes com 3, os outros com 2)
  const muitos = todas.length > 4;
  const maxTarefas = (i) => (!muitos ? 5 : i < 2 ? 4 : i < 4 ? 3 : 2);
  R.expsExtra = todas.slice(4).map((x) => ({ cargo: x.cargo || x.empresa, empresa: x.cargo ? x.empresa || '' : '', inicio: x.inicio || '', fim: x.fim || '', tarefas: x.tarefas.map((t) => t.replace(/[;.]$/, '')).filter((t) => t.length > 2).slice(0, maxTarefas(4)) }));
  if (validas.length) {
    R.temExp = 'Sim';
    marca('temExp');
    validas.forEach((x, i) => {
      R.exps.push({
        cargo: x.cargo || x.empresa,
        empresa: x.cargo ? x.empresa || '' : '',
        inicio: x.inicio || '',
        atual: x.fim === 'Atual' ? 'Sim' : x.fim ? 'Não' : undefined,
        fim: x.fim && x.fim !== 'Atual' ? x.fim : '',
        tarefas: x.tarefas.map((t) => t.replace(/[;.]$/, '')).filter((t) => t.length > 2).slice(0, maxTarefas(i)),
        mais: i < validas.length - 1 ? 'Sim' : 'Não',
      });
      marca(`cargo${i}`);
      if (x.empresa) marca(`empresa${i}`);
      if (x.inicio) marca(`periodo${i}`);
      if (x.tarefas.length) marca(`tarefas${i}`);
      marca(`mais${i}`);
    });
  }

  // 7) formação (fica o nível mais alto; as outras vão para "formações extra", nada se perde)
  const forms = [];
  let f = null;
  const linhasFormacao = blocos.formacao || linhas.filter((l) => nivelDe(l) && !/experi|trabalh/i.test(l));
  for (const l of linhasFormacao) {
    if (!l) continue;
    const n = nivelDe(l);
    const p = periodoDe(l) || (l.match(RE_ANO) ? { inicio: '', fim: l.match(RE_ANO)[0], resto: l } : null);
    if (n) {
      f = { ...n, texto: limpar(l.replace(RE_PERIODO, '').replace(/[()]/g, '')), fim: p?.fim || '' };
      forms.push(f);
      const inst = l.match(/(universidade|instituto|escola|col[ée]gio|faculdade|centro)[^,(\n–—|;]*/i)?.[0];
      if (inst) f.escola = semCidadeFinal(capitalizarSeMinusculas(limpar(inst.replace(RE_PERIODO, '').replace(/\b(19|20)\d{2}\b/g, ''))));
      continue;
    }
    if (f && !f.escola && /universidade|instituto|escola|col[ée]gio|faculdade|centro/i.test(l)) { f.escola = aparar(l.replace(RE_PERIODO, '').replace(/[,(–—·-]?\s*\(?(19|20)\d{2}\)?\s*$/, '')); if (!f.fim && p) f.fim = p.fim; continue; }
    // "Curso de Secretariado e Gestão de Escritório 2015 Instituto Médio Comercial": outro curso (não se perde)
    if (/^curso\s+(?:de|em)\s/i.test(l)) {
      const inst = l.match(/(universidade|instituto|escola|col[ée]gio|faculdade|centro)\b.*$/i)?.[0] || '';
      const titulo = aparar(l.replace(inst, '').replace(RE_PERIODO, '').replace(/\(?\b(19|20)\d{2}\b\)?/g, ''));
      f = { nivel: '', titulo, texto: titulo, escola: inst ? semCidadeFinal(aparar(inst.replace(/\b(19|20)\d{2}\b/g, ''))) : '', fim: p?.fim || '' };
      forms.push(f);
      continue;
    }
    if (f && !f.fim && p) f.fim = p.fim;
  }
  if (!forms.length) {
    const primeira = (blocos.formacao || []).find((l) => l && !periodoDe(l) && l.split(/\s+/).length <= 6 && /\p{L}{3}/u.test(l));
    if (primeira) {
      const celulas = primeira.split(/\s*\|\s*/);
      R.nivel = celulas[0]; marca('nivel');
      const ano = primeira.match(RE_ANO)?.[0];
      if (ano) { R.anoForm = ano; marca('anoForm'); }
    }
  }
  if (forms.length) {
    forms.sort((a, b) => ORDEM_NIVEL.indexOf(b.nivel) - ORDEM_NIVEL.indexOf(a.nivel));
    const [top, ...resto] = forms;
    R.nivel = top.titulo || top.nivel; marca('nivel');
    if (top.curso) { R.curso = top.curso; marca('curso'); }
    if (top.escola) { R.escola = top.escola; marca('escola'); }
    if (top.fim) { R.anoForm = top.fim === 'Atual' ? 'Ainda estou a estudar' : top.fim; marca('anoForm'); }
    R.formacoesExtra = resto.map((x) => ({ curso: x.titulo || (NIVEIS[x.nivel]?.texto(x.curso)) || x.texto, instituicao: x.escola || '', fim: x.fim === 'Atual' ? 'A frequentar' : x.fim || '' }));
  }

  // 8) competências
  // tabela de 2 colunas ("Técnicas | Comportamentais", uma competência em cada célula): primeiro a coluna da
  // esquerda e depois a da direita, e cada célula fica inteira ("Monitoria, Avaliação, Responsabilização (MEAL)")
  const linhasComp = (blocos.competencias || []).filter(Boolean);
  const tabela = linhasComp.filter((l) => l.split(/\s*\|\s*/).filter(Boolean).length === 2).length >= 3;
  const segunda = [];
  const comp = linhasComp.flatMap((l) => {
    const celulas = l.split(/\s*\|\s*/).filter(Boolean);
    if (celulas.length > 1 && /l[ií]ngua|idioma/i.test(celulas[0])) { (blocos.idiomas = blocos.idiomas || []).push(celulas.slice(1).join(', ') + (/materna/i.test(celulas[0]) ? ' (materna)' : '')); return []; }
    if (tabela && celulas.length === 2 && !/compet|conhecimento|inform[aá]tic|digita|outr|t[eé]cnic/i.test(celulas[0])) { segunda.push(celulas[1]); return [celulas[0]]; }
    const valor = celulas.length > 1 && /compet|conhecimento|inform[aá]tic|digita|outr|t[eé]cnic/i.test(celulas[0]) ? celulas.slice(1).join(', ') : celulas.join(', ');
    return partirLista(valor.replace(BALA, ''));
  }).concat(segunda).map(limpar).filter((c) => c.length > 1 && c.length < 60);
  if (comp.length) { R.competencias = [...new Set(comp)].slice(0, tabela ? 14 : 10); marca('competencias'); }

  // 9) idiomas
  const textoIdiomas = (blocos.idiomas || []).join('\n') || texto;
  const linhasIdiomas = (blocos.idiomas || []).filter(Boolean).map(semAcentos);
  for (const nome of LINGUAS) {
    const re = new RegExp(`${semAcentos(nome)}[^\\n,;]{0,40}`);
    const m = semAcentos(textoIdiomas).match(re);
    if (!m) continue;
    if (!blocos.idiomas && nome !== 'Português' && nome !== 'Inglês') continue; // fora da secção, só os óbvios
    // tabela "Idioma | Fala | Escrita" lida célula a célula: o nível está na linha a seguir ao nome
    const k = linhasIdiomas.indexOf(semAcentos(nome));
    const nivel = nivelLingua(m[0]) || (k >= 0 ? nivelLingua(linhasIdiomas[k + 1] || '') : '');
    if (nome === 'Português') { R.portugues = nivel || 'Nativo'; marca('portugues'); }
    else if (nome === 'Inglês') { if (nivel) { R.ingles = nivel; marca('ingles'); } else if (blocos.idiomas) R._inglesSemNivel = true; }
    else { R.linguas.push(nome); if (nivel) (R.nivelLinguas = R.nivelLinguas || {})[nome] = nivel; marca('linguas'); }
  }

  // 10) cursos / certificados
  const cursos = (blocos.cursos || []).flatMap((l) => l.split(/\s[•·▪]\s/)).map((l) => limpar(l.replace(BALA, '')))
    // a linha a seguir a "Curso de Inglês | 2023" é o sítio onde foi feito (não é outro curso)
    .filter((c, k, todos) => !(k > 0 && /\|/.test(todos[k - 1]) && !/\|/.test(c) && !/^(curso|forma[cç][aã]o|certifica|workshop|semin[aá]rio|palestra|diploma|capacita)/i.test(c)))
    .map((c) => c.split(/\s*\|\s*/).filter((x) => !/^(19|20)\d{2}$/.test(x)).join(' — '))
    // "2024: Curso de X pela Y;" → "Curso de X pela Y (2024)"
    .map((c) => { const m = c.match(/^((?:19|20)\d{2})\s*[:–—-]\s*(.+)$/); const sem = (m ? m[2] : c.replace(/^\d{2,3}\s*:\s*/, '')).replace(/[;.,]+\s*$/, '').trim(); return m ? `${sem} (${m[1]})` : sem; })
    .filter((c) => c.length > 3).slice(0, 12);
  if (cursos.length) { R.cursos = cursos; marca('cursos'); }
  const carta = texto.match(/carta de condu[cç][aã]o[^\n]*/i)?.[0];
  if (carta) { R.carta = /pesad/i.test(carta) ? 'Pesados' : /moto/i.test(carta) ? 'Motociclos' : 'Ligeiros'; marca('carta'); }

  // 11) referências
  const refs = refsEmColunas((blocos.referencias || []).filter(Boolean));
  if (refs.some((l) => /mediante|solicita|pedido/i.test(l))) { R.temRef = 'Disponíveis mediante solicitação'; marca('temRef'); }
  else if (refs.length) {
    const pessoas = [];
    for (const l of refs) {
      const t = l.match(RE_TEL)?.[0] || l.match(RE_EMAIL)?.[0] || '';
      const sem = aparar(limpar(l.replace(RE_TEL, '').replace(RE_EMAIL, '').replace(BALA, '').replace(ROTULO_CONTACTO, ' ').replace(/[,;–—-]\s*$/, '')));
      if (sem.length > 3 && (pessoas.length === 0 || pessoas.at(-1).contacto)) pessoas.push({ nome: sem.split(/[,–—|]/)[0].trim(), cargo: sem.split(/[,–—|]/).slice(1).join(',').trim(), contacto: t });
      // "Orizio Matos" / "Gestor de Projeto" / "Associação MUVA" / "Telf: …": o cargo e a empresa em linhas próprias
      else if (pessoas.length && !t && sem.length > 2 && !pessoas.at(-1).contacto) {
        const x = pessoas.at(-1);
        x.cargo = x.cargo ? `${x.cargo} · ${sem}` : sem;
      } else if (pessoas.length && t && !pessoas.at(-1).contacto) {
        pessoas.at(-1).contacto = t;
        const cargo = sem.replace(/[·|,–—-]\s*$/, '').trim();
        if (cargo && !pessoas.at(-1).cargo) pessoas.at(-1).cargo = cargo;
      }
    }
    const ok = pessoas.filter((x) => x.nome).slice(0, 2);
    if (ok.length) {
      R.temRef = 'Sim, quero indicar'; marca('temRef');
      R.refs = ok.map((x, i) => ({ ...x, mais: i < ok.length - 1 ? 'Sim' : 'Não' }));
      ok.forEach((_, i) => { marca(`refNome${i}`); marca(`refCargo${i}`); marca(`refContacto${i}`); });
    }
  }

  // 12) área (para sugerir tarefas e o modelo): pelo título ou pelo cargo mais recente
  // (sem datas não sabemos qual é o trabalho atual: o objetivo e a área ficam para a pessoa dizer)
  const area = areaDe(`${R.objetivo || ''} ${semDatas ? '' : R.exps[0]?.cargo || ''}`);
  if (area) { R.area = area; marca('area'); }
  if (!R.objetivo && !semDatas && R.exps[0]?.cargo) { R.objetivo = R.exps[0].cargo; marca('objetivo'); }

  return { R, encontrado: R._import.length };
}

const ROTULO_CONTACTO = /\b(?:telf?|tel|telefone|telem[oó]vel|cel|contacto|e-?mail)\s*[:.]/gi;
/**
 * Referências em 2 colunas, lidas linha a linha ("Orizio Matos | Ilundi Cabral" / "Gestor de Projeto | Investigadora"
 * / "Telf: … | email | Telf: … | email"): volta a pôr cada pessoa inteira, a da esquerda e depois a da direita.
 */
function refsEmColunas(linhas) {
  const partidas = linhas.map((l) => l.split(/\s*\|\s*/).filter(Boolean));
  if (partidas.length < 3 || !partidas.every((c) => c.length >= 2 && c.length % 2 === 0)) return linhas;
  const saida = [];
  let esq = [];
  let dir = [];
  const temContacto = (l) => RE_TEL.test(l) || RE_EMAIL.test(l);
  for (const c of partidas) {
    const meio = c.length / 2;
    const e = c.slice(0, meio).join(' | ');
    const d = c.slice(meio).join(' | ');
    if (!temContacto(e) && esq.some(temContacto)) { saida.push(...esq, ...dir); esq = []; dir = []; }
    esq.push(e); dir.push(d);
  }
  return [...saida, ...esq, ...dir];
}

/**
 * Lista de trabalhos SEM datas, um por linha ("Chefe de Repartição de Recursos Humanos na Direcção X;").
 * Só quando as linhas parecem cargos (curtas, não começam por um verbo) e acabam como itens de lista.
 */
function listaDeCargos(linhas) {
  const ls = linhas.map((l) => l.replace(BALA, '').trim()).filter(Boolean);
  if (ls.length < 2) return false;
  const curtas = ls.every((l) => l.split(/\s+/).length <= 25 && !comecaPorVerbo(l) && /^\p{Lu}/u.test(l));
  const itens = ls.filter((l) => /[;.]$/.test(l) || BALA.test(l)).length;
  return curtas && itens >= ls.length * 0.6;
}
/** "Professor na Escola Secundária X;" → cargo "Professor", empresa "Escola Secundária X" (só se depois de "na/no" vier um nome próprio). */
function partirCargoNaEmpresa(e, linha) {
  const l = limpar(linha.replace(BALA, '')).replace(/\bex;\s*/gi, 'ex-').replace(/[;.,]+\s*$/, '');
  const m = l.match(/^(.{3,}?)\s(?:na|no|nas|nos|junto d[ao])\s+(\p{Lu}.+)$/u);
  if (m) { e.cargo = m[1]; e.empresa = m[2]; } else e.cargo = l;
  // "Professor em regime de contrato quatro anos" → cargo "Professor"; o resto fica por baixo, como a pessoa escreveu
  const r = e.cargo.match(/^(.{3,}?)\s((?:em regime de|durante|por um per[ií]odo de)\s.+)$/i);
  if (r) { e.cargo = r[1]; e.tarefas.push(maiuscula(r[2])); }
}

/** "G E S T O R A" (título com letras espaçadas, comum em CVs do Canva/Word): não é nome nem frase. */
function letrasEspacadas(l) {
  const t = l.trim();
  if (/^(?:\p{L}\s){3,}\p{L}$/u.test(t)) return true;
  const p = t.split(/\s+/);
  return p.length >= 5 && t === t.toUpperCase() && /\p{L}/u.test(t) && p.every((x) => x.length <= 3 || x === '·')
    && p.filter((x) => x.length === 1).length >= p.length * 0.55;
}
/** "E M P R E G A D O D E M E S A · AT E N D I M E N T O" → "EMPREGADO DE MESA · ATENDIMENTO" (quando o cargo é conhecido). */
function juntarEspacadas(l) {
  return l.split(/\s*·\s*/).map((seg) => {
    const junto = seg.replace(/\s/g, '');
    const conhecido = cargosConhecidos().get(semAcentos(junto));
    return conhecido ? conhecido.toUpperCase() : junto;
  }).join(' · ');
}

/** "EC Edson Carlos Nhampossa" → "Edson Carlos Nhampossa" (as iniciais do círculo da foto não fazem parte do nome). */
function semIniciais(nome) {
  const p = String(nome).trim().split(/\s+/);
  if (p.length < 3 || !/^\p{Lu}{1,3}$/u.test(p[0])) return nome;
  const iniciais = p.slice(1).map((x) => x[0].toUpperCase()).join('');
  return [...p[0]].every((c) => iniciais.includes(c)) ? p.slice(1).join(' ') : nome;
}

/** "Maputo, Moçambique" / "Luanda - Angola": a morada, não um título. */
function ehMorada(l) {
  return /[,\-–]\s*(mo[cç]ambique|angola)\s*$/i.test(l) || /^(mo[cç]ambique|angola)$/i.test(l.trim());
}

const NAO_NOME = /\b(microsoft|excel|word|office|powerpoint|internet|windows|gest[aã]o|atendimento|trabalho|equipa|lideran[cç]a|comunica[cç][aã]o|contabilidade|vendas|marketing|curriculum|curr[ií]culo|vitae)\b/i;
/**
 * Nome fora do topo (CVs de 2 colunas: a barra lateral é lida primeiro).
 * Procura primeiro uma linha TODA EM MAIÚSCULAS com 2 a 5 palavras só de letras (é como os nomes
 * aparecem nos modelos), depois uma linha "Nome Apelido" — sempre fora das listas de competências,
 * línguas e cursos. Só devolve texto que está no CV (nunca inventa).
 */
function nomeNoMeio(linhas, blocos) {
  const fora = new Set([...(blocos.competencias || []), ...(blocos.cursos || [])]);
  const lingua = new RegExp(`\\b(${LINGUAS.map(semAcentos).join('|')})\\b`);
  const pode = (l) => {
    if (!l || fora.has(l) || seccaoDe(l) || BALA.test(l) || letrasEspacadas(l)) return false;
    if (!/^[\p{L}' .-]{5,60}$/u.test(l)) return false;
    const p = l.trim().split(/\s+/);
    return p.length >= 2 && p.length <= 5 && p.every((x) => x.length > 1) && !NAO_NOME.test(semAcentos(l)) && !lingua.test(semAcentos(l));
  };
  const k = linhas.findIndex((l) => pode(l) && l === l.toUpperCase() && /\p{Lu}/u.test(l));
  if (k >= 0) {
    const seg = linhas[k + 1] || '';
    const apelido = /^\p{Lu}[\p{Lu}'-]{2,}$/u.test(seg) && !seccaoDe(seg) && !NAO_NOME.test(semAcentos(seg)) && !cargosConhecidos().has(semAcentos(seg)) && !linhas.espacadas?.has(seg) && linhas[k].split(/\s+/).length <= 3;
    return apelido ? `${linhas[k]} ${seg}` : linhas[k];
  }
  const ligacao = /^(de|da|do|das|dos|e)$/i;
  return linhas.find((l) => pode(l) && l.trim().split(/\s+/).every((x) => ligacao.test(x) || /^\p{Lu}\p{Ll}/u.test(x)));
}

/** Parte "Word, Excel; Internet" pelas vírgulas, mas não dentro de parênteses ("Informática (Word, Excel)"). */
function partirLista(t) {
  const partes = [];
  let atual = '';
  let nivel = 0;
  for (const c of t) {
    if (c === '(') nivel++;
    if (c === ')') nivel = Math.max(0, nivel - 1);
    if (!nivel && /[,;•·]/.test(c)) { partes.push(atual); atual = ''; continue; }
    atual += c;
  }
  partes.push(atual);
  return partes.flatMap((x) => x.split(/\s-\s/));
}

// ---------------------------------------------------------------- texto de um PDF, pela posição
/**
 * Texto de uma página de PDF (itens do pdf.js), pela POSIÇÃO de cada pedaço e não pela ordem em que o
 * programa que fez o PDF os guardou (há programas que escrevem as tarefas no fim de tudo).
 *  - CV com barra lateral (duas colunas independentes): lê a coluna da esquerda de cima a baixo e
 *    depois a da direita;
 *  - tabelas e Europass (as linhas da esquerda e da direita estão alinhadas): lê linha a linha;
 *  - na mesma linha, partes afastadas (colunas de uma tabela, datas à esquerda) ficam separadas por " | ".
 */
export function textoDoPdf(itens, largura = 595) {
  // carateres "de uso privado" (U+E000–U+F8FF): símbolos próprios da letra do PDF (ícones, parênteses
  // desenhados à parte…) que não significam nada fora dele — saem.
  const its = (itens || []).map((it) => ({ ...it, str: String(it.str || '').replace(/[\uE000-\uF8FF]/g, '') })).filter((it) => it.str.trim()).map((it) => ({
    s: it.str, x: it.transform?.[4] ?? 0, y: it.transform?.[5] ?? 0, w: it.width || 0, h: Math.abs(it.transform?.[3] || it.height || 10),
  }));
  const col = dividirColunas(its, largura);
  const linhas = col ? [...linhasPorPosicao(col.esq), ...linhasPorPosicao(col.dir)] : linhasPorPosicao(its);
  return nomePrimeiro(linhas).map((l) => l.t).join('\n');
}

/**
 * O nome é a letra MAIOR do CV. Nos modelos com barra lateral, a barra é lida primeiro e o nome (na
 * coluna da direita) ficava no meio do texto — e a última linha da barra (ex.: o nome de uma escola)
 * passava por nome. Aqui o nome (1 a 3 linhas seguidas com a letra maior, só letras) passa para o
 * início, numa só linha, com o título logo a seguir (se estiver colado por baixo). Só muda de sítio.
 */
function nomePrimeiro(linhas) {
  if (linhas.length < 6) return linhas;
  const alturas = linhas.map((l) => l.h).sort((a, b) => a - b);
  const mediana = alturas[Math.floor(alturas.length / 2)];
  const maior = alturas.at(-1);
  if (maior < mediana * 1.8) return linhas;
  const k = linhas.findIndex((l) => l.h >= maior * 0.9);
  let fim = k;
  while (fim + 1 < linhas.length && fim - k < 2 && linhas[fim + 1].h >= maior * 0.9) fim++;
  const grupo = linhas.slice(k, fim + 1);
  const nome = semIniciais(grupo.map((l) => l.t).join(' '));
  const palavras = nome.split(/\s+/).length;
  if (!/^[\p{L}' .-]+$/u.test(nome) || palavras < 2 || palavras > 6) return linhas;
  // o título (cargo) logo por baixo do nome, mais pequeno mas maior do que o texto normal ou colado
  const seg = linhas[fim + 1];
  const titulo = seg && seg.h < maior * 0.9 && Math.abs(grupo.at(-1).y - seg.y) < maior * 2.2 && /^[\p{L}' .,&/-]{3,60}$/u.test(seg.t) && !seccaoDe(seg.t) && !ehMorada(seg.t) ? [seg] : [];
  if (k === 0 && grupo.length === 1) return linhas;
  const resto = linhas.filter((l, i) => (i < k || i > fim) && !titulo.includes(l));
  return [{ t: nome, h: maior, y: grupo[0].y }, ...titulo, ...resto];
}

function dividirColunas(its, L) {
  let melhor = null;
  for (let f = 0.2; f <= 0.72; f += 0.01) {
    const x = L * f;
    const esq = []; const dir = []; let cruzam = 0;
    for (const i of its) {
      if (i.x + i.w <= x + 1) esq.push(i);
      else if (i.x >= x - 1) dir.push(i);
      else { cruzam++; (i.x + i.w / 2 < x ? esq : dir).push(i); }
    }
    if (esq.length < 6 || dir.length < 6 || cruzam > 3) continue;
    // linhas alinhadas dos dois lados (tabelas, Europass, datas à esquerda) não são colunas independentes
    const ys = dir.map((i) => i.y);
    const alinhadas = esq.filter((i) => ys.some((y) => Math.abs(y - i.y) < 1.5)).length / esq.length;
    if (alinhadas > 0.45) continue;
    const nota = Math.min(esq.length, dir.length) - cruzam * 5;
    if (!melhor || nota > melhor.nota) melhor = { nota, esq, dir };
  }
  return melhor;
}

/** Junta pedaços em linhas: de cima para baixo e, na mesma linha, da esquerda para a direita. */
function linhasPorPosicao(its) {
  const ordem = [...its].sort((a, b) => (Math.abs(b.y - a.y) > Math.min(a.h, b.h) * 0.45 ? b.y - a.y : a.x - b.x));
  const linhas = [];
  let atual = null;
  for (const i of ordem) {
    if (!atual || Math.abs(atual.y - i.y) > Math.min(atual.h, i.h) * 0.45) {
      atual = { y: i.y, h: i.h, partes: [i] };
      linhas.push(atual);
    } else atual.partes.push(i);
  }
  return linhas.map((l) => {
    const partes = l.partes.sort((a, b) => a.x - b.x);
    let t = '';
    let fim = null;
    for (const p of partes) {
      if (fim !== null) {
        const gap = p.x - fim;
        if (gap > Math.max(8, p.h * 1.2)) t = `${t.trimEnd()} | `;
        else if (gap > p.h * 0.12 && !/\s$/.test(t) && !/^\s/.test(p.s)) t += ' ';
      }
      t += p.s;
      fim = p.x + p.w;
    }
    return { t: t.replace(/\s+/g, ' ').trim(), h: Math.max(...partes.map((p) => p.h)), y: l.y };
  });
}

// ---------------------------------------------------------------- preparação do texto
const LIGACAO_FINAL = /\s(e|de|da|do|das|dos|em|na|no|nas|nos|para|com|a|o|ao|à)$/i;
/**
 * Arruma as linhas antes de ler (só muda a FORMA, nunca o conteúdo):
 *  - "Rótulo: | valor" (tabelas) → "Rótulo: valor";
 *  - "SECÇÃO | conteúdo" (Europass) → título numa linha e conteúdo na seguinte;
 *  - títulos partidos em 2 linhas ("EXPERIÊNCIA" / "PROFISSIONAL") → um só;
 *  - letras espaçadas ("P A U L O") → "PAULO"; 2 linhas assim no início = nome e apelido;
 *  - linhas cortadas a meio ("Contabilidade e" / "Auditoria") → juntas.
 */
function prepararLinhas(texto) {
  const brutas = texto.split('\n').map(limpar);
  const saida = [];
  saida.espacadas = new Set(); // linhas que vieram de letras espaçadas (títulos): nunca são apelidos
  let espacadasNoInicio = 0;
  let nomeJunto = false;
  for (let i = 0; i < brutas.length; i++) {
    let l = brutas[i];
    if (!l) { saida.push(l); continue; }
    // e-mail partido em duas linhas ("nome051" / "@gmail.com")
    if (/^@[\w.-]+\.[a-z]{2,}$/i.test(l) && saida.length && /[\w.+-]$/.test(saida[saida.length - 1])) {
      saida[saida.length - 1] += l;
      continue;
    }
    if (letrasEspacadas(l) || /^(?:\p{L}\s){2,}\p{L}$/u.test(l)) {
      const palavra = juntarEspacadas(l);
      if (saida.filter(Boolean).length === espacadasNoInicio) espacadasNoInicio++;
      if (!nomeJunto && espacadasNoInicio === 2 && saida.filter(Boolean).length === 1) { const k = saida.findIndex(Boolean); saida[k] = `${saida[k]} ${palavra}`; nomeJunto = true; continue; }
      saida.push(palavra);
      saida.espacadas.add(palavra);
      continue;
    }
    // datas à esquerda partidas em 2 linhas ("2023 – | Programador" / "2025") → "2023 – 2025 | Programador"
    const dataCortada = l.match(/^((?:\d{1,2}[/.-])?(?:19|20)\d{2})\s*[–—-]\s*\|\s*(.+)$/);
    const fimData = brutas[i + 1]?.match(/^((?:\d{1,2}[/.-])?(?:19|20)\d{2}|atual|actual|presente|hoje)(?:\s*\|\s*(.+))?$/i);
    if (dataCortada && fimData) {
      saida.push(`${dataCortada[1]} – ${fimData[1]} | ${dataCortada[2]}`);
      if (fimData[2]) brutas[i + 1] = fimData[2]; else i++; // "2025 | Negócio próprio": a empresa fica na linha seguinte
      continue;
    }
    // título partido numa coluna estreita com a data à direita: "Curso Técnico Médio | 2021" / "de Economia"
    // ou "Curso Técnico Médio de | 2021" / "Economia" → "Curso Técnico Médio de Economia | 2021"
    const comData = l.match(/^(.+?)\s*\|\s*((?:\d{1,2}[/.-])?(?:19|20)\d{2}(?:\s*[–—-]\s*(?:(?:\d{1,2}[/.-])?(?:19|20)\d{2}|atual|actual|presente))?)$/i);
    const cont = brutas[i + 1];
    if (comData && cont && !cont.includes('|') && !periodoDe(cont) && !seccaoDe(cont) && !BALA.test(cont) && cont.split(/\s+/).length <= 5
      && (/^(de|da|do|das|dos|em|e)\s/.test(cont) || LIGACAO_FINAL.test(comData[1]))) {
      saida.push(`${comData[1]} ${cont} | ${comData[2]}`);
      i++;
      continue;
    }
    // "Inglês" / "(Intermédio)." → "Inglês (Intermédio)."
    if (/^\(\p{L}[\p{L} ]{1,28}\)[.,;]?$/u.test(l) && saida.length && saida[saida.length - 1] && !seccaoDe(saida[saida.length - 1])) { saida[saida.length - 1] += ` ${l}`; continue; }
    if (/\s\|\s/.test(l)) {
      const celulas = l.split(/\s*\|\s*/).filter(Boolean);
      // "COMPETÊNCIAS TÉCNICAS | COMPETÊNCIAS COMPORTAMENTAIS": cabeçalho de uma tabela, não é uma competência
      if (celulas.length > 1 && celulas.every((c) => seccaoDe(c) && seccaoDe(c) === seccaoDe(celulas[0]))) { saida.push(celulas[0]); continue; }
      if (celulas.length > 1 && /:$/.test(celulas[0])) l = `${celulas[0]} ${celulas.slice(1).join(' | ')}`;
      else if (celulas.length > 1 && seccaoDe(celulas[0])) { saida.push(celulas[0]); l = celulas.slice(1).join(' | '); }
    }
    const anterior = saida[saida.length - 1];
    if (anterior && seccaoDe(anterior) && l === l.toUpperCase() && l.split(/\s+/).length <= 2 && seccaoDe(`${anterior} ${l}`) === seccaoDe(anterior)) continue;
    // ("Supervisor | Centro de Investigação sobre Governação e" / "Desenvolvimento | 2010": junta-se mesmo com a data)
    if (anterior && !seccaoDe(anterior) && (!periodoDe(l) || / \| /.test(anterior)) && !seccaoDe(l) && LIGACAO_FINAL.test(anterior)) {
      saida[saida.length - 1] = `${anterior} ${l}`;
      continue;
    }
    saida.push(l);
  }
  return saida;
}

// ---------------------------------------------------------------- experiência a partir das datas
const RE_EMPRESA = /\b(lda|s\.?a\.?r?\.?l?|e\.?p\.?|limitada|hospital|banco|escola|universidade|instituto|hotel|empresa|supermercado|cl[ií]nica|centro|loja|minist[eé]rio|direc[cç][aã]o|grupo|mo[cç]ambique|angola|ong|associa[cç][aã]o|farm[aá]cia|restaurante|companhia|servi[cç]os)\b/i;
const COLUNAS = {
  periodo: /^(per[ií]odo|datas?|anos?|dura[cç][aã]o|de\s*[-–]\s*at[eé])$/i,
  empresa: /^(institui[cç][aã]o|empresa|entidade|empregador|local( de trabalho)?|organiza[cç][aã]o)$/i,
  cargo: /^(fun[cç][aã]o|cargo|posi[cç][aã]o|categoria|profiss[aã]o)$/i,
  tarefas: /^(actividades|atividades|tarefas|responsabilidades)$/i,
};
const tipoColuna = (c) => Object.keys(COLUNAS).find((k) => COLUNAS[k].test(c.trim()));
const palavrasMaiusculas = (l) => {
  const p = l.replace(/[^\p{L}\s]/gu, ' ').split(/\s+/).filter((x) => x.length > 3);
  return p.length ? p.filter((x) => /^\p{Lu}/u.test(x)).length / p.length : 0;
};
const separador = /\s(?:[-–—|@])\s/;
function pareceCabecalho(l) {
  if (!l || BALA.test(l) || periodoDe(l) || seccaoDe(l) || comecaPorVerbo(l) || l.split(/\s+/).length > 12) return false;
  return separador.test(l) || palavrasMaiusculas(l) >= 0.6;
}
function pareceEmpresa(l) {
  if (!l || BALA.test(l) || periodoDe(l) || seccaoDe(l) || comecaPorVerbo(l) || l.split(/\s+/).length > 8 || /[.!?]$/.test(l)) return false;
  return RE_EMPRESA.test(semAcentos(l)) || PROPRIO.test(semAcentos(l)) || palavrasMaiusculas(l) >= 0.6;
}
/** Quem trabalhou por conta própria escreve isso no sítio da empresa ("Negócio próprio", "Trabalho por conta própria"). */
const PROPRIO = /\b(negocio proprio|conta propria|empresa propria|trabalho independente|freelanc\w*|autonomo)\b/i;
/** "Escola Secundária Josina Machel Maputo." → "Escola Secundária Josina Machel" (a cidade colada no fim não faz parte do nome). */
function semCidadeFinal(nome) {
  let t = aparar(String(nome || '').replace(/[.;,]+\s*$/, ''));
  for (const c of [...CIDADES_MZ, ...CIDADES_AO]) {
    const m = t.match(new RegExp(`^(.{8,}?\\S)\\s*,?\\s+${c.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}$`, 'i'));
    // "Universidade Pedagógica do Maputo" fica como está (a cidade faz parte do nome)
    if (m && !/\s(?:de|do|da|em)$/i.test(m[1])) { t = m[1]; break; }
  }
  return t;
}
/** "Mcel, Maputo" → "Mcel" (a cidade não faz parte do nome da empresa). */
function semCidade(empresa) {
  const m = empresa.match(/^(.*\S)\s*,\s*([^,]+)$/);
  if (!m) return empresa;
  const fim = semAcentos(m[2]).replace(/[()]/g, '').trim();
  const lugares = [...CIDADES_MZ, ...CIDADES_AO, 'Moçambique', 'Angola'].map(semAcentos);
  return lugares.some((c) => fim === c || fim.startsWith(`${c} `)) ? m[1] : empresa;
}

/**
 * Cada trabalho começa nas suas datas ("2019 – 2021", "01/2020–Presente", "Jan. 2020 – até hoje"):
 * o cargo e a empresa estão na mesma linha das datas, ou logo antes, ou logo depois;
 * o que vem a seguir, até ao próximo trabalho, são as tarefas (mesmo sem bolinhas).
 * Tabelas com cabeçalho ("Período | Instituição | Função") são lidas pela ordem das colunas.
 */
function experienciasPorDatas(linhas) {
  let ordem = null;
  const ancoras = [];
  linhas.forEach((l, i) => {
    const celulas = l.split(/\s*\|\s*/).filter(Boolean);
    if (celulas.length > 1 && celulas.every(tipoColuna)) { ordem = celulas.map(tipoColuna); return; }
    if (periodoDe(l)) ancoras.push(i);
  });
  const usadas = new Set();
  const trabalhos = ancoras.map((a) => {
    const p = periodoDe(linhas[a]);
    const t = { inicio: p.inicio, fim: p.fim, tarefas: [], inicioBloco: a, corpo: a + 1 };
    const celulas = linhas[a].split(/\s*\|\s*/).filter(Boolean);
    if (celulas.length > 1) {
      const semData = celulas.map((c) => (periodoDe(c) ? periodoDe(c).resto : c)).filter(Boolean);
      if (ordem && ordem.length === celulas.length) {
        celulas.forEach((c, k) => {
          if (ordem[k] === 'cargo') t.cargo = c;
          else if (ordem[k] === 'empresa') t.empresa = c;
          else if (ordem[k] === 'tarefas') t.tarefas.push(c);
        });
      } else {
        partirCargoEmpresa(t, semData[0] || '');
        if (semData[1]) t.empresa = t.empresa || semData[1];
      }
    } else if (p.resto) {
      // "Ajudante de loja" / "Loja Conecta · Jan/2017 – Dez/2019": o cargo está na linha de cima e a empresa ao lado das datas
      const antes = linhas[a - 1];
      const soNome = !/\s(?:[-–—|@]|na|no|em)\s|,/i.test(p.resto);
      const cargoEmCima = a > 0 && !usadas.has(a - 1) && antes && !periodoDe(antes) && !seccaoDe(antes) && !BALA.test(antes)
        && !comecaPorVerbo(antes) && !/[.;:!?]$/.test(antes) && antes.split(/\s+/).length <= 6 && /^\p{Lu}/u.test(antes);
      if (soNome && cargoEmCima) { t.cargo = limpar(antes); t.empresa = p.resto; t.inicioBloco = a - 1; }
      else partirCargoEmpresa(t, p.resto);
    } else {
      const antes = linhas[a - 1];
      const depois = linhas[a + 1];
      if (a > 0 && !usadas.has(a - 1) && !periodoDe(antes) && pareceCabecalho(antes)) { partirCargoEmpresa(t, antes); t.inicioBloco = a - 1; }
      else if (pareceCabecalho(depois)) { partirCargoEmpresa(t, depois); t.corpo = a + 2; }
    }
    usadas.add(t.inicioBloco);
    return t;
  });
  trabalhos.forEach((t, k) => {
    const fim = k + 1 < trabalhos.length ? trabalhos[k + 1].inicioBloco : linhas.length;
    const curta = (l) => l && !BALA.test(l) && !comecaPorVerbo(l) && !periodoDe(l) && !/[.;:!?]$/.test(l) && l.split(/\s+/).length <= 6;
    // cabeçalhos de trabalhos sem datas (ver abaixo): nunca se juntam à linha seguinte
    const brutas = linhas.slice(t.corpo, fim).filter(Boolean);
    const cab = brutas.map(() => false);
    brutas.forEach((l, i) => {
      if (!i || !/^\p{Lu}/u.test(l) || !curta(l)) return;
      if (separador.test(l) && pareceCabecalho(l)) cab[i] = true;
      else if (pareceEmpresa(brutas[i + 1])) { cab[i] = true; cab[i + 1] = true; }
    });
    // tarefas cortadas a meio numa coluna estreita ("Preparei as declarações fiscais" / "mensais. Fiz…") → juntas
    const corpo = brutas.reduce((acc, l, i) => {
      if (acc.length && !cab[i] && !cab[i - 1] && (/^\p{Ll}/u.test(l) || /,$/.test(acc[acc.length - 1])) && !BALA.test(l) && !/[.;:!?]$/.test(acc[acc.length - 1])) acc[acc.length - 1] += ` ${l}`;
      else acc.push(l);
      return acc;
    }, []);
    // "(2024 – 2025)" / "Operador de caixa" / "Trabalho por conta própria": cargo e, por baixo, a empresa
    if (!t.cargo && !t.empresa && curta(corpo[0]) && pareceEmpresa(corpo[1])) { t.cargo = corpo.shift(); t.empresa = corpo.shift(); }
    if (!t.empresa && pareceEmpresa(corpo[0])) t.empresa = corpo.shift();
    if (!t.cargo && pareceCabecalho(corpo[0])) partirCargoEmpresa(t, corpo.shift());
    // um trabalho SEM datas no meio dos outros ("Recepcionista – Clínica Vida Nova", ou o cargo e a empresa
    // em 2 linhas) começa um trabalho novo — não pode ficar perdido nas tarefas do anterior
    t.seguintes = [];
    let atual = t;
    for (let i = 0; i < corpo.length; i++) {
      const l = corpo[i];
      if (atual.tarefas.length && /^\p{Lu}/u.test(l)) {
        if (curta(l) && separador.test(l) && pareceCabecalho(l)) { atual = { inicio: '', fim: '', tarefas: [] }; partirCargoEmpresa(atual, l); t.seguintes.push(atual); continue; }
        if (curta(l) && pareceEmpresa(corpo[i + 1])) { atual = { inicio: '', fim: '', tarefas: [], cargo: l, empresa: corpo[++i] }; t.seguintes.push(atual); continue; }
      }
      const frases = l.replace(BALA, '').split(/(?<=[.;])\s+(?=\p{Lu})/u);
      for (const f of frases) { const x = limpar(f).replace(/[.;]$/, ''); if (x.length > 2) atual.tarefas.push(x); }
    }
    for (const x of [t, ...t.seguintes]) {
      if (x.empresa) x.empresa = semCidade(x.empresa).replace(/^(?:a\s+|na\s+)?empresa\s+(?=\p{Lu})/u, '');
      x.tarefas = x.tarefas.slice(0, 6);
    }
    delete t.inicioBloco; delete t.corpo;
  });
  return trabalhos.flatMap((t) => { const s = t.seguintes || []; delete t.seguintes; return [t, ...s]; });
}

function capitalizarSeMinusculas(t) {
  return t === t.toLowerCase() ? capitalizarNome(t) : t;
}
function capitalizarNome(t) {
  return limpar(t).split(/\s+/).map((p) => (p.length > 2 ? p.charAt(0).toUpperCase() + p.slice(1).toLowerCase() : p.toLowerCase())).join(' ');
}
function maiuscula(t) {
  const x = limpar(t);
  return x.charAt(0).toUpperCase() + x.slice(1);
}

function partirCargoEmpresa(e, texto) {
  let t = limpar(texto).split(/\s*\|\s*/).filter((c) => !/^\d+\s*(anos?|meses|m[eê]s)$/i.test(c)).join(' | ');
  if (!t.includes('(')) t = t.replace(/\)/g, '');
  t = t.replace(/^[-–—|:,]+|[-–—|:,]+$/g, '').trim();
  if (!t) return;
  const sep = t.match(/\s+(?:[-–—|]|na|no|em|@)\s+|,\s*/i);
  if (sep) {
    const i = t.indexOf(sep[0]);
    if (!e.cargo) e.cargo = limpar(t.slice(0, i));
    if (!e.empresa) e.empresa = limpar(t.slice(i + sep[0].length));
  } else if (!e.cargo) e.cargo = t;
  else if (!e.empresa) e.empresa = t;
}

// ---------------------------------------------------------------- diagnóstico por regras
// Começa por um verbo conjugado? (Atendi, Organizei, Coordenou, Fazia, Cuidava, Fiz…) — e não por um nome
// como "Cuidados", "Administração" ou "Lançamento".
const VERBOS_IRREGULARES = new Set(['fiz', 'fez', 'dei', 'deu', 'fui', 'foi', 'tive', 'teve', 'pus', 'pos', 'trouxe', 'vim', 'veio', 'faco', 'faz', 'dou', 'sou']);
function comecaPorVerbo(t) {
  const p = semAcentos(t).trim().split(/[\s,;:]+/)[0] || '';
  return VERBOS_IRREGULARES.has(p) || /^[a-z]{3,}(ei|ou|avam?|iam?)$/.test(p) || /^[a-z]{3,}[^aeiou]i$/.test(p);
}

/**
 * Diagnóstico grátis, na hora, SEM IA: só verifica factos (o que o CV tem e o que falta).
 * Devolve { nota (0–10), resumo, encontrado[], falta[], melhorar[] }.
 */
export function diagnosticar(texto, R) {
  const encontrado = [];
  const falta = [];
  const melhorar = [];
  let pontos = 10;
  const tira = (n) => { pontos -= n; };

  if (R.nome) encontrado.push(`Nome: ${R.nome}`);
  if (R.telefone) encontrado.push('Telefone'); else { falta.push('Número de telefone'); tira(2); }
  if (R.email) encontrado.push('E-mail'); else { falta.push('E-mail (muitas empresas pedem)'); tira(1); }
  if (R.perfilImportado) encontrado.push('Perfil profissional'); else { falta.push('Perfil profissional (2 ou 3 frases sobre ti)'); tira(1.5); }
  const exps = R.exps || [];
  if (exps.length) encontrado.push(`${exps.length} ${exps.length === 1 ? 'experiência' : 'experiências'} profissional`.replace('experiências profissional', 'experiências profissionais'));
  else { falta.push('Experiência profissional (estágios e biscates também contam)'); tira(1.5); }
  const semDatas = exps.filter((x) => !x.inicio).length;
  if (semDatas) { falta.push(`Datas em ${semDatas} ${semDatas === 1 ? 'experiência' : 'experiências'}`); tira(1); }
  const semTarefas = exps.filter((x) => !x.tarefas?.length).length;
  if (semTarefas) { falta.push(`O que fazias em ${semTarefas} ${semTarefas === 1 ? 'experiência' : 'experiências'}`); tira(1); }
  if (R.nivel) encontrado.push('Formação académica'); else { falta.push('Formação académica'); tira(1); }
  if ((R.competencias || []).length) encontrado.push('Competências'); else { falta.push('Competências'); tira(0.5); }
  if (R.portugues || R.ingles || (R.linguas || []).length) encontrado.push('Idiomas'); else { falta.push('Idiomas'); tira(0.5); }

  const tarefas = exps.flatMap((x) => x.tarefas || []);
  const semVerbo = tarefas.filter((t) => !comecaPorVerbo(t)).length;
  if (tarefas.length && semVerbo / tarefas.length > 0.4) { melhorar.push('Começar cada tarefa com um verbo de ação (ex.: "Atendi", "Organizei", "Coordenei").'); tira(0.5); }
  const longas = tarefas.filter((t) => t.split(/\s+/).length > 30).length;
  if (longas) melhorar.push('Encurtar as frases muito longas nas tarefas.');
  const palavras = String(texto || '').split(/\s+/).filter(Boolean).length;
  if (palavras > 900) { melhorar.push('Condensar: o CV está longo (o ideal é 1 a 2 páginas).'); tira(0.5); }
  if (!R.perfilImportado) melhorar.push('Abrir o CV com um perfil curto que diga quem és e que trabalho procuras.');
  melhorar.push('Usar um modelo moderno e organizado, com secções claras (fazemos isso por ti).');

  const nota = Math.max(2, Math.min(10, Math.round(pontos)));
  const resumo = nota >= 8 ? 'O teu CV tem uma boa base. Com um modelo profissional e alguns ajustes, fica pronto a enviar.'
    : nota >= 5 ? 'O teu CV tem informação útil, mas faltam alguns pontos importantes que os recrutadores procuram.'
      : 'O teu CV precisa de ser completado e organizado para causar boa impressão.';
  return { nota, resumo, encontrado, falta, melhorar: melhorar.slice(0, 4) };
}

/** Quantos formatos de data diferentes o CV usa (ex.: "2019 – 2021", "03/2019", "Março de 2019"). */
function formatosDeData(texto) {
  const t = semAcentos(texto);
  const f = new Set();
  if (/(?<!\d[/.-])\b\d{1,2}[/.-](19|20)\d{2}\b/.test(t)) f.add('mm/aaaa'); // (as datas completas, como a de nascimento, não contam)
  if (/\b(jan|fev|mar|abr|mai|jun|jul|ago|set|out|nov|dez)[a-z]*\.?\s*(de\s*)?(19|20)\d{2}\b/.test(t)) f.add('mes');
  const semMeses = t.replace(/\b(jan|fev|mar|abr|mai|jun|jul|ago|set|out|nov|dez)[a-z]*\.?\s*(de\s*)?(19|20)\d{2}\b/g, 'mes');
  if (/(^|[^/\d.a-z-])(19|20)\d{2}\s*(-|–|—|a|ate)\s*((19|20)\d{2}|atual|actual|presente)/.test(semMeses)) f.add('ano');
  return f.size;
}

/**
 * Análise grátis com nota de 0 a 100, SEM IA. Cada ponto é um facto verificável no CV
 * (tem ou não tem). Com { depois: true } calcula a nota do MESMO conteúdo já organizado num
 * modelo CVCerto: só passam a "certo" os pontos que o modelo resolve de facto (marcados
 * `organiza`) — secções com títulos claros, experiência da mais recente para a mais antiga
 * e datas no mesmo formato. Nada de conteúdo é inventado: o que falta continua a faltar.
 */
export function analisar(texto, R, { depois = false } = {}) {
  const m = R._meta || {};
  const exps = R.exps || [];
  const tarefas = exps.flatMap((x) => x.tarefas || []);
  const comVerbo = tarefas.filter(comecaPorVerbo).length;
  const palavrasPerfil = String(R.perfilImportado || '').split(/\s+/).filter(Boolean).length;
  const n = (k, um, varios) => `${k} ${k === 1 ? um : varios}`;
  const semDatas = exps.filter((x) => !x.inicio).length;
  const semTarefas = exps.filter((x) => !x.tarefas?.length).length;
  const longas = tarefas.filter((t) => t.split(/\s+/).length > 30).length;
  const competencias = (R.competencias || []).length;
  const pontos = [
    // categoria, peso, certo?, texto se certo, texto se falha, o modelo resolve?
    ['contactos', 2, Boolean(R.nome), 'Nome completo', 'Nome completo não encontrado'],
    ['contactos', 3, Boolean(R.telefone), 'Número de telefone', 'Sem número de telefone'],
    ['contactos', 2, Boolean(R.email), 'E-mail', 'Sem e-mail (muitas empresas pedem)'],
    ['contactos', 1, Boolean(R.cidade), 'Cidade onde vives', 'Sem cidade ou morada'],
    ['perfil', 3, Boolean(R.perfilImportado), 'Tem perfil profissional', 'Sem perfil profissional (2 ou 3 frases sobre ti)'],
    palavrasPerfil && ['perfil', 1, palavrasPerfil >= 15 && palavrasPerfil <= 90, 'Perfil com bom tamanho', palavrasPerfil > 90 ? 'Perfil demasiado longo' : 'Perfil muito curto (o ideal são 2 ou 3 frases)'],
    ['experiencia', 4, exps.length > 0, n(exps.length, 'experiência encontrada', 'experiências encontradas'), 'Sem experiência profissional (estágios e biscates também contam)'],
    exps.length > 0 && ['experiencia', 2, !semDatas, 'Todas as experiências têm datas', `Faltam datas em ${n(semDatas, 'experiência', 'experiências')}`],
    exps.length > 0 && ['experiencia', 2, !semTarefas, 'Diz o que fazias em cada trabalho', `Falta o que fazias em ${n(semTarefas, 'experiência', 'experiências')}`],
    exps.length > 1 && ['experiencia', 1, !m.ordemAntiga, 'Da mais recente para a mais antiga', 'Experiência começa pela mais antiga (os recrutadores leem a mais recente primeiro)', true],
    tarefas.length > 0 && ['escrita', 2, comVerbo / tarefas.length >= 0.6, 'Tarefas começam por verbos de ação', `${n(tarefas.length - comVerbo, 'tarefa não começa', 'tarefas não começam')} por um verbo de ação (ex.: "Atendi", "Organizei")`],
    tarefas.length > 0 && ['escrita', 1, !longas, 'Frases curtas e diretas', `${n(longas, 'frase demasiado longa', 'frases demasiado longas')}`],
    ['escrita', 1, (m.palavras || 0) >= 120 && (m.palavras || 0) <= 900, 'Tamanho certo para 1 a 2 páginas', (m.palavras || 0) > 900 ? 'CV demasiado longo (o ideal é 1 a 2 páginas)' : 'CV muito curto: há pouca informação'],
    ['formacao', 3, Boolean(R.nivel), 'Nível de estudos', 'Sem formação académica'],
    ['formacao', 1, Boolean(R.escola), 'Escola ou instituição', 'Falta o nome da escola ou instituição'],
    ['formacao', 1, Boolean(R.anoForm), 'Ano de conclusão', 'Falta o ano de conclusão'],
    ['competencias', 2, competencias >= 3, n(competencias, 'competência', 'competências'), competencias ? `Só ${n(competencias, 'competência', 'competências')} (o ideal são 3 ou mais)` : 'Sem competências'],
    ['competencias', 1, Boolean(R.portugues || R.ingles || (R.linguas || []).length), 'Idiomas', 'Sem idiomas'],
    ['organizacao', 2, (m.seccoes || 0) >= 3, 'Secções com títulos claros', 'Secções sem títulos claros (difícil de ler)', true],
    ['organizacao', 1, (m.formatosData || 0) <= 1, 'Datas sempre no mesmo formato', 'Datas escritas em formatos diferentes', true],
  ];
  const NOMES = { contactos: 'Contactos', perfil: 'Perfil', experiencia: 'Experiência', escrita: 'Escrita', formacao: 'Formação', competencias: 'Competências e idiomas', organizacao: 'Organização' };
  // pontos que não se aplicam (ex.: tamanho do perfil quando não há perfil) ficam de fora: não se penaliza duas vezes
  const itens = pontos.filter(Boolean).map(([cat, peso, ok, txtOk, txtFalha, organiza]) => {
    const certo = ok || (depois && Boolean(organiza));
    return { cat, peso, ok: certo, texto: certo ? txtOk : txtFalha, organiza: Boolean(organiza) };
  });
  const total = itens.reduce((s, x) => s + x.peso, 0);
  const nota = Math.round((100 * itens.filter((x) => x.ok).reduce((s, x) => s + x.peso, 0)) / total);
  const categorias = Object.keys(NOMES).filter((id) => itens.some((x) => x.cat === id)).map((id) => {
    const dela = itens.filter((x) => x.cat === id);
    const p = dela.reduce((s, x) => s + x.peso, 0);
    return { id, nome: NOMES[id], pct: Math.round((100 * dela.filter((x) => x.ok).reduce((s, x) => s + x.peso, 0)) / p), itens: dela };
  });
  const resumo = nota >= 80 ? 'O teu CV tem uma boa base. Num modelo profissional e com alguns ajustes, fica pronto a enviar.'
    : nota >= 55 ? 'O teu CV tem informação útil, mas faltam pontos importantes que os recrutadores procuram.'
      : 'O teu CV precisa de ser completado e organizado para causar boa impressão.';
  return { nota, resumo, verificacoes: itens.length, problemas: itens.filter((x) => !x.ok).length, categorias };
}
