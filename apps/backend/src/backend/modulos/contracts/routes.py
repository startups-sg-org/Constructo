import uuid
from typing import Annotated

from fastapi import APIRouter, Depends, status
from sqlalchemy.ext.asyncio import AsyncSession

from backend.banco_de_dados.connections.database_postgres import get_db
from backend.modulos.dominio.rotas import exigir_acesso_ao_empreendimento
from backend.modulos.usuarios.modelos import Usuario
from backend.modulos.usuarios.rotas import get_admin_ou_gestor

from .medicoes_service import MedicaoService
from .schema.contratos_schema import (
    Contrato_FromDB_Schema,
    Contrato_FromRequest_Schema,
    Contrato_StatusRequest_Schema,
    Contrato_UpdateRequest_Schema,
    ContratoResumo_FromDB_Schema,
)
from .schema.empresas_schema import (
    Empresa_FromDB_Schema,
    Empresa_FromRequest_Schema,
    Empresa_StatusRequest_Schema,
    Empresa_UpdateRequest_Schema,
    EmpresaResumo_FromDB_Schema,
    TipoEmpresaEnum,
)
from .schema.itens_contratuais_schemas import (
    AditivoContratual_FromDB_Schema,
    AditivoContratual_FromRequest_Schema,
    ItemContratual_ComSaldo_Schema,
    ItemContratual_FromDB_Schema,
    ItemContratual_FromRequest_Schema,
    ItemContratual_StatusRequest_Schema,
    ItemContratual_UpdateRequest_Schema,
)
from .schema.medicoes_schema import (
    BoletimMedicao_Create_Schema,
    BoletimMedicao_Detalhe_Schema,
    BoletimMedicao_Dossie_Schema,
    BoletimMedicao_Faturar_Schema,
    BoletimMedicao_FromDB_Schema,
    BoletimMedicao_ItensUpdate_Schema,
)
from .services import ContratoService, EmpresaService, ItemContratualService

# endpoints:
# --------Itens contratuais ------------
# POST /contratos{contrato_id}/itens
# PUT /contratos{contrato_id}/itens/{id}
# PATCH /contratos{contrato_id}/itens/{id}/status
# GET /contratos/{contrato_id}/itens/{id}

# --------Contratos ------------
# POST /contratos
# PUT /contratos/{id}
# PATCH /contratos/{id}/status
# GET /contratos/{id}

# -------Empresa (contratante ou contratado) ----------
# POST /contratantes
# POST /contratadas
# PUT /contratantes/{id}
# PUT /contratadas/{id}
# PATCH /contratantes/{id}/status
# PATCH /contratadas/{id}/status
# GET /contratantes/{id}
# GET /contratadas/{id}


# Instanciando OBJETO de serviços
empresa_service = EmpresaService()
contrato_service = ContratoService()
item_contratual_service = ItemContratualService()
medicao_service = MedicaoService()

# -----------------------------------------------------------------------------
# Empresas
# -----------------------------------------------------------------------------
empresas_router = APIRouter(prefix="/empresas", tags=["Empresas"])


@empresas_router.post(
    "/", response_model=Empresa_FromDB_Schema, status_code=status.HTTP_201_CREATED
)
async def create_empresa(
    tipo: TipoEmpresaEnum,
    payload: Empresa_FromRequest_Schema,
    db: Annotated[AsyncSession, Depends(get_db)],
):
    return await empresa_service.create_empresa(db, payload, tipo)


@empresas_router.get("/{id}", response_model=Empresa_FromDB_Schema)
async def get_empresa(id: uuid.UUID, db: Annotated[AsyncSession, Depends(get_db)]):
    return await empresa_service.get_empresa_by_id(db, id)


@empresas_router.get("/", response_model=list[EmpresaResumo_FromDB_Schema])
async def list_empresas(db: Annotated[AsyncSession, Depends(get_db)]):
    return await empresa_service.get_all_empresas(db)


@empresas_router.put("/{id}", response_model=Empresa_FromDB_Schema)
async def update_empresa(
    id: uuid.UUID,
    payload: Empresa_UpdateRequest_Schema,
    db: Annotated[AsyncSession, Depends(get_db)],
):
    return await empresa_service.update_empresa(db, id, payload)


@empresas_router.patch("/{id}/status", response_model=Empresa_FromDB_Schema)
async def desativar_empresa(
    id: uuid.UUID,
    payload: Empresa_StatusRequest_Schema,
    db: Annotated[AsyncSession, Depends(get_db)],
):
    return await empresa_service.desativar_empresa(db, id, payload)


# -----------------------------------------------------------------------------
# Contratos
# -----------------------------------------------------------------------------
contratos_router = APIRouter(prefix="/contratos", tags=["Contratos"])

@contratos_router.post("/", response_model=Contrato_FromDB_Schema, status_code=status.HTTP_201_CREATED)
async def create_contrato(
    payload: Contrato_FromRequest_Schema,
    db: Annotated[AsyncSession, Depends(get_db)],
    usuario: Annotated[Usuario, Depends(get_admin_ou_gestor)],
):
    await exigir_acesso_ao_empreendimento(db, usuario, payload.empreendimento_id)
    return await contrato_service.create_contrato(db, payload)


@contratos_router.get("/", response_model=list[ContratoResumo_FromDB_Schema])
async def listar_contratos(
    empreendimento_id: int,
    db: Annotated[AsyncSession, Depends(get_db)],
    usuario: Annotated[Usuario, Depends(get_admin_ou_gestor)],
):
    await exigir_acesso_ao_empreendimento(db, usuario, empreendimento_id)
    return await contrato_service.listar_por_empreendimento(db, empreendimento_id)

@contratos_router.get("/{id}", response_model=Contrato_FromDB_Schema)
async def get_contrato(
    id: uuid.UUID,
    db: Annotated[AsyncSession, Depends(get_db)],
    usuario: Annotated[Usuario, Depends(get_admin_ou_gestor)],
):
    contrato = await contrato_service.get_contrato(db, id)
    await exigir_acesso_ao_empreendimento(db, usuario, contrato.empreendimento_id)
    return contrato


@contratos_router.patch("/{id}/status", response_model=Contrato_FromDB_Schema)
async def atualizar_status_contrato(
    id: uuid.UUID,
    payload: Contrato_StatusRequest_Schema,
    db: Annotated[AsyncSession, Depends(get_db)],
    usuario: Annotated[Usuario, Depends(get_admin_ou_gestor)],
):
    contrato = await contrato_service.get_contrato(db, id)
    await exigir_acesso_ao_empreendimento(db, usuario, contrato.empreendimento_id)
    return await contrato_service.atualizar_status_contrato(db, id, payload)


@contratos_router.put("/{id}", response_model=Contrato_FromDB_Schema)
async def update_contrato(
    id: uuid.UUID,
    payload: Contrato_UpdateRequest_Schema,
    db: Annotated[AsyncSession, Depends(get_db)],
    usuario: Annotated[Usuario, Depends(get_admin_ou_gestor)],
):
    contrato = await contrato_service.get_contrato(db, id)
    await exigir_acesso_ao_empreendimento(db, usuario, contrato.empreendimento_id)
    return await contrato_service.update_contrato(db, id, payload)


# -----------------------------------------------------------------------------
# Itens Contratuais
# -----------------------------------------------------------------------------
# Agrupado hierarquicamente abaixo do contrato
itens_contratuais_router = APIRouter(
    prefix="/contratos/{contrato_id}/itens", tags=["Itens Contratuais"]
)


@itens_contratuais_router.get(
    "/", response_model=list[ItemContratual_ComSaldo_Schema]
)
async def listar_itens_contratuais(
    contrato_id: uuid.UUID,
    db: Annotated[AsyncSession, Depends(get_db)],
    usuario: Annotated[Usuario, Depends(get_admin_ou_gestor)],
):
    await _autorizar_contrato(db, usuario, contrato_id)
    return await item_contratual_service.listar_itens_com_saldo(db, contrato_id)


@itens_contratuais_router.post(
    "/", response_model=ItemContratual_FromDB_Schema, status_code=status.HTTP_201_CREATED
)
async def create_item_contratual(
    contrato_id: uuid.UUID,
    payload: ItemContratual_FromRequest_Schema,
    db: Annotated[AsyncSession, Depends(get_db)],
):
    return await item_contratual_service.create_item_contratual(db, contrato_id, payload)


@itens_contratuais_router.get("/{item_id}", response_model=ItemContratual_FromDB_Schema)
async def get_item_contratual(
    contrato_id: uuid.UUID, item_id: uuid.UUID, db: Annotated[AsyncSession, Depends(get_db)]
):
    return await item_contratual_service.get_item_contratual(db, contrato_id, item_id)


@itens_contratuais_router.put("/{item_id}", response_model=ItemContratual_FromDB_Schema)
async def update_item_contratual(
    contrato_id: uuid.UUID,
    item_id: uuid.UUID,
    payload: ItemContratual_UpdateRequest_Schema,
    db: Annotated[AsyncSession, Depends(get_db)],
):
    return await item_contratual_service.update_item_contratual(db, contrato_id, item_id, payload)


@itens_contratuais_router.patch("/{item_id}/status", response_model=ItemContratual_FromDB_Schema)
async def atualizar_status_item(
    contrato_id: uuid.UUID,
    item_id: uuid.UUID,
    payload: ItemContratual_StatusRequest_Schema,
    db: Annotated[AsyncSession, Depends(get_db)],
):
    return await item_contratual_service.atualizar_status_item(db, contrato_id, item_id, payload)


@itens_contratuais_router.post(
    "/{item_id}/aditivos",
    response_model=AditivoContratual_FromDB_Schema,
    status_code=status.HTTP_201_CREATED,
)
async def registrar_aditivo_item(
    contrato_id: uuid.UUID,
    item_id: uuid.UUID,
    payload: AditivoContratual_FromRequest_Schema,
    db: Annotated[AsyncSession, Depends(get_db)],
):
    return await item_contratual_service.registrar_aditivo(db, contrato_id, item_id, payload)


@itens_contratuais_router.get(
    "/{item_id}/aditivos",
    response_model=list[AditivoContratual_FromDB_Schema],
)
async def listar_aditivos_item(
    contrato_id: uuid.UUID,
    item_id: uuid.UUID,
    db: Annotated[AsyncSession, Depends(get_db)],
):
    return await item_contratual_service.listar_aditivos_item(db, contrato_id, item_id)


# -----------------------------------------------------------------------------
# Boletins de Medição
# -----------------------------------------------------------------------------
medicoes_router = APIRouter(
    prefix="/contratos/{contrato_id}/medicoes",
    tags=["Boletins de Medição"],
)


async def _autorizar_contrato(
    db: AsyncSession, usuario: Usuario, contrato_id: uuid.UUID
) -> None:
    contrato = await contrato_service.get_contrato(db, contrato_id)
    await exigir_acesso_ao_empreendimento(db, usuario, contrato.empreendimento_id)


@medicoes_router.post(
    "/", response_model=BoletimMedicao_FromDB_Schema, status_code=status.HTTP_201_CREATED
)
async def criar_boletim_medicao(
    contrato_id: uuid.UUID,
    payload: BoletimMedicao_Create_Schema,
    db: Annotated[AsyncSession, Depends(get_db)],
    usuario: Annotated[Usuario, Depends(get_admin_ou_gestor)],
):
    await _autorizar_contrato(db, usuario, contrato_id)
    return await medicao_service.criar_boletim(db, contrato_id, payload)


@medicoes_router.get("/", response_model=list[BoletimMedicao_FromDB_Schema])
async def listar_boletins_medicao(
    contrato_id: uuid.UUID,
    db: Annotated[AsyncSession, Depends(get_db)],
    usuario: Annotated[Usuario, Depends(get_admin_ou_gestor)],
):
    await _autorizar_contrato(db, usuario, contrato_id)
    return await medicao_service.listar_boletins(db, contrato_id)


@medicoes_router.get("/{boletim_id}", response_model=BoletimMedicao_Detalhe_Schema)
async def obter_detalhe_boletim_medicao(
    contrato_id: uuid.UUID,
    boletim_id: uuid.UUID,
    db: Annotated[AsyncSession, Depends(get_db)],
    usuario: Annotated[Usuario, Depends(get_admin_ou_gestor)],
):
    await _autorizar_contrato(db, usuario, contrato_id)
    return await medicao_service.obter_detalhe_boletim(db, contrato_id, boletim_id)


@medicoes_router.get("/{boletim_id}/dossie", response_model=BoletimMedicao_Dossie_Schema)
async def obter_dossie_boletim_medicao(
    contrato_id: uuid.UUID,
    boletim_id: uuid.UUID,
    db: Annotated[AsyncSession, Depends(get_db)],
    usuario: Annotated[Usuario, Depends(get_admin_ou_gestor)],
):
    await _autorizar_contrato(db, usuario, contrato_id)
    return await medicao_service.obter_dossie_boletim(db, contrato_id, boletim_id)


@medicoes_router.put("/{boletim_id}/itens", response_model=BoletimMedicao_FromDB_Schema)
async def registrar_itens_boletim(
    contrato_id: uuid.UUID,
    boletim_id: uuid.UUID,
    payload: BoletimMedicao_ItensUpdate_Schema,
    db: Annotated[AsyncSession, Depends(get_db)],
    usuario: Annotated[Usuario, Depends(get_admin_ou_gestor)],
):
    await _autorizar_contrato(db, usuario, contrato_id)
    return await medicao_service.registrar_itens(db, contrato_id, boletim_id, payload)


@medicoes_router.post("/{boletim_id}/enviar-analise", response_model=BoletimMedicao_FromDB_Schema)
async def enviar_boletim_analise(
    contrato_id: uuid.UUID,
    boletim_id: uuid.UUID,
    db: Annotated[AsyncSession, Depends(get_db)],
    usuario: Annotated[Usuario, Depends(get_admin_ou_gestor)],
):
    await _autorizar_contrato(db, usuario, contrato_id)
    return await medicao_service.enviar_analise(db, contrato_id, boletim_id)


@medicoes_router.post("/{boletim_id}/aprovar", response_model=BoletimMedicao_FromDB_Schema)
async def aprovar_boletim_medicao(
    contrato_id: uuid.UUID,
    boletim_id: uuid.UUID,
    db: Annotated[AsyncSession, Depends(get_db)],
    usuario: Annotated[Usuario, Depends(get_admin_ou_gestor)],
):
    await _autorizar_contrato(db, usuario, contrato_id)
    return await medicao_service.aprovar_boletim(db, contrato_id, boletim_id)


@medicoes_router.post("/{boletim_id}/faturar", response_model=BoletimMedicao_FromDB_Schema)
async def faturar_boletim_medicao(
    contrato_id: uuid.UUID,
    boletim_id: uuid.UUID,
    payload: BoletimMedicao_Faturar_Schema,
    db: Annotated[AsyncSession, Depends(get_db)],
    usuario: Annotated[Usuario, Depends(get_admin_ou_gestor)],
):
    await _autorizar_contrato(db, usuario, contrato_id)
    return await medicao_service.faturar_boletim(db, contrato_id, boletim_id, payload)


@medicoes_router.post(
    "/{boletim_id}/estornar",
    response_model=BoletimMedicao_FromDB_Schema,
    status_code=status.HTTP_201_CREATED,
)
async def estornar_boletim_medicao(
    contrato_id: uuid.UUID,
    boletim_id: uuid.UUID,
    db: Annotated[AsyncSession, Depends(get_db)],
    usuario: Annotated[Usuario, Depends(get_admin_ou_gestor)],
):
    await _autorizar_contrato(db, usuario, contrato_id)
    return await medicao_service.estornar_boletim(db, contrato_id, boletim_id)
