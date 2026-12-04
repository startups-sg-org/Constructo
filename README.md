<p align="center">
  <img src="docs/assets/readme/constructo-capa.jpg" alt="Capa do pitch deck do Constructo: obra em construção e a mensagem A obra evolui. A confiança também." width="100%" />
</p>

<div align="center">
  <img src="docs/assets/readme/constructo-logo-preview.jpg" alt="Símbolo C branco do Constructo sobre fundo escuro para contraste" width="82" />

# Constructo

**Construindo uma gestão mais clara.**
Gestão integrada de obras, contratos, medições e evidências de execução.
</div>

---

## Sobre o produto

O **Constructo** é um projeto acadêmico de plataforma web e mobile para organizar informações de empreendimentos e apoiar o acompanhamento de obras. A proposta é aproximar os dados operacionais usados pelas empresas das informações que podem ser consultadas pelos clientes.

O repositório já contém uma aplicação web, um aplicativo mobile e uma API. Entre os domínios implementados estão usuários, empreendimentos, etapas, locais, marcos e progresso, contratos e medições, protocolos de evidências e arquivos de evidência. A interface e o grau de integração variam por módulo; as seções abaixo distinguem o que existe no código do que permanece como proposta.

## Problema e proposta

O acompanhamento de empreendimentos pode envolver cronogramas, contratos, medições, relatórios, documentos técnicos, fotografias e comunicados armazenados em ferramentas diferentes. Essa fragmentação torna mais difícil relacionar o avanço informado às obrigações e aos registros que o comprovam.

O Constructo busca organizar esses dados em fluxos de gestão e consulta. Um dos fluxos previstos é:

<div align="center">
<strong>Planejamento → execução → medição → evidência → validação → publicação</strong>
</div>

Esse fluxo descreve a visão do produto. Nem todas as etapas, em especial aprovação formal e publicação para clientes, estão implementadas de ponta a ponta.

## Público-alvo e proposta de valor

| Segmento | Necessidade atendida |
| --- | --- |
| Construtoras, executoras e incorporadoras | Organizar informações operacionais, contratuais e de acompanhamento. |
| Gestores, engenheiros e equipes de campo | Consultar a estrutura da obra, acompanhar etapas e registrar evidências. |
| Compradores de imóveis | Consultar informações e atualizações disponibilizadas sobre o empreendimento. |
| Investidores | Acompanhar informações que a organização responsável disponibilize e autorize. |

O foco comercial proposto são as empresas do setor da construção. Compradores e investidores são públicos que podem consultar informações conforme os vínculos, permissões e recursos efetivamente disponíveis.

## Recursos presentes no repositório

- **Usuários:** cadastro, autenticação e operações administrativas de usuários e papéis.
- **Empreendimentos e progresso:** cadastro e atualização de empreendimentos, etapas, locais, marcos e consulta de progresso.
- **Contratos e medições:** operações para empresas, contratos, itens contratuais e medições.
- **Protocolos de evidências:** cadastro de protocolos e itens, associação a marcos e consulta de pendências e status.
- **Evidências:** registro e consulta de evidências; upload de imagens no backend com armazenamento local configurável.
- **Aplicativo mobile:** áreas para empresa e cliente, com fluxos de obra, evidências, cronograma, contratos e feed. Há também suporte local e sincronização offline em desenvolvimento.
- **Aplicação web:** telas administrativas e fluxos para empreendimentos, usuários, evidências, protocolos e medições.

Essa lista indica áreas encontradas no código; não implica que todos os fluxos estejam completos, implantados ou prontos para produção.

## Telas do projeto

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

## Visão e recursos planejados

Os itens desta seção expressam a proposta e o escopo acadêmico pretendido. Eles não devem ser interpretados como funcionalidades já entregues:

- planejamento configurável de metas e cronogramas com indicadores consolidados;
- fluxo completo de revisão, aprovação e publicação de atualizações;
- timeline e notificações integradas para equipes e clientes;
- auditoria abrangente e isolamento multiempresa em todos os domínios;
- módulo territorial **DOMINUS**, com mapa e dados GeoJSON;
- visualização tridimensional ou integração BIM (GLB, glTF, BIM ou IFC).

A visualização tridimensional está fora do escopo acadêmico atual. DOMINUS é uma proposta de módulo geoespacial; não há interface de mapa correspondente na aplicação deste repositório.

## Aplicações e arquitetura

O repositório é um monorepo pnpm:

```text
apps/
├── web/       Aplicação React + TypeScript + Vite
├── mobile/    Aplicativo React Native + Expo Router
└── backend/   API Python + FastAPI
packages/
└── shared/   Pacote compartilhado do workspace JavaScript/TypeScript
```

O backend usa PostgreSQL, SQLAlchemy assíncrono, `asyncpg` e Alembic para migrações. O workspace JavaScript usa pnpm; o backend usa uv.

## Executar localmente

### Web e mobile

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

### Backend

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

## Estrutura de documentação

- [`apps/backend/README.md`](apps/backend/README.md) — configuração e execução da API.
- [`docs/epic-01-dominio.md`](docs/epic-01-dominio.md) — domínio de empreendimentos, etapas, locais, marcos e progresso.
- [`docs/dtos-gestao-evidencias.md`](docs/dtos-gestao-evidencias.md) — contratos de dados para gestão de evidências.
- [`docs/planejamento-modulo-clientes.md`](docs/planejamento-modulo-clientes.md) — planejamento do módulo de clientes.
- [`docs/mobile-spec/`](docs/mobile-spec/) — especificações e roteiro do aplicativo mobile.
- [Apresentação do projeto](https://docs.google.com/presentation/d/1uQY6DzLWbu-X3zx9U3bKnA0ORNaARdalDwjyThqMRho/edit?usp=sharing).

## Informações acadêmicas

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

## Possíveis parceiros

Construtoras, incorporadoras e gestores de obras públicas são potenciais parceiros ou usuários institucionais. MRV, FAMA Empreendimentos e Urban são apenas referências de empresas do setor, não parcerias formalizadas.

## Contribuidores

<table>
  <tr>
    <td align="center">
      <a href="https://github.com/jcarlos721">
        <img src="https://github.com/jcarlos721.png?size=128" width="96" alt="Avatar de José Carlos da Silva Neto" /><br />
        <sub><b>José Carlos da Silva Neto</b></sub>
      </a>
    </td>
    <td align="center">
      <a href="https://github.com/EduLps1">
        <img src="https://github.com/EduLps1.png?size=128" width="96" alt="Avatar de Eduardo Lopes de Oliveira Torres" /><br />
        <sub><b>Eduardo Lopes de Oliveira Torres</b></sub>
      </a>
    </td>
    <td align="center">
      <a href="https://github.com/PdroRyan">
        <img src="https://github.com/PdroRyan.png?size=128" width="96" alt="Avatar de Pedro Ryan Oliveira de Almeida" /><br />
        <sub><b>Pedro Ryan Oliveira de Almeida</b></sub>
      </a>
    </td>
  </tr>
  <tr>
    <td align="center">
      <a href="https://github.com/ricardolopestomaz">
        <img src="https://github.com/ricardolopestomaz.png?size=128" width="96" alt="Avatar de Ricardo Lopes Tomaz" /><br />
        <sub><b>Ricardo Lopes Tomaz</b></sub>
      </a>
    </td>
    <td align="center">
      <a href="https://github.com/Samuel1-salc">
        <img src="https://github.com/Samuel1-salc.png?size=128" width="96" alt="Avatar de Samuel Andrade Luz Carneiro" /><br />
        <sub><b>Samuel Andrade Luz Carneiro</b></sub>
      </a>
    </td>
    <td align="center">
      <a href="https://github.com/MatheusHFreitas">
        <img src="https://github.com/MatheusHFreitas.png?size=128" width="96" alt="Avatar de Matheus Henrique de Freitas" /><br />
        <sub><b>Matheus Henrique de Freitas</b></sub>
      </a>
    </td>
  </tr>
</table>
