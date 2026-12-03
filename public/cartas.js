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
 * Monta a carta: { destinatario, empresa, assunto, saudacao, paragrafos[], despedida }.
 * Estrutura de uma carta formal: 1) motivo da carta; 2) formação e percurso; 3) competências e valor;
 * 4) interesse pela empresa; 5) disponibilidade e pedido de entrevista.
 * `r` = respostas às perguntas; `extra.genero` ('Masculino'/'Feminino') se veio do CV.
 */
export function montarCarta(cv, r, extra = {}) {
  const genero = r.genero || extra.genero || 'Masculino';
  const g = (m, f) => (genero === 'Feminino' ? f : m);
  const tipo = tipoDeCarta(cv, r);
  const empresa = semPonto(r.empresa) || 'a vossa empresa';
  const vaga = semPonto(r.vaga);
  const chave = `${cv.pessoal?.nome || ''}|${empresa}|${vaga}`;
  const exps = (cv.experiencias || []).filter((e) => tem(e.cargo)).map((e) => ({ ...e, cargo: semPonto(e.cargo), empresa: semPonto(e.empresa) }));
  const anos = anosDeExperiencia(exps);
  const fortes = (r.fortes || []).filter(tem).map(comum);
  const carta = (cv.extras || []).map((x) => x.titulo || '').find((t) => /carta de condu/i.test(t));
  const cursos = (cv.extras || []).map((x) => semPonto(x.titulo || '')).filter((t) => tem(t) && !/carta de condu/i.test(t));
  const porque = (r.porque || []).map((p) => PORQUE[p]).filter(Boolean);
  const ondeTxt = { Jornal: 'no jornal', 'Site de emprego': 'num site de emprego', Facebook: 'no Facebook', LinkedIn: 'no LinkedIn', 'Site da empresa': 'no vosso site', 'Indicação de alguém': 'através de uma indicação', 'Rádio ou televisão': 'na rádio ou televisão' }[r.onde] || '';
  // ", publicada no jornal" — ou, quando foi alguém que indicou, ", de que tive conhecimento através de uma indicação"
  const fonte = !ondeTxt ? '' : r.onde === 'Indicação de alguém' ? `, de que tive conhecimento ${ondeTxt}` : `, publicada ${ondeTxt}`;
  const formacao = frasesFormacao(cv, g);
  const p = [];

  // 1) motivo da carta
  if (tipo === 'espontanea') {
    p.push(variante(chave, 2)
      ? `Tenho acompanhado o trabalho desenvolvido ${pel(empresa)} ${empresa} e venho, por este meio, apresentar a minha candidatura espontânea para funções na área de ${vaga}, caso exista ou venha a existir uma oportunidade compatível com o meu perfil.`
      : `Venho por este meio apresentar a minha candidatura espontânea ${a(empresa)} ${empresa}, para funções na área de ${vaga}, por acreditar que o meu perfil se ajusta às necessidades da vossa equipa.`);
  } else if (tipo === 'estagio') {
    p.push(`Venho por este meio manifestar o meu interesse em realizar um estágio ${em(empresa)} ${empresa}, na área de ${vaga}.`);
  } else if (tipo === 'primeiro') {
    p.push(`Venho por este meio apresentar a minha candidatura à vaga de ${vaga} ${em(empresa)} ${empresa}${fonte}, com a vontade de iniciar a minha carreira numa instituição de referência.`);
  } else if (tipo === 'tecnica') {
    p.push(`Venho por este meio candidatar-me à vaga de ${vaga} ${em(empresa)} ${empresa}${fonte}.`);
  } else {
    p.push(variante(chave, 2)
      ? `Tomei conhecimento da vaga de ${vaga} ${em(empresa)} ${empresa}${fonte ? `${fonte},` : ''} e venho, por este meio, apresentar a minha candidatura, por acreditar que o meu percurso pode contribuir para o trabalho da vossa equipa.`
      : `Venho por este meio apresentar a minha candidatura à vaga de ${vaga} ${em(empresa)} ${empresa}${fonte}, por acreditar que a minha experiência pode contribuir para o crescimento da vossa equipa.`);
  }

  // 2) formação e percurso
  const p2 = [];
  if (exps.length) {
    const [e0, ...resto] = exps;
    const comDatas = exps.some((e) => tem(e.inicio));
    const qual = exps.length > 1 ? 'profissional' : `como ${e0.cargo}`;
    const base = anos >= 1 ? `conto com ${anos === 1 ? '1 ano' : `${anos > 10 ? 'mais de 10' : anos} anos`} de experiência ${qual}` : `tenho experiência ${qual}`;
    p2.push(formacao ? `${formacao} e ${base}.` : `${base[0].toUpperCase()}${base.slice(1)}.`);
    if (comDatas && atual(e0)) {
      p2.push(`Actualmente, exerço a função de ${e0.cargo}${tem(e0.empresa) ? ` ${em(e0.empresa)} ${e0.empresa}` : ''}.`);
      const ant = resto.slice(0, 2).map((e) => `${e.cargo}${tem(e.empresa) ? ` ${em(e.empresa)} ${e.empresa}` : ''}`);
      if (ant.length && tipo !== 'tecnica') p2.push(`Anteriormente, trabalhei como ${juntar(ant)}.`);
    } else if (exps.length > 1) {
      // sem datas (ou já não trabalha): o percurso, pela ordem do CV
      const funcoes = exps.slice(0, 3).map((e) => `${e.cargo}${tem(e.empresa) ? ` ${em(e.empresa)} ${e.empresa}` : ''}`);
      p2.push(`Ao longo do meu percurso, desempenhei funções como ${juntar(funcoes)}.`);
    } else if (tem(e0.empresa)) {
      p2.push(`Trabalhei como ${e0.cargo} ${em(e0.empresa)} ${e0.empresa}.`);
    }
    const tarefas = (e0.tarefas || []).filter((x) => tem(x) && ehTarefaVerbo(x)).slice(0, tipo === 'tecnica' ? 2 : 3).map((x) => minuscula(semPonto(x)));
    if (tarefas.length) p2.push(`No exercício dessas funções, ${juntar(tarefas)}.`);
  } else if (formacao) {
    p2.push(`${formacao}.`);
  }
  if (!exps.length && cursos.length) p2.push(`Complementei a minha formação com ${juntar(cursos.slice(0, 3).map(comArtigo))}.`);
  if (!exps.length && tipo !== 'espontanea') p2.push('Embora esteja no início do meu percurso profissional, sou uma pessoa empenhada, com vontade de aprender e de demonstrar o meu valor.');
  if (tipo === 'estagio') p2.push('Este estágio seria uma oportunidade para aplicar os meus conhecimentos em contexto real de trabalho e continuar a desenvolver-me profissionalmente.');
  if (p2.length) p.push(p2.join(' '));

  // 3) competências e valor
  const p3 = [];
  if (fortes.length) p3.push(`${fortes.length === 1 ? 'Como ponto forte' : 'Como pontos fortes'}, destaco: ${juntar(fortes)}.`);
  if (tem(r.resultado)) p3.push(`No meu percurso, ${minuscula(semPonto(r.resultado))}.`);
  const idi = fraseIdiomas(cv);
  if (idi) p3.push(idi);
  if (carta) p3.push(`Possuo ${minuscula(semPonto(carta))}.`);
  if (exps.length && cursos.length && tipo !== 'tecnica') p3.push(`Frequentei ainda ${juntar(cursos.slice(0, 2).map(comArtigo))}.`);
  if (p3.length) p.push(p3.join(' '));

  // 4) interesse pela empresa (não na carta técnica, que é curta e direta)
  if (porque.length && tipo !== 'tecnica') {
    p.push(`O meu interesse ${pel(empresa)} ${empresa} deve-se ${juntar(porque)}. Considero-me uma pessoa dedicada e comprometida, e estou ${g('convicto', 'convicta')} de que posso contribuir para os objectivos da vossa equipa.`);
  }

  // 5) disponibilidade e pedido de entrevista
  const disp = DISPONIBILIDADE[r.disponibilidade] || '';
  if (tipo === 'espontanea') {
    p.push(`${disp ? `${disp} e fico` : 'Fico'} à vossa inteira disposição para uma entrevista, caso surja uma oportunidade compatível com o meu perfil. Agradeço desde já a atenção dispensada e junto o meu Curriculum Vitae.`);
  } else {
    p.push(`${disp ? `${disp} e coloco-me` : 'Coloco-me'} à vossa inteira disposição para uma entrevista, em data a combinar. Agradeço desde já a atenção dispensada e junto o meu Curriculum Vitae.`);
  }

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
