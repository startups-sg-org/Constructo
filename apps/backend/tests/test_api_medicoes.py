import asyncio
from types import SimpleNamespace

from fastapi.testclient import TestClient
from sqlalchemy import event
from sqlalchemy.ext.asyncio import async_sessionmaker, create_async_engine

from backend.banco_de_dados.connections.database_postgres import Base, get_db
from backend.main import app
from backend.modulos.dominio.modelos import Empreendimento
from backend.modulos.usuarios.rotas import get_usuario_autenticado


def test_api_ciclo_completo_boletim_medicao_e_estorno(tmp_path):
    engine = create_async_engine(f"sqlite+aiosqlite:///{tmp_path / 'api_medicoes.db'}")

    @event.listens_for(engine.sync_engine, "connect")
    def ativar_chaves_estrangeiras(dbapi_connection, _):
        dbapi_connection.execute("PRAGMA foreign_keys=ON")

    factory = async_sessionmaker(engine, expire_on_commit=False)

    async def preparar():
        async with engine.begin() as connection:
            await connection.run_sync(Base.metadata.create_all)
        async with factory() as session:
            emp = Empreendimento(
                nome="Residencial Medição",
                endereco="Palmas - TO",
                descricao="Obra teste",
            )
            session.add(emp)
            await session.commit()
            return emp.id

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
            c1 = cliente.post(
                "/empresas/?tipo=contratante",
                json={
                    "nome_fantasia": "Alpha",
                    "razao_social": "Alpha Ltda",
                    "cnpj": "12.345.678/0001-99",
                    "email": "alpha@constructo.com",
                    "telefone": "63999990001",
                },
            )
            c2 = cliente.post(
                "/empresas/?tipo=contratada",
                json={
                    "nome_fantasia": "Beta",
                    "razao_social": "Beta Engenharia Ltda",
                    "cnpj": "98.765.432/0001-10",
                    "email": "beta@constructo.com",
                    "telefone": "63999990002",
                },
            )
            contrato = cliente.post(
                "/contratos/",
                json={
                    "empreendimento_id": empreendimento_id,
                    "contratante_id": c1.json()["id"],
                    "contratado_id": c2.json()["id"],
                    "descricao": "Obra civil",
                    "objeto": "Alvenaria",
                    "valor_total": "1000.00",
                    "bdi_padrao": "20.00",
                },
            )
            assert contrato.status_code == 201
            contrato_id = contrato.json()["id"]

            item = cliente.post(
                f"/contratos/{contrato_id}/itens/",
                json={
                    "descricao": "Alvenaria de vedação",
                    "unidade": "m2",
                    "quantidade": "100.0000",
                    "preco_unitario_sem_bdi": "50.00",
                    "bdi_percentual": "20.00",
                },
            )
            assert item.status_code == 201
            item_id = item.json()["id"]
            assert item.json()["valor_unitario"] == "60.00"

            itens_inicial = cliente.get(f"/contratos/{contrato_id}/itens/")
            assert itens_inicial.status_code == 200
            assert itens_inicial.json()[0]["saldo_disponivel"] == "100.0000"
            assert itens_inicial.json()[0]["quantidade_acumulada_anterior"] == "0.0000"

            bm = cliente.post(
                f"/contratos/{contrato_id}/medicoes/",
                json={
                    "competencia": "2026-12",
                    "percentual_retencao": "5.00",
                    "percentual_reajuste": "2.00",
                },
            )
            assert bm.status_code == 201, bm.text
            bm_id = bm.json()["id"]

            # Bloqueia BM 2 enquanto BM 1 está em rascunho
            bm_concorrente = cliente.post(
                f"/contratos/{contrato_id}/medicoes/",
                json={"competencia": "2026-12"},
            )
            assert bm_concorrente.status_code == 409

            # Registra 40.0000 m2 -> Bruto 2400.00, Reajuste 2% = 48.00, Retenção 5% = 120.00, Líquido = 2328.00
            reg = cliente.put(
                f"/contratos/{contrato_id}/medicoes/{bm_id}/itens",
                json={
                    "itens": [
                        {
                            "item_contratual_id": item_id,
                            "quantidade_medida": "40.0000",
                            "valor_glosa_item": "0.00",
                        }
                    ]
                },
            )
            assert reg.status_code == 200, reg.text
            assert reg.json()["valor_bruto"] == "2400.00"
            assert reg.json()["valor_reajuste"] == "48.00"
            assert reg.json()["valor_retencao"] == "120.00"
            assert reg.json()["valor_liquido"] == "2328.00"

            # Bloqueia edição direta de valor_unitario de item já medido
            edicao_bloqueada = cliente.put(
                f"/contratos/{contrato_id}/itens/{item_id}",
                json={"preco_unitario_sem_bdi": "99.00"},
            )
            assert edicao_bloqueada.status_code == 403

            analise = cliente.post(
                f"/contratos/{contrato_id}/medicoes/{bm_id}/enviar-analise"
            )
            assert analise.status_code == 200
            assert analise.json()["status"] == "EM_ANALISE"

            aprovado = cliente.post(
                f"/contratos/{contrato_id}/medicoes/{bm_id}/aprovar"
            )
            assert aprovado.status_code == 200
            assert aprovado.json()["status"] == "APROVADO"

            faturado = cliente.post(
                f"/contratos/{contrato_id}/medicoes/{bm_id}/faturar",
                json={"numero_nota_fiscal": "NF-2026-001"},
            )
            assert faturado.status_code == 200
            assert faturado.json()["status"] == "FATURADO"
            assert faturado.json()["numero_nota_fiscal"] == "NF-2026-001"

            itens_pos_aprovacao = cliente.get(f"/contratos/{contrato_id}/itens/")
            assert itens_pos_aprovacao.status_code == 200
            assert itens_pos_aprovacao.json()[0]["quantidade_acumulada_anterior"] == "40.0000"
            assert itens_pos_aprovacao.json()[0]["saldo_disponivel"] == "60.0000"

            # Bloqueia edição de BM aprovado
            edicao_bm = cliente.put(
                f"/contratos/{contrato_id}/medicoes/{bm_id}/itens",
                json={
                    "itens": [
                        {
                            "item_contratual_id": item_id,
                            "quantidade_medida": "10.0000",
                        }
                    ]
                },
            )
            assert edicao_bm.status_code == 403

            # Estorna BM aprovado (gera BM 2 ESTORNADO com valores negativos)
            estorno = cliente.post(
                f"/contratos/{contrato_id}/medicoes/{bm_id}/estornar"
            )
            assert estorno.status_code == 201, estorno.text
            assert estorno.json()["status"] == "ESTORNADO"
            assert estorno.json()["valor_bruto"] == "-2400.00"
            assert estorno.json()["valor_reajuste"] == "-48.00"
            assert estorno.json()["valor_liquido"] == "-2328.00"

            # Segundo estorno do mesmo BM é bloqueado (409)
            estorno_dup = cliente.post(
                f"/contratos/{contrato_id}/medicoes/{bm_id}/estornar"
            )
            assert estorno_dup.status_code == 409

            # Após estorno integral, saldo volta a 100.0000 m2 no próximo BM
            bm3 = cliente.post(
                f"/contratos/{contrato_id}/medicoes/",
                json={"competencia": "2026-12"},
            )
            assert bm3.status_code == 201
            reg3 = cliente.put(
                f"/contratos/{contrato_id}/medicoes/{bm3.json()['id']}/itens",
                json={
                    "itens": [
                        {
                            "item_contratual_id": item_id,
                            "quantidade_medida": "100.0000",
                        }
                    ]
                },
            )
            assert reg3.status_code == 200
            detalhe3 = cliente.get(
                f"/contratos/{contrato_id}/medicoes/{bm3.json()['id']}"
            )
            assert detalhe3.status_code == 200
            assert detalhe3.json()["itens"][0]["saldo_restante"] == "0.0000"
    finally:
        app.dependency_overrides.clear()
        asyncio.run(engine.dispose())
