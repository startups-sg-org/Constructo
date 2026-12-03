import asyncio
from decimal import Decimal
from types import SimpleNamespace

from fastapi.testclient import TestClient
from sqlalchemy import event
from sqlalchemy.ext.asyncio import async_sessionmaker, create_async_engine

from backend.banco_de_dados.connections.database_postgres import Base, get_db
from backend.main import app
from backend.modulos.contracts.repository import calcular_valores_item_contratual
from backend.modulos.dominio.modelos import Empreendimento
from backend.modulos.usuarios.rotas import get_usuario_autenticado


def test_calcular_valores_item_contratual_com_dizima_e_round_half_up():
    valor_unitario, valor_total = calcular_valores_item_contratual(
        quantidade=Decimal("0.3333"),
        preco_unitario_sem_bdi=Decimal("100.01"),
        bdi_percentual=Decimal("24.50"),
    )
    assert valor_unitario == Decimal("124.51")
    assert valor_total == Decimal("41.50")


def test_fluxo_completo_de_empresas_contrato_itens_e_aditivos(tmp_path):
    engine = create_async_engine(f"sqlite+aiosqlite:///{tmp_path / 'contracts.db'}")

    @event.listens_for(engine.sync_engine, "connect")
    def ativar_chaves_estrangeiras(dbapi_connection, _):
        dbapi_connection.execute("PRAGMA foreign_keys=ON")

    factory = async_sessionmaker(engine, expire_on_commit=False)

    async def preparar():
        async with engine.begin() as connection:
            await connection.run_sync(Base.metadata.create_all)
        async with factory() as session:
            empreendimento = Empreendimento(
                nome="Residencial Alpha",
                endereco="Palmas - TO",
                descricao="Obra de teste",
            )
            session.add(empreendimento)
            await session.commit()
            return empreendimento.id

    empreendimento_id = asyncio.run(preparar())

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
                    "empreendimento_id": empreendimento_id,
                    "contratante_id": contratante.json()["id"],
                    "contratado_id": contratada.json()["id"],
                    "descricao": "Impermeabilização da cobertura",
                    "objeto": "Execução integral do serviço",
                    "valor_total": "15000.00",
                    "bdi_padrao": "24.50",
                    "data_inicio": "2026-10-01T08:00:00Z",
                    "data_fim": "2026-10-15T18:00:00Z",
                },
            )
            assert contrato.status_code == 201, contrato.text
            contrato_id = contrato.json()["id"]
            assert contrato.json()["objeto"] == "Execução integral do serviço"
            assert contrato.json()["contratado"]["nome_fantasia"] == "Imper Tech"
            assert contrato.json()["status"] == "ativo"
            assert contrato.json()["bdi_padrao"] == "24.50"

            item = cliente.post(
                f"/contratos/{contrato_id}/itens/",
                json={
                    "descricao": "Concreto estrutural fck 30 MPa",
                    "unidade": "m3",
                    "quantidade": "0.3333",
                    "preco_unitario_sem_bdi": "100.01",
                    "bdi_percentual": "24.50",
                },
            )
            assert item.status_code == 201, item.text
            item_id = item.json()["id"]
            assert item.json()["unidade"] == "m3"
            assert item.json()["valor_unitario"] == "124.51"
            assert item.json()["valor_total"] == "41.50"

            contrato_atualizado = cliente.get(f"/contratos/{contrato_id}")
            assert contrato_atualizado.status_code == 200
            assert contrato_atualizado.json()["valor_total"] == "41.50"

            atualizado = cliente.put(
                f"/contratos/{contrato_id}/itens/{item_id}",
                json={"quantidade": "4.5000"},
            )
            assert atualizado.status_code == 200
            assert atualizado.json()["valor_total"] == "560.30"

            aditivo_acrescimo = cliente.post(
                f"/contratos/{contrato_id}/itens/{item_id}/aditivos",
                json={
                    "numero_termo": "TA-01",
                    "delta_quantidade": "1.5000",
                    "justificativa": "Ampliação da laje de cobertura conforme revisão estrutural.",
                },
            )
            assert aditivo_acrescimo.status_code == 201, aditivo_acrescimo.text

            item_pos_aditivo = cliente.get(f"/contratos/{contrato_id}/itens/{item_id}")
            assert item_pos_aditivo.status_code == 200
            assert item_pos_aditivo.json()["quantidade"] == "6.0000"
            assert item_pos_aditivo.json()["valor_total"] == "747.06"

            aditivo_negativo_invalido = cliente.post(
                f"/contratos/{contrato_id}/itens/{item_id}/aditivos",
                json={
                    "numero_termo": "TA-02",
                    "delta_quantidade": "-7.0000",
                    "justificativa": "Tentativa de supressão além do saldo contratado.",
                },
            )
            assert aditivo_negativo_invalido.status_code == 422

            aditivo_supressao_total = cliente.post(
                f"/contratos/{contrato_id}/itens/{item_id}/aditivos",
                json={
                    "numero_termo": "TA-03",
                    "delta_quantidade": "-6.0000",
                    "justificativa": "Supressão integral do serviço em comum acordo.",
                },
            )
            assert aditivo_supressao_total.status_code == 201

            contrato_zerado = cliente.get(f"/contratos/{contrato_id}")
            assert contrato_zerado.json()["valor_total"] == "0.00"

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
    app.dependency_overrides[get_usuario_autenticado] = lambda: SimpleNamespace(
        id=1, ativo=True, papel="ADMIN"
    )
    try:
        with TestClient(app) as cliente:
            resposta = cliente.post(
                "/contratos/",
                json={
                    "empreendimento_id": 1,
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
    finally:
        app.dependency_overrides.clear()
