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
export const TIPOS = { anuncio: 'Sim, vi um anúncio', espontanea: 'Não, é uma candidatura espontânea', estagio: 'É para um estágio' };
const ONDE = ['Jornal', 'Facebook', 'LinkedIn', 'Site da empresa', 'Indicação de alguém', 'Rádio ou televisão'];
const PORQUE = {
  'A reputação da empresa': 'pela reputação e credibilidade que a empresa tem no mercado',
  'A área em que quero crescer': 'pela possibilidade de crescer profissionalmente nesta área',
  'A qualidade dos serviços ou produtos': 'pela qualidade dos serviços e produtos que oferece',
  'A oportunidade de aprender': 'pela oportunidade de aprender e desenvolver novas competências',
};
const QUALIDADES = ['Organização', 'Pontualidade', 'Responsabilidade', 'Trabalho em equipa', 'Boa comunicação', 'Vontade de aprender', 'Honestidade', 'Trabalho sob pressão'];
const DISPONIBILIDADE = { Imediata: 'Tenho disponibilidade imediata', 'Aviso prévio de 30 dias': 'Posso começar após um aviso prévio de 30 dias', 'A combinar': '' };
const DESTINO = ['Direcção de Recursos Humanos', 'Departamento de Recursos Humanos', 'Direcção-Geral'];

/**
 * Perguntas da carta (uma por ecrã). `ctx` = { cv, generoConhecido }.
 * tipo: opcoes | multi | texto. `saltar` = pode ficar em branco.
 */
export const PERGUNTAS_CARTA = {
  tipo: { tipo: 'opcoes', pergunta: 'Estás a responder a um anúncio de vaga?', opcoes: () => Object.values(TIPOS) },
  genero: { tipo: 'opcoes', pergunta: 'A carta deve ser escrita no masculino ou no feminino?', ajuda: 'Serve só para escrever bem (ex.: "licenciado" / "licenciada").', opcoes: () => ['Masculino', 'Feminino'] },
  vaga: { tipo: 'texto', pergunta: (r) => (r.tipo === TIPOS.anuncio ? 'A que vaga te candidatas?' : r.tipo === TIPOS.estagio ? 'Em que área queres fazer o estágio?' : 'Em que área ou função gostarias de trabalhar?'), ph: 'ex.: Assistente Administrativo', obrigatorio: true },
  empresa: { tipo: 'texto', pergunta: 'Qual é o nome da empresa?', ajuda: 'Escreve exatamente como a empresa escreve (confirma no anúncio).', ph: 'ex.: Banco Exemplo', obrigatorio: true },
  destino: { tipo: 'opcoes', pergunta: 'A quem é dirigida a carta?', ajuda: 'Se o anúncio indicar, usa o que lá está. Na dúvida, escolhe Recursos Humanos.', opcoes: () => DESTINO, outro: true },
  onde: { tipo: 'opcoes', pergunta: 'Onde viste a vaga?', opcoes: () => ONDE, saltar: 'Prefiro não dizer' },
  porque: { tipo: 'multi', max: 2, pergunta: 'Porque queres trabalhar nesta empresa?', ajuda: 'Escolhe 1 ou 2.', opcoes: () => Object.keys(PORQUE), saltar: 'Saltar' },
  fortes: { tipo: 'multi', max: 3, pergunta: 'Quais são os teus pontos mais fortes para esta vaga?', ajuda: 'Escolhe até 3.', opcoes: (r, cv) => [...new Set([...(cv.competencias || []).filter(tem).slice(0, 8), ...QUALIDADES])] },
  resultado: { tipo: 'texto', pergunta: 'Há algum resultado de que te orgulhas?', ajuda: 'Opcional. Escreve só o que é verdade, por palavras tuas. Ex.: "atendia cerca de 40 clientes por dia".', ph: 'ex.: organizei o arquivo de todo o departamento', saltar: 'Não, saltar' },
  disponibilidade: { tipo: 'opcoes', pergunta: 'Quando podes começar?', opcoes: () => Object.keys(DISPONIBILIDADE) },
};

/** Sequência de perguntas (muda com as respostas: "onde viste" só para anúncios; género só se o CV não o diz). */
export function sequenciaCarta(r, { generoConhecido = false } = {}) {
  const s = ['tipo'];
  if (!generoConhecido) s.push('genero');
  s.push('vaga', 'empresa', 'destino');
  if (r.tipo === TIPOS.anuncio) s.push('onde');
  s.push('porque', 'fortes', 'resultado', 'disponibilidade');
  return s;
}

// ---------------------------------------------------------------- montar a carta
const CARGOS_TECNICOS = /\b(motorista|condutor|serralheir|soldador|pedreir|electricist|eletricist|mec[aâ]nic|canalizador|carpinteir|pintor|empregad[oa] de mesa|empregad[oa] de limpeza|cozinheir|ajudante|seguran[cç]a|guarda|estafeta|fiel de armaz[eé]m|operador de m[aá]quinas|t[eé]cnico de frio|jardineir|servente|barman|repositor)/i;

/** Qual das 5 cartas: anúncio, primeiro emprego, espontânea, estágio ou técnica/operacional. */
export function tipoDeCarta(cv, r) {
  if (r.tipo === TIPOS.estagio) return 'estagio';
  if (r.tipo === TIPOS.espontanea) return 'espontanea';
  const exps = (cv.experiencias || []).filter((e) => tem(e.cargo));
  if (!exps.length) return 'primeiro';
  if (CARGOS_TECNICOS.test(`${r.vaga || ''} ${exps[0].cargo}`)) return 'tecnica';
  return 'anuncio';
}

const MASC = /^(banco|hospital|hotel|grupo|instituto|centro|supermercado|minist[eé]rio|conselho|fundo|gabinete|munic[ií]pio|escrit[oó]rio|restaurante|col[eé]gio|porto|aeroporto|programa|projecto|projeto|consórcio|consorcio|laborat[oó]rio|armaz[eé]m)\b/i;
/** "na Vodacom" / "no Banco X": a preposição certa conforme o nome da empresa. */
const em = (empresa) => (MASC.test(String(empresa).trim()) ? 'no' : 'na');
const de = (empresa) => (MASC.test(String(empresa).trim()) ? 'do' : 'da');
const a = (empresa) => (MASC.test(String(empresa).trim()) ? 'ao' : 'à');

function frasesFormacao(cv, g) {
  const f = (cv.formacao || []).find((x) => tem(x.curso));
  if (!f) return '';
  const curso = f.curso.trim();
  const onde = tem(f.instituicao) ? ` pelo ${f.instituicao}`.replace(/ pelo (Universidade|Escola|Faculdade|Academia|Instituição)/i, ' pela $1') : '';
  let m;
  if ((m = curso.match(/^Licenciatura em (.+)/i))) return `Sou ${g('licenciado', 'licenciada')} em ${m[1]}${onde}`;
  if ((m = curso.match(/^Mestrado em (.+)/i))) return `Sou ${g('mestre', 'mestre')} em ${m[1]}${onde}`;
  if ((m = curso.match(/^Bacharelato em (.+)/i))) return `Sou ${g('bacharel', 'bacharel')} em ${m[1]}${onde}`;
  if (/classe/i.test(curso)) return `Concluí a ${curso}${onde.replace(/^ pel([oa]) /, ' n$1 ')}`; // "na Escola…"
  if (/^curso/i.test(curso)) return `Concluí o ${curso}${onde}`;
  return `Tenho formação em ${curso}${onde}`;
}

const atual = (e) => !tem(e.fim) || /atual|actual|presente/i.test(e.fim);
/** Anos de experiência: do primeiro trabalho até hoje (se ainda trabalha) ou até ao último ano de trabalho. */
function anosDeExperiencia(exps) {
  const inicios = exps.map((e) => Number(e.inicio)).filter((n) => n > 1950);
  if (!inicios.length) return 0;
  const fins = exps.map((e) => (atual(e) ? new Date().getFullYear() : Number(e.fim) || Number(e.inicio))).filter((n) => n > 1950);
  return Math.max(0, Math.max(...fins) - Math.min(...inicios));
}
/** Cursos com artigo: "o Curso de Informática" (os outros ficam como a pessoa os escreveu). */
const comArtigo = (c) => (/^curso/i.test(c) ? `o ${c}` : c);

/**
 * Monta a carta: { destinatario, empresa, assunto, saudacao, paragrafos[], despedida }.
 * `r` = respostas às perguntas; `extra.genero` ('Masculino'/'Feminino') se veio do CV.
 */
export function montarCarta(cv, r, extra = {}) {
  const genero = r.genero || extra.genero || 'Masculino';
  const g = (m, f) => (genero === 'Feminino' ? f : m);
  const tipo = tipoDeCarta(cv, r);
  const empresa = semPonto(r.empresa) || 'a vossa empresa';
  const vaga = semPonto(r.vaga);
  const chave = `${cv.pessoal?.nome || ''}|${empresa}|${vaga}`;
  const exps = (cv.experiencias || []).filter((e) => tem(e.cargo));
  const anos = anosDeExperiencia(exps);
  // "Atendimento ao cliente" → "atendimento ao cliente"; nomes próprios ("Word", "Microsoft Excel", "Primavera") ficam como estão
  const comum = (f) => QUALIDADES.includes(f) || /^[A-ZÀ-Ý][a-zà-ÿ]+(\s+[a-zà-ÿ]+)+$/.test(f.trim());
  const fortes = (r.fortes || []).filter(tem).map((f) => (comum(f) ? minuscula(f) : f.trim()));
  const idiomas = (cv.idiomas || []).filter((i) => tem(i.idioma)).map((i) => i.idioma);
  const carta = (cv.extras || []).map((x) => x.titulo || '').find((t) => /carta de condu/i.test(t));
  const cursos = (cv.extras || []).map((x) => x.titulo || '').filter((t) => tem(t) && !/carta de condu/i.test(t));
  const porque = (r.porque || []).map((p) => PORQUE[p]).filter(Boolean);
  const ondeTxt = { Jornal: 'no jornal', Facebook: 'no Facebook', LinkedIn: 'no LinkedIn', 'Site da empresa': 'no vosso site', 'Indicação de alguém': 'através de uma indicação', 'Rádio ou televisão': 'na rádio ou televisão' }[r.onde] || '';
  // ", anunciada no jornal" — ou, quando foi alguém que indicou, ", de que tive conhecimento através de uma indicação"
  const anunciada = !ondeTxt ? '' : r.onde === 'Indicação de alguém' ? `, de que tive conhecimento ${ondeTxt}` : `, anunciada ${ondeTxt}`;
  const formacao = frasesFormacao(cv, g);
  const p = [];

  // 1) abertura
  if (tipo === 'espontanea') {
    p.push(variante(chave, 2)
      ? `Tenho acompanhado o trabalho ${de(empresa)} ${empresa} e venho, por este meio, apresentar a minha candidatura espontânea para a área de ${vaga}, caso exista ou venha a existir uma oportunidade compatível com o meu perfil.`
      : `Venho por este meio apresentar a minha candidatura espontânea ${a(empresa)} ${empresa}, para funções na área de ${vaga}, por acreditar que o meu perfil se pode ajustar às necessidades da vossa equipa.`);
  } else if (tipo === 'estagio') {
    p.push(`Venho por este meio candidatar-me a um estágio ${em(empresa)} ${empresa}, na área de ${vaga}, por considerar que é o lugar certo para pôr em prática o que aprendi na minha formação e continuar a aprender.`);
  } else if (tipo === 'primeiro') {
    p.push(ondeTxt
      ? `Tomei conhecimento da vaga de ${vaga} ${em(empresa)} ${empresa}${anunciada ? `${anunciada},` : ''} e venho, por este meio, apresentar a minha candidatura, com a vontade de dar os primeiros passos na minha carreira numa empresa de referência.`
      : `Venho por este meio apresentar a minha candidatura à vaga de ${vaga} ${em(empresa)} ${empresa}, com a vontade de dar os primeiros passos na minha carreira numa empresa de referência.`);
  } else if (tipo === 'tecnica') {
    p.push(`Venho por este meio candidatar-me à vaga de ${vaga} ${em(empresa)} ${empresa}${anunciada}.`);
  } else {
    p.push(variante(chave, 2)
      ? `Tomei conhecimento da vaga de ${vaga} ${em(empresa)} ${empresa}${anunciada ? `${anunciada},` : ''} e venho, por este meio, apresentar a minha candidatura, por acreditar que o meu percurso pode contribuir para o trabalho da vossa equipa.`
      : `Venho por este meio apresentar a minha candidatura à vaga de ${vaga} ${em(empresa)} ${empresa}${anunciada}, por acreditar que a minha experiência pode contribuir para o crescimento da vossa equipa.`);
  }

  // 2) experiência (ou formação, para quem ainda não trabalhou)
  if (exps.length && tipo !== 'estagio') {
    const [e0, ...resto] = exps;
    // com vários trabalhos, os anos contam o percurso todo ("experiência profissional"), não só o cargo atual
    const varios = resto.length > 0;
    const qual = varios ? 'profissional' : `como ${e0.cargo.trim()}`;
    const base = anos >= 1 ? `tenho ${anos === 1 ? '1 ano' : `${anos > 10 ? 'mais de 10' : anos} anos`} de experiência ${qual}` : `tenho experiência ${qual}`;
    const inicio = formacao ? `${formacao} e ${base}` : base.charAt(0).toUpperCase() + base.slice(1);
    let t = `${inicio}.`;
    const comoE0 = varios ? ` como ${e0.cargo.trim()}` : '';
    if (tem(e0.empresa)) t += atual(e0) ? ` Actualmente trabalho${comoE0} ${em(e0.empresa)} ${e0.empresa}` : ` Trabalhei${comoE0} ${em(e0.empresa)} ${e0.empresa}`;
    else if (varios) t += atual(e0) ? ` Actualmente trabalho${comoE0}` : ` O meu último trabalho foi${comoE0}`;
    const tarefas = (e0.tarefas || []).filter(tem).slice(0, tipo === 'tecnica' ? 2 : 3).map((x) => minuscula(semPonto(x)));
    if (tem(e0.empresa) || varios) t += '.';
    if (tarefas.length) t += ` Ao longo deste percurso, ${juntar(tarefas)}.`;
    const anteriores = resto.slice(0, 2).map((e) => `${e.cargo.trim()}${tem(e.empresa) ? ` ${em(e.empresa)} ${e.empresa}` : ''}`);
    if (anteriores.length && tipo !== 'tecnica') t += ` Anteriormente, trabalhei como ${juntar(anteriores)}.`;
    p.push(t);
  } else {
    const t = [formacao ? `${formacao}.` : ''];
    if (exps.length && tipo === 'estagio') t.push(`Tenho também alguma experiência prática como ${exps[0].cargo.trim()}${tem(exps[0].empresa) ? ` ${em(exps[0].empresa)} ${exps[0].empresa}` : ''}.`);
    if (cursos.length) t.push(`Complementei a minha formação com ${juntar(cursos.slice(0, 3).map((c) => comArtigo(semPonto(c))))}.`);
    if (tipo !== 'espontanea' && tipo !== 'anuncio') t.push(`Apesar de estar no início do meu percurso profissional, tenho vontade de aprender e de mostrar o meu valor com dedicação.`);
    const txt = t.filter(tem).join(' ');
    if (txt) p.push(txt);
  }

  // 3) pontos fortes, resultado, línguas e carta de condução
  const p3 = [];
  if (fortes.length) p3.push(fortes.length === 1 ? `Destaco o meu ponto forte: ${fortes[0]}.` : `Destaco os meus pontos fortes: ${juntar(fortes)}.`);
  if (tem(r.resultado)) p3.push(`No meu percurso, ${minuscula(semPonto(r.resultado))}.`);
  const extrasTxt = [];
  if (idiomas.length) extrasTxt.push(`falo ${juntar(idiomas.map(minuscula))}`);
  if (carta) extrasTxt.push(`tenho ${minuscula(semPonto(carta))}`);
  if (exps.length && cursos.length && tipo !== 'primeiro') extrasTxt.push(`fiz ${juntar(cursos.slice(0, 2).map((c) => comArtigo(semPonto(c))))}`);
  if (extrasTxt.length) p3.push(`Além disso, ${juntar(extrasTxt)}.`);
  if (p3.length) p.push(p3.join(' '));

  // 4) porquê esta empresa (não na carta técnica, que é curta e direta)
  if (porque.length && tipo !== 'tecnica') {
    p.push(`Escolhi candidatar-me ${a(empresa)} ${empresa} ${juntar(porque)}. Sou uma pessoa dedicada e comprometida com o trabalho, e acredito que posso acrescentar valor à vossa equipa.`);
  }

  // 5) fecho
  const disp = DISPONIBILIDADE[r.disponibilidade] || '';
  if (tipo === 'espontanea') {
    p.push(`${disp ? `${disp} e fico` : 'Fico'} à vossa disposição para uma conversa, caso surja uma oportunidade compatível com o meu perfil. Segue em anexo o meu Curriculum Vitae.`);
  } else {
    p.push(`${disp ? `${disp} e coloco-me` : 'Coloco-me'} à vossa disposição para uma entrevista. Segue em anexo o meu Curriculum Vitae.`);
  }

  const assunto = tipo === 'espontanea' ? `Candidatura espontânea – ${vaga}` : tipo === 'estagio' ? `Candidatura a estágio – ${vaga}` : `Candidatura à vaga de ${vaga}`;
  return {
    destinatario: semPonto(r.destino) || 'Direcção de Recursos Humanos',
    empresa: r.empresa ? semPonto(r.empresa) : '',
    assunto,
    saudacao: 'Exmo(a). Senhor(a),',
    paragrafos: p,
    despedida: 'Com os melhores cumprimentos,',
    tipo,
  };
}
