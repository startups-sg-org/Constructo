"""Popula lançamentos financeiros e medições complementares demo para o Dashboard + DRE.

Pode ser executado isoladamente após ``popular_dados_demo.py``:
    cd apps/backend
    POSTGRES_HOST=localhost PYTHONPATH=src .venv/bin/python scripts/popular_financeiro_demo.py
"""

import asyncio
import uuid
from datetime import UTC, date, datetime
from decimal import Decimal

from sqlalchemy import func, select

from backend.banco_de_dados.connections.database_postgres import postgres
from backend.banco_de_dados.registro_modelos import registrar_modelos
from backend.modulos.contracts.medicoes_repository import MedicoesRepo
from backend.modulos.contracts.models import BoletimMedicao, Contrato, Empresa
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
    ItemContratual_FromRequest_Schema,
)
from backend.modulos.contracts.schema.medicoes_schema import (
    BoletimMedicao_Create_Schema,
    BoletimMedicao_Faturar_Schema,
    BoletimMedicao_ItensUpdate_Schema,
    ItemBoletimMedicao_Input_Schema,
)
from backend.modulos.dominio.modelos import Empreendimento
from backend.modulos.financeiro.models import LancamentoFinanceiro


async def garantir_contrato_instalacoes_demo(session, empreendimento_id: int) -> Contrato | None:
    """Cria um segundo contrato com boletins faturados em set/out para enriquecer o DRE."""
    objeto_contrato = "Instalações Elétricas e Hidráulicas — Demo DRE"
    existente = await session.scalar(
        select(Contrato).where(
            Contrato.empreendimento_id == empreendimento_id,
            Contrato.objeto == objeto_contrato,
        )
    )
    if existente is not None:
        return existente

    contratante = await session.scalar(
        select(Empresa).where(Empresa.type == TipoEmpresaEnum.CONTRATANTE.value).limit(1)
    )
    emp_repo = EmpresaRepo()
    if contratante is None:
        contratante_schema = await emp_repo.create_empresa(
            session,
            Empresa_FromRequest_Schema(
                razao_social="Constructo Incorporadora Demo Ltda",
                nome_fantasia="Constructo Incorporadora",
                email="incorporadora.demo@example.com",
                telefone="63999991000",
                cnpj="11.222.333/0001-81",
            ),
            TipoEmpresaEnum.CONTRATANTE,
        )
        contratante_id = contratante_schema.id
    else:
        contratante_id = contratante.id

    contratada = await session.scalar(
        select(Empresa).where(Empresa.cnpj == "77888999000155")
    )
    if contratada is None:
        contratada_schema = await emp_repo.create_empresa(
            session,
            Empresa_FromRequest_Schema(
                razao_social="Volt & Hidro Engenharia Ltda",
                nome_fantasia="Volt & Hidro",
                email="contato@volthidro.example.com",
                telefone="63998887766",
                cnpj="77.888.999/0001-55",
            ),
            TipoEmpresaEnum.CONTRATADA,
        )
        contratada_id = contratada_schema.id
    else:
        contratada_id = contratada.id

    contrato_repo = ContratosRepo()
    contrato_schema = await contrato_repo.create_contrato(
        session,
        Contrato_FromRequest_Schema(
            empreendimento_id=empreendimento_id,
            contratante_id=contratante_id,
            contratado_id=contratada_id,
            descricao="Execução de prumadas hidráulicas, quadros elétricos e cabeamento.",
            objeto=objeto_contrato,
            valor_total=Decimal("180000.00"),
            bdi_padrao=Decimal("15.00"),
        ),
    )

    item_repo = ItensContratuaisRepo()
    item_hidro = await item_repo.create_item_contratual(
        session,
        contrato_schema.id,
        ItemContratual_FromRequest_Schema(
            descricao="Kit prumada hidráulica e esgoto por pavimento",
            unidade="un",
            quantidade=Decimal("12.0000"),
            preco_unitario_sem_bdi=Decimal("4000.00"),
            bdi_percentual=Decimal("15.00"),
        ),
    )
    item_elet = await item_repo.create_item_contratual(
        session,
        contrato_schema.id,
        ItemContratual_FromRequest_Schema(
            descricao="Montagem de quadros de distribuição e enfiação",
            unidade="un",
            quantidade=Decimal("12.0000"),
            preco_unitario_sem_bdi=Decimal("6000.00"),
            bdi_percentual=Decimal("15.00"),
        ),
    )

    med_repo = MedicoesRepo()

    # BM 1 — competência 2026-09 e faturado em 2026-09-28 (entra em set nos dois regimes)
    bm1 = await med_repo.criar_boletim(
        session,
        contrato_schema.id,
        BoletimMedicao_Create_Schema(
            competencia="2026-09",
            percentual_retencao=Decimal("5.00"),
            percentual_reajuste=Decimal("0.00"),
        ),
    )
    await med_repo.registrar_itens(
        session,
        contrato_schema.id,
        bm1.id,
        BoletimMedicao_ItensUpdate_Schema(
            itens=[
                ItemBoletimMedicao_Input_Schema(
                    item_contratual_id=item_hidro.id,
                    quantidade_medida=Decimal("4.0000"),
                ),
                ItemBoletimMedicao_Input_Schema(
                    item_contratual_id=item_elet.id,
                    quantidade_medida=Decimal("3.0000"),
                ),
            ]
        ),
    )
    await med_repo.enviar_analise(session, contrato_schema.id, bm1.id)
    await med_repo.aprovar_boletim(session, contrato_schema.id, bm1.id)
    await med_repo.faturar_boletim(
        session,
        contrato_schema.id,
        bm1.id,
        BoletimMedicao_Faturar_Schema(numero_nota_fiscal="NF-00389"),
    )
    bm1_model = await session.get(BoletimMedicao, bm1.id)
    if bm1_model is not None:
        bm1_model.aprovado_em = datetime(2026, 9, 25, 14, 0, tzinfo=UTC)
        bm1_model.faturado_em = datetime(2026, 9, 28, 16, 30, tzinfo=UTC)

    # BM 2 — competência 2026-10, porém faturado em 2026-11-06 (evidencia diferença Competência vs Caixa)
    bm2 = await med_repo.criar_boletim(
        session,
        contrato_schema.id,
        BoletimMedicao_Create_Schema(
            competencia="2026-10",
            percentual_retencao=Decimal("5.00"),
            percentual_reajuste=Decimal("0.00"),
        ),
    )
    await med_repo.registrar_itens(
        session,
        contrato_schema.id,
        bm2.id,
        BoletimMedicao_ItensUpdate_Schema(
            itens=[
                ItemBoletimMedicao_Input_Schema(
                    item_contratual_id=item_hidro.id,
                    quantidade_medida=Decimal("5.0000"),
                ),
                ItemBoletimMedicao_Input_Schema(
                    item_contratual_id=item_elet.id,
                    quantidade_medida=Decimal("4.0000"),
                ),
            ]
        ),
    )
    await med_repo.enviar_analise(session, contrato_schema.id, bm2.id)
    await med_repo.aprovar_boletim(session, contrato_schema.id, bm2.id)
    await med_repo.faturar_boletim(
        session,
        contrato_schema.id,
        bm2.id,
        BoletimMedicao_Faturar_Schema(numero_nota_fiscal="NF-00412"),
    )
    bm2_model = await session.get(BoletimMedicao, bm2.id)
    if bm2_model is not None:
        bm2_model.aprovado_em = datetime(2026, 10, 29, 15, 0, tzinfo=UTC)
        bm2_model.faturado_em = datetime(2026, 11, 6, 11, 15, tzinfo=UTC)

    await session.flush()
    return await session.get(Contrato, contrato_schema.id)


async def garantir_financeiro_demo(session) -> int:
    empreendimento = await session.scalar(
        select(Empreendimento).order_by(Empreendimento.id).limit(1)
    )
    if empreendimento is None:
        return 0

    ja_possui = await session.scalar(
        select(func.count())
        .select_from(LancamentoFinanceiro)
        .where(LancamentoFinanceiro.empreendimento_id == empreendimento.id)
    )
    if ja_possui and ja_possui > 0:
        return 0

    contrato_inst = await garantir_contrato_instalacoes_demo(session, empreendimento.id)
    contrato_principal = await session.scalar(
        select(Contrato)
        .where(Contrato.empreendimento_id == empreendimento.id)
        .order_by(Contrato.criado_em)
        .limit(1)
    )

    lancamentos = [
        # ─── SETEMBRO/2026: início forte com aporte + primeiras vendas ──────────────
        LancamentoFinanceiro(
            id=uuid.uuid4(),
            empreendimento_id=empreendimento.id,
            tipo="RECEITA",
            categoria_dre="RECEITA_BRUTA",
            descricao="Aporte inicial dos sócios / SPE Parque das Águas",
            competencia="2026-09",
            data_vencimento=date(2026, 9, 5),
            data_pagamento=date(2026, 9, 5),
            status="PAGO",
            valor=Decimal("180000.00"),
            observacao="Capitalização inicial para mobilização e fundações.",
        ),
        LancamentoFinanceiro(
            id=uuid.uuid4(),
            empreendimento_id=empreendimento.id,
            tipo="DESPESA",
            categoria_dre="DEDUCAO_IMPOSTO",
            descricao="Tributos RET (4%) sobre vendas recebidas — Set/26",
            competencia="2026-09",
            data_vencimento=date(2026, 9, 20),
            data_pagamento=date(2026, 9, 20),
            status="PAGO",
            valor=Decimal("7200.00"),
        ),
        LancamentoFinanceiro(
            id=uuid.uuid4(),
            empreendimento_id=empreendimento.id,
            tipo="DESPESA",
            categoria_dre="CUSTO_DIRETO_MATERIAL",
            descricao="Compra de aço CA-50 e cimento estrutural (NF 8841)",
            competencia="2026-09",
            data_vencimento=date(2026, 9, 18),
            data_pagamento=date(2026, 9, 18),
            status="PAGO",
            valor=Decimal("32500.00"),
            contrato_id=contrato_principal.id if contrato_principal else None,
        ),
        LancamentoFinanceiro(
            id=uuid.uuid4(),
            empreendimento_id=empreendimento.id,
            tipo="DESPESA",
            categoria_dre="CUSTO_DIRETO_MAO_OBRA",
            descricao="Folha equipe própria de engenharia e mestre de obras",
            competencia="2026-09",
            data_vencimento=date(2026, 9, 30),
            data_pagamento=date(2026, 9, 30),
            status="PAGO",
            valor=Decimal("16800.00"),
        ),
        LancamentoFinanceiro(
            id=uuid.uuid4(),
            empreendimento_id=empreendimento.id,
            tipo="DESPESA",
            categoria_dre="DESPESA_ADMINISTRATIVA",
            descricao="Canteiro de obras, energia provisória e taxas ART",
            competencia="2026-09",
            data_vencimento=date(2026, 9, 22),
            data_pagamento=date(2026, 9, 22),
            status="PAGO",
            valor=Decimal("8900.00"),
        ),
        # ─── OUTUBRO/2026: vendas faturadas em out com recebimento parcial em nov ──
        LancamentoFinanceiro(
            id=uuid.uuid4(),
            empreendimento_id=empreendimento.id,
            tipo="RECEITA",
            categoria_dre="RECEITA_BRUTA",
            descricao="Recebimento entrada unidades 101 e 102 (Bloco A)",
            competencia="2026-10",
            data_vencimento=date(2026, 10, 15),
            data_pagamento=date(2026, 10, 15),
            status="PAGO",
            valor=Decimal("95000.00"),
        ),
        LancamentoFinanceiro(
            id=uuid.uuid4(),
            empreendimento_id=empreendimento.id,
            tipo="RECEITA",
            categoria_dre="RECEITA_BRUTA",
            descricao="Repasse CEF medição de obra #01 (compensado em Nov)",
            competencia="2026-10",
            data_vencimento=date(2026, 10, 30),
            data_pagamento=date(2026, 11, 4),
            status="PAGO",
            valor=Decimal("140000.00"),
            observacao="Competência Outubro, crédito bancário efetivado em 04/11.",
        ),
        LancamentoFinanceiro(
            id=uuid.uuid4(),
            empreendimento_id=empreendimento.id,
            tipo="DESPESA",
            categoria_dre="DEDUCAO_IMPOSTO",
            descricao="Tributos RET (4%) e ISS sobre faturamento Out/26",
            competencia="2026-10",
            data_vencimento=date(2026, 10, 20),
            data_pagamento=date(2026, 10, 20),
            status="PAGO",
            valor=Decimal("9400.00"),
        ),
        LancamentoFinanceiro(
            id=uuid.uuid4(),
            empreendimento_id=empreendimento.id,
            tipo="DESPESA",
            categoria_dre="CUSTO_DIRETO_MATERIAL",
            descricao="Concreto usinado fck 30 MPa — blocos e pilares",
            competencia="2026-10",
            data_vencimento=date(2026, 10, 25),
            data_pagamento=date(2026, 10, 25),
            status="PAGO",
            valor=Decimal("44200.00"),
            contrato_id=contrato_principal.id if contrato_principal else None,
        ),
        LancamentoFinanceiro(
            id=uuid.uuid4(),
            empreendimento_id=empreendimento.id,
            tipo="DESPESA",
            categoria_dre="CUSTO_DIRETO_OUTROS",
            descricao="Locação de grua, escoramento metálico e betoneira",
            competencia="2026-10",
            data_vencimento=date(2026, 10, 28),
            data_pagamento=date(2026, 10, 28),
            status="PAGO",
            valor=Decimal("11400.00"),
        ),
        LancamentoFinanceiro(
            id=uuid.uuid4(),
            empreendimento_id=empreendimento.id,
            tipo="DESPESA",
            categoria_dre="DESPESA_ADMINISTRATIVA",
            descricao="Honorários contábeis, segurança do canteiro e seguros",
            competencia="2026-10",
            data_vencimento=date(2026, 10, 22),
            data_pagamento=date(2026, 10, 22),
            status="PAGO",
            valor=Decimal("9800.00"),
        ),
        # ─── NOVEMBRO/2026: mês com pico de custos diretos e BM aprovado ───────────
        LancamentoFinanceiro(
            id=uuid.uuid4(),
            empreendimento_id=empreendimento.id,
            tipo="RECEITA",
            categoria_dre="RECEITA_BRUTA",
            descricao="Parcelas mensais carteira de compradores — Nov/26",
            competencia="2026-11",
            data_vencimento=date(2026, 11, 15),
            data_pagamento=date(2026, 11, 16),
            status="PAGO",
            valor=Decimal("82000.00"),
        ),
        LancamentoFinanceiro(
            id=uuid.uuid4(),
            empreendimento_id=empreendimento.id,
            tipo="DESPESA",
            categoria_dre="DEDUCAO_IMPOSTO",
            descricao="Tributos RET (4%) — Nov/26",
            competencia="2026-11",
            data_vencimento=date(2026, 11, 20),
            data_pagamento=date(2026, 11, 20),
            status="PAGO",
            valor=Decimal("3280.00"),
        ),
        LancamentoFinanceiro(
            id=uuid.uuid4(),
            empreendimento_id=empreendimento.id,
            tipo="DESPESA",
            categoria_dre="CUSTO_DIRETO_MATERIAL",
            descricao="Blocos cerâmicos, argamassa e tubulações hidráulicas",
            competencia="2026-11",
            data_vencimento=date(2026, 11, 19),
            data_pagamento=date(2026, 11, 19),
            status="PAGO",
            valor=Decimal("38500.00"),
            contrato_id=contrato_inst.id if contrato_inst else None,
        ),
        LancamentoFinanceiro(
            id=uuid.uuid4(),
            empreendimento_id=empreendimento.id,
            tipo="DESPESA",
            categoria_dre="CUSTO_DIRETO_MAO_OBRA",
            descricao="Folha equipe técnica + 13º proporcional — Nov/26",
            competencia="2026-11",
            data_vencimento=date(2026, 11, 30),
            data_pagamento=date(2026, 11, 30),
            status="PAGO",
            valor=Decimal("21200.00"),
        ),
        LancamentoFinanceiro(
            id=uuid.uuid4(),
            empreendimento_id=empreendimento.id,
            tipo="DESPESA",
            categoria_dre="CUSTO_DIRETO_OUTROS",
            descricao="Locação de andaimes fachadeiros e elevador cremalheira",
            competencia="2026-11",
            data_vencimento=date(2026, 11, 26),
            data_pagamento=date(2026, 11, 26),
            status="PAGO",
            valor=Decimal("9600.00"),
        ),
        LancamentoFinanceiro(
            id=uuid.uuid4(),
            empreendimento_id=empreendimento.id,
            tipo="DESPESA",
            categoria_dre="DESPESA_ADMINISTRATIVA",
            descricao="Marketing stand de vendas e comissão imobiliária",
            competencia="2026-11",
            data_vencimento=date(2026, 11, 28),
            data_pagamento=date(2026, 11, 28),
            status="PAGO",
            valor=Decimal("14500.00"),
        ),
        # ─── DEZEMBRO/2026: mix de PREVISTO, PAGO e um lançamento CANCELADO ─────────
        LancamentoFinanceiro(
            id=uuid.uuid4(),
            empreendimento_id=empreendimento.id,
            tipo="RECEITA",
            categoria_dre="RECEITA_BRUTA",
            descricao="Repasse CEF medição #02 — Dez/26",
            competencia="2026-12",
            data_vencimento=date(2026, 12, 18),
            data_pagamento=None,
            status="PREVISTO",
            valor=Decimal("165000.00"),
            observacao="Previsão de liberação após vistoria do banco.",
        ),
        LancamentoFinanceiro(
            id=uuid.uuid4(),
            empreendimento_id=empreendimento.id,
            tipo="RECEITA",
            categoria_dre="RECEITA_BRUTA",
            descricao="Parcelas carteira de clientes recebidas — Dez/26",
            competencia="2026-12",
            data_vencimento=date(2026, 12, 10),
            data_pagamento=date(2026, 12, 2),
            status="PAGO",
            valor=Decimal("58000.00"),
        ),
        LancamentoFinanceiro(
            id=uuid.uuid4(),
            empreendimento_id=empreendimento.id,
            tipo="DESPESA",
            categoria_dre="DEDUCAO_IMPOSTO",
            descricao="Provisão de tributos RET (4%) — Dez/26",
            competencia="2026-12",
            data_vencimento=date(2026, 12, 20),
            data_pagamento=None,
            status="PREVISTO",
            valor=Decimal("8920.00"),
        ),
        LancamentoFinanceiro(
            id=uuid.uuid4(),
            empreendimento_id=empreendimento.id,
            tipo="DESPESA",
            categoria_dre="CUSTO_DIRETO_MATERIAL",
            descricao="Esquadrias de alumínio e vidros temperados (Pedido 402)",
            competencia="2026-12",
            data_vencimento=date(2026, 12, 15),
            data_pagamento=date(2026, 12, 3),
            status="PAGO",
            valor=Decimal("41000.00"),
        ),
        LancamentoFinanceiro(
            id=uuid.uuid4(),
            empreendimento_id=empreendimento.id,
            tipo="DESPESA",
            categoria_dre="CUSTO_DIRETO_MAO_OBRA",
            descricao="Folha equipe própria + 2ª parcela 13º — Dez/26",
            competencia="2026-12",
            data_vencimento=date(2026, 12, 20),
            data_pagamento=None,
            status="PREVISTO",
            valor=Decimal("24500.00"),
        ),
        LancamentoFinanceiro(
            id=uuid.uuid4(),
            empreendimento_id=empreendimento.id,
            tipo="DESPESA",
            categoria_dre="DESPESA_ADMINISTRATIVA",
            descricao="Taxa cartório averbação (cancelada por duplicidade)",
            competencia="2026-12",
            data_vencimento=date(2026, 12, 10),
            data_pagamento=None,
            status="CANCELADO",
            valor=Decimal("3200.00"),
            observacao="Registro de exemplo cancelado — não deve compor gráfico nem DRE.",
        ),
    ]

    session.add_all(lancamentos)
    await session.flush()
    return len(lancamentos)


async def executar() -> None:
    registrar_modelos()
    async with postgres.get_session() as session:
        criados = await garantir_financeiro_demo(session)
        await session.commit()
        total = await session.scalar(select(func.count()).select_from(LancamentoFinanceiro))
        total_bms = await session.scalar(select(func.count()).select_from(BoletimMedicao))
        print(
            f"Carga financeira concluída: {criados} novos lançamentos inseridos "
            f"(total lancamentos={total}, total boletins={total_bms})."
        )
    await postgres.dispose()


if __name__ == "__main__":
    asyncio.run(executar())
