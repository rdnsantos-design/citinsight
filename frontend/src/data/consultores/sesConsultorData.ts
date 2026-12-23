import type { PastaConsultorData } from '../../types/pastaConsultor';

export const sesConsultorData: PastaConsultorData = {
  pastaSigla: 'SES',
  pastaNome: 'Secretaria da Saúde',
  versaoSchema: '1.0.0',
  atualizadoEm: '2026-12-23',
  avisoCalibracao: {
    titulo: 'Calibração da percepção cidadã (Ouvidoria 156) e séries clínicas isoladas',
    descricao:
      'Os indicadores de Acesso e Qualidade da Saúde refletem dados oficiais auditados do IDGM 2024 e do CLP 2025. A percepção cidadã da Ouvidoria 156, a desagregação municipal do i-Saúde (TCE-SC) e os painéis operacionais de Mortalidade Infantil, Pré-natal (7+) e DCNT seguem explicitamente como null até entrega ou integração.',
  },
  coberturaFepese: {
    totalIndicadores: 36,
    semDado: 20,
    backlog: 11,
    prontos: 5,
  },
  diagnostico: [
    {
      label: 'IDGM 2024 · Área Saúde',
      valor: '2º BR (0,665)',
      referencia: 'Macroplan · IDGM 2024',
      status: 'bom',
      nota: '2º melhor desempenho nacional em Saúde entre os 100 maiores municípios avaliados.',
    },
    {
      label: 'CLP 2025 · Qualidade da Saúde',
      valor: '15º (89,25 · Δ -9)',
      referencia: 'CLP 2025 · Peso 6,36%',
      status: 'bom',
      nota: 'Excelência nacional em Q2, mas com recuo de 9 posições exigindo proteção contínua.',
    },
    {
      label: 'CLP 2025 · Acesso à Saúde (> 100º)',
      valor: '198º (51,86 · Δ -178)',
      referencia: 'CLP 2025 · Peso 5,08%',
      status: 'critico',
      nota: 'Pilar em alerta crítico abaixo da 100ª posição com queda de 178 colocações — prioridade máxima Q1.',
    },
    {
      label: 'Mortalidade DCNT / Painéis FEPESE',
      valor: null,
      referencia: 'FEPESE · 3/34 prontas (31 backlog)',
      status: 'sem_dado',
      nota: 'Mortalidade prematura por DCNT, pré-natal (7+) e mortalidade infantil estão fora do escopo FEPESE (null).',
    },
  ],
  matrizIpa: [
    {
      id: 'ses-acesso-saude-aps',
      indicador: 'Acesso à saúde · Cobertura de Atenção Básica (APS)',
      origem: 'CLP 2025 Acesso à Saúde (198º · Δ -178) · IDGM 2024 · IPS 2026',
      quadrante: 'Q1',
      fator: 'BASICO',
      importancia: 95,
      desempenho: 52,
      acaoRecomendada:
        'Prioridade máxima: reverter a queda no CLP Acesso à Saúde (198º) ampliando cobertura de equipes ESF, horários estendidos em UBSFs e redução de filas na regulação.',
    },
    {
      id: 'ses-vacinacao-imunizacao',
      indicador: 'Cobertura vacinal e imunização completa',
      origem: 'CLP Acesso à Saúde (198º) · CSC 2026 · IPS 2026 · Backlog FEPESE',
      quadrante: 'Q1',
      fator: 'BASICO',
      importancia: 88,
      desempenho: 48,
      acaoRecomendada:
        'Ativar busca ativa nominal por distrito sanitário e colocar em produção o painel de imunização hoje em backlog na FEPESE.',
    },
    {
      id: 'ses-qualidade-saude',
      indicador: 'Qualidade da saúde · Desempenho assistencial (IDGM / CLP)',
      origem: 'IDGM 2024 (2º BR · 0,665) · CLP Qualidade da Saúde (15º · 89,25 · Δ -9)',
      quadrante: 'Q2',
      fator: 'DESEMPENHO',
      importancia: 92,
      desempenho: 89,
      acaoRecomendada:
        'Proteger a liderança nacional (2º IDGM · 15º CLP) monitorando desfechos hospitalares e estancando a perda de 9 posições no pilar.',
    },
    {
      id: 'ses-prontuario-eletronico',
      indicador: 'Prontuário eletrônico unificado on-line',
      origem: 'CSC 2026 · Painel entregue FEPESE (Joinville 360)',
      quadrante: 'Q2',
      fator: 'EXCITACAO',
      importancia: 76,
      desempenho: 82,
      acaoRecomendada:
        'Usar a maturidade do prontuário eletrônico (já entregue no Joinville 360) para acionar alertas automáticos de faltosos e pacientes crônicos.',
    },
    {
      id: 'ses-mortalidade-dcnt',
      indicador: 'Mortalidade prematura por DCNT (30–69 anos)',
      origem: 'IDGM 2024 · IPS 2026 · Fora do escopo FEPESE',
      quadrante: 'CEGUEIRA',
      fator: 'BASICO',
      importancia: 90,
      desempenho: null,
      acaoRecomendada:
        'Sem painel operacional na FEPESE: estruturar série mensal de hipertensos/diabéticos descompensados e óbitos evitáveis por distrito.',
    },
    {
      id: 'ses-mortalidade-infantil-prenatal',
      indicador: 'Mortalidade infantil e Pré-natal (7+ consultas)',
      origem: 'IDGM 2024 · CSC 2026 · IPS 2026 · Fora do escopo FEPESE',
      quadrante: 'CEGUEIRA',
      fator: 'BASICO',
      importancia: 94,
      desempenho: null,
      acaoRecomendada:
        'Sem painel operacional entregue: instituir monitoramento nominal de gestantes para garantir 7+ consultas e acompanhamento de recém-nascidos de risco.',
    },
    {
      id: 'ses-isaude-iegm',
      indicador: 'Conformidade documental i-Saúde (IEGM/TCE-SC)',
      origem: 'IEGM / TCE-SC · Escopo estadual SC · Backlog FEPESE',
      quadrante: 'Q3',
      fator: 'BASICO',
      importancia: 55,
      desempenho: null,
      acaoRecomendada:
        'Sem dado municipal individual publicado no TCE-SC: manter checklist trimestral de evidências do i-Saúde integrado às 31 perguntas em backlog FEPESE.',
    },
  ],
  playbook: [
    {
      eixo: 'Eixo 1 · CLP Acesso à Saúde (198º · Δ -178)',
      titulo: 'Recuperação da Atenção Primária, Vacinação e Regulação',
      prazoSugerido: 'Curto prazo (6 meses)',
      acoes: [
        'Priorizar o fechamento das lacunas de cobertura ESF/APS nos territórios de maior crescimento populacional.',
        'Ativar busca ativa nominal de cobertura vacinal integrada às escolas e equipes de agentes comunitários.',
        'Antecipar no Joinville 360 a entrega dos painéis em backlog de filas assistenciais, leitos e cobertura APS.',
      ],
    },
    {
      eixo: 'Eixo 2 · Cegueira de Desfechos Clínicos (FEPESE)',
      titulo: 'Painel Mensal de Resultados Clínicos (Pré-natal, Infantil e DCNT)',
      prazoSugerido: 'Curto prazo (6 meses)',
      acoes: [
        'Complementar o escopo operacional FEPESE (34 perguntas) com painel mensal de mortalidade infantil, pré-natal 7+ consultas e DCNT por distrito sanitário.',
        'Integrar alertas do prontuário eletrônico para acompanhamento nominal de gestantes faltosas e crônicos descompensados.',
      ],
    },
    {
      eixo: 'Eixo 3 · Proteção de Liderança (IDGM 2º BR · CLP Qualidade 15º)',
      titulo: 'Blindagem da Qualidade Assistencial e Redução de CSAP',
      prazoSugerido: 'Contínuo (12 meses)',
      acoes: [
        'Monitorar internações por Condições Sensíveis à Atenção Primária (CSAP) como indicador antecedente do pilar Qualidade da Saúde.',
        'Alinhar protocolos entre UBSFs, UPAs e rede hospitalar para evitar regressão adicional no pilar (Δ -9).',
      ],
    },
  ],
  benchmarking: [
    {
      cidade: 'Florianópolis',
      uf: 'SC',
      destaque: '1º CLP 2025 · Referência em Atenção Primária (APS)',
      praticaReferencia:
        'Alta cobertura de Estratégia Saúde da Família com prontuário integrado, teleorientação e regulação territorializada.',
      fonte: 'CLP 2025 / Referência SC',
    },
    {
      cidade: 'Curitiba',
      uf: 'PR',
      destaque: '5º CLP 2025 · Prontuário digital e saúde preventiva',
      praticaReferencia:
        'Integração entre aplicativo cidadão, histórico clínico unificado e programas contínuos de acompanhamento de crônicos e gestantes.',
      fonte: 'CLP 2025',
    },
    {
      cidade: 'Maringá',
      uf: 'PR',
      destaque: '7º CLP 2025 · Desempenho consistente em Saúde (IDGM)',
      praticaReferencia:
        'Gestão orientada a indicadores clínicos por território com acompanhamento próximo de vacinação e atenção materno-infantil.',
      fonte: 'CLP 2025 / IDGM 2024',
    },
  ],
  okrsSugeridos: [
    {
      id: 'ses-okr-1-acesso-saude',
      quadranteOrigem: 'Q1',
      pastaSigla: 'SES',
      objetivo:
        'Reverter o alerta crítico em Acesso à Saúde (CLP 2025: 198º · Δ -178), ampliando a cobertura efetiva da Atenção Primária e a vacinação infantil com monitoramento operacional contínuo.',
      keyResults: [
        'Colocar em produção os painéis prioritários em backlog da FEPESE (cobertura APS/ESF, vacinação e filas de regulação) com atualização mensal por distrito sanitário.',
        'Implantar protocolo de busca ativa nominal via prontuário eletrônico para ampliar cobertura vacinal e reduzir faltas em consultas de Atenção Primária.',
      ],
    },
    {
      id: 'ses-okr-2-desfechos-clinicos',
      quadranteOrigem: 'Q2',
      pastaSigla: 'SES',
      objetivo:
        'Proteger a excelência nacional da SES (IDGM 2º BR · CLP Qualidade 15º) eliminando a cegueira operacional sobre pré-natal (7+), mortalidade infantil e DCNT (30–69 anos).',
      keyResults: [
        'Publicar painel mensal próprio de desfechos clínicos (pré-natal 7+ consultas, mortalidade infantil e DCNT) cobrindo 100% dos distritos sanitários.',
        'Reduzir internações por Condições Sensíveis à Atenção Primária (CSAP) com acompanhamento trimestral de hipertensos e diabéticos nas UBSFs.',
      ],
    },
  ],
};
