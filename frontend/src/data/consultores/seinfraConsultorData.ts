import type { PastaConsultorData } from '../../types/pastaConsultor';
import { coberturaDaPasta } from './cobertura';

export const consultor: PastaConsultorData = {
  ordem: 4,
  pastaSigla: 'SEINFRA',
  pastaNome: 'Pasta de Infraestrutura Urbana',
  versaoSchema: '1.0.0',
  atualizadoEm: '2026-12-23',
  avisoCalibracao: {
    titulo: 'Base real da Ouvidoria 2025 e transparência sobre notas sem comparativo municipal',
    descricao:
      'O enquadramento de prioridade da Pasta SEINFRA usa os dados reais do Relatório de Manifestações à Ouvidoria 2025 (21.871 processos · 1º lugar da Prefeitura; sem recorte por bairro: null). Onde não há nota comparativa municipal auditada em ranking oficial, o desempenho permanece explicitamente como null até implantação de painel operacional próprio.',
  },
  coberturaFepese: coberturaDaPasta('SEINFRA'),
  diagnostico: [
    {
      label: 'Ouvidoria 2025 · 1º lugar da Prefeitura',
      valor: '21.871 (28,94%)',
      referencia: 'Ouvidoria 2025 · 1º despacho',
      status: 'critico',
      nota: 'Maior volume de demandas entre todas as Pastas; recorte por bairro ainda indisponível (null).',
    },
    {
      label: 'Principais reclamações na Ouvidoria 2025',
      valor: '14.975 (Top 4)',
      referencia: 'Ouvidoria 2025 · Reclamações',
      status: 'critico',
      nota: 'Troca de lâmpada (7.803), Manutenção em asfalto (2.991), Boca de lobo (2.413) e Patrolamento/saibramento (1.768).',
    },
    {
      label: 'Elogios recebidos na Ouvidoria 2025',
      valor: '93 (6,98%)',
      referencia: 'Ouvidoria 2025 · Elogios',
      status: 'bom',
      nota: '4ª Pasta mais elogiada da Prefeitura no consolidado anual de 2025 (de 1.332 elogios totais).',
    },
    {
      label: 'Cobertura FEPESE (Joinville 360)',
      valor: null,
      referencia: 'FEPESE · 0 perguntas diretas',
      status: 'sem_dado',
      nota: 'Pasta sem painel de acompanhamento entregue no escopo inicial da FEPESE (valor técnico: null).',
    },
  ],
  matrizIpa: [
    {
      id: 'seinfra-iluminacao-publica',
      indicador: 'Iluminação Pública (Troca de lâmpada / LED)',
      origem: 'Ouvidoria 2025: 7.803 reclamações (25,08%) · CSC 2026 / IPS 2026',
      quadrante: 'Q1',
      fator: 'BASICO',
      importancia: 100,
      desempenho: null,
      acaoRecomendada:
        'Prioridade máxima em serviço básico: monitorar tempo médio de atendimento e pontos reincidentes de troca de lâmpada, acelerando a substituição por luminárias LED.',
    },
    {
      id: 'seinfra-asfalto-pavimentacao',
      indicador: 'Manutenção de Asfalto / Pavimentação',
      origem: 'Ouvidoria 2025: 2.991 reclamações (9,61%) · CSC 2026 / CLP 2026',
      quadrante: 'Q1',
      fator: 'BASICO',
      importancia: 38,
      desempenho: null,
      acaoRecomendada:
        'Estruturar painel operacional de chamados de tapa-buraco e recapeamento com controle de reincidência por corredor viário e prazo de fechamento.',
    },
    {
      id: 'seinfra-drenagem-boca-lobo',
      indicador: 'Drenagem (Boca de lobo / Erosão)',
      origem: 'Ouvidoria 2025: 2.413 boca de lobo + 902 erosão · IPS 2026 / IEGM',
      quadrante: 'Q1',
      fator: 'BASICO',
      importancia: 42,
      desempenho: null,
      acaoRecomendada:
        'Implantar rotina preventiva de limpeza e desobstrução de bocas de lobo antes de períodos chuvosos e acompanhar obras corretivas de erosão.',
    },
    {
      id: 'seinfra-patrolamento-saibramento',
      indicador: 'Patrolamento / Saibramento de via',
      origem: 'Ouvidoria 2025: 1.768 reclamações (5,68%) · Zeladoria Viária',
      quadrante: 'Q1',
      fator: 'DESEMPENHO',
      importancia: 23,
      desempenho: null,
      acaoRecomendada:
        'Publicar cronograma previsível de manutenção de vias não pavimentadas com registro mensal de quilômetros atendidos e tempo de espera por chamado.',
    },
  ],
  playbook: [
    {
      eixo: 'Eixo 1 · Redução de Reincidência em Zeladoria (Ouvidoria 2025)',
      titulo: 'Atuação Preventiva em Iluminação Pública e Drenagem',
      prazoSugerido: 'Curto prazo (6 meses)',
      acoes: [
        'Segregar os 7.803 chamados de troca de lâmpada por tipo de falha e pontos reincidentes para priorizar troca definitiva por LED.',
        'Estabelecer calendário preventivo de limpeza de bocas de lobo (2.413 reclamações) e contenção de erosões (902 reclamações) antes dos picos de chuva.',
        'Integrar os protocolos da Ouvidoria com as ordens de serviço de campo para acompanhar prazo real de resolução.',
      ],
    },
    {
      eixo: 'Eixo 2 · Implantação de Painel Operacional Próprio',
      titulo: 'Superar a ausência de painel de acompanhamento na Pasta SEINFRA',
      prazoSugerido: 'Curto prazo (3–6 meses)',
      acoes: [
        'Criar painel operacional mensal da Pasta SEINFRA cobrindo iluminação, asfalto, drenagem e patrolamento (hoje com 0 perguntas diretas na FEPESE).',
        'Solicitar padronização de localização nos registros da Ouvidoria para habilitar futuramente a leitura por bairro (hoje null).',
      ],
    },
  ],
  benchmarking: [
    {
      cidade: 'Curitiba',
      uf: 'PR',
      destaque: 'Integração direta entre Central 156 e ordens de serviço de zeladoria',
      praticaReferencia:
        'Acompanhamento de prazo médio de atendimento por tipo de solicitação (iluminação, asfalto e drenagem) com georreferenciamento de reincidências.',
      fonte: 'Referência de gestão municipal · CSC 2026',
    },
    {
      cidade: 'Florianópolis',
      uf: 'SC',
      destaque: 'Modernização de parque de iluminação pública com telemonitoramento LED',
      praticaReferencia:
        'Substituição programada por luminárias LED reduzindo volume recorrente de chamados de troca de lâmpada e falhas em vias principais.',
      fonte: 'Referência SC · CSC 2026',
    },
  ],
  okrsSugeridos: [
    {
      id: 'seinfra-okr-1-iluminacao-drenagem',
      quadranteOrigem: 'Q1',
      pastaSigla: 'SEINFRA',
      objetivo:
        'Reduzir a reincidência de chamados da Ouvidoria em iluminação pública (7.803 reclamações) e drenagem urbana (2.413 boca de lobo + 902 erosão) com manutenção preventiva estruturada.',
      keyResults: [
        'Mapear 100% dos pontos reincidentes de troca de lâmpada e boca de lobo a partir dos registros de ordens de serviço da Pasta SEINFRA.',
        'Implantar rotina mensal de manutenção preventiva em iluminação LED e desobstrução de drenagem com acompanhamento do tempo médio de resposta.',
      ],
    },
    {
      id: 'seinfra-okr-2-painel-operacional',
      quadranteOrigem: 'Q1',
      pastaSigla: 'SEINFRA',
      objetivo:
        'Implantar o primeiro painel operacional da Pasta SEINFRA (hoje com 0 perguntas diretas na FEPESE) integrando zeladoria viária, asfalto, patrolamento e retorno à Ouvidoria.',
      keyResults: [
        'Publicar painel mensal com indicadores operacionais dos 4 principais temas da Ouvidoria 2025 (iluminação, asfalto, drenagem e patrolamento).',
        'Integrar os registros de atendimento da Pasta com localização padronizada para viabilizar o acompanhamento territorial por bairro.',
      ],
    },
  ],
  termosIpa: {
    'seinfra-iluminacao-publica': ['iluminacao', 'lampada', 'led', 'energia'],
    'seinfra-asfalto-pavimentacao': ['asfalto', 'paviment', 'infraestrutura', 'vias', 'calcada'],
    'seinfra-drenagem-boca-lobo': ['drenagem', 'boca de lobo', 'erosao', 'alagamento', 'macrodrenagem'],
    'seinfra-patrolamento-saibramento': ['patrolamento', 'saibramento', 'zeladoria'],
  },
};
