import asyncio
from decimal import Decimal

from sqlalchemy import event
from sqlalchemy.ext.asyncio import async_sessionmaker, create_async_engine

from backend.banco_de_dados.connections.database_postgres import Base
from backend.modulos.contracts.medicoes_repository import MedicoesRepo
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
    BoletimMedicao_ItensUpdate_Schema,
    ItemBoletimMedicao_Input_Schema,
)
from backend.modulos.dominio.modelos import Empreendimento, Etapa, Marco, Taxonomia
from backend.modulos.dominio.servicos import (
    calcular_percentual_ponderado,
    resumir_progresso_empreendimento,
)


def test_calcular_percentual_ponderado_guarda_divisao_por_zero():
    assert calcular_percentual_ponderado(Decimal(0), Decimal(0)) == Decimal("0.00")
    assert calcular_percentual_ponderado(Decimal("125.00"), Decimal("1000.00")) == Decimal(
        "12.50"
    )


def test_avanco_financeiro_ponderado_entre_contratos_e_estorno(tmp_path):
    engine = create_async_engine(f"sqlite+aiosqlite:///{tmp_path / 'avanco.db'}")

    @event.listens_for(engine.sync_engine, "connect")
    def ativar_chaves_estrangeiras(dbapi_connection, _):
        dbapi_connection.execute("PRAGMA foreign_keys=ON")

    factory = async_sessionmaker(engine, expire_on_commit=False)

    async def executar():
        async with engine.begin() as conn:
            await conn.run_sync(Base.metadata.create_all)

        async with factory() as session:
            obra = Empreendimento(
                nome="Obra Ponderada",
                endereco="Palmas",
                descricao="Teste",
            )
            session.add(obra)
            await session.flush()

            tax = Taxonomia(empreendimento_id=obra.id, nome="Padrão")
            session.add(tax)
            await session.flush()
            etapa = Etapa(taxonomia_id=tax.id, nome="Estrutura", ordem=1)
            etapa_pintura = Etapa(taxonomia_id=tax.id, nome="Acabamento", ordem=2)
            session.add_all([etapa, etapa_pintura])
            await session.flush()
            subetapa = Etapa(
                taxonomia_id=tax.id, parent_id=etapa.id, nome="Concretagem", ordem=1
            )
            session.add(subetapa)
            await session.flush()
            session.add(Marco(etapa_id=subetapa.id, nome="Concretagem", ordem=1))
            await session.flush()

            emp_repo = EmpresaRepo()
            contratante = await emp_repo.create_empresa(
                session,
                Empresa_FromRequest_Schema(
                    razao_social="Construtora X Ltda",
                    nome_fantasia="Construtora X",
                    email="x@constructo.com",
                    telefone="63999990011",
                    cnpj="11.111.111/0001-11",
                ),
                TipoEmpresaEnum.CONTRATANTE,
            )
            contratada = await emp_repo.create_empresa(
                session,
                Empresa_FromRequest_Schema(
                    razao_social="Empreiteira Y Ltda",
                    nome_fantasia="Empreiteira Y",
                    email="y@constructo.com",
                    telefone="63999990022",
                    cnpj="22.222.222/0001-22",
                ),
                TipoEmpresaEnum.CONTRATADA,
            )

            contrato_repo = ContratosRepo()
            item_repo = ItensContratuaisRepo()
            med_repo = MedicoesRepo()

            # Contrato A = 900.00; Contrato B = 100.00 (Total contratado = 1000.00)
            c_a = await contrato_repo.create_contrato(
                session,
                Contrato_FromRequest_Schema(
                    empreendimento_id=obra.id,
                    contratante_id=contratante.id,
                    contratado_id=contratada.id,
                    descricao="Estrutura pesada",
                    objeto="Estrutura",
                    valor_total=Decimal("900.00"),
                ),
            )
            item_a = await item_repo.create_item_contratual(
                session,
                c_a.id,
                ItemContratual_FromRequest_Schema(
                    etapa_id=subetapa.id,
                    descricao="Concreto",
                    unidade="m3",
                    quantidade=Decimal("9.0000"),
                    preco_unitario_sem_bdi=Decimal("100.00"),
                ),
            )

            c_b = await contrato_repo.create_contrato(
                session,
                Contrato_FromRequest_Schema(
                    empreendimento_id=obra.id,
                    contratante_id=contratante.id,
                    contratado_id=contratada.id,
                    descricao="Pintura",
                    objeto="Pintura",
                    valor_total=Decimal("100.00"),
                ),
            )
            item_b = await item_repo.create_item_contratual(
                session,
                c_b.id,
                ItemContratual_FromRequest_Schema(
                    descricao="Pintura acrílica",
                    unidade="m2",
                    quantidade=Decimal("10.0000"),
                    preco_unitario_sem_bdi=Decimal("10.00"),
                ),
            )

            # Mede 100% do Contrato B (100.00 de 1000.00 -> 10.00% financeiro)
            bm_b = await med_repo.criar_boletim(
                session, c_b.id, BoletimMedicao_Create_Schema(competencia="2026-12")
            )
            bm_b = await med_repo.registrar_itens(
                session,
                c_b.id,
                bm_b.id,
                BoletimMedicao_ItensUpdate_Schema(
                    itens=[
                        ItemBoletimMedicao_Input_Schema(
                            item_contratual_id=item_b.id,
                            quantidade_medida=Decimal("10.0000"),
                        )
                    ]
                ),
            )
            await med_repo.enviar_analise(session, c_b.id, bm_b.id)
            await med_repo.aprovar_boletim(session, c_b.id, bm_b.id)

            resumo_10 = await resumir_progresso_empreendimento(session, obra.id)
            assert resumo_10["valor_contratado"] == Decimal("1000.00")
            assert resumo_10["valor_medido"] == Decimal("100.00")
            assert resumo_10["percentual_financeiro"] == Decimal("10.00")

            # Mede 50% do Contrato A (450.00) -> Total medido = 550.00 -> 55.00% financeiro
            bm_a = await med_repo.criar_boletim(
                session, c_a.id, BoletimMedicao_Create_Schema(competencia="2026-12")
            )
            bm_a = await med_repo.registrar_itens(
                session,
                c_a.id,
                bm_a.id,
                BoletimMedicao_ItensUpdate_Schema(
                    itens=[
                        ItemBoletimMedicao_Input_Schema(
                            item_contratual_id=item_a.id,
                            quantidade_medida=Decimal("4.5000"),
                        )
                    ]
                ),
            )
            await med_repo.enviar_analise(session, c_a.id, bm_a.id)
            await med_repo.aprovar_boletim(session, c_a.id, bm_a.id)

            resumo_55 = await resumir_progresso_empreendimento(session, obra.id)
            assert resumo_55["valor_medido"] == Decimal("550.00")
            assert resumo_55["percentual_financeiro"] == Decimal("55.00")
            assert resumo_55["macroetapas"][0]["valor_contratado"] == Decimal("900.00")
            assert resumo_55["macroetapas"][0]["valor_medido"] == Decimal("450.00")
            assert resumo_55["macroetapas"][0]["percentual_financeiro"] == Decimal("50.00")
            assert resumo_55["macroetapas"][1]["valor_contratado"] == Decimal("0.00")
            assert resumo_55["macroetapas"][1]["percentual_financeiro"] == Decimal("0.00")

            # Estorna BM de B -> Total medido volta para 450.00 -> 45.00% financeiro
            await med_repo.estornar_boletim(session, c_b.id, bm_b.id)
            resumo_45 = await resumir_progresso_empreendimento(session, obra.id)
            assert resumo_45["valor_medido"] == Decimal("450.00")
            assert resumo_45["percentual_financeiro"] == Decimal("45.00")

    try:
        asyncio.run(executar())
    finally:
        asyncio.run(engine.dispose())
