import asyncio
import uuid
from datetime import UTC, datetime
from decimal import Decimal
from types import SimpleNamespace

from fastapi.testclient import TestClient
from sqlalchemy import event, select
from sqlalchemy.ext.asyncio import async_sessionmaker, create_async_engine

from backend.banco_de_dados.connections.database_postgres import Base, get_db
from backend.banco_de_dados.registro_modelos import registrar_modelos
from backend.main import app
from backend.modulos.contracts.models import (
    BoletimMedicao,
    Contrato,
    Empresa,
    ItemBoletimMedicao,
    ItemContratual,
)
from backend.modulos.dominio.modelos import Empreendimento
from backend.modulos.usuarios.rotas import get_usuario_autenticado


def _criar_cliente_teste(tmp_path, nome_db: str):
    registrar_modelos()
    engine = create_async_engine(f"sqlite+aiosqlite:///{tmp_path / nome_db}")

    @event.listens_for(engine.sync_engine, "connect")
    def ativar_chaves_estrangeiras(dbapi_connection, _):
        dbapi_connection.execute("PRAGMA foreign_keys=ON")

    factory = async_sessionmaker(engine, expire_on_commit=False)

    async def preparar():
        async with engine.begin() as connection:
            await connection.run_sync(Base.metadata.create_all)
        async with factory() as session:
            emp = Empreendimento(
                nome="Residencial Financeiro",
                endereco="Palmas - TO",
                descricao="Obra DRE",
            )
            session.add(emp)
            await session.flush()

            contratante = Empresa(
                id=uuid.uuid4(),
                razao_social="Constructo Incorporadora Ltda",
                nome_fantasia="Constructo",
                email="financeiro@constructo.com",
                telefone="63999990001",
                type="contratante",
                cnpj="11222333000144",
            )
            contratada = Empresa(
                id=uuid.uuid4(),
                razao_social="Empreiteira Silva Ltda",
                nome_fantasia="Silva Obras",
                email="silva@obras.com",
                telefone="63999990002",
                type="contratada",
                cnpj="55666777000188",
            )
            session.add_all([contratante, contratada])
            await session.flush()

            contrato = Contrato(
                id=uuid.uuid4(),
                empreendimento_id=emp.id,
                contratante_id=contratante.id,
                contratado_id=contratada.id,
                descricao="Contrato de estrutura",
                objeto="Estrutura e fundação",
                valor_total=Decimal("500000.00"),
                bdi_padrao=Decimal("0.00"),
                status="ativo",
            )
            session.add(contrato)
            await session.flush()

            item = ItemContratual(
                id=uuid.uuid4(),
                contrato_id=contrato.id,
                descricao="Concreto armado",
                unidade="m3",
                quantidade=Decimal("100.0000"),
                preco_unitario_sem_bdi=Decimal("1000.00"),
                bdi_percentual=Decimal("0.00"),
                valor_unitario=Decimal("1000.00"),
                valor_total=Decimal("100000.00"),
            )
            session.add(item)
            await session.commit()
            return emp.id, contrato.id, item.id

    emp_id, contrato_id, item_id = asyncio.run(preparar())

    async def fornecer_sessao():
        async with factory() as session:
            try:
                yield session
                await session.commit()
            except Exception:
                await session.rollback()
                raise

    return engine, factory, emp_id, contrato_id, item_id, fornecer_sessao


def test_dre_soma_boletins_automaticamente_sem_duplicacao_e_ignora_nao_realizados(tmp_path):
    engine, factory, emp_id, contrato_id, item_id, fornecer_sessao = _criar_cliente_teste(
        tmp_path, "fin_bm.db"
    )

    async def semear_boletins():
        async with factory() as session:
            bm_aprovado = BoletimMedicao(
                id=uuid.uuid4(),
                contrato_id=contrato_id,
                numero_sequencial=1,
                competencia="2026-10",
                status="APROVADO",
                valor_bruto=Decimal("20000.00"),
                valor_liquido=Decimal("19000.00"),
                aprovado_em=datetime(2026, 10, 20, tzinfo=UTC),
            )
            bm_faturado = BoletimMedicao(
                id=uuid.uuid4(),
                contrato_id=contrato_id,
                numero_sequencial=2,
                competencia="2026-10",
                status="FATURADO",
                valor_bruto=Decimal("15000.00"),
                valor_liquido=Decimal("15000.00"),
                numero_nota_fiscal="NF-102",
                aprovado_em=datetime(2026, 10, 25, tzinfo=UTC),
                faturado_em=datetime(2026, 11, 5, tzinfo=UTC),
            )
            bm_rascunho = BoletimMedicao(
                id=uuid.uuid4(),
                contrato_id=contrato_id,
                numero_sequencial=3,
                competencia="2026-10",
                status="RASCUNHO",
                valor_bruto=Decimal("50000.00"),
                valor_liquido=Decimal("50000.00"),
            )
            bm_em_analise = BoletimMedicao(
                id=uuid.uuid4(),
                contrato_id=contrato_id,
                numero_sequencial=4,
                competencia="2026-10",
                status="EM_ANALISE",
                valor_bruto=Decimal("40000.00"),
                valor_liquido=Decimal("40000.00"),
            )
            # Boletim originalmente faturado que depois sofreu estorno completo
            bm_original_estornado = BoletimMedicao(
                id=uuid.uuid4(),
                contrato_id=contrato_id,
                numero_sequencial=5,
                competencia="2026-10",
                status="FATURADO",
                valor_bruto=Decimal("8000.00"),
                valor_liquido=Decimal("8000.00"),
                faturado_em=datetime(2026, 10, 28, tzinfo=UTC),
            )
            bm_estorno = BoletimMedicao(
                id=uuid.uuid4(),
                contrato_id=contrato_id,
                numero_sequencial=6,
                competencia="2026-10",
                status="ESTORNADO",
                valor_bruto=Decimal("-8000.00"),
                valor_liquido=Decimal("-8000.00"),
                aprovado_em=datetime(2026, 10, 29, tzinfo=UTC),
            )
            session.add_all(
                [
                    bm_aprovado,
                    bm_faturado,
                    bm_rascunho,
                    bm_em_analise,
                    bm_original_estornado,
                    bm_estorno,
                ]
            )
            await session.flush()
            session.add(
                ItemBoletimMedicao(
                    id=uuid.uuid4(),
                    boletim_id=bm_estorno.id,
                    item_contratual_id=item_id,
                    quantidade_medida=Decimal("-8.0000"),
                    valor_unitario_snapshot=Decimal("1000.00"),
                    bdi_snapshot=Decimal("0.00"),
                    valor_bruto_item=Decimal("-8000.00"),
                    valor_glosa_item=Decimal("0.00"),
                    boletim_estornado_id=bm_original_estornado.id,
                )
            )
            await session.commit()

    asyncio.run(semear_boletins())

    app.dependency_overrides[get_db] = fornecer_sessao
    app.dependency_overrides[get_usuario_autenticado] = lambda: SimpleNamespace(
        id=1, ativo=True, papel="ADMIN"
    )

    try:
        with TestClient(app) as cliente:
            resp_rec = cliente.post(
                f"/empreendimentos/{emp_id}/financeiro/lancamentos",
                json={
                    "tipo": "RECEITA",
                    "categoria_dre": "RECEITA_BRUTA",
                    "descricao": "Aporte de incorporação",
                    "competencia": "2026-10",
                    "status": "PAGO",
                    "data_pagamento": "2026-10-15",
                    "valor": "100000.00",
                },
            )
            assert resp_rec.status_code == 201

            dre_resp = cliente.get(
                f"/empreendimentos/{emp_id}/financeiro/dre?regime=competencia"
            )
            assert dre_resp.status_code == 200
            dre = dre_resp.json()

            linhas = {linha["codigo"]: linha for linha in dre["linhas"]}
            # Apenas BM APROVADO (19000) + FATURADO (15000) = 34000.00
            assert linhas["4.1"]["valor"] == "-34000.00"
            assert linhas["4.1"]["origem_automatica"] is True
            assert linhas["4"]["valor"] == "-34000.00"
            assert dre["kpis"]["receita_liquida"] == "100000.00"
            assert dre["kpis"]["custo_total"] == "34000.00"
            assert dre["kpis"]["resultado_liquido"] == "66000.00"
            assert dre["kpis"]["margem_liquida_percentual"] == "66.00"

            evolucao = cliente.get(
                f"/empreendimentos/{emp_id}/financeiro/evolucao-mensal?regime=competencia"
            ).json()
            assert evolucao == [
                {
                    "competencia": "2026-10",
                    "entradas": "100000.00",
                    "saidas": "34000.00",
                    "resultado_mes": "66000.00",
                    "saldo_acumulado": "66000.00",
                }
            ]
    finally:
        app.dependency_overrides.clear()
        asyncio.run(engine.dispose())


def test_diferenca_entre_regime_competencia_e_caixa_e_filtro_por_mes(tmp_path):
    engine, factory, emp_id, contrato_id, _item_id, fornecer_sessao = _criar_cliente_teste(
        tmp_path, "fin_regimes.db"
    )

    async def semear_bm():
        async with factory() as session:
            # BM competencia 2026-10, porem faturado apenas em 2026-11
            bm_faturado = BoletimMedicao(
                id=uuid.uuid4(),
                contrato_id=contrato_id,
                numero_sequencial=1,
                competencia="2026-10",
                status="FATURADO",
                valor_bruto=Decimal("25000.00"),
                valor_liquido=Decimal("25000.00"),
                numero_nota_fiscal="NF-200",
                aprovado_em=datetime(2026, 10, 28, tzinfo=UTC),
                faturado_em=datetime(2026, 11, 10, tzinfo=UTC),
            )
            # BM APROVADO (ainda sem faturado_em) -> entra na competencia 2026-11, NAO entra no caixa
            bm_aprovado = BoletimMedicao(
                id=uuid.uuid4(),
                contrato_id=contrato_id,
                numero_sequencial=2,
                competencia="2026-11",
                status="APROVADO",
                valor_bruto=Decimal("10000.00"),
                valor_liquido=Decimal("10000.00"),
                aprovado_em=datetime(2026, 11, 20, tzinfo=UTC),
            )
            session.add_all([bm_faturado, bm_aprovado])
            await session.commit()

    asyncio.run(semear_bm())

    app.dependency_overrides[get_db] = fornecer_sessao
    app.dependency_overrides[get_usuario_autenticado] = lambda: SimpleNamespace(
        id=1, ativo=True, papel="ADMIN"
    )

    try:
        with TestClient(app) as cliente:
            # Receita competencia 2026-10, recebida (PAGO) em 2026-11
            assert (
                cliente.post(
                    f"/empreendimentos/{emp_id}/financeiro/lancamentos",
                    json={
                        "tipo": "RECEITA",
                        "categoria_dre": "RECEITA_BRUTA",
                        "descricao": "Parcela medição cliente",
                        "competencia": "2026-10",
                        "status": "PAGO",
                        "data_pagamento": "2026-11-03",
                        "valor": "120000.00",
                    },
                ).status_code
                == 201
            )
            # Imposto sobre faturamento competencia 2026-10 (PREVISTO -> entra competencia, fora do caixa)
            assert (
                cliente.post(
                    f"/empreendimentos/{emp_id}/financeiro/lancamentos",
                    json={
                        "tipo": "DESPESA",
                        "categoria_dre": "DEDUCAO_IMPOSTO",
                        "descricao": "ISS/PIS/COFINS",
                        "competencia": "2026-10",
                        "status": "PREVISTO",
                        "valor": "12000.00",
                    },
                ).status_code
                == 201
            )
            # Material competencia 2026-11, pago em 2026-11
            assert (
                cliente.post(
                    f"/empreendimentos/{emp_id}/financeiro/lancamentos",
                    json={
                        "tipo": "DESPESA",
                        "categoria_dre": "CUSTO_DIRETO_MATERIAL",
                        "descricao": "Aço CA-50",
                        "competencia": "2026-11",
                        "status": "PAGO",
                        "data_pagamento": "2026-11-12",
                        "valor": "15000.00",
                    },
                ).status_code
                == 201
            )
            # Despesa admin cancelada nao entra em nenhum regime
            assert (
                cliente.post(
                    f"/empreendimentos/{emp_id}/financeiro/lancamentos",
                    json={
                        "tipo": "DESPESA",
                        "categoria_dre": "DESPESA_ADMINISTRATIVA",
                        "descricao": "Taxa cancelada",
                        "competencia": "2026-10",
                        "status": "CANCELADO",
                        "valor": "5000.00",
                    },
                ).status_code
                == 201
            )

            # 1) Evolucao em COMPETENCIA: 2026-10 (120k vs 12k+25k=37k) e 2026-11 (0 vs 15k+10k=25k)
            evo_comp = cliente.get(
                f"/empreendimentos/{emp_id}/financeiro/evolucao-mensal?regime=competencia"
            ).json()
            assert evo_comp == [
                {
                    "competencia": "2026-10",
                    "entradas": "120000.00",
                    "saidas": "37000.00",
                    "resultado_mes": "83000.00",
                    "saldo_acumulado": "83000.00",
                },
                {
                    "competencia": "2026-11",
                    "entradas": "0.00",
                    "saidas": "25000.00",
                    "resultado_mes": "-25000.00",
                    "saldo_acumulado": "58000.00",
                },
            ]

            # 2) Evolucao em CAIXA: tudo pago/faturado em 2026-11 (120k vs 25k BM + 15k mat = 40k)
            evo_caixa = cliente.get(
                f"/empreendimentos/{emp_id}/financeiro/evolucao-mensal?regime=caixa"
            ).json()
            assert evo_caixa == [
                {
                    "competencia": "2026-11",
                    "entradas": "120000.00",
                    "saidas": "40000.00",
                    "resultado_mes": "80000.00",
                    "saldo_acumulado": "80000.00",
                }
            ]

            # 3) Filtro do DRE por competencia especifica vs Consolidado Geral
            dre_out = cliente.get(
                f"/empreendimentos/{emp_id}/financeiro/dre?regime=competencia&competencia=2026-10"
            ).json()
            assert dre_out["competencia_selecionada"] == "2026-10"
            assert dre_out["kpis"]["receita_liquida"] == "108000.00"
            assert dre_out["kpis"]["custo_total"] == "25000.00"
            assert dre_out["kpis"]["resultado_liquido"] == "83000.00"

            dre_consolidado = cliente.get(
                f"/empreendimentos/{emp_id}/financeiro/dre?regime=competencia"
            ).json()
            assert dre_consolidado["competencia_selecionada"] is None
            assert dre_consolidado["kpis"]["receita_liquida"] == "108000.00"
            assert dre_consolidado["kpis"]["custo_total"] == "50000.00"
            assert dre_consolidado["kpis"]["resultado_liquido"] == "58000.00"
    finally:
        app.dependency_overrides.clear()
        asyncio.run(engine.dispose())


def test_crud_lancamentos_validacoes_e_exclusao(tmp_path):
    engine, _factory, emp_id, contrato_id, _item_id, fornecer_sessao = _criar_cliente_teste(
        tmp_path, "fin_crud.db"
    )
    app.dependency_overrides[get_db] = fornecer_sessao
    app.dependency_overrides[get_usuario_autenticado] = lambda: SimpleNamespace(
        id=1, ativo=True, papel="ADMIN"
    )

    try:
        with TestClient(app) as cliente:
            # Inconsistencia tipo vs categoria_dre
            invalido = cliente.post(
                f"/empreendimentos/{emp_id}/financeiro/lancamentos",
                json={
                    "tipo": "RECEITA",
                    "categoria_dre": "CUSTO_DIRETO_MATERIAL",
                    "descricao": "Erro categoria",
                    "competencia": "2026-12",
                    "status": "PREVISTO",
                    "valor": "100.00",
                },
            )
            assert invalido.status_code == 422

            # PAGO sem data_pagamento
            sem_data = cliente.post(
                f"/empreendimentos/{emp_id}/financeiro/lancamentos",
                json={
                    "tipo": "DESPESA",
                    "categoria_dre": "DESPESA_ADMINISTRATIVA",
                    "descricao": "Contador",
                    "competencia": "2026-12",
                    "status": "PAGO",
                    "valor": "2500.00",
                },
            )
            assert sem_data.status_code == 422

            criado = cliente.post(
                f"/empreendimentos/{emp_id}/financeiro/lancamentos",
                json={
                    "tipo": "DESPESA",
                    "categoria_dre": "CUSTO_DIRETO_MAO_OBRA",
                    "descricao": "Folha encarregado",
                    "competencia": "2026-12",
                    "status": "PREVISTO",
                    "valor": "4500.00",
                    "contrato_id": str(contrato_id),
                },
            )
            assert criado.status_code == 201
            lanc_id = criado.json()["id"]

            # Marcar como PAGO via PUT
            atualizado = cliente.put(
                f"/empreendimentos/{emp_id}/financeiro/lancamentos/{lanc_id}",
                json={
                    "status": "PAGO",
                    "data_pagamento": "2026-12-03",
                },
            )
            assert atualizado.status_code == 200
            assert atualizado.json()["status"] == "PAGO"
            assert atualizado.json()["data_pagamento"] == "2026-12-03"

            lista_caixa = cliente.get(
                f"/empreendimentos/{emp_id}/financeiro/lancamentos?regime=caixa&competencia=2026-12"
            ).json()
            assert len(lista_caixa) == 1
            assert lista_caixa[0]["id"] == lanc_id

            deletado = cliente.delete(
                f"/empreendimentos/{emp_id}/financeiro/lancamentos/{lanc_id}"
            )
            assert deletado.status_code == 204
            assert (
                cliente.get(f"/empreendimentos/{emp_id}/financeiro/lancamentos").json() == []
            )
    finally:
        app.dependency_overrides.clear()
        asyncio.run(engine.dispose())


def test_dre_e_evolucao_filtram_por_contrato_id(tmp_path):
    engine, factory, emp_id, contrato_a_id, _item_id, fornecer_sessao = _criar_cliente_teste(
        tmp_path, "fin_contrato_filtro.db"
    )

    async def semear():
        async with factory() as session:
            contratante = await session.scalar(
                select(Empresa.id).where(Empresa.type == "contratante")
            )
            contratada = await session.scalar(
                select(Empresa.id).where(Empresa.type == "contratada")
            )
            contrato_b_id = uuid.uuid4()
            session.add(
                Contrato(
                    id=contrato_b_id,
                    empreendimento_id=emp_id,
                    contratante_id=contratante,
                    contratado_id=contratada,
                    descricao="Contrato B",
                    objeto="Acabamentos B",
                    valor_total=Decimal("200000.00"),
                    bdi_padrao=Decimal("0.00"),
                    status="ativo",
                )
            )
            await session.flush()
            session.add(
                BoletimMedicao(
                    id=uuid.uuid4(),
                    contrato_id=contrato_a_id,
                    numero_sequencial=1,
                    competencia="2026-10",
                    status="APROVADO",
                    valor_bruto=Decimal("50000.00"),
                    valor_liquido=Decimal("47500.00"),
                )
            )
            session.add(
                BoletimMedicao(
                    id=uuid.uuid4(),
                    contrato_id=contrato_b_id,
                    numero_sequencial=1,
                    competencia="2026-11",
                    status="APROVADO",
                    valor_bruto=Decimal("20000.00"),
                    valor_liquido=Decimal("19000.00"),
                )
            )
            await session.commit()
            return contrato_b_id

    contrato_b_id = asyncio.run(semear())
    app.dependency_overrides[get_db] = fornecer_sessao
    app.dependency_overrides[get_usuario_autenticado] = lambda: SimpleNamespace(
        id=1, ativo=True, papel="ADMIN"
    )

    try:
        with TestClient(app) as cliente:
            r_lanc = cliente.post(
                f"/empreendimentos/{emp_id}/financeiro/lancamentos",
                json={
                    "tipo": "DESPESA",
                    "categoria_dre": "CUSTO_DIRETO_MATERIAL",
                    "descricao": "Aço Contrato A",
                    "competencia": "2026-10",
                    "status": "PAGO",
                    "data_pagamento": "2026-10-15",
                    "valor": "10000.00",
                    "contrato_id": str(contrato_a_id),
                },
            )
            assert r_lanc.status_code == 201

            dre_global = cliente.get(f"/empreendimentos/{emp_id}/financeiro/dre").json()
            assert dre_global["kpis"]["custo_total"] == "76500.00"

            dre_a = cliente.get(
                f"/empreendimentos/{emp_id}/financeiro/dre?contrato_id={contrato_a_id}"
            ).json()
            assert dre_a["kpis"]["custo_total"] == "57500.00"

            dre_b = cliente.get(
                f"/empreendimentos/{emp_id}/financeiro/dre?contrato_id={contrato_b_id}"
            ).json()
            assert dre_b["kpis"]["custo_total"] == "19000.00"

            evo_a = cliente.get(
                f"/empreendimentos/{emp_id}/financeiro/evolucao-mensal?contrato_id={contrato_a_id}"
            ).json()
            assert len(evo_a) == 1
            assert evo_a[0]["competencia"] == "2026-10"
            assert evo_a[0]["saidas"] == "57500.00"
    finally:
        app.dependency_overrides.clear()
        asyncio.run(engine.dispose())
