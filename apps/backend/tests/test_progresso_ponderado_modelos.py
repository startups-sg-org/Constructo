"""Base estrutural do progresso ponderado e parcial (issue 282), em SQLite.

Verifica colunas, defaults e constraints de `peso` / `percentual_execucao` e a
sincronização de percentuais feita pelos modelos ao mudar o status.
"""

import asyncio
from decimal import Decimal

import pytest
from pydantic import ValidationError
from sqlalchemy import event, select, update
from sqlalchemy.exc import IntegrityError
from sqlalchemy.ext.asyncio import async_sessionmaker, create_async_engine

from backend.banco_de_dados.connections.database_postgres import Base
from backend.modulos.dominio.esquemas import (
    EtapaAtualizar,
    EtapaCriar,
    EtapaTaxonomiaCriar,
    HistoricoProgressoMarcoLer,
    LocalCriar,
    MarcoAtualizar,
    MarcoCriar,
    MarcoEtapaCriar,
    ProgressoMarcoCriar,
    ProgressoMarcoLer,
    TaxonomiaPersonalizar,
)
from backend.modulos.dominio.modelos import (
    Empreendimento,
    Etapa,
    HistoricoProgressoMarco,
    Marco,
    ProgressoMarco,
    Taxonomia,
    percentual_coerente_com_status,
)
from backend.modulos.dominio.regras import EstadoMarco, ProgressStatus, TipoLocal
from backend.modulos.dominio.servicos import (
    alterar_estado,
    atualizar_etapa,
    atualizar_marco,
    criar_etapa,
    criar_local,
    criar_marco,
    criar_progresso,
    personalizar_taxonomia,
)
from backend.modulos.usuarios.modelos import Usuario


async def cenario():
    engine = create_async_engine("sqlite+aiosqlite:///:memory:")

    @event.listens_for(engine.sync_engine, "connect")
    def chaves_estrangeiras(dbapi_connection, _):
        dbapi_connection.execute("PRAGMA foreign_keys=ON")

    async with engine.begin() as connection:
        await connection.run_sync(Base.metadata.create_all)
    return engine, async_sessionmaker(engine, expire_on_commit=False)


async def popular(session):
    gestor = Usuario(
        cpf="12345678901",
        nome="gestor",
        sobrenome="Teste",
        email="gestor@exemplo.com",
        senha="hash",
        telefone="63999999999",
        empreendimento="legado",
        unidade="704",
        ativo=True,
        papel="GESTOR",
    )
    obra = Empreendimento(nome="Aurora")
    session.add_all([gestor, obra])
    await session.flush()
    taxonomia = Taxonomia(empreendimento_id=obra.id, nome="Padrão")
    session.add(taxonomia)
    await session.flush()
    torre = await criar_local(
        session, LocalCriar(empreendimento_id=obra.id, nome="A", tipo=TipoLocal.TORRE)
    )
    pavimento = await criar_local(
        session,
        LocalCriar(
            empreendimento_id=obra.id, parent_id=torre.id, nome="1", tipo=TipoLocal.PAVIMENTO
        ),
    )
    unidade = await criar_local(
        session,
        LocalCriar(
            empreendimento_id=obra.id, parent_id=pavimento.id, nome="101", tipo=TipoLocal.UNIDADE
        ),
    )
    etapa = await criar_etapa(session, EtapaCriar(taxonomia_id=taxonomia.id, nome="Estrutura"))
    marco = await criar_marco(session, MarcoCriar(etapa_id=etapa.id, nome="Lajes"))
    progresso = await criar_progresso(
        session, ProgressoMarcoCriar(local_obra_id=unidade.id, marco_id=marco.id)
    )
    return gestor, taxonomia, etapa, marco, progresso


def test_pesos_padrao_e_configuraveis():
    async def executar():
        engine, factory = await cenario()
        try:
            async with factory() as session:
                _, taxonomia, etapa, marco, _ = await popular(session)
                assert etapa.peso == Decimal("1.00")
                assert marco.peso == Decimal("1.00")

                pesada = await criar_etapa(
                    session,
                    EtapaCriar(taxonomia_id=taxonomia.id, nome="Acabamento", peso=Decimal("2.50")),
                )
                assert pesada.peso == Decimal("2.50")
                atualizada = await atualizar_etapa(
                    session, pesada.id, EtapaAtualizar(peso=Decimal("3.75"))
                )
                assert atualizada.peso == Decimal("3.75")

                leve = await criar_marco(
                    session, MarcoCriar(etapa_id=etapa.id, nome="Pilares", peso=Decimal("0.50"))
                )
                assert leve.peso == Decimal("0.50")
                leve = await atualizar_marco(session, leve.id, MarcoAtualizar(peso=Decimal(4)))
                assert leve.peso == Decimal("4.00")
        finally:
            await engine.dispose()

    asyncio.run(executar())


def test_personalizar_taxonomia_preserva_pesos():
    async def executar():
        engine, factory = await cenario()
        try:
            async with factory() as session:
                _, taxonomia, etapa, marco, _ = await popular(session)
                etapa.peso = Decimal("5.00")
                marco.peso = Decimal("3.25")
                filha = await criar_etapa(
                    session,
                    EtapaCriar(
                        taxonomia_id=taxonomia.id,
                        parent_id=etapa.id,
                        nome="Fundação",
                        peso=Decimal("0.75"),
                    ),
                )
                await criar_marco(
                    session, MarcoCriar(etapa_id=filha.id, nome="Estacas", peso=Decimal("2.00"))
                )
                outra_obra = Empreendimento(nome="Borealis")
                session.add(outra_obra)
                await session.flush()

                copia = await personalizar_taxonomia(
                    session,
                    outra_obra.id,
                    TaxonomiaPersonalizar(origem_taxonomia_id=taxonomia.id),
                )

                etapas = {
                    e.nome: e.peso
                    for e in await session.scalars(
                        select(Etapa).where(Etapa.taxonomia_id == copia.id)
                    )
                }
                assert etapas == {"Estrutura": Decimal("5.00"), "Fundação": Decimal("0.75")}
                marcos = {
                    m.nome: m.peso
                    for m in await session.scalars(
                        select(Marco)
                        .join(Etapa, Marco.etapa_id == Etapa.id)
                        .where(Etapa.taxonomia_id == copia.id)
                    )
                }
                assert marcos == {"Lajes": Decimal("3.25"), "Estacas": Decimal("2.00")}
        finally:
            await engine.dispose()

    asyncio.run(executar())


def test_percentual_acompanha_transicoes_e_historico():
    async def executar():
        engine, factory = await cenario()
        try:
            async with factory() as session:
                gestor, _, _, _, progresso = await popular(session)
                assert progresso.percentual_execucao == Decimal("0.00")
                assert ProgressoMarcoLer.model_validate(progresso).percentual_execucao == 0

                progresso = await alterar_estado(
                    session, progresso.id, EstadoMarco.EM_ANDAMENTO, usuario_id=gestor.id
                )
                assert progresso.percentual_execucao == Decimal("0.00")

                # Execução parcial é aceita enquanto EM_ANDAMENTO.
                progresso.percentual_execucao = Decimal("40.00")
                await session.flush()
                await session.refresh(progresso)
                assert progresso.percentual_execucao == Decimal("40.00")

                progresso = await alterar_estado(
                    session, progresso.id, EstadoMarco.CONCLUIDO, usuario_id=gestor.id
                )
                assert progresso.percentual_execucao == Decimal("100.00")

                # Reabrir um marco concluído não pode manter 100%.
                progresso = await alterar_estado(
                    session, progresso.id, EstadoMarco.EM_ANDAMENTO, usuario_id=gestor.id
                )
                assert progresso.percentual_execucao == Decimal("0.00")

                historico = (
                    await session.scalars(
                        select(HistoricoProgressoMarco).order_by(HistoricoProgressoMarco.id)
                    )
                ).all()
                assert [(h.percentual_anterior, h.percentual_novo) for h in historico] == [
                    (Decimal("0.00"), Decimal("0.00")),
                    # O percentual parcial (40%) fica registrado na conclusão.
                    (Decimal("40.00"), Decimal("100.00")),
                    (Decimal("100.00"), Decimal("0.00")),
                ]
                lido = HistoricoProgressoMarcoLer.model_validate(historico[1])
                assert lido.percentual_novo == Decimal("100.00")
        finally:
            await engine.dispose()

    asyncio.run(executar())


def test_construtor_direto_com_status_concluido_fica_coerente():
    progresso = ProgressoMarco(local_obra_id=1, marco_id=1, status=ProgressStatus.CONCLUIDO)
    assert progresso.percentual_execucao == Decimal("100.00")
    parcial = ProgressoMarco(
        local_obra_id=1,
        marco_id=1,
        status=ProgressStatus.EM_ANDAMENTO,
        percentual_execucao=Decimal("35.50"),
    )
    assert parcial.percentual_execucao == Decimal("35.50")
    historico = HistoricoProgressoMarco(
        progresso_marco_id=1, status_anterior="EM_ANDAMENTO", status_novo="CONCLUIDO"
    )
    assert historico.percentual_anterior == Decimal("0.00")
    assert historico.percentual_novo == Decimal("100.00")


@pytest.mark.parametrize(
    ("status", "entrada", "esperado"),
    [
        ("NAO_INICIADO", Decimal(50), Decimal("0.00")),
        ("EM_ANDAMENTO", None, Decimal("0.00")),
        ("EM_ANDAMENTO", Decimal("62.5"), Decimal("62.5")),
        ("EM_ANDAMENTO", Decimal(100), Decimal("0.00")),
        ("CONCLUIDO", Decimal(10), Decimal("100.00")),
    ],
)
def test_percentual_coerente_com_status(status, entrada, esperado):
    assert percentual_coerente_com_status(status, entrada) == esperado


@pytest.mark.parametrize(
    ("modelo", "valores", "constraint"),
    [
        (Etapa, {"peso": Decimal(0)}, "ck_etapas_peso_positivo"),
        (Etapa, {"peso": Decimal(-1)}, "ck_etapas_peso_positivo"),
        (Marco, {"peso": Decimal(0)}, "ck_marcos_peso_positivo"),
        (Marco, {"peso": Decimal("-0.01")}, "ck_marcos_peso_positivo"),
        (
            ProgressoMarco,
            {"percentual_execucao": Decimal(-1)},
            "ck_progressos_percentual_intervalo",
        ),
        (
            ProgressoMarco,
            {"percentual_execucao": Decimal(101)},
            "ck_progressos_percentual_intervalo",
        ),
        (
            ProgressoMarco,
            {"status": "CONCLUIDO", "percentual_execucao": Decimal("99.99")},
            "ck_progressos_estado_percentual",
        ),
        (  # NAO_INICIADO com 10%
            ProgressoMarco,
            {"percentual_execucao": Decimal(10)},
            "ck_progressos_estado_percentual",
        ),
    ],
)
def test_constraints_barram_valores_invalidos_no_banco(modelo, valores, constraint):
    async def executar():
        engine, factory = await cenario()
        try:
            async with factory() as session:
                await popular(session)
                await session.commit()
            alteracoes = dict(valores)
            async with factory() as session:
                if "status" in alteracoes:
                    # Datas coerentes para isolar a constraint de percentual.
                    await session.execute(
                        update(ProgressoMarco).values(
                            status="EM_ANDAMENTO", iniciado_em=ProgressoMarco.criado_em
                        )
                    )
                    alteracoes["concluido_em"] = ProgressoMarco.criado_em
                with pytest.raises(IntegrityError, match=constraint):
                    await session.execute(update(modelo).values(**alteracoes))
                    await session.flush()
                await session.rollback()
        finally:
            await engine.dispose()

    asyncio.run(executar())


def test_esquemas_validam_peso():
    for esquema, extra in [
        (EtapaCriar, {"taxonomia_id": 1}),
        (EtapaTaxonomiaCriar, {}),
        (MarcoCriar, {"etapa_id": 1}),
        (MarcoEtapaCriar, {}),
    ]:
        assert esquema(nome="X", **extra).peso == Decimal("1.00")
        with pytest.raises(ValidationError):
            esquema(nome="X", peso=Decimal(0), **extra)
        with pytest.raises(ValidationError):
            esquema(nome="X", peso=Decimal("1.234"), **extra)
    for esquema in (EtapaAtualizar, MarcoAtualizar):
        assert "peso" not in esquema().model_dump(exclude_unset=True)
        with pytest.raises(ValidationError):
            esquema(peso=None)
        with pytest.raises(ValidationError):
            esquema(peso=Decimal(-2))
