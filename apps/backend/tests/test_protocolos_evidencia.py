import asyncio
from datetime import UTC, datetime

import pytest
from pydantic import ValidationError
from sqlalchemy import event
from sqlalchemy.ext.asyncio import async_sessionmaker, create_async_engine

from backend.banco_de_dados.connections.database_postgres import Base
from backend.modulos.dominio.esquemas import (
    EvidenciaCriar,
    ItemProtocoloAtualizar,
    ItemProtocoloCriar,
    MarcoProtocoloVincular,
    ProtocoloEvidenciaAtualizar,
    ProtocoloEvidenciaCriar,
)
from backend.modulos.dominio.modelos import (
    Empreendimento,
    Etapa,
    LocalObra,
    Marco,
    ProgressoMarco,
    Taxonomia,
)
from backend.modulos.dominio.regras import EstadoMarco, EstadoProtocolo, TipoLocal
from backend.modulos.dominio.servicos import (
    ProtocoloIncompletoError,
    alterar_estado,
    atualizar_item_protocolo,
    avaliar_protocolo_do_progresso,
    buscar_protocolo_evidencia,
    concluir_progresso,
    consultar_protocolo_do_marco,
    criar_item_protocolo,
    criar_protocolo_evidencia,
    registrar_evidencia,
    remover_item_protocolo,
    vincular_protocolo_ao_marco,
)
from backend.modulos.usuarios.modelos import Usuario


async def criar_cenario():
    engine = create_async_engine("sqlite+aiosqlite:///:memory:")

    @event.listens_for(engine.sync_engine, "connect")
    def ativar_chaves_estrangeiras(dbapi_connection, _):
        dbapi_connection.execute("PRAGMA foreign_keys=ON")

    async with engine.begin() as connection:
        await connection.run_sync(Base.metadata.create_all)

    factory = async_sessionmaker(engine, expire_on_commit=False)
    return engine, factory


async def popular(session):
    admin = Usuario(
        cpf="12345678901",
        nome="Admin",
        sobrenome="Teste",
        email="admin-protocolo@exemplo.com",
        senha="hash",
        telefone="63999999999",
        empreendimento="Aurora",
        unidade="101",
        ativo=True,
        papel="ADMIN",
    )
    obra = Empreendimento(nome="Aurora")
    session.add_all([admin, obra])
    await session.flush()
    taxonomia = Taxonomia(empreendimento_id=obra.id, nome="Padrão")
    session.add(taxonomia)
    await session.flush()
    etapa = Etapa(taxonomia_id=taxonomia.id, nome="Acabamento")
    session.add(etapa)
    await session.flush()
    marco = Marco(etapa_id=etapa.id, nome="Impermeabilização concluída")
    torre = LocalObra(empreendimento_id=obra.id, nome="Torre A", tipo=TipoLocal.TORRE)
    session.add_all([marco, torre])
    await session.flush()
    pavimento = LocalObra(
        empreendimento_id=obra.id,
        parent_id=torre.id,
        nome="1º",
        tipo=TipoLocal.PAVIMENTO,
    )
    session.add(pavimento)
    await session.flush()
    unidade = LocalObra(
        empreendimento_id=obra.id,
        parent_id=pavimento.id,
        nome="101",
        tipo=TipoLocal.UNIDADE,
    )
    session.add(unidade)
    await session.flush()
    progresso = ProgressoMarco(local_obra_id=unidade.id, marco_id=marco.id)
    session.add(progresso)
    await session.flush()
    return admin, marco, progresso


def test_quantidade_minima_negativa_e_rejeitada():
    with pytest.raises(ValidationError):
        ProtocoloEvidenciaCriar(nome="Impermeabilização", quantidade_minima=-1)
    with pytest.raises(ValidationError):
        ProtocoloEvidenciaAtualizar(quantidade_minima=-1)


def test_crud_itens_preserva_protocolo_e_ordena():
    async def executar():
        engine, factory = await criar_cenario()
        try:
            async with factory() as session:
                protocolo = await criar_protocolo_evidencia(
                    session,
                    ProtocoloEvidenciaCriar(
                        nome="Impermeabilização",
                        descricao="Registros esperados",
                        quantidade_minima=2,
                    ),
                )
                segundo = await criar_item_protocolo(
                    session,
                    protocolo.id,
                    ItemProtocoloCriar(nome="Ralo", obrigatorio=True, ordem=2),
                )
                primeiro = await criar_item_protocolo(
                    session,
                    protocolo.id,
                    ItemProtocoloCriar(nome="Visão geral", obrigatorio=False, ordem=1),
                )
                await atualizar_item_protocolo(
                    session,
                    protocolo.id,
                    segundo.id,
                    ItemProtocoloAtualizar(ordem=0, descricao="Detalhe do ralo"),
                )

                carregado = await buscar_protocolo_evidencia(session, protocolo.id)
                assert [item.nome for item in carregado.itens] == ["Ralo", "Visão geral"]
                assert carregado.itens[0].obrigatorio is True

                await remover_item_protocolo(session, protocolo.id, primeiro.id)
                assert (
                    await buscar_protocolo_evidencia(session, protocolo.id)
                ).nome == protocolo.nome
        finally:
            await engine.dispose()

    asyncio.run(executar())


def test_status_valida_quantidade_itens_e_bloqueia_conclusao():
    async def executar():
        engine, factory = await criar_cenario()
        try:
            async with factory() as session:
                admin, marco, progresso = await popular(session)
                protocolo = await criar_protocolo_evidencia(
                    session,
                    ProtocoloEvidenciaCriar(nome="Impermeabilização", quantidade_minima=2),
                )
                ralo = await criar_item_protocolo(
                    session,
                    protocolo.id,
                    ItemProtocoloCriar(nome="Ralo", obrigatorio=True, ordem=0),
                )
                await criar_item_protocolo(
                    session,
                    protocolo.id,
                    ItemProtocoloCriar(nome="Detalhe lateral", obrigatorio=False, ordem=1),
                )
                await vincular_protocolo_ao_marco(
                    session,
                    marco.id,
                    MarcoProtocoloVincular(protocolo_evidencia_id=protocolo.id),
                )
                await alterar_estado(session, progresso.id, EstadoMarco.EM_ANDAMENTO)

                inicial = await avaliar_protocolo_do_progresso(session, progresso.id)
                assert inicial["estado"] == EstadoProtocolo.INCOMPLETO
                assert inicial["quantidade_registrada"] == 0
                assert [item["nome"] for item in inicial["itens_obrigatorios_pendentes"]] == [
                    "Ralo"
                ]

                await registrar_evidencia(
                    session,
                    EvidenciaCriar(
                        progresso_marco_id=progresso.id,
                        arquivo_url="/foto/geral.jpg",
                        capturado_em=datetime.now(UTC),
                        usuario_id=admin.id,
                    ),
                )
                with pytest.raises(ProtocoloIncompletoError) as erro:
                    await concluir_progresso(session, progresso.id, usuario_id=admin.id)
                assert "1 de 2" in str(erro.value)
                assert "Ralo" in str(erro.value)

                await registrar_evidencia(
                    session,
                    EvidenciaCriar(
                        progresso_marco_id=progresso.id,
                        item_protocolo_id=ralo.id,
                        arquivo_url="/foto/ralo.jpg",
                        capturado_em=datetime.now(UTC),
                        usuario_id=admin.id,
                    ),
                )
                completo = await avaliar_protocolo_do_progresso(session, progresso.id)
                assert completo["estado"] == EstadoProtocolo.COMPLETO
                assert completo["quantidade_atendida"] is True
                assert completo["pendencias"] == []
                concluido = await concluir_progresso(session, progresso.id, usuario_id=admin.id)
                assert concluido.status == EstadoMarco.CONCLUIDO
        finally:
            await engine.dispose()

    asyncio.run(executar())


def test_vinculo_pode_ser_substituido_removido_e_sem_protocolo_nao_bloqueia():
    async def executar():
        engine, factory = await criar_cenario()
        try:
            async with factory() as session:
                admin, marco, progresso = await popular(session)
                primeiro = await criar_protocolo_evidencia(
                    session, ProtocoloEvidenciaCriar(nome="Primeiro", quantidade_minima=5)
                )
                segundo = await criar_protocolo_evidencia(
                    session, ProtocoloEvidenciaCriar(nome="Segundo", quantidade_minima=0)
                )
                await vincular_protocolo_ao_marco(
                    session, marco.id, MarcoProtocoloVincular(protocolo_evidencia_id=primeiro.id)
                )
                await vincular_protocolo_ao_marco(
                    session, marco.id, MarcoProtocoloVincular(protocolo_evidencia_id=segundo.id)
                )
                assert (await consultar_protocolo_do_marco(session, marco.id)).id == segundo.id
                await vincular_protocolo_ao_marco(
                    session, marco.id, MarcoProtocoloVincular(protocolo_evidencia_id=None)
                )
                assert await consultar_protocolo_do_marco(session, marco.id) is None
                await alterar_estado(session, progresso.id, EstadoMarco.EM_ANDAMENTO)
                status = await avaliar_protocolo_do_progresso(session, progresso.id)
                assert status["estado"] == EstadoProtocolo.SEM_PROTOCOLO
                concluido = await concluir_progresso(session, progresso.id, usuario_id=admin.id)
                assert concluido.status == EstadoMarco.CONCLUIDO
                assert (
                    await buscar_protocolo_evidencia(session, primeiro.id)
                ).quantidade_minima == 5
        finally:
            await engine.dispose()

    asyncio.run(executar())
