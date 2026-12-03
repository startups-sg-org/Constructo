from typing import Annotated

from fastapi import APIRouter, Depends, HTTPException, Response
from sqlalchemy.ext.asyncio import AsyncSession

from backend.banco_de_dados.connections.database_postgres import get_db
from backend.modulos.usuarios.modelos import Usuario
from backend.modulos.usuarios.rotas import get_admin_ou_gestor

from .esquemas import (
    EvidenciaLer,
    EvidenciaRegistrar,
    ItemProtocoloAtualizar,
    ItemProtocoloCriar,
    ItemProtocoloLer,
    MarcoProtocoloVincular,
    ProtocoloEvidenciaAtualizar,
    ProtocoloEvidenciaCriar,
    ProtocoloEvidenciaLer,
    StatusProtocoloLer,
)
from .modelos import LocalObra, ProgressoMarco
from .rotas import _exigir_acesso_ao_empreendimento
from .servicos import (
    atualizar_item_protocolo,
    atualizar_protocolo_evidencia,
    avaliar_protocolo_do_progresso,
    buscar_protocolo_evidencia,
    consultar_protocolo_do_marco,
    criar_item_protocolo,
    criar_protocolo_evidencia,
    exigir_marco_do_empreendimento,
    listar_protocolos_evidencia,
    registrar_evidencia_do_progresso,
    remover_item_protocolo,
    vincular_protocolo_ao_marco,
)

protocolos_router = APIRouter(
    prefix="/api/admin/protocolos-evidencia",
    tags=["protocolos de evidência"],
)
marcos_protocolos_router = APIRouter(
    prefix="/empreendimentos",
    tags=["protocolos de evidência"],
)


@protocolos_router.post("", response_model=ProtocoloEvidenciaLer, status_code=201)
async def cadastrar_protocolo(
    dados: ProtocoloEvidenciaCriar,
    session: Annotated[AsyncSession, Depends(get_db)],
    _: Annotated[Usuario, Depends(get_admin_ou_gestor)],
):
    return await criar_protocolo_evidencia(session, dados)


@protocolos_router.get("", response_model=list[ProtocoloEvidenciaLer])
async def consultar_protocolos(
    session: Annotated[AsyncSession, Depends(get_db)],
    _: Annotated[Usuario, Depends(get_admin_ou_gestor)],
):
    return await listar_protocolos_evidencia(session)


@protocolos_router.get("/{protocolo_id}", response_model=ProtocoloEvidenciaLer)
async def consultar_protocolo(
    protocolo_id: int,
    session: Annotated[AsyncSession, Depends(get_db)],
    _: Annotated[Usuario, Depends(get_admin_ou_gestor)],
):
    try:
        return await buscar_protocolo_evidencia(session, protocolo_id)
    except ValueError as erro:
        raise HTTPException(status_code=404, detail=str(erro)) from erro


@protocolos_router.patch("/{protocolo_id}", response_model=ProtocoloEvidenciaLer)
async def editar_protocolo(
    protocolo_id: int,
    dados: ProtocoloEvidenciaAtualizar,
    session: Annotated[AsyncSession, Depends(get_db)],
    _: Annotated[Usuario, Depends(get_admin_ou_gestor)],
):
    try:
        return await atualizar_protocolo_evidencia(session, protocolo_id, dados)
    except ValueError as erro:
        raise HTTPException(status_code=404, detail=str(erro)) from erro


@protocolos_router.post(
    "/{protocolo_id}/itens",
    response_model=ItemProtocoloLer,
    status_code=201,
)
async def cadastrar_item(
    protocolo_id: int,
    dados: ItemProtocoloCriar,
    session: Annotated[AsyncSession, Depends(get_db)],
    _: Annotated[Usuario, Depends(get_admin_ou_gestor)],
):
    try:
        return await criar_item_protocolo(session, protocolo_id, dados)
    except ValueError as erro:
        raise HTTPException(status_code=404, detail=str(erro)) from erro


@protocolos_router.patch(
    "/{protocolo_id}/itens/{item_id}",
    response_model=ItemProtocoloLer,
)
async def editar_item(
    protocolo_id: int,
    item_id: int,
    dados: ItemProtocoloAtualizar,
    session: Annotated[AsyncSession, Depends(get_db)],
    _: Annotated[Usuario, Depends(get_admin_ou_gestor)],
):
    try:
        return await atualizar_item_protocolo(session, protocolo_id, item_id, dados)
    except ValueError as erro:
        raise HTTPException(status_code=404, detail=str(erro)) from erro


@protocolos_router.delete(
    "/{protocolo_id}/itens/{item_id}",
    status_code=204,
)
async def excluir_item(
    protocolo_id: int,
    item_id: int,
    session: Annotated[AsyncSession, Depends(get_db)],
    _: Annotated[Usuario, Depends(get_admin_ou_gestor)],
):
    try:
        await remover_item_protocolo(session, protocolo_id, item_id)
    except ValueError as erro:
        raise HTTPException(status_code=404, detail=str(erro)) from erro
    return Response(status_code=204)


@marcos_protocolos_router.get(
    "/{empreendimento_id}/taxonomia/marcos/{marco_id}/protocolo",
    response_model=ProtocoloEvidenciaLer | None,
)
async def consultar_protocolo_marco(
    empreendimento_id: int,
    marco_id: int,
    session: Annotated[AsyncSession, Depends(get_db)],
    usuario: Annotated[Usuario, Depends(get_admin_ou_gestor)],
):
    await _exigir_acesso_ao_empreendimento(session, usuario, empreendimento_id)
    try:
        await exigir_marco_do_empreendimento(session, empreendimento_id, marco_id)
        return await consultar_protocolo_do_marco(session, marco_id)
    except ValueError as erro:
        raise HTTPException(status_code=404, detail=str(erro)) from erro


@marcos_protocolos_router.patch(
    "/{empreendimento_id}/taxonomia/marcos/{marco_id}/protocolo",
    response_model=ProtocoloEvidenciaLer | None,
)
async def alterar_protocolo_marco(
    empreendimento_id: int,
    marco_id: int,
    dados: MarcoProtocoloVincular,
    session: Annotated[AsyncSession, Depends(get_db)],
    usuario: Annotated[Usuario, Depends(get_admin_ou_gestor)],
):
    await _exigir_acesso_ao_empreendimento(session, usuario, empreendimento_id)
    try:
        await exigir_marco_do_empreendimento(session, empreendimento_id, marco_id)
        await vincular_protocolo_ao_marco(session, marco_id, dados)
        return await consultar_protocolo_do_marco(session, marco_id)
    except ValueError as erro:
        raise HTTPException(status_code=400, detail=str(erro)) from erro


async def _exigir_progresso_do_empreendimento(
    session: AsyncSession, empreendimento_id: int, progresso_id: int
) -> ProgressoMarco:
    progresso = await session.get(ProgressoMarco, progresso_id)
    local = await session.get(LocalObra, progresso.local_obra_id) if progresso is not None else None
    if local is None or local.empreendimento_id != empreendimento_id:
        raise HTTPException(status_code=404, detail="Progresso não pertence ao empreendimento")
    return progresso


@marcos_protocolos_router.get(
    "/{empreendimento_id}/progressos/{progresso_id}/protocolo",
    response_model=StatusProtocoloLer,
)
async def consultar_status_protocolo(
    empreendimento_id: int,
    progresso_id: int,
    session: Annotated[AsyncSession, Depends(get_db)],
    usuario: Annotated[Usuario, Depends(get_admin_ou_gestor)],
):
    await _exigir_acesso_ao_empreendimento(session, usuario, empreendimento_id)
    await _exigir_progresso_do_empreendimento(session, empreendimento_id, progresso_id)
    return await avaliar_protocolo_do_progresso(session, progresso_id)


@marcos_protocolos_router.post(
    "/{empreendimento_id}/progressos/{progresso_id}/evidencias",
    response_model=EvidenciaLer,
    status_code=201,
)
async def cadastrar_evidencia(
    empreendimento_id: int,
    progresso_id: int,
    dados: EvidenciaRegistrar,
    session: Annotated[AsyncSession, Depends(get_db)],
    usuario: Annotated[Usuario, Depends(get_admin_ou_gestor)],
):
    await _exigir_acesso_ao_empreendimento(session, usuario, empreendimento_id)
    await _exigir_progresso_do_empreendimento(session, empreendimento_id, progresso_id)
    try:
        return await registrar_evidencia_do_progresso(
            session, progresso_id, dados, usuario_id=usuario.id
        )
    except ValueError as erro:
        raise HTTPException(status_code=400, detail=str(erro)) from erro
