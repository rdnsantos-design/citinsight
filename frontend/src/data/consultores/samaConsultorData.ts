import { desempenhoIegm, textoDimensaoJoinville } from '../iegmMunicipal';
import type { PastaConsultorData } from '../../types/pastaConsultor';
import { coberturaDaPasta } from './cobertura';

const COBERTURA_SAMA = coberturaDaPasta('SAMA');
const SEM_PAINEL_SAMA = `${COBERTURA_SAMA.semDado} / ${COBERTURA_SAMA.totalIndicadores}`;

export const consultor: PastaConsultorData = {
  ordem: 1,
  pastaSigla: 'SAMA',
  pastaNome: 'Pasta de Agricultura e Meio Ambiente',
  versaoSchema: '1.0.0',
  atualizadoEm: '2026-12-23',
  avisoCalibracao: {
    titulo: 'Calibração da percepção cidadã (Ouvidoria 156)',
    descricao:
      'A classificação de percepção cidadã nesta PoC utiliza a matriz estrutural inicial dos 3 Fatores (Básico, Desempenho e Excitação/Encantamento), pronta para ser calibrada com os volumes reais de demandas e satisfação da Ouvidoria 156 pós-recesso.',
  },
  coberturaFepese: COBERTURA_SAMA,
  diagnostico: [
    {
      label: 'Sem painel de acompanhamento',
      valor: SEM_PAINEL_SAMA,
      referencia: 'FEPESE · Joinville 360',
      status: 'critico',
      nota: 'Indicadores vinculados à Pasta que seguem sem painel operacional entregue nem em fila na FEPESE.',
    },
    {
      label: 'CLP 2026 · Meio Ambiente',
      valor: '33º (79,80 · Δ +12)',
      referencia: 'CLP 2026 · Peso 5,93%',
      status: 'atencao',
      nota: 'Bom patamar relativo, com avanço de 12 posições; prioridade de proteção em Q2.',
    },
    {
      label: 'CLP 2026 · Saneamento (> 100º)',
      valor: '214º (73,61 · Δ +20)',
      referencia: 'CLP 2026 · Peso 7,63%',
      status: 'critico',
      nota: 'Pilar em alerta crítico abaixo da 100ª posição (responsabilidade compartilhada SAMA/CAJ).',
    },
    {
      label: 'IEGM (TCE-SC) · i-Amb',
      valor: textoDimensaoJoinville('i-Amb'),
      referencia: 'IEGM 2024 (TCE-SC)',
      status: 'bom',
      nota: 'Nota de Joinville nos dados abertos do IEGM. Em 2023 era 0,55.',
    },
  ],
  matrizIpa: [
    {
      id: 'sama-residuos-solidos',
      indicador: 'Coleta regular de resíduos sólidos',
      origem: '5 índices · Ouro (Score 100) · CLP Saneamento 214º',
      quadrante: 'Q1',
      fator: 'BASICO',
      importancia: 96,
      desempenho: 34,
      acaoRecomendada:
        'Prioridade máxima: implantar painel mensal de cobertura/reclamações por bairro e atuar nos pontos crônicos de descarte irregular.',
    },
    {
      id: 'sama-reciclagem-organicos',
      indicador: 'Destinação / Reciclagem & Orgânicos',
      origem: 'CLP Saneamento (214º) · CSC 2026 · IPS 2026',
      quadrante: 'Q1',
      fator: 'DESEMPENHO',
      importancia: 86,
      desempenho: 32,
      acaoRecomendada:
        'Expandir ecopontos com pesagem digital por fração e estruturar rota piloto de compostagem de orgânicos em grandes geradores.',
    },
    {
      id: 'sama-areas-verdes',
      indicador: 'Cobertura de áreas verdes / Arborização urbana',
      origem: 'CLP Meio Ambiente 33º (Δ +12) · IPS 2026 · CSC 2026',
      quadrante: 'Q2',
      fator: 'EXCITACAO',
      importancia: 84,
      desempenho: 80,
      acaoRecomendada:
        'Proteger o diferencial de encantamento: publicar inventário arbóreo georreferenciado e expandir corredores verdes (ISO 37123).',
    },
    {
      id: 'sama-emissoes-gee',
      indicador: 'Emissões de GEE (CO₂e)',
      origem: 'Indicador Ouro · CSC 2026 · CLP 2026 · IPS 2026',
      quadrante: 'Q2',
      fator: 'DESEMPENHO',
      importancia: 80,
      desempenho: 68,
      acaoRecomendada:
        'Consolidar inventário contínuo de emissões integrando desvio de orgânicos de aterro e metas climáticas municipais.',
    },
    {
      id: 'sama-licenciamento-ambiental',
      indicador: 'Licenciamento ambiental (agilidade / SLA)',
      origem: 'CLP Máquina Pública (11º · Δ +78) · FEPESE',
      quadrante: 'CEGUEIRA',
      fator: 'DESEMPENHO',
      importancia: null,
      desempenho: null,
      acaoRecomendada:
        'Q1 potencial em cegueira: instrumentar série mensal de tempo médio de análise (SLA) e trilha digital por matriz de risco.',
    },
    {
      id: 'sama-iamb-conformidade',
      indicador: 'Conformidade documental i-Amb (IEGM/TCE-SC)',
      origem: `IEGM 2024 / TCE-SC · ${textoDimensaoJoinville('i-Amb')}`,
      quadrante: 'Q3',
      fator: 'BASICO',
      importancia: 45,
      desempenho: desempenhoIegm('i-Amb'),
      acaoRecomendada:
        'Estruturar boletim interno trimestral de aderência aos quesitos do i-Amb, para subir da faixa C+ para a B.',
    },
  ],
  playbook: [
    {
      eixo: 'Eixo 1 · Coleta de resíduos sólidos / Saneamento (214º)',
      titulo: 'Economia Circular & Ecopontos Inteligentes',
      prazoSugerido: 'Curto prazo (6 meses)',
      acoes: [
        'Visão acadêmica: descentralizar pontos de entrega voluntária reduz descarte irregular e eleva recuperação sem escalar custo linear de coleta.',
        'Implantar rede de ecopontos georreferenciados nos bairros críticos com pesagem digital por fração (recicláveis, volumosos e RCC).',
        'Publicar série mensal integrada ao painel operacional da Pasta e cruzar com chamados da Ouvidoria 156.',
      ],
    },
    {
      eixo: 'Eixo 2 · Resíduos + Emissões de GEE (CO₂e)',
      titulo: 'Compostagem de Orgânicos & Agroecologia Urbana',
      prazoSugerido: 'Médio prazo (6–12 meses)',
      acoes: [
        'Visão acadêmica: orgânicos respondem por cerca de metade da fração gravimétrica municipal e concentram emissões de metano em aterros.',
        'Estruturar rota piloto de grandes geradores (feiras, CEASA e escolas) conectada a pátios de compostagem descentralizados.',
        'Destinar o composto produzido para hortas comunitárias, arborização e agricultura familiar do município.',
      ],
    },
    {
      eixo: 'Eixo 3 · Áreas verdes / ISO 37123 · Meio Ambiente (33º)',
      titulo: 'Infraestrutura Verde & Soluções Baseadas na Natureza',
      prazoSugerido: 'Contínuo (12 meses)',
      acoes: [
        'Visão acadêmica: Soluções Baseadas na Natureza (SbN) combinam mitigação de ilhas de calor e retenção pluvial com alto fator de excitação cidadã.',
        'Publicar inventário arbóreo georreferenciado e priorizar corredores verdes em bairros com menor índice de área verde por habitante.',
        'Monitorar indicadores de resiliência urbana aderentes à ABNT NBR ISO 37123 para evitar erosão no pilar Meio Ambiente (Δ -6).',
      ],
    },
    {
      eixo: 'Eixo 4 · Agilidade de Licenciamento / i-Amb (IEGM)',
      titulo: 'Licenciamento Digital & Fiscalização por Risco',
      prazoSugerido: 'Curto prazo (6 meses)',
      acoes: [
        'Visão acadêmica: regulação responsiva baseada em matriz de risco concentra o corpo técnico no alto impacto e automatiza o baixo risco.',
        'Instituir trilha digital 100% rastreável com SLA público por porte e potencial poluidor, reduzindo estoque de processos.',
        'Manter checklist contínuo de evidências do questionário i-Amb (TCE-SC) com fechamento trimestral auditável.',
      ],
    },
  ],
  benchmarking: [
    {
      cidade: 'Florianópolis',
      uf: 'SC',
      destaque: '2º CLP 2026 · Referência em compostagem e orgânicos',
      praticaReferencia:
        'Valorização de resíduos orgânicos com coleta seletiva ampliada, pátios descentralizados e redução direta de envio a aterros.',
      fonte: 'CLP 2026 / Boas práticas municipais SC',
    },
    {
      cidade: 'Curitiba',
      uf: 'PR',
      destaque: '4º CLP 2026 · Economia circular e parques lineares',
      praticaReferencia:
        'Integração entre drenagem urbana, parques lineares (Soluções Baseadas na Natureza) e programas comunitários de reciclagem.',
      fonte: 'CLP 2026',
    },
    {
      cidade: 'Maringá',
      uf: 'PR',
      destaque: '7º CLP 2026 · Arborização urbana',
      praticaReferencia:
        'Inventário arbóreo georreferenciado com manejo preventivo, metas anuais de plantio e proteção da cobertura vegetal intraurbana.',
      fonte: 'CLP 2026',
    },
    {
      cidade: 'Santos / Jundiaí',
      uf: 'SP',
      destaque: 'Referência ISO 37120 · Governança de resíduos',
      praticaReferencia:
        'Monitoramento padronizado de resíduos sólidos, reciclagem e qualidade ambiental aderente às normas ABNT NBR ISO 37120/37123.',
      fonte: 'ABNT NBR ISO 37120 / CSC 2026',
    },
  ],
  okrsSugeridos: [
    {
      id: 'sama-okr-1-cegueira',
      quadranteOrigem: 'Q1',
      pastaSigla: 'SAMA',
      objetivo:
        `Eliminar a cegueira operacional da SAMA (${SEM_PAINEL_SAMA} indicadores sem painel), colocando em produção o monitoramento contínuo dos 5 indicadores ambientais prioritários (Q1/Q2) e o boletim nominal do i-Amb.`,
      keyResults: [
        'Publicar no Joinville 360 (FEPESE) painéis mensais auditáveis para os 5 indicadores prioritários da Pasta (resíduos sólidos, reciclagem/orgânicos, áreas verdes, emissões CO₂e e SLA de licenciamento).',
        'Emitir boletim nominal trimestral de aderência municipal ao i-Amb (TCE-SC) com 100% dos quesitos documentais verificados antes da janela oficial de coleta.',
      ],
    },
    {
      id: 'sama-okr-2-residuos',
      quadranteOrigem: 'Q1',
      pastaSigla: 'SAMA',
      objetivo:
        'Reduzir o descarte irregular e elevar a reciclagem e compostagem nos bairros prioritários, impactando diretamente Coleta de resíduos sólidos (Q1 · CLP Saneamento 214º).',
      keyResults: [
        'Ampliar a cobertura de ecopontos monitorados e reduzir em 30% os pontos crônicos de descarte irregular mapeados com apoio da Ouvidoria 156.',
        'Elevar em +4 pontos percentuais a taxa de recuperação de resíduos recicláveis e implantar rota piloto de compostagem de orgânicos em grandes geradores.',
      ],
    },
  ],
  termosIpa: {
    'sama-residuos-solidos': ['coleta', 'residuo', 'residuos', 'saneamento'],
    'sama-reciclagem-organicos': ['recicla', 'plastico', 'organico', 'compostagem'],
    'sama-areas-verdes': [
      'areas verdes',
      'arboriz',
      'meio ambiente',
      'parques',
      'vegetacao',
      'protecao natural',
      'agricultura urbana',
      'verde e azul',
    ],
    'sama-emissoes-gee': ['emiss', 'co2', 'efeito estufa', 'gee', 'clima', 'vulnerabilidade climatica'],
    'sama-licenciamento-ambiental': ['licenciamento', 'maquina publica'],
    'sama-iamb-conformidade': ['i-amb', 'iegm'],
  },
};
