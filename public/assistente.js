// CVCerto — assistente "Criar do zero": uma pergunta por ecrã, com opções.
// Tudo é feito pelo código (sem IA, custo zero). As respostas ficam em R e são
// convertidas num CV por compilarCV(). Nada é inventado: o CV só usa o que o
// cliente escolheu ou escreveu.
import { esc, MODELOS, MODELOS_FIXOS } from './cv.js';
import { ic } from './icones.js';

// ---------------------------------------------------------------- dados
export const AREAS = {
  vendas: {
    nome: 'Vendas e comércio',
    cargos: ['Vendedor(a)', 'Operador(a) de caixa', 'Promotor(a) de vendas', 'Repositor(a)', 'Agente de M-Pesa / e-Mola'],
    tarefas: ['Atendi clientes e esclareci dúvidas sobre produtos', 'Registei vendas e fiz o fecho do caixa', 'Organizei e repus produtos nas prateleiras', 'Controlei o stock e informei as faltas', 'Promovi produtos e campanhas junto dos clientes', 'Recebi pagamentos em dinheiro e por carteira móvel'],
    competencias: ['Atendimento ao cliente', 'Vendas', 'Gestão de caixa', 'Controlo de stock', 'Negociação'],
  },
  administracao: {
    nome: 'Administração e escritório',
    cargos: ['Assistente administrativo(a)', 'Recepcionista', 'Secretário(a)', 'Operador(a) de call center', 'Arquivista'],
    tarefas: ['Atendi o público presencialmente e por telefone', 'Organizei o arquivo físico e digital', 'Redigi cartas, ofícios e outros documentos', 'Fiz a gestão da agenda e a marcação de reuniões', 'Recebi e encaminhei correspondência', 'Registei dados em Excel'],
    competencias: ['Word', 'Excel', 'Gestão de arquivo', 'Atendimento ao público', 'Redação de documentos'],
  },
  financas: {
    nome: 'Contabilidade e finanças',
    cargos: ['Técnico(a) de contabilidade', 'Contabilista', 'Caixa', 'Assistente financeiro(a)'],
    tarefas: ['Lancei documentos contabilísticos', 'Preparei faturas e recibos', 'Fiz reconciliações bancárias', 'Controlei pagamentos a fornecedores', 'Apoiei o fecho mensal de contas', 'Organizei documentos para auditoria'],
    competencias: ['Contabilidade', 'Excel', 'Primavera', 'Faturação', 'Reconciliação bancária'],
  },
  logistica: {
    nome: 'Transportes e armazém',
    cargos: ['Motorista', 'Fiel de armazém', 'Estafeta', 'Ajudante de armazém'],
    tarefas: ['Fiz entregas de mercadoria a clientes', 'Verifiquei o estado da viatura antes das viagens', 'Carreguei e descarreguei mercadoria', 'Registei entradas e saídas do armazém', 'Fiz inventários de stock', 'Planeei rotas de entrega'],
    competencias: ['Condução defensiva', 'Gestão de armazém', 'Inventários', 'Conhecimento de rotas'],
  },
  tecnico: {
    nome: 'Técnico e construção',
    cargos: ['Electricista', 'Mecânico(a)', 'Pedreiro', 'Canalizador', 'Serralheiro', 'Técnico(a) de frio'],
    tarefas: ['Fiz instalações e reparações', 'Fiz manutenção preventiva de equipamentos', 'Identifiquei avarias e propus soluções', 'Li e interpretei desenhos técnicos', 'Cumpri as regras de segurança no trabalho', 'Orientei ajudantes em obra'],
    competencias: ['Manutenção', 'Reparação de avarias', 'Leitura de desenhos técnicos', 'Segurança no trabalho', 'Uso de ferramentas'],
  },
  hotelaria: {
    nome: 'Hotelaria, restauração e serviços',
    cargos: ['Empregado(a) de mesa', 'Cozinheiro(a)', 'Ajudante de cozinha', 'Empregado(a) de limpeza', 'Segurança', 'Barman'],
    tarefas: ['Atendi clientes e registei pedidos', 'Preparei refeições seguindo as regras de higiene', 'Mantive o espaço limpo e organizado', 'Controlei os produtos e o stock da cozinha', 'Recebi pagamentos', 'Garanti a segurança das instalações'],
    competencias: ['Atendimento ao cliente', 'Higiene e segurança alimentar', 'Trabalho sob pressão', 'Limpeza e organização'],
  },
  educacao_saude: {
    nome: 'Educação e saúde',
    cargos: ['Professor(a)', 'Explicador(a)', 'Enfermeiro(a)', 'Agente de saúde', 'Cuidador(a)'],
    tarefas: ['Preparei e dei aulas', 'Avaliei e acompanhei o progresso dos alunos', 'Prestei cuidados de saúde a pacientes', 'Registei a informação dos pacientes', 'Fiz sessões de sensibilização na comunidade', 'Comuniquei com famílias e encarregados de educação'],
    competencias: ['Comunicação', 'Planificação de aulas', 'Primeiros socorros', 'Trabalho comunitário'],
  },
  informatica: {
    nome: 'Informática e digital',
    cargos: ['Técnico(a) de informática', 'Programador(a)', 'Designer gráfico', 'Gestor(a) de redes sociais'],
    tarefas: ['Dei apoio técnico a utilizadores', 'Instalei e configurei computadores e impressoras', 'Fiz a manutenção de redes', 'Criei conteúdos e artes gráficas', 'Geri páginas de redes sociais', 'Desenvolvi sites ou aplicações'],
    competencias: ['Suporte técnico', 'Redes', 'Pacote Office', 'Design gráfico', 'Redes sociais'],
  },
};

const COMPETENCIAS_GERAIS = ['Word', 'Excel', 'Internet e e-mail', 'Trabalho em equipa', 'Atendimento ao público'];
const FORTES = ['Pontualidade', 'Organização', 'Trabalho em equipa', 'Boa comunicação', 'Responsabilidade', 'Vontade de aprender', 'Honestidade', 'Liderança'];
export const CIDADES_MZ = ['Maputo', 'Matola', 'Beira', 'Nampula', 'Quelimane', 'Tete', 'Chimoio', 'Pemba', 'Xai-Xai', 'Inhambane', 'Lichinga', 'Nacala'];
export const CIDADES_AO = ['Luanda', 'Benguela', 'Lobito', 'Huambo', 'Lubango', 'Cabinda', 'Malanje', 'Namibe', 'Soyo', 'Uíge', 'Saurimo', 'Kuito'];
const LINGUAS_MZ = ['Changana', 'Ronga', 'Macua', 'Sena', 'Ndau', 'Chuwabo', 'Xitsua', 'Chope', 'Bitonga', 'Nhungue', 'Yao', 'Maconde'];
const LINGUAS_AO = ['Kimbundu', 'Umbundu', 'Kikongo', 'Tchokwe', 'Kwanyama', 'Nhaneca', 'Lingala'];
const LINGUAS_ESTRANGEIRAS = ['Francês', 'Espanhol'];

// País do cliente (vem do IP, pela Vercel). Moçambique é o mercado principal e o padrão.
let PAIS = 'MZ';
export function definirPais(p) {
  PAIS = p === 'AO' ? 'AO' : 'MZ';
}
const paisDe = (R) => (R?.pais === 'AO' || R?.pais === 'MZ' ? R.pais : PAIS);
const EXEMPLO_TEL = { MZ: '84 123 4567', AO: '923 456 789' };
const CURSOS = ['Curso de Informática na Óptica do Utilizador', 'Curso de Excel', 'Curso de Inglês', 'Curso de Primeiros Socorros', 'Curso de Contabilidade', 'Curso de Atendimento ao Cliente', 'Curso de Empreendedorismo'];
// Para quem ainda não trabalhou: atividades reais que mostram responsabilidade (a pessoa só escolhe o que fez).
// A pergunta e as opções dependem do que já respondeu: se ainda estuda e que nível de estudos tem.
const ATIVIDADES_GERAIS = ['Voluntariado em ações comunitárias', 'Apoio no negócio da família', 'Grupo de jovens ou coro da igreja', 'Desporto de equipa'];
const ATIVIDADES_ESCOLA = ['Projetos escolares', 'Associação de estudantes', 'Explicações a colegas'];
const ATIVIDADES_SUPERIOR = ['Projetos académicos', 'Associação de estudantes', 'Explicações a colegas'];
const NIVEIS_SUPERIORES = ['Bacharelato', 'Licenciatura', 'Mestrado', 'Doutoramento'];
const aEstudar = (R) => R.anoForm === 'Ainda estou a estudar';
/** Opções de atividades: quem estuda vê primeiro as dos estudos; o ensino superior vê "Projetos académicos". */
export function opcoesAtividades(R) {
  const estudos = NIVEIS_SUPERIORES.includes(R.nivel) ? ATIVIDADES_SUPERIOR : R.nivel ? ATIVIDADES_ESCOLA : [];
  return aEstudar(R) ? [...estudos, ...ATIVIDADES_GERAIS] : [...ATIVIDADES_GERAIS, ...estudos];
}
const DISPONIBILIDADE = ['Imediata', 'Trabalhar por turnos', 'Trabalhar aos fins de semana', 'Fazer deslocações'];
const SUGESTOES_CURSO = ['Gestão', 'Contabilidade', 'Informática', 'Administração Pública', 'Direito', 'Economia', 'Enfermagem', 'Engenharia Civil', 'Electricidade', 'Mecânica', 'Recursos Humanos', 'Ensino Básico'];

export const NIVEIS = {
  '7.ª classe': { texto: () => '7.ª classe', artigo: 'a' },
  '10.ª classe': { texto: () => '10.ª classe', artigo: 'a' },
  '12.ª classe': { texto: (c) => `12.ª classe${c ? ` (${c})` : ''}`, artigo: 'a', seccao: true },
  'Curso técnico básico': { texto: (c) => `Curso Técnico Básico${c ? ` de ${c}` : ''}`, artigo: 'o', curso: true },
  'Curso técnico médio': { texto: (c) => `Curso Técnico Médio${c ? ` de ${c}` : ''}`, artigo: 'o', curso: true },
  'Bacharelato': { texto: (c) => `Bacharelato${c ? ` em ${c}` : ''}`, artigo: 'o', curso: true },
  'Licenciatura': { texto: (c) => `Licenciatura${c ? ` em ${c}` : ''}`, artigo: 'a', curso: true },
  'Mestrado': { texto: (c) => `Mestrado${c ? ` em ${c}` : ''}`, artigo: 'o', curso: true },
};

const ANO_ATUAL = new Date().getFullYear();
const anos = (desde = ANO_ATUAL - 11) => Array.from({ length: Math.max(1, ANO_ATUAL - desde + 1) }, (_, i) => String(ANO_ATUAL - i));

/** "Vendedor(a)" → "Vendedor" ou "Vendedora", conforme o género escolhido. */
export function noGenero(texto, genero) {
  const f = genero === 'Feminino';
  return String(texto)
    .replace(/(\p{L}*?)o\(a\)/gu, (_, base) => base + (f ? 'a' : 'o'))
    .replace(/(\p{L}+)\(a\)/gu, (_, base) => base + (f ? 'a' : ''));
}

function areaDoCargo(cargo, R) {
  for (const [k, a] of Object.entries(AREAS)) {
    if (a.cargos.some((c) => noGenero(c, R.genero) === cargo)) return k;
  }
  return R.area in AREAS ? R.area : null;
}

/** Modelo de CV recomendado: o ATS Moderno para quem quer sobretudo passar nos sistemas automáticos; senão, o da área. */
export function modeloRecomendado(R) {
  return R?.foco === 'ats' ? 'atsmoderno' : modeloDaArea(R);
}

/** Modelo de CV que combina com a área profissional escolhida. */
function modeloDaArea(R) {
  // modelos validados da Curriculum Certo, cada um para a área indicada pelo dono
  const mapa = { administracao: 'petroleo', financas: 'azul', vendas: 'terracota', hotelaria: 'terracota', educacao_saude: 'ardosia', logistica: 'telha', tecnico: 'telha', informatica: 'verdeagua' };
  return mapa[R?.area] || 'azul';
}

/**
 * Os estilos que o cliente vê para escolher: 8 (pedido do dono, dez. 2026), conforme a resposta a
 * "O que é mais importante para ti no CV?" (R.foco):
 *  - recrutadores: 8 com design (sem ATS): recomendado da área · Azul Executivo · os da área · os gerais;
 *  - ats: os 3 ATS primeiro (ATS Moderno recomendado) + 5 com design (também levam texto real no PDF);
 *  - ambos (e quem não respondeu): 6 com design + ATS Moderno + ATS Clássico.
 * O Azul Executivo (MODELOS_FIXOS em cv.js) está sempre entre os com design.
 */
const PREFERENCIA_POR_AREA = {
  // azul = Azul Executivo · petroleo = Petróleo e Cobre · ardosia = Ardósia com Oval · terracota = Terracota
  // carvao = Carvão com Círculo · telha = Telha e Linho · verdeagua = Círculo Verde-Água
  administracao: ['petroleo', 'carvao', 'executivo', 'terracota'],
  financas: ['carvao', 'petroleo', 'executivo', 'classico'],
  vendas: ['terracota', 'verdeagua', 'moderno', 'petroleo'],
  hotelaria: ['terracota', 'verdeagua', 'moderno', 'petroleo'],
  educacao_saude: ['ardosia', 'carvao', 'classico', 'petroleo'],
  logistica: ['telha', 'moderno', 'terracota', 'executivo'],
  tecnico: ['telha', 'moderno', 'executivo', 'terracota'],
  informatica: ['verdeagua', 'minimalista', 'moderno', 'carvao'],
};
const PREFERENCIA_GERAL = ['carvao', 'petroleo', 'terracota', 'verdeagua', 'telha', 'ardosia', 'moderno', 'executivo', 'elegante', 'minimalista', 'classico'];
export const MAX_ESTILOS = 8;
/** Pedido do dono (Clarity): logo no início, pedir detalhes. Sem prometer IA: as tarefas escolhem-se e já
 *  vêm escritas de forma profissional (a IA só aparece com IA_ATIVA). */
export const AVISO_DETALHES = 'Quanto mais detalhes deres, melhor fica o teu CV. Em cada trabalho, marca todas as tarefas que fazias: as frases já estão escritas de forma profissional.';
export function modelosParaEscolher(R) {
  const existe = (id) => MODELOS.some((m) => m.id === id);
  const ehAts = (id) => MODELOS.some((m) => m.id === id && m.ats);
  const fixos = MODELOS_FIXOS.filter(existe);
  // com design: o recomendado da área, o(s) fixo(s), os preferidos da área e depois os gerais
  const design = [...new Set([modeloDaArea(R), ...fixos.filter((id) => !ehAts(id)), ...(PREFERENCIA_POR_AREA[R?.area] || []), ...PREFERENCIA_GERAL, ...MODELOS.map((m) => m.id)])]
    .filter((id) => existe(id) && !ehAts(id));
  // ATS: o fixo (ATS Moderno) primeiro, depois os outros pela ordem de MODELOS
  const ats = [...new Set([...fixos.filter(ehAts), ...MODELOS.filter((m) => m.ats).map((m) => m.id)])];
  if (R?.foco === 'recrutadores') return design.slice(0, MAX_ESTILOS);
  if (R?.foco === 'ats') return [...ats, ...design].slice(0, MAX_ESTILOS);
  return [...design.slice(0, MAX_ESTILOS - 2), ...ats.slice(0, 2)];
}

/** Frase por cima dos estilos: mostra que o site ouviu o que a pessoa pediu. */
export function fraseEstilos(R) {
  if (R?.foco === 'ats') return 'Os 3 primeiros são os mais seguros para os sistemas automáticos das empresas. Os outros têm mais design e também levam texto que os sistemas conseguem ler.';
  if (R?.foco === 'recrutadores') return 'Escolhemos estes estilos para impressionar quem lê o teu CV.';
  if (R?.foco === 'ambos') return 'Estilos para impressionar quem lê e para passar nos sistemas automáticos das empresas.';
  return 'O primeiro é o recomendado para a tua área.';
}

/** Resumo do que foi montado (para o ecrã de conclusão). */
export function resumoCV(R) {
  const exps = experiencias(R).filter((e) => e.cargo).length;
  const linhas = ['Dados pessoais e contactos'];
  if (R.objetivo) linhas.push(`Objetivo: ${R.objetivo}`);
  linhas.push(exps ? `${exps} ${exps === 1 ? 'experiência profissional' : 'experiências profissionais'}` : 'Perfil para primeiro emprego');
  if (R.nivel) linhas.push('Formação académica');
  const comp = (R.competencias || []).length;
  if (comp) linhas.push(`${comp} ${comp === 1 ? 'competência' : 'competências'}`);
  const idi = (R.portugues ? 1 : 0) + (R.ingles && R.ingles !== 'Não falo' ? 1 : 0) + (R.linguas || []).length;
  if (idi) linhas.push(`${idi} ${idi === 1 ? 'idioma' : 'idiomas'}`);
  const extras = (R.cursos || []).length + (R.carta && R.carta !== 'Não tenho' ? 1 : 0);
  if (extras) linhas.push(`${extras} ${extras === 1 ? 'curso ou extra' : 'cursos e extras'}`);
  const ativ = R.temExp === 'Não' ? (R.atividades || []).length : 0;
  if (ativ) linhas.push(`${ativ} ${ativ === 1 ? 'atividade' : 'atividades'}`);
  const nRefs = referencias(R).length;
  if (nRefs) linhas.push(`${nRefs} ${nRefs === 1 ? 'referência' : 'referências'}`);
  else if (R.temRef === 'Disponíveis mediante solicitação') linhas.push('Referências mediante solicitação');
  return linhas;
}

export function respostasNovas() {
  return { exps: [], competencias: [], fortes: [], linguas: [], cursos: [] };
}

const semAcentos = (t) => String(t || '').normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase().replace(/[^a-z ]+/g, ' ').replace(/\s+/g, ' ').trim();
/** A referência é a própria pessoa? (o mesmo nome, ou o nome dela com/sem o do meio) */
export function mesmoNome(a, b) {
  const x = semAcentos(a).split(' ').filter((p) => p.length > 1);
  const y = semAcentos(b).split(' ').filter((p) => p.length > 1);
  if (!x.length || !y.length) return false;
  if (x.join(' ') === y.join(' ')) return true;
  // primeiro e último nome iguais (ex.: "Maria Cossa" e "Maria João Cossa")
  return x.length >= 2 && y.length >= 2 && x[0] === y[0] && x[x.length - 1] === y[y.length - 1];
}
function contactoProprio(v, R) {
  const d = (t) => String(t || '').replace(/\D/g, '').slice(-9);
  const c = d(v);
  if (c.length === 9 && c === d(R.telefone)) return true;
  return Boolean(R.email) && String(v || '').trim().toLowerCase() === String(R.email).trim().toLowerCase();
}

function ref(R, i) {
  R.refs = R.refs || [];
  while (R.refs.length <= i) R.refs.push({});
  return R.refs[i];
}

function referencias(R) {
  if (R.temRef !== 'Sim, quero indicar') return [];
  const lista = [];
  for (let i = 0; i < 2; i++) {
    const r = (R.refs || [])[i];
    if (!r) break;
    if (r.nome) lista.push(r);
    if (r.mais !== 'Sim') break;
  }
  return lista;
}

function exp(R, i) {
  R.exps = R.exps || [];
  while (R.exps.length <= i) R.exps.push({ tarefas: [] });
  return R.exps[i];
}

/** Experiências que contam: param na primeira com "mais" diferente de "Sim". */
function experiencias(R) {
  if (R.temExp !== 'Sim') return [];
  const lista = [];
  for (let i = 0; i < 4; i++) {
    const e = (R.exps || [])[i];
    if (!e) break;
    lista.push(e);
    if (e.mais !== 'Sim') break;
  }
  return lista;
}

// ---------------------------------------------------------------- perguntas
// tipo: opcoes (escolha única, avança logo) | multi | texto | foto | fim
const P = {
  temCV: {
    tipo: 'opcoes', pergunta: () => 'Já tens um CV feito?',
    ajuda: 'Se já tens, envia-o (PDF ou Word): lemos o teu CV e preenchemos quase tudo por ti. Se não tens, começamos do zero, é rápido.',
    opcoes: () => [{ v: 'Sim', t: 'Sim, já tenho um CV' }, { v: 'Não', t: 'Não, quero começar do zero' }],
    get: (R) => R.temCV, set: (R, v) => { R.temCV = v; },
  },
  foco: {
    tipo: 'opcoes', pergunta: () => 'O que é mais importante para ti no CV?',
    ajuda: 'Muitas empresas já usam programas que leem os CVs antes de uma pessoa. Conforme a tua resposta, mostramos primeiro o estilo mais indicado.',
    opcoes: () => [{ v: 'recrutadores', t: 'Impressionar quem lê o CV' }, { v: 'ats', t: 'Passar nos sistemas automáticos das empresas' }, { v: 'ambos', t: 'As duas coisas' }],
    get: (R) => R.foco, set: (R, v) => { R.foco = v; },
  },
  nome: { tipo: 'texto', pergunta: () => 'Qual é o teu nome completo?', ajuda: 'Escreve como está no teu BI: é o nome que aparece no topo do CV.', ph: 'ex.: Maria João Cossa', obrigatorio: true, get: (R) => R.nome, set: (R, v) => { R.nome = v; } },
  genero: { tipo: 'opcoes', pergunta: () => 'Escrevemos o teu CV no masculino ou no feminino?', ajuda: 'Assim os cargos ficam certos (ex.: Vendedor / Vendedora).', opcoes: () => ['Masculino', 'Feminino'], get: (R) => R.genero, set: (R, v) => { R.genero = v; } },
  area: {
    tipo: 'opcoes', pergunta: () => 'Em que área queres trabalhar?', ajuda: 'Escolhe a que está mais perto. Assim mostramos só as opções que fazem sentido para ti.',
    opcoes: () => [...Object.entries(AREAS).map(([v, a]) => ({ v, t: a.nome })), { v: 'outra', t: 'Outra área' }],
    get: (R) => R.area, set: (R, v) => { R.area = v; },
  },
  objetivo: {
    tipo: 'opcoes', outro: true, pergunta: () => 'Que trabalho procuras?', ajuda: 'Vai aparecer no topo do CV, logo por baixo do teu nome. É a primeira coisa que o recrutador lê.',
    opcoes: (R) => (AREAS[R.area]?.cargos || []).map((c) => noGenero(c, R.genero)),
    get: (R) => R.objetivo, set: (R, v) => { R.objetivo = v; },
  },
  telefone: { tipo: 'texto', input: 'tel', pergunta: () => 'Qual é o teu número de telemóvel?', ajuda: 'É por aqui que as empresas te ligam ou mandam mensagem. Confirma bem os números.', ph: (R) => `ex.: ${EXEMPLO_TEL[paisDe(R)]}`, obrigatorio: true, valida: (v, R) => (v.replace(/\D/g, '').length >= 9 ? '' : `Escreve o número completo (ex.: ${EXEMPLO_TEL[paisDe(R)]}).`), get: (R) => R.telefone, set: (R, v) => { R.telefone = v; R.pais = paisDe(R); } },
  email: { tipo: 'texto', input: 'email', valida: (v) => (/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(v) ? '' : 'Esse e-mail não parece certo. Confirma, ou carrega em “Não tenho e-mail”.'), pergunta: () => 'Qual é o teu e-mail?', ajuda: 'Muitas empresas respondem por e-mail. Se não tens, podes saltar.', ph: 'ex.: nome@gmail.com', saltar: 'Não tenho e-mail', get: (R) => R.email, set: (R, v) => { R.email = v; } },
  cidade: { tipo: 'opcoes', outro: true, pergunta: () => 'Em que cidade vives?', ajuda: 'As empresas preferem candidatos perto do local de trabalho.', opcoes: (R) => (paisDe(R) === 'AO' ? CIDADES_AO : CIDADES_MZ), get: (R) => R.cidade, set: (R, v) => { R.cidade = v; R.pais = paisDe(R); } },
  nivel: {
    tipo: 'opcoes', pergunta: () => 'Qual é o teu nível de estudos mais alto?', ajuda: 'Se ainda estás a estudar, escolhe o nível que estás a fazer.',
    opcoes: () => Object.keys(NIVEIS), outro: true, get: (R) => R.nivel, set: (R, v) => { R.nivel = v; },
  },
  curso: {
    tipo: 'opcoes',
    pergunta: (R) => (NIVEIS[R.nivel]?.seccao ? 'Em que secção fizeste a 12.ª classe?' : 'Qual é o nome do curso?'),
    opcoes: (R) => (NIVEIS[R.nivel]?.seccao ? ['Ciências', 'Letras'] : SUGESTOES_CURSO),
    outro: (R) => !NIVEIS[R.nivel]?.seccao, saltar: 'Saltar',
    get: (R) => R.curso, set: (R, v) => { R.curso = v; },
  },
  escola: { tipo: 'texto', pergunta: () => 'Em que escola ou instituição estudaste?', ph: 'ex.: Escola Secundária da Polana', saltar: 'Saltar', get: (R) => R.escola, set: (R, v) => { R.escola = v; } },
  anoForm: { tipo: 'opcoes', outro: true, pergunta: () => 'Em que ano terminaste?', opcoes: () => ['Ainda estou a estudar', ...anos()], saltar: 'Saltar', get: (R) => R.anoForm, set: (R, v) => { R.anoForm = v; } },
  temExp: { tipo: 'opcoes', pergunta: () => 'Já trabalhaste antes?', ajuda: 'Contam também estágios, biscates e negócio próprio. Se nunca trabalhaste, não faz mal: damos destaque à tua formação e às tuas atividades.', opcoes: () => ['Sim', 'Não'], get: (R) => R.temExp, set: (R, v) => { R.temExp = v; } },
  cargo: {
    tipo: 'opcoes', outro: true,
    pergunta: (R, i) => (i === 0 ? 'Qual foi o teu trabalho mais recente?' : 'Qual foi o trabalho antes desse?'),
    ajuda: 'Escolhe a função ou escreve a tua em “Outro”.',
    opcoes: (R) => {
      const primeiro = AREAS[R.area]?.cargos || [];
      const resto = Object.values(AREAS).flatMap((a) => a.cargos).filter((c) => !primeiro.includes(c));
      return [...primeiro, ...resto].map((c) => noGenero(c, R.genero)).slice(0, 14);
    },
    get: (R, i) => exp(R, i).cargo, set: (R, v, i) => { exp(R, i).cargo = v; },
  },
  empresa: {
    tipo: 'texto', pergunta: (R, i) => `Em que empresa ou local trabalhaste como ${exp(R, i).cargo || 'isso'}?`,
    ph: 'ex.: Supermercado Central', atalhos: ['Negócio próprio', 'Trabalho por conta própria'], saltar: 'Prefiro não dizer',
    get: (R, i) => exp(R, i).empresa, set: (R, v, i) => { exp(R, i).empresa = v; },
  },
  inicio: { tipo: 'opcoes', outro: true, pergunta: () => 'Em que ano começaste?', opcoes: () => anos(ANO_ATUAL - 14), get: (R, i) => exp(R, i).inicio, set: (R, v, i) => { exp(R, i).inicio = v; } },
  periodo: {
    tipo: 'periodo', pergunta: (R, i) => `Quando trabalhaste como ${exp(R, i).cargo || 'nesse trabalho'}?`, ajuda: 'Escolhe o ano em que começaste e o ano em que saíste.',
    get: (R, i) => exp(R, i),
    set: (R, { inicio, fim }, i) => { const e = exp(R, i); e.inicio = inicio; e.atual = fim === 'Atual' ? 'Sim' : 'Não'; e.fim = fim === 'Atual' ? '' : fim; },
  },
  atual: { tipo: 'opcoes', pergunta: () => 'Ainda trabalhas lá?', opcoes: () => ['Sim', 'Não'], get: (R, i) => exp(R, i).atual, set: (R, v, i) => { exp(R, i).atual = v; } },
  fim: {
    tipo: 'opcoes', outro: true, pergunta: () => 'Em que ano saíste?',
    opcoes: (R, i) => anos(Math.max(ANO_ATUAL - 14, Number(exp(R, i).inicio) || 0)),
    get: (R, i) => exp(R, i).fim, set: (R, v, i) => { exp(R, i).fim = v; },
  },
  tarefas: {
    tipo: 'multi', outro: true, max: 5, phOutro: 'Ex.: atendia clientes, organizava o stock e fazia o fecho da caixa', avisoPoucas: true,
    pergunta: () => 'O que fazias nesse trabalho?', ajuda: 'Escolhe só o que fazias mesmo (até 5). É isto que mostra ao recrutador que sabes fazer o trabalho.',
    opcoes: (R, i) => AREAS[areaDoCargo(exp(R, i).cargo, R)]?.tarefas || [],
    get: (R, i) => exp(R, i).tarefas, set: (R, v, i) => { exp(R, i).tarefas = v; },
  },
  mais: { tipo: 'opcoes', pergunta: () => 'Tens outro trabalho para acrescentar?', opcoes: () => ['Sim', 'Não'], get: (R, i) => exp(R, i).mais, set: (R, v, i) => { exp(R, i).mais = v; if (v === 'Sim') exp(R, i + 1); } },
  competencias: {
    tipo: 'multi', outro: true, max: 10, pergunta: () => 'O que sabes fazer bem?', ajuda: 'Escolhe até 10. Os sistemas automáticos das empresas procuram estas palavras no CV.',
    opcoes: (R) => {
      const areas = new Set([R.area, ...experiencias(R).map((e) => areaDoCargo(e.cargo, R))]);
      return [...new Set([...[...areas].flatMap((a) => AREAS[a]?.competencias || []), ...COMPETENCIAS_GERAIS])];
    },
    get: (R) => R.competencias, set: (R, v) => { R.competencias = v; },
  },
  fortes: { tipo: 'multi', max: 3, pergunta: () => 'Quais são os teus 3 pontos fortes?', ajuda: 'Usamo-los para escrever o teu perfil, no início do CV.', opcoes: () => FORTES, get: (R) => R.fortes, set: (R, v) => { R.fortes = v; } },
  portugues: { tipo: 'opcoes', pergunta: () => 'Como é o teu Português?', opcoes: () => ['Nativo', 'Fluente', 'Intermédio', 'Básico'], get: (R) => R.portugues ?? 'Nativo', set: (R, v) => { R.portugues = v; } },
  // Nível de cada língua escolhida em "Falas outras línguas?" (uma pergunta por língua): sem isto o CV fica
  // desigual ("Português — Nativo", "Changana" sem nada).
  nivelLingua: {
    tipo: 'opcoes', pergunta: (R, i) => `Como é o teu ${(R.linguas || [])[i] || 'nível nesta língua'}?`,
    ajuda: 'Pôr o nível de cada língua deixa o CV completo e mostra às empresas com quem consegues comunicar.',
    opcoes: () => ['Nativo', 'Fluente', 'Intermédio', 'Básico'],
    get: (R, i) => R.nivelLinguas?.[(R.linguas || [])[i]], set: (R, v, i) => { const l = (R.linguas || [])[i]; if (l) R.nivelLinguas = { ...(R.nivelLinguas || {}), [l]: v }; },
  },
  ingles: { tipo: 'opcoes', pergunta: () => 'E o teu Inglês?', opcoes: () => ['Não falo', 'Básico', 'Intermédio', 'Avançado', 'Fluente'], get: (R) => R.ingles, set: (R, v) => { R.ingles = v; } },
  linguas: { tipo: 'multi', outro: true, max: 6, pergunta: () => 'Falas outras línguas?', ajuda: 'Escolhe as que falas bem.', saltar: 'Nenhuma', opcoes: (R) => [...(paisDe(R) === 'AO' ? LINGUAS_AO : LINGUAS_MZ), ...LINGUAS_ESTRANGEIRAS], get: (R) => R.linguas, set: (R, v) => { R.linguas = v; } },
  carta: { tipo: 'opcoes', pergunta: () => 'Tens carta de condução?', opcoes: () => ['Não tenho', 'Ligeiros', 'Pesados', 'Motociclos'], get: (R) => R.carta, set: (R, v) => { R.carta = v; } },
  cursos: { tipo: 'multi', outro: true, max: 6, pergunta: () => 'Fizeste algum curso ou formação extra?', ajuda: 'Só os que fizeste mesmo.', saltar: 'Nenhum', opcoes: () => CURSOS, get: (R) => R.cursos, set: (R, v) => { R.cursos = v; } },
  // --- só para quem ainda não trabalhou: conteúdo verdadeiro que fortalece o CV
  atividades: { tipo: 'multi', outro: true, max: 4,
    pergunta: (R) => (aEstudar(R) ? 'Além dos estudos, participas em alguma destas atividades?' : 'Já participaste em alguma destas atividades?'),
    ajuda: (R) => `Mesmo sem ${aEstudar(R) ? 'experiência de trabalho' : 'emprego formal'}, atividades como estas mostram às empresas responsabilidade e iniciativa. Escolhe só o que ${aEstudar(R) ? 'fazes ou já fizeste' : 'fizeste'}.`,
    saltar: 'Nenhuma', opcoes: (R) => opcoesAtividades(R), get: (R) => R.atividades, set: (R, v) => { R.atividades = v; } },
  disponibilidade: { tipo: 'multi', max: 4, pergunta: () => 'Que disponibilidade tens para trabalhar?',
    ajuda: 'As empresas querem saber quando e como podes trabalhar. Fica escrito no teu perfil, no início do CV.',
    saltar: 'Prefiro não pôr', opcoes: () => DISPONIBILIDADE, get: (R) => R.disponibilidade, set: (R, v) => { R.disponibilidade = v; } },
  // --- dados pessoais opcionais (muito pedidos pelos empregadores em Moçambique e Angola)
  nascimento: { tipo: 'texto', pergunta: () => 'Qual é a tua data de nascimento?', ajuda: 'Opcional, mas muitos empregadores pedem.', ph: 'ex.: 12/03/1998', saltar: 'Prefiro não pôr',
    valida: (v) => (/^\d{1,2}[/.-]\d{1,2}[/.-]\d{4}$/.test(v) || /^\d{4}$/.test(v) ? '' : 'Escreve no formato dia/mês/ano (ex.: 12/03/1998).'),
    get: (R) => R.nascimento, set: (R, v) => { R.nascimento = v.replace(/[.-]/g, '/'); } },
  nacionalidade: { tipo: 'opcoes', outro: true, pergunta: () => 'Qual é a tua nacionalidade?', saltar: 'Prefiro não pôr',
    opcoes: (R) => (paisDe(R) === 'AO' ? ['Angolana', 'Moçambicana'] : ['Moçambicana', 'Angolana']),
    // já escolhida pelo país do IP: a pessoa só confirma com um toque (ou muda)
    get: (R) => R.nacionalidade ?? (paisDe(R) === 'AO' ? 'Angolana' : 'Moçambicana'), set: (R, v) => { R.nacionalidade = v; } },
  estadoCivil: { tipo: 'opcoes', pergunta: () => 'Qual é o teu estado civil?', saltar: 'Prefiro não pôr',
    opcoes: (R) => ['Solteiro(a)', 'Casado(a)', 'União de facto', 'Divorciado(a)', 'Viúvo(a)'].map((e) => noGenero(e, R.genero)), get: (R) => R.estadoCivil, set: (R, v) => { R.estadoCivil = v; } },
  bi: { tipo: 'texto', pergunta: () => 'Queres pôr o número do teu BI?', ajuda: 'Só se a vaga o pedir. Se não, salta: é um dado pessoal sensível.', ph: 'ex.: 110100123456A', saltar: 'Não pôr o BI',
    get: (R) => R.bi, set: (R, v) => { R.bi = v.toUpperCase(); } },
  // --- referências
  temRef: { tipo: 'opcoes', pergunta: () => 'Queres indicar referências?', ajuda: 'Pessoas que podem falar bem do teu trabalho (ex.: um antigo chefe ou professor).',
    opcoes: () => ['Sim, quero indicar', 'Disponíveis mediante solicitação', 'Não incluir'], get: (R) => R.temRef, set: (R, v) => { R.temRef = v; } },
  refNome: { tipo: 'texto', pergunta: (R, i) => (i === 0 ? 'Nome da pessoa de referência' : 'Nome da outra pessoa de referência'), ph: 'ex.: Dr. João Machava', obrigatorio: true,
    ajuda: 'Uma pessoa que te conhece no trabalho ou nos estudos (um antigo chefe, um professor, um colega) e que pode falar bem de ti.',
    valida: (v, R) => (mesmoNome(v, R.nome) ? 'A referência tem de ser outra pessoa, não tu. Indica, por exemplo, um antigo chefe ou um professor.' : ''),
    get: (R, i) => ref(R, i).nome, set: (R, v, i) => { ref(R, i).nome = v; } },
  refCargo: { tipo: 'texto', pergunta: (R, i) => `Que cargo tem ${ref(R, i).nome || 'essa pessoa'} e onde trabalha?`, ph: 'ex.: Gerente, Supermercado Central', saltar: 'Saltar',
    get: (R, i) => ref(R, i).cargo, set: (R, v, i) => { ref(R, i).cargo = v; } },
  refContacto: { tipo: 'texto', input: 'tel', valida: (v, R) => (contactoProprio(v, R) ? 'Este é o teu próprio contacto. Escreve o contacto da pessoa de referência.' : ''), pergunta: (R, i) => `Qual é o contacto de ${ref(R, i).nome || 'essa pessoa'}?`, ajuda: 'Telefone ou e-mail. Pede-lhe autorização antes de o pores no CV.', ph: (R) => `ex.: ${EXEMPLO_TEL[paisDe(R)]}`, saltar: 'Saltar',
    get: (R, i) => ref(R, i).contacto, set: (R, v, i) => { ref(R, i).contacto = v; } },
  refMais: { tipo: 'opcoes', pergunta: () => 'Queres acrescentar outra referência?', opcoes: () => ['Sim', 'Não'], get: (R, i) => ref(R, i).mais, set: (R, v, i) => { ref(R, i).mais = v; if (v === 'Sim') ref(R, i + 1); } },
  foto: { tipo: 'foto', pergunta: () => 'Queres pôr uma foto no CV?', ajuda: 'Uma foto de rosto, com fundo claro, fica melhor. É opcional.', saltar: 'Sem foto' },
  final: { tipo: 'fim' },
};

/** Só para testes. */
export const PERGUNTAS = P;

/** Lista de perguntas, que muda conforme as respostas (ex.: só pergunta pela experiência a quem já trabalhou). */
export function sequencia(R) {
  const s = [];
  const add = (id, i) => s.push({ id, i });
  // Começa pelo que é fácil e motivador (o trabalho que procura, quase tudo de tocar);
  // o nome e os contactos só vêm depois, quando a pessoa já viu o CV a ganhar forma.
  // 1.ª pergunta: quem já tem um CV vai enviá-lo (lemos e preenchemos quase tudo). Não aparece a quem já
  // vem de um CV lido, nem a quem já tinha começado as perguntas antes de ela existir.
  if (!(R._import || []).length && (R.temCV || !R.area)) add('temCV');
  ['area', 'genero', 'objetivo'].forEach((id) => add(id));
  add('nivel');
  if (NIVEIS[R.nivel]?.seccao || NIVEIS[R.nivel]?.curso) add('curso');
  ['escola', 'anoForm', 'temExp'].forEach((id) => add(id));
  if (R.temExp === 'Sim') {
    for (let i = 0; i < 4; i++) {
      ['cargo', 'empresa', 'periodo', 'tarefas'].forEach((id) => add(id, i));
      if (i < 3) add('mais', i);
      if ((R.exps || [])[i]?.mais !== 'Sim') break;
    }
  }
  // Dados pessoais só no fim: depois de a pessoa já ter investido tempo, responde-os sem estranhar.
  // (O BI fica só no formulário completo: é um dado sensível e raramente pedido no CV.)
  ['competencias', 'fortes', 'portugues', 'ingles', 'linguas'].forEach((id) => add(id));
  (R.linguas || []).forEach((_, i) => add('nivelLingua', i));
  ['carta', 'cursos'].forEach((id) => add(id));
  if (R.temExp === 'Não') ['atividades', 'disponibilidade'].forEach((id) => add(id));
  ['nome', 'telefone', 'email', 'cidade'].forEach((id) => add(id));
  ['nascimento', 'nacionalidade', 'estadoCivil', 'temRef'].forEach((id) => add(id));
  if (R.temRef === 'Sim, quero indicar') {
    for (let i = 0; i < 2; i++) {
      ['refNome', 'refCargo', 'refContacto'].forEach((id) => add(id, i));
      if (i < 1) add('refMais', i);
      if ((R.refs || [])[i]?.mais !== 'Sim') break;
    }
  }
  // Mesmo antes de mostrar os estilos (pedido do dono): é aqui que a resposta muda o que a pessoa vê.
  // Perguntada a todos, também a quem veio de um CV lido.
  add('foco');
  add('final');
  return s;
}

// ---------------------------------------------------------------- "Melhorar o meu CV": só o que falta
const IDS_EXP = ['cargo', 'empresa', 'periodo', 'tarefas', 'mais'];
/** Grupos do ecrã "Confirma o que encontrámos" (o botão "Corrigir" de cada um percorre só estas perguntas). */
export const GRUPOS = {
  pessoal: { titulo: 'Dados e contactos', ids: ['nome', 'genero', 'telefone', 'email', 'cidade'] },
  objetivo: { titulo: 'Trabalho que procuras', ids: ['area', 'objetivo'] },
  experiencia: { titulo: 'Experiência profissional', ids: ['temExp', ...IDS_EXP] },
  formacao: { titulo: 'Formação académica', ids: ['nivel', 'curso', 'escola', 'anoForm'] },
  competencias: { titulo: 'Competências', ids: ['competencias', 'fortes'] },
  idiomas: { titulo: 'Idiomas', ids: ['portugues', 'ingles', 'linguas', 'nivelLingua'] },
};

/**
 * Perguntas que faltam num CV lido (só o que NÃO está no CV, ligado aos pontos negativos da análise).
 * Devolve { ids: ['email', 'tarefas1', …], expTodas } — com expTodas, todas as perguntas de experiência.
 */
export function calcularFaltam(R) {
  const ids = [];
  if (!R.genero) ids.push('genero'); // para escrever bem os cargos e as frases (masculino / feminino)
  if (!R.area) ids.push('area');
  if (!R.objetivo) ids.push('objetivo');
  for (const k of ['telefone', 'email', 'cidade']) if (!R[k]) ids.push(k);
  (R.linguas || []).forEach((l, i) => { if (!R.nivelLinguas?.[l]) ids.push(`nivelLingua${i}`); });
  if (!R.nivel) ids.push('nivel', 'curso', 'escola', 'anoForm');
  else {
    if (!R.escola) ids.push('escola');
    if (!R.anoForm) ids.push('anoForm');
  }
  const exps = R.temExp === 'Sim' ? experiencias(R) : [];
  let expTodas = false;
  if (!exps.length) { ids.push('temExp'); expTodas = true; }
  else exps.forEach((e, i) => { if (!e.inicio) ids.push(`periodo${i}`); if (!e.tarefas?.length) ids.push(`tarefas${i}`); });
  if (!R.perfilImportado) ids.push('fortes'); // com os pontos fortes (e o resto) escrevemos o perfil
  if ((R.competencias || []).length < 3) ids.push('competencias');
  if (!R.portugues && !R.ingles && !(R.linguas || []).length) ids.push('portugues', 'ingles');
  else if (R._inglesSemNivel && !R.ingles) ids.push('ingles');
  if (!R.foco) ids.push('foco'); // a última, mesmo antes dos estilos
  return { ids, expTodas };
}

/** O problema da análise que cada pergunta resolve (mostrado por cima da pergunta). */
function problemaDe(passo, R) {
  const e = (R.exps || [])[passo.i] || {};
  return {
    genero: 'Para escrever bem o teu CV',
    area: 'Falta o trabalho que procuras', objetivo: 'Falta o trabalho que procuras',
    telefone: 'Sem número de telefone', email: 'Sem e-mail (muitas empresas pedem)', cidade: 'Sem cidade',
    nivel: 'Sem formação académica', curso: 'Sem formação académica', escola: 'Falta o nome da escola', anoForm: 'Falta o ano de conclusão',
    temExp: 'Sem experiência profissional', cargo: 'Sem experiência profissional', empresa: 'Sem experiência profissional', mais: 'Sem experiência profissional',
    periodo: `Faltam as datas deste trabalho${e.empresa ? `: ${e.empresa}` : ''}`,
    tarefas: `Falta o que fazias neste trabalho${e.empresa ? `: ${e.empresa}` : ''}`,
    fortes: 'Sem perfil profissional: escrevemos um com as tuas respostas',
    competencias: 'Poucas competências', portugues: 'Sem idiomas', ingles: R._inglesSemNivel ? 'Falta o teu nível de Inglês' : 'Sem idiomas', linguas: 'Sem idiomas',
    foco: 'Para escolher o estilo certo para ti',
  }[passo.id] || '';
}

// ---------------------------------------------------------------- respostas → CV
const minuscula = (t) => (t && !/^[A-ZÀ-Ý]{2}/.test(t) ? t[0].toLowerCase() + t.slice(1) : t);
function juntar(lista) {
  return lista.length <= 1 ? lista.join('') : `${lista.slice(0, -1).join(', ')} e ${lista.at(-1)}`;
}

/** As respostas "só para quem ainda não trabalhou" só contam enquanto a pessoa disser que não trabalhou. */
const semExperiencia = (R) => R.temExp === 'Não';

/** "Tenho disponibilidade imediata. Posso trabalhar por turnos e aos fins de semana, bem como fazer deslocações." (só o escolhido) */
export function fraseDisponibilidade(lista) {
  const d = new Set(lista || []);
  const trab = juntar([d.has('Trabalhar por turnos') && 'por turnos', d.has('Trabalhar aos fins de semana') && 'aos fins de semana'].filter(Boolean));
  const imediata = d.has('Imediata');
  const desloc = d.has('Fazer deslocações');
  const frases = [];
  if (imediata || (desloc && !trab)) frases.push(`Tenho disponibilidade ${juntar([imediata && 'imediata', desloc && !trab && 'para deslocações'].filter(Boolean))}.`);
  if (trab) frases.push(`Posso trabalhar ${trab}${desloc ? ', bem como fazer deslocações' : ''}.`);
  return frases.join(' ');
}

export function compilarCV(R, foto = '') {
  const exps = experiencias(R).filter((e) => e.cargo);
  const nivel = NIVEIS[R.nivel];
  const estudando = R.anoForm === 'Ainda estou a estudar';
  const cursoTexto = R.nivel ? (nivel ? nivel.texto(R.curso) : R.nivel) : '';
  // Só junta o país quando a cidade veio da lista; uma cidade escrita à mão pode ser de outro país.
  const pais = CIDADES_AO.includes(R.cidade) ? 'Angola' : CIDADES_MZ.includes(R.cidade) ? 'Moçambique' : '';

  const frases = [];
  const artigoCurso = nivel ? `${nivel.artigo} ` : '';
  if (exps.length) {
    // "Tenho experiência como motorista e ajudante de armazém, desde 2017."
    const cargos = juntar([...new Set(exps.map((e) => minuscula(e.cargo)))].slice(0, 3));
    const anos = exps.map((e) => Number(e.inicio)).filter((n) => n > 1950);
    const desde = exps.some((e) => e.atual === 'Sim') && anos.length ? `, desde ${Math.min(...anos)}` : '';
    frases.push(`Tenho experiência como ${cargos}${desde}.`);
    if (cursoTexto) frases.push(`${estudando ? 'Estou a frequentar' : 'Concluí'} ${artigoCurso}${cursoTexto}.`);
  } else if (cursoTexto) {
    frases.push(`${estudando ? 'Estou a frequentar' : 'Concluí'} ${artigoCurso}${cursoTexto} e procuro o meu primeiro emprego${R.objetivo ? ` como ${minuscula(R.objetivo)}` : ''}.`);
  }
  // "Sou uma pessoa pontual e responsável, com facilidade em trabalhar em equipa."
  // ("pessoa" é feminino: os adjetivos concordam com ela, seja o CV de um homem ou de uma mulher.)
  const QUALIDADES = {
    Pontualidade: ['adj', 'pontual'], Organização: ['adj', 'organizada'], Responsabilidade: ['adj', 'responsável'], Honestidade: ['adj', 'honesta'],
    'Boa comunicação': ['adj', 'comunicativa'], 'Trabalho em equipa': ['com', 'com facilidade em trabalhar em equipa'],
    'Vontade de aprender': ['com', 'com muita vontade de aprender'], Liderança: ['com', 'com espírito de liderança'],
  };
  const fortes = (R.fortes || []).map((f) => QUALIDADES[f] || ['com', `com ${minuscula(f)}`]);
  const adjetivos = fortes.filter(([t]) => t === 'adj').map(([, x]) => x);
  const com = fortes.filter(([t]) => t === 'com').map(([, x]) => x);
  if (adjetivos.length || com.length) {
    frases.push(`Sou uma pessoa ${[adjetivos.length ? juntar(adjetivos) : '', juntar(com)].filter(Boolean).join(adjetivos.length ? ', ' : '')}.`);
  }
  const disp = semExperiencia(R) ? fraseDisponibilidade(R.disponibilidade) : '';
  if (disp) frases.push(disp);
  if (R.objetivo && exps.length) frases.push(`Procuro uma oportunidade como ${minuscula(R.objetivo)}, onde possa aplicar a minha experiência e continuar a crescer.`);
  else if (R.objetivo && !cursoTexto) frases.push(`Procuro uma oportunidade como ${minuscula(R.objetivo)}, onde possa aprender e crescer profissionalmente.`);

  const idiomas = [];
  if (R.portugues) idiomas.push({ idioma: 'Português', nivel: R.portugues });
  if (R.ingles && R.ingles !== 'Não falo') idiomas.push({ idioma: 'Inglês', nivel: R.ingles });
  for (const l of R.linguas || []) idiomas.push({ idioma: l, nivel: R.nivelLinguas?.[l] || '' });

  const extras = [];
  if (R.carta && R.carta !== 'Não tenho') extras.push({ titulo: `Carta de condução (${R.carta.toLowerCase()})`, entidade: '', ano: '', detalhes: '' });
  for (const c of R.cursos || []) extras.push({ titulo: c, entidade: '', ano: '', detalhes: '' });
  if (semExperiencia(R)) for (const a of R.atividades || []) extras.push({ titulo: a, entidade: '', ano: '', detalhes: '', tipo: 'atividade' });

  return {
    pessoal: {
      nome: R.nome || '',
      // sem objetivo, o título é o trabalho mais recente — só se tiver datas (senão não sabemos qual é)
      titulo: R.objetivo || (exps[0]?.inicio ? exps[0].cargo : '') || '',
      email: R.email || '',
      telefone: R.telefone || '',
      localidade: R.cidade ? (pais ? `${R.cidade}, ${pais}` : R.cidade) : '',
      linkedin: '',
      nascimento: R.nascimento || '',
      nacionalidade: R.nacionalidade || '',
      estadoCivil: R.estadoCivil || '',
      bi: R.bi || '',
      foto,
    },
    perfil: R.perfilImportado || frases.join(' '),
    experiencias: [...exps, ...(exps.length ? R.expsExtra || [] : [])].map((e) => ({
      cargo: e.cargo,
      empresa: e.empresa || '',
      local: '',
      inicio: e.inicio || '',
      fim: e.atual === 'Sim' ? 'Atual' : e.fim || '',
      tarefas: [...(e.tarefas || [])],
    })),
    formacao: [
      ...(cursoTexto ? [{ curso: cursoTexto, instituicao: R.escola || '', local: '', inicio: '', fim: estudando ? 'A frequentar' : R.anoForm || '', detalhes: '' }] : []),
      ...(R.formacoesExtra || []).map((f) => ({ curso: f.curso || '', instituicao: f.instituicao || '', local: '', inicio: '', fim: f.fim || '', detalhes: '' })),
    ],
    competencias: [...(R.competencias || [])],
    idiomas,
    extras,
    referencias: referencias(R).map((r) => ({ nome: r.nome || '', cargo: r.cargo || '', empresa: '', contacto: r.contacto || '' })),
    referenciasDisponiveis: R.temRef === 'Disponíveis mediante solicitação',
  };
}

// ---------------------------------------------------------------- interface
/**
 * Desenha o assistente dentro de `caixa`.
 * ctx: { estado(), guardar(), mudouCV(), terminar(acao), reduzirFoto(file), toast(msg,tipo) }
 * O estado do assistente fica em E.assist = { R, pos, ativo }.
 */
export function criarAssistente(ctx) {
  let caixa = null;
  let mostrarOutro = false;
  let ultimaAnim = ''; // para animar só quando muda de pergunta
  let ultimaPos = null;

  const A = () => ctx.estado().assist;
  const melhorar = () => A()?.modo === 'melhorar';
  /** No modo "melhorar": só as perguntas do que falta, ou só as de uma parte que a pessoa quer corrigir. */
  const lista = () => {
    const s = sequencia(A().R);
    if (!melhorar()) return s;
    const fim = s[s.length - 1];
    if (A().etapa === 'corrigir') {
      // pela ordem do grupo (ex.: o nome primeiro nos "Dados e contactos"), mesmo que no "Criar" a ordem seja outra
      const ids = GRUPOS[A().corrigir]?.ids || [];
      return [...s.filter((p) => ids.includes(p.id)).sort((x, y) => (x.i ?? -1) - (y.i ?? -1) || ids.indexOf(x.id) - ids.indexOf(y.id)), fim];
    }
    const f = A().faltam || { ids: [] };
    return [...s.filter((p) => p.id !== 'final' && (f.ids.includes(`${p.id}${p.i ?? ''}`) || (f.expTodas && (p.id === 'temExp' || IDS_EXP.includes(p.id))))), fim];
  };
  const atual = () => {
    const s = lista();
    A().pos = Math.min(Math.max(0, A().pos | 0), s.length - 1);
    return { passo: s[A().pos], total: s.length };
  };

  function aplicar(v) {
    const { passo } = atual();
    P[passo.id].set?.(A().R, v, passo.i);
    if (passo.id === 'temCV') ctx.evento?.(v === 'Sim' ? 'tem_cv_sim' : 'tem_cv_nao');
    if (passo.id === 'foco') ctx.evento?.(`foco_${v}`);
    if (passo.id === 'temCV' && v === 'Sim') {
      // já tem CV: vai enviá-lo; o site lê-o e preenche as respostas
      ctx.guardar();
      location.hash = '#melhorar';
      return;
    }
    ctx.mudouCV();
    avancar(passo);
  }

  function avancar(passo) {
    const s = lista();
    const idx = s.findIndex((p) => p.id === passo.id && p.i === passo.i);
    A().pos = Math.min(idx + 1, s.length - 1);
    mostrarOutro = false;
    // "Começaram as perguntas" = responderam à 1.ª pergunta a sério (depois de "Já tens um CV?").
    // Antes só contava ao chegar ao nome, que agora vem quase no fim: o painel mostrava números errados.
    if (!melhorar() && passo.id !== 'temCV') ctx.evento?.('inicio_perguntas');
    if (passo.id === 'nome') ctx.evento?.('deu_nome');
    if (melhorar() && passo.id === 'fortes') A().R._perfilRespondido = true;
    if (melhorar() && A().etapa === 'corrigir' && s[A().pos].id === 'final') {
      // terminou de corrigir uma parte: volta ao resumo
      A().etapa = 'confirmar';
      A().pos = 0;
      ctx.guardar();
      desenhar();
      return caixa.scrollIntoView({ behavior: 'smooth', block: 'start' });
    }
    if (s[A().pos].id === 'final' && passo.id !== 'final') {
      // pedido do dono: sem ecrã "está pronto" antes do processamento — vai logo para "A preparar…"
      A().fase = 'preparar';
      ctx.evento?.('fim_perguntas');
      ctx.evento?.('ver_cv');
    }
    ctx.guardar();
    try { history.pushState({ cvcerto: 'pergunta' }, '', location.hash || '#criar'); } catch { /* sem histórico: não faz mal */ }
    desenhar();
    caixa.scrollIntoView({ behavior: 'smooth', block: 'start' });
  }

  /** Botão "Voltar" no ecrã: usa o histórico (para ficar igual ao botão do telemóvel) quando existe. */
  function voltarNoEcra() {
    if (history.state?.cvcerto === 'pergunta') history.back(); // o popstate chama voltar()
    else voltar();
  }

  function voltar() {
    A().fase = null;
    if (melhorar() && A().etapa !== 'confirmar' && A().pos <= 0) { A().etapa = 'confirmar'; ctx.guardar(); return desenhar(); }
    A().pos = Math.max(0, A().pos - 1);
    mostrarOutro = false;
    ctx.guardar();
    desenhar();
  }

  const curtas = (lista) => lista.length > 3 && lista.every((t) => String(t).length <= 16);

  function htmlOpcoes(def, passo, R) {
    const valor = def.get?.(R, passo.i);
    const ops = def.opcoes ? def.opcoes(R, passo.i).map((o) => (typeof o === 'string' ? { v: o, t: o } : o)) : [];
    const temOutro = typeof def.outro === 'function' ? def.outro(R) : def.outro;
    const valorEhOutro = valor && !ops.some((o) => o.v === valor);
    const abrirOutro = temOutro && (mostrarOutro || valorEhOutro);
    return `
      <div class="op-grelha ${curtas(ops.map((o) => o.t)) ? 'curtas' : ''}" role="radiogroup">
        ${ops.map((o) => `<button class="op ${o.v === valor ? 'ativa' : ''}" role="radio" aria-checked="${o.v === valor}" data-escolha="${esc(o.v)}"><span>${esc(o.t)}</span><i class="op-marca"></i></button>`).join('')}
        ${temOutro ? `<button class="op op-outro ${abrirOutro ? 'ativa' : ''}" data-outro><span>Outra resposta</span>${ic('lapis')}</button>` : ''}
      </div>
      ${abrirOutro ? `
        <div class="op-texto">
          <input type="text" id="assist-texto" maxlength="120" value="${esc(valorEhOutro ? valor : '')}" placeholder="Escreve a tua resposta">
          <button class="btn" data-continuar-texto aria-label="Continuar">${ic('seta')}</button>
        </div>` : ''}`;
  }

  function htmlMulti(def, passo, R) {
    const sel = def.get(R, passo.i) || [];
    const sugestoes = def.opcoes(R, passo.i);
    const ops = [...new Set([...sel.filter((x) => !sugestoes.includes(x)), ...sugestoes])];
    return `
      <div class="op-grelha op-multi ${curtas(ops) ? 'curtas' : ''}">
        ${ops.map((o) => `<button class="op ${sel.includes(o) ? 'ativa' : ''}" role="checkbox" aria-checked="${sel.includes(o)}" data-alternar="${esc(o)}"><span>${esc(o)}</span><i class="op-marca"></i></button>`).join('')}
      </div>
      ${def.outro ? `<div class="op-texto"><input type="text" id="assist-texto" maxlength="140" placeholder="${esc(def.phOutro || 'Acrescentar outra')}"><button class="btn btn-sec" data-adicionar>Adicionar</button></div>` : ''}
      ${def.avisoPoucas && sel.join(' ').trim().length < 20 ? `<p class="aviso-suave">${ic('alerta')}<span>Acrescenta um pouco mais para o teu CV ficar mais forte.</span></p>` : ''}
      <p class="contagem">${sel.length ? `${sel.length} selecionado${sel.length === 1 ? '' : 's'}` : 'Nenhum selecionado'}${def.max ? ` · máximo ${def.max}` : ''}</p>
      <button class="btn btn-bloco btn-grande" data-continuar-multi ${sel.length ? '' : 'disabled'}>Continuar${ic('seta')}</button>`;
  }

  function htmlTexto(def, passo, R) {
    const v = def.get(R, passo.i) || '';
    return `
      ${def.atalhos ? `<div class="op-grelha">${def.atalhos.map((a) => `<button class="op ${a === v ? 'ativa' : ''}" data-escolha="${esc(a)}"><span>${esc(a)}</span><i class="op-marca"></i></button>`).join('')}</div>` : ''}
      <div class="op-texto">
        <input type="${def.input || 'text'}" id="assist-texto" maxlength="120" value="${esc(def.atalhos?.includes(v) ? '' : v)}" placeholder="${esc((typeof def.ph === 'function' ? def.ph(R) : def.ph) || '')}" ${def.input === 'tel' ? 'inputmode="tel" autocomplete="tel"' : ''} ${def.input === 'email' ? 'autocomplete="email"' : ''}>
        <button class="btn" data-continuar-texto aria-label="Continuar">${ic('seta')}</button>
      </div>`;
  }

  /** O que foi lido do CV, em poucas palavras, para a pessoa saber o que está a confirmar. */
  function resumoValor(def, v) {
    if (def.tipo === 'periodo') return `${v.inicio || '?'} – ${v.atual === 'Sim' ? 'atualmente' : v.fim || '?'}`;
    if (Array.isArray(v)) return v.length > 3 ? `${v.slice(0, 3).join(' · ')} (+${v.length - 3})` : v.join(' · ');
    return String(v);
  }

  function htmlPeriodo(def, passo, R) {
    const e = def.get(R, passo.i);
    const anosLista = Array.from({ length: 45 }, (_, k) => String(ANO_ATUAL - k));
    const fimAtual = e.atual === 'Sim' ? 'Atual' : e.fim || '';
    return `
      <div class="periodo">
        <label class="campo">Comecei em
          <select id="periodo-inicio"><option value="">Escolher o ano…</option>${anosLista.map((a) => `<option ${e.inicio === a ? 'selected' : ''}>${a}</option>`).join('')}</select></label>
        <label class="campo">Saí em
          <select id="periodo-fim"><option value="">Escolher…</option><option value="Atual" ${fimAtual === 'Atual' ? 'selected' : ''}>Ainda trabalho lá</option>${anosLista.map((a) => `<option ${fimAtual === a ? 'selected' : ''}>${a}</option>`).join('')}</select></label>
      </div>
      <button class="btn btn-bloco btn-grande" style="margin-top:16px" data-continuar-periodo>Continuar${ic('seta')}</button>`;
  }

  function htmlFoto() {
    const foto = ctx.estado().cv.pessoal.foto;
    return `
      <div class="foto-campo">
        ${foto ? `<img src="${esc(foto)}" alt="A tua foto">` : ''}
        <label class="btn btn-sec">${ic('camara')}${foto ? 'Trocar foto' : 'Escolher foto'}<input type="file" accept="image/*" id="assist-foto" hidden></label>
      </div>
      ${foto ? `<button class="btn btn-bloco btn-grande" style="margin-top:14px" data-continuar-foto>Continuar${ic('seta')}</button>` : ''}`;
  }

  const primeiroNome = () => esc((A().R.nome || '').trim().split(/\s+/)[0] || '');

  const artigoNome = () => (A().R.genero === 'Feminino' ? 'da' : A().R.genero === 'Masculino' ? 'do' : '');
  let temporizadores = [];
  let indiceSlide = 0; // o estilo à vista na vista em grande

  // 0) Modo "melhorar": o que lemos no CV, numa só página, para confirmar de uma vez.
  function htmlConfirmar() {
    const R = A().R;
    const v = (t) => (t ? esc(t) : '<em class="falta">Em falta</em>');
    const exps = R.temExp === 'Sim' ? experiencias(R) : [];
    const blocos = {
      pessoal: [R.nome, R.telefone, R.email, R.cidade].map(v).join('<br>'),
      objetivo: v(R.objetivo),
      experiencia: exps.length ? exps.map((e) => `${esc(e.cargo || '')}${e.empresa ? ` · ${esc(e.empresa)}` : ''}${e.inicio ? ` <small>(${esc(e.inicio)} – ${esc(e.atual === 'Sim' ? 'Atual' : e.fim || '?')})</small>` : ''}`).join('<br>') : v(''),
      formacao: R.nivel ? [esc(NIVEIS[R.nivel]?.texto?.(R.curso) || R.nivel), R.escola ? esc(R.escola) : '', R.anoForm ? esc(R.anoForm) : ''].filter(Boolean).join('<br>') : v(''),
      competencias: (R.competencias || []).length ? esc(R.competencias.join(', ')) : v(''),
      idiomas: [R.portugues ? `Português (${R.portugues})` : '', R.ingles && R.ingles !== 'Não falo' ? `Inglês (${R.ingles})` : '', ...(R.linguas || [])].filter(Boolean).map(esc).join(', ') || v(''),
    };
    const n = lista().length - 1;
    return `
      <div class="assist-fim confirmar">
        <p class="sobretitulo">Melhorar o meu CV · passo 1 de 2</p>
        <h2>Confirma o que encontrámos no teu CV</h2>
        <p class="assist-ajuda">Lemos o teu CV e organizámos tudo. Se algo estiver errado, carrega em «Corrigir».</p>
        <div class="encontrado">
          ${Object.entries(GRUPOS).map(([id, g]) => `
          <div class="enc-bloco"><div class="enc-cabeca"><strong>${esc(g.titulo)}</strong><button class="ligacao" data-corrigir="${id}">Corrigir</button></div><div class="enc-valor">${blocos[id]}</div></div>`).join('')}
        </div>
        <button class="btn btn-grande btn-bloco btn-revelar" data-tudo-certo>${ic('check')}Está tudo certo</button>
        <p class="nota-seguinte">${n > 0 ? `A seguir: ${n === 1 ? '1 pergunta rápida' : `${n} perguntas rápidas`} para completar o que falta.` : 'Não falta nada: a seguir vês o teu CV nos modelos.'}</p>
        <div class="assist-nav"><button class="btn btn-suave btn-peq" data-inicio-melhorar>${ic('voltar')}Voltar à nota</button></div>
      </div>`;
  }

  // "A nota do teu CV 57 → 97" (modo melhorar), mostrada por cima dos estilos.
  function htmlNotaSubiu() {
    const nota = melhorar() ? ctx.notaAtual?.() : null;
    return nota && A().notaInicial != null ? `
        <div class="nota-subiu"><span>A nota do teu CV</span><strong><s class="nota-de">${A().notaInicial}</s> ${ic('seta')} <b class="nota-para">${nota.nota}</b><small>/100</small></strong>
        ${nota.escritaPorMelhorar ? '<p>Os pontos de escrita (verbos de ação, frases curtas) são melhorados pela IA depois de desbloqueares o CV.</p>' : ''}</div>` : '';
  }

  // "A preparar o teu CV…" (pedido do dono: logo a seguir à última resposta, sem pressa, um passo de cada vez).
  // Cada passo é o que o código faz de facto: arrumar as respostas no CV, ajustar à folha A4 e desenhar
  // os estilos (por baixo, escondido). Só no fim aparece "O teu CV está pronto!".
  function passosPreparar(n) {
    const R = A().R;
    const exps = experiencias(R).filter((e) => e.cargo).length;
    const passos = ['A organizar os teus dados e contactos'];
    if (R.nivel) passos.push('A arrumar a tua formação académica');
    passos.push(exps ? `A organizar a tua experiência (${exps} ${exps === 1 ? 'trabalho' : 'trabalhos'})` : 'A preparar o teu perfil para primeiro emprego');
    passos.push('A escrever o teu perfil profissional');
    passos.push('A destacar as tuas competências e idiomas');
    passos.push('A ajustar tudo à folha A4');
    passos.push(`A aplicar ${n} estilos ao teu CV`);
    passos.push(R.foco === 'ats' ? 'A pôr primeiro os estilos lidos pelos sistemas' : 'A escolher o melhor estilo para ti');
    return passos;
  }
  // tempo de cada passo (ms): desigual, como um trabalho a sério; o total fica em ~8 s
  const TEMPOS_PREPARAR = [800, 950, 1150, 1050, 900, 1250, 1100, 850];
  function htmlPreparar(passos) {
    return `
      <div class="montar">
        <div class="roda montar-roda"></div>
        <div class="montar-feito">${ic('check')}</div>
        <h2 class="montar-titulo">A preparar o teu CV…</h2>
        <div class="montar-barra"><i></i></div>
        <p class="montar-pct">0%</p>
        <ul class="montar-passos">${passos.map((t, i) => `<li data-m="${i}">${ic('check')}<span>${esc(t)}</span></li>`).join('')}</ul>
      </div>`;
  }

  // 3) Escolher o estilo: todos numa grelha (2 por linha no telemóvel, 4 no computador), com o CV da pessoa
  //    em cada um; ao tocar, abre em grande, a deslizar para os outros, com "Escolher este estilo".
  function htmlEscolher(ids) {
    const nomes = Object.fromEntries(MODELOS.map((m) => [m.id, m]));
    const selo = A().R.foco === 'ats' ? 'Recomendado para os sistemas' : 'Recomendado para a tua área';
    return `
      <div class="assist-fim escolher">
        <p class="estilos-pronto">${ic('check')}${primeiroNome() ? `${primeiroNome()}, o teu CV está pronto!` : 'O teu CV está pronto!'}</p>${htmlNotaSubiu()}
        <h2>Escolhe o estilo do teu CV</h2>
        <p class="estilos-frase">${esc(fraseEstilos(A().R))}</p>
        <div class="estilos-todos">
          <p class="nota" style="margin:2px 0 0">O teu CV em ${ids.length} estilos. <span class="so-toque">Toca</span><span class="so-rato">Clica</span> num estilo para o veres em grande.</p>
          <div class="estilos-grelha">
            ${ids.map((id, i) => `
              <button type="button" class="estilo-cartao ${i === 0 ? 'rec' : ''}" data-ver-estilo="${i}" aria-label="Ver o estilo ${esc(nomes[id]?.nome || id)}">
                ${i === 0 ? `<span class="selo-rec">Recomendado</span>` : nomes[id]?.ats ? '<span class="selo-ats">Lido pelos sistemas</span>' : ''}
                <span class="estilo-papel"><span class="previa" data-estilo="${id}"></span></span>
                <strong class="estilo-nome">${esc(nomes[id]?.nome || id)}</strong>
              </button>`).join('')}
          </div>
        </div>
        <div class="estilo-ampliado" hidden>
          <button type="button" class="btn btn-suave btn-peq" data-ver-todos>${ic('voltar')}Ver todos os estilos</button>
          <div class="carrossel" id="carrossel">
            ${ids.map((id, i) => `
              <div class="slide" data-slide="${i}">
                <div class="slide-topo"><strong>${esc(nomes[id]?.nome || id)}</strong>${i === 0 ? `<span class="selo-rec">${selo}</span>` : `<span class="slide-desc">${esc(nomes[id]?.descricao || '')}</span>`}</div>
                <div class="slide-papel"><div class="previa" data-estilo-grande="${id}"></div></div>
              </div>`).join('')}
          </div>
          <div class="pontos">${ids.map((_, i) => `<button type="button" data-ponto-estilo="${i}" aria-label="Estilo ${i + 1}" class="${i === 0 ? 'ativo' : ''}"></button>`).join('')}</div>
          <button class="btn btn-grande btn-bloco" data-escolher-estilo>Escolher este estilo${ic('seta')}</button>
        </div>
      </div>`;
  }

  function desenharEstilos(raiz) {
    for (const alvo of raiz.querySelectorAll('[data-estilo]')) ctx.mostrarPreviaEstilo?.(alvo, alvo.dataset.estilo);
  }

  /** Desenha em grande o estilo i e, aos poucos, os outros (só quando a pessoa abre a vista em grande). */
  let filaGrande = [];
  function desenharGrande(i) {
    filaGrande.forEach(clearTimeout);
    filaGrande = [];
    const slides = [...caixa.querySelectorAll('[data-estilo-grande]')];
    const ordem = [i, ...slides.map((_, k) => k).filter((k) => k !== i).sort((a, b) => Math.abs(a - i) - Math.abs(b - i))];
    ordem.forEach((k, n) => {
      filaGrande.push(setTimeout(() => {
        const alvo = slides[k];
        if (!alvo?.isConnected || alvo.dataset.feito) return;
        alvo.dataset.feito = '1';
        ctx.mostrarPreviaEstilo?.(alvo, alvo.dataset.estiloGrande);
      }, n === 0 ? 0 : 250 + n * 180));
    });
  }

  const ampliadoAberto = () => Boolean(caixa?.querySelector('.estilo-ampliado:not([hidden])'));
  function abrirEstilo(i) {
    const esc_ = caixa.querySelector('.escolher');
    if (!esc_) return;
    esc_.querySelector('.estilos-todos').hidden = true;
    esc_.querySelector('.estilo-ampliado').hidden = false;
    esc_.classList.add('em-grande');
    const c = caixa.querySelector('#carrossel');
    const alvo = c.querySelectorAll('.slide')[i];
    c.scrollTo({ left: alvo.offsetLeft - (c.clientWidth - alvo.offsetWidth) / 2, behavior: 'instant' });
    marcarSlide(i);
    desenharGrande(i);
    try { history.pushState({ cvcerto: 'estilo-grande' }, '', location.hash || '#criar'); } catch { /* sem histórico */ }
    caixa.scrollIntoView({ behavior: 'instant', block: 'start' });
  }
  function fecharEstilo() {
    const esc_ = caixa?.querySelector('.escolher');
    if (!esc_) return;
    filaGrande.forEach(clearTimeout);
    esc_.querySelector('.estilo-ampliado').hidden = true;
    esc_.querySelector('.estilos-todos').hidden = false;
    esc_.classList.remove('em-grande');
    const cartao = esc_.querySelector(`[data-ver-estilo="${indiceSlide}"]`);
    (cartao || caixa).scrollIntoView({ behavior: 'instant', block: 'center' });
  }
  function marcarSlide(i) {
    indiceSlide = i;
    caixa.querySelectorAll('.estilo-ampliado .pontos button').forEach((p, k) => p.classList.toggle('ativo', k === i));
  }

  function ligarCarrossel() {
    const c = caixa.querySelector('#carrossel');
    if (!c) return;
    indiceSlide = 0;
    c.addEventListener('scroll', () => {
      const slides = [...c.querySelectorAll('.slide')];
      const centro = c.scrollLeft + c.clientWidth / 2;
      let melhor = 0;
      slides.forEach((sl, i) => { if (Math.abs(sl.offsetLeft + sl.offsetWidth / 2 - centro) < Math.abs(slides[melhor].offsetLeft + slides[melhor].offsetWidth / 2 - centro)) melhor = i; });
      if (melhor !== indiceSlide) marcarSlide(melhor);
    }, { passive: true });
    const irPara = (i) => {
      const slides = [...c.querySelectorAll('.slide')];
      const alvo = slides[Math.max(0, Math.min(slides.length - 1, i))];
      if (alvo) c.scrollTo({ left: alvo.offsetLeft - (c.clientWidth - alvo.offsetWidth) / 2, behavior: 'smooth' });
    };
    caixa.querySelectorAll('[data-ponto-estilo]').forEach((b) => b.addEventListener('click', () => irPara(Number(b.dataset.pontoEstilo))));
  }

  // Foto e cores numa só linha por baixo do CV (pedido do dono, dez. 2026: nada de cartão com 2 botões
  // grandes). Sem foto, o CV mostra a silhueta "A tua foto aqui" e o botão pequeno "Foto" abre a galeria;
  // "sem foto" tira a silhueta. Com foto, aparece a miniatura (tocar = trocar) e "tirar".
  function htmlAjustes() {
    const cores = ctx.htmlCores?.({ compacto: true }) || '';
    let foto = '';
    if (!ctx.modeloSemFoto?.()) {
      const f = ctx.estadoFoto?.() || {};
      const entrada = '<input type="file" accept="image/*" id="assist-foto" hidden>';
      if (f.tem) {
        foto = `<label class="foto-chip com-foto" aria-label="Trocar a foto"><img src="${esc(ctx.estado().cv.pessoal.foto)}" alt=""><span>Trocar</span>${entrada}</label>
          <button class="ligacao foto-mini-link" data-foto-tirar>tirar</button>`;
      } else {
        foto = `<label class="foto-chip" aria-label="Adicionar a minha foto">${ic('camara')}<span>Foto</span>${entrada}</label>
          ${f.sem ? '' : '<button class="ligacao foto-mini-link" data-foto-sem>sem foto</button>'}`;
      }
    }
    if (!foto && !cores) return '';
    return `<div class="ajustes-cv">${foto ? `<div class="ajustes-foto">${foto}</div>` : ''}${cores}</div>`;
  }

  // 4) O estilo escolhido, em grande. Pedido do dono (dez. 2026): aqui SEM preço nem textos —
  //    só editar e botões curtos; o preço aparece uma vez, no ecrã de pagamento.
  function htmlRevelado() {
    const plano = ctx.sugerirPlano?.() || { nome: '', preco: '', paginas: 1 };
    const nome = primeiroNome();
    const de = artigoNome();
    return `
      <div class="assist-fim revelado">
        <div class="revelado-topo">
          <p class="sobretitulo"><span>Estilo ${esc(ctx.nomeModelo?.() || '')}</span><button class="botao-mini" data-fim="trocar">Mudar de estilo</button></p>
          <h2>${nome && de ? `O CV ${de} ${nome} está pronto` : 'O teu CV está pronto'}</h2>
        </div>
        <div class="previa-caixa">
          <div class="previa-cabeca"><span>O teu CV</span><button class="botao-mini" data-fim="ver">Ver em grande</button></div>
          <div class="previa" id="previa-final"></div>
        </div>
        ${htmlAjustes()}
        <div id="aviso-revelado"></div>
        <div class="desbloquear desbloquear-simples">
          <button class="btn btn-grande btn-bloco" data-fim="pagar">${ic('cadeado')}Desbloquear CV</button>
          ${plano.precoCarta ? `<button class="btn btn-sec btn-bloco btn-quero-carta" data-fim="carta">${ic('carta')}Juntar carta</button>` : ''}
        </div>
        <button class="btn btn-suave btn-bloco" style="margin-top:10px" data-fim="editar">${ic('lapis')}Editar</button>
      </div>`;
  }

  const SECCOES = {
    temCV: 'Objetivo', area: 'Objetivo', genero: 'Objetivo', objetivo: 'Objetivo', foco: 'Objetivo',
    nivel: 'Formação', curso: 'Formação', escola: 'Formação', anoForm: 'Formação',
    temExp: 'Experiência', cargo: 'Experiência', empresa: 'Experiência', periodo: 'Experiência', inicio: 'Experiência', atual: 'Experiência', fim: 'Experiência', tarefas: 'Experiência', mais: 'Experiência',
    competencias: 'Competências', fortes: 'Competências', portugues: 'Idiomas', ingles: 'Idiomas', linguas: 'Idiomas', nivelLingua: 'Idiomas',
    carta: 'Extras', cursos: 'Extras', atividades: 'Extras', disponibilidade: 'Extras',
    nome: 'Contactos', telefone: 'Contactos', email: 'Contactos', cidade: 'Contactos',
    nascimento: 'Mais sobre ti', nacionalidade: 'Mais sobre ti', estadoCivil: 'Mais sobre ti', bi: 'Mais sobre ti',
    temRef: 'Referências', refNome: 'Referências', refCargo: 'Referências', refContacto: 'Referências', refMais: 'Referências',
  };

  function desenhar(novaCaixa) {
    if (novaCaixa) caixa = novaCaixa;
    if (!caixa) return;
    const R = A().R;
    if (melhorar() && A().etapa === 'confirmar') {
      temporizadores.forEach(clearTimeout);
      caixa.innerHTML = htmlConfirmar();
      return;
    }
    const { passo, total } = atual();
    const def = P[passo.id];
    if (def.tipo === 'fim') {
      temporizadores.forEach(clearTimeout);
      const fase = ['escolher', 'revelado'].includes(A().fase) ? A().fase : 'preparar';
      // pedido do dono: quem entrou só para experimentar pode começar tudo de zero (pede confirmação)
      const voltarBtn = `<div class="assist-nav"><button class="btn btn-suave btn-peq" data-voltar>${ic('voltar')}Voltar às perguntas</button><button class="btn btn-suave btn-peq" data-fim="novo">${ic('desfazer')}Começar do zero</button></div>`;
      if (fase === 'preparar' || fase === 'escolher') {
        ctx.prepararCV?.();
        const ids = modelosParaEscolher(A().R);
        if (fase === 'escolher') {
          caixa.innerHTML = htmlEscolher(ids) + voltarBtn;
          ligarCarrossel();
          requestAnimationFrame(() => desenharEstilos(caixa));
          return;
        }
        // A preparar: mostra os passos e, escondido por baixo, já monta e desenha os estilos.
        const largura = caixa.clientWidth;
        const passos = passosPreparar(ids.length);
        caixa.innerHTML = `${htmlPreparar(passos)}<div class="medir-fora" style="width:${largura}px">${htmlEscolher(ids)}${voltarBtn}</div>`;
        requestAnimationFrame(() => desenharEstilos(caixa.querySelector('.medir-fora')));
        const tempos = passos.map((_, i) => TEMPOS_PREPARAR[i % TEMPOS_PREPARAR.length]);
        const total = tempos.reduce((a, b) => a + b, 0);
        const el = (q) => caixa?.querySelector(q);
        let t = 300;
        temporizadores = [setTimeout(() => el('[data-m="0"]')?.classList.add('ativo'), t)];
        tempos.forEach((d, i) => {
          t += d;
          const pct = Math.round((tempos.slice(0, i + 1).reduce((a, b) => a + b, 0) / total) * 100);
          temporizadores.push(setTimeout(() => {
            el(`[data-m="${i}"]`)?.classList.replace('ativo', 'feito');
            el(`[data-m="${i + 1}"]`)?.classList.add('ativo');
            const barra = el('.montar-barra i');
            if (barra) barra.style.width = `${pct}%`;
            const p = el('.montar-pct');
            if (p) p.textContent = `${pct}%`;
          }, t));
        });
        // no fim: "O teu CV está pronto!" por um instante e depois os estilos
        t += 300;
        temporizadores.push(setTimeout(() => {
          const m = el('.montar');
          if (!m) return;
          m.classList.add('pronto');
          el('.montar-titulo').textContent = primeiroNome() ? `${A().R.nome.trim().split(/\s+/)[0]}, o teu CV está pronto!` : 'O teu CV está pronto!';
        }, t));
        t += 1500;
        temporizadores.push(setTimeout(() => {
          if (A().fase !== 'preparar') return;
          A().fase = 'escolher';
          ctx.guardar();
          const fora = caixa.querySelector('.medir-fora');
          caixa.replaceChildren(...fora.childNodes);
          ligarCarrossel();
          caixa.scrollIntoView({ behavior: 'smooth', block: 'start' });
        }, t));
        return;
      }
      caixa.innerHTML = htmlRevelado() + voltarBtn;
      const alvo = caixa.querySelector('#previa-final');
      // tocar no CV abre-o em tamanho real, para se ler tudo (pedido do dono: "deve ler-se tudo")
      alvo.classList.add('abre-grande');
      alvo.setAttribute('role', 'button');
      alvo.setAttribute('aria-label', 'Ver o meu CV em grande');
      alvo.addEventListener('click', () => ctx.terminar('ver'));
      requestAnimationFrame(() => {
        const r = ctx.mostrarPrevia?.(alvo);
        const aviso = ctx.avisoTamanho?.(r);
        if (aviso) caixa.querySelector('#aviso-revelado').innerHTML = aviso;
      });
      return;
    }
    const corpo = def.tipo === 'opcoes' ? htmlOpcoes(def, passo, R) : def.tipo === 'multi' ? htmlMulti(def, passo, R) : def.tipo === 'foto' ? htmlFoto() : def.tipo === 'periodo' ? htmlPeriodo(def, passo, R) : htmlTexto(def, passo, R);
    // Progresso por secções: avança sempre, mesmo quando aparecem perguntas novas (ex.: mais um trabalho).
    const ordem = [...new Set(Object.values(SECCOES))];
    const iSec = ordem.indexOf(SECCOES[passo.id]);
    const dentro = lista().filter((q) => SECCOES[q.id] === SECCOES[passo.id]);
    const posDentro = dentro.findIndex((q) => q.id === passo.id && q.i === passo.i);
    const pct = Math.max(8, Math.round((0.08 + 0.92 * ((iSec + posDentro / Math.max(1, dentro.length)) / ordem.length)) * 100));
    const nome = primeiroNome();
    const INCENTIVO = {
      Objetivo: 'Vamos a isso! São uns 5 minutos e quase tudo é só tocar.',
      Formação: 'Boa escolha! Agora a tua formação: os recrutadores olham logo para ela.',
      Experiência: 'Formação feita. Agora a parte que mais pesa no CV: a tua experiência.',
      Competências: 'Excelente, a parte mais difícil já está feita! Agora o que sabes fazer.',
      Idiomas: 'Falar várias línguas é uma vantagem. Diz-nos quais falas.',
      Extras: 'Só mais uns detalhes que fazem diferença.',
      Contactos: 'O teu CV já está quase pronto! Agora, como é que as empresas te contactam.',
      'Mais sobre ti': `Falta pouco${nome ? `, ${nome}` : ''}! Uns dados pessoais opcionais: podes saltar os que quiseres.`,
      Referências: 'Última parte!',
      Foto: 'Última pergunta!',
    };
    const incentivo = posDentro === 0 && (iSec > 0 || A().pos === 0) ? INCENTIVO[SECCOES[passo.id]] : '';
    // Resposta lida do CV antigo: mostrar de onde veio e pedir só uma confirmação
    const chave = `${passo.id}${passo.i ?? ''}`;
    const valorAtual = def.get?.(R, passo.i);
    const temValor = Array.isArray(valorAtual) ? valorAtual.length > 0 : def.tipo === 'periodo' ? Boolean(valorAtual?.inicio) : Boolean(valorAtual);
    const doCV = (R._import || []).includes(chave) && temValor;
    const introImport = !melhorar() && A().pos === 0 && (R._import || []).length > 0
      ? 'Lemos o teu CV e já preenchemos as respostas. Em cada pergunta, carrega em «Está certo» ou corrige.' : '';
    const emMelhorar = melhorar() && A().etapa === 'perguntas';
    const nota = emMelhorar ? ctx.notaAtual?.() : null;
    const faltamN = lista().length - 1 - A().pos;
    const topo = emMelhorar
      ? `<div class="assist-topo"><span class="seccao-nome">Melhorar o meu CV</span><span>${faltamN === 1 ? 'Última pergunta' : `Faltam ${faltamN} perguntas`}</span></div>
      <div class="assist-barra"><i style="width:${Math.max(8, Math.round((A().pos / Math.max(1, lista().length - 1)) * 100))}%"></i></div>
      <div class="melhorar-info">${problemaDe(passo, R) ? `<span class="resolve">${ic('alerta')}${esc(problemaDe(passo, R))}</span>` : '<span></span>'}${nota ? `<span class="nota-viva">Nota: <b>${nota.nota}</b>/100</span>` : ''}</div>`
      : `<div class="assist-topo"><span class="seccao-nome">${esc(SECCOES[passo.id] || '')}</span><span>Parte ${iSec + 1} de ${ordem.length}</span></div>
      <div class="assist-barra"><i style="width:${pct}%"></i></div>
      ${introImport || incentivo ? `<p class="incentivo">${ic('check')}<span>${introImport || incentivo}</span></p>` : ''}
      ${A().pos === 0 && !introImport ? `<p class="aviso-detalhes">${ic('lapis')}<span>${esc(AVISO_DETALHES)}</span></p>` : ''}`;
    caixa.innerHTML = `
      ${topo}
      ${doCV ? `<div class="do-cv">${ic('ficheiro')}<div><small>Encontrado no teu CV</small><strong>${esc(resumoValor(def, valorAtual))}</strong></div></div>` : ''}
      <h2 class="assist-pergunta">${esc(def.pergunta(R, passo.i))}</h2>
      ${def.ajuda ? `<p class="assist-ajuda">${esc(typeof def.ajuda === 'function' ? def.ajuda(R, passo.i) : def.ajuda)}</p>` : ''}
      ${doCV ? `<button class="btn btn-grande btn-bloco btn-confirmar" data-confirmar>${ic('check')}Está certo</button>` : ''}
      ${corpo}
      <div class="assist-nav">
        ${A().pos > 0 || melhorar() ? `<button class="btn btn-suave btn-peq" data-voltar>${ic('voltar')}Voltar</button>` : `<button class="btn btn-suave btn-peq" data-inicio>${ic('voltar')}Início</button>`}
        ${def.saltar ? `<button class="btn btn-suave btn-peq" data-saltar>${esc(def.saltar)}${ic('seta')}</button>` : ''}
      </div>
      <p class="assist-manual"><button class="ligacao" data-fim="editar">Prefiro preencher o formulário completo</button></p>`;
    const chaveAnim = `${A().modo || ''}|${A().etapa || ''}|${A().corrigir || ''}|${A().pos}`;
    if (chaveAnim !== ultimaAnim) {
      const sentido = ultimaPos != null && A().pos < ultimaPos ? 'q-tras' : 'q-frente';
      caixa.classList.remove('q-frente', 'q-tras');
      void caixa.offsetWidth; // recomeça a animação
      caixa.classList.add(sentido);
      ultimaAnim = chaveAnim;
      ultimaPos = A().pos;
    }
    const input = caixa.querySelector('#assist-texto');
    if (input && (def.tipo === 'texto' || mostrarOutro)) input.focus({ preventScroll: true });
  }

  function textoDigitado() {
    return (caixa.querySelector('#assist-texto')?.value || '').trim();
  }

  async function aoClicar(ev) {
    const b = ev.target.closest('button');
    if (!b || !caixa.contains(b)) return;
    const { passo } = atual();
    const def = P[passo.id];
    const R = A().R;
    if (b.hasAttribute('data-tudo-certo')) {
      A().etapa = 'perguntas';
      A().pos = 0;
      if (lista().length <= 1) { A().fase = 'preparar'; ctx.evento?.('ver_cv'); } // não falta nada: vai direto ao fim
      ctx.guardar();
      try { history.pushState({ cvcerto: 'pergunta' }, '', location.hash || '#criar'); } catch { /* sem histórico */ }
      desenhar();
      return caixa.scrollIntoView({ behavior: 'smooth', block: 'start' });
    }
    if (b.dataset.corrigir) {
      A().etapa = 'corrigir';
      A().corrigir = b.dataset.corrigir;
      A().pos = 0;
      ctx.guardar();
      desenhar();
      return caixa.scrollIntoView({ behavior: 'smooth', block: 'start' });
    }
    if (b.hasAttribute('data-inicio-melhorar')) { location.hash = '#melhorar'; return; }
    if (b.dataset.escolha !== undefined) return aplicar(b.dataset.escolha);
    if (b.hasAttribute('data-outro')) { mostrarOutro = true; return desenhar(); }
    if (b.hasAttribute('data-continuar-texto')) {
      const t = textoDigitado();
      if (!t && def.obrigatorio) return ctx.toast('Escreve a tua resposta para continuar.', 'erro');
      if (!t && !def.saltar && def.tipo !== 'opcoes') return ctx.toast('Escreve a tua resposta ou volta atrás.', 'erro');
      if (!t) return ctx.toast('Escreve a tua resposta ou escolhe uma opção.', 'erro');
      const problema = def.valida?.(t, A().R);
      if (problema) return ctx.toast(problema, 'erro');
      return aplicar(t);
    }
    if (b.hasAttribute('data-saltar')) {
      def.set?.(R, def.tipo === 'multi' ? [] : '', passo.i);
      ctx.mudouCV();
      return avancar(passo);
    }
    if (b.hasAttribute('data-voltar')) return voltarNoEcra();
    if (b.hasAttribute('data-inicio')) { location.hash = '#inicio'; return; }
    if (b.dataset.alternar !== undefined) {
      const sel = [...(def.get(R, passo.i) || [])];
      const v = b.dataset.alternar;
      const k = sel.indexOf(v);
      if (k >= 0) sel.splice(k, 1);
      else if (def.max && sel.length >= def.max) return ctx.toast(`Podes escolher no máximo ${def.max}.`, 'erro');
      else sel.push(v);
      def.set(R, sel, passo.i);
      ctx.mudouCV();
      ctx.guardar();
      return desenhar();
    }
    if (b.hasAttribute('data-adicionar')) {
      const t = textoDigitado();
      if (!t) return;
      const sel = [...(def.get(R, passo.i) || [])];
      if (def.max && sel.length >= def.max) return ctx.toast(`Podes escolher no máximo ${def.max}.`, 'erro');
      if (!sel.includes(t)) sel.push(t);
      def.set(R, sel, passo.i);
      ctx.mudouCV();
      ctx.guardar();
      return desenhar();
    }
    if (b.hasAttribute('data-continuar-multi') || b.hasAttribute('data-continuar-foto')) return avancar(passo);
    if (b.hasAttribute('data-confirmar')) {
      if (def.tipo === 'texto' || (def.tipo === 'opcoes' && caixa.querySelector('#assist-texto'))) {
        const t = textoDigitado();
        return t ? aplicar(t) : aplicar(def.get(R, passo.i));
      }
      if (def.tipo === 'periodo') return caixa.querySelector('[data-continuar-periodo]').click();
      if (def.tipo === 'multi') return avancar(passo);
      return aplicar(def.get(R, passo.i));
    }
    if (b.hasAttribute('data-continuar-periodo')) {
      const inicio = caixa.querySelector('#periodo-inicio').value;
      const fim = caixa.querySelector('#periodo-fim').value;
      if (!inicio) return ctx.toast('Escolhe o ano em que começaste.', 'erro');
      if (!fim) return ctx.toast('Escolhe o ano em que saíste, ou "Ainda trabalho lá".', 'erro');
      if (fim !== 'Atual' && Number(fim) < Number(inicio)) return ctx.toast('O ano de saída não pode ser antes do ano de início.', 'erro');
      return aplicar({ inicio, fim });
    }
    if (b.hasAttribute('data-foto-sem') || b.hasAttribute('data-foto-com') || b.hasAttribute('data-foto-tirar')) {
      if (b.hasAttribute('data-foto-tirar')) ctx.tirarFoto?.();
      ctx.definirSemFoto?.(b.hasAttribute('data-foto-sem'));
      ctx.guardar();
      return desenhar();
    }
    if (b.dataset.verEstilo !== undefined) return abrirEstilo(Number(b.dataset.verEstilo));
    if (b.hasAttribute('data-ver-todos')) {
      if (history.state?.cvcerto === 'estilo-grande') history.back(); // o popstate fecha
      else fecharEstilo();
      return;
    }
    if (b.hasAttribute('data-escolher-estilo')) {
      const ids = modelosParaEscolher(A().R);
      ctx.escolherModelo?.(ids[indiceSlide] || ids[0]);
      A().fase = 'revelado';
      ctx.guardar();
      desenhar();
      return caixa.scrollIntoView({ behavior: 'smooth', block: 'start' });
    }
    if (b.dataset.fim === 'trocar') {
      A().fase = 'escolher';
      ctx.guardar();
      desenhar();
      return caixa.scrollIntoView({ behavior: 'smooth', block: 'start' });
    }
    if (b.dataset.fim === 'revelar') {
      A().fase = 'preparar';
      ctx.evento?.('ver_cv');
      ctx.guardar();
      desenhar();
      return caixa.scrollIntoView({ behavior: 'smooth', block: 'start' });
    }
    if (b.dataset.fim) return ctx.terminar(b.dataset.fim);
  }

  async function aoMudar(ev) {
    if (ev.target.id !== 'assist-foto') return;
    const f = ev.target.files?.[0];
    if (!f) return;
    try {
      ctx.estado().cv.pessoal.foto = await ctx.reduzirFoto(f);
      ctx.definirSemFoto?.(false);
      ctx.evento?.('adicionou_foto');
      ctx.mudouCV();
      ctx.guardar();
      desenhar();
    } catch {
      ctx.toast('Não foi possível usar essa imagem. Experimenta outra.', 'erro');
    }
  }

  function aoTeclar(ev) {
    if (ev.key !== 'Enter' || ev.target.id !== 'assist-texto') return;
    ev.preventDefault();
    caixa.querySelector('[data-continuar-texto], [data-adicionar]')?.click();
  }

  function ligar(el) {
    el.addEventListener('click', (ev) => { if (ativo()) aoClicar(ev); });
    el.addEventListener('change', (ev) => { if (ativo()) aoMudar(ev); });
    el.addEventListener('keydown', (ev) => { if (ativo()) aoTeclar(ev); });
  }
  const ativo = () => Boolean(A()?.ativo) && caixa?.isConnected && caixa.querySelector('.assist-barra, .assist-fim, .montar');
  // (o ecrã "Confirma o que encontrámos" usa .assist-fim, por isso também conta como ativo)

  /** Botão "voltar" do telemóvel: volta uma pergunta (só se já estávamos nas perguntas). */
  function aoVoltarNoTelemovel() {
    if (ampliadoAberto()) { fecharEstilo(); return true; }
    if (!A()?.ativo || !caixa?.isConnected) return false;
    if (A().pos <= 0 && !(melhorar() && A().etapa !== 'confirmar')) return false;
    voltar();
    return true;
  }

  return { desenhar, ligar, aoVoltarNoTelemovel };
}
