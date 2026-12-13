"""Operações transacionais do Epic 1; os futuros routers usam a mesma sessão.

Quem chama confirma ou desfaz a transação. No FastAPI, get_db já faz isso.
"""

import uuid
from datetime import UTC, datetime
from decimal import ROUND_HALF_UP, Decimal

from sqlalchemy import func, select
from sqlalchemy.ext.asyncio import AsyncSession
from sqlalchemy.orm import selectinload

from backend.modulos.evidencias.modulos import ItemProtocolo, ProtocoloEvidencia
from backend.modulos.usuarios.modelos import Usuario

from .esquemas import (
    EmpreendimentoAtualizar,
    EmpreendimentoCriar,
    EmpreendimentoVitrineConfigAtualizar,
    EtapaAtualizar,
    EtapaCriar,
    EvidenciaCriar,
    EvidenciaRegistrar,
    ItemProtocoloAtualizar,
    ItemProtocoloCriar,
    LeadConstrutoraCriar,
    LocalAtualizar,
    LocalCriar,
    LocalHierarquiaLer,
    LocalLer,
    MarcoAtualizar,
    MarcoCriar,
    MarcoProtocoloVincular,
    ProgressoMarcoCriar,
    ProtocoloEvidenciaAtualizar,
    ProtocoloEvidenciaCriar,
    PublicacaoCriar,
    TaxonomiaConfigurar,
    TaxonomiaCriar,
    TaxonomiaPersonalizar,
)
from .modelos import (
    Empreendimento,
    Etapa,
    Evidencia,
    HistoricoProgressoMarco,
    LeadConstrutora,
    LocalObra,
    Marco,
    ProgressoMarco,
    Publicacao,
    PublicacaoEvidencia,
    Taxonomia,
    UsuarioEmpreendimento,
    UsuarioUnidade,
)
from .regras import (
    EstadoMarco,
    EstadoProtocolo,
    Papel,
    TipoLocal,
    calcular_progresso,
    validar_transicao,
)


def _em_utc(valor: datetime) -> datetime:
    """Normaliza datas do banco, inclusive as sem fuso devolvidas pelo SQLite."""
    if valor.tzinfo is None:
        return valor.replace(tzinfo=UTC)
    return valor.astimezone(UTC)


async def _exigir(session: AsyncSession, classe, identificador: int):
    obj = await session.get(classe, identificador)
    if obj is None:
        raise ValueError(f"{classe.__name__} inexistente: {identificador}")
    return obj


async def _exigir_taxonomia_editavel(session: AsyncSession, taxonomia_id: int) -> Taxonomia:
    taxonomia = await _exigir(session, Taxonomia, taxonomia_id)
    if taxonomia.is_padrao and taxonomia.empreendimento_id is None:
        raise ValueError("Taxonomia padrão deve ser personalizada antes de ser alterada")
    return taxonomia


async def criar_empreendimento(session: AsyncSession, dados: EmpreendimentoCriar) -> Empreendimento:
    empreendimento = Empreendimento(**dados.model_dump(mode="json"))
    session.add(empreendimento)
    await session.flush()
    await session.refresh(empreendimento)
    return empreendimento


async def listar_empreendimentos(session: AsyncSession) -> list[Empreendimento]:
    return list(
        (
            await session.scalars(
                select(Empreendimento).order_by(
                    Empreendimento.criado_em.desc(), Empreendimento.id.desc()
                )
            )
        ).all()
    )


async def listar_empreendimentos_do_gestor(
    session: AsyncSession, usuario_id: int
) -> list[Empreendimento]:
    consulta = (
        select(Empreendimento)
        .join(UsuarioEmpreendimento)
        .where(UsuarioEmpreendimento.usuario_id == usuario_id)
        .order_by(Empreendimento.criado_em.desc(), Empreendimento.id.desc())
    )
    return list((await session.scalars(consulta)).all())


async def buscar_empreendimento(session: AsyncSession, empreendimento_id: int) -> Empreendimento:
    return await _exigir(session, Empreendimento, empreendimento_id)


async def atualizar_empreendimento(
    session: AsyncSession,
    empreendimento_id: int,
    dados: EmpreendimentoAtualizar,
) -> Empreendimento:
    empreendimento = await buscar_empreendimento(session, empreendimento_id)
    alteracoes = dados.model_dump(exclude_unset=True, mode="json")

    for campo, valor in alteracoes.items():
        setattr(empreendimento, campo, valor)

    empreendimento.atualizado_em = datetime.now(UTC)
    await session.flush()
    await session.refresh(empreendimento)
    return empreendimento


async def atualizar_vitrine_empreendimento(
    session: AsyncSession,
    empreendimento_id: int,
    dados: EmpreendimentoVitrineConfigAtualizar,
) -> Empreendimento:
    empreendimento = await buscar_empreendimento(session, empreendimento_id)
    alteracoes = dados.model_dump(exclude_unset=True)
    for campo, valor in alteracoes.items():
        setattr(empreendimento, campo, valor)
    empreendimento.atualizado_em = datetime.now(UTC)
    await session.flush()
    await session.refresh(empreendimento)
    return empreendimento


async def _validar_pai_local(
    session: AsyncSession,
    tipo: TipoLocal,
    parent_id: int | None,
    empreendimento_id: int,
    *,
    movido_id: int | None = None,
) -> None:
    pai = await _exigir(session, LocalObra, parent_id) if parent_id is not None else None
    if pai is not None and pai.empreendimento_id != empreendimento_id:
        raise ValueError("Pai e filho devem pertencer ao mesmo empreendimento")

    if movido_id is not None:
        visitados = {movido_id}
        ancestral = pai
        while ancestral is not None:
            if ancestral.id in visitados:
                raise ValueError("Ciclo detectado na estrutura física do empreendimento")
            if ancestral.empreendimento_id != empreendimento_id:
                raise ValueError("Pai e filho devem pertencer ao mesmo empreendimento")
            visitados.add(ancestral.id)
            ancestral = (
                await _exigir(session, LocalObra, ancestral.parent_id)
                if ancestral.parent_id is not None
                else None
            )

    tipo_pai = TipoLocal(pai.tipo) if pai is not None else None
    if tipo_pai is TipoLocal.UNIDADE:
        raise ValueError("Unidade não pode possuir filhos")
    if tipo is TipoLocal.TORRE and tipo_pai is not None:
        raise ValueError("Torre não pode possuir pai")
    if tipo is TipoLocal.BLOCO and tipo_pai is not None:
        raise ValueError("Bloco não pode possuir pai")
    if tipo is TipoLocal.PAVIMENTO and tipo_pai not in {TipoLocal.TORRE, TipoLocal.BLOCO}:
        raise ValueError("Pavimento deve possuir torre ou bloco como pai")
    if tipo is TipoLocal.UNIDADE and tipo_pai is not TipoLocal.PAVIMENTO:
        raise ValueError("Unidade deve possuir pavimento como pai")


async def criar_local(session: AsyncSession, dados: LocalCriar) -> LocalObra:
    await _exigir(session, Empreendimento, dados.empreendimento_id)
    await _validar_pai_local(session, dados.tipo, dados.parent_id, dados.empreendimento_id)
    local = LocalObra(**dados.model_dump())
    session.add(local)
    await session.flush()
    await session.refresh(local)
    return local


async def buscar_local(session: AsyncSession, local_id: int) -> LocalObra:
    return await _exigir(session, LocalObra, local_id)


async def atualizar_local(
    session: AsyncSession,
    empreendimento_id: int,
    local_id: int,
    dados: LocalAtualizar,
) -> LocalObra:
    local = await buscar_local(session, local_id)
    if local.empreendimento_id != empreendimento_id:
        raise ValueError("Local não pertence ao empreendimento")

    local.nome = dados.nome
    local.ordem = dados.ordem
    local.atualizado_em = datetime.now(UTC)
    await session.flush()
    await session.refresh(local)
    return local


async def listar_locais(
    session: AsyncSession, empreendimento_id: int, *, parent_id: int | None = None
) -> list[LocalObra]:
    await _exigir(session, Empreendimento, empreendimento_id)
    consulta = select(LocalObra).where(
        LocalObra.empreendimento_id == empreendimento_id,
        LocalObra.parent_id == parent_id,
    )
    return list((await session.scalars(consulta.order_by(LocalObra.ordem, LocalObra.id))).all())


async def listar_estrutura_fisica(
    session: AsyncSession, empreendimento_id: int
) -> list[LocalHierarquiaLer]:
    await _exigir(session, Empreendimento, empreendimento_id)
    locais = list(
        (
            await session.scalars(
                select(LocalObra)
                .where(LocalObra.empreendimento_id == empreendimento_id)
                .order_by(LocalObra.ordem, LocalObra.id)
            )
        ).all()
    )
    nos = {
        local.id: LocalHierarquiaLer(
            **LocalLer.model_validate(local).model_dump(),
            filhos=[],
        )
        for local in locais
    }
    raizes: list[LocalHierarquiaLer] = []

    for local in locais:
        no = nos[local.id]
        if local.parent_id is None:
            raizes.append(no)
        else:
            pai = nos.get(local.parent_id)
            if pai is not None:
                pai.filhos.append(no)

    return raizes


async def mover_local(session: AsyncSession, local_id: int, parent_id: int | None) -> LocalObra:
    local = await session.scalar(
        select(LocalObra).where(LocalObra.id == local_id).with_for_update()
    )
    if local is None:
        raise ValueError("Local inexistente")
    await _validar_pai_local(
        session, TipoLocal(local.tipo), parent_id, local.empreendimento_id, movido_id=local.id
    )
    local.parent_id = parent_id
    await session.flush()
    return local


async def criar_taxonomia(session: AsyncSession, dados: TaxonomiaCriar) -> Taxonomia:
    if dados.is_padrao and dados.empreendimento_id is not None:
        raise ValueError("Taxonomia padrão não deve pertencer a um empreendimento")
    if not dados.is_padrao and dados.empreendimento_id is None:
        raise ValueError("Taxonomia personalizada deve pertencer a um empreendimento")
    if dados.empreendimento_id is not None:
        await _exigir(session, Empreendimento, dados.empreendimento_id)
        existente = await session.scalar(
            select(Taxonomia).where(Taxonomia.empreendimento_id == dados.empreendimento_id)
        )
        if existente is not None:
            raise ValueError("Empreendimento já possui taxonomia")

    taxonomia = Taxonomia(**dados.model_dump())
    session.add(taxonomia)
    await session.flush()
    await session.refresh(taxonomia)
    return taxonomia


async def buscar_taxonomia(session: AsyncSession, taxonomia_id: int) -> Taxonomia:
    return await _exigir(session, Taxonomia, taxonomia_id)


async def listar_taxonomias_disponiveis(session: AsyncSession) -> list[Taxonomia]:
    return list(
        (
            await session.scalars(
                select(Taxonomia)
                .where(Taxonomia.is_padrao.is_(True), Taxonomia.empreendimento_id.is_(None))
                .order_by(Taxonomia.nome, Taxonomia.id)
            )
        ).all()
    )


async def configurar_taxonomia(
    session: AsyncSession, empreendimento_id: int, dados: TaxonomiaConfigurar
) -> Taxonomia:
    return await personalizar_taxonomia(
        session,
        empreendimento_id,
        TaxonomiaPersonalizar(
            origem_taxonomia_id=dados.origem_taxonomia_id,
            nome=dados.nome,
            descricao=dados.descricao,
        ),
    )


async def buscar_taxonomia_do_empreendimento(
    session: AsyncSession, empreendimento_id: int
) -> Taxonomia:
    await _exigir(session, Empreendimento, empreendimento_id)
    taxonomia = await session.scalar(
        select(Taxonomia).where(Taxonomia.empreendimento_id == empreendimento_id)
    )
    if taxonomia is None:
        raise ValueError("Empreendimento não possui taxonomia")
    return taxonomia


async def exigir_taxonomia_do_empreendimento(
    session: AsyncSession, empreendimento_id: int, taxonomia_id: int
) -> Taxonomia:
    taxonomia = await session.scalar(
        select(Taxonomia).where(
            Taxonomia.id == taxonomia_id,
            Taxonomia.empreendimento_id == empreendimento_id,
        )
    )
    if taxonomia is None:
        raise ValueError("Taxonomia não pertence ao empreendimento")
    return taxonomia


async def personalizar_taxonomia(
    session: AsyncSession, empreendimento_id: int, dados: TaxonomiaPersonalizar
) -> Taxonomia:
    await _exigir(session, Empreendimento, empreendimento_id)
    existente = await session.scalar(
        select(Taxonomia).where(Taxonomia.empreendimento_id == empreendimento_id)
    )
    if existente is not None:
        raise ValueError("Empreendimento já possui taxonomia personalizada")

    origem = await _exigir(session, Taxonomia, dados.origem_taxonomia_id)
    if origem.empreendimento_id == empreendimento_id:
        raise ValueError("Origem já pertence ao empreendimento informado")
    copia = Taxonomia(
        empreendimento_id=empreendimento_id,
        origem_taxonomia_id=origem.id,
        nome=dados.nome or origem.nome,
        descricao=dados.descricao if dados.descricao is not None else origem.descricao,
        is_padrao=False,
    )
    session.add(copia)
    await session.flush()

    etapas_origem = list(
        (
            await session.scalars(
                select(Etapa)
                .where(Etapa.taxonomia_id == origem.id)
                .order_by(Etapa.parent_id.is_not(None), Etapa.parent_id, Etapa.ordem, Etapa.id)
            )
        ).all()
    )
    mapa_etapas: dict[int, int] = {}
    for etapa_origem in etapas_origem:
        etapa = Etapa(
            taxonomia_id=copia.id,
            parent_id=mapa_etapas.get(etapa_origem.parent_id),
            nome=etapa_origem.nome,
            descricao_tecnica=etapa_origem.descricao_tecnica,
            descricao_cliente=etapa_origem.descricao_cliente,
            ordem=etapa_origem.ordem,
            peso=etapa_origem.peso,
        )
        session.add(etapa)
        await session.flush()
        mapa_etapas[etapa_origem.id] = etapa.id

    if mapa_etapas:
        marcos = list(
            (
                await session.scalars(
                    select(Marco)
                    .where(Marco.etapa_id.in_(list(mapa_etapas)))
                    .order_by(Marco.etapa_id, Marco.ordem, Marco.id)
                )
            ).all()
        )
        session.add_all(
            Marco(
                etapa_id=mapa_etapas[marco.etapa_id],
                nome=marco.nome,
                descricao_tecnica=marco.descricao_tecnica,
                descricao_cliente=marco.descricao_cliente,
                ordem=marco.ordem,
                peso=marco.peso,
            )
            for marco in marcos
        )

    await session.flush()
    await session.refresh(copia)
    return copia


async def _validar_pai_etapa(
    session: AsyncSession, taxonomia_id: int, parent_id: int | None, *, movida_id: int | None = None
) -> None:
    if parent_id is None:
        return
    pai = await _exigir(session, Etapa, parent_id)
    if pai.taxonomia_id != taxonomia_id:
        raise ValueError("Etapa pai pertence a outra taxonomia")
    if pai.parent_id is not None:
        raise ValueError("A V1 permite apenas etapa e subetapa")
    if movida_id is not None:
        if parent_id == movida_id:
            raise ValueError("Uma etapa não pode ser seu próprio pai")
        filhos = (await session.scalars(select(Etapa.id).where(Etapa.parent_id == movida_id))).all()
        if filhos:
            raise ValueError("Mover esta etapa aprofundaria suas subetapas")


async def criar_etapa(session: AsyncSession, dados: EtapaCriar) -> Etapa:
    await _exigir_taxonomia_editavel(session, dados.taxonomia_id)
    await _validar_pai_etapa(session, dados.taxonomia_id, dados.parent_id)
    etapa = Etapa(**dados.model_dump())
    session.add(etapa)
    await session.flush()
    return etapa


async def atualizar_etapa(session: AsyncSession, etapa_id: int, dados: EtapaAtualizar) -> Etapa:
    etapa = await session.scalar(select(Etapa).where(Etapa.id == etapa_id).with_for_update())
    if etapa is None:
        raise ValueError("Etapa inexistente")
    await _exigir_taxonomia_editavel(session, etapa.taxonomia_id)

    alteracoes = dados.model_dump(exclude_unset=True)
    if "parent_id" in alteracoes:
        await _validar_pai_etapa(
            session, etapa.taxonomia_id, alteracoes["parent_id"], movida_id=etapa.id
        )

    for campo, valor in alteracoes.items():
        setattr(etapa, campo, valor)

    await session.flush()
    await session.refresh(etapa)
    return etapa


async def listar_etapas(
    session: AsyncSession, taxonomia_id: int, *, parent_id: int | None = None
) -> list[Etapa]:
    await _exigir(session, Taxonomia, taxonomia_id)
    return list(
        (
            await session.scalars(
                select(Etapa)
                .where(Etapa.taxonomia_id == taxonomia_id, Etapa.parent_id == parent_id)
                .order_by(Etapa.ordem, Etapa.id)
            )
        ).all()
    )


async def exigir_etapa_do_empreendimento(
    session: AsyncSession, empreendimento_id: int, etapa_id: int
) -> Etapa:
    etapa = await session.scalar(
        select(Etapa)
        .join(Taxonomia)
        .where(
            Etapa.id == etapa_id,
            Taxonomia.empreendimento_id == empreendimento_id,
        )
    )
    if etapa is None:
        raise ValueError("Etapa não pertence ao empreendimento")
    return etapa


async def mover_etapa(session: AsyncSession, etapa_id: int, parent_id: int | None) -> Etapa:
    etapa = await session.scalar(select(Etapa).where(Etapa.id == etapa_id).with_for_update())
    if etapa is None:
        raise ValueError("Etapa inexistente")
    await _exigir_taxonomia_editavel(session, etapa.taxonomia_id)
    await _validar_pai_etapa(session, etapa.taxonomia_id, parent_id, movida_id=etapa.id)
    etapa.parent_id = parent_id
    await session.flush()
    return etapa


async def criar_marco(session: AsyncSession, dados: MarcoCriar) -> Marco:
    etapa = await _exigir(session, Etapa, dados.etapa_id)
    await _exigir_taxonomia_editavel(session, etapa.taxonomia_id)
    marco = Marco(**dados.model_dump())
    session.add(marco)
    await session.flush()
    await session.refresh(marco)
    return marco


async def atualizar_marco(session: AsyncSession, marco_id: int, dados: MarcoAtualizar) -> Marco:
    marco = await session.scalar(select(Marco).where(Marco.id == marco_id).with_for_update())
    if marco is None:
        raise ValueError("Marco inexistente")
    etapa = await _exigir(session, Etapa, marco.etapa_id)
    await _exigir_taxonomia_editavel(session, etapa.taxonomia_id)

    for campo, valor in dados.model_dump(exclude_unset=True).items():
        setattr(marco, campo, valor)

    await session.flush()
    await session.refresh(marco)
    return marco


async def listar_marcos(session: AsyncSession, etapa_id: int) -> list[Marco]:
    await _exigir(session, Etapa, etapa_id)
    return list(
        (
            await session.scalars(
                select(Marco)
                .where(Marco.etapa_id == etapa_id)
                .options(
                    selectinload(Marco.protocolos_evidencia).selectinload(ProtocoloEvidencia.itens)
                )
                .order_by(Marco.ordem, Marco.id)
            )
        )
        .unique()
        .all()
    )


async def exigir_marco_do_empreendimento(
    session: AsyncSession, empreendimento_id: int, marco_id: int
) -> Marco:
    marco = await session.scalar(
        select(Marco)
        .join(Etapa)
        .join(Taxonomia)
        .where(
            Marco.id == marco_id,
            Taxonomia.empreendimento_id == empreendimento_id,
        )
    )
    if marco is None:
        raise ValueError("Marco não pertence ao empreendimento")
    return marco


async def vincular_gestor(
    session: AsyncSession, usuario_id: int, empreendimento_id: int
) -> UsuarioEmpreendimento:
    usuario = await _exigir(session, Usuario, usuario_id)
    await _exigir(session, Empreendimento, empreendimento_id)
    if not usuario.ativo or usuario.papel != Papel.GESTOR:
        raise ValueError("Gestor deve estar ativo e ter papel GESTOR")
    vinculo = UsuarioEmpreendimento(usuario_id=usuario_id, empreendimento_id=empreendimento_id)
    session.add(vinculo)
    await session.flush()
    return vinculo


class ProtocoloIncompletoError(ValueError):
    def __init__(self, pendencias: list[str]):
        self.pendencias = pendencias
        super().__init__("Não foi possível concluir o marco. Pendências: " + "; ".join(pendencias))


async def criar_protocolo_evidencia(
    session: AsyncSession, dados: ProtocoloEvidenciaCriar
) -> ProtocoloEvidencia:
    protocolo = ProtocoloEvidencia(**dados.model_dump(), itens=[])
    session.add(protocolo)
    await session.flush()
    return await buscar_protocolo_evidencia(session, protocolo.id)


async def buscar_protocolo_evidencia(
    session: AsyncSession, protocolo_id: int
) -> ProtocoloEvidencia:
    protocolo = await session.scalar(
        select(ProtocoloEvidencia)
        .where(ProtocoloEvidencia.id == protocolo_id)
        .execution_options(populate_existing=True)
        .options(selectinload(ProtocoloEvidencia.itens))
    )
    if protocolo is None:
        raise ValueError("Protocolo de evidências inexistente")
    return protocolo


async def listar_protocolos_evidencia(session: AsyncSession) -> list[ProtocoloEvidencia]:
    return list(
        (
            await session.scalars(
                select(ProtocoloEvidencia)
                .options(selectinload(ProtocoloEvidencia.itens))
                .order_by(ProtocoloEvidencia.nome, ProtocoloEvidencia.id)
            )
        )
        .unique()
        .all()
    )


async def atualizar_protocolo_evidencia(
    session: AsyncSession,
    protocolo_id: int,
    dados: ProtocoloEvidenciaAtualizar,
) -> ProtocoloEvidencia:
    protocolo = await buscar_protocolo_evidencia(session, protocolo_id)
    for campo, valor in dados.model_dump(exclude_unset=True).items():
        setattr(protocolo, campo, valor)
    protocolo.atualizado_em = datetime.now(UTC)
    await session.flush()
    return protocolo


async def criar_item_protocolo(
    session: AsyncSession, protocolo_id: int, dados: ItemProtocoloCriar
) -> ItemProtocolo:
    await _exigir(session, ProtocoloEvidencia, protocolo_id)
    item = ItemProtocolo(protocolo_id=protocolo_id, **dados.model_dump())
    session.add(item)
    await session.flush()
    await session.refresh(item)
    return item


async def atualizar_item_protocolo(
    session: AsyncSession,
    protocolo_id: int,
    item_id: int,
    dados: ItemProtocoloAtualizar,
) -> ItemProtocolo:
    item = await session.scalar(
        select(ItemProtocolo)
        .where(ItemProtocolo.id == item_id, ItemProtocolo.protocolo_id == protocolo_id)
        .with_for_update()
    )
    if item is None:
        raise ValueError("Item não pertence ao protocolo")
    for campo, valor in dados.model_dump(exclude_unset=True).items():
        setattr(item, campo, valor)
    item.atualizado_em = datetime.now(UTC)
    await session.flush()
    await session.refresh(item)
    return item


async def remover_item_protocolo(session: AsyncSession, protocolo_id: int, item_id: int) -> None:
    item = await session.scalar(
        select(ItemProtocolo).where(
            ItemProtocolo.id == item_id,
            ItemProtocolo.protocolo_id == protocolo_id,
        )
    )
    if item is None:
        raise ValueError("Item não pertence ao protocolo")
    await session.delete(item)
    await session.flush()


async def vincular_protocolo_ao_marco(
    session: AsyncSession,
    marco_id: int,
    dados: MarcoProtocoloVincular,
) -> Marco:
    marco = await session.scalar(select(Marco).where(Marco.id == marco_id).with_for_update())
    if marco is None:
        raise ValueError("Marco inexistente")
    protocolos_atuais = await session.scalars(
        select(ProtocoloEvidencia).where(ProtocoloEvidencia.marco_id == marco_id)
    )
    for protocolo_atual in protocolos_atuais:
        protocolo_atual.marco_id = None
    if dados.protocolo_evidencia_id is not None:
        protocolo = await _exigir(session, ProtocoloEvidencia, dados.protocolo_evidencia_id)
        protocolo.marco_id = marco_id
    await session.flush()
    return marco


async def consultar_protocolo_do_marco(
    session: AsyncSession, marco_id: int
) -> ProtocoloEvidencia | None:
    await _exigir(session, Marco, marco_id)
    return await session.scalar(
        select(ProtocoloEvidencia)
        .where(ProtocoloEvidencia.marco_id == marco_id)
        .options(selectinload(ProtocoloEvidencia.itens))
    )


async def avaliar_protocolo_do_progresso(
    session: AsyncSession, progresso_id: int
) -> dict[str, object]:
    progresso = await session.scalar(
        select(ProgressoMarco)
        .where(ProgressoMarco.id == progresso_id)
        .execution_options(populate_existing=True)
        .options(
            selectinload(ProgressoMarco.marco)
            .selectinload(Marco.protocolos_evidencia)
            .selectinload(ProtocoloEvidencia.itens)
        )
    )
    if progresso is None:
        raise ValueError("Progresso inexistente")

    protocolo = next(iter(progresso.marco.protocolos_evidencia), None)
    if protocolo is None:
        return {
            "estado": EstadoProtocolo.SEM_PROTOCOLO,
            "protocolo": None,
            "quantidade_registrada": 0,
            "quantidade_minima": 0,
            "quantidade_atendida": True,
            "itens": [],
            "itens_obrigatorios_pendentes": [],
            "pendencias": [],
        }

    evidencias = list(
        (
            await session.scalars(
                select(Evidencia).where(Evidencia.progresso_marco_id == progresso_id)
            )
        ).all()
    )
    contagem_por_item: dict[int, int] = {}
    for evidencia in evidencias:
        if evidencia.item_protocolo_id is not None:
            contagem_por_item[evidencia.item_protocolo_id] = (
                contagem_por_item.get(evidencia.item_protocolo_id, 0) + 1
            )

    itens = [
        {
            "id": item.id,
            "nome": item.nome,
            "descricao": item.descricao,
            "obrigatorio": item.obrigatorio,
            "ordem": item.ordem,
            "concluido": contagem_por_item.get(item.id, 0) > 0,
            "evidencias_registradas": contagem_por_item.get(item.id, 0),
        }
        for item in protocolo.itens
    ]
    pendentes = [item for item in itens if item["obrigatorio"] and not item["concluido"]]
    quantidade = len(evidencias)
    quantidade_atendida = quantidade >= protocolo.quantidade_minima
    pendencias = []
    if not quantidade_atendida:
        pendencias.append(
            f"quantidade mínima: {quantidade} de {protocolo.quantidade_minima} evidências"
        )
    pendencias.extend(f"item obrigatório sem evidência: {item['nome']}" for item in pendentes)
    return {
        "estado": EstadoProtocolo.COMPLETO if not pendencias else EstadoProtocolo.INCOMPLETO,
        "protocolo": protocolo,
        "quantidade_registrada": quantidade,
        "quantidade_minima": protocolo.quantidade_minima,
        "quantidade_atendida": quantidade_atendida,
        "itens": itens,
        "itens_obrigatorios_pendentes": pendentes,
        "pendencias": pendencias,
    }


async def vincular_comprador(
    session: AsyncSession, usuario_id: int, local_id: int
) -> UsuarioUnidade:
    usuario = await _exigir(session, Usuario, usuario_id)
    local = await _exigir(session, LocalObra, local_id)
    if not usuario.ativo or usuario.papel != Papel.COMPRADOR or local.tipo != TipoLocal.UNIDADE:
        raise ValueError("Vínculo requer comprador ativo e local do tipo UNIDADE")
    existente = await session.get(UsuarioUnidade, (usuario_id, local_id))
    if existente is not None:
        return existente
    vinculo = UsuarioUnidade(usuario_id=usuario_id, local_obra_id=local_id)
    session.add(vinculo)
    await session.flush()
    return vinculo


async def listar_compradores_da_unidade(
    session: AsyncSession, local_id: int
) -> list[UsuarioUnidade]:
    local = await _exigir(session, LocalObra, local_id)
    if local.tipo != TipoLocal.UNIDADE:
        raise ValueError("Vínculo requer local do tipo UNIDADE")
    return list(
        (
            await session.scalars(
                select(UsuarioUnidade)
                .where(UsuarioUnidade.local_obra_id == local_id)
                .order_by(UsuarioUnidade.usuario_id)
            )
        ).all()
    )


async def pode_gerir(session: AsyncSession, usuario_id: int, empreendimento_id: int) -> bool:
    usuario = await session.get(Usuario, usuario_id)
    if usuario is None or not usuario.ativo:
        return False
    if usuario.papel == Papel.ADMIN:
        return True
    if usuario.papel != Papel.GESTOR:
        return False
    return await session.get(UsuarioEmpreendimento, (usuario_id, empreendimento_id)) is not None


async def pode_ler_unidade(session: AsyncSession, usuario_id: int, local_id: int) -> bool:
    usuario = await session.get(Usuario, usuario_id)
    if usuario is None or not usuario.ativo or usuario.papel != Papel.COMPRADOR:
        return False
    return await session.get(UsuarioUnidade, (usuario_id, local_id)) is not None


async def criar_progresso(session: AsyncSession, dados: ProgressoMarcoCriar) -> ProgressoMarco:
    local = await _exigir(session, LocalObra, dados.local_obra_id)
    if local.tipo != TipoLocal.UNIDADE:
        raise ValueError("O progresso só pode ser registrado em uma unidade")
    marco = await _exigir(session, Marco, dados.marco_id)
    etapa = await _exigir(session, Etapa, marco.etapa_id)
    taxonomia = await _exigir(session, Taxonomia, etapa.taxonomia_id)
    if taxonomia.empreendimento_id != local.empreendimento_id:
        raise ValueError("Marco e unidade pertencem a empreendimentos diferentes")
    existente = await session.scalar(
        select(ProgressoMarco).where(
            ProgressoMarco.local_obra_id == dados.local_obra_id,
            ProgressoMarco.marco_id == dados.marco_id,
        )
    )
    if existente is not None:
        return existente
    progresso = ProgressoMarco(**dados.model_dump())
    session.add(progresso)
    await session.flush()
    await session.refresh(progresso)
    return progresso


async def listar_marcos_progresso_unidade(
    session: AsyncSession, empreendimento_id: int, local_id: int
) -> list[dict]:
    local = await _exigir(session, LocalObra, local_id)
    if local.empreendimento_id != empreendimento_id:
        raise ValueError("Local não pertence ao empreendimento")
    if local.tipo != TipoLocal.UNIDADE:
        raise ValueError("O progresso detalhado por marco só está disponível para unidades")

    taxonomia = await session.scalar(
        select(Taxonomia).where(Taxonomia.empreendimento_id == empreendimento_id)
    )
    if taxonomia is None:
        return []

    linhas = (
        await session.execute(
            select(
                Marco.id,
                Etapa.id,
                Etapa.nome,
                Marco.nome,
                Marco.ordem,
                ProgressoMarco.id,
                ProgressoMarco.status,
                ProgressoMarco.iniciado_em,
                ProgressoMarco.concluido_em,
            )
            .join(Etapa, Marco.etapa_id == Etapa.id)
            .outerjoin(
                ProgressoMarco,
                (ProgressoMarco.marco_id == Marco.id)
                & (ProgressoMarco.local_obra_id == local_id),
            )
            .where(Etapa.taxonomia_id == taxonomia.id)
            .order_by(Etapa.ordem, Etapa.id, Marco.ordem, Marco.id)
        )
    ).all()

    return [
        {
            "marco_id": marco_id,
            "etapa_id": etapa_id,
            "etapa_nome": etapa_nome,
            "marco_nome": marco_nome,
            "ordem": ordem,
            "progresso_id": progresso_id,
            "status": EstadoMarco(status) if status is not None else EstadoMarco.NAO_INICIADO,
            "iniciado_em": iniciado_em,
            "concluido_em": concluido_em,
        }
        for (
            marco_id,
            etapa_id,
            etapa_nome,
            marco_nome,
            ordem,
            progresso_id,
            status,
            iniciado_em,
            concluido_em,
        ) in linhas
    ]


async def alterar_estado(
    session: AsyncSession,
    progresso_id: int,
    novo: EstadoMarco,
    *,
    agora: datetime | None = None,
    usuario_id: int | None = None,
    observacao: str | None = None,
) -> ProgressoMarco:
    progresso = await session.scalar(
        select(ProgressoMarco).where(ProgressoMarco.id == progresso_id).with_for_update()
    )
    if progresso is None:
        raise ValueError("Progresso inexistente")
    validar_transicao(EstadoMarco(progresso.status), novo)
    anterior = EstadoMarco(progresso.status)
    percentual_anterior = progresso.percentual_execucao
    instante = _em_utc(agora or datetime.now(UTC))
    if novo == EstadoMarco.EM_ANDAMENTO:
        progresso.iniciado_em = progresso.iniciado_em or instante
        progresso.concluido_em = None
    else:
        iniciado_em = _em_utc(progresso.iniciado_em) if progresso.iniciado_em else None
        if iniciado_em is None or instante < iniciado_em:
            raise ValueError("Conclusão deve ocorrer após o início")
        progresso.concluido_em = instante
    progresso.status = novo
    if usuario_id is not None:
        session.add(
            HistoricoProgressoMarco(
                progresso_marco_id=progresso.id,
                status_anterior=anterior,
                status_novo=novo,
                percentual_anterior=percentual_anterior,
                percentual_novo=progresso.percentual_execucao,
                alterado_por=usuario_id,
                alterado_em=instante,
                observacao=observacao,
            )
        )
    await session.flush()
    await session.refresh(progresso)
    return progresso


async def iniciar_progresso(
    session: AsyncSession, progresso_id: int, *, usuario_id: int
) -> ProgressoMarco:
    progresso = await _exigir(session, ProgressoMarco, progresso_id)
    if not await pode_gerir_empreendimento_do_progresso(session, usuario_id, progresso):
        raise ValueError("Usuário não pode alterar este progresso")
    return await alterar_estado(
        session, progresso_id, EstadoMarco.EM_ANDAMENTO, usuario_id=usuario_id
    )


async def concluir_progresso(
    session: AsyncSession, progresso_id: int, *, usuario_id: int
) -> ProgressoMarco:
    progresso = await _exigir(session, ProgressoMarco, progresso_id)
    if not await pode_gerir_empreendimento_do_progresso(session, usuario_id, progresso):
        raise ValueError("Usuário não pode alterar este progresso")
    # Importação tardia evita ciclo entre o service de domínio e o de evidências.
    from backend.modulos.evidencias.servicos import validar_conclusao_progresso

    await validar_conclusao_progresso(session, progresso_id)
    # A máquina de estados exige EM_ANDAMENTO e preserva iniciado_em.
    return await alterar_estado(session, progresso_id, EstadoMarco.CONCLUIDO, usuario_id=usuario_id)


async def reabrir_progresso(
    session: AsyncSession, progresso_id: int, *, usuario_id: int
) -> ProgressoMarco:
    progresso = await _exigir(session, ProgressoMarco, progresso_id)
    if not await pode_gerir_empreendimento_do_progresso(session, usuario_id, progresso):
        raise ValueError("Usuário não pode alterar este progresso")
    # A máquina de estados restringe a reabertura a CONCLUIDO -> EM_ANDAMENTO.
    return await alterar_estado(
        session, progresso_id, EstadoMarco.EM_ANDAMENTO, usuario_id=usuario_id
    )


async def listar_historico_progresso(
    session: AsyncSession, progresso_id: int, *, usuario_id: int
) -> list[HistoricoProgressoMarco]:
    progresso = await _exigir(session, ProgressoMarco, progresso_id)
    if not await pode_gerir_empreendimento_do_progresso(session, usuario_id, progresso):
        raise ValueError("Usuário não pode consultar este progresso")
    return list(
        await session.scalars(
            select(HistoricoProgressoMarco)
            .where(HistoricoProgressoMarco.progresso_marco_id == progresso_id)
            .order_by(HistoricoProgressoMarco.alterado_em, HistoricoProgressoMarco.id)
        )
    )


async def calcular_progresso_etapa(
    session: AsyncSession, etapa_id: int, local_id: int, *, usuario_id: int
) -> dict[str, int]:
    etapa = await _exigir(session, Etapa, etapa_id)
    local = await _exigir(session, LocalObra, local_id)
    if local.tipo != TipoLocal.UNIDADE:
        raise ValueError("O progresso por etapa só pode ser consultado em uma unidade")
    if not await pode_gerir(session, usuario_id, local.empreendimento_id):
        raise ValueError("Usuário não pode consultar este progresso")
    taxonomia = await _exigir(session, Taxonomia, etapa.taxonomia_id)
    if taxonomia.empreendimento_id != local.empreendimento_id:
        raise ValueError("Etapa e local pertencem a empreendimentos diferentes")
    ids_etapas = list(
        await session.scalars(
            select(Etapa.id).where(
                Etapa.taxonomia_id == etapa.taxonomia_id,
                (Etapa.id == etapa_id) | (Etapa.parent_id == etapa_id),
            )
        )
    )
    marcos = list(await session.scalars(select(Marco).where(Marco.etapa_id.in_(ids_etapas))))
    ids = [marco.id for marco in marcos]
    progressos = []
    if ids:
        progressos = list(
            await session.scalars(
                select(ProgressoMarco).where(
                    ProgressoMarco.local_obra_id == local_id, ProgressoMarco.marco_id.in_(ids)
                )
            )
        )
    estados = {progresso.marco_id: EstadoMarco(progresso.status) for progresso in progressos}
    total = len(marcos)
    concluidos = sum(estados.get(marco_id) == EstadoMarco.CONCLUIDO for marco_id in ids)
    em_andamento = sum(estados.get(marco_id) == EstadoMarco.EM_ANDAMENTO for marco_id in ids)
    nao_iniciados = total - concluidos - em_andamento
    percentual = round(100 * concluidos / total) if total else 0
    return {
        "etapa_id": etapa_id,
        "local_obra_id": local_id,
        "total_marcos": total,
        "concluidos": concluidos,
        "em_andamento": em_andamento,
        "nao_iniciados": nao_iniciados,
        "percentual": max(0, min(100, percentual)),
    }


def _resumir_marcos(
    unidade_ids: list[int], marco_ids: list[int], estados: dict[tuple[int, int], EstadoMarco]
) -> dict[str, int]:
    total = len(unidade_ids) * len(marco_ids)
    concluidos = sum(
        estados.get((unidade_id, marco_id)) == EstadoMarco.CONCLUIDO
        for unidade_id in unidade_ids
        for marco_id in marco_ids
    )
    em_andamento = sum(
        estados.get((unidade_id, marco_id)) == EstadoMarco.EM_ANDAMENTO
        for unidade_id in unidade_ids
        for marco_id in marco_ids
    )
    percentual = round(100 * concluidos / total) if total else 0
    return {
        "total_marcos": total,
        "concluidos": concluidos,
        "em_andamento": em_andamento,
        "nao_iniciados": total - concluidos - em_andamento,
        "percentual": max(0, min(100, percentual)),
    }


async def calcular_progresso_local(session: AsyncSession, local_id: int) -> dict[str, object]:
    """Calcula o progresso de um local a partir dos marcos de suas unidades."""
    local = await _exigir(session, LocalObra, local_id)
    pavimento_ids: list[int] = []
    if local.tipo == TipoLocal.UNIDADE:
        unidade_ids = [local.id]
    elif local.tipo == TipoLocal.PAVIMENTO:
        unidade_ids = list(
            await session.scalars(
                select(LocalObra.id).where(
                    LocalObra.parent_id == local.id, LocalObra.tipo == TipoLocal.UNIDADE
                )
            )
        )
    elif local.tipo in {TipoLocal.TORRE, TipoLocal.BLOCO}:
        pavimento_ids = list(
            await session.scalars(
                select(LocalObra.id).where(
                    LocalObra.parent_id == local.id,
                    LocalObra.tipo == TipoLocal.PAVIMENTO,
                )
            )
        )
        unidade_ids = (
            list(
                await session.scalars(
                    select(LocalObra.id).where(
                        LocalObra.parent_id.in_(pavimento_ids),
                        LocalObra.tipo == TipoLocal.UNIDADE,
                    )
                )
            )
            if pavimento_ids
            else []
        )
    else:
        raise ValueError("Tipo de local não suportado")

    taxonomia = await session.scalar(
        select(Taxonomia).where(Taxonomia.empreendimento_id == local.empreendimento_id)
    )
    etapas = []
    marcos = []
    if taxonomia is not None:
        etapas = list(
            await session.scalars(
                select(Etapa)
                .where(Etapa.taxonomia_id == taxonomia.id)
                .order_by(Etapa.parent_id.is_not(None), Etapa.ordem, Etapa.id)
            )
        )
        ids_etapas = [etapa.id for etapa in etapas]
        if ids_etapas:
            marcos = list(
                await session.scalars(
                    select(Marco)
                    .where(Marco.etapa_id.in_(ids_etapas))
                    .order_by(Marco.ordem, Marco.id)
                )
            )

    marco_ids = [marco.id for marco in marcos]
    progressos = []
    if unidade_ids and marco_ids:
        progressos = list(
            await session.scalars(
                select(ProgressoMarco).where(
                    ProgressoMarco.local_obra_id.in_(unidade_ids),
                    ProgressoMarco.marco_id.in_(marco_ids),
                )
            )
        )
    estados = {
        (progresso.local_obra_id, progresso.marco_id): EstadoMarco(progresso.status)
        for progresso in progressos
    }
    resumo = _resumir_marcos(unidade_ids, marco_ids, estados)
    filhos_por_etapa: dict[int, list[int]] = {}
    for etapa in etapas:
        if etapa.parent_id is not None:
            filhos_por_etapa.setdefault(etapa.parent_id, []).append(etapa.id)
    marcos_por_etapa: dict[int, list[int]] = {}
    for marco in marcos:
        marcos_por_etapa.setdefault(marco.etapa_id, []).append(marco.id)

    progresso_por_etapa = []
    for etapa in (item for item in etapas if item.parent_id is None):
        ids = [etapa.id, *filhos_por_etapa.get(etapa.id, [])]
        ids_marcos_etapa = [
            marco_id for id_etapa in ids for marco_id in marcos_por_etapa.get(id_etapa, [])
        ]
        progresso_por_etapa.append(
            {
                "etapa_id": etapa.id,
                "nome": etapa.nome,
                **_resumir_marcos(unidade_ids, ids_marcos_etapa, estados),
            }
        )
    return {
        **resumo,
        "quantidade_pavimentos": len(pavimento_ids),
        "quantidade_unidades": len(unidade_ids),
        "progresso_por_etapa": progresso_por_etapa,
    }


async def criar_publicacao(
    session: AsyncSession, dados: PublicacaoCriar, *, autor_id: int, publicar: bool = False
) -> Publicacao:
    progresso = await _exigir(session, ProgressoMarco, dados.progresso_marco_id)
    if not await pode_gerir_empreendimento_do_progresso(session, autor_id, progresso):
        raise ValueError("Publicação requer gestor autorizado")
    ids = dados.evidencia_ids
    evidencias = (await session.scalars(select(Evidencia).where(Evidencia.id.in_(ids)))).all()
    if (
        len(set(ids)) != len(ids)
        or len(evidencias) != len(ids)
        or any(evidencia.progresso_marco_id != progresso.id for evidencia in evidencias)
    ):
        raise ValueError("Selecione evidências existentes do mesmo marco da publicação")
    publicacao = Publicacao(
        progresso_marco_id=progresso.id,
        titulo=dados.titulo,
        texto_cliente=dados.texto_cliente,
        proximo_passo=dados.proximo_passo,
        publicado_em=datetime.now(UTC) if publicar else None,
        publicado_por=autor_id if publicar else None,
    )
    session.add(publicacao)
    await session.flush()
    session.add_all(PublicacaoEvidencia(publicacao_id=publicacao.id, evidencia_id=i) for i in ids)
    await session.flush()
    return publicacao


async def publicar_rascunho(
    session: AsyncSession, publicacao_id: int, *, autor_id: int
) -> Publicacao:
    publicacao = await session.scalar(
        select(Publicacao).where(Publicacao.id == publicacao_id).with_for_update()
    )
    if publicacao is None or publicacao.publicado_em is not None:
        raise ValueError("Rascunho inexistente ou já publicado")
    progresso = await _exigir(session, ProgressoMarco, publicacao.progresso_marco_id)
    if not await pode_gerir_empreendimento_do_progresso(session, autor_id, progresso):
        raise ValueError("Publicação requer gestor autorizado")
    fotos = (
        await session.scalars(
            select(PublicacaoEvidencia).where(PublicacaoEvidencia.publicacao_id == publicacao_id)
        )
    ).all()
    if not fotos:
        raise ValueError("A publicação precisa de evidências selecionadas")
    publicacao.publicado_por = autor_id
    publicacao.publicado_em = datetime.now(UTC)
    await session.flush()
    return publicacao


async def registrar_evidencia(session: AsyncSession, dados: EvidenciaCriar) -> Evidencia:
    progresso = await _exigir(session, ProgressoMarco, dados.progresso_marco_id)
    if not await pode_gerir_empreendimento_do_progresso(session, dados.usuario_id, progresso):
        raise ValueError("Evidência requer gestor autorizado")
    valores = dados.model_dump()
    valores["local_obra_id"] = progresso.local_obra_id
    valores["marco_id"] = progresso.marco_id
    evidencia = Evidencia(**valores)
    session.add(evidencia)
    await session.flush()
    await session.refresh(evidencia)
    return evidencia


async def registrar_evidencia_do_progresso(
    session: AsyncSession,
    progresso_id: int,
    dados: EvidenciaRegistrar,
    *,
    usuario_id: int,
) -> Evidencia:
    return await registrar_evidencia(
        session,
        EvidenciaCriar(
            progresso_marco_id=progresso_id,
            usuario_id=usuario_id,
            **dados.model_dump(),
        ),
    )


async def publicacoes_da_unidade(
    session: AsyncSession, *, usuario_id: int, local_id: int
) -> list[Publicacao]:
    if not await pode_ler_unidade(session, usuario_id, local_id):
        raise ValueError("Comprador sem acesso à unidade")
    return list(
        (
            await session.scalars(
                select(Publicacao)
                .join(ProgressoMarco)
                .where(
                    ProgressoMarco.local_obra_id == local_id,
                    Publicacao.publicado_em.is_not(None),
                )
                .order_by(Publicacao.publicado_em.desc())
            )
        ).all()
    )


async def pode_gerir_empreendimento_do_progresso(
    session: AsyncSession, usuario_id: int, progresso: ProgressoMarco
) -> bool:
    local = await _exigir(session, LocalObra, progresso.local_obra_id)
    return await pode_gerir(session, usuario_id, local.empreendimento_id)


async def calcular_progresso_unidade(
    session: AsyncSession, local_id: int, etapa_id: int | None = None
) -> int:
    unidade = await _exigir(session, LocalObra, local_id)
    if unidade.tipo != TipoLocal.UNIDADE:
        raise ValueError("O local não é uma unidade")
    consulta = (
        select(Marco.id, ProgressoMarco.status)
        .join(Etapa, Etapa.id == Marco.etapa_id)
        .join(Taxonomia, Taxonomia.id == Etapa.taxonomia_id)
        .outerjoin(
            ProgressoMarco,
            (ProgressoMarco.marco_id == Marco.id) & (ProgressoMarco.local_obra_id == local_id),
        )
        .where(Taxonomia.empreendimento_id == unidade.empreendimento_id)
    )
    if etapa_id is not None:
        etapa = await _exigir(session, Etapa, etapa_id)
        taxonomia = await _exigir(session, Taxonomia, etapa.taxonomia_id)
        if taxonomia.empreendimento_id != unidade.empreendimento_id:
            raise ValueError("Etapa de outro empreendimento")
        consulta = consulta.where((Etapa.id == etapa_id) | (Etapa.parent_id == etapa_id))
    estados = [
        EstadoMarco(status or EstadoMarco.NAO_INICIADO)
        for _, status in (await session.execute(consulta)).all()
    ]
    return calcular_progresso(estados)


async def calcular_progresso_empreendimento(session: AsyncSession, empreendimento_id: int) -> int:
    resumo = await resumir_progresso_empreendimento(session, empreendimento_id)
    return resumo["percentual"]


async def resumir_progresso_empreendimento(
    session: AsyncSession,
    empreendimento_id: int,
    *,
    contrato_id: uuid.UUID | None = None,
) -> dict:
    """Consolida o avanço global e por macroetapa raiz usando unidades x marcos."""
    await _exigir(session, Empreendimento, empreendimento_id)
    etapas_contrato: set[int] | None = None
    if contrato_id is not None:
        from backend.modulos.contracts.models import Contrato, ItemContratual

        contrato = await session.get(Contrato, contrato_id)
        if contrato is None:
            raise ValueError("Contrato vinculado não encontrado")
        if contrato.empreendimento_id != empreendimento_id:
            raise ValueError("O contrato informado não pertence a este empreendimento")
        etapas_contrato = {
            int(e_id)
            for e_id in (
                await session.scalars(
                    select(ItemContratual.etapa_id).where(
                        ItemContratual.contrato_id == contrato_id,
                        ItemContratual.ativo.is_(True),
                        ItemContratual.etapa_id.is_not(None),
                    )
                )
            ).all()
            if e_id is not None
        }

    taxonomia = await session.scalar(
        select(Taxonomia).where(Taxonomia.empreendimento_id == empreendimento_id)
    )
    if taxonomia is None:
        return _montar_resumo_progresso(empreendimento_id=empreendimento_id)

    etapas = list(
        (
            await session.scalars(
                select(Etapa)
                .where(Etapa.taxonomia_id == taxonomia.id)
                .order_by(Etapa.ordem, Etapa.id)
            )
        ).all()
    )
    unidades = list(
        (
            await session.scalars(
                select(LocalObra.id).where(
                    LocalObra.empreendimento_id == empreendimento_id,
                    LocalObra.tipo == TipoLocal.UNIDADE,
                )
            )
        ).all()
    )
    marcos = list(
        (
            await session.execute(
                select(Marco.id, Marco.etapa_id)
                .join(Etapa)
                .where(Etapa.taxonomia_id == taxonomia.id)
            )
        ).all()
    )
    ids_marcos = [marco_id for marco_id, _ in marcos]
    progressos: dict[tuple[int, int], EstadoMarco] = {}
    if unidades and ids_marcos:
        linhas = (
            await session.execute(
                select(
                    ProgressoMarco.local_obra_id,
                    ProgressoMarco.marco_id,
                    ProgressoMarco.status,
                ).where(
                    ProgressoMarco.local_obra_id.in_(unidades),
                    ProgressoMarco.marco_id.in_(ids_marcos),
                )
            )
        ).all()
        progressos = {
            (local_id, marco_id): EstadoMarco(status)
            for local_id, marco_id, status in linhas
        }

    filhos_por_etapa: dict[int, list[int]] = {}
    for etapa in etapas:
        if etapa.parent_id is not None:
            filhos_por_etapa.setdefault(etapa.parent_id, []).append(etapa.id)

    marcos_por_etapa: dict[int, list[int]] = {}
    for marco_id, etapa_id in marcos:
        marcos_por_etapa.setdefault(etapa_id, []).append(marco_id)

    financeiro_por_etapa = await _resumir_financeiro_por_etapa(
        session, empreendimento_id, contrato_id=contrato_id
    )

    macroetapas = []
    marcos_escopo_global: list[int] = []
    filtrar_etapas_por_contrato = bool(contrato_id is not None and etapas_contrato)
    for etapa in (item for item in etapas if item.parent_id is None):
        etapas_incluidas = _listar_etapa_e_descendentes(etapa.id, filhos_por_etapa)
        if filtrar_etapas_por_contrato and not set(etapas_incluidas).intersection(
            etapas_contrato or set()
        ):
            continue
        marcos_incluidos = [
            marco_id
            for etapa_id in etapas_incluidas
            for marco_id in marcos_por_etapa.get(etapa_id, [])
        ]
        marcos_escopo_global.extend(marcos_incluidos)
        resumo = _resumir_combinacoes(unidades, marcos_incluidos, progressos)
        valor_contratado_etapa = sum(
            (financeiro_por_etapa[0].get(e_id, Decimal("0.00")) for e_id in etapas_incluidas),
            Decimal("0.00"),
        ).quantize(Decimal("0.01"), rounding=ROUND_HALF_UP)
        valor_medido_etapa = sum(
            (financeiro_por_etapa[1].get(e_id, Decimal("0.00")) for e_id in etapas_incluidas),
            Decimal("0.00"),
        ).quantize(Decimal("0.01"), rounding=ROUND_HALF_UP)
        macroetapas.append({
            "etapa_id": etapa.id,
            "nome": etapa.nome,
            "ordem": etapa.ordem,
            **resumo,
            "valor_contratado": valor_contratado_etapa,
            "valor_medido": valor_medido_etapa,
            "percentual_financeiro": calcular_percentual_ponderado(
                valor_medido_etapa, valor_contratado_etapa
            ),
        })

    resumo_financeiro = await _resumir_financeiro_empreendimento(
        session, empreendimento_id, contrato_id=contrato_id
    )
    marcos_para_resumo = marcos_escopo_global if filtrar_etapas_por_contrato else ids_marcos

    return {
        "empreendimento_id": empreendimento_id,
        **_resumir_combinacoes(unidades, marcos_para_resumo, progressos),
        **resumo_financeiro,
        "macroetapas": macroetapas,
    }


def calcular_percentual_ponderado(numerador: Decimal, denominador: Decimal) -> Decimal:
    """Calcula percentual com ROUND_HALF_UP em 2 casas decimais e guarda contra divisão por zero."""
    if denominador <= Decimal(0):
        return Decimal("0.00")
    return (numerador * Decimal(100) / denominador).quantize(
        Decimal("0.01"), rounding=ROUND_HALF_UP
    )


async def _resumir_financeiro_empreendimento(
    session: AsyncSession,
    empreendimento_id: int,
    *,
    contrato_id: uuid.UUID | None = None,
) -> dict[str, Decimal]:
    from backend.modulos.contracts.models import BoletimMedicao, Contrato
    from backend.modulos.contracts.schema.medicoes_schema import StatusBoletimEnum

    centavos = Decimal("0.01")
    stmt_contratado = select(
        func.coalesce(func.sum(Contrato.valor_total), Decimal("0.00"))
    ).where(Contrato.empreendimento_id == empreendimento_id)
    if contrato_id is not None:
        stmt_contratado = stmt_contratado.where(Contrato.id == contrato_id)
    else:
        stmt_contratado = stmt_contratado.where(Contrato.status.in_(("ativo", "finalizado")))

    valor_contratado = Decimal(await session.scalar(stmt_contratado) or 0).quantize(
        centavos, rounding=ROUND_HALF_UP
    )

    stmt_medido = (
        select(func.coalesce(func.sum(BoletimMedicao.valor_bruto), Decimal("0.00")))
        .join(Contrato, BoletimMedicao.contrato_id == Contrato.id)
        .where(
            Contrato.empreendimento_id == empreendimento_id,
            BoletimMedicao.status.in_(
                (
                    StatusBoletimEnum.APROVADO.value,
                    StatusBoletimEnum.FATURADO.value,
                    StatusBoletimEnum.ESTORNADO.value,
                )
            ),
        )
    )
    if contrato_id is not None:
        stmt_medido = stmt_medido.where(Contrato.id == contrato_id)
    else:
        stmt_medido = stmt_medido.where(Contrato.status.in_(("ativo", "finalizado")))

    valor_medido = Decimal(await session.scalar(stmt_medido) or 0).quantize(
        centavos, rounding=ROUND_HALF_UP
    )

    return {
        "valor_contratado": valor_contratado,
        "valor_medido": valor_medido,
        "percentual_financeiro": calcular_percentual_ponderado(valor_medido, valor_contratado),
    }


async def _resumir_financeiro_por_etapa(
    session: AsyncSession,
    empreendimento_id: int,
    *,
    contrato_id: uuid.UUID | None = None,
) -> tuple[dict[int, Decimal], dict[int, Decimal]]:
    from backend.modulos.contracts.models import (
        BoletimMedicao,
        Contrato,
        ItemBoletimMedicao,
        ItemContratual,
    )
    from backend.modulos.contracts.schema.medicoes_schema import StatusBoletimEnum

    stmt_contratado = (
        select(
            ItemContratual.etapa_id,
            func.coalesce(func.sum(ItemContratual.valor_total), Decimal("0.00")),
        )
        .join(Contrato, ItemContratual.contrato_id == Contrato.id)
        .where(
            Contrato.empreendimento_id == empreendimento_id,
            ItemContratual.ativo.is_(True),
            ItemContratual.etapa_id.is_not(None),
        )
    )
    if contrato_id is not None:
        stmt_contratado = stmt_contratado.where(ItemContratual.contrato_id == contrato_id)
    else:
        stmt_contratado = stmt_contratado.where(Contrato.status.in_(("ativo", "finalizado")))

    contratado_linhas = (
        await session.execute(stmt_contratado.group_by(ItemContratual.etapa_id))
    ).all()
    contratado_por_etapa = {
        int(etapa_id): Decimal(total or 0)
        for etapa_id, total in contratado_linhas
        if etapa_id is not None
    }

    stmt_medido = (
        select(
            ItemContratual.etapa_id,
            func.coalesce(func.sum(ItemBoletimMedicao.valor_bruto_item), Decimal("0.00")),
        )
        .join(ItemContratual, ItemBoletimMedicao.item_contratual_id == ItemContratual.id)
        .join(BoletimMedicao, ItemBoletimMedicao.boletim_id == BoletimMedicao.id)
        .join(Contrato, BoletimMedicao.contrato_id == Contrato.id)
        .where(
            Contrato.empreendimento_id == empreendimento_id,
            ItemContratual.etapa_id.is_not(None),
            BoletimMedicao.status.in_(
                (
                    StatusBoletimEnum.APROVADO.value,
                    StatusBoletimEnum.FATURADO.value,
                    StatusBoletimEnum.ESTORNADO.value,
                )
            ),
        )
    )
    if contrato_id is not None:
        stmt_medido = stmt_medido.where(BoletimMedicao.contrato_id == contrato_id)
    else:
        stmt_medido = stmt_medido.where(Contrato.status.in_(("ativo", "finalizado")))

    medido_linhas = (await session.execute(stmt_medido.group_by(ItemContratual.etapa_id))).all()
    medido_por_etapa = {
        int(etapa_id): Decimal(total or 0)
        for etapa_id, total in medido_linhas
        if etapa_id is not None
    }

    return contratado_por_etapa, medido_por_etapa


def _listar_etapa_e_descendentes(
    etapa_id: int, filhos_por_etapa: dict[int, list[int]]
) -> list[int]:
    ids = [etapa_id]
    for filho_id in filhos_por_etapa.get(etapa_id, []):
        ids.extend(_listar_etapa_e_descendentes(filho_id, filhos_por_etapa))
    return ids


def _resumir_combinacoes(
    unidades: list[int],
    marcos: list[int],
    progressos: dict[tuple[int, int], EstadoMarco],
) -> dict:
    total = len(unidades) * len(marcos)
    estados = [
        progressos.get((unidade_id, marco_id), EstadoMarco.NAO_INICIADO)
        for unidade_id in unidades
        for marco_id in marcos
    ]
    concluidos = estados.count(EstadoMarco.CONCLUIDO)
    em_andamento = estados.count(EstadoMarco.EM_ANDAMENTO)
    nao_iniciados = total - concluidos - em_andamento
    percentual = round(100 * concluidos / total) if total else 0
    percentual_fisico = calcular_percentual_ponderado(Decimal(concluidos), Decimal(total))

    if total and concluidos == total:
        status = EstadoMarco.CONCLUIDO
    elif concluidos or em_andamento:
        status = EstadoMarco.EM_ANDAMENTO
    else:
        status = EstadoMarco.NAO_INICIADO

    return {
        "total": total,
        "concluidos": concluidos,
        "em_andamento": em_andamento,
        "nao_iniciados": nao_iniciados,
        "percentual": percentual,
        "percentual_fisico": percentual_fisico,
        "percentual_financeiro": Decimal("0.00"),
        "status": status,
    }


def _montar_resumo_progresso(*, empreendimento_id: int) -> dict:
    return {
        "empreendimento_id": empreendimento_id,
        **_resumir_combinacoes([], [], {}),
        "valor_contratado": Decimal("0.00"),
        "valor_medido": Decimal("0.00"),
        "macroetapas": [],
    }


async def _resumir_fisico_vitrine(
    session: AsyncSession, empreendimento: Empreendimento
) -> dict:
    """Agrega dados públicos não sensíveis (estrutura, avanço físico e capa) para a vitrine."""
    locais = (
        await session.execute(
            select(LocalObra.id, LocalObra.tipo).where(
                LocalObra.empreendimento_id == empreendimento.id
            )
        )
    ).all()
    unidades = [local_id for local_id, tipo in locais if tipo == TipoLocal.UNIDADE]
    total_torres = sum(
        1 for _, tipo in locais if tipo in (TipoLocal.TORRE, TipoLocal.BLOCO)
    )
    total_pavimentos = sum(1 for _, tipo in locais if tipo == TipoLocal.PAVIMENTO)
    total_unidades = len(unidades)

    percentual_fisico = Decimal("0.00")
    etapa_atual: str | None = None

    taxonomia = await session.scalar(
        select(Taxonomia).where(Taxonomia.empreendimento_id == empreendimento.id)
    )
    if taxonomia is not None:
        etapas = list(
            (
                await session.scalars(
                    select(Etapa)
                    .where(Etapa.taxonomia_id == taxonomia.id)
                    .order_by(Etapa.ordem, Etapa.id)
                )
            ).all()
        )
        marcos = (
            await session.execute(
                select(Marco.id, Marco.etapa_id)
                .join(Etapa)
                .where(Etapa.taxonomia_id == taxonomia.id)
            )
        ).all()
        ids_marcos = [marco_id for marco_id, _ in marcos]
        progressos: dict[tuple[int, int], EstadoMarco] = {}
        if unidades and ids_marcos:
            linhas = (
                await session.execute(
                    select(
                        ProgressoMarco.local_obra_id,
                        ProgressoMarco.marco_id,
                        ProgressoMarco.status,
                    ).where(
                        ProgressoMarco.local_obra_id.in_(unidades),
                        ProgressoMarco.marco_id.in_(ids_marcos),
                    )
                )
            ).all()
            progressos = {
                (local_id, marco_id): EstadoMarco(status)
                for local_id, marco_id, status in linhas
            }
        resumo = _resumir_combinacoes(unidades, ids_marcos, progressos)
        percentual_fisico = resumo["percentual_fisico"]

        filhos_por_etapa: dict[int, list[int]] = {}
        for etapa in etapas:
            if etapa.parent_id is not None:
                filhos_por_etapa.setdefault(etapa.parent_id, []).append(etapa.id)
        marcos_por_etapa: dict[int, list[int]] = {}
        for marco_id, etapa_id in marcos:
            marcos_por_etapa.setdefault(etapa_id, []).append(marco_id)

        raizes = [etapa for etapa in etapas if etapa.parent_id is None]
        for etapa in raizes:
            descendentes = _listar_etapa_e_descendentes(etapa.id, filhos_por_etapa)
            marcos_incluidos = [
                marco_id
                for e_id in descendentes
                for marco_id in marcos_por_etapa.get(e_id, [])
            ]
            status_etapa = _resumir_combinacoes(unidades, marcos_incluidos, progressos)["status"]
            if status_etapa == EstadoMarco.EM_ANDAMENTO:
                etapa_atual = etapa.nome
                break
        if etapa_atual is None and raizes:
            etapa_atual = (
                raizes[-1].nome
                if empreendimento.status == "CONCLUIDO"
                else raizes[0].nome
            )

    capa_url = empreendimento.capa_url
    if not capa_url:
        capa_url = await session.scalar(
            select(Evidencia.arquivo_url)
            .join(LocalObra, Evidencia.local_obra_id == LocalObra.id)
            .where(LocalObra.empreendimento_id == empreendimento.id)
            .order_by(Evidencia.capturado_em.desc(), Evidencia.id.desc())
            .limit(1)
        )

    total_evidencias = await session.scalar(
        select(func.count())
        .select_from(Evidencia)
        .join(LocalObra, Evidencia.local_obra_id == LocalObra.id)
        .where(LocalObra.empreendimento_id == empreendimento.id)
    )
    auditoria_em_dia = bool(
        (total_evidencias and total_evidencias > 0)
        or taxonomia is not None
        or percentual_fisico > Decimal("0.00")
    )

    return {
        "id": empreendimento.id,
        "nome": empreendimento.nome,
        "descricao": empreendimento.descricao,
        "endereco": empreendimento.endereco,
        "cidade_uf": empreendimento.cidade_uf,
        "construtora_nome": empreendimento.construtora_nome,
        "tipologia": empreendimento.tipologia,
        "status": empreendimento.status,
        "previsao_entrega": empreendimento.previsao_entrega,
        "area_total_m2": empreendimento.area_total_m2,
        "capa_url": capa_url,
        "contato_comercial": empreendimento.contato_comercial,
        "destaque_vitrine": empreendimento.destaque_vitrine,
        "total_torres": total_torres,
        "total_pavimentos": total_pavimentos,
        "total_unidades": total_unidades,
        "percentual_fisico": percentual_fisico,
        "etapa_atual": etapa_atual,
        "auditoria_em_dia": auditoria_em_dia,
    }


def _corresponde_estagio(status: str, estagio: str) -> bool:
    chave = estagio.strip().upper()
    mapa = {
        "LANCAMENTO": "PLANEJADO",
        "PLANEJADO": "PLANEJADO",
        "EM_OBRAS": "EM_ANDAMENTO",
        "EM_ANDAMENTO": "EM_ANDAMENTO",
        "ENTREGUE": "CONCLUIDO",
        "CONCLUIDO": "CONCLUIDO",
    }
    esperado = mapa.get(chave)
    return status == esperado if esperado else True


async def listar_empreendimentos_vitrine(
    session: AsyncSession,
    *,
    cidade: str | None = None,
    construtora: str | None = None,
    tipologia: str | None = None,
    estagio: str | None = None,
    progresso_min: int | None = None,
    progresso_max: int | None = None,
) -> list[dict]:
    """Lista apenas obras marcadas como publico_vitrine=True e não inativas."""
    obras = list(
        (
            await session.scalars(
                select(Empreendimento)
                .where(
                    Empreendimento.publico_vitrine.is_(True),
                    Empreendimento.status != "INATIVO",
                )
                .order_by(
                    Empreendimento.destaque_vitrine.desc(),
                    Empreendimento.criado_em.desc(),
                    Empreendimento.id.desc(),
                )
            )
        ).all()
    )

    resultados: list[dict] = []
    cidade_q = cidade.strip().lower() if cidade and cidade.strip() else None
    construtora_q = construtora.strip().lower() if construtora and construtora.strip() else None
    tipologia_q = tipologia.strip().lower() if tipologia and tipologia.strip() else None

    for obra in obras:
        if cidade_q:
            texto_local = f"{obra.cidade_uf or ''} {obra.endereco or ''}".lower()
            if cidade_q not in texto_local:
                continue
        if construtora_q and construtora_q not in (obra.construtora_nome or "").lower():
            continue
        if tipologia_q and tipologia_q not in (obra.tipologia or "").lower():
            continue
        if estagio and estagio.strip() and not _corresponde_estagio(obra.status, estagio):
            continue

        item = await _resumir_fisico_vitrine(session, obra)
        pct = item["percentual_fisico"]
        if progresso_min is not None and pct < Decimal(progresso_min):
            continue
        if progresso_max is not None and pct > Decimal(progresso_max):
            continue
        resultados.append(item)

    return resultados


async def registrar_lead_construtora(
    session: AsyncSession, dados: LeadConstrutoraCriar
) -> LeadConstrutora:
    """Registra interesse comercial vindo da landing page pública."""
    if dados.empreendimento_id is not None:
        obra = await session.get(Empreendimento, dados.empreendimento_id)
        if obra is None or not obra.publico_vitrine or obra.status == "INATIVO":
            raise ValueError("Empreendimento não disponível na vitrine pública.")

    lead = LeadConstrutora(**dados.model_dump())
    session.add(lead)
    await session.flush()
    await session.refresh(lead)
    return lead
