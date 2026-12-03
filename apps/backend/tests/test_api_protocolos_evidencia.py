import asyncio
from types import SimpleNamespace

from fastapi.testclient import TestClient
from sqlalchemy import event
from sqlalchemy.ext.asyncio import async_sessionmaker, create_async_engine

from backend.banco_de_dados.connections.database_postgres import Base, get_db
from backend.main import app
from backend.modulos.usuarios.rotas import get_usuario_autenticado


def test_api_cria_consulta_edita_ordena_e_remove_itens(tmp_path):
    engine = create_async_engine(f"sqlite+aiosqlite:///{tmp_path / 'protocolos.db'}")

    @event.listens_for(engine.sync_engine, "connect")
    def ativar_chaves_estrangeiras(dbapi_connection, _):
        dbapi_connection.execute("PRAGMA foreign_keys=ON")

    async def preparar():
        async with engine.begin() as connection:
            await connection.run_sync(Base.metadata.create_all)

    asyncio.run(preparar())
    factory = async_sessionmaker(engine, expire_on_commit=False)

    async def fornecer_sessao():
        async with factory() as session:
            try:
                yield session
                await session.commit()
            except Exception:
                await session.rollback()
                raise

    app.dependency_overrides[get_db] = fornecer_sessao
    app.dependency_overrides[get_usuario_autenticado] = lambda: SimpleNamespace(
        id=1, ativo=True, papel="ADMIN"
    )

    try:
        with TestClient(app) as cliente:
            criado = cliente.post(
                "/api/admin/protocolos-evidencia",
                json={
                    "nome": "Impermeabilização",
                    "descricao": "Fotos mínimas",
                    "quantidade_minima": 2,
                },
            )
            assert criado.status_code == 201
            protocolo_id = criado.json()["id"]

            item_final = cliente.post(
                f"/api/admin/protocolos-evidencia/{protocolo_id}/itens",
                json={"nome": "Teste", "obrigatorio": True, "ordem": 2},
            )
            item_inicial = cliente.post(
                f"/api/admin/protocolos-evidencia/{protocolo_id}/itens",
                json={"nome": "Visão geral", "obrigatorio": False, "ordem": 1},
            )
            assert item_final.status_code == 201
            assert item_inicial.status_code == 201

            consulta = cliente.get(f"/api/admin/protocolos-evidencia/{protocolo_id}")
            assert consulta.status_code == 200
            assert [item["nome"] for item in consulta.json()["itens"]] == [
                "Visão geral",
                "Teste",
            ]

            editado = cliente.patch(
                f"/api/admin/protocolos-evidencia/{protocolo_id}",
                json={"quantidade_minima": 3},
            )
            assert editado.status_code == 200
            assert editado.json()["quantidade_minima"] == 3

            removido = cliente.delete(
                f"/api/admin/protocolos-evidencia/{protocolo_id}/itens/{item_inicial.json()['id']}"
            )
            assert removido.status_code == 204
            restante = cliente.get(f"/api/admin/protocolos-evidencia/{protocolo_id}")
            assert [item["nome"] for item in restante.json()["itens"]] == ["Teste"]

            negativo = cliente.post(
                "/api/admin/protocolos-evidencia",
                json={"nome": "Inválido", "quantidade_minima": -1},
            )
            assert negativo.status_code == 422
    finally:
        app.dependency_overrides.clear()
        asyncio.run(engine.dispose())
