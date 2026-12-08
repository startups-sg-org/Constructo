<div align="center">
  <img src="docs/assets/readme/constructo-logo-preview.jpg" alt="Símbolo C branco do Constructo sobre fundo escuro para contraste" width="82" />

# 🏗️ Constructo

![Tamanho do repositório](https://img.shields.io/github/repo-size/startups-sg-org/Constructo?style=for-the-badge)
![Linguagens no repositório](https://img.shields.io/github/languages/count/startups-sg-org/Constructo?style=for-the-badge)
![Forks](https://img.shields.io/github/forks/startups-sg-org/Constructo?style=for-the-badge)
![Issues abertas](https://img.shields.io/github/issues/startups-sg-org/Constructo?style=for-the-badge)
![Pull requests abertas](https://img.shields.io/github/issues-pr/startups-sg-org/Constructo?style=for-the-badge)
![Curso](https://img.shields.io/badge/Curso-Ci%C3%AAncia_da_Computa%C3%A7%C3%A3o-1B3A5B?style=for-the-badge)
![Professor](https://img.shields.io/badge/Professor-Dr._Edeilson_Milhomem_da_Silva-2E7D9A?style=for-the-badge)
![Período](https://img.shields.io/badge/Per%C3%ADodo-2026%2F2-4CAF93?style=for-the-badge)

**Construindo uma gestão mais clara.** A Constructo centraliza o acompanhamento de obras, contratos e medições em uma plataforma web e mobile.
Construtoras organizam informações para apoiar decisões, enquanto clientes acompanham as atualizações e evidências publicadas sobre seus imóveis.
</div>

---

## 🏗️ Sobre o produto

O **Constructo** é uma plataforma web e mobile que centraliza e organiza o acompanhamento de obras, contratos e medições. Construtoras podem organizar dados para apoiar decisões mais seguras, enquanto compradores acompanham a evolução do imóvel com mais transparência e tranquilidade.

O produto busca aproximar os dados operacionais usados pelas empresas das informações disponibilizadas aos clientes. O repositório contém uma aplicação web, um aplicativo mobile e uma API. Entre os domínios implementados estão usuários, empreendimentos, etapas, locais, marcos e progresso, contratos e medições, protocolos de evidências e arquivos de evidência. A interface e o grau de integração variam por módulo; este README diferencia recursos existentes no código de objetivos do produto.

## 🎯 Problema e proposta

O acompanhamento de empreendimentos pode envolver cronogramas, contratos, medições, relatórios, documentos técnicos, fotografias e comunicados armazenados em ferramentas diferentes. Essa fragmentação torna mais difícil relacionar o avanço informado às obrigações e aos registros que o comprovam.

O Constructo busca organizar esses dados em fluxos de gestão e consulta. A visão do produto conecta:

<div align="center">
<strong>Planejamento → execução → medição → evidência → validação → publicação</strong>
</div>

Esse fluxo descreve a visão do produto. Nem todas as etapas, em especial aprovação formal e publicação para clientes, estão implementadas de ponta a ponta.

## 👥 Público-alvo e proposta de valor

| Segmento | Necessidade atendida |
| --- | --- |
| Executoras, incorporadoras e empresas da construção | Centralizar dados, organizar o acompanhamento e apoiar decisões durante a obra. |
| Gestores, engenheiros e equipes de campo | Acompanhar etapas e contratos e registrar evidências no canteiro. |
| Compradores de imóveis | Consultar pelo celular ou computador as atualizações e evidências disponibilizadas sobre o imóvel. |
| Investidores | Acompanhar as informações do empreendimento que forem disponibilizadas e autorizadas. |

O foco primário são executoras, incorporadoras e demais empresas do setor da construção. Compradores e investidores são públicos atendidos pela transparência das informações que a empresa decidir publicar.

### 💎 Proposta de valor

- **Para executoras e incorporadoras:** centralizar e organizar dados de planejamento, contratos, medições e execução para apoiar decisões mais assertivas, fortalecer a comunicação com clientes e reduzir visitas presenciais de acompanhamento que interrompem a rotina das equipes técnicas.
- **Para clientes:** acompanhar pelo celular ou computador as informações e evidências publicadas sobre a obra, com mais clareza sobre a evolução do investimento e sem precisar ir ao canteiro.

## ✅ Recursos presentes no repositório

- **Usuários:** cadastro, autenticação e operações administrativas de usuários e papéis.
- **Empreendimentos e progresso:** cadastro e atualização de empreendimentos, etapas, locais, marcos e consulta de progresso.
- **Contratos e medições:** operações para empresas, contratos, itens contratuais e medições.
- **Protocolos de evidências:** cadastro de protocolos e itens, associação a marcos e consulta de pendências e status.
- **Evidências:** registro e consulta de evidências; upload de imagens no backend com armazenamento local configurável.
- **Aplicativo mobile:** áreas para empresa e cliente, com fluxos de obra, evidências, cronograma, contratos e feed. Há também suporte local e sincronização offline em desenvolvimento.
- **Aplicação web:** telas administrativas e fluxos para empreendimentos, usuários, evidências, protocolos e medições.

Essa lista indica áreas encontradas no código; não implica que todos os fluxos estejam completos, implantados ou prontos para produção.

## 📱 Telas do projeto

As imagens abaixo apresentam telas e conceitos visuais das aplicações web e mobile. Alguns dados exibidos são demonstrativos e as imagens não garantem que cada tela ou indicador esteja conectado à versão atual do sistema.

<table>
  <tr>
    <td align="center" width="50%">
      <strong>Painel do empreendimento — web</strong><br />
      <img src="docs/assets/readme/tela-web-empreendimento.png" alt="Conceito de painel web do empreendimento com estrutura e resumo do progresso" width="100%" />
    </td>
    <td align="center" width="50%">
      <strong>Galeria de evidências — web</strong><br />
      <img src="docs/assets/readme/tela-web-evidencias.png" alt="Conceito de galeria web para consulta e validação de evidências fotográficas" width="100%" />
    </td>
  </tr>
  <tr>
    <td align="center" width="50%">
      <strong>Resumo do empreendimento — mobile</strong><br />
      <img src="docs/assets/readme/tela-mobile-cliente-resumo.png" alt="Tela mobile de resumo do empreendimento, progresso e cronograma para o cliente" width="48%" />
    </td>
    <td align="center" width="50%">
      <strong>Feed da obra — mobile</strong><br />
      <img src="docs/assets/readme/tela-mobile-cliente-feed.png" alt="Tela mobile de feed da obra com atualização visual do empreendimento" width="48%" />
    </td>
  </tr>
</table>

## 🚀 Visão e recursos planejados

Os itens desta seção expressam a proposta e o escopo acadêmico pretendido. Eles não devem ser interpretados como funcionalidades já entregues:

- planejamento sob medida, com criação de marcos e cronogramas para cada obra;
- controle orientado a metas, com métricas e indicadores de desempenho;
- acompanhamento de contratos e organização das etapas alinhados aos termos estabelecidos;
- gestão centralizada e atualização das informações do acompanhamento da obra;
- comprovação visual do progresso por fotos e vídeos padronizados;
- organização estrutural por taxonomia do empreendimento;
- monitoramento do avanço físico da obra;
- feed mobile da construtora para registrar evidências e atualizações no canteiro;
- feed mobile do cliente para consultar avanços e evidências publicadas;
- fluxo completo de revisão, aprovação e publicação de atualizações;
- timeline e notificações integradas para equipes e clientes;
- auditoria abrangente e isolamento multiempresa em todos os domínios;
- visualização tridimensional ou integração BIM (GLB, glTF, BIM ou IFC).

A visualização tridimensional está fora do escopo acadêmico atual. Os feeds mobile e outros fluxos ainda podem ter limitações de integração; consulte a seção de recursos presentes no repositório para distinguir as telas e operações existentes dos objetivos futuros.

## 🧱 Aplicações e arquitetura

O repositório é um monorepo pnpm:

<div align="center">
  <a href="https://gitdiagram.com/startups-sg-org/constructo?utm_source=readme&utm_medium=picture">
    <img src="https://gitdiagram.com/startups-sg-org/constructo/diagram.png" alt="Diagrama da arquitetura do repositório Constructo" width="100%" />
  </a>
  <br />
  <sub>Diagrama da arquitetura e das relações entre os principais módulos do repositório.</sub>
</div>

```text
apps/
├── web/       Aplicação React + TypeScript + Vite
├── mobile/    Aplicativo React Native + Expo Router
└── backend/   API Python + FastAPI
packages/
└── shared/   Pacote compartilhado do workspace JavaScript/TypeScript
```

O backend usa PostgreSQL, SQLAlchemy assíncrono, `asyncpg` e Alembic para migrações. O workspace JavaScript usa pnpm; o backend usa uv.

## 🗂️ O que você encontra aqui

| Pasta | Para quê | O que contém |
| --- | --- | --- |
| [`apps/web/`](apps/web/) | Aplicação web | Interface React + TypeScript + Vite para gestão de empreendimentos, usuários, contratos, medições e evidências. |
| [`apps/mobile/`](apps/mobile/) | Aplicativo mobile | Aplicação React Native + Expo com áreas para empresa e cliente. |
| [`apps/backend/`](apps/backend/) | API e persistência | API FastAPI, módulos de domínio, contratos, evidências e usuários, além de migrações Alembic e testes Python. |
| [`packages/shared/`](packages/shared/) | Código compartilhado | Pacote do workspace JavaScript/TypeScript usado pelas aplicações. |
| [`docs/`](docs/) | Documentação do projeto | Especificações de domínio, evidências, clientes e aplicativo mobile. |
| [`docs/assets/readme/`](docs/assets/readme/) | Imagens deste README | Capa, logo e telas ilustrativas das aplicações. |

## ⚙️ Executar localmente

### 🌐 Web e mobile

Requisitos: Node.js compatível com as dependências do projeto e pnpm. Na raiz do repositório:

```bash
pnpm install
pnpm dev:web
```

Em outro terminal, para iniciar o Expo:

```bash
pnpm dev:mobile
```

Para executar a versão web do aplicativo Expo, use `pnpm --filter mobile web`. Os comandos de lint, teste e build disponíveis para a aplicação web são:

```bash
pnpm --filter web lint
pnpm --filter web test
pnpm --filter web build
```

### 🐍 Backend

Consulte [`apps/backend/README.md`](apps/backend/README.md) para a configuração completa. Em resumo, copie `apps/backend/.env.example` para `apps/backend/.env`, ajuste as credenciais locais e inicie os serviços na pasta do backend:

```bash
cd apps/backend
docker compose up --watch
```

A API fica disponível em `http://localhost:8000`, com documentação interativa em `/docs` e health check em `/health`.

Para instalar dependências e executar as verificações Python localmente:

```bash
cd apps/backend
uv sync --locked
uv run --locked ruff check src tests alembic/env.py alembic/versions scripts
uv run --locked pytest
```

`docker compose down -v` também apaga os volumes locais do banco e dos uploads; use-o apenas se quiser remover esses dados.

## 📚 Estrutura de documentação

- [`apps/backend/README.md`](apps/backend/README.md) — configuração e execução da API.
- [`docs/epic-01-dominio.md`](docs/epic-01-dominio.md) — domínio de empreendimentos, etapas, locais, marcos e progresso.
- [`docs/dtos-gestao-evidencias.md`](docs/dtos-gestao-evidencias.md) — contratos de dados para gestão de evidências.
- [`docs/planejamento-modulo-clientes.md`](docs/planejamento-modulo-clientes.md) — planejamento do módulo de clientes.
- [`docs/mobile-spec/`](docs/mobile-spec/) — especificações e roteiro do aplicativo mobile.
- [Apresentação do projeto](https://docs.google.com/presentation/d/1uQY6DzLWbu-X3zx9U3bKnA0ORNaARdalDwjyThqMRho/edit?usp=sharing).

## 🎓 Informações acadêmicas

| Informação | Descrição |
| --- | --- |
| Instituição | Universidade Federal do Tocantins (UFT) |
| Curso | Bacharelado em Ciência da Computação |
| Grupo | 7 — Constructo |
| Disciplina | Desenvolvimento Webmobile |
| Professor | Jackson Gomes de Souza |
| Disciplina associada à proposta de startup | Projeto de Sistemas |
| Professor de Projeto de Sistemas | Edeilson Milhomem |
| Semestre | 2026.2 |

## 🤝 Possíveis parceiros

- **Construtoras e incorporadoras privadas:** potenciais parceiras interessadas em escala, eficiência operacional e relacionamento com clientes. MRV, FAMA Empreendimentos e Urban são referências do setor, não parcerias formalizadas.
- **Gestores de obras públicas:** potenciais usuários institucionais em projetos governamentais e de infraestrutura que exigem rastreabilidade, laudos técnicos e prestação de contas.

## 🙌 Contribuidores

[![Contribuidores do Constructo](https://contrib.rocks/image?repo=startups-sg-org/Constructo)](https://github.com/startups-sg-org/Constructo/graphs/contributors)
