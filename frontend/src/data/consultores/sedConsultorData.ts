import { desempenhoIegm, textoDimensaoJoinville } from '../iegmMunicipal';
import type { PastaConsultorData } from '../../types/pastaConsultor';
import { coberturaDaPasta } from './cobertura';

export const consultor: PastaConsultorData = {
  ordem: 3,
  pastaSigla: 'SED',
  pastaNome: 'Pasta de Educação',
  versaoSchema: '1.0.0',
  atualizadoEm: '2026-12-23',
  avisoCalibracao: {
    titulo: 'Calibração da percepção cidadã (Ouvidoria 156) e lacunas de Acesso (Pré-escola)',
    descricao:
      'Os indicadores de Qualidade e Acesso refletem dados oficiais auditados do IDGM 2024 e do CLP 2026. A percepção cidadã da Ouvidoria 156 e o painel operacional de Pré-escola (4–5 anos) permanecem explicitamente como null até integração.',
  },
  coberturaFepese: coberturaDaPasta('SED'),
  diagnostico: [
    {
      label: 'IDGM 2024 · IDEB EF II',
      valor: '1º BR (5,7)',
      referencia: 'Macroplan · IDGM 2024',
      status: 'bom',
      nota: '1º lugar entre as 100 maiores cidades no IDEB dos Anos Finais da rede pública (nota 5,7), empatada com Teresina (PI).',
    },
    {
      label: 'CLP 2026 · Qualidade da Educação',
      valor: '36º (60,07 · Δ +1)',
      referencia: 'CLP 2026 · Peso 5,08%',
      status: 'bom',
      nota: 'Posição mantida depois do salto de 85 colocações na edição anterior (o CLP repete o Ideb 2023); diferencial estratégico em Q2.',
    },
    {
      label: 'CLP 2026 · Acesso à Educação (> 100º)',
      valor: '254º (28,88 · Δ -13)',
      referencia: 'CLP 2026 · Peso 6,36%',
      status: 'critico',
      nota: 'Pilar em alerta crítico, com queda de 13 posições (creche 0–3, pré-escola e tempo integral) — prioridade máxima Q1.',
    },
    {
      label: 'Pré-escola (4–5) / Ouvidoria 156',
      valor: null,
      referencia: 'FEPESE · 45/91 prontas (42 backlog)',
      status: 'sem_dado',
      nota: 'Sem painel FEPESE planejado para Pré-escola (4–5 anos) e sem série comparativa municipal calibrada de Ouvidoria 156 (null).',
    },
  ],
  matrizIpa: [
    {
      id: 'sed-acesso-educacao-creche',
      indicador: 'Acesso à educação · Creche (0–3 anos) e vagas em CEIs',
      origem: 'CLP 2026 Acesso à Educação (254º · Δ -13) · IDGM 2024 · CSC 2026',
      quadrante: 'Q1',
      fator: 'BASICO',
      importancia: 96,
      desempenho: 29,
      acaoRecomendada:
        'Prioridade máxima: atacar o gargalo de Acesso à Educação (254º) tirando do backlog FEPESE o painel semanal de fila de creche (0–3) e expandindo vagas por microterritório.',
    },
    {
      id: 'sed-capital-humano-em',
      indicador: 'Capital humano e permanência escolar (Ensino Médio / Superior)',
      origem: 'CLP 2026 Capital Humano (197º · Δ -39) · IPS 2026',
      quadrante: 'Q1',
      fator: 'DESEMPENHO',
      importancia: 86,
      desempenho: 34,
      acaoRecomendada:
        'Articular com rede estadual e SDE programas de permanência juvenil, orientação profissional e combate ao abandono/distorção idade-série.',
    },
    {
      id: 'sed-ideb-qualidade',
      indicador: 'Qualidade da educação · IDEB Anos Finais (EF II) e Iniciais',
      origem: 'IDGM 2024 (1º BR · 5,7) · CLP Qualidade da Educação (36º · 60,07 · Δ +1)',
      quadrante: 'Q2',
      fator: 'EXCITACAO',
      importancia: 94,
      desempenho: 85,
      acaoRecomendada:
        'Proteger a liderança nacional no IDEB EF II (1º BR) mantendo avaliações diagnósticas bimestrais e os 45 painéis já entregues no Joinville 360.',
    },
    {
      id: 'sed-conectividade-escolas',
      indicador: 'Conectividade banda larga e dispositivos digitais escolares',
      origem: 'CSC 2026 · Backlog FEPESE (SED / SITEC)',
      quadrante: 'Q2',
      fator: 'DESEMPENHO',
      importancia: 78,
      desempenho: 64,
      acaoRecomendada:
        'Alinhar com SITEC a priorização do backlog de infraestrutura digital escolar para sustentar ganho em CSC 2026 e tempo integral.',
    },
    {
      id: 'sed-pre-escola-4-5',
      indicador: 'Cobertura de Pré-escola (4–5 anos)',
      origem: 'IDGM 2024 · Sem painel planejado FEPESE',
      quadrante: 'CEGUEIRA',
      fator: 'BASICO',
      importancia: 88,
      desempenho: null,
      acaoRecomendada:
        'Sem painel operacional planejado na FEPESE: criar monitoramento territorial de matrícula e demanda reprimida na faixa 4–5 anos.',
    },
    {
      id: 'sed-ieduc-iegm',
      indicador: 'Conformidade documental i-Educ (IEGM/TCE-SC)',
      origem: `IEGM 2024 / TCE-SC · ${textoDimensaoJoinville('i-Educ')}`,
      quadrante: 'Q3',
      fator: 'BASICO',
      importancia: 52,
      desempenho: desempenhoIegm('i-Educ'),
      acaoRecomendada:
        'A nota subiu de 0,34 em 2023 para 0,52 em 2024. Usar a base pronta no Joinville 360 para auditoria trimestral do i-Educ.',
    },
  ],
  playbook: [
    {
      eixo: 'Eixo 1 · CLP Acesso à Educação (254º · Δ -13)',
      titulo: 'Expansão Territorial de Creches (0–3) e Tempo Integral',
      prazoSugerido: 'Curto prazo (6 meses)',
      acoes: [
        'Priorizar a entrega das perguntas em backlog FEPESE ligadas à fila de creche (0–3 anos) e capacidade por CEI.',
        'Cruzar fila de espera georreferenciada com expansão de vagas próprias/conveniadas nos bairros de maior déficit.',
        'Ampliar progressivamente a oferta de matrículas em tempo integral nas unidades de maior vulnerabilidade.',
      ],
    },
    {
      eixo: 'Eixo 2 · Cegueira em Pré-escola (4–5) e Transição Escolar',
      titulo: 'Instrumentação da Faixa 4–5 Anos e Combate à Distorção Idade-Série',
      prazoSugerido: 'Médio prazo (6–12 meses)',
      acoes: [
        'Incluir painel nominal de cobertura da Pré-escola (4–5 anos) fora do escopo inicial da FEPESE.',
        'Monitorar frequência e distorção idade-série na transição do 9º ano para mitigar abandono e evasão.',
      ],
    },
    {
      eixo: 'Eixo 3 · Proteção de Excelência (IDGM 1º BR IDEB EF II · CLP Qualidade 36º)',
      titulo: 'Sustentação da Liderança Pedagógica e Infraestrutura Digital',
      prazoSugerido: 'Contínuo (12 meses)',
      acoes: [
        'Manter intervenções pedagógicas focais bimestrais baseadas nos 45 painéis já entregues no Joinville 360.',
        'Acelerar com a SITEC a cobertura de banda larga e dispositivos pedagógicos em todas as escolas municipais.',
      ],
    },
  ],
  benchmarking: [
    {
      cidade: 'Sobral',
      uf: 'CE',
      destaque: 'Referência nacional em alfabetização e gestão pedagógica',
      praticaReferencia:
        'Acompanhamento frequente de aprendizagem por turma, formação continuada de docentes e foco rigoroso na alfabetização na idade certa.',
      fonte: 'IDGM / Referência nacional Educação',
    },
    {
      cidade: 'Curitiba',
      uf: 'PR',
      destaque: '4º CLP 2026 · Educação infantil e tempo integral',
      praticaReferencia:
        'Expansão territorial planejada de CMEIs com georreferenciamento de fila e programas de educação integral.',
      fonte: 'CLP 2026',
    },
    {
      cidade: 'Blumenau',
      uf: 'SC',
      destaque: 'Referência catarinense em cobertura infantil e rede básica',
      praticaReferencia:
        'Planejamento regional de vagas em CEIs integrado ao acompanhamento contínuo de indicadores de aprendizagem.',
      fonte: 'CLP 2026 / Referência SC',
    },
  ],
  okrsSugeridos: [
    {
      id: 'sed-okr-1-acesso-creche',
      quadranteOrigem: 'Q1',
      pastaSigla: 'SED',
      objetivo:
        'Superar o gargalo de Acesso à Educação (CLP 2026: 254º · Δ -13), ampliando a transparência da fila de creche (0–3 anos) e instrumentando a cobertura da Pré-escola (4–5 anos).',
      keyResults: [
        'Colocar em produção o painel de fila e vagas de creche (0–3 anos) hoje em backlog FEPESE e criar série mensal própria para cobertura da Pré-escola (4–5 anos).',
        'Expandir a oferta planejada de vagas de educação infantil nos bairros com maior demanda reprimida e ampliar matrículas em tempo integral.',
      ],
    },
    {
      id: 'sed-okr-2-ideb-qualidade',
      quadranteOrigem: 'Q2',
      pastaSigla: 'SED',
      objetivo:
        'Sustentar a liderança nacional no IDEB EF II (1º BR · 5,7) e consolidar a posição em Qualidade da Educação (CLP 36º · Δ +1) com conectividade escolar e acompanhamento bimestral.',
      keyResults: [
        'Manter 100% das unidades de Ensino Fundamental com ciclo bimestral de avaliação diagnóstica e intervenção pedagógica focal via Joinville 360.',
        'Ampliar a cobertura de banda larga pedagógica e dispositivos digitais em parceria com a SITEC para sustentar o desempenho no CSC 2026.',
      ],
    },
  ],
  termosIpa: {
    'sed-acesso-educacao-creche': [
      'acesso a educacao',
      'creche',
      'educacao infantil',
      'vagas licenciadas',
      'matriculada em escolas',
    ],
    'sed-capital-humano-em': [
      'capital humano',
      'ensino medio',
      'ensino superior',
      'abandono no ensino medio',
      'evasao no ensino medio',
      'distorcao idade-serie',
      'reprovacao escolar',
    ],
    'sed-ideb-qualidade': [
      'qualidade da educacao',
      'ideb',
      'area educacao',
      'conhecimento basico',
      'enem',
      'alunos por turma',
      'estudante professor',
      'abandono no ensino fundamental',
    ],
    'sed-conectividade-escolas': ['internet banda larga', 'dispositivos digitais'],
    'sed-pre-escola-4-5': ['pre-escola'],
    'sed-ieduc-iegm': ['i-educ', 'iegm'],
  },
};
