"""Popula a vitrine pública de empreendimentos no PostgreSQL local.

Execute a partir de ``apps/backend``:
    POSTGRES_HOST=localhost PYTHONPATH=src .venv/bin/python scripts/popular_vitrine_demo.py
"""

import asyncio
from datetime import UTC, datetime, timedelta
from decimal import Decimal

from sqlalchemy import func, select

from backend.banco_de_dados.connections.database_postgres import postgres
from backend.banco_de_dados.registro_modelos import registrar_modelos
from backend.modulos.dominio.modelos import (
    Empreendimento,
    Etapa,
    LocalObra,
    Marco,
    ProgressoMarco,
    Taxonomia,
)
from backend.modulos.dominio.regras import EstadoMarco, TipoLocal

VITRINE_EXTRAS = (
    {
        "nome": "Residencial Horizon",
        "descricao": "Torre contemporânea de alto padrão com fachadas em pele de vidro, varandas gourmet e lazer suspenso.",
        "endereco": "Av. Teotônio Segurado, Quadra 201 Sul",
        "status": "EM_ANDAMENTO",
        "publico_vitrine": True,
        "destaque_vitrine": True,
        "construtora_nome": "Construtora Alpha",
        "cidade_uf": "Palmas, TO",
        "tipologia": "Alto Padrão",
        "previsao_entrega": "Dez/2026",
        "area_total_m2": Decimal("12400.00"),
        "capa_url": "/images/obra-horizon.jpg",
        "contato_comercial": "comercial@alphaengenharia.com.br",
        "pavimentos": 24,
        "unidades_por_pav": 2,
        "percentual_alvo": 68,
        "etapa_atual": "Estrutura",
    },
    {
        "nome": "Lumina Corporate Center",
        "descricao": "Edifício corporativo triplo A com certificação de eficiência energética e auditório executivo.",
        "endereco": "Av. T-63, 1450 — Setor Bueno",
        "status": "CONCLUIDO",
        "publico_vitrine": True,
        "destaque_vitrine": True,
        "construtora_nome": "Lumina Incorporadora",
        "cidade_uf": "Goiânia, GO",
        "tipologia": "Comercial",
        "previsao_entrega": "Entregue",
        "area_total_m2": Decimal("18500.00"),
        "capa_url": "/images/obra-lumina.jpg",
        "contato_comercial": "atendimento@luminacorp.com.br",
        "pavimentos": 18,
        "unidades_por_pav": 2,
        "percentual_alvo": 100,
        "etapa_atual": "Acabamentos",
    },
    {
        "nome": "Vértice Signature Tower",
        "descricao": "Residências suspensas de alto padrão com automação integral e monitoramento físico-financeiro Constructo.",
        "endereco": "Rua Oscar Freire, 2100 — Jardins",
        "status": "PLANEJADO",
        "publico_vitrine": True,
        "destaque_vitrine": True,
        "construtora_nome": "Vértice Engenharia",
        "cidade_uf": "São Paulo, SP",
        "tipologia": "Alto Padrão",
        "previsao_entrega": "Jul/2028",
        "area_total_m2": Decimal("21900.00"),
        "capa_url": "/images/obra-vertice.jpg",
        "contato_comercial": "relacionamento@verticetower.com.br",
        "torres": 1,
        "pavimentos": 30,
        "unidades_por_pav": 2,
        "percentual_alvo": 12,
        "etapa_atual": "Fundação",
    },
    {
        "nome": "Átrio Jardins Residence",
        "descricao": "Residencial contemporâneo com brises amadeirados, terraços arborizados e controle completo de medições.",
        "endereco": "Alameda Dom Pedro II, 780 — Batel",
        "status": "EM_ANDAMENTO",
        "publico_vitrine": True,
        "destaque_vitrine": True,
        "construtora_nome": "Átrio Incorporadora",
        "cidade_uf": "Curitiba, PR",
        "tipologia": "Alto Padrão",
        "previsao_entrega": "Mar/2027",
        "area_total_m2": Decimal("16200.00"),
        "capa_url": "/images/obra-atrio.jpg",
        "contato_comercial": "comercial@atrioinc.com.br",
        "torres": 2,
        "pavimentos": 22,
        "unidades_por_pav": 3,
        "percentual_alvo": 54,
        "etapa_atual": "Estrutura",
    },
    {
        "nome": "Krono Business District",
        "descricao": "Complexo corporativo de duas torres com lajes modulares, fachada em vidro de alta performance e gestão DRE integrada.",
        "endereco": "Av. do Contorno, 6420 — Savassi",
        "status": "EM_ANDAMENTO",
        "publico_vitrine": True,
        "destaque_vitrine": True,
        "construtora_nome": "Krono Desenvolvimento",
        "cidade_uf": "Belo Horizonte, MG",
        "tipologia": "Corporativo",
        "previsao_entrega": "Ago/2026",
        "area_total_m2": Decimal("24800.00"),
        "capa_url": "/images/cta-architecture.jpg",
        "contato_comercial": "contato@kronodesenvolvimento.com.br",
        "torres": 2,
        "pavimentos": 16,
        "unidades_por_pav": 4,
        "percentual_alvo": 86,
        "etapa_atual": "Instalações",
    },
    {
        "nome": "Mirante do Lago",
        "descricao": "Condomínio residencial frente ao lago com lazer completo, auditoria documental encerrada e entrega no prazo.",
        "endereco": "Orla da Praia da Graciosa, Quadra 14",
        "status": "CONCLUIDO",
        "publico_vitrine": True,
        "destaque_vitrine": True,
        "construtora_nome": "Construtora Alpha",
        "cidade_uf": "Palmas, TO",
        "tipologia": "Residencial",
        "previsao_entrega": "Entregue",
        "area_total_m2": Decimal("14300.00"),
        "capa_url": "/images/obra-parque-aguas.jpg",
        "contato_comercial": "comercial@alphaengenharia.com.br",
        "torres": 3,
        "pavimentos": 14,
        "unidades_por_pav": 4,
        "percentual_alvo": 100,
        "etapa_atual": "Acabamentos",
    },
    {
        "nome": "Solaris Ocean Front",
        "descricao": "Torre esguia frente-mar com varandas panorâmicas curvas, fundação profunda monitorada e portal Meu Apê ativo.",
        "endereco": "Av. Atlântica, 3120 — Barra Sul",
        "status": "PLANEJADO",
        "publico_vitrine": True,
        "destaque_vitrine": True,
        "construtora_nome": "Solaris Empreendimentos",
        "cidade_uf": "Balneário Camboriú, SC",
        "tipologia": "Alto Padrão",
        "previsao_entrega": "Dez/2028",
        "area_total_m2": Decimal("29400.00"),
        "capa_url": "/images/obra-horizon.jpg",
        "contato_comercial": "relacionamento@solarisfront.com.br",
        "torres": 1,
        "pavimentos": 36,
        "unidades_por_pav": 2,
        "percentual_alvo": 18,
        "etapa_atual": "Fundação",
    },
    {
        "nome": "Palazzo Beira-Mar",
        "descricao": "Empreendimento misto com galerias térreas, apartamentos amplos e rastreabilidade integral de contratos e medições.",
        "endereco": "Av. Jornalista Rubens de Arruda Ramos, 1890",
        "status": "EM_ANDAMENTO",
        "publico_vitrine": True,
        "destaque_vitrine": True,
        "construtora_nome": "Vértice Engenharia",
        "cidade_uf": "Florianópolis, SC",
        "tipologia": "Uso Misto",
        "previsao_entrega": "Out/2027",
        "area_total_m2": Decimal("19700.00"),
        "capa_url": "/images/hero-architecture.jpg",
        "contato_comercial": "relacionamento@verticetower.com.br",
        "torres": 2,
        "pavimentos": 20,
        "unidades_por_pav": 3,
        "percentual_alvo": 42,
        "etapa_atual": "Alvenaria",
    },
    {
        "nome": "Reserva Imperial Towers",
        "descricao": "Condomínio residencial de duas torres com fachada ventilada, áreas comuns equipadas e controle de medições Constructo.",
        "endereco": "SQSW 304, Bloco A — Sudoeste",
        "status": "EM_ANDAMENTO",
        "publico_vitrine": True,
        "destaque_vitrine": True,
        "construtora_nome": "Imperial Incorporações",
        "cidade_uf": "Brasília, DF",
        "tipologia": "Alto Padrão",
        "previsao_entrega": "Jun/2027",
        "area_total_m2": Decimal("23400.00"),
        "capa_url": "/images/obra-horizon.jpg",
        "contato_comercial": "atendimento@imperialinc.com.br",
        "torres": 2,
        "pavimentos": 26,
        "unidades_por_pav": 4,
        "percentual_alvo": 61,
        "etapa_atual": "Fachada",
    },
    {
        "nome": "Vanguard Corporate Plaza",
        "descricao": "Edifício empresarial contemporâneo com certificação ambiental, lajes livres e rastreabilidade físico-financeira integral.",
        "endereco": "Av. José de Souza Campos, 1520 — Cambuí",
        "status": "EM_ANDAMENTO",
        "publico_vitrine": True,
        "destaque_vitrine": True,
        "construtora_nome": "Vanguard Engenharia",
        "cidade_uf": "Campinas, SP",
        "tipologia": "Corporativo",
        "previsao_entrega": "Nov/2026",
        "area_total_m2": Decimal("17800.00"),
        "capa_url": "/images/obra-lumina.jpg",
        "contato_comercial": "comercial@vanguardeng.com.br",
        "torres": 1,
        "pavimentos": 20,
        "unidades_por_pav": 4,
        "percentual_alvo": 78,
        "etapa_atual": "Acabamentos",
    },
    {
        "nome": "Évora Botanical Living",
        "descricao": "Residencial integrado a bosque privativo com arquitetura biofílica, portal Meu Apê e gestão de contratos auditada.",
        "endereco": "Rua Teixeira Mendes, 940 — Chácara das Pedras",
        "status": "PLANEJADO",
        "publico_vitrine": True,
        "destaque_vitrine": True,
        "construtora_nome": "Évora Construtora",
        "cidade_uf": "Porto Alegre, RS",
        "tipologia": "Residencial",
        "previsao_entrega": "Set/2028",
        "area_total_m2": Decimal("15600.00"),
        "capa_url": "/images/obra-atrio.jpg",
        "contato_comercial": "relacionamento@evoraconstrutora.com.br",
        "torres": 2,
        "pavimentos": 18,
        "unidades_por_pav": 3,
        "percentual_alvo": 15,
        "etapa_atual": "Fundação",
    },
    {
        "nome": "Grand Boulevard Residences",
        "descricao": "Complexo residencial de três torres com boulevard gastronômico, garagens subterrâneas e DRE por centro de custo.",
        "endereco": "Alameda Ricardo Paranhos, 1120 — Setor Marista",
        "status": "EM_ANDAMENTO",
        "publico_vitrine": True,
        "destaque_vitrine": True,
        "construtora_nome": "Constructo Incorporadora",
        "cidade_uf": "Goiânia, GO",
        "tipologia": "Alto Padrão",
        "previsao_entrega": "Fev/2027",
        "area_total_m2": Decimal("31200.00"),
        "capa_url": "/images/obra-vertice.jpg",
        "contato_comercial": "comercial@constructo.com.br",
        "torres": 3,
        "pavimentos": 28,
        "unidades_por_pav": 4,
        "percentual_alvo": 49,
        "etapa_atual": "Estrutura",
    },
    {
        "nome": "Axis Innovation Hub",
        "descricao": "Torre corporativa concluída com infraestrutura redundante de conectividade, auditoria documental encerrada e operação ativa.",
        "endereco": "Av. Engenheiro Luís Carlos Berrini, 1680 — Brooklin",
        "status": "CONCLUIDO",
        "publico_vitrine": True,
        "destaque_vitrine": True,
        "construtora_nome": "Krono Desenvolvimento",
        "cidade_uf": "São Paulo, SP",
        "tipologia": "Corporativo",
        "previsao_entrega": "Entregue",
        "area_total_m2": Decimal("26400.00"),
        "capa_url": "/images/cta-architecture.jpg",
        "contato_comercial": "contato@kronodesenvolvimento.com.br",
        "torres": 1,
        "pavimentos": 22,
        "unidades_por_pav": 4,
        "percentual_alvo": 100,
        "etapa_atual": "Acabamentos",
    },
    {
        "nome": "Vista Sul Park",
        "descricao": "Empreendimento residencial de duas torres voltado para áreas verdes, com medições validadas quinzenalmente em campo.",
        "endereco": "Rua XV de Novembro, 2410 — América",
        "status": "EM_ANDAMENTO",
        "publico_vitrine": True,
        "destaque_vitrine": True,
        "construtora_nome": "Átrio Incorporadora",
        "cidade_uf": "Joinville, SC",
        "tipologia": "Residencial",
        "previsao_entrega": "Dez/2026",
        "area_total_m2": Decimal("13800.00"),
        "capa_url": "/images/obra-parque-aguas.jpg",
        "contato_comercial": "comercial@atrioinc.com.br",
        "torres": 2,
        "pavimentos": 15,
        "unidades_por_pav": 4,
        "percentual_alvo": 83,
        "etapa_atual": "Instalações",
    },
    {
        "nome": "Maison Champagne",
        "descricao": "Residências exclusivas de uma unidade por andar com elevadores privativos e acompanhamento em tempo real pelo portal.",
        "endereco": "Av. Presidente Vargas, 2150 — Jardim América",
        "status": "PLANEJADO",
        "publico_vitrine": True,
        "destaque_vitrine": True,
        "construtora_nome": "Solaris Empreendimentos",
        "cidade_uf": "Ribeirão Preto, SP",
        "tipologia": "Alto Padrão",
        "previsao_entrega": "Mai/2028",
        "area_total_m2": Decimal("18900.00"),
        "capa_url": "/images/hero-architecture.jpg",
        "contato_comercial": "relacionamento@solarisfront.com.br",
        "torres": 1,
        "pavimentos": 24,
        "unidades_por_pav": 2,
        "percentual_alvo": 22,
        "etapa_atual": "Fundação",
    },
)


async def garantir_vitrine_demo(session) -> int:
    """Ativa a vitrine no Parque das Águas e cria 3 obras vitrine complementares se não existirem."""
    parque = await session.scalar(
        select(Empreendimento).where(Empreendimento.nome == "Parque das Águas")
    )
    if parque is not None:
        parque.status = "EM_ANDAMENTO"
        parque.publico_vitrine = True
        parque.destaque_vitrine = True
        parque.construtora_nome = parque.construtora_nome or "Constructo Incorporadora"
        parque.cidade_uf = parque.cidade_uf or "Araguaína, TO"
        parque.tipologia = parque.tipologia or "Residencial"
        parque.previsao_entrega = parque.previsao_entrega or "Nov/2026"
        parque.area_total_m2 = parque.area_total_m2 or Decimal("8600.00")
        parque.capa_url = parque.capa_url or "/images/obra-parque-aguas.jpg"
        parque.contato_comercial = parque.contato_comercial or "comercial@constructo.com.br"

    criados = 0
    agora = datetime.now(UTC)

    for definicao in VITRINE_EXTRAS:
        existente = await session.scalar(
            select(Empreendimento).where(Empreendimento.nome == definicao["nome"])
        )
        if existente is not None:
            continue

        obra = Empreendimento(
            nome=definicao["nome"],
            descricao=definicao["descricao"],
            endereco=definicao["endereco"],
            status=definicao["status"],
            publico_vitrine=definicao["publico_vitrine"],
            destaque_vitrine=definicao["destaque_vitrine"],
            construtora_nome=definicao["construtora_nome"],
            cidade_uf=definicao["cidade_uf"],
            tipologia=definicao["tipologia"],
            previsao_entrega=definicao["previsao_entrega"],
            area_total_m2=definicao["area_total_m2"],
            capa_url=definicao["capa_url"],
            contato_comercial=definicao["contato_comercial"],
        )
        session.add(obra)
        await session.flush()

        total_torres = definicao.get("torres", 1)
        torre_principal: LocalObra | None = None
        for idx_torre in range(1, total_torres + 1):
            nome_torre = "Torre Única" if total_torres == 1 else f"Torre {idx_torre}"
            torre = LocalObra(
                empreendimento_id=obra.id,
                nome=nome_torre,
                tipo=TipoLocal.TORRE,
                ordem=idx_torre,
            )
            session.add(torre)
            await session.flush()
            if torre_principal is None:
                torre_principal = torre

        unidades: list[LocalObra] = []
        for idx_pav in range(1, definicao["pavimentos"] + 1):
            pav = LocalObra(
                empreendimento_id=obra.id,
                parent_id=torre_principal.id if torre_principal else None,
                nome=f"{idx_pav}º Pavimento",
                tipo=TipoLocal.PAVIMENTO,
                ordem=idx_pav,
            )
            session.add(pav)
            await session.flush()

            # Cria unidades nos 5 primeiros pavimentos para cálculo rápido de avanço
            if idx_pav <= 5:
                for idx_uni in range(1, definicao["unidades_por_pav"] + 1):
                    uni = LocalObra(
                        empreendimento_id=obra.id,
                        parent_id=pav.id,
                        nome=f"Unidade {idx_pav * 100 + idx_uni}",
                        tipo=TipoLocal.UNIDADE,
                        ordem=idx_uni,
                    )
                    session.add(uni)
                    unidades.append(uni)
        await session.flush()

        taxonomia = Taxonomia(
            empreendimento_id=obra.id,
            nome="Etapas Vitrine",
            descricao="Estrutura executiva padrão",
        )
        session.add(taxonomia)
        await session.flush()

        etapas_nomes = ("Fundação", "Estrutura", "Instalações", "Acabamentos")
        marcos: list[Marco] = []
        for ordem_etapa, nome_etapa in enumerate(etapas_nomes, start=1):
            etapa = Etapa(
                taxonomia_id=taxonomia.id,
                nome=nome_etapa,
                ordem=ordem_etapa,
            )
            session.add(etapa)
            await session.flush()
            marco = Marco(
                etapa_id=etapa.id,
                nome=f"{nome_etapa} executada",
                ordem=1,
            )
            session.add(marco)
            marcos.append(marco)
        await session.flush()

        combinacoes = [(u, m) for u in unidades for m in marcos]
        total_comb = len(combinacoes)
        alvo_concluidos = round(total_comb * definicao["percentual_alvo"] / 100)

        for idx, (uni, marco) in enumerate(combinacoes):
            if idx < alvo_concluidos:
                status_marco = EstadoMarco.CONCLUIDO.value
                iniciado_em = agora - timedelta(days=45)
                concluido_em = agora - timedelta(days=10)
            elif idx == alvo_concluidos and definicao["percentual_alvo"] < 100:
                status_marco = EstadoMarco.EM_ANDAMENTO.value
                iniciado_em = agora - timedelta(days=5)
                concluido_em = None
            else:
                continue

            session.add(
                ProgressoMarco(
                    local_obra_id=uni.id,
                    marco_id=marco.id,
                    status=status_marco,
                    iniciado_em=iniciado_em,
                    concluido_em=concluido_em,
                )
            )

        criados += 1

    await session.flush()
    return criados


async def executar() -> None:
    registrar_modelos()
    async with postgres.get_session() as session:
        criados = await garantir_vitrine_demo(session)
        await session.commit()
        total_pub = await session.scalar(
            select(func.count())
            .select_from(Empreendimento)
            .where(Empreendimento.publico_vitrine.is_(True))
        )
        print(
            f"Vitrine pública populada: {criados} novos empreendimentos criados "
            f"(total público={total_pub})."
        )
    await postgres.dispose()


if __name__ == "__main__":
    asyncio.run(executar())
