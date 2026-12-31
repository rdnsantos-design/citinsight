import { dadoCongelado, type DadoDesatualizado } from '../data/dadosDesatualizados';
import type { ApiPrefeitaSemaforoPasta } from '../services/api';
import type { CasoArrecadacao } from '../services/arrecadacaoApi';
import type { Cobranca, IndicadorParaProposta, PrioridadeImplantacao } from '../services/metasApi';
import { calcularProgressoOkr, type KeyResultSalvo, type OkrSalvoPasta } from '../data/okrsLocalStore';
import { comUnidade, escreverNumeroPtBr, formatarPrazo, prazoVencido } from '../components/metas/CamposMeta';
import { krTemMedicao } from '../components/metas/CicloMeta';
import { ehGabinete, motivoCurto, nomeCurto, numeroProprio, semNumeroProprio, type IndicadorDaPasta } from './leituraPasta';

/** Um indicador da Pasta na tela. Junta a comparação do semáforo com o número que tem ficha. */
export interface IndicadorDaTela {
  chave: string;
  nome: string;
  valor: number;
  unidade: string;
  ano: string;
  comparado: IndicadorDaPasta | null;
  medido: IndicadorParaProposta | null;
  congelado: DadoDesatualizado | null;
  /** Meta com valor publicada para este número e que Joinville não alcançou. */
  naoCumpriu: string | null;
}

const EM_REAIS = new Set(['R$/hab', 'reais por habitante']);

const reais = (valor: number) =>
  valor.toLocaleString('pt-BR', { style: 'currency', currency: 'BRL' });

/** "7,85 a cada 100 mil habitantes", "88,3%" ou "R$ 701,22 por habitante". */
export const valorComUnidade = (valor: number, unidade: string): string =>
  EM_REAIS.has(unidade) ? `${reais(valor)} por habitante` : comUnidade(valor, unidade);

/** O mesmo número sem repetir a unidade por extenso. */
export function valorCurto(valor: number, unidade: string): string {
  if (EM_REAIS.has(unidade)) return reais(valor);
  return unidade === '%' ? `${escreverNumeroPtBr(valor)}%` : escreverNumeroPtBr(valor);
}

/** "Em 2024, 38." ou "Na edição anterior, 149,6." O sentido da mudança fica para quem lê. */
export const numeroAnterior = (anterior: { valor: number; ano: string }, unidade: string): string =>
  `${/^\d/.test(anterior.ano) ? 'Em' : 'Na'} ${anterior.ano}, ${valorCurto(anterior.valor, unidade)}.`;

const ORDEM_ALVO: Record<string, number> = { ABAIXO_DO_ALVO: 0, PROXIMO: 1, ACIMA_DO_ALVO: 2 };

const lugar = (ind: IndicadorDaPasta) =>
  ind.posicao === null || !ind.n_municipios_calculo ? 0 : ind.posicao / ind.n_municipios_calculo;

function metaNaoCumprida(
  medido: IndicadorParaProposta | null,
  menorEMelhor: boolean | undefined
): string | null {
  const alvo = medido?.meta?.valor;
  if (!medido || typeof alvo !== 'number') return null;
  const menor = menorEMelhor ?? medido.sentido === 'menor_melhor';
  if (menor ? medido.valor <= alvo : medido.valor >= alvo) return null;
  return `Não cumpriu a meta de ${valorCurto(alvo, medido.unidade)}.`;
}

/** Comparados primeiro, do pior ao melhor; depois os que só têm o número. */
export function juntarIndicadores(
  leitura: ApiPrefeitaSemaforoPasta | null,
  medidos: IndicadorParaProposta[]
): { comparados: IndicadorDaTela[]; soNumero: IndicadorDaTela[] } {
  const usados = new Set<string>();
  const comparados = [...(leitura?.indicadores ?? [])]
    .sort(
      (a, b) =>
        (ORDEM_ALVO[a.status_alvo] ?? 3) - (ORDEM_ALVO[b.status_alvo] ?? 3) || lugar(b) - lugar(a)
    )
    .flatMap((ind): IndicadorDaTela[] => {
      if (ind.valor_base === null) return [];
      const id = ind.indicador_codigo.toLowerCase();
      const medido = medidos.find((m) => m.id === id) ?? null;
      if (medido) usados.add(medido.id);
      return [
        {
          chave: id,
          nome: ind.nome,
          valor: ind.valor_base,
          unidade: ind.unidade,
          ano: medido?.ano ?? (ind.ano_competencia === null ? 'ano não informado' : String(ind.ano_competencia)),
          comparado: ind,
          medido,
          congelado: dadoCongelado(id),
          naoCumpriu: metaNaoCumprida(medido, ind.menor_e_melhor),
        },
      ];
    });
  const soNumero = medidos
    .filter((m) => !usados.has(m.id))
    .map(
      (m): IndicadorDaTela => ({
        chave: m.id,
        nome: m.nome,
        valor: m.valor,
        unidade: m.unidade,
        ano: m.ano,
        comparado: null,
        medido: m,
        congelado: dadoCongelado(m.id),
        naoCumpriu: metaNaoCumprida(m, undefined),
      })
    );
  return { comparados, soNumero };
}

export function metaDoIndicador(ind: IndicadorDaTela, metas: OkrSalvoPasta[]): OkrSalvoPasta | null {
  const ids = new Set([ind.chave, ...(ind.medido?.arvore ?? [])]);
  return (
    metas.find(
      (m) =>
        (m.indicadorEstrategicoId && ids.has(m.indicadorEstrategicoId)) ||
        m.indicadorOrigem === ind.nome
    ) ?? null
  );
}

/** A frase embaixo do nome da Pasta. É a mesma leitura que a prefeita vê. */
export function fraseDaSituacao(pasta: ApiPrefeitaSemaforoPasta): string {
  const inicio = 'A mesma situação que a prefeita vê';
  if (pasta.sigla === 'SEFAZ' && pasta.semaforo_status !== 'SEM_DADOS') {
    return `${inicio}. A cor olha só receita e investimento por habitante. Os casos em estudo não mudam a cor.`;
  }
  if (pasta.semaforo_status === 'SEM_DADOS') {
    const ano = pasta.indicadores.find((i) => i.desatualizado)?.ano_competencia;
    if (ano) return `${inicio}: o número que existe é de ${ano} e não vale para a cor.`;
    if (ehGabinete(pasta)) return 'É um gabinete: não é medido por indicador nem recebe cor.';
    if (numeroProprio(pasta)) {
      return `${inicio}: há número da própria Pasta, mas nenhum que dê para comparar de forma justa com outras cidades.`;
    }
    return semNumeroProprio(pasta)
      ? `${inicio}: ainda não há número que meça o trabalho desta Pasta.`
      : `${inicio}: ainda não há número para comparar esta Pasta com outras cidades.`;
  }
  const abaixo = pasta.indicadores.filter(
    (i) => i.status_alvo === 'ABAIXO_DO_ALVO' && !i.desatualizado
  );
  if (pasta.semaforo_status === 'VERMELHO' && abaixo.length > 0) {
    const vencidas = pasta.total_metas_vencidas;
    const extra =
      vencidas > 0 ? ` Também há ${vencidas} ${vencidas > 1 ? 'metas vencidas' : 'meta vencida'}.` : '';
    return `${inicio}. Pior que na cidade do meio: ${abaixo.map(nomeCurto).join(' e ')}.${extra}`;
  }
  const motivo = motivoCurto(pasta);
  return `${inicio}. ${motivo}.`;
}

export type RitmoMeta = 'NO_RITMO' | 'FORA_DO_RITMO' | 'SEM_MEDICAO' | 'VENCIDA' | 'CONGELADA' | null;

/** Mesma folga da cobrança automática (`TOLERANCIA_RITMO`, em regras_cobranca.py). */
const TOLERANCIA_RITMO = 10;
const DIA = 86_400_000;

const medido = (kr: KeyResultSalvo): boolean => typeof kr.valorAtual === 'number' && Boolean(kr.medidoEm);

/** O resultado que representa a meta em uma linha: o primeiro medido ou, sem medição, o primeiro com alvo. */
export const resultadoPrincipal = (meta: OkrSalvoPasta): KeyResultSalvo | null =>
  meta.krs.find((kr) => medido(kr) && typeof kr.valorAlvo === 'number') ??
  meta.krs.find((kr) => typeof kr.valorAlvo === 'number') ??
  meta.krs[0] ??
  null;

/** null: não há número, alvo e prazo suficientes para dizer o ritmo. */
export function ritmoDaMeta(meta: OkrSalvoPasta): RitmoMeta {
  if (dadoCongelado(meta.indicadorEstrategicoId)) return 'CONGELADA';
  if (prazoVencido(meta)) return 'VENCIDA';
  const kr = resultadoPrincipal(meta);
  if (!kr) return null;
  if (krTemMedicao(kr) && !medido(kr)) return 'SEM_MEDICAO';
  if (kr.progressoPct === null || !kr.medidoEm || !meta.prazo) return null;
  const inicio = Date.parse(meta.criadoEm.slice(0, 10));
  const total = Date.parse(meta.prazo) - inicio;
  if (!(total > 0)) return null;
  const esperado = Math.max(0, Math.min(100, ((Date.parse(kr.medidoEm) - inicio) / total) * 100));
  return kr.progressoPct < esperado - TOLERANCIA_RITMO ? 'FORA_DO_RITMO' : 'NO_RITMO';
}

const semPartida = (kr: KeyResultSalvo): boolean => typeof kr.valorInicial !== 'number' && !medido(kr);

/** Falta o ponto de partida ou passou mais de um mês desde a criação ou a última medição. */
export function precisaMedir(meta: OkrSalvoPasta, hoje: Date): boolean {
  if (meta.status === 'CONCLUIDO' || dadoCongelado(meta.indicadorEstrategicoId)) return false;
  const krs = meta.krs.filter(krTemMedicao);
  if (krs.length === 0 || calcularProgressoOkr(meta) === 100) return false;
  if (krs.some(semPartida)) return true;
  const ultima = krs.map((kr) => kr.medidoEm ?? '').sort().at(-1) || meta.criadoEm.slice(0, 10);
  return hoje.getTime() - Date.parse(ultima) > 31 * DIA;
}

const diaPorExtenso = (iso: string): string =>
  new Date(`${iso}T12:00:00`).toLocaleDateString('pt-BR', {
    weekday: 'long',
    day: 'numeric',
    month: 'long',
  });

const cortar = (texto: string, limite = 180): string =>
  texto.length <= limite ? texto : `${texto.slice(0, limite).replace(/\s+\S*$/, '')}…`;

const comPonto = (texto: string): string => (/[.!?…]$/.test(texto) ? texto : `${texto}.`);

const minuscula = (texto: string): string =>
  /^[A-ZÀ-Ý]{2}/.test(texto) ? texto : texto.charAt(0).toLowerCase() + texto.slice(1);

/** Assunto da meta, quando o nome do indicador não serve de título. */
const ASSUNTO_DA_META: Record<string, string> = {
  'ses-mortalidade-suicidio': 'prevenção do suicídio',
};

const assuntoDaMeta = (ind: IndicadorDaTela): string =>
  ASSUNTO_DA_META[ind.chave] ?? minuscula(ind.comparado ? nomeCurto(ind.comparado) : ind.nome);

export type AcaoPasso =
  | { tipo: 'RESPONDER'; cobrancaId: string }
  | { tipo: 'VER_COBRANCA'; cobrancaId: string }
  | { tipo: 'CONFIRMAR' }
  | { tipo: 'ABRIR_META'; metaId: string }
  | { tipo: 'VER_METAS' }
  | { tipo: 'VER_DESATUALIZADO'; itemId: string }
  | { tipo: 'ABRIR_CASO'; casoId: string }
  | { tipo: 'VER_CASOS' }
  | { tipo: 'CRIAR_META'; indicador: IndicadorDaTela | null }
  | { tipo: 'VER_INDICADORES' }
  | { tipo: 'PEDIR_IDEIAS' };

export interface PassoDaPasta {
  titulo: string;
  texto: string;
  principal: { rotulo: string; acao: AcaoPasso };
  outro?: { rotulo: string; acao: AcaoPasso };
  /** true: o próprio passo já cria a meta, e a tela não repete o botão. */
  criaMeta?: boolean;
}

export interface DadosDoPasso {
  metas: OkrSalvoPasta[];
  cobrancas: Cobranca[];
  /** Cobranças que só fecham com o número registrado na meta. */
  cobrancasDeMedicao: ReadonlySet<string>;
  confirmar: Array<{ prioridade: PrioridadeImplantacao; nome: string }>;
  comparados: IndicadorDaTela[];
  soNumero: IndicadorDaTela[];
  /** Casos de Arrecadação ainda sem meta, na ordem da lista. */
  casosSemMeta: CasoArrecadacao[];
  hoje: Date;
}

const VER_METAS = { rotulo: 'Ver metas e projetos', acao: { tipo: 'VER_METAS' } } as const;
const OUTRO_ASSUNTO = { rotulo: 'Escolher outro assunto', acao: { tipo: 'VER_INDICADORES' } } as const;

/** Uma coisa só a fazer agora, na ordem: quem espera resposta, o que venceu, e por fim o que falta começar. */
export function proximoPasso(dados: DadosDoPasso): PassoDaPasta {
  const { metas, comparados, soNumero } = dados;

  const [cobranca] = dados.cobrancas
    .filter((c) => c.situacao === 'AGUARDANDO_PASTA')
    .sort((a, b) => (a.responderAte ?? '9999').localeCompare(b.responderAte ?? '9999'));
  if (cobranca) {
    const fala = [...cobranca.mensagens].reverse().find((m) => m.autor !== 'PASTA');
    const quem = fala?.autor === 'IA' ? ' Enviada pela IA em nome da prefeita.' : '';
    const prazo = cobranca.responderAte && diaPorExtenso(cobranca.responderAte);
    const ver = { tipo: 'VER_COBRANCA', cobrancaId: cobranca.id } as const;
    const responder = { tipo: 'RESPONDER', cobrancaId: cobranca.id } as const;
    const medir = cobranca.metaId && dados.cobrancasDeMedicao.has(cobranca.id) ? cobranca.metaId : null;
    return {
      titulo: !prazo
        ? 'Responder à prefeita'
        : cobranca.atrasada
          ? `Responder à prefeita: o prazo era ${prazo}`
          : `Responder à prefeita até ${prazo}`,
      texto: `${cobranca.assunto}${fala ? `: “${cortar(fala.texto)}”` : '.'}${quem}`,
      ...(medir
        ? {
            principal: { rotulo: 'Registrar a medição', acao: { tipo: 'ABRIR_META', metaId: medir } },
            outro: { rotulo: 'Ver a conversa', acao: ver },
          }
        : {
            principal: { rotulo: 'Responder', acao: responder },
            outro: { rotulo: 'Ver a conversa', acao: ver },
          }),
    };
  }

  const { confirmar } = dados;
  if (confirmar.length > 0) {
    return {
      titulo:
        confirmar.length === 1
          ? `Confirmar a meta: ${minuscula(confirmar[0].nome)}`
          : `Confirmar ${confirmar.length} metas da prefeita`,
      texto: 'A prefeita enviou o alvo, o prazo e a forma de medir. A Pasta confirma ou pede ajuste.',
      principal: { rotulo: 'Ver e confirmar', acao: { tipo: 'CONFIRMAR' } },
    };
  }

  const [vencida] = metas
    .filter(prazoVencido)
    .sort((a, b) => (a.prazo ?? '').localeCompare(b.prazo ?? ''));
  if (vencida) {
    return {
      titulo: 'Atualizar uma meta com prazo vencido',
      texto: `${comPonto(cortar(vencida.objetivo))} O prazo era ${formatarPrazo(vencida.prazo ?? '')}. Registre o resultado ou combine um prazo novo.`,
      principal: { rotulo: 'Abrir a meta', acao: { tipo: 'ABRIR_META', metaId: vencida.id } },
      outro: VER_METAS,
    };
  }
  const semMedir = metas.find((m) => precisaMedir(m, dados.hoje));
  if (semMedir) {
    const nunca = !semMedir.krs.some(medido);
    const falta = semMedir.krs.filter(krTemMedicao).find(semPartida);
    return {
      titulo: nunca || falta ? 'Registrar a primeira medição' : 'Registrar a medição mais nova',
      texto: `${comPonto(cortar(semMedir.objetivo))} ${
        falta
          ? `Falta o primeiro número de um resultado: ${comPonto(minuscula(cortar(falta.descricao)))}`
          : nunca
            ? 'O ponto de partida já está registrado, e falta a primeira medição.'
            : 'A última medição tem mais de um mês.'
      }`,
      principal: { rotulo: 'Abrir a meta', acao: { tipo: 'ABRIR_META', metaId: semMedir.id } },
      outro: VER_METAS,
    };
  }

  const antigo = comparados.find((i) => i.congelado)?.congelado;
  if (antigo) {
    return {
      titulo: antigo.tarefa ?? `Conferir o número: ${minuscula(antigo.assunto)}`,
      texto: `O número é de ${antigo.ano}. ${antigo.comoResolver} Até lá, este assunto não recebe meta nem cobrança.`,
      principal: { rotulo: 'Ver o que falta', acao: { tipo: 'VER_DESATUALIZADO', itemId: antigo.id } },
      outro: { rotulo: 'Criar meta de outro assunto', acao: { tipo: 'VER_INDICADORES' } },
    };
  }

  // Caso em que os números não mostram problema (E0) é só uma pergunta: não vira o passo do dia.
  const caso = dados.casosSemMeta.find((c) => c.cp01?.evidencia !== 'E0' && c.situacao !== 'descartado');
  if (caso) {
    return {
      titulo: caso.meta?.objetivo ?? caso.titulo,
      texto: `${caso.proximo_passo} O caso ainda não tem meta.`,
      principal: { rotulo: 'Abrir o caso', acao: { tipo: 'ABRIR_CASO', casoId: caso.id } },
      outro: { rotulo: 'Ver os outros casos', acao: { tipo: 'VER_CASOS' } },
    };
  }

  const livre = (i: IndicadorDaTela) => !i.congelado && !metaDoIndicador(i, metas);
  const longe = comparados.find((i) => i.comparado?.status_alvo !== 'ACIMA_DO_ALVO' && livre(i));
  // Sem comparação, o número só vira o passo quando a Pasta ainda não tem nenhuma meta.
  const escolhido = longe ?? (metas.length === 0 ? soNumero.find(livre) : undefined);
  if (escolhido) {
    const comp = escolhido.comparado;
    const onde = comp?.posicao
      ? `Joinville está em ${comp.posicao}º entre ${comp.n_municipios_calculo} cidades, e o assunto ainda não tem meta.`
      : `Joinville tem ${valorComUnidade(escolhido.valor, escolhido.unidade)} em ${escolhido.ano}, e o assunto ainda não tem meta.`;
    return {
      titulo: `Criar a meta sobre ${assuntoDaMeta(escolhido)}`,
      texto: `${onde} ${
        escolhido.medido
          ? 'A IA propõe um texto, e você corrige antes de gravar.'
          : 'A Pasta escreve o alvo e o prazo.'
      }`,
      principal: {
        rotulo: escolhido.medido ? 'Criar com a IA' : 'Criar a meta',
        acao: { tipo: 'CRIAR_META', indicador: escolhido },
      },
      outro: OUTRO_ASSUNTO,
      criaMeta: true,
    };
  }

  if (metas.length > 0) {
    return {
      titulo: 'Nada pendente agora',
      texto: 'As metas da Pasta não têm cobrança, prazo vencido nem medição atrasada. Registre uma medição nova a cada mês.',
      principal: VER_METAS,
    };
  }
  if (comparados.length > 0) {
    return {
      titulo: 'Criar a primeira meta da Pasta',
      texto: 'Os números comparados já estão no alvo. A meta pode ser manter o nível ou tratar de outro assunto.',
      principal: { rotulo: 'Criar a primeira meta', acao: { tipo: 'CRIAR_META', indicador: null } },
      outro: { rotulo: 'Pedir ideias à IA', acao: { tipo: 'PEDIR_IDEIAS' } },
      criaMeta: true,
    };
  }
  return {
    titulo: 'Escolher o primeiro número da Pasta',
    texto:
      'Pode ser um número do trabalho de vocês, sem comparação com outras cidades. Com ele, a Pasta já pode ter meta e acompanhamento.',
    principal: { rotulo: 'Criar a primeira meta', acao: { tipo: 'CRIAR_META', indicador: null } },
    outro: { rotulo: 'Pedir ideias à IA', acao: { tipo: 'PEDIR_IDEIAS' } },
    criaMeta: true,
  };
}

/** "Metas de 2027" quando todas são do mesmo ano. */
export function tituloDasMetas(metas: OkrSalvoPasta[]): string {
  const anos = new Set(metas.map((m) => m.cicloReferencia.match(/\b20\d{2}\b/)?.[0]));
  const [ano] = anos;
  return anos.size === 1 && ano ? `Metas de ${ano}` : 'Metas';
}
