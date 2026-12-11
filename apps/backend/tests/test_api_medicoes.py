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


def test_api_dossie_completo_boletim_medicao(tmp_path):
    import uuid
    from datetime import UTC, datetime
    from decimal import Decimal

    from backend.modulos.dominio.modelos import (
        Etapa,
        Evidencia,
        HistoricoProgressoMarco,
        LocalObra,
        Marco,
        ProgressoMarco,
        Taxonomia,
    )
    from backend.modulos.dominio.regras import ProgressStatus, TipoLocal
    from backend.modulos.evidencias.modulos import ItemProtocolo, ProtocoloEvidencia
    from backend.modulos.financeiro.models import LancamentoFinanceiro
    from backend.modulos.usuarios.modelos import Usuario

    engine = create_async_engine(f"sqlite+aiosqlite:///{tmp_path / 'api_dossie.db'}")

    @event.listens_for(engine.sync_engine, "connect")
    def ativar_chaves_estrangeiras(dbapi_connection, _):
        dbapi_connection.execute("PRAGMA foreign_keys=ON")

    factory = async_sessionmaker(engine, expire_on_commit=False)

    async def preparar():
        async with engine.begin() as connection:
            await connection.run_sync(Base.metadata.create_all)
        async with factory() as session:
            usuario = Usuario(
                cpf="52998224725",
                nome="Carlos",
                sobrenome="Silva",
                email="carlos@constructo.dev",
                senha="hash",
                telefone="63999990000",
                empreendimento="Residencial Dossiê",
                unidade="101",
                papel="ADMIN",
            )
            emp = Empreendimento(
                nome="Residencial Dossiê",
                endereco="Av. Central, 500",
                status="EM_ANDAMENTO",
                cidade_uf="Palmas, TO",
            )
            session.add_all([usuario, emp])
            await session.flush()

            local = LocalObra(
                empreendimento_id=emp.id,
                nome="Unidade 101",
                tipo=TipoLocal.UNIDADE,
                ordem=1,
            )
            tax = Taxonomia(empreendimento_id=emp.id, nome="Padrão")
            session.add_all([local, tax])
            await session.flush()

            etapa = Etapa(taxonomia_id=tax.id, nome="Estrutura", ordem=1)
            session.add(etapa)
            await session.flush()

            marco = Marco(etapa_id=etapa.id, nome="Laje concretada", ordem=1)
            session.add(marco)
            await session.flush()

            prot = ProtocoloEvidencia(
                marco_id=marco.id, nome="Checklist Laje", quantidade_minima=1
            )
            session.add(prot)
            await session.flush()

            item_prot = ItemProtocolo(
                protocolo_id=prot.id, nome="Foto panorâmica", obrigatorio=True, ordem=1
            )
            session.add(item_prot)
            await session.flush()

            agora = datetime.now(UTC)
            prog = ProgressoMarco(
                local_obra_id=local.id,
                marco_id=marco.id,
                status=ProgressStatus.CONCLUIDO.value,
                iniciado_em=agora,
                concluido_em=agora,
            )
            session.add(prog)
            await session.flush()

            session.add(
                HistoricoProgressoMarco(
                    progresso_marco_id=prog.id,
                    status_anterior="EM_ANDAMENTO",
                    status_novo="CONCLUIDO",
                    alterado_por=usuario.id,
                    observacao="Laje liberada.",
                )
            )
            session.add(
                Evidencia(
                    progresso_marco_id=prog.id,
                    local_obra_id=local.id,
                    marco_id=marco.id,
                    item_protocolo_id=item_prot.id,
                    arquivo_url="/uploads/laje-101.jpg",
                    descricao_tecnica="Concretagem finalizada.",
                    capturado_em=datetime(2026, 12, 10, 14, 0, tzinfo=UTC),
                    capturado_por=usuario.id,
                )
            )
            await session.commit()
            return emp.id, etapa.id

    empreendimento_id, etapa_id = asyncio.run(preparar())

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
                    "razao_social": "Alpha Incorporadora Ltda",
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
                    "descricao": "Execução estrutural",
                    "objeto": "Estrutura Torre A",
                    "valor_total": "10000.00",
                    "bdi_padrao": "20.00",
                    "data_inicio": "2026-12-01T00:00:00Z",
                },
            )
            contrato_id = contrato.json()["id"]

            item = cliente.post(
                f"/contratos/{contrato_id}/itens/",
                json={
                    "etapa_id": etapa_id,
                    "descricao": "Concreto usinado fck 30 MPa",
                    "unidade": "m3",
                    "quantidade": "50.0000",
                    "preco_unitario_sem_bdi": "500.00",
                    "bdi_percentual": "20.00",
                },
            )
            item_id = item.json()["id"]

            aditivo = cliente.post(
                f"/contratos/{contrato_id}/itens/{item_id}/aditivos",
                json={
                    "numero_termo": "TA-01/2026",
                    "delta_quantidade": "10.0000",
                    "justificativa": "Ampliação do reservatório superior.",
                },
            )
            assert aditivo.status_code == 201

            # Vincula um lançamento financeiro no mesmo contrato
            async def inserir_lancamento():
                async with factory() as s:
                    s.add(
                        LancamentoFinanceiro(
                            id=uuid.uuid4(),
                            empreendimento_id=empreendimento_id,
                            tipo="DESPESA",
                            categoria_dre="CUSTO_DIRETO_MATERIAL",
                            descricao="Cimento e aço",
                            competencia="2026-12",
                            status="PAGO",
                            valor=Decimal("4500.00"),
                            contrato_id=uuid.UUID(contrato_id),
                        )
                    )
                    await s.commit()

            asyncio.run(inserir_lancamento())

            bm = cliente.post(
                f"/contratos/{contrato_id}/medicoes/",
                json={
                    "competencia": "2026-12",
                    "percentual_retencao": "5.00",
                    "percentual_reajuste": "0.00",
                },
            )
            bm_id = bm.json()["id"]

            cliente.put(
                f"/contratos/{contrato_id}/medicoes/{bm_id}/itens",
                json={
                    "itens": [
                        {
                            "item_contratual_id": item_id,
                            "quantidade_medida": "20.0000",
                            "valor_glosa_item": "0.00",
                        }
                    ]
                },
            )
            cliente.post(f"/contratos/{contrato_id}/medicoes/{bm_id}/enviar-analise")

            dossie_resp = cliente.get(f"/contratos/{contrato_id}/medicoes/{bm_id}/dossie")
            assert dossie_resp.status_code == 200, dossie_resp.text
            dossie = dossie_resp.json()

            assert dossie["empreendimento"]["nome"] == "Residencial Dossiê"
            assert dossie["contrato"]["contratado"]["razao_social"] == "Beta Engenharia Ltda"
            assert dossie["itens"][0]["etapa_nome"] == "Estrutura"
            assert dossie["itens"][0]["quantidade_contratada"] == "60.0000"
            assert dossie["aditivos"][0]["numero_termo"] == "TA-01/2026"
            assert len(dossie["evidencias"]) == 1
            assert dossie["evidencias"][0]["na_competencia"] is True
            assert dossie["protocolos_conformidade"][0]["atendido"] is True
            assert len(dossie["macroetapas_lastro"]) == 1
            assert len(dossie["lancamentos_financeiros"]) == 1
            assert len(dossie["historico_eventos"]) >= 2
            assert dossie["analise_auditoria"]["status_geral"] == "APTO"
    finally:
        app.dependency_overrides.clear()
        asyncio.run(engine.dispose())


def test_api_dossie_auditoria_casos_de_borda(tmp_path):
    import uuid
    from datetime import UTC, datetime
    from decimal import Decimal

    from backend.modulos.dominio.modelos import (
        Etapa,
        Evidencia,
        LocalObra,
        Marco,
        ProgressoMarco,
        Taxonomia,
    )
    from backend.modulos.dominio.regras import ProgressStatus, TipoLocal
    from backend.modulos.financeiro.models import LancamentoFinanceiro
    from backend.modulos.usuarios.modelos import Usuario

    db_file = tmp_path / "medicoes_dossie_borda.db"
    engine = create_async_engine(f"sqlite+aiosqlite:///{db_file}")
    factory = async_sessionmaker(engine, expire_on_commit=False)

    async def preparar():
        async with engine.begin() as conn:
            await conn.run_sync(Base.metadata.create_all)

        async with factory() as session:
            usuario = Usuario(
                cpf="93541134780",
                nome="Marina",
                sobrenome="Fiscal",
                email="marina@constructo.dev",
                senha="hash",
                telefone="63999991111",
                empreendimento="Parque Borda",
                unidade="201",
                papel="ADMIN",
            )
            emp = Empreendimento(
                nome="Parque Borda",
                endereco="Rua das Flores, 10",
                status="EM_ANDAMENTO",
                cidade_uf="Palmas, TO",
            )
            session.add_all([usuario, emp])
            await session.flush()

            local = LocalObra(
                empreendimento_id=emp.id,
                nome="Torre Única",
                tipo=TipoLocal.TORRE,
                ordem=1,
            )
            tax = Taxonomia(empreendimento_id=emp.id, nome="Geral")
            session.add_all([local, tax])
            await session.flush()

            etapa_fundacao = Etapa(taxonomia_id=tax.id, nome="Fundação", ordem=1)
            etapa_acab = Etapa(taxonomia_id=tax.id, nome="Acabamentos", ordem=2)
            session.add_all([etapa_fundacao, etapa_acab])
            await session.flush()

            marco_fund = Marco(etapa_id=etapa_fundacao.id, nome="Estacas cravadas", ordem=1)
            marco_acab = Marco(etapa_id=etapa_acab.id, nome="Pintura fachada", ordem=1)
            session.add_all([marco_fund, marco_acab])
            await session.flush()

            agora = datetime.now(UTC)
            prog_fund = ProgressoMarco(
                local_obra_id=local.id,
                marco_id=marco_fund.id,
                status=ProgressStatus.CONCLUIDO.value,
                iniciado_em=agora,
                concluido_em=agora,
            )
            session.add(prog_fund)
            await session.flush()

            # Foto existente APENAS em Fundação (não deve aparecer em contrato de Acabamentos)
            session.add(
                Evidencia(
                    progresso_marco_id=prog_fund.id,
                    local_obra_id=local.id,
                    marco_id=marco_fund.id,
                    arquivo_url="/uploads/fundacao.jpg",
                    descricao_tecnica="Foto de fundação antiga.",
                    capturado_em=datetime(2026, 12, 5, 10, 0, tzinfo=UTC),
                    capturado_por=usuario.id,
                )
            )
            # Lançamento geral da obra sem vínculo contratual (não deve vazar para conciliação do contrato)
            session.add(
                LancamentoFinanceiro(
                    id=uuid.uuid4(),
                    empreendimento_id=emp.id,
                    tipo="RECEITA",
                    categoria_dre="RECEITA_BRUTA",
                    descricao="Repasse bancário venda unidade 201",
                    competencia="2026-12",
                    status="PAGO",
                    valor=Decimal("320000.00"),
                    contrato_id=None,
                )
            )
            await session.commit()
            return emp.id, etapa_acab.id, marco_acab.id, local.id, usuario.id

    emp_id, etapa_acab_id, marco_acab_id, local_id, usuario_id = asyncio.run(preparar())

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
        id=usuario_id, ativo=True, papel="ADMIN"
    )

    try:
        with TestClient(app) as cliente:
            c1 = cliente.post(
                "/empresas/?tipo=contratante",
                json={
                    "nome_fantasia": "SPE Borda",
                    "razao_social": "SPE Borda Ltda",
                    "cnpj": "11.222.333/0001-81",
                    "email": "spe@constructo.com",
                    "telefone": "63999990001",
                },
            )
            c2 = cliente.post(
                "/empresas/?tipo=contratada",
                json={
                    "nome_fantasia": "Acabamentos Sul",
                    "razao_social": "Acabamentos Sul S.A.",
                    "cnpj": "44.555.666/0001-99",
                    "email": "acab@constructo.com",
                    "telefone": "63999990002",
                },
            )
            contrato = cliente.post(
                "/contratos/",
                json={
                    "empreendimento_id": emp_id,
                    "contratante_id": c1.json()["id"],
                    "contratado_id": c2.json()["id"],
                    "descricao": "Execução de pintura e acabamentos",
                    "objeto": "Acabamentos Torre Única",
                    "valor_total": "10000.00",
                    "bdi_padrao": "20.00",
                    "data_inicio": "2026-12-01T00:00:00Z",
                },
            )
            contrato_id = contrato.json()["id"]

            item = cliente.post(
                f"/contratos/{contrato_id}/itens/",
                json={
                    "etapa_id": etapa_acab_id,
                    "descricao": "Textura acrílica fachada",
                    "unidade": "m2",
                    "quantidade": "100.0000",
                    "preco_unitario_sem_bdi": "100.00",
                    "bdi_percentual": "20.00",
                },
            )
            item_id = item.json()["id"]

            cliente.post(
                f"/contratos/{contrato_id}/itens/{item_id}/aditivos",
                json={
                    "numero_termo": "TA-01",
                    "delta_quantidade": "20.0000",
                    "justificativa": "Inclusão de platibanda.",
                },
            )

            bm = cliente.post(
                f"/contratos/{contrato_id}/medicoes/",
                json={
                    "competencia": "2026-12",
                    "percentual_retencao": "5.00",
                    "percentual_reajuste": "0.00",
                },
            )
            bm_id = bm.json()["id"]

            # 1) Medição zerada (rascunho sem itens) -> auditoria BLOQUEANTE
            dossie_vazio = cliente.get(f"/contratos/{contrato_id}/medicoes/{bm_id}/dossie").json()
            assert dossie_vazio["analise_auditoria"]["status_geral"] == "PENDENTE_DE_REVISAO"

            # 2) Lançando quantidade em Acabamentos SEM avanço físico e SEM foto em Acabamentos
            cliente.put(
                f"/contratos/{contrato_id}/medicoes/{bm_id}/itens",
                json={
                    "itens": [
                        {
                            "item_contratual_id": item_id,
                            "quantidade_medida": "50.0000",
                            "valor_glosa_item": "0.00",
                        }
                    ]
                },
            )
            dossie_div = cliente.get(f"/contratos/{contrato_id}/medicoes/{bm_id}/dossie").json()
            assert dossie_div["evidencias"] == []
            assert "capa_url" in dossie_div["empreendimento"]
            assert len(dossie_div["evidencias_obra_galeria"]) == 1
            assert dossie_div["evidencias_obra_galeria"][0]["arquivo_url"] == "/uploads/fundacao.jpg"
            assert dossie_div["evidencias_obra_galeria"][0]["pertence_escopo_contrato"] is False
            assert dossie_div["analise_auditoria"]["evidencias_fora_escopo_count"] == 1
            assert "fora do escopo). " in dossie_div["analise_auditoria"]["lastro_fisico_texto"]
            assert dossie_div["lancamentos_financeiros"] == []
            assert dossie_div["macroetapas_lastro"][0]["divergencia_fisico_financeira"] is True
            assert dossie_div["analise_auditoria"]["protocolos_aplicaveis_status"] == "NAO_APLICAVEL"
            assert dossie_div["analise_auditoria"]["status_geral"] == "PENDENTE_DE_REVISAO"
            assert Decimal(dossie_div["aditivos"][0]["impacto_financeiro"]) > 0
            assert Decimal(dossie_div["itens"][0]["saldo_restante_valor"]) > 0

            # 3) Inserindo lastro físico concluído e foto anterior ao início do contrato -> BLOQUEANTE cronológico
            async def inserir_campo_antigo():
                async with factory() as s:
                    agora_acab = datetime.now(UTC)
                    prog_acab = ProgressoMarco(
                        local_obra_id=local_id,
                        marco_id=marco_acab_id,
                        status=ProgressStatus.CONCLUIDO.value,
                        iniciado_em=agora_acab,
                        concluido_em=agora_acab,
                    )
                    s.add(prog_acab)
                    await s.flush()
                    s.add(
                        Evidencia(
                            progresso_marco_id=prog_acab.id,
                            local_obra_id=local_id,
                            marco_id=marco_acab_id,
                            arquivo_url="/uploads/acab-antigo.jpg",
                            descricao_tecnica="Registro anterior ao contrato.",
                            capturado_em=datetime(2025, 1, 10, 10, 0, tzinfo=UTC),
                            capturado_por=usuario_id,
                        )
                    )
                    await s.commit()

            asyncio.run(inserir_campo_antigo())
            dossie_crono = cliente.get(f"/contratos/{contrato_id}/medicoes/{bm_id}/dossie").json()
            assert dossie_crono["evidencias"][0]["anterior_ao_contrato"] is True
            assert dossie_crono["analise_auditoria"]["status_geral"] == "PENDENTE_DE_REVISAO"
            codigos_bloqueantes = {
                v["codigo"]
                for v in dossie_crono["analise_auditoria"]["verificacoes"]
                if v["severidade"] == "BLOQUEANTE"
            }
            assert "COERENCIA_CRONOLOGICA" in codigos_bloqueantes

            # 4) Evidência registrada em subetapa filha de Acabamentos deve entrar automaticamente no escopo
            async def inserir_evidencia_subetapa():
                async with factory() as s:
                    etapa_pai = await s.get(Etapa, etapa_acab_id)
                    assert etapa_pai is not None
                    subetapa = Etapa(
                        taxonomia_id=etapa_pai.taxonomia_id,
                        parent_id=etapa_acab_id,
                        nome="Pintura Interna",
                        ordem=1,
                    )
                    s.add(subetapa)
                    await s.flush()
                    marco_sub = Marco(
                        etapa_id=subetapa.id,
                        nome="Demão final sala",
                        ordem=1,
                    )
                    s.add(marco_sub)
                    await s.flush()
                    agora_sub = datetime.now(UTC)
                    prog_sub = ProgressoMarco(
                        local_obra_id=local_id,
                        marco_id=marco_sub.id,
                        status=ProgressStatus.CONCLUIDO.value,
                        iniciado_em=agora_sub,
                        concluido_em=agora_sub,
                    )
                    s.add(prog_sub)
                    await s.flush()
                    s.add(
                        Evidencia(
                            progresso_marco_id=prog_sub.id,
                            local_obra_id=local_id,
                            marco_id=marco_sub.id,
                            arquivo_url="/uploads/acab-subetapa.jpg",
                            descricao_tecnica="Foto em subetapa filha de Acabamentos.",
                            capturado_em=agora_sub,
                            capturado_por=usuario_id,
                        )
                    )
                    await s.commit()

            asyncio.run(inserir_evidencia_subetapa())
            dossie_sub = cliente.get(f"/contratos/{contrato_id}/medicoes/{bm_id}/dossie").json()
            urls_escopo = {ev["arquivo_url"] for ev in dossie_sub["evidencias"]}
            assert "/uploads/acab-subetapa.jpg" in urls_escopo
            assert "/uploads/fundacao.jpg" not in urls_escopo
    finally:
        app.dependency_overrides.clear()
        asyncio.run(engine.dispose())


def test_alinhamento_glosa_unidades_e_fuso_entre_progresso_e_dossie(tmp_path):
    import uuid
    from datetime import UTC, datetime, timedelta, timezone
    from decimal import Decimal

    from backend.modulos.contracts.dossie_repository import DossieMedicaoRepo, _normalizar_data
    from backend.modulos.contracts.medicoes_repository import MedicoesRepo
    from backend.modulos.contracts.models import Contrato, Empresa, ItemContratual
    from backend.modulos.contracts.schema.medicoes_schema import (
        BoletimMedicao_Create_Schema,
        BoletimMedicao_ItensUpdate_Schema,
        ItemBoletimMedicao_Input_Schema,
    )
    from backend.modulos.dominio.modelos import (
        Etapa,
        Evidencia,
        LocalObra,
        Marco,
        ProgressoMarco,
        Taxonomia,
    )
    from backend.modulos.dominio.regras import ProgressStatus, TipoLocal
    from backend.modulos.dominio.servicos import resumir_progresso_empreendimento
    from backend.modulos.usuarios.modelos import Usuario

    engine = create_async_engine(f"sqlite+aiosqlite:///{tmp_path / 'alinhamento.db'}")
    factory = async_sessionmaker(engine, expire_on_commit=False)

    async def executar():
        async with engine.begin() as conn:
            await conn.run_sync(Base.metadata.create_all)

        async with factory() as session:
            user = Usuario(
                cpf="52998224725",
                nome="Eng",
                sobrenome="Teste",
                email="eng@constructo.dev",
                senha="hash",
                telefone="63999990000",
                empreendimento="Obra Alinhada",
                unidade="101",
                papel="ADMIN",
            )
            emp = Empreendimento(nome="Obra Alinhada", endereco="Palmas - TO", status="EM_ANDAMENTO")
            contratante = Empresa(
                id=uuid.uuid4(),
                razao_social="Alpha Ltda",
                nome_fantasia="Alpha",
                cnpj="12345678000199",
                email="alpha@constructo.dev",
                telefone="63999990001",
                type="contratante",
            )
            contratada = Empresa(
                id=uuid.uuid4(),
                razao_social="Beta Ltda",
                nome_fantasia="Beta",
                cnpj="98765432000110",
                email="beta@constructo.dev",
                telefone="63999990002",
                type="contratada",
            )
            session.add_all([user, emp, contratante, contratada])
            await session.flush()

            u1 = LocalObra(empreendimento_id=emp.id, nome="Unidade 101", tipo=TipoLocal.UNIDADE, ordem=1)
            u2 = LocalObra(empreendimento_id=emp.id, nome="Unidade 102", tipo=TipoLocal.UNIDADE, ordem=2)
            tax = Taxonomia(empreendimento_id=emp.id, nome="Geral")
            session.add_all([u1, u2, tax])
            await session.flush()

            etapa = Etapa(taxonomia_id=tax.id, nome="Estrutura", ordem=1)
            session.add(etapa)
            await session.flush()

            marco = Marco(etapa_id=etapa.id, nome="Laje", ordem=1)
            session.add(marco)
            await session.flush()

            agora = datetime.now(UTC)
            # Apenas u1 concluída dentre 2 unidades -> deve refletir 50% tanto no Painel quanto no Dossiê
            prog_u1 = ProgressoMarco(
                local_obra_id=u1.id,
                marco_id=marco.id,
                status=ProgressStatus.CONCLUIDO.value,
                iniciado_em=agora,
                concluido_em=agora,
            )
            session.add(prog_u1)
            await session.flush()

            # Captura em 30/11 22:00 (-03:00) -> 01/12 01:00 UTC (pertence à competência 2026-12 em UTC)
            brt = timezone(timedelta(hours=-3))
            captura_utc = datetime(2026, 11, 30, 22, 0, tzinfo=brt).astimezone(UTC)
            session.add(
                Evidencia(
                    progresso_marco_id=prog_u1.id,
                    local_obra_id=u1.id,
                    marco_id=marco.id,
                    arquivo_url="/uploads/laje-virada.jpg",
                    capturado_em=captura_utc,
                    capturado_por=user.id,
                )
            )

            contrato = Contrato(
                id=uuid.uuid4(),
                empreendimento_id=emp.id,
                contratante_id=contratante.id,
                contratado_id=contratada.id,
                descricao="Estrutura",
                objeto="Estrutura",
                valor_total=Decimal("1000.00"),
                bdi_padrao=Decimal("0.00"),
                iniciado_em=datetime(2026, 11, 1, tzinfo=UTC),
            )
            session.add(contrato)
            await session.flush()

            item = ItemContratual(
                id=uuid.uuid4(),
                contrato_id=contrato.id,
                etapa_id=etapa.id,
                descricao="Concreto",
                unidade="m3",
                quantidade=Decimal("10.0000"),
                preco_unitario_sem_bdi=Decimal("100.00"),
                bdi_percentual=Decimal("0.00"),
                valor_unitario=Decimal("100.00"),
                valor_total=Decimal("1000.00"),
            )
            session.add(item)
            await session.flush()

            med_repo = MedicoesRepo()
            bm = await med_repo.criar_boletim(
                session, contrato.id, BoletimMedicao_Create_Schema(competencia="2026-12")
            )
            bm = await med_repo.registrar_itens(
                session,
                contrato.id,
                bm.id,
                BoletimMedicao_ItensUpdate_Schema(
                    itens=[
                        ItemBoletimMedicao_Input_Schema(
                            item_contratual_id=item.id,
                            quantidade_medida=Decimal("5.0000"),
                            valor_glosa_item=Decimal("100.00"),
                        )
                    ]
                ),
            )
            await med_repo.enviar_analise(session, contrato.id, bm.id)
            await med_repo.aprovar_boletim(session, contrato.id, bm.id)
            await session.commit()

            progresso = await resumir_progresso_empreendimento(session, emp.id, contrato_id=contrato.id)
            dossie = await DossieMedicaoRepo().montar_dossie(session, contrato.id, bm.id)

            # Glosa de R$ 100 sobre bruto de R$ 500 -> valor medido único = R$ 400 em Painel e Dossiê
            assert progresso["valor_medido"] == Decimal("400.00")
            assert progresso["macroetapas"][0]["valor_medido"] == Decimal("400.00")
            assert dossie.contrato.valor_medido_acumulado == Decimal("400.00")
            assert dossie.macroetapas_lastro[0].valor_medido_atual_etapa == Decimal("400.00")

            # Avanço físico alinhado (1 de 2 unidades = 50%) e competência normalizada para UTC
            assert dossie.macroetapas_lastro[0].percentual_fisico_etapa == Decimal("50.00")
            assert dossie.macroetapas_lastro[0].marcos[0].total_locais == 2
            assert dossie.evidencias[0].na_competencia is True
            assert _normalizar_data(datetime(2026, 11, 30, 22, 0, tzinfo=brt)).strftime("%Y-%m") == "2026-12"

    try:
        asyncio.run(executar())
    finally:
        asyncio.run(engine.dispose())
