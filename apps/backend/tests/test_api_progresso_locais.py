from types import SimpleNamespace

import pytest
from fastapi.testclient import TestClient

from backend.banco_de_dados.connections.database_postgres import get_db
from backend.main import app
from backend.modulos.dominio import rotas
from backend.modulos.usuarios.rotas import get_usuario_autenticado


@pytest.fixture
def cliente(monkeypatch):
    session = SimpleNamespace()

    async def get(_classe, identificador):
        local = getattr(session, "local", None)
        return local if local is not None and local.id == identificador else None

    async def fornecer_sessao():
        yield session

    async def permitir(*_args):
        return True

    session.get = get
    app.dependency_overrides[get_db] = fornecer_sessao
    app.dependency_overrides[get_usuario_autenticado] = lambda: SimpleNamespace(
        id=7, ativo=True, papel="ADMIN"
    )
    monkeypatch.setattr(rotas, "pode_gerir", permitir)
    try:
        with TestClient(app) as test_client:
            yield test_client, session
    finally:
        app.dependency_overrides.clear()


@pytest.mark.parametrize("tipo", ["UNIDADE", "PAVIMENTO", "TORRE", "BLOCO"])
def test_consulta_progresso_de_cada_tipo(cliente, monkeypatch, tipo):
    test_client, session = cliente
    session.local = SimpleNamespace(id=42, empreendimento_id=9, nome="Local", tipo=tipo)

    async def calcular(*_args):
        return {
            "percentual": 68, "total_marcos": 25, "concluidos": 17,
            "em_andamento": 3, "nao_iniciados": 5, "quantidade_pavimentos": 1,
            "quantidade_unidades": 4, "progresso_por_etapa": [{
                "etapa_id": 1, "nome": "Estrutura", "total_marcos": 10,
                "concluidos": 10, "em_andamento": 0, "nao_iniciados": 0,
                "percentual": 100,
            }],
        }

    monkeypatch.setattr(rotas, "calcular_progresso_local", calcular)
    resposta = test_client.get("/api/admin/locais/42/progresso")

    assert resposta.status_code == 200
    assert resposta.json()["local"] == {"id": 42, "nome": "Local", "tipo": tipo}
    assert resposta.json()["progresso"] == 68
    assert resposta.json()["total_marcos"] == 25
    assert resposta.json()["progresso_por_etapa"][0]["percentual"] == 100


def test_retorna_404_e_impede_gestor_sem_acesso(cliente, monkeypatch):
    test_client, session = cliente
    assert test_client.get("/api/admin/locais/999/progresso").status_code == 404
    session.local = SimpleNamespace(
        id=42, empreendimento_id=9, nome="Unidade 704", tipo="UNIDADE"
    )

    async def negar(*_args):
        return False

    monkeypatch.setattr(rotas, "pode_gerir", negar)
    app.dependency_overrides[get_usuario_autenticado] = lambda: SimpleNamespace(
        id=8, ativo=True, papel="GESTOR"
    )
    resposta = test_client.get("/api/admin/locais/42/progresso")

    assert resposta.status_code == 403
    assert resposta.json() == {"detail": "Acesso negado ao empreendimento"}


def test_listar_marcos_progresso_unidade_e_atualizar_progresso_global(tmp_path):
    import asyncio

    from sqlalchemy import event
    from sqlalchemy.ext.asyncio import async_sessionmaker, create_async_engine

    from backend.banco_de_dados.connections.database_postgres import Base
    from backend.banco_de_dados.registro_modelos import registrar_modelos
    from backend.modulos.dominio.modelos import (
        Empreendimento,
        Etapa,
        LocalObra,
        Marco,
        Taxonomia,
    )
    from backend.modulos.dominio.regras import TipoLocal
    from backend.modulos.usuarios.modelos import Usuario

    registrar_modelos()
    engine = create_async_engine(f"sqlite+aiosqlite:///{tmp_path / 'marcos_unidade.db'}")

    @event.listens_for(engine.sync_engine, "connect")
    def ativar_fk(dbapi_connection, _):
        dbapi_connection.execute("PRAGMA foreign_keys=ON")

    factory = async_sessionmaker(engine, expire_on_commit=False)

    async def preparar():
        async with engine.begin() as conn:
            await conn.run_sync(Base.metadata.create_all)
        async with factory() as s:
            s.add(
                Usuario(
                    id=1,
                    cpf="11122233344",
                    nome="Admin",
                    sobrenome="Teste",
                    email="admin@teste.dev",
                    senha="hash",
                    telefone="63999990000",
                    empreendimento="Obra Teste",
                    unidade="101",
                    ativo=True,
                    papel="ADMIN",
                )
            )
            emp = Empreendimento(nome="Obra Teste", endereco="Rua 1", status="EM_ANDAMENTO")
            s.add(emp)
            await s.flush()
            torre = LocalObra(empreendimento_id=emp.id, nome="Torre A", tipo=TipoLocal.TORRE, ordem=1)
            s.add(torre)
            await s.flush()
            pav = LocalObra(empreendimento_id=emp.id, parent_id=torre.id, nome="1o Pav", tipo=TipoLocal.PAVIMENTO, ordem=1)
            s.add(pav)
            await s.flush()
            unidade = LocalObra(empreendimento_id=emp.id, parent_id=pav.id, nome="Unidade 101", tipo=TipoLocal.UNIDADE, ordem=1)
            s.add(unidade)
            tax = Taxonomia(empreendimento_id=emp.id, nome="Padrao")
            s.add(tax)
            await s.flush()
            etapa = Etapa(taxonomia_id=tax.id, nome="Estrutura", ordem=1)
            s.add(etapa)
            await s.flush()
            m1 = Marco(etapa_id=etapa.id, nome="Fundacao", ordem=1)
            m2 = Marco(etapa_id=etapa.id, nome="Alvenaria", ordem=2)
            s.add_all([m1, m2])
            await s.commit()
            return emp.id, unidade.id, m1.id, m2.id

    emp_id, unidade_id, m1_id, _m2_id = asyncio.run(preparar())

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
        with TestClient(app) as tc:
            marcos_resp = tc.get(
                f"/empreendimentos/{emp_id}/locais/{unidade_id}/marcos-progresso"
            )
            assert marcos_resp.status_code == 200
            dados = marcos_resp.json()
            assert len(dados) == 2
            assert all(item["status"] == "NAO_INICIADO" for item in dados)

            criado = tc.post(
                f"/empreendimentos/{emp_id}/progressos",
                json={"local_obra_id": unidade_id, "marco_id": m1_id},
            )
            assert criado.status_code == 201
            prog_id = criado.json()["id"]

            iniciado = tc.post(f"/empreendimentos/{emp_id}/progressos/{prog_id}/iniciar")
            assert iniciado.status_code == 200
            assert iniciado.json()["status"] == "EM_ANDAMENTO"

            concluido = tc.post(f"/empreendimentos/{emp_id}/progressos/{prog_id}/concluir")
            assert concluido.status_code == 200
            assert concluido.json()["status"] == "CONCLUIDO"

            resumo = tc.get(f"/empreendimentos/{emp_id}/progresso").json()
            assert resumo["percentual"] == 50
            assert resumo["percentual_fisico"] == "50.00"
            assert resumo["concluidos"] == 1
    finally:
        app.dependency_overrides.clear()
        asyncio.run(engine.dispose())


def test_progresso_empreendimento_filtra_por_contrato_id(tmp_path):
    import asyncio
    import uuid
    from datetime import UTC, datetime
    from decimal import Decimal

    from sqlalchemy import event
    from sqlalchemy.ext.asyncio import async_sessionmaker, create_async_engine

    from backend.modulos.contracts.models import (
        BoletimMedicao,
        Contrato,
        Empresa,
        ItemBoletimMedicao,
        ItemContratual,
    )
    from backend.modulos.contracts.schema.empresas_schema import TipoEmpresaEnum
    from backend.modulos.dominio.modelos import (
        Base,
        Empreendimento,
        Etapa,
        LocalObra,
        Marco,
        ProgressoMarco,
        Taxonomia,
    )
    from backend.modulos.dominio.regras import ProgressStatus, TipoLocal

    db_file = tmp_path / "progresso_contrato_test.db"
    engine = create_async_engine(f"sqlite+aiosqlite:///{db_file}")

    @event.listens_for(engine.sync_engine, "connect")
    def ativar_fk(dbapi_conn, _conn_record):
        cur = dbapi_conn.cursor()
        cur.execute("PRAGMA foreign_keys=ON")
        cur.close()

    factory = async_sessionmaker(engine, expire_on_commit=False)

    async def preparar():
        async with engine.begin() as conn:
            await conn.run_sync(Base.metadata.create_all)
        async with factory() as s:
            emp = Empreendimento(nome="Obra Filtro Contrato", status="EM_ANDAMENTO")
            s.add(emp)
            await s.flush()
            torre = LocalObra(empreendimento_id=emp.id, nome="Torre A", tipo=TipoLocal.TORRE, ordem=1)
            s.add(torre)
            await s.flush()
            pav = LocalObra(empreendimento_id=emp.id, parent_id=torre.id, nome="1º Pav", tipo=TipoLocal.PAVIMENTO, ordem=1)
            s.add(pav)
            await s.flush()
            unidade = LocalObra(empreendimento_id=emp.id, parent_id=pav.id, nome="101", tipo=TipoLocal.UNIDADE, ordem=1)
            s.add(unidade)
            tax = Taxonomia(empreendimento_id=emp.id, nome="Padrao")
            s.add(tax)
            await s.flush()
            etapa_est = Etapa(taxonomia_id=tax.id, nome="Estrutura", ordem=1)
            etapa_acab = Etapa(taxonomia_id=tax.id, nome="Acabamentos", ordem=2)
            s.add_all([etapa_est, etapa_acab])
            await s.flush()
            m_est = Marco(etapa_id=etapa_est.id, nome="Concretagem", ordem=1)
            m_acab = Marco(etapa_id=etapa_acab.id, nome="Pintura", ordem=1)
            s.add_all([m_est, m_acab])
            await s.flush()
            agora = datetime.now(UTC)
            s.add(
                ProgressoMarco(
                    local_obra_id=unidade.id,
                    marco_id=m_est.id,
                    status=ProgressStatus.CONCLUIDO,
                    iniciado_em=agora,
                    concluido_em=agora,
                )
            )
            e1 = Empresa(
                id=uuid.uuid4(),
                type=TipoEmpresaEnum.CONTRATANTE,
                nome_fantasia="Inc Alpha",
                razao_social="Inc Alpha LTDA",
                cnpj="11222333000181",
                email="alpha@test.com",
                telefone="11999990001",
            )
            e2 = Empresa(
                id=uuid.uuid4(),
                type=TipoEmpresaEnum.CONTRATADA,
                nome_fantasia="Emp Beta",
                razao_social="Emp Beta LTDA",
                cnpj="44555666000199",
                email="beta@test.com",
                telefone="11999990002",
            )
            s.add_all([e1, e2])
            await s.flush()
            ctr_a = Contrato(
                id=uuid.uuid4(),
                empreendimento_id=emp.id,
                contratante_id=e1.id,
                contratado_id=e2.id,
                objeto="Contrato Estrutura",
                descricao="Estrutura",
                valor_total=Decimal("100000.00"),
                status="ativo",
            )
            ctr_b = Contrato(
                id=uuid.uuid4(),
                empreendimento_id=emp.id,
                contratante_id=e1.id,
                contratado_id=e2.id,
                objeto="Contrato Acabamentos",
                descricao="Acabamentos",
                valor_total=Decimal("200000.00"),
                status="ativo",
            )
            s.add_all([ctr_a, ctr_b])
            await s.flush()
            item_a = ItemContratual(
                id=uuid.uuid4(),
                contrato_id=ctr_a.id,
                etapa_id=etapa_est.id,
                descricao="Laje",
                unidade="m2",
                quantidade=Decimal("100.0000"),
                preco_unitario_sem_bdi=Decimal("1000.00"),
                bdi_percentual=Decimal("0.00"),
                valor_unitario=Decimal("1000.00"),
                valor_total=Decimal("100000.00"),
            )
            item_b = ItemContratual(
                id=uuid.uuid4(),
                contrato_id=ctr_b.id,
                etapa_id=etapa_acab.id,
                descricao="Pintura",
                unidade="m2",
                quantidade=Decimal("200.0000"),
                preco_unitario_sem_bdi=Decimal("1000.00"),
                bdi_percentual=Decimal("0.00"),
                valor_unitario=Decimal("1000.00"),
                valor_total=Decimal("200000.00"),
            )
            s.add_all([item_a, item_b])
            bm_a = BoletimMedicao(
                id=uuid.uuid4(),
                contrato_id=ctr_a.id,
                numero_sequencial=1,
                competencia="2026-10",
                status="APROVADO",
                percentual_retencao=Decimal("0.00"),
                percentual_reajuste=Decimal("0.00"),
                valor_bruto=Decimal("60000.00"),
                valor_glosa=Decimal("0.00"),
                valor_reajuste=Decimal("0.00"),
                valor_retencao=Decimal("0.00"),
                valor_liquido=Decimal("60000.00"),
            )
            s.add(bm_a)
            await s.flush()
            s.add(
                ItemBoletimMedicao(
                    id=uuid.uuid4(),
                    boletim_id=bm_a.id,
                    item_contratual_id=item_a.id,
                    quantidade_medida=Decimal("60.0000"),
                    valor_unitario_snapshot=Decimal("1000.00"),
                    bdi_snapshot=Decimal("0.00"),
                    valor_bruto_item=Decimal("60000.00"),
                    valor_glosa_item=Decimal("0.00"),
                )
            )
            await s.commit()
            return emp.id, ctr_a.id

    emp_id, ctr_a_id = asyncio.run(preparar())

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
        with TestClient(app) as tc:
            geral = tc.get(f"/empreendimentos/{emp_id}/progresso").json()
            assert geral["valor_contratado"] == "300000.00"
            assert geral["valor_medido"] == "60000.00"
            assert geral["percentual_fisico"] == "50.00"
            assert len(geral["macroetapas"]) == 2

            filtrado = tc.get(
                f"/empreendimentos/{emp_id}/progresso",
                params={"contrato_id": str(ctr_a_id)},
            ).json()
            assert filtrado["valor_contratado"] == "100000.00"
            assert filtrado["valor_medido"] == "60000.00"
            assert filtrado["percentual_fisico"] == "100.00"
            assert len(filtrado["macroetapas"]) == 1
            assert filtrado["macroetapas"][0]["nome"] == "Estrutura"
    finally:
        app.dependency_overrides.clear()
        asyncio.run(engine.dispose())
