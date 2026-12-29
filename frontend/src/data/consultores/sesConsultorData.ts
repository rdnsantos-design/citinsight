import { desempenhoIegm, textoDimensaoJoinville } from '../iegmMunicipal';
import type { PastaConsultorData } from '../../types/pastaConsultor';
import { coberturaDaPasta } from './cobertura';

export const consultor: PastaConsultorData = {
  ordem: 2,
  pastaSigla: 'SES',
  pastaNome: 'Pasta da Saúde',
  versaoSchema: '1.0.0',
  atualizadoEm: '2026-12-23',
  avisoCalibracao: {
    titulo: 'Calibração da percepção cidadã (Ouvidoria 156) e séries clínicas isoladas',
    descricao:
      'Os indicadores de Acesso e Qualidade da Saúde refletem dados oficiais auditados do IDGM 2024 e do CLP 2026. A percepção cidadã da Ouvidoria 156 e os painéis operacionais de Mortalidade Infantil, Pré-natal (7+) e DCNT seguem explicitamente como null até entrega ou integração.',
  },
  coberturaFepese: coberturaDaPasta('SES'),
  diagnostico: [
    {
      label: 'IDGM 2024 · Área Saúde',
      valor: '2º BR (0,665)',
      referencia: 'Macroplan · IDGM 2024',
      status: 'bom',
      nota: '2º melhor desempenho nacional em Saúde entre os 100 maiores municípios avaliados.',
    },
    {
      label: 'CLP 2026 · Qualidade da Saúde',
      valor: '7º (89,87 · Δ +8)',
      referencia: 'CLP 2026 · Peso 6,36%',
      status: 'bom',
      nota: 'Excelência nacional em Q2, com avanço de 8 posições; manter a proteção contínua.',
    },
    {
      label: 'CLP 2026 · Acesso à Saúde',
      valor: '71º (58,18 · Δ +127)',
      referencia: 'CLP 2026 · Peso 5,08%',
      status: 'atencao',
      nota: 'Subiu 127 posições e saiu do alerta de 100ª posição. A vacinação (88,3%) segue abaixo da meta de 95%.',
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
      origem: 'CLP 2026 Acesso à Saúde (71º · Δ +127) · IDGM 2024 · IPS 2026',
      quadrante: 'Q1',
      fator: 'BASICO',
      importancia: 95,
      desempenho: 58,
      acaoRecomendada:
        'Prioridade máxima: consolidar a recuperação no CLP Acesso à Saúde (71º) ampliando cobertura de equipes ESF, horários estendidos em UBSFs e redução de filas na regulação.',
    },
    {
      id: 'ses-vacinacao-imunizacao',
      indicador: 'Cobertura vacinal e imunização completa',
      origem: 'CLP Acesso à Saúde (71º) · CSC 2026 · IPS 2026 · Backlog FEPESE',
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
      origem: 'IDGM 2024 (2º BR · 0,665) · CLP Qualidade da Saúde (7º · 89,87 · Δ +8)',
      quadrante: 'Q2',
      fator: 'DESEMPENHO',
      importancia: 92,
      desempenho: 90,
      acaoRecomendada:
        'Proteger a liderança nacional (2º IDGM · 7º CLP) monitorando desfechos hospitalares e consolidando o avanço de 8 posições no pilar.',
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
      origem: `IEGM 2024 / TCE-SC · ${textoDimensaoJoinville('i-Saúde')}`,
      quadrante: 'Q3',
      fator: 'BASICO',
      importancia: 55,
      desempenho: desempenhoIegm('i-Saúde'),
      acaoRecomendada:
        'A nota caiu de 0,59 em 2023 para 0,55 em 2024. Revisar as respostas do questionário i-Saúde e manter checklist trimestral de evidências, junto com as 31 perguntas em fila na FEPESE.',
    },
  ],
  playbook: [
    {
      eixo: 'Eixo 1 · CLP Acesso à Saúde (71º · Δ +127)',
      titulo: 'Consolidação da Atenção Primária, Vacinação e Regulação',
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
      eixo: 'Eixo 3 · Proteção de Liderança (IDGM 2º BR · CLP Qualidade 7º)',
      titulo: 'Blindagem da Qualidade Assistencial e Redução de CSAP',
      prazoSugerido: 'Contínuo (12 meses)',
      acoes: [
        'Monitorar internações por Condições Sensíveis à Atenção Primária (CSAP) como indicador antecedente do pilar Qualidade da Saúde.',
        'Alinhar protocolos entre UBSFs, UPAs e rede hospitalar para evitar regressão no pilar (Δ +8).',
      ],
    },
  ],
  benchmarking: [
    {
      cidade: 'Florianópolis',
      uf: 'SC',
      destaque: '2º CLP 2026 · Referência em Atenção Primária (APS)',
      praticaReferencia:
        'Alta cobertura de Estratégia Saúde da Família com prontuário integrado, teleorientação e regulação territorializada.',
      fonte: 'CLP 2026 / Referência SC',
    },
    {
      cidade: 'Curitiba',
      uf: 'PR',
      destaque: '4º CLP 2026 · Prontuário digital e saúde preventiva',
      praticaReferencia:
        'Integração entre aplicativo cidadão, histórico clínico unificado e programas contínuos de acompanhamento de crônicos e gestantes.',
      fonte: 'CLP 2026',
    },
    {
      cidade: 'Maringá',
      uf: 'PR',
      destaque: '7º CLP 2026 · Desempenho consistente em Saúde (IDGM)',
      praticaReferencia:
        'Gestão orientada a indicadores clínicos por território com acompanhamento próximo de vacinação e atenção materno-infantil.',
      fonte: 'CLP 2026 / IDGM 2024',
    },
  ],
  okrsSugeridos: [
    {
      id: 'ses-okr-1-acesso-saude',
      quadranteOrigem: 'Q1',
      pastaSigla: 'SES',
      objetivo:
        'Consolidar a recuperação em Acesso à Saúde (CLP 2026: 71º · Δ +127), ampliando a cobertura efetiva da Atenção Primária e a vacinação infantil com monitoramento operacional contínuo.',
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
        'Proteger a excelência nacional da SES (IDGM 2º BR · CLP Qualidade 7º) eliminando a cegueira operacional sobre pré-natal (7+), mortalidade infantil e DCNT (30–69 anos).',
      keyResults: [
        'Publicar painel mensal próprio de desfechos clínicos (pré-natal 7+ consultas, mortalidade infantil e DCNT) cobrindo 100% dos distritos sanitários.',
        'Reduzir internações por Condições Sensíveis à Atenção Primária (CSAP) com acompanhamento trimestral de hipertensos e diabéticos nas UBSFs.',
      ],
    },
  ],
  termosIpa: {
    'ses-acesso-saude-aps': [
      'acesso a saude',
      'atencao basica',
      'atencao primaria',
      'csap',
      'leitos',
      'medicos',
      'enfermagem',
      'nutricao e cuidados medicos',
    ],
    'ses-vacinacao-imunizacao': ['vacin', 'imuniz', 'poliomielite'],
    'ses-qualidade-saude': [
      'qualidade da saude',
      'dgm 2024',
      'area saude',
      'saude e bem-estar',
      'expectativa de vida',
    ],
    'ses-prontuario-eletronico': ['prontuario'],
    'ses-mortalidade-dcnt': ['dcnt', 'doencas cronicas', 'cronicas nao transmissiveis'],
    'ses-mortalidade-infantil-prenatal': ['mortalidade infantil', 'criancas 5 anos', 'pre-natal'],
    'ses-isaude-iegm': ['i-saude', 'iegm'],
  },
};
