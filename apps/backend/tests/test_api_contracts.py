import asyncio

from fastapi.testclient import TestClient
from sqlalchemy import event
from sqlalchemy.ext.asyncio import async_sessionmaker, create_async_engine

from backend.banco_de_dados.connections.database_postgres import Base, get_db
from backend.main import app


def test_fluxo_completo_de_empresas_contrato_e_itens(tmp_path):
    engine = create_async_engine(f"sqlite+aiosqlite:///{tmp_path / 'contracts.db'}")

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

    try:
        with TestClient(app) as cliente:
            contratante = cliente.post(
                "/empresas/?tipo=contratante",
                json={
                    "nome_fantasia": "Constructo",
                    "razao_social": "Constructo Engenharia Ltda",
                    "cnpj": "12.345.678/0001-99",
                    "email": "obras@constructo.com",
                    "telefone": "63999990000",
                },
            )
            contratada = cliente.post(
                "/empresas/?tipo=contratada",
                json={
                    "nome_fantasia": "Imper Tech",
                    "razao_social": "Imper Tech Serviços Ltda",
                    "cnpj": "98.765.432/0001-10",
                    "email": "contato@impertech.com",
                    "telefone": "63999991111",
                },
            )
            assert contratante.status_code == 201
            assert contratante.json()["cnpj"] == "12345678000199"
            assert contratante.json()["type"] == "contratante"
            assert contratada.status_code == 201
            assert contratada.json()["type"] == "contratada"

            contrato = cliente.post(
                "/contratos/",
                json={
                    "contratante_id": contratante.json()["id"],
                    "contratado_id": contratada.json()["id"],
                    "descricao": "Impermeabilização da cobertura",
                    "objeto": "Execução integral do serviço",
                    "valor_total": "15000.00",
                    "data_inicio": "2026-10-01T08:00:00Z",
                    "data_fim": "2026-10-15T18:00:00Z",
                },
            )
            assert contrato.status_code == 201, contrato.text
            contrato_id = contrato.json()["id"]
            assert contrato.json()["objeto"] == "Execução integral do serviço"
            assert contrato.json()["contratado"]["nome_fantasia"] == "Imper Tech"
            assert contrato.json()["status"] == "ativo"

            item = cliente.post(
                f"/contratos/{contrato_id}/itens/",
                json={
                    "descricao": "Aplicação da manta",
                    "quantidade": 3,
                    "valor_unitario": "250.50",
                },
            )
            assert item.status_code == 201, item.text
            item_id = item.json()["id"]
            assert item.json()["valor_total"] == "751.50"

            atualizado = cliente.put(
                f"/contratos/{contrato_id}/itens/{item_id}",
                json={"quantidade": 4},
            )
            assert atualizado.status_code == 200
            assert atualizado.json()["valor_total"] == "1002.00"

            desativado = cliente.patch(
                f"/contratos/{contrato_id}/itens/{item_id}/status",
                json={"ativo": False},
            )
            assert desativado.status_code == 200
            assert desativado.json()["ativo"] is False

            periodo_invalido = cliente.put(
                f"/contratos/{contrato_id}",
                json={"data_fim": "2026-09-01T08:00:00Z"},
            )
            assert periodo_invalido.status_code == 422

            finalizado = cliente.patch(
                f"/contratos/{contrato_id}/status",
                json={"status": "finalizado"},
            )
            assert finalizado.status_code == 200
            assert finalizado.json()["status"] == "finalizado"
            assert finalizado.json()["finalizado_em"] is not None

            edicao_bloqueada = cliente.put(
                f"/contratos/{contrato_id}", json={"descricao": "Não deve alterar"}
            )
            assert edicao_bloqueada.status_code == 403
    finally:
        app.dependency_overrides.clear()
        asyncio.run(engine.dispose())


def test_schema_rejeita_periodo_invalido_e_valores_nao_positivos():
    with TestClient(app) as cliente:
        resposta = cliente.post(
            "/contratos/",
            json={
                "contratante_id": "4d2fcc85-e092-4664-bca3-c9ae592e73c9",
                "contratado_id": "4d964b12-8865-4ad0-9070-3348beeab18f",
                "descricao": "Contrato inválido",
                "objeto": "Validação",
                "valor_total": 0,
                "data_inicio": "2026-10-15T08:00:00Z",
                "data_fim": "2026-10-01T08:00:00Z",
            },
        )

    assert resposta.status_code == 422
