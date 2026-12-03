// CVCerto — carta de candidatura SEM IA: perguntas simples + texto montado pelo código.
// 5 situações (anúncio, primeiro emprego, espontânea, estágio, função técnica/operacional).
// Usa SÓ o que está no CV e nas respostas: nunca inventa empresas, cargos, datas, números nem resultados.
// Devolve texto simples (o HTML escapa tudo em cv.js).

const tem = (v) => String(v ?? '').trim() !== '';
const minuscula = (t) => (t && !/^[A-ZÀ-Ý]{2}/.test(t) ? t[0].toLowerCase() + t.slice(1) : t);
const semPonto = (t) => String(t || '').trim().replace(/[.;:,]+$/, '');
function juntar(lista) {
  const l = lista.filter(tem);
  return l.length <= 1 ? l.join('') : `${l.slice(0, -1).join(', ')} e ${l.at(-1)}`;
}
/** Escolha estável entre variantes: a mesma pessoa e empresa têm sempre a mesma carta; pessoas diferentes, cartas diferentes. */
function variante(chave, n) {
  let h = 0;
  for (const c of String(chave)) h = (h * 31 + c.charCodeAt(0)) >>> 0;
  return h % n;
}

// ---------------------------------------------------------------- perguntas
export const TIPOS = { anuncio: 'Resposta a um anúncio de vaga', espontanea: 'Candidatura espontânea (sem anúncio)', estagio: 'Pedido de estágio' };
// respostas guardadas com os textos antigos continuam a valer
const TIPOS_ANTIGOS = { 'Sim, vi um anúncio': TIPOS.anuncio, 'Não, é uma candidatura espontânea': TIPOS.espontanea, 'É para um estágio': TIPOS.estagio };
const tipoDe = (r) => TIPOS_ANTIGOS[r?.tipo] || r?.tipo;
const ONDE = ['Jornal', 'Site de emprego', 'Site da empresa', 'Facebook', 'LinkedIn', 'Indicação de alguém', 'Rádio ou televisão'];
const PORQUE = {
  'A reputação da empresa': 'à reputação e credibilidade de que goza no mercado',
  'A área em que quero crescer': 'à possibilidade de crescer profissionalmente nesta área',
  'A qualidade dos serviços ou produtos': 'à qualidade dos serviços e produtos que oferece',
  'A oportunidade de aprender': 'à oportunidade de aprender e de desenvolver novas competências',
};
const QUALIDADES = ['Organização', 'Pontualidade', 'Responsabilidade', 'Trabalho em equipa', 'Boa comunicação', 'Vontade de aprender', 'Honestidade', 'Trabalho sob pressão'];
const DISPONIBILIDADE = { Imediata: 'Tenho disponibilidade imediata', 'Aviso prévio de 30 dias': 'Posso iniciar funções após um aviso prévio de 30 dias', 'A combinar': '' };
const DESTINO = ['Direcção de Recursos Humanos', 'Departamento de Recursos Humanos', 'Direcção-Geral'];

/**
 * Perguntas da carta (uma por ecrã). `ctx` = { cv, generoConhecido }.
 * tipo: opcoes | multi | texto. `saltar` = pode ficar em branco. Cada pergunta diz PORQUE se pergunta.
 */
export const PERGUNTAS_CARTA = {
  tipo: { tipo: 'opcoes', pergunta: 'Que tipo de carta precisas?', ajuda: 'Cada situação tem uma carta com estrutura própria: a resposta a um anúncio, a candidatura espontânea e o pedido de estágio escrevem-se de maneira diferente.', opcoes: () => Object.values(TIPOS) },
  genero: { tipo: 'opcoes', pergunta: 'A carta deve ser escrita no masculino ou no feminino?', ajuda: 'Serve só para a concordância (ex.: "licenciado" / "licenciada").', opcoes: () => ['Masculino', 'Feminino'] },
  vaga: {
    tipo: 'texto', obrigatorio: true,
    pergunta: (r) => (tipoDe(r) === TIPOS.anuncio ? 'Qual é a vaga a que te candidatas?' : tipoDe(r) === TIPOS.estagio ? 'Em que área pretendes fazer o estágio?' : 'Para que área ou função te queres candidatar?'),
    ajuda: (r) => (tipoDe(r) === TIPOS.anuncio ? 'Escreve o nome da vaga exatamente como aparece no anúncio: é o que o recrutador procura no assunto da carta.' : 'Escreve a área de forma simples e clara.'),
    ph: (r) => (tipoDe(r) === TIPOS.anuncio ? 'ex.: Assistente Administrativo' : 'ex.: Recursos Humanos'),
  },
  empresa: { tipo: 'texto', pergunta: 'Qual é o nome da empresa ou instituição?', ajuda: 'Escreve exatamente como a empresa o escreve (confirma no anúncio ou no site).', ph: 'ex.: Banco Exemplo', obrigatorio: true },
  destino: { tipo: 'opcoes', pergunta: 'A quem deve ser dirigida a carta?', ajuda: 'Se o anúncio indicar, usa o que lá está. Na dúvida, escolhe a Direcção de Recursos Humanos.', opcoes: () => DESTINO, outro: true },
  onde: { tipo: 'opcoes', pergunta: 'Onde viste o anúncio?', ajuda: 'Indicar onde viste a vaga mostra atenção ao processo de recrutamento.', opcoes: () => ONDE, saltar: 'Prefiro não indicar' },
  porque: { tipo: 'multi', max: 2, pergunta: 'O que te atrai nesta empresa?', ajuda: 'Escolhe 1 ou 2. Os recrutadores valorizam quem sabe porque escolheu a empresa.', opcoes: () => Object.keys(PORQUE), saltar: 'Saltar' },
  fortes: { tipo: 'multi', max: 3, pergunta: 'Que pontos fortes queres destacar?', ajuda: 'Escolhe até 3, de preferência ligados ao que a vaga pede.', opcoes: (r, cv) => [...new Set([...(cv.competencias || []).filter(tem).slice(0, 8), ...QUALIDADES])] },
  resultado: { tipo: 'texto', pergunta: 'Tens algum resultado concreto que queiras referir?', ajuda: 'Opcional, mas uma carta com um facto concreto destaca-se. Escreve só o que é verdade, por palavras tuas. Ex.: "atendia cerca de 40 clientes por dia".', ph: 'ex.: organizei o arquivo de todo o departamento', saltar: 'Não, saltar' },
  disponibilidade: { tipo: 'opcoes', pergunta: (r) => (tipoDe(r) === TIPOS.estagio ? 'Quando podes começar o estágio?' : 'Quando podes começar a trabalhar?'), opcoes: () => Object.keys(DISPONIBILIDADE) },
};

/** Sequência de perguntas (muda com as respostas: "onde viste" só para anúncios; género só se o CV não o diz). */
export function sequenciaCarta(r, { generoConhecido = false } = {}) {
  const s = ['tipo'];
  if (!generoConhecido) s.push('genero');
  s.push('vaga', 'empresa', 'destino');
  if (tipoDe(r) === TIPOS.anuncio) s.push('onde');
  s.push('porque', 'fortes', 'resultado', 'disponibilidade');
  return s;
}

// ---------------------------------------------------------------- montar a carta
const CARGOS_TECNICOS = /\b(motorista|condutor|serralheir|soldador|pedreir|electricist|eletricist|mec[aâ]nic|canalizador|carpinteir|pintor|empregad[oa] de mesa|empregad[oa] de limpeza|cozinheir|ajudante|seguran[cç]a|guarda|estafeta|fiel de armaz[eé]m|operador de m[aá]quinas|t[eé]cnico de frio|jardineir|servente|barman|repositor)/i;

/** Qual das 5 cartas: anúncio, primeiro emprego, espontânea, estágio ou técnica/operacional. */
export function tipoDeCarta(cv, r) {
  if (tipoDe(r) === TIPOS.estagio) return 'estagio';
  if (tipoDe(r) === TIPOS.espontanea) return 'espontanea';
  const exps = (cv.experiencias || []).filter((e) => tem(e.cargo));
  if (!exps.length) return 'primeiro';
  if (CARGOS_TECNICOS.test(`${r.vaga || ''} ${exps[0].cargo}`)) return 'tecnica';
  return 'anuncio';
}

const MASC = /^(banco|hospital|hotel|grupo|instituto|centro|supermercado|minist[eé]rio|conselho|fundo|gabinete|munic[ií]pio|escrit[oó]rio|restaurante|col[eé]gio|porto|aeroporto|programa|projecto|projeto|consórcio|consorcio|laborat[oó]rio|armaz[eé]m)\b/i;
/** "na Vodacom" / "no Banco X": a preposição certa conforme o nome da empresa. */
const em = (empresa) => (MASC.test(String(empresa).trim()) ? 'no' : 'na');
const pel = (empresa) => (MASC.test(String(empresa).trim()) ? 'pelo' : 'pela');
const a = (empresa) => (MASC.test(String(empresa).trim()) ? 'ao' : 'à');

function frasesFormacao(cv, g) {
  const f = (cv.formacao || []).find((x) => tem(x.curso));
  if (!f) return '';
  const curso = semPonto(f.curso);
  const onde = tem(f.instituicao) ? ` pelo ${semPonto(f.instituicao)}`.replace(/ pelo (Universidade|Escola|Faculdade|Academia|Instituição)/i, ' pela $1') : '';
  let m;
  if ((m = curso.match(/^Licenciatura em (.+)/i))) return `Sou ${g('licenciado', 'licenciada')} em ${m[1]}${onde}`;
  if ((m = curso.match(/^Mestrado em (.+)/i))) return `Sou mestre em ${m[1]}${onde}`;
  if ((m = curso.match(/^Doutoramento em (.+)/i))) return `Sou ${g('doutorado', 'doutorada')} em ${m[1]}${onde}`;
  if ((m = curso.match(/^Bacharelato em (.+)/i))) return `Sou bacharel em ${m[1]}${onde}`;
  if (/classe/i.test(curso)) return `Concluí a ${curso}${onde.replace(/^ pel([oa]) /, ' n$1 ')}`; // "na Escola…"
  if (/^curso/i.test(curso)) return `Concluí o ${curso}${onde}`;
  return `Tenho formação em ${curso}${onde}`;
}

/** Trabalho atual: só quando há datas e o fim é "Atual" (sem datas não se sabe). */
const atual = (e) => /atual|actual|presente/i.test(e.fim || '') || (tem(e.inicio) && !tem(e.fim));
/** Anos de experiência: do primeiro trabalho até hoje (se ainda trabalha) ou até ao último ano de trabalho. */
function anosDeExperiencia(exps) {
  const inicios = exps.map((e) => Number(e.inicio)).filter((n) => n > 1950);
  if (!inicios.length) return 0;
  const fins = exps.map((e) => (atual(e) ? new Date().getFullYear() : Number(e.fim) || Number(e.inicio))).filter((n) => n > 1950);
  return Math.max(0, Math.max(...fins) - Math.min(...inicios));
}
/** Cursos com artigo: "o Curso de Informática" (os outros ficam como a pessoa os escreveu). */
const comArtigo = (c) => (/^curso/i.test(c) ? `o ${c}` : c);
/** Tarefas que começam por um verbo no passado ("Atendi…", "Organizei…", "Fiz…") cabem na frase; as outras não. */
const ehTarefaVerbo = (t) => /^(\p{L}+(ei|i|ou)|fiz|fui|tive|pus|dei|vi)\b/iu.test(String(t).trim());
/** Nomes próprios e programas ficam como estão ("Word", "Microsoft Excel", "SAP"); o resto em minúscula. */
const PROPRIOS = /\b(word|excel|powerpoint|office|outlook|windows|primavera|phc|sap|autocad|photoshop|canva|google|linux|python|java|internet|m-?pesa|e-?mola)\b/i;
const comum = (f) => (PROPRIOS.test(f) || /^\p{Lu}{2,}/u.test(f.trim()) ? f.trim() : minuscula(f.trim()));
const FLUENTE = /nativ|fluent|avan|materna/i;

/** "Comunico fluentemente em português e changana e tenho conhecimentos básicos de inglês." (só se houver mais do que o português) */
function fraseIdiomas(cv) {
  const idi = (cv.idiomas || []).filter((i) => tem(i.idioma));
  if (idi.length < 2) return '';
  const nome = (i) => minuscula(semPonto(i.idioma));
  const fluentes = idi.filter((i) => !tem(i.nivel) || FLUENTE.test(i.nivel)).map(nome);
  const outros = idi.filter((i) => tem(i.nivel) && !FLUENTE.test(i.nivel));
  const partes = [];
  if (fluentes.length) partes.push(`comunico fluentemente em ${juntar(fluentes)}`);
  for (const [re, txt] of [[/interm/i, 'intermédios'], [/b[aá]sic/i, 'básicos']]) {
    const l = outros.filter((i) => re.test(i.nivel)).map(nome);
    if (l.length) partes.push(`tenho conhecimentos ${txt} de ${juntar(l)}`);
  }
  if (!partes.length) return '';
  const t = juntar(partes);
  return `${t[0].toUpperCase()}${t.slice(1)}.`;
}

/**
 * Qualidades pessoais: dizem-se com artigo ("Distingo-me pela organização e pelo espírito de equipa").
 * As da lista têm a forma certa escrita à mão; outras escritas pela pessoa só entram aqui se começarem
 * por um substantivo conhecido (senão ficam com as competências, tal como estão).
 */
const QUALIDADE_FRASE = {
  Organização: 'pela organização', Pontualidade: 'pela pontualidade', Responsabilidade: 'pelo sentido de responsabilidade',
  'Trabalho em equipa': 'pelo espírito de equipa', 'Boa comunicação': 'pela facilidade de comunicação',
  'Vontade de aprender': 'pela vontade de aprender', Honestidade: 'pela honestidade', 'Trabalho sob pressão': 'pela capacidade de trabalhar sob pressão',
};
const QUALIDADE_FEM = /^(capacidade|facilidade|disponibilidade|criatividade|iniciativa|proactividade|proatividade|pontualidade|honestidade|integridade|organiza[cç][aã]o|dedica[cç][aã]o|discri[cç][aã]o|flexibilidade|empatia|lideran[cç]a|assiduidade|responsabilidade|vontade)\b/i;
const QUALIDADE_MASC = /^((alto|grande|forte|bom)\s+)?(sentido|esp[ií]rito|rigor|sigilo|dinamismo|empenho|profissionalismo|gosto|interesse)\b/i;
function fraseQualidade(f) {
  if (QUALIDADE_FRASE[f]) return QUALIDADE_FRASE[f];
  const t = minuscula(semPonto(f));
  if (QUALIDADE_FEM.test(t)) return `pela ${t}`;
  if (QUALIDADE_MASC.test(t)) return `pelo ${t}`;
  return '';
}

/**
 * Monta a carta: { destinatario, empresa, assunto, saudacao, paragrafos[], despedida }.
 * Estrutura de uma carta formal: 1) motivo da carta; 2) formação e percurso; 3) competências e qualidades;
 * 4) interesse pela empresa; 5) disponibilidade, pedido de entrevista e agradecimento.
 * Regras da linguagem: formal, sem frases feitas que não digam nada sobre a pessoa (nada de "sou dedicado e
 * comprometido"), sem pedidos ("por favor"), sem repetir expressões, ortografia antiga como nos documentos
 * oficiais de Moçambique e Angola ("Direcção", "actualmente", "objectivo"). Várias formas de dizer cada parte,
 * escolhidas de forma estável (a mesma pessoa e empresa têm sempre a mesma carta).
 * `r` = respostas às perguntas; `extra.genero` ('Masculino'/'Feminino') se veio do CV.
 */
export function montarCarta(cv, r, extra = {}) {
  const genero = r.genero || extra.genero || 'Masculino';
  const g = (m, f) => (genero === 'Feminino' ? f : m);
  const tipo = tipoDeCarta(cv, r);
  const empresa = semPonto(r.empresa) || 'a vossa instituição';
  const vaga = semPonto(r.vaga);
  const chave = `${cv.pessoal?.nome || ''}|${empresa}|${vaga}`;
  const v = (parte, ...opcoes) => opcoes[variante(`${chave}|${parte}`, opcoes.length)];
  const exps = (cv.experiencias || []).filter((e) => tem(e.cargo)).map((e) => ({ ...e, cargo: semPonto(e.cargo), empresa: semPonto(e.empresa) }));
  const anos = anosDeExperiencia(exps);
  const fortesTodos = (r.fortes || []).filter(tem);
  const qualidades = fortesTodos.map(fraseQualidade).filter(Boolean);
  const competencias = fortesTodos.filter((f) => !fraseQualidade(f)).map(comum);
  const carta = (cv.extras || []).map((x) => x.titulo || '').find((t) => /carta de condu/i.test(t));
  const cursos = (cv.extras || []).filter((x) => x.tipo !== 'atividade').map((x) => semPonto(x.titulo || '')).filter((t) => tem(t) && !/carta de condu/i.test(t));
  const porque = (r.porque || []).map((p) => PORQUE[p]).filter(Boolean);
  const ondeTxt = { Jornal: 'no jornal', 'Site de emprego': 'num site de emprego', Facebook: 'no Facebook', LinkedIn: 'no LinkedIn', 'Site da empresa': 'no vosso site', 'Indicação de alguém': 'através de uma indicação', 'Rádio ou televisão': 'na rádio ou televisão' }[r.onde] || '';
  const indicacao = r.onde === 'Indicação de alguém';
  // ", publicada no jornal," — ou ", de que tive conhecimento através de uma indicação,"
  const fonte = !ondeTxt ? '' : indicacao ? `, de que tive conhecimento ${ondeTxt}` : `, publicada ${ondeTxt}`;
  const naEmpresa = `${em(empresa)} ${empresa}`;
  const formacao = frasesFormacao(cv, g);
  const p = [];

  // 1) motivo da carta
  if (tipo === 'espontanea') {
    p.push(v('abertura',
      `Venho por este meio apresentar a minha candidatura espontânea ${a(empresa)} ${empresa}, para funções na área de ${vaga}, caso exista ou venha a existir uma vaga compatível com o meu perfil.`,
      `Tenho acompanhado o trabalho desenvolvido ${pel(empresa)} ${empresa} e venho, por este meio, manifestar o meu interesse em integrar a instituição, na área de ${vaga}.`,
      `Dirijo-me a V. Exas. para apresentar a minha candidatura espontânea a funções na área de ${vaga} ${naEmpresa}, na eventualidade de surgir uma oportunidade compatível com o meu perfil.`));
  } else if (tipo === 'estagio') {
    p.push(v('abertura',
      `Venho por este meio manifestar o meu interesse em realizar um estágio ${naEmpresa}, na área de ${vaga}.`,
      `Dirijo-me a V. Exas. para solicitar a possibilidade de realizar um estágio ${naEmpresa}, na área de ${vaga}.`,
      `Venho por este meio apresentar a minha candidatura a um estágio na área de ${vaga} ${naEmpresa}.`));
  } else {
    const fim = tipo === 'primeiro' ? ', com o objectivo de iniciar a minha carreira profissional' : '';
    const opcoes = [
      `Tomei conhecimento da vaga de ${vaga} ${naEmpresa}${fonte ? `${fonte},` : ''} e venho, por este meio, apresentar a minha candidatura${fim}.`,
      `Venho por este meio apresentar a minha candidatura à vaga de ${vaga} ${naEmpresa}${fonte}${fim}.`,
    ];
    if (ondeTxt && !indicacao) opcoes.push(`Em resposta ao anúncio publicado ${ondeTxt} para a vaga de ${vaga} ${naEmpresa}, venho apresentar a minha candidatura${fim}.`);
    p.push(v('abertura', ...opcoes));
  }

  // 2) formação e percurso
  const p2 = [];
  if (exps.length) {
    const [e0, ...resto] = exps;
    const comDatas = exps.some((e) => tem(e.inicio));
    const qual = exps.length > 1 ? 'profissional' : `como ${e0.cargo}`;
    const verbo = v('anos', 'conto com', 'tenho', 'possuo');
    const base = anos >= 1 ? `${verbo} ${anos === 1 ? '1 ano' : `${anos > 10 ? 'mais de 10' : anos} anos`} de experiência ${qual}` : `tenho experiência ${qual}`;
    const funcao = (e) => `${e.cargo}${tem(e.empresa) ? ` ${em(e.empresa)} ${e.empresa}` : ''}`;
    // as tarefas ficam logo a seguir ao trabalho a que pertencem (o mais recente)
    const tarefas = (e0.tarefas || []).filter((x) => tem(x) && ehTarefaVerbo(x)).slice(0, tipo === 'tecnica' ? 2 : 3).map((x) => minuscula(semPonto(x)));
    const comTarefas = (nesta) => (tarefas.length ? ` ${nesta}, ${juntar(tarefas)}.` : '');
    if (comDatas && atual(e0)) {
      p2.push(formacao ? `${formacao} e ${base}.` : `${base[0].toUpperCase()}${base.slice(1)}.`);
      p2.push(`Actualmente, exerço a função de ${funcao(e0)}.${comTarefas('Nesta função')}`);
      const ant = resto.slice(0, 2).map(funcao);
      if (ant.length && tipo !== 'tecnica') p2.push(`Anteriormente, trabalhei como ${juntar(ant)}.`);
    } else if (exps.length > 1) {
      // sem datas (ou já não trabalha): o percurso, pela ordem do CV
      p2.push(formacao ? `${formacao} e ${base}.` : `${base[0].toUpperCase()}${base.slice(1)}.`);
      const funcoes = juntar(exps.slice(0, 3).map(funcao));
      p2.push(v('percurso', `Ao longo do meu percurso, desempenhei funções como ${funcoes}.`, `No meu percurso profissional, exerci funções como ${funcoes}.`));
      if (tarefas.length) p2.push(`Como ${e0.cargo}, ${juntar(tarefas)}.`);
    } else {
      // um só trabalho: "… experiência como Motorista, adquirida na Transportes Unidos." (sem repetir o cargo)
      const adquirida = tem(e0.empresa) ? `, adquirida ${em(e0.empresa)} ${e0.empresa}` : '';
      p2.push(`${formacao ? `${formacao} e ${base}` : `${base[0].toUpperCase()}${base.slice(1)}`}${adquirida}.${comTarefas('Nessa função')}`);
    }
  } else if (formacao) {
    p2.push(`${formacao}.`);
  }
  if (!exps.length && cursos.length) p2.push(`Complementei a minha formação com ${juntar(cursos.slice(0, 3).map(comArtigo))}.`);
  if (!exps.length && tipo !== 'espontanea' && tipo !== 'estagio') p2.push('Embora esteja no início do meu percurso profissional, estou preparad' + g('o', 'a') + ' para aprender e para assumir as responsabilidades da função.');
  if (tipo === 'estagio') p2.push('Este estágio permitir-me-ia aplicar os meus conhecimentos em contexto real de trabalho e continuar a desenvolver-me profissionalmente.');
  if (p2.length) p.push(p2.join(' '));

  // 3) competências e qualidades (ligadas à função), resultado, línguas, carta de condução e cursos
  const p3 = [];
  const paraFuncao = tipo === 'espontanea' || tipo === 'estagio' ? 'para esta área' : 'para esta função';
  if (competencias.length) p3.push(`Disponho de competências relevantes ${paraFuncao}, nomeadamente em ${juntar(competencias)}.`);
  if (qualidades.length) p3.push(`${competencias.length ? 'Distingo-me ainda' : 'Distingo-me'} ${juntar(qualidades)}.`);
  if (tem(r.resultado)) p3.push(`${v('resultado', 'No meu percurso', 'Ao longo do meu trabalho')}, ${minuscula(semPonto(r.resultado))}.`);
  const idi = fraseIdiomas(cv);
  if (idi) p3.push(idi);
  if (carta) p3.push(`Sou titular de ${minuscula(semPonto(carta))}.`);
  if (exps.length && cursos.length && tipo !== 'tecnica') p3.push(`Frequentei ainda ${juntar(cursos.slice(0, 2).map(comArtigo))}.`);
  if (p3.length) p.push(p3.join(' '));

  // 4) interesse pela empresa (não na carta técnica, que é curta e directa)
  if (porque.length && tipo !== 'tecnica') {
    const artigo = MASC.test(empresa) ? 'O' : 'A';
    p.push(v('interesse',
      `O meu interesse ${pel(empresa)} ${empresa} deve-se ${juntar(porque)}.`,
      `Escolhi candidatar-me ${a(empresa)} ${empresa} devido ${juntar(porque)}.`,
      `${artigo} ${empresa} desperta o meu interesse devido ${juntar(porque)}.`));
  }

  // 5) disponibilidade, entrevista e agradecimento
  const disp = DISPONIBILIDADE[r.disponibilidade] || '';
  const cv1 = 'Junto envio o meu Curriculum Vitae para vossa apreciação.';
  const entrevista = tipo === 'espontanea'
    ? `${disp ? `${disp} e fico` : 'Fico'} ao dispor de V. Exas. para uma entrevista, caso surja uma oportunidade compatível com o meu perfil.`
    : v('fecho', `${disp ? `${disp} e coloco-me` : 'Coloco-me'} à vossa inteira disposição para uma entrevista, em data a combinar.`,
      `${disp ? `${disp} e fico` : 'Fico'} ao dispor de V. Exas. para uma entrevista, em data e hora que considerem convenientes.`);
  p.push(`${v('ordem', `${cv1} ${entrevista}`, `${entrevista} ${cv1}`)} Agradeço desde já a atenção dispensada.`);

  const assunto = tipo === 'espontanea' ? `Candidatura espontânea – ${vaga}` : tipo === 'estagio' ? `Pedido de estágio – ${vaga}` : `Candidatura à vaga de ${vaga}`;
  return {
    destinatario: semPonto(r.destino) || 'Direcção de Recursos Humanos',
    empresa: r.empresa ? semPonto(r.empresa) : '',
    assunto,
    saudacao: 'Exmos. Senhores,',
    paragrafos: p,
    despedida: 'Com os melhores cumprimentos,',
    tipo,
  };
}
