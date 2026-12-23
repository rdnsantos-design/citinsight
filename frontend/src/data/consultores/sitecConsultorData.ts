import type { PastaConsultorData } from '../../types/pastaConsultor';

export const sitecConsultorData: PastaConsultorData = {
  pastaSigla: 'SITEC',
  pastaNome: 'Secretaria de Inovação e Tecnologia',
  versaoSchema: '1.0.0',
  atualizadoEm: '2026-12-23',
  avisoCalibracao: {
    titulo: 'Competência compartilhada em Telecomunicações e escopo estadual do i-GovTI',
    descricao:
      'O pilar Telecomunicações (277º no CLP 2025) depende de atuação conjunta com Anatel e operadoras privadas (licenciamento municipal de antenas, infraestrutura e cobertura 4G/5G). A Pasta SITEC segue sem painel de acompanhamento entregue na FEPESE (0 perguntas) e o i-GovTI (IEGM/TCE-SC) exibe apenas a Média de SC (TCE-SC), mantendo o desempenho municipal como null até carga individual.',
  },
  coberturaFepese: {
    totalIndicadores: 3,
    semDado: 3,
    backlog: 0,
    prontos: 0,
  },
  diagnostico: [
    {
      label: 'CLP 2025 · Telecomunicações (> 100º)',
      valor: '277º (60,95 · Δ +36)',
      referencia: 'CLP 2025 · Peso 8,47%',
      status: 'critico',
      nota: 'Pilar em alerta abaixo da 100ª posição apesar do avanço de +36 posições; atuação compartilhada com Anatel e operadoras.',
    },
    {
      label: 'Cobertura FEPESE (Joinville 360)',
      valor: null,
      referencia: 'FEPESE · 0 perguntas',
      status: 'sem_dado',
      nota: 'Sem painel de acompanhamento entregue na FEPESE para conectividade, serviços digitais e governança de TI (valor técnico: null).',
    },
    {
      label: 'IEGM (TCE-SC) · i-GovTI',
      valor: null,
      referencia: 'Média de SC (TCE-SC)',
      status: 'sem_dado',
      nota: 'Base atual traz apenas a Média de SC (TCE-SC), sem nota municipal individual de Joinville (valor técnico: null).',
    },
    {
      label: 'CLP 2025 · Inovação e Dinamismo (SDE/SITEC)',
      valor: '46º (31,59 · Δ -16)',
      referencia: 'CLP 2025 · Peso 16,10%',
      status: 'atencao',
      nota: 'Pilar de alto peso compartilhado com SDE; recuo de 16 posições exige coordenação em tecnologia e serviços digitais.',
    },
  ],
  matrizIpa: [
    {
      id: 'sitec-telecomunicacoes-conectividade',
      indicador: 'Telecomunicações / Conectividade (4G/5G e Banda Larga)',
      origem: 'CLP 2025: 277º (nota 60,95 · Δ +36) · Compartilhado: Anatel / Operadoras',
      quadrante: 'Q1',
      fator: 'DESEMPENHO',
      importancia: 92,
      desempenho: 61,
      acaoRecomendada:
        'Prioridade máxima: cruzar dados públicos da Anatel (SCM/SMP e cobertura 4G/5G) com gargalos municipais de licenciamento de antenas e infraestrutura de fibra.',
    },
    {
      id: 'sitec-servicos-publicos-digitais',
      indicador: 'Serviços Públicos Digitais & Protocolos',
      origem: 'CSC 2026 / ISO 37122 · Sem painel de acompanhamento',
      quadrante: 'CEGUEIRA',
      fator: 'DESEMPENHO',
      importancia: 85,
      desempenho: null,
      acaoRecomendada:
        'Sem painel operacional entregue na FEPESE: estruturar catálogo auditável com taxa de digitalização de serviços, volume de protocolos on-line e tempo de resposta.',
    },
    {
      id: 'sitec-governanca-ti-igovti',
      indicador: 'Governança de TI (i-GovTI — IEGM/TCE-SC)',
      origem: 'IEGM / TCE-SC · Média de SC (TCE-SC) · Sem nota municipal (null)',
      quadrante: 'CEGUEIRA',
      fator: 'BASICO',
      importancia: 80,
      desempenho: null,
      acaoRecomendada:
        'Sem boletim municipal isolado no TCE-SC: manter checklist contínuo de segurança da informação, continuidade de sistemas e evidências exigidas no questionário i-GovTI.',
    },
  ],
  playbook: [
    {
      eixo: 'Eixo 1 · CLP Telecomunicações (277º · Compartilhado com Anatel/Operadoras)',
      titulo: 'Mapeamento de Cobertura 4G/5G e Agilidade no Licenciamento de Antenas',
      prazoSugerido: 'Curto prazo (6 meses)',
      acoes: [
        'Consolidar série trimestral com dados abertos da Anatel (acessos banda larga fixa SCM, móvel SMP e cobertura 4G/5G) para acompanhar a evolução de Joinville.',
        'Atuar com SDE, SEPUR e operadoras para destravar licenciamento de estações rádio-base (antenas 5G) e áreas com sombra de conectividade.',
      ],
    },
    {
      eixo: 'Eixo 2 · Painel de Serviços Digitais e Prontidão i-GovTI',
      titulo: 'Construir o painel operacional da Pasta SITEC (hoje 0 perguntas na FEPESE)',
      prazoSugerido: 'Curto prazo (3–6 meses)',
      acoes: [
        'Instrumentar painel mensal de serviços públicos digitais (total de serviços ofertados, protocolos 100% digitais e disponibilidade dos sistemas).',
        'Acompanhar trimestralmente os requisitos de governança, segurança da informação e planejamento de TI exigidos pelo i-GovTI (TCE-SC).',
      ],
    },
  ],
  benchmarking: [
    {
      cidade: 'Florianópolis',
      uf: 'SC',
      destaque: '1º CLP 2025 · Referência em ecossistema digital e conectividade',
      praticaReferencia:
        'Legislação moderna de antenas 5G combinada a portal unificado de serviços digitais com acompanhamento de uso pela população.',
      fonte: 'CLP 2025 / Referência SC',
    },
    {
      cidade: 'Curitiba',
      uf: 'PR',
      destaque: 'Referência no Ranking CSC em Governo Digital e Tecnologia',
      praticaReferencia:
        'Padronização de protocolos eletrônicos, governança corporativa de TI e integração de dados abertos entre Pastas.',
      fonte: 'CSC 2026 / CLP 2025',
    },
  ],
  okrsSugeridos: [
    {
      id: 'sitec-okr-1-telecom-anatel',
      quadranteOrigem: 'Q1',
      pastaSigla: 'SITEC',
      objetivo:
        'Tirar o pilar Telecomunicações (277º no CLP 2025 · nota 60,95) da zona de alerta, estruturando o monitoramento de dados abertos da Anatel (SCM/SMP e 4G/5G) e agilizando o licenciamento local.',
      keyResults: [
        'Publicar acompanhamento trimestral com dados oficiais da Anatel (banda larga fixa SCM, banda larga móvel SMP e cobertura 4G/5G) comparando Joinville com cidades de mesmo porte.',
        'Articular plano conjunto com operadoras e Pastas licenciadoras para reduzir o prazo de aprovação de novas antenas 5G nas regiões com menor cobertura.',
      ],
    },
    {
      id: 'sitec-okr-2-painel-servicos-igovti',
      quadranteOrigem: 'Q1',
      pastaSigla: 'SITEC',
      objetivo:
        'Implantar o painel operacional da Pasta SITEC (hoje com 0 perguntas na FEPESE) cobrindo serviços públicos digitais e requisitos de governança de TI (i-GovTI / TCE-SC).',
      keyResults: [
        'Colocar em operação painel mensal com percentual de serviços públicos digitalizados, volume de protocolos digitais e disponibilidade dos sistemas municipais.',
        'Estruturar rotina semestral de auditoria interna das evidências do questionário i-GovTI (segurança da informação, continuidade e governança de TI).',
      ],
    },
  ],
};
