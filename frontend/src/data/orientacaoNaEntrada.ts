/**
 * Material da primeira entrega (orientar na entrada), em revisão: rodada 25 da pesquisa, com ajustes nossos.
 * Nada aqui foi conferido pela Ouvidoria. Os códigos levam o prefixo da rodada para não se confundirem com os de
 * outras. A situação aponta a porta, o texto proposto e o que falta confirmar; não é regra de encaminhamento.
 */
export const LEITURA_EM = '2027-01-01';

const CARTA = 'https://www.joinville.sc.gov.br/servicos';
const FORMULARIO = 'https://ouvidoria-form.joinville.sc.gov.br';
export const cartaDo = (servico: string) => `${CARTA}/${servico}/`;

export const RELATORIOS = {
  ouvidoria2025: {
    nome: 'Relatório da Ouvidoria 2025, página 6',
    url: 'https://www.joinville.sc.gov.br/wp-content/uploads/2026/01/Relatorio-de-Manifestacoes-a-Ouvidoria-2025.pdf',
  },
} as const;

export interface Situacao {
  id: string;
  /** O que a pessoa quer. */
  quer: string;
  exemplo: string;
  cuidado: string;
  textos: string[];
  confirmar: string[];
}

export interface Porta {
  id: string;
  nome: string;
  /** Página da Carta que descreve o canal. */
  carta: string;
  /** Endereço direto do canal, quando é outro. */
  canal?: { nome: string; url: string };
  como: string;
  /** Prazo que a Carta promete. Null quando ela não diz; sem o campo, a porta não tem prazo próprio. */
  prazo?: string | null;
  situacoes: Situacao[];
}

const OUVIDORIA = 'registrar-manifestacao-a-ouvidoria';
const INFORMACAO = 'registrar-pedido-de-informacao';

/** As portas são nossas. As 12 situações vêm da pesquisa. */
export const PORTAS: Porta[] = [
  {
    id: 'informacao',
    nome: 'Pedido de informação',
    carta: INFORMACAO,
    canal: { nome: 'Formulário de acesso à informação', url: `${FORMULARIO}/Manifestation/CreateInformationRequest` },
    como: 'Formulário, 156, atendimento presencial ou correio.',
    prazo: 'Resposta em 20 dias, com mais 10 se precisar.',
    situacoes: [
      {
        id: 'R25_R01',
        quer: 'Um documento ou dado público',
        exemplo: 'Quero a relação de contratos de um período.',
        cuidado: 'Não perguntar o motivo nem exigir que a pessoa saiba qual área tem o documento.',
        textos: ['R25_T01', 'R25_T02'],
        confirmar: ['R25_V01', 'R25_V02', 'R25_V05'],
      },
      {
        id: 'R25_R05',
        quer: 'Saber de um pedido de informação já feito',
        exemplo: 'Tenho um pedido e quero saber o que aconteceu.',
        cuidado: 'A Carta diz que não há como consultar o andamento. Não prometer a consulta.',
        textos: ['R25_T05'],
        confirmar: ['R25_V04', 'R25_V05'],
      },
    ],
  },
  {
    id: 'dados',
    nome: 'Pedido sobre dados pessoais',
    carta: 'registrar-pedido-de-informacao-sobre-dados-pessoais',
    como: 'Mesmo formulário, 156 ou atendimento presencial. Pelo correio, não.',
    prazo: 'Resposta em 20 dias, com mais 10 se precisar.',
    situacoes: [
      {
        id: 'R25_R10',
        quer: 'Dados pessoais, próprios ou de outra pessoa',
        exemplo: 'O pedido envolve informação pessoal.',
        cuidado: 'Só a própria pessoa ou quem a representa pode pedir. Quem decide o acesso é o responsável, e não o atendente.',
        textos: ['R25_T10'],
        confirmar: ['R25_V02', 'R25_V07'],
      },
    ],
  },
  {
    id: 'recurso',
    nome: 'Recurso de pedido de informação',
    carta: 'apresentar-recurso-a-pedido-de-informacao',
    como: 'Formulário ou atendimento presencial. Por telefone e pelo correio, não.',
    prazo: 'A pessoa tem 10 dias para recorrer. A resposta sai em 5 dias.',
    situacoes: [
      {
        id: 'R25_R06',
        quer: 'Recorrer porque não teve resposta ou não concorda',
        exemplo: 'Não recebi resposta ou discordo dela.',
        cuidado: 'Não trocar o recurso por uma reclamação: a pessoa perderia um direito.',
        textos: ['R25_T06'],
        confirmar: ['R25_V05'],
      },
    ],
  },
  {
    id: 'ouvidoria',
    nome: 'Ouvidoria',
    carta: OUVIDORIA,
    canal: { nome: 'Formulário de ouvidoria', url: `${FORMULARIO}/` },
    como: 'Aplicativo Joinville Fácil, formulário, 156, atendimento presencial ou correio.',
    prazo: 'Resposta em 30 dias, com mais 30 se precisar. Não é o prazo do conserto.',
    situacoes: [
      {
        id: 'R25_R03',
        quer: 'Reclamar, denunciar, sugerir ou elogiar',
        exemplo: 'Quero relatar um problema no atendimento.',
        cuidado: 'Ajudar a escolher o tipo. Quem só quer elogiar não precisa informar lugar nem problema.',
        textos: ['R25_T03'],
        confirmar: ['R25_V03', 'R25_V06', 'R25_V07'],
      },
      {
        id: 'R25_R02',
        quer: 'Ajuda com um serviço',
        exemplo: 'Como encontro o serviço de que preciso?',
        cuidado: 'Mostrar a página do serviço, sem impedir o registro. Passar um link não é atender o pedido.',
        textos: ['R25_T01', 'R25_T04'],
        confirmar: ['R25_V01', 'R25_V03'],
      },
      {
        id: 'R25_R07',
        quer: 'Saber de uma manifestação já feita, ou discordar da resposta',
        exemplo: 'Quero completar ou discordar da resposta que recebi.',
        cuidado: 'Pelo aplicativo dá para acompanhar. Pelo formulário, a Carta manda registrar de novo com o número anterior.',
        textos: ['R25_T05'],
        confirmar: ['R25_V04', 'R25_V06'],
      },
    ],
  },
  {
    id: 'anonima',
    nome: 'Denúncia anônima',
    carta: OUVIDORIA,
    canal: { nome: 'Página da denúncia anônima', url: `${FORMULARIO}/DenunciaAnonima` },
    como: 'Página própria, ligada ao formulário da Ouvidoria. A Carta não fala dela.',
    prazo: null,
    situacoes: [
      {
        id: 'R25_R08',
        quer: 'Denunciar sem se identificar',
        exemplo: 'Quero denunciar sem dizer quem sou.',
        cuidado: 'Não prometer resposta nem sigilo total. Denúncia anônima é diferente de pedir proteção do nome.',
        textos: ['R25_T07'],
        confirmar: ['R25_V07'],
      },
    ],
  },
  {
    id: 'caj',
    nome: 'Companhia Águas de Joinville',
    carta: OUVIDORIA,
    canal: {
      nome: 'Canal da companhia',
      url: 'https://www.aguasdejoinville.com.br/?servico=registrar-manifestacao-a-ouvidoria',
    },
    como: 'Site da companhia, indicado na Carta. Nem a pesquisa nem nós conseguimos ler a página.',
    prazo: null,
    situacoes: [
      {
        id: 'R25_R09',
        quer: 'Tratar de água ou esgoto',
        exemplo: 'Quero relatar um problema com a companhia.',
        cuidado: 'Indicar o canal não é ter encaminhado. Não usar o prazo da Prefeitura para a companhia.',
        textos: ['R25_T08'],
        confirmar: ['R25_V08'],
      },
    ],
  },
  {
    id: 'pessoa',
    nome: 'Atendimento por pessoa',
    carta: OUVIDORIA,
    como: '156 ou térreo da Prefeitura, de segunda a sexta, das 8h às 18h, menos feriados e pontos facultativos.',
    situacoes: [
      {
        id: 'R25_R04',
        quer: 'Mais de uma coisa, ou ainda não sabe explicar',
        exemplo: 'Quero um documento e também reclamar da demora.',
        cuidado: 'Separar os assuntos sem fazer a pessoa repetir tudo. Falta a regra para ligar os dois registros.',
        textos: ['R25_T01', 'R25_T09'],
        confirmar: ['R25_V04', 'R25_V06'],
      },
      {
        id: 'R25_R11',
        quer: 'Ajuda para usar o formulário ou a internet',
        exemplo: 'Não consigo preencher o formulário.',
        cuidado: 'Dificuldade com a internet não é motivo para encerrar o pedido.',
        textos: ['R25_T11'],
        confirmar: ['R25_V01', 'R25_V09'],
      },
      {
        id: 'R25_R12',
        quer: 'Resolver algo sem saber quem cuida',
        exemplo: 'Não sei qual órgão cuida disso.',
        cuidado: 'Não dizer que uma Pasta recebeu antes de ela confirmar.',
        textos: ['R25_T09'],
        confirmar: ['R25_V03', 'R25_V06', 'R25_V08'],
      },
    ],
  },
];

export interface ExemploDeServico {
  id: string;
  servico: string;
  nome: string;
  pasta: string;
  /** Canal que a Carta do serviço diz. */
  canal: string;
  atencao: string;
  /** Lido por nós, e não pela pesquisa. */
  nosso?: boolean;
  nos94: boolean;
}

export const EXEMPLOS: ExemploDeServico[] = [
  {
    id: 'R25_E01',
    servico: 'reclamar-ou-sugerir-manutencao-de-iluminacao-publica',
    nome: 'Lâmpada apagada na rua',
    pasta: 'SEINFRA',
    canal: '0800 410 0036, a qualquer hora, ou aplicativo Joinville Fácil.',
    atencao: 'Quem conserta é a empresa contratada. A Carta não diz o prazo.',
    nos94: true,
  },
  {
    id: 'R25_E02',
    servico: 'obter-consulta-medica-na-atencao-basica',
    nome: 'Consulta no posto de saúde',
    pasta: 'SES',
    canal: 'Só no próprio posto.',
    atencao: 'A Carta não oferece marcar por telefone nem pela internet. Não prometer.',
    nos94: true,
  },
  {
    id: 'R25_E03',
    servico: 'efetuar-matricula-na-educacao-infantil-de-0-a-3-anos',
    nome: 'Vaga em creche',
    pasta: 'SED',
    canal: 'Cadastro pela internet ou em um centro de educação infantil.',
    atencao: 'Para 2027, quem já tinha cadastro em 2026 precisa fazer outro.',
    nos94: true,
  },
  {
    id: 'R25_E04',
    servico: 'efetuar-pagamento-do-iptu',
    nome: 'Pagamento do IPTU',
    pasta: 'SEFAZ',
    canal: 'Bancos, lotéricas, PIX ou cartão.',
    atencao: 'A Ouvidoria não recebe pagamento nem confirma se ele entrou.',
    nos94: true,
  },
  {
    id: 'CIT_E01',
    servico: 'solicitar-socorro-a-animal-domestico-de-rua-doente-ou-ferido',
    nome: 'Animal de rua ferido',
    pasta: 'SAMA',
    canal: 'Ouvidoria ou 156. Com risco de morte, (47) 3425-0827; à noite e nos fins de semana, (47) 3417-3554.',
    atencao: 'Foram 3.285 manifestações em 2025. Com risco de morte, o formulário não é o caminho.',
    nosso: true,
    nos94: true,
  },
  {
    id: 'CIT_E02',
    servico: 'denunciar-ambientes-com-possiveis-focos-de-zoonoses',
    nome: 'Foco de dengue',
    pasta: 'SES',
    canal: 'Aplicativo Joinville Fácil, Ouvidoria ou 156.',
    atencao: 'Foram 981 pedidos de vistoria em 2025. Aqui a Ouvidoria é mesmo um dos canais.',
    nosso: true,
    nos94: true,
  },
  {
    id: 'CIT_E03',
    servico: 'requerer-castracao-de-animal-domestico',
    nome: 'Castração de animal',
    pasta: 'SAMA',
    canal: 'Só pelo WhatsApp (47) 98880-1911.',
    atencao: 'Foram 596 manifestações em 2025, mas a Carta não põe a Ouvidoria entre os canais.',
    nosso: true,
    nos94: true,
  },
  {
    id: 'CIT_E04',
    servico: 'requerer-vista-de-processo-administrativo-ambiental-paa',
    nome: 'Ver um processo ambiental',
    pasta: 'SAMA',
    canal: 'Formulário de acesso à informação.',
    atencao: 'Usa o mesmo formulário do pedido de informação, mas o prazo é outro: 5 dias úteis.',
    nosso: true,
    nos94: false,
  },
];

/** Pontos das páginas oficiais que a própria Prefeitura pode acertar mudando texto. */
export const ACERTOS: { id: string; titulo: string; texto: string; paginas: string[]; pesquisa?: boolean }[] = [
  {
    id: 'andamento',
    titulo: 'Dúvida vira registro novo',
    texto:
      'Para quem usa o formulário, as duas páginas dizem que não há como ver o andamento e mandam registrar de novo em caso de dúvida. Um jeito de perguntar usando o mesmo número evitaria o registro novo.',
    paginas: [OUVIDORIA, INFORMACAO],
  },
  {
    id: 'aplicativo',
    titulo: 'Só o aplicativo permite acompanhar',
    texto:
      'No aplicativo Joinville Fácil, a pessoa acompanha a manifestação. Para o pedido de informação, a Carta não oferece nada parecido.',
    paginas: [OUVIDORIA, INFORMACAO],
  },
  {
    id: 'acesso',
    titulo: 'Duas formas de entrar no mesmo aplicativo',
    texto:
      'A página da Ouvidoria pede o login e a senha do site da Prefeitura. A da iluminação pede a conta gov.br. Falta dizer qual vale hoje.',
    paginas: [OUVIDORIA, 'reclamar-ou-sugerir-manutencao-de-iluminacao-publica'],
  },
  {
    id: 'horario',
    titulo: 'Dois horários para o mesmo atendimento',
    texto:
      'A página da Ouvidoria diz das 8h às 18h. A do socorro a animal de rua diz das 8h às 14h, no balcão e no 156.',
    paginas: [OUVIDORIA, 'solicitar-socorro-a-animal-domestico-de-rua-doente-ou-ferido'],
  },
  {
    id: 'recurso',
    titulo: 'O recurso aparece pela metade',
    texto:
      'A página do pedido de informação só fala em recurso para quem discorda. A do recurso vale também para quem não teve resposta no prazo.',
    paginas: [INFORMACAO, 'apresentar-recurso-a-pedido-de-informacao'],
  },
  {
    id: 'quem',
    titulo: 'Quem pode pedir, e com qual dado',
    texto:
      'A página diz "pessoa física" e pede telefone. A lei fala em qualquer interessado, e o formulário deixa o telefone opcional.',
    paginas: [INFORMACAO],
    pesquisa: true,
  },
];

export const ROTEIRO: { titulo: string; texto: string; textos?: string[] }[] = [
  {
    titulo: 'Acolher',
    texto: 'Oferecer ajuda, sem exigir nome de Pasta nem tipo de pedido. Em risco imediato, usar o procedimento de urgência da Prefeitura.',
    textos: ['R25_T01'],
  },
  {
    titulo: 'Entender',
    texto: 'Separar o que é documento, serviço, reclamação ou algo já registrado. Não pedir o motivo de um pedido de informação.',
  },
  { titulo: 'Escolher a porta com a pessoa', texto: 'Na dúvida, orientar e registrar. Escolha errada não é motivo de recusa.' },
  {
    titulo: 'Ajudar a descrever',
    texto: 'Pedir só o que ajuda. Foto, laudo e documento não são obrigatórios, e dado de cadastro só entra no canal oficial.',
  },
  {
    titulo: 'Confirmar o canal',
    texto: 'Passar o link oficial ou atender na hora. Não dizer que uma Pasta recebeu sem confirmação.',
  },
  {
    titulo: 'Registrar o que aconteceu de verdade',
    texto: 'Orientar, dar protocolo, enviar, ter o aceite, responder e resolver são seis coisas diferentes.',
  },
  {
    titulo: 'Explicar o prazo e como acompanhar',
    texto: 'Usar o prazo da página certa. Prazo de resposta não é prazo de conserto.',
  },
  {
    titulo: 'Conferir se a pessoa entendeu',
    texto: 'Repetir o próximo passo e o número do protocolo, se houver.',
    textos: ['R25_T12'],
  },
];

export interface TextoProposto {
  id: string;
  nome: string;
  texto: string;
  /** Nota para quem atende. Nunca vai para a pessoa. */
  nota: string;
  /** O que mudamos em relação à pesquisa. */
  mudou: string;
}

export const TEXTOS: TextoProposto[] = [
  {
    id: 'R25_T01',
    nome: 'Abertura',
    texto:
      'Você quer um documento ou dado da Prefeitura, ajuda com um serviço, ou fazer uma reclamação, denúncia, sugestão ou elogio? Se não souber escolher, conte o que precisa. Ajudamos a achar o caminho.',
    nota: 'A escolha não é obrigatória, e ninguém é recusado por escolher errado.',
    mudou: 'Trocamos "manifestação" por exemplos.',
  },
  {
    id: 'R25_T02',
    nome: 'Pedido de informação',
    texto:
      'Diga qual documento ou dado você procura. Se souber, informe o período e outros detalhes. Você não precisa dizer por que quer a informação. Dá para pedir pelo formulário, pelo 156 ou no atendimento da Prefeitura.',
    nota: 'Se o pedido dá para entender, não exigir período, formato nem nome da área.',
    mudou: 'Dissemos quais são os canais.',
  },
  {
    id: 'R25_T03',
    nome: 'Reclamação, denúncia, sugestão ou elogio',
    texto:
      'Conte o que aconteceu ou o que você propõe. Se souber, diga o lugar e quando foi. Você não precisa saber qual área da Prefeitura cuida do assunto. Pelo aplicativo Joinville Fácil dá para acompanhar. Pelo formulário, a resposta chega por e-mail.',
    nota: 'Anexo não é obrigatório. O formulário também aceita solicitação.',
    mudou: 'Incluímos o aplicativo, o único caminho em que a Carta diz que dá para acompanhar.',
  },
  {
    id: 'R25_T04',
    nome: 'Serviço com página própria',
    texto:
      'Este serviço tem uma página com o canal certo e os próximos passos. Se precisar de ajuda ou quiser reclamar, a Ouvidoria continua disponível.',
    nota: 'Juntar o link da página certa. Não prometer prazo nem vaga.',
    mudou: 'Ficou mais curto.',
  },
  {
    id: 'R25_T05',
    nome: 'Já existe registro',
    texto:
      'Se você já registrou este assunto, tenha o número do protocolo em mãos. Diga se quer saber do andamento, completar o que escreveu, contar um fato novo ou discordar da resposta. Cada caso tem um caminho.',
    nota: 'Não prometer consulta ao andamento. Falta a regra que separa registro novo de complemento.',
    mudou: 'Demos à pessoa as quatro opções, em vez de só dizer que vamos verificar.',
  },
  {
    id: 'R25_T06',
    nome: 'Recurso',
    texto:
      'Se o pedido de informação não teve resposta no prazo, veio incompleto ou você não concorda, dá para apresentar recurso em até 10 dias depois de saber da decisão. Use o formulário ou vá ao atendimento da Prefeitura. Pelo 156 não é possível. Reclamar na Ouvidoria não substitui o recurso.',
    nota: 'Como contar o prazo quando não houve resposta precisa ser confirmado antes de usar.',
    mudou: 'Incluímos o prazo e o canal, que a pessoa precisa saber para não perder o direito.',
  },
  {
    id: 'R25_T07',
    nome: 'Denúncia anônima',
    texto:
      'Dá para denunciar sem se identificar, em uma página própria. Isso é diferente de se identificar e pedir proteção do seu nome. Antes de enviar, confira se esse caminho permite receber resposta, e não escreva nada que mostre quem você é.',
    nota: 'Não garantir sigilo total. Pelo aviso do formulário, o texto escrito pode ser repassado.',
    mudou: 'Incluímos o cuidado com o que a pessoa escreve.',
  },
  {
    id: 'R25_T08',
    nome: 'Água e esgoto',
    texto:
      'Assuntos da Companhia Águas de Joinville são tratados no canal da própria companhia. Se não conseguir usar, peça ajuda no atendimento da Prefeitura.',
    nota: 'Conferir se o link funciona antes de usar.',
    mudou: 'Ficou mais curto.',
  },
  {
    id: 'R25_T09',
    nome: 'Não sabe quem cuida',
    texto:
      'Você não precisa saber qual área cuida do assunto. Conte o que precisa e ajudamos a achar o caminho. Se for mais de um assunto, explicamos como registrar cada um.',
    nota: 'Não prometer um protocolo só nem transferência automática.',
    mudou: 'Tiramos a promessa de manter os registros ligados, porque ninguém confirmou que dá.',
  },
  {
    id: 'R25_T10',
    nome: 'Dados pessoais',
    texto:
      'No texto do pedido, não escreva dado pessoal que não seja necessário. Para saber quais dados seus a Prefeitura tem, ou corrigir algum, há um pedido próprio para isso.',
    nota: 'Não pedir documento, laudo nem senha fora do canal oficial.',
    mudou: 'Apontamos a página própria da Carta. A pesquisa mandava para o pedido comum.',
  },
  {
    id: 'R25_T11',
    nome: 'Ajuda sem internet',
    texto:
      'Se não conseguir usar a internet, ligue 156 ou vá ao térreo da Prefeitura, de segunda a sexta, das 8h às 18h, menos feriados e pontos facultativos.',
    nota: 'Confirmar o horário: outra página da Carta diz até as 14h.',
    mudou: 'Dissemos onde e quando, em vez de mandar ler a Carta.',
  },
  {
    id: 'R25_T12',
    nome: 'Fechamento',
    texto:
      'Antes de terminar, confira o que foi registrado e qual é o próximo passo. Guarde o número do protocolo, se houver. Ter protocolo não quer dizer que o serviço já foi feito.',
    nota: 'Só dizer "registrado" ou "encaminhado" quando for verdade.',
    mudou: 'Ficou mais curto.',
  },
];

export interface Confirmacao {
  id: string;
  quem: string[];
  texto: string;
  /** As que travam o uso do material. Escolha nossa. */
  primeira: boolean;
}

export const CONFIRMACOES: Confirmacao[] = [
  { id: 'R25_V12', quem: ['Pasta SECOM'], texto: 'Quem será o responsável pelo material e quem autoriza o uso?', primeira: true },
  { id: 'R25_V01', quem: ['Pasta SECOM'], texto: 'Os canais, o endereço e os horários da Carta estão certos e funcionando?', primeira: true },
  {
    id: 'R25_V03',
    quem: ['Pasta SECOM', 'Pastas que recebem os pedidos'],
    texto: 'Para cada assunto, qual Pasta recebe e quem lá aceita o pedido?',
    primeira: true,
  },
  {
    id: 'R25_V04',
    quem: ['Pasta SECOM', 'Pasta SAP'],
    texto: 'Quando a pessoa volta ao assunto, é registro novo ou complemento do anterior?',
    primeira: true,
  },
  {
    id: 'R25_V02',
    quem: ['Pasta SECOM', 'apoio jurídico'],
    texto: 'Empresa pode pedir informação? O telefone é obrigatório?',
    primeira: false,
  },
  {
    id: 'R25_V05',
    quem: ['Pasta SECOM', 'apoio jurídico'],
    texto: 'Como contar os prazos do pedido de informação e do recurso, também quando não houve resposta?',
    primeira: false,
  },
  {
    id: 'R25_V06',
    quem: ['Pasta SECOM', 'Pasta SAP'],
    texto: 'O que prova que a Pasta de destino recebeu e aceitou?',
    primeira: false,
  },
  {
    id: 'R25_V07',
    quem: ['Pasta SECOM', 'responsável pela proteção de dados'],
    texto: 'O que é repassado quando a pessoa pede proteção do nome? E na denúncia anônima, há resposta?',
    primeira: false,
  },
  {
    id: 'R25_V08',
    quem: ['Pasta SECOM', 'CAJ'],
    texto: 'O link da companhia funciona? Qual é a alternativa para quem não usa internet?',
    primeira: false,
  },
  {
    id: 'R25_V09',
    quem: ['Pasta SECOM'],
    texto: 'Os textos são fáceis de entender, também lidos em voz alta?',
    primeira: false,
  },
  {
    id: 'R25_V10',
    quem: ['Pasta SEINFRA', 'Pasta SES', 'Pasta SED', 'Pasta SEFAZ', 'Pasta SAMA'],
    texto: 'Os canais dos exemplos por serviço continuam valendo?',
    primeira: false,
  },
  {
    id: 'R25_V11',
    quem: ['Pasta SECOM', 'Pasta SAP'],
    texto: 'Como contar antes e depois, sem misturar Ouvidoria e pedido de informação e sem dado pessoal?',
    primeira: false,
  },
];

export const textoProposto = (id: string) => TEXTOS.find((t) => t.id === id)!;
export const confirmacao = (id: string) => CONFIRMACOES.find((c) => c.id === id)!;
