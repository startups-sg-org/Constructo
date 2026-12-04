import asyncio
from decimal import Decimal

import pytest
from sqlalchemy import event
from sqlalchemy.ext.asyncio import async_sessionmaker, create_async_engine

from backend.banco_de_dados.connections.database_postgres import Base
from backend.modulos.contracts.medicoes_repository import (
    MedicaoError,
    MedicoesRepo,
    calcular_percentual_fisico,
    calcular_totais_boletim,
)
from backend.modulos.contracts.models import ItemBoletimMedicao
from backend.modulos.contracts.repository import (
    ContratosRepo,
    EmpresaRepo,
    ItensContratuaisRepo,
)
from backend.modulos.contracts.schema.contratos_schema import Contrato_FromRequest_Schema
from backend.modulos.contracts.schema.empresas_schema import (
    Empresa_FromRequest_Schema,
    TipoEmpresaEnum,
)
from backend.modulos.contracts.schema.itens_contratuais_schemas import (
    AditivoContratual_FromRequest_Schema,
    ItemContratual_FromRequest_Schema,
)
from backend.modulos.contracts.schema.medicoes_schema import (
    BoletimMedicao_Create_Schema,
    BoletimMedicao_ItensUpdate_Schema,
    ItemBoletimMedicao_Input_Schema,
)
from backend.modulos.dominio.modelos import Empreendimento


def _preparar_banco(tmp_path):
    engine = create_async_engine(f"sqlite+aiosqlite:///{tmp_path / 'engine.db'}")

    @event.listens_for(engine.sync_engine, "connect")
    def ativar_chaves_estrangeiras(dbapi_connection, _):
        dbapi_connection.execute("PRAGMA foreign_keys=ON")

    factory = async_sessionmaker(engine, expire_on_commit=False)

    async def criar_tabelas():
        async with engine.begin() as conn:
            await conn.run_sync(Base.metadata.create_all)

    asyncio.run(criar_tabelas())
    return engine, factory


async def _criar_contrato_base(session, *, quantidade="10.0000", preco="100.00", bdi="25.00"):
    emp = Empreendimento(nome="Obra Engine", endereco="Palmas", descricao="Teste")
    session.add(emp)
    await session.flush()

    emp_repo = EmpresaRepo()
    contratante = await emp_repo.create_empresa(
        session,
        Empresa_FromRequest_Schema(
            razao_social="Construtora A Ltda",
            nome_fantasia="Construtora A",
            email="a@constructo.com",
            telefone="63999990001",
            cnpj="12.345.678/0001-99",
        ),
        TipoEmpresaEnum.CONTRATANTE,
    )
    contratada = await emp_repo.create_empresa(
        session,
        Empresa_FromRequest_Schema(
            razao_social="Empreiteira B Ltda",
            nome_fantasia="Empreiteira B",
            email="b@constructo.com",
            telefone="63999990002",
            cnpj="98.765.432/0001-10",
        ),
        TipoEmpresaEnum.CONTRATADA,
    )

    contrato_repo = ContratosRepo()
    contrato = await contrato_repo.create_contrato(
        session,
        Contrato_FromRequest_Schema(
            empreendimento_id=emp.id,
            contratante_id=contratante.id,
            contratado_id=contratada.id,
            descricao="Execução estrutural",
            objeto="Estrutura",
            valor_total=Decimal("1000.00"),
            bdi_padrao=Decimal(bdi),
        ),
    )

    item_repo = ItensContratuaisRepo()
    item = await item_repo.create_item_contratual(
        session,
        contrato.id,
        ItemContratual_FromRequest_Schema(
            descricao="Concreto fck 30",
            unidade="m3",
            quantidade=Decimal(quantidade),
            preco_unitario_sem_bdi=Decimal(preco),
            bdi_percentual=Decimal(bdi),
        ),
    )
    return contrato, item, item_repo


def test_calculo_percentual_fisico_guarda_divisao_por_zero():
    assert calcular_percentual_fisico(Decimal(0), Decimal(0)) == Decimal("0.00")
    assert calcular_percentual_fisico(Decimal("3.3333"), Decimal("10.0000")) == Decimal("33.33")


def test_precisao_centavos_e_retencao_com_glosa():
    itens = [
        ItemBoletimMedicao(
            valor_bruto_item=Decimal("100.01"),
            valor_glosa_item=Decimal("0.00"),
        ),
        ItemBoletimMedicao(
            valor_bruto_item=Decimal("41.50"),
            valor_glosa_item=Decimal("1.50"),
        ),
    ]
    bruto, glosa, reajuste, retencao, liquido = calcular_totais_boletim(
        itens, Decimal("5.00"), Decimal("10.00")
    )
    assert bruto == Decimal("141.51")
    assert glosa == Decimal("1.50")
    # Base = 140.01; Reajuste 10% = 14.001 -> 14.00; Retenção 5% = 7.0005 -> 7.00
    assert reajuste == Decimal("14.00")
    assert retencao == Decimal("7.00")
    assert liquido == Decimal("147.01")


def test_motor_saldo_concorrencia_aditivo_snapshot_e_retencao(tmp_path):
    engine, factory = _preparar_banco(tmp_path)
    repo = MedicoesRepo()

    async def executar():
        async with factory() as session:
            contrato, item, item_repo = await _criar_contrato_base(session)

            # 1) Cria BM 1 com 5% de retenção
            bm1 = await repo.criar_boletim(
                session,
                contrato.id,
                BoletimMedicao_Create_Schema(
                    competencia="2026-11", percentual_retencao=Decimal("5.00")
                ),
            )
            assert bm1.numero_sequencial == 1

            # 2) Bloqueia criação de BM 2 enquanto BM 1 está em RASCUNHO
            with pytest.raises(MedicaoError) as exc_rascunho:
                await repo.criar_boletim(
                    session,
                    contrato.id,
                    BoletimMedicao_Create_Schema(competencia="2026-12"),
                )
            assert exc_rascunho.value.status_code == 409

            # 3) Bloqueia medição acima de 100% do saldo (10.0001 > 10.0000)
            with pytest.raises(MedicaoError) as exc_saldo:
                await repo.registrar_itens(
                    session,
                    contrato.id,
                    bm1.id,
                    BoletimMedicao_ItensUpdate_Schema(
                        itens=[
                            ItemBoletimMedicao_Input_Schema(
                                item_contratual_id=item.id,
                                quantidade_medida=Decimal("10.0001"),
                            )
                        ]
                    ),
                )
            assert exc_saldo.value.status_code == 422

            # 4) Mede 6.0000 m3 com glosa de 50.00 (valor unitário com BDI 25% = 125.00)
            # Bruto = 750.00, Glosa = 50.00, Base = 700.00, Retenção 5% = 35.00, Líquido = 665.00
            bm1 = await repo.registrar_itens(
                session,
                contrato.id,
                bm1.id,
                BoletimMedicao_ItensUpdate_Schema(
                    itens=[
                        ItemBoletimMedicao_Input_Schema(
                            item_contratual_id=item.id,
                            quantidade_medida=Decimal("6.0000"),
                            valor_glosa_item=Decimal("50.00"),
                        )
                    ]
                ),
            )
            assert bm1.valor_bruto == Decimal("750.00")
            assert bm1.valor_glosa == Decimal("50.00")
            assert bm1.valor_retencao == Decimal("35.00")
            assert bm1.valor_liquido == Decimal("665.00")

            # Envia para análise (ainda bloqueia BM 2)
            bm1 = await repo.enviar_analise(session, contrato.id, bm1.id)
            with pytest.raises(MedicaoError) as exc_analise:
                await repo.criar_boletim(
                    session,
                    contrato.id,
                    BoletimMedicao_Create_Schema(competencia="2026-12"),
                )
            assert exc_analise.value.status_code == 409

            # Aprova BM 1 e verifica que retenção/glosa não distorcem o saldo físico (restam 4.0000)
            bm1 = await repo.aprovar_boletim(session, contrato.id, bm1.id)
            detalhe1 = await repo.obter_detalhe_boletim(session, contrato.id, bm1.id)
            assert detalhe1.itens[0].saldo_restante == Decimal("4.0000")
            assert detalhe1.itens[0].percentual_fisico_acumulado == Decimal("60.00")

            # 5) Liberação de saldo após aditivo (+2.0000 -> total 12.0000, saldo restante = 6.0000)
            await item_repo.registrar_aditivo(
                session,
                contrato.id,
                item.id,
                AditivoContratual_FromRequest_Schema(
                    numero_termo="TA-01",
                    delta_quantidade=Decimal("2.0000"),
                    justificativa="Acréscimo de fundação.",
                ),
            )
            bm2 = await repo.criar_boletim(
                session,
                contrato.id,
                BoletimMedicao_Create_Schema(competencia="2026-12"),
            )
            bm2 = await repo.registrar_itens(
                session,
                contrato.id,
                bm2.id,
                BoletimMedicao_ItensUpdate_Schema(
                    itens=[
                        ItemBoletimMedicao_Input_Schema(
                            item_contratual_id=item.id,
                            quantidade_medida=Decimal("6.0000"),
                        )
                    ]
                ),
            )
            bm2 = await repo.enviar_analise(session, contrato.id, bm2.id)
            bm2 = await repo.aprovar_boletim(session, contrato.id, bm2.id)
            detalhe2 = await repo.obter_detalhe_boletim(session, contrato.id, bm2.id)
            assert detalhe2.itens[0].saldo_restante == Decimal("0.0000")
            assert detalhe2.itens[0].percentual_fisico_acumulado == Decimal("100.00")
            # Snapshot do BM1 permanece intocado
            assert bm1.itens[0].valor_unitario_snapshot == Decimal("125.00")
            assert bm1.itens[0].bdi_snapshot == Decimal("25.00")

            # 6) Red Team: supressão via aditivo abaixo da quantidade já medida (12.0000) é bloqueada
            with pytest.raises(ValueError, match="quantidade já medida"):
                await item_repo.registrar_aditivo(
                    session,
                    contrato.id,
                    item.id,
                    AditivoContratual_FromRequest_Schema(
                        numero_termo="TA-02",
                        delta_quantidade=Decimal("-1.0000"),
                        justificativa="Tentativa de suprimir item já 100% medido.",
                    ),
                )

    try:
        asyncio.run(executar())
    finally:
        asyncio.run(engine.dispose())
