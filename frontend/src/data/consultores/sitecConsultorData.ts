import { desempenhoIegm, textoDimensaoJoinville } from '../iegmMunicipal';
import type { PastaConsultorData } from '../../types/pastaConsultor';
import { coberturaDaPasta } from './cobertura';

export const consultor: PastaConsultorData = {
  ordem: 5,
  pastaSigla: 'SITEC',
  pastaNome: 'Pasta de Inovação e Tecnologia',
  versaoSchema: '1.0.0',
  atualizadoEm: '2026-12-23',
  avisoCalibracao: {
    titulo: 'Competência compartilhada em Telecomunicações',
    descricao:
      'O pilar Telecomunicações (253º no CLP 2026) depende de atuação conjunta com Anatel e operadoras privadas (licenciamento municipal de antenas, infraestrutura e cobertura 4G/5G). A Pasta SITEC segue sem painel de acompanhamento entregue na FEPESE (0 perguntas) e o i-GovTI (IEGM/TCE-SC) teve nota 0,43 em 2024, na faixa C.',
  },
  coberturaFepese: coberturaDaPasta('SITEC'),
  diagnostico: [
    {
      label: 'CLP 2026 · Telecomunicações (> 100º)',
      valor: '253º (58,05 · Δ +24)',
      referencia: 'CLP 2026 · Peso 8,47%',
      status: 'critico',
      nota: 'Pilar em alerta abaixo da 100ª posição apesar do avanço de +24 posições; atuação compartilhada com Anatel e operadoras.',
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
      valor: textoDimensaoJoinville('i-GovTI'),
      referencia: 'IEGM 2024 (TCE-SC)',
      status: 'atencao',
      nota: 'Nota de Joinville nos dados abertos do IEGM. Em 2023 era 0,48.',
    },
    {
      label: 'CLP 2026 · Inovação e Dinamismo (SDE/SITEC)',
      valor: '42º (29,92 · Δ +4)',
      referencia: 'CLP 2026 · Peso 16,10%',
      status: 'atencao',
      nota: 'Pilar de alto peso compartilhado com SDE; avanço de 4 posições, a consolidar com coordenação em tecnologia e serviços digitais.',
    },
  ],
  matrizIpa: [
    {
      id: 'sitec-telecomunicacoes-conectividade',
      indicador: 'Telecomunicações / Conectividade (4G/5G e Banda Larga)',
      origem: 'CLP 2026: 253º (nota 58,05 · Δ +24) · Compartilhado: Anatel / Operadoras',
      quadrante: 'Q1',
      fator: 'DESEMPENHO',
      importancia: 92,
      desempenho: 58,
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
      origem: `IEGM 2024 / TCE-SC · ${textoDimensaoJoinville('i-GovTI')}`,
      quadrante: 'Q1',
      fator: 'BASICO',
      importancia: 80,
      desempenho: desempenhoIegm('i-GovTI'),
      acaoRecomendada:
        'A nota caiu de 0,48 em 2023 para 0,43 em 2024. Revisar as respostas do questionário i-GovTI e manter checklist de segurança da informação, continuidade de sistemas e evidências.',
    },
  ],
  playbook: [
    {
      eixo: 'Eixo 1 · CLP Telecomunicações (253º · Compartilhado com Anatel/Operadoras)',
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
      destaque: '2º CLP 2026 · Referência em ecossistema digital e conectividade',
      praticaReferencia:
        'Legislação moderna de antenas 5G combinada a portal unificado de serviços digitais com acompanhamento de uso pela população.',
      fonte: 'CLP 2026 / Referência SC',
    },
    {
      cidade: 'Curitiba',
      uf: 'PR',
      destaque: 'Referência no Ranking CSC em Governo Digital e Tecnologia',
      praticaReferencia:
        'Padronização de protocolos eletrônicos, governança corporativa de TI e integração de dados abertos entre Pastas.',
      fonte: 'CSC 2026 / CLP 2026',
    },
  ],
  okrsSugeridos: [
    {
      id: 'sitec-okr-1-telecom-anatel',
      quadranteOrigem: 'Q1',
      pastaSigla: 'SITEC',
      objetivo:
        'Tirar o pilar Telecomunicações (253º no CLP 2026 · nota 58,05) da zona de alerta, estruturando o monitoramento de dados abertos da Anatel (SCM/SMP e 4G/5G) e agilizando o licenciamento local.',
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
  termosIpa: {
    'sitec-telecomunicacoes-conectividade': [
      'telecomunicacoes',
      'banda larga',
      '5g',
      '4g',
      'fibra',
      'conectividade',
      'internet',
      'anatel',
      'scm',
      'smp',
    ],
    'sitec-servicos-publicos-digitais': [
      'servicos publicos digitais',
      'governo digital',
      'protocolo',
      'digitaliz',
      'transformacao digital',
      'dados abertos',
      'cidades inteligentes',
    ],
    'sitec-governanca-ti-igovti': ['i-govti', 'governanca de ti', 'iegm', 'seguranca da informacao'],
  },
};
