# CitInsight — Hub de Indicadores Municipais (Joinville)

Plataforma de gestão estratégica, benchmarking nacional/global e acompanhamento de OKRs para a **Prefeitura de Joinville (IBGE 4209102)**, estruturada em monorepo com backend **FastAPI + SQLAlchemy**, coletores ETL de dados abertos e frontend **Vite + React** pronto para publicação no Netlify.

## Arquitetura de Duas Torres

- **Torre 1 — Serviços Urbanos e Eficiência Fiscal:** monitora demografia oficial (IBGE Tabela 6579), receitas, despesas empenhadas e investimentos per capita (Siconfi DCA Anexos I-C e I-D), além de entregas urbanas essenciais como saneamento, educação básica e saúde.
- **Torre 2 — Tecnologia, Conectividade e Ambiente de Negócios:** acompanha a participação da **Subfunção 126 (Tecnologia da Informação)** no orçamento municipal (Siconfi DCA Anexo I-E), a densidade de banda larga fixa (SCM) e móvel (SMP) por 100 habitantes (Anatel) e o tempo médio de abertura de empresas (RedeSIM / Mapa de Empresas).

### Cidades de Benchmarking (Seed Automático)

| Código IBGE | Município | UF | Papel |
| :--- | :--- | :--- | :--- |
| `4209102` | Joinville | SC | Principal |
| `4205407` | Florianópolis | SC | Benchmarking |
| `4202404` | Blumenau | SC | Benchmarking |
| `4113700` | Londrina | PR | Benchmarking |
| `4305108` | Caxias do Sul | RS | Benchmarking |

## Estrutura do Monorepo

```text
.
├── backend/
│   ├── main.py                        # API FastAPI (health, municípios, medições, ETL)
│   ├── database.py                    # SQLAlchemy (DATABASE_URL + fallback SQLite)
│   ├── models.py                      # Municipio, MedicaoIndicador, ExecucaoEtl
│   ├── requirements.txt               # Dependências Python
│   └── services/
│       └── etl/
│           ├── __init__.py
│           ├── ibge_siconfi.py        # Coletor Onda 1 (IBGE 6579 + Siconfi DCA I-C/I-D/I-E)
│           └── anatel_redesim.py      # Coletor Híbrido Torre 2 (Anatel SCM/SMP + RedeSIM)
├── frontend/                          # App Vite + React + Tailwind pronto para Netlify
│   ├── netlify.toml
│   ├── package.json
│   └── src/
├── dados_brutos/                      # Camadas Bronze (.json) e Silver (.csv) geradas pelo ETL
│   └── .gitkeep
├── .env.example
├── .gitignore
└── README.md
```

## Como Rodar Localmente

### 1. Backend (FastAPI + SQLAlchemy)

```bash
python3 -m venv .venv
source .venv/bin/activate
pip install -r backend/requirements.txt

# Opcional: copiar variáveis de ambiente (fallback padrão usa sqlite:///./joinville_hub.db)
cp .env.example .env

# Iniciar API na porta 8000
uvicorn backend.main:app --reload --port 8000
```

Principais endpoints da API:

- `GET /` — Health check da API
- `GET /api/v1/municipios` — Lista os 5 municípios de referência (seed automático no startup)
- `GET /api/v1/medicoes?codigo_ibge=4209102` — Lista medições persistidas com filtro opcional por município
- `POST /api/v1/etl/executar` — Dispara os coletores em `BackgroundTasks` e persiste os CSVs silver no banco. Exige o cabeçalho `X-ETL-Token`; fora do SQLite local, fica desativado enquanto `ETL_ADMIN_TOKEN` não estiver definido
- `GET /api/v1/etl/status/{job_id}` — Consulta o progresso e o resultado de uma execução ETL

Para executar os coletores manualmente via linha de comando:

```bash
python3 -m backend.services.etl.ibge_siconfi
python3 -m backend.services.etl.anatel_redesim
```

### 2. Frontend (Vite + React)

Na raiz do monorepo (ou diretamente dentro de `frontend/`):

```bash
npm install
npm run dev
```

O frontend inicia em `http://localhost:3000`. Para conectar ao backend local ou em produção, defina `VITE_API_URL` (ex.: `http://localhost:8000`).

### 3. Deploy do Frontend no Netlify

O diretório `frontend/` já inclui `frontend/netlify.toml` configurado com:

- **Base directory:** `frontend`
- **Build command:** `npm run build`
- **Publish directory:** `dist`
- **SPA Redirect:** `/* -> /index.html (200)`
