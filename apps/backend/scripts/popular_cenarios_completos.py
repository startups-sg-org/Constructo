"""Popula todos os tipos de dados fictícios e cenários de negócio no PostgreSQL.

Complementa ``popular_dados_demo.py``, ``popular_vitrine_demo.py`` e
``popular_financeiro_demo.py`` garantindo cobertura completa de:
- Empreendimentos em todos os status (PLANEJADO, EM_ANDAMENTO, CONCLUIDO, INATIVO)
- Usuários em todos os papéis (ADMIN, GESTOR, COMPRADOR ativo/inativo) e auditoria de papéis
- Empresas contratantes/contratadas (ativas e inativas)
- Contratos (ativo, finalizado, inativo) com itens, termos aditivos positivos e supressivos
- Boletins em todos os status (RASCUNHO, EM_ANALISE, APROVADO, FATURADO, ESTORNADO)
- Cenários explícitos de auditoria do dossiê: APTO, APTO_COM_RESSALVAS e PENDENTE_DE_REVISAO
- Protocolos FVS (atendidos e pendentes), evidências reais no storage, publicações e leads
- Lançamentos financeiros em todas as categorias DRE (com e sem vínculo contratual)

Execute a partir de ``apps/backend``:
    POSTGRES_HOST=localhost PYTHONPATH=src .venv/bin/python scripts/popular_cenarios_completos.py
"""

import asyncio
import uuid
from datetime import UTC, date, datetime
from decimal import Decimal
from pathlib import Path

from sqlalchemy import func, select

from backend.banco_de_dados.connections.database_postgres import postgres
from backend.banco_de_dados.registro_modelos import registrar_modelos
from backend.modulos.contracts.medicoes_repository import MedicoesRepo
from backend.modulos.contracts.models import (
    Contrato,
    Empresa,
)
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
    BoletimMedicao_Faturar_Schema,
    BoletimMedicao_ItensUpdate_Schema,
    ItemBoletimMedicao_Input_Schema,
)
from backend.modulos.dominio.modelos import (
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
from backend.modulos.dominio.regras import ProgressStatus, TipoLocal
from backend.modulos.evidencias.modulos import (
    ArquivoEvidencia,
    ItemProtocolo,
    ProtocoloEvidencia,
)
from backend.modulos.evidencias.storage import obter_storage
from backend.modulos.financeiro.models import LancamentoFinanceiro
from backend.modulos.usuarios.modelos import AuditoriaPapelUsuario, Usuario
from backend.modulos.usuarios.senhas import gerar_senha_hash

RAIZ_REPOSITORIO = Path(__file__).resolve().parents[3]
IMAGENS_DOCS = RAIZ_REPOSITORIO / "apps" / "web" / "docs"
IMAGENS_PUBLIC = RAIZ_REPOSITORIO / "apps" / "web" / "public" / "images"


def _coletar_imagens_base() -> list[Path]:
    candidatas: list[Path] = []
    for pasta in (IMAGENS_DOCS, IMAGENS_PUBLIC):
        if pasta.is_dir():
            for arq in sorted(pasta.iterdir()):
                if arq.is_file() and arq.suffix.lower() in {".jpg", ".jpeg", ".png", ".webp"}:
                    candidatas.append(arq)
    return candidatas


async def _copiar_evidencia_e_registrar_arquivo(
    session,
    empreendimento_id: int,
    usuario_id: int,
    origem: Path,
    slug_nome: str,
) -> str:
    storage = obter_storage()
    rel = f"empreendimentos/{empreendimento_id}/evidencias/{slug_nome}{origem.suffix.lower()}"
    conteudo = origem.read_bytes()
    armazenado = await storage.salvar(rel, conteudo)

    existente = await session.scalar(
        select(ArquivoEvidencia).where(ArquivoEvidencia.caminho == armazenado.caminho)
    )
    if existente is None:
        session.add(
            ArquivoEvidencia(
                empreendimento_id=empreendimento_id,
                usuario_id=usuario_id,
                nome_original=origem.name,
                nome_armazenado=f"{slug_nome}{origem.suffix.lower()}",
                caminho=armazenado.caminho,
                url=armazenado.url,
                tipo_mime="image/jpeg",
                tamanho=max(1, min(5_242_880, len(conteudo))),
            )
        )
        await session.flush()
    return armazenado.url


async def _garantir_usuario(
    session,
    *,
    cpf: str,
    nome: str,
    sobrenome: str,
    email: str,
    telefone: str,
    papel: str,
    ativo: bool,
    empreendimento_nome: str,
    unidade: str,
) -> Usuario:
    u = await session.scalar(select(Usuario).where(Usuario.email == email))
    if u is None:
        u = Usuario(
            cpf=cpf,
            nome=nome,
            sobrenome=sobrenome,
            email=email,
            senha=gerar_senha_hash("Demo@123"),
            telefone=telefone,
            canal_preferido="email",
            receber_atualizacoes=True,
            empreendimento=empreendimento_nome,
            unidade=unidade,
            ativo=ativo,
            papel=papel,
        )
        session.add(u)
        await session.flush()
    return u


async def _garantir_empresa(
    session,
    *,
    cnpj: str,
    razao_social: str,
    nome_fantasia: str,
    email: str,
    telefone: str,
    tipo: TipoEmpresaEnum,
    ativo: bool = True,
) -> Empresa:
    digitos = "".join(c for c in cnpj if c.isdigit())
    existente = await session.scalar(select(Empresa).where(Empresa.cnpj == digitos))
    if existente is not None:
        return existente
    repo = EmpresaRepo()
    criada = await repo.create_empresa(
        session,
        Empresa_FromRequest_Schema(
            razao_social=razao_social,
            nome_fantasia=nome_fantasia,
            email=email,
            telefone=telefone,
            cnpj=cnpj,
        ),
        tipo,
    )
    modelo = await session.get(Empresa, criada.id)
    assert modelo is not None
    if not ativo:
        modelo.ativo = False
        await session.flush()
    return modelo


async def _garantir_estrutura_e_taxonomia(
    session,
    empreendimento: Empreendimento,
) -> tuple[list[LocalObra], dict[str, Etapa], dict[str, Marco]]:
    locais = list(
        (
            await session.scalars(
                select(LocalObra).where(LocalObra.empreendimento_id == empreendimento.id)
            )
        ).all()
    )
    if not locais:
        torre = LocalObra(
            empreendimento_id=empreendimento.id,
            nome="Torre Única",
            tipo=TipoLocal.TORRE,
            ordem=1,
        )
        session.add(torre)
        await session.flush()
        pav1 = LocalObra(
            empreendimento_id=empreendimento.id,
            parent_id=torre.id,
            nome="Pavimento Tipo 1",
            tipo=TipoLocal.PAVIMENTO,
            ordem=1,
        )
        pav2 = LocalObra(
            empreendimento_id=empreendimento.id,
            parent_id=torre.id,
            nome="Pavimento Tipo 2",
            tipo=TipoLocal.PAVIMENTO,
            ordem=2,
        )
        session.add_all([pav1, pav2])
        await session.flush()
        locais = [torre, pav1, pav2]
        for p_idx, pav in enumerate((pav1, pav2), start=1):
            for u_idx in range(1, 3):
                un = LocalObra(
                    empreendimento_id=empreendimento.id,
                    parent_id=pav.id,
                    nome=f"Unidade {p_idx}0{u_idx}",
                    tipo=TipoLocal.UNIDADE,
                    ordem=u_idx,
                )
                session.add(un)
                await session.flush()
                locais.append(un)

    tax = await session.scalar(
        select(Taxonomia).where(Taxonomia.empreendimento_id == empreendimento.id)
    )
    if tax is None:
        tax = Taxonomia(empreendimento_id=empreendimento.id, nome="EAP Executiva Padrão")
        session.add(tax)
        await session.flush()

    etapas_list = list(
        (
            await session.scalars(
                select(Etapa)
                .where(Etapa.taxonomia_id == tax.id, Etapa.parent_id.is_(None))
                .order_by(Etapa.ordem, Etapa.id)
            )
        ).all()
    )
    etapas_map: dict[str, Etapa] = {e.nome: e for e in etapas_list}
    for ordem, nome_etapa in enumerate(
        ("Fundação", "Estrutura", "Instalações", "Acabamentos"), start=1
    ):
        if nome_etapa not in etapas_map:
            e = Etapa(taxonomia_id=tax.id, nome=nome_etapa, ordem=ordem)
            session.add(e)
            await session.flush()
            etapas_map[nome_etapa] = e

    marcos_map: dict[str, Marco] = {}
    definicoes_marcos = {
        "Fundação": ("Estacas e Blocos", "Vigas Baldrame"),
        "Estrutura": ("Pilares e Lajes", "Cobertura Metálica"),
        "Instalações": ("Prumadas Hidrossanitárias", "Quadros Elétricos"),
        "Acabamentos": ("Revestimento de Fachada", "Pintura e Esquadrias"),
    }
    for nome_etapa, nomes_marcos in definicoes_marcos.items():
        et = etapas_map[nome_etapa]
        existentes = list(
            (await session.scalars(select(Marco).where(Marco.etapa_id == et.id))).all()
        )
        m_por_nome = {m.nome: m for m in existentes}
        for idx, nm in enumerate(nomes_marcos, start=1):
            if nm not in m_por_nome:
                mk = Marco(etapa_id=et.id, nome=nm, ordem=idx)
                session.add(mk)
                await session.flush()
                m_por_nome[nm] = mk
            marcos_map[nm] = m_por_nome[nm]
        # Preserva também marcos já criados pela vitrine demo
        for ex in existentes:
            marcos_map.setdefault(ex.nome, ex)

    return locais, etapas_map, marcos_map


async def popular_cenarios() -> None:
    registrar_modelos()
    imagens = _coletar_imagens_base()
    if not imagens:
        raise RuntimeError("Nenhuma imagem encontrada para popular evidências.")

    session = postgres.get_session()
    try:
        # 1. Usuários completos (todos os papéis e status) + Auditoria de Papéis
        admin = await _garantir_usuario(
            session,
            cpf="52998224725",
            nome="Marina",
            sobrenome="Albuquerque",
            email="demo.admin@example.com",
            telefone="63991234567",
            papel="ADMIN",
            ativo=True,
            empreendimento_nome="Todos os empreendimentos",
            unidade="Diretoria",
        )
        gestor = await _garantir_usuario(
            session,
            cpf="16899535009",
            nome="Rafael",
            sobrenome="Nogueira",
            email="demo.gestor1@example.com",
            telefone="63992345678",
            papel="GESTOR",
            ativo=True,
            empreendimento_nome="Residencial Horizon",
            unidade="Engenharia",
        )
        comprador_ativo = await _garantir_usuario(
            session,
            cpf="73491820015",
            nome="Beatriz",
            sobrenome="Vasconcelos",
            email="demo.comprador.ativo@example.com",
            telefone="63994561122",
            papel="COMPRADOR",
            ativo=True,
            empreendimento_nome="Residencial Horizon",
            unidade="Unidade 101",
        )
        await _garantir_usuario(
            session,
            cpf="84920134055",
            nome="Lucas",
            sobrenome="Prado",
            email="demo.comprador.inativo@example.com",
            telefone="63997778899",
            papel="COMPRADOR",
            ativo=False,
            empreendimento_nome="Complexo Solaris Corporate",
            unidade="Sala 01",
        )

        # Registro de auditoria de mudança de papel
        aud_existente = await session.scalar(select(func.count()).select_from(AuditoriaPapelUsuario))
        if not aud_existente:
            session.add(
                AuditoriaPapelUsuario(
                    usuario_id=gestor.id,
                    alterado_por_id=admin.id,
                    papel_anterior="COMPRADOR",
                    papel_novo="GESTOR",
                )
            )
            await session.flush()

        # 2. Empresas (Contratantes e Contratadas ativas + 1 inativa)
        incorporadora = await _garantir_empresa(
            session,
            cnpj="11.222.333/0001-81",
            razao_social="Constructo Incorporadora Demo Ltda",
            nome_fantasia="Constructo Incorporadora",
            email="incorporadora.demo@example.com",
            telefone="63999991000",
            tipo=TipoEmpresaEnum.CONTRATANTE,
        )
        empreiteira_estrutura = await _garantir_empresa(
            session,
            cnpj="44.555.666/0001-99",
            razao_social="Alpha Estrutura & Concreto Ltda",
            nome_fantasia="Alpha Estrutura",
            email="alpha.demo@example.com",
            telefone="63999992000",
            tipo=TipoEmpresaEnum.CONTRATADA,
        )
        empreiteira_acab = await _garantir_empresa(
            session,
            cnpj="33.444.555/0001-72",
            razao_social="Vértice Fachadas e Acabamentos S.A.",
            nome_fantasia="Vértice Acabamentos",
            email="contato@verticeacab.example.com",
            telefone="63998881122",
            tipo=TipoEmpresaEnum.CONTRATADA,
        )
        await _garantir_empresa(
            session,
            cnpj="99.111.222/0001-33",
            razao_social="ObraSuspensa Terceirizações Ltda",
            nome_fantasia="ObraSuspensa (Inativa)",
            email="arquivo@obrasuspensa.example.com",
            telefone="63991112233",
            tipo=TipoEmpresaEnum.CONTRATADA,
            ativo=False,
        )

        # 3. Garante obra privada INATIVA (cobrindo o status INATIVO faltante na vitrine)
        solaris_inativa = await session.scalar(
            select(Empreendimento).where(Empreendimento.nome == "Complexo Solaris Corporate")
        )
        if solaris_inativa is None:
            solaris_inativa = Empreendimento(
                nome="Complexo Solaris Corporate",
                descricao="Empreendimento corporativo privado mantido em arquivo (status INATIVO).",
                endereco="Rua dos Ipês, 900 — Plano Diretor Sul",
                status="INATIVO",
                publico_vitrine=False,
                destaque_vitrine=False,
                construtora_nome="Solaris Empreendimentos",
                cidade_uf="Palmas, TO",
                tipologia="Corporativo",
                previsao_entrega="Sob consulta",
                area_total_m2=Decimal("8400.00"),
                capa_url="/images/obra-lumina.jpg",
                contato_comercial="corporativo@solaris.example.com",
            )
            session.add(solaris_inativa)
            await session.flush()

        # Carrega obras principais para popular cenários de Contratos/BMs/Evidências
        horizon = await session.scalar(
            select(Empreendimento).where(Empreendimento.nome == "Residencial Horizon")
        )
        lumina = await session.scalar(
            select(Empreendimento).where(Empreendimento.nome == "Lumina Corporate Center")
        )
        parque = await session.scalar(
            select(Empreendimento).where(Empreendimento.nome == "Parque das Águas")
        )

        # Vincula usuários a empreendimentos e unidades
        for obra in (o for o in (horizon, lumina, solaris_inativa, parque) if o is not None):
            existe_vinculo = await session.scalar(
                select(UsuarioEmpreendimento).where(
                    UsuarioEmpreendimento.usuario_id == gestor.id,
                    UsuarioEmpreendimento.empreendimento_id == obra.id,
                )
            )
            if existe_vinculo is None:
                session.add(
                    UsuarioEmpreendimento(usuario_id=gestor.id, empreendimento_id=obra.id)
                )
        await session.flush()

        contrato_repo = ContratosRepo()
        item_repo = ItensContratuaisRepo()
        med_repo = MedicoesRepo()

        # 4. Cenário completo no Residencial Horizon:
        # - Contrato A (Estrutura): BM-01 FATURADO + BM-02 APROVADO -> Auditoria APTO
        # - Contrato B (Acabamentos): BM-01 EM_ANALISE sem progresso/fotos de Acabamentos -> PENDENTE_DE_REVISAO
        # - Contrato C (Impermeabilização): BM-01 RASCUNHO zerado + Contrato D INATIVO
        if horizon is not None:
            locais_h, etapas_h, marcos_h = await _garantir_estrutura_e_taxonomia(session, horizon)
            unidades_h = [l for l in locais_h if l.tipo == TipoLocal.UNIDADE]
            if unidades_h:
                vinculo_un = await session.scalar(
                    select(UsuarioUnidade).where(
                        UsuarioUnidade.usuario_id == comprador_ativo.id,
                        UsuarioUnidade.local_obra_id == unidades_h[0].id,
                    )
                )
                if vinculo_un is None:
                    session.add(
                        UsuarioUnidade(
                            usuario_id=comprador_ativo.id,
                            local_obra_id=unidades_h[0].id,
                        )
                    )

            # Contrato A — Cenário 100% APTO
            ctr_horizon_est = await session.scalar(
                select(Contrato).where(
                    Contrato.empreendimento_id == horizon.id,
                    Contrato.objeto == "Supraestrutura em Concreto — Torre Horizon",
                )
            )
            if ctr_horizon_est is None:
                c_schema = await contrato_repo.create_contrato(
                    session,
                    Contrato_FromRequest_Schema(
                        empreendimento_id=horizon.id,
                        contratante_id=incorporadora.id,
                        contratado_id=empreiteira_estrutura.id,
                        descricao="Fornecimento, fôrma, armação e concretagem dos pavimentos tipo.",
                        objeto="Supraestrutura em Concreto — Torre Horizon",
                        valor_total=Decimal("600000.00"),
                        bdi_padrao=Decimal("20.00"),
                    ),
                )
                ctr_horizon_est = await session.get(Contrato, c_schema.id)
                assert ctr_horizon_est is not None
                ctr_horizon_est.iniciado_em = datetime(2026, 8, 1, 9, 0, tzinfo=UTC)
                await session.flush()

                etapa_est = etapas_h["Estrutura"]
                it_laje = await item_repo.create_item_contratual(
                    session,
                    ctr_horizon_est.id,
                    ItemContratual_FromRequest_Schema(
                        etapa_id=etapa_est.id,
                        descricao="Concreto usinado fck 35 MPa bombado com aço CA-50",
                        unidade="m3",
                        quantidade=Decimal("400.0000"),
                        preco_unitario_sem_bdi=Decimal("950.00"),
                        bdi_percentual=Decimal("20.00"),
                    ),
                )
                it_forma = await item_repo.create_item_contratual(
                    session,
                    ctr_horizon_est.id,
                    ItemContratual_FromRequest_Schema(
                        etapa_id=etapa_est.id,
                        descricao="Sistema de fôrmas metálicas e escoramento estrutural",
                        unidade="m2",
                        quantidade=Decimal("1200.0000"),
                        preco_unitario_sem_bdi=Decimal("110.00"),
                        bdi_percentual=Decimal("20.00"),
                    ),
                )
                # Termo Aditivo positivo incorporado ao item
                await item_repo.registrar_aditivo(
                    session,
                    ctr_horizon_est.id,
                    it_laje.id,
                    AditivoContratual_FromRequest_Schema(
                        numero_termo="TA-01/2026",
                        delta_quantidade=Decimal("40.0000"),
                        justificativa="Reforço estrutural na transição do lazer suspenso.",
                    ),
                )

                # Lastro físico + FVS + Fotos reais na etapa Estrutura
                marco_est = marcos_h["Pilares e Lajes"]
                local_alvo = unidades_h[0] if unidades_h else locais_h[0]
                prog_est = await session.scalar(
                    select(ProgressoMarco).where(
                        ProgressoMarco.local_obra_id == local_alvo.id,
                        ProgressoMarco.marco_id == marco_est.id,
                    )
                )
                agora_est = datetime(2026, 11, 20, 14, 0, tzinfo=UTC)
                if prog_est is None:
                    prog_est = ProgressoMarco(
                        local_obra_id=local_alvo.id,
                        marco_id=marco_est.id,
                        status=ProgressStatus.CONCLUIDO.value,
                        iniciado_em=datetime(2026, 9, 10, 8, 0, tzinfo=UTC),
                        concluido_em=agora_est,
                    )
                    session.add(prog_est)
                    await session.flush()
                    session.add(
                        HistoricoProgressoMarco(
                            progresso_marco_id=prog_est.id,
                            status_anterior="EM_ANDAMENTO",
                            status_novo="CONCLUIDO",
                            alterado_por=gestor.id,
                            observacao="Laje tipo concretagem 100% liberada após ensaio de corpo de prova.",
                            alterado_em=agora_est,
                        )
                    )
                elif prog_est.status != ProgressStatus.CONCLUIDO.value:
                    prog_est.status = ProgressStatus.CONCLUIDO.value
                    prog_est.iniciado_em = prog_est.iniciado_em or datetime(2026, 9, 10, 8, 0, tzinfo=UTC)
                    prog_est.concluido_em = agora_est
                    await session.flush()

                prot_est = await session.scalar(
                    select(ProtocoloEvidencia).where(ProtocoloEvidencia.marco_id == marco_est.id)
                )
                if prot_est is None:
                    prot_est = ProtocoloEvidencia(
                        marco_id=marco_est.id,
                        nome="FVS — Conferência Estrutural e Concretagem",
                        descricao="Checklist obrigatório antes da liberação da medição estrutural.",
                        quantidade_minima=2,
                    )
                    session.add(prot_est)
                    await session.flush()
                itens_fvs = list(
                    (
                        await session.scalars(
                            select(ItemProtocolo).where(ItemProtocolo.protocolo_id == prot_est.id)
                        )
                    ).all()
                )
                if not itens_fvs:
                    item_fvs_1 = ItemProtocolo(
                        protocolo_id=prot_est.id,
                        nome="Conferência de aço e cobrimento",
                        obrigatorio=True,
                        ordem=1,
                    )
                    item_fvs_2 = ItemProtocolo(
                        protocolo_id=prot_est.id,
                        nome="Registro panorâmico pós-concretagem",
                        obrigatorio=True,
                        ordem=2,
                    )
                    session.add_all([item_fvs_1, item_fvs_2])
                    await session.flush()
                    itens_fvs = [item_fvs_1, item_fvs_2]

                urls_est = []
                for idx_img, item_fvs in enumerate(itens_fvs[:2], start=1):
                    img_arq = imagens[idx_img % len(imagens)]
                    url_ev = await _copiar_evidencia_e_registrar_arquivo(
                        session, horizon.id, gestor.id, img_arq, f"horizon-estrutura-0{idx_img}"
                    )
                    urls_est.append(url_ev)
                    ev = Evidencia(
                        progresso_marco_id=prog_est.id,
                        local_obra_id=local_alvo.id,
                        marco_id=marco_est.id,
                        item_protocolo_id=item_fvs.id,
                        arquivo_url=url_ev,
                        descricao_tecnica=f"Vistoria técnica estrutura #{idx_img} — Torre Horizon.",
                        capturado_em=datetime(2026, 11, 18 + idx_img, 10, 30, tzinfo=UTC),
                        capturado_por=gestor.id,
                    )
                    session.add(ev)
                    await session.flush()
                    if idx_img == 1:
                        pub = Publicacao(
                            progresso_marco_id=prog_est.id,
                            titulo="Laje do Pavimento Tipo concluída no Residencial Horizon",
                            texto_cliente="Etapa estrutural liberada com rastreabilidade fotográfica e ensaio tecnológico aprovado.",
                            proximo_passo="Início da etapa de vedações e prumadas hidráulicas.",
                            publicado_em=datetime(2026, 11, 21, 16, 0, tzinfo=UTC),
                            publicado_por=gestor.id,
                        )
                        session.add(pub)
                        await session.flush()
                        session.add(PublicacaoEvidencia(publicacao_id=pub.id, evidencia_id=ev.id))

                # BM-01 FATURADO (competência 2026-10)
                bm1 = await med_repo.criar_boletim(
                    session,
                    ctr_horizon_est.id,
                    BoletimMedicao_Create_Schema(
                        competencia="2026-10",
                        percentual_retencao=Decimal("5.00"),
                        percentual_reajuste=Decimal("0.00"),
                    ),
                )
                await med_repo.registrar_itens(
                    session,
                    ctr_horizon_est.id,
                    bm1.id,
                    BoletimMedicao_ItensUpdate_Schema(
                        itens=[
                            ItemBoletimMedicao_Input_Schema(
                                item_contratual_id=it_laje.id,
                                quantidade_medida=Decimal("120.0000"),
                            ),
                            ItemBoletimMedicao_Input_Schema(
                                item_contratual_id=it_forma.id,
                                quantidade_medida=Decimal("400.0000"),
                            ),
                        ]
                    ),
                )
                await med_repo.enviar_analise(session, ctr_horizon_est.id, bm1.id)
                await med_repo.aprovar_boletim(session, ctr_horizon_est.id, bm1.id)
                bm1 = await med_repo.faturar_boletim(
                    session,
                    ctr_horizon_est.id,
                    bm1.id,
                    BoletimMedicao_Faturar_Schema(numero_nota_fiscal="NF-00841"),
                )

                # BM-02 APROVADO (competência 2026-11 — Cenário APTO com glosa e reajuste)
                bm2 = await med_repo.criar_boletim(
                    session,
                    ctr_horizon_est.id,
                    BoletimMedicao_Create_Schema(
                        competencia="2026-11",
                        percentual_retencao=Decimal("5.00"),
                        percentual_reajuste=Decimal("3.20"),
                    ),
                )
                await med_repo.registrar_itens(
                    session,
                    ctr_horizon_est.id,
                    bm2.id,
                    BoletimMedicao_ItensUpdate_Schema(
                        itens=[
                            ItemBoletimMedicao_Input_Schema(
                                item_contratual_id=it_laje.id,
                                quantidade_medida=Decimal("150.0000"),
                                valor_glosa_item=Decimal("4200.00"),
                            ),
                            ItemBoletimMedicao_Input_Schema(
                                item_contratual_id=it_forma.id,
                                quantidade_medida=Decimal("450.0000"),
                            ),
                        ]
                    ),
                )
                await med_repo.enviar_analise(session, ctr_horizon_est.id, bm2.id)
                bm2 = await med_repo.aprovar_boletim(session, ctr_horizon_est.id, bm2.id)

                # Lançamento financeiro vinculado ao contrato A (aparece na conciliação)
                session.add_all(
                    [
                        LancamentoFinanceiro(
                            id=uuid.uuid4(),
                            empreendimento_id=horizon.id,
                            tipo="DESPESA",
                            categoria_dre="CUSTO_DIRETO_MAO_OBRA",
                            descricao="Faturamento BM-01 Supraestrutura Horizon (NF-00841)",
                            competencia="2026-10",
                            data_vencimento=date(2026, 11, 10),
                            data_pagamento=date(2026, 11, 9),
                            status="PAGO",
                            valor=bm1.valor_liquido,
                            contrato_id=ctr_horizon_est.id,
                        ),
                        LancamentoFinanceiro(
                            id=uuid.uuid4(),
                            empreendimento_id=horizon.id,
                            tipo="DESPESA",
                            categoria_dre="CUSTO_DIRETO_MATERIAL",
                            descricao="Provisão BM-02 Supraestrutura Horizon",
                            competencia="2026-11",
                            data_vencimento=date(2026, 12, 10),
                            status="PREVISTO",
                            valor=bm2.valor_liquido,
                            contrato_id=ctr_horizon_est.id,
                        ),
                    ]
                )

            # Contrato B — Cenário PENDENTE_DE_REVISAO (Acabamentos sem lastro físico nem fotos de Acabamentos)
            ctr_horizon_acab = await session.scalar(
                select(Contrato).where(
                    Contrato.empreendimento_id == horizon.id,
                    Contrato.objeto == "Acabamentos e Fachada — Torre Horizon",
                )
            )
            if ctr_horizon_acab is None:
                c_acab = await contrato_repo.create_contrato(
                    session,
                    Contrato_FromRequest_Schema(
                        empreendimento_id=horizon.id,
                        contratante_id=incorporadora.id,
                        contratado_id=empreiteira_acab.id,
                        descricao="Revestimento texturizado de fachada, esquadrias de alumínio e pintura.",
                        objeto="Acabamentos e Fachada — Torre Horizon",
                        valor_total=Decimal("240000.00"),
                        bdi_padrao=Decimal("18.00"),
                    ),
                )
                it_acab = await item_repo.create_item_contratual(
                    session,
                    c_acab.id,
                    ItemContratual_FromRequest_Schema(
                        etapa_id=etapas_h["Acabamentos"].id,
                        descricao="Revestimento acrílico elastomérico em fachada",
                        unidade="m2",
                        quantidade=Decimal("1500.0000"),
                        preco_unitario_sem_bdi=Decimal("120.00"),
                        bdi_percentual=Decimal("18.00"),
                    ),
                )
                bm_acab = await med_repo.criar_boletim(
                    session,
                    c_acab.id,
                    BoletimMedicao_Create_Schema(
                        competencia="2026-12",
                        percentual_retencao=Decimal("5.00"),
                        percentual_reajuste=Decimal("0.00"),
                    ),
                )
                await med_repo.registrar_itens(
                    session,
                    c_acab.id,
                    bm_acab.id,
                    BoletimMedicao_ItensUpdate_Schema(
                        itens=[
                            ItemBoletimMedicao_Input_Schema(
                                item_contratual_id=it_acab.id,
                                quantidade_medida=Decimal("320.0000"),
                            )
                        ]
                    ),
                )
                await med_repo.enviar_analise(session, c_acab.id, bm_acab.id)

            # Contrato C — RASCUNHO zerado + Contrato D INATIVO
            ctr_rasc = await session.scalar(
                select(Contrato).where(
                    Contrato.empreendimento_id == horizon.id,
                    Contrato.objeto == "Impermeabilização de Áreas Molhadas",
                )
            )
            if ctr_rasc is None:
                c_rasc = await contrato_repo.create_contrato(
                    session,
                    Contrato_FromRequest_Schema(
                        empreendimento_id=horizon.id,
                        contratante_id=incorporadora.id,
                        contratado_id=empreiteira_acab.id,
                        descricao="Manta asfáltica e cristalização de reservatórios.",
                        objeto="Impermeabilização de Áreas Molhadas",
                        valor_total=Decimal("85000.00"),
                        bdi_padrao=Decimal("15.00"),
                    ),
                )
                await med_repo.criar_boletim(
                    session,
                    c_rasc.id,
                    BoletimMedicao_Create_Schema(
                        competencia="2026-12",
                        percentual_retencao=Decimal("5.00"),
                    ),
                )

            # Lançamentos gerais do empreendimento (SEM contrato_id) cobrindo todas as categorias DRE
            lancs_horizon = await session.scalar(
                select(func.count())
                .select_from(LancamentoFinanceiro)
                .where(
                    LancamentoFinanceiro.empreendimento_id == horizon.id,
                    LancamentoFinanceiro.contrato_id.is_(None),
                )
            )
            if not lancs_horizon:
                session.add_all(
                    [
                        LancamentoFinanceiro(
                            id=uuid.uuid4(),
                            empreendimento_id=horizon.id,
                            tipo="RECEITA",
                            categoria_dre="RECEITA_BRUTA",
                            descricao="Repasse bancário carteira de vendas — Out/2026",
                            competencia="2026-10",
                            data_vencimento=date(2026, 10, 20),
                            data_pagamento=date(2026, 10, 20),
                            status="PAGO",
                            valor=Decimal("420000.00"),
                            contrato_id=None,
                        ),
                        LancamentoFinanceiro(
                            id=uuid.uuid4(),
                            empreendimento_id=horizon.id,
                            tipo="RECEITA",
                            categoria_dre="RECEITA_BRUTA",
                            descricao="Recebíveis carteira de clientes — Nov/2026",
                            competencia="2026-11",
                            data_vencimento=date(2026, 11, 20),
                            data_pagamento=date(2026, 11, 20),
                            status="PAGO",
                            valor=Decimal("485000.00"),
                            contrato_id=None,
                        ),
                        LancamentoFinanceiro(
                            id=uuid.uuid4(),
                            empreendimento_id=horizon.id,
                            tipo="DESPESA",
                            categoria_dre="DEDUCAO_IMPOSTO",
                            descricao="RET / PIS / COFINS / ISS sobre vendas — Nov/2026",
                            competencia="2026-11",
                            data_vencimento=date(2026, 11, 25),
                            data_pagamento=date(2026, 11, 25),
                            status="PAGO",
                            valor=Decimal("24250.00"),
                            contrato_id=None,
                        ),
                        LancamentoFinanceiro(
                            id=uuid.uuid4(),
                            empreendimento_id=horizon.id,
                            tipo="DESPESA",
                            categoria_dre="CUSTO_DIRETO_OUTROS",
                            descricao="Locação de grua ascensional e elevador cremalheira",
                            competencia="2026-11",
                            data_vencimento=date(2026, 11, 28),
                            data_pagamento=date(2026, 11, 28),
                            status="PAGO",
                            valor=Decimal("31500.00"),
                            contrato_id=None,
                        ),
                        LancamentoFinanceiro(
                            id=uuid.uuid4(),
                            empreendimento_id=horizon.id,
                            tipo="DESPESA",
                            categoria_dre="DESPESA_ADMINISTRATIVA",
                            descricao="Taxas cartorárias, administração de canteiro e seguros",
                            competencia="2026-12",
                            data_vencimento=date(2026, 12, 15),
                            status="PREVISTO",
                            valor=Decimal("18400.00"),
                            contrato_id=None,
                        ),
                        LancamentoFinanceiro(
                            id=uuid.uuid4(),
                            empreendimento_id=horizon.id,
                            tipo="DESPESA",
                            categoria_dre="CUSTO_DIRETO_MATERIAL",
                            descricao="Pedido cancelado de escoras extras (substituído por aditivo)",
                            competencia="2026-10",
                            data_vencimento=date(2026, 10, 12),
                            status="CANCELADO",
                            valor=Decimal("9800.00"),
                            contrato_id=None,
                        ),
                    ]
                )

        # 5. Cenário APTO_COM_RESSALVAS em Lumina Corporate Center (CONCLUIDO + contrato finalizado sem FVS)
        if lumina is not None:
            locais_l, etapas_l, marcos_l = await _garantir_estrutura_e_taxonomia(session, lumina)
            ctr_lum = await session.scalar(
                select(Contrato).where(
                    Contrato.empreendimento_id == lumina.id,
                    Contrato.objeto == "Instalações Prediais — Lumina Corporate",
                )
            )
            if ctr_lum is None:
                c_lum = await contrato_repo.create_contrato(
                    session,
                    Contrato_FromRequest_Schema(
                        empreendimento_id=lumina.id,
                        contratante_id=incorporadora.id,
                        contratado_id=empreiteira_estrutura.id,
                        descricao="Execução integral de instalações elétricas e hidrossanitárias corporativas.",
                        objeto="Instalações Prediais — Lumina Corporate",
                        valor_total=Decimal("140000.00"),
                        bdi_padrao=Decimal("15.00"),
                    ),
                )
                ctr_lum_model = await session.get(Contrato, c_lum.id)
                assert ctr_lum_model is not None
                ctr_lum_model.iniciado_em = datetime(2026, 6, 1, 9, 0, tzinfo=UTC)
                await session.flush()

                it_lum = await item_repo.create_item_contratual(
                    session,
                    c_lum.id,
                    ItemContratual_FromRequest_Schema(
                        etapa_id=etapas_l["Instalações"].id,
                        descricao="Subestação aérea e quadros gerais de distribuição",
                        unidade="cj",
                        quantidade=Decimal("4.0000"),
                        preco_unitario_sem_bdi=Decimal("25000.00"),
                        bdi_percentual=Decimal("15.00"),
                    ),
                )

                # Lastro concluído e foto na competência, MAS sem ProtocoloEvidencia (FVS N/A -> APTO_COM_RESSALVAS)
                mk_inst = marcos_l["Quadros Elétricos"]
                loc_l = locais_l[0]
                prog_l = await session.scalar(
                    select(ProgressoMarco).where(
                        ProgressoMarco.local_obra_id == loc_l.id,
                        ProgressoMarco.marco_id == mk_inst.id,
                    )
                )
                if prog_l is None:
                    prog_l = ProgressoMarco(
                        local_obra_id=loc_l.id,
                        marco_id=mk_inst.id,
                        status=ProgressStatus.CONCLUIDO.value,
                        iniciado_em=datetime(2026, 8, 5, 8, 0, tzinfo=UTC),
                        concluido_em=datetime(2026, 9, 15, 17, 0, tzinfo=UTC),
                    )
                    session.add(prog_l)
                    await session.flush()

                url_lum = await _copiar_evidencia_e_registrar_arquivo(
                    session, lumina.id, gestor.id, imagens[2 % len(imagens)], "lumina-instalacoes-01"
                )
                session.add(
                    Evidencia(
                        progresso_marco_id=prog_l.id,
                        local_obra_id=loc_l.id,
                        marco_id=mk_inst.id,
                        arquivo_url=url_lum,
                        descricao_tecnica="Quadros energizados e testados — entrega final Lumina.",
                        capturado_em=datetime(2026, 9, 14, 15, 0, tzinfo=UTC),
                        capturado_por=gestor.id,
                    )
                )

                bm_l = await med_repo.criar_boletim(
                    session,
                    c_lum.id,
                    BoletimMedicao_Create_Schema(
                        competencia="2026-09",
                        percentual_retencao=Decimal("0.00"),
                    ),
                )
                await med_repo.registrar_itens(
                    session,
                    c_lum.id,
                    bm_l.id,
                    BoletimMedicao_ItensUpdate_Schema(
                        itens=[
                            ItemBoletimMedicao_Input_Schema(
                                item_contratual_id=it_lum.id,
                                quantidade_medida=Decimal("4.0000"),
                            )
                        ]
                    ),
                )
                await med_repo.enviar_analise(session, c_lum.id, bm_l.id)
                await med_repo.aprovar_boletim(session, c_lum.id, bm_l.id)
                await med_repo.faturar_boletim(
                    session,
                    c_lum.id,
                    bm_l.id,
                    BoletimMedicao_Faturar_Schema(numero_nota_fiscal="NF-00712"),
                )
                ctr_lum_model.status = "finalizado"
                ctr_lum_model.finalizado_em = datetime(2026, 9, 30, 18, 0, tzinfo=UTC)

        # 6. Contrato INATIVO + BM ESTORNADO no Complexo Solaris Corporate (INATIVO)
        if solaris_inativa is not None:
            await _garantir_estrutura_e_taxonomia(session, solaris_inativa)
            ctr_sol = await session.scalar(
                select(Contrato).where(
                    Contrato.empreendimento_id == solaris_inativa.id,
                    Contrato.objeto == "Demolição e Terraplanagem — Solaris",
                )
            )
            if ctr_sol is None:
                c_sol = await contrato_repo.create_contrato(
                    session,
                    Contrato_FromRequest_Schema(
                        empreendimento_id=solaris_inativa.id,
                        contratante_id=incorporadora.id,
                        contratado_id=empreiteira_estrutura.id,
                        descricao="Serviço suspenso por replanejamento de projeto.",
                        objeto="Demolição e Terraplanagem — Solaris",
                        valor_total=Decimal("90000.00"),
                        bdi_padrao=Decimal("10.00"),
                    ),
                )
                ctr_sol_model = await session.get(Contrato, c_sol.id)
                assert ctr_sol_model is not None
                ctr_sol_model.status = "inativo"
                await session.flush()

        # 6b. Garante contratos, BMs e lançamentos financeiros completos para TODAS as obras restantes
        # (inclusive Lumina receitas e as 13 obras da Vitrine que antes estavam sem financeiro)
        todas_obras = list(
            (await session.scalars(select(Empreendimento).order_by(Empreendimento.id))).all()
        )
        for idx_obra, obra in enumerate(todas_obras):
            # Garante estrutura mínima se ainda não houver e contratos caso não existam
            qtd_ctrs = await session.scalar(
                select(func.count()).select_from(Contrato).where(Contrato.empreendimento_id == obra.id)
            )
            if not qtd_ctrs:
                _locais_o, etapas_o, _marcos_o = await _garantir_estrutura_e_taxonomia(session, obra)
                escala = Decimal(str(1 + (idx_obra % 5) * 0.35))
                valor_base = (Decimal("420000.00") * escala).quantize(Decimal("0.01"))
                c_auto = await contrato_repo.create_contrato(
                    session,
                    Contrato_FromRequest_Schema(
                        empreendimento_id=obra.id,
                        contratante_id=incorporadora.id,
                        contratado_id=(
                            empreiteira_estrutura.id if idx_obra % 2 == 0 else empreiteira_acab.id
                        ),
                        descricao=f"Execução de engenharia civil e etapas principais — {obra.nome}.",
                        objeto=f"Empreitada Principal — {obra.nome}",
                        valor_total=valor_base,
                        bdi_padrao=Decimal("18.00"),
                    ),
                )
                et_alvo = etapas_o["Estrutura"] if idx_obra % 2 == 0 else etapas_o["Fundação"]
                it_auto = await item_repo.create_item_contratual(
                    session,
                    c_auto.id,
                    ItemContratual_FromRequest_Schema(
                        etapa_id=et_alvo.id,
                        descricao=f"Pacote executivo {et_alvo.nome} — {obra.nome}",
                        unidade="vb",
                        quantidade=Decimal("100.0000"),
                        preco_unitario_sem_bdi=(Decimal("3200.00") * escala).quantize(Decimal("0.01")),
                        bdi_percentual=Decimal("18.00"),
                    ),
                )
                # Define percentual medido compatível com o status da obra
                qtd_medida_1 = (
                    Decimal("45.0000")
                    if obra.status == "CONCLUIDO"
                    else Decimal("28.0000")
                    if obra.status == "EM_ANDAMENTO"
                    else Decimal("12.0000")
                )
                bm_auto = await med_repo.criar_boletim(
                    session,
                    c_auto.id,
                    BoletimMedicao_Create_Schema(
                        competencia="2026-11",
                        percentual_retencao=Decimal("5.00"),
                        percentual_reajuste=Decimal("1.50"),
                    ),
                )
                await med_repo.registrar_itens(
                    session,
                    c_auto.id,
                    bm_auto.id,
                    BoletimMedicao_ItensUpdate_Schema(
                        itens=[
                            ItemBoletimMedicao_Input_Schema(
                                item_contratual_id=it_auto.id,
                                quantidade_medida=qtd_medida_1,
                            )
                        ]
                    ),
                )
                await med_repo.enviar_analise(session, c_auto.id, bm_auto.id)
                bm_auto = await med_repo.aprovar_boletim(session, c_auto.id, bm_auto.id)
                if obra.status in ("CONCLUIDO", "EM_ANDAMENTO"):
                    bm_auto = await med_repo.faturar_boletim(
                        session,
                        c_auto.id,
                        bm_auto.id,
                        BoletimMedicao_Faturar_Schema(
                            numero_nota_fiscal=f"NF-{2000 + obra.id}"
                        ),
                    )
                if obra.status == "INATIVO":
                    ctr_in = await session.get(Contrato, c_auto.id)
                    if ctr_in is not None:
                        ctr_in.status = "inativo"
                elif obra.status == "CONCLUIDO":
                    ctr_fim = await session.get(Contrato, c_auto.id)
                    if ctr_fim is not None:
                        ctr_fim.status = "finalizado"

            # Garante lançamentos financeiros DRE (Receitas + Custos + Impostos + Despesas) para TODAS as obras
            qtd_lancs = await session.scalar(
                select(func.count())
                .select_from(LancamentoFinanceiro)
                .where(LancamentoFinanceiro.empreendimento_id == obra.id)
            )
            if not qtd_lancs:
                fator = Decimal(str(1 + (idx_obra % 6) * 0.25))
                ctr_ref = await session.scalar(
                    select(Contrato.id)
                    .where(Contrato.empreendimento_id == obra.id)
                    .limit(1)
                )
                session.add_all(
                    [
                        LancamentoFinanceiro(
                            id=uuid.uuid4(),
                            empreendimento_id=obra.id,
                            tipo="RECEITA",
                            categoria_dre="RECEITA_BRUTA",
                            descricao=f"Recebíveis de carteira e repasses — {obra.nome} (Out/2026)",
                            competencia="2026-10",
                            data_vencimento=date(2026, 10, 20),
                            data_pagamento=date(2026, 10, 20),
                            status="PAGO",
                            valor=(Decimal("320000.00") * fator).quantize(Decimal("0.01")),
                            contrato_id=None,
                        ),
                        LancamentoFinanceiro(
                            id=uuid.uuid4(),
                            empreendimento_id=obra.id,
                            tipo="RECEITA",
                            categoria_dre="RECEITA_BRUTA",
                            descricao=f"Aportes e vendas comercializadas — {obra.nome} (Nov/2026)",
                            competencia="2026-11",
                            data_vencimento=date(2026, 11, 20),
                            data_pagamento=date(2026, 11, 20),
                            status="PAGO",
                            valor=(Decimal("390000.00") * fator).quantize(Decimal("0.01")),
                            contrato_id=None,
                        ),
                        LancamentoFinanceiro(
                            id=uuid.uuid4(),
                            empreendimento_id=obra.id,
                            tipo="RECEITA",
                            categoria_dre="RECEITA_BRUTA",
                            descricao=f"Previsão de recebimento de unidades — {obra.nome} (Dez/2026)",
                            competencia="2026-12",
                            data_vencimento=date(2026, 12, 20),
                            status="PREVISTO",
                            valor=(Decimal("280000.00") * fator).quantize(Decimal("0.01")),
                            contrato_id=None,
                        ),
                        LancamentoFinanceiro(
                            id=uuid.uuid4(),
                            empreendimento_id=obra.id,
                            tipo="DESPESA",
                            categoria_dre="DEDUCAO_IMPOSTO",
                            descricao=f"RET / PIS / COFINS / ISS — {obra.nome}",
                            competencia="2026-11",
                            data_vencimento=date(2026, 11, 25),
                            data_pagamento=date(2026, 11, 25),
                            status="PAGO",
                            valor=(Decimal("21300.00") * fator).quantize(Decimal("0.01")),
                            contrato_id=None,
                        ),
                        LancamentoFinanceiro(
                            id=uuid.uuid4(),
                            empreendimento_id=obra.id,
                            tipo="DESPESA",
                            categoria_dre="CUSTO_DIRETO_MATERIAL",
                            descricao=f"Insumos e fornecimento contratual — {obra.nome}",
                            competencia="2026-10",
                            data_vencimento=date(2026, 10, 28),
                            data_pagamento=date(2026, 10, 28),
                            status="PAGO",
                            valor=(Decimal("145000.00") * fator).quantize(Decimal("0.01")),
                            contrato_id=ctr_ref,
                        ),
                        LancamentoFinanceiro(
                            id=uuid.uuid4(),
                            empreendimento_id=obra.id,
                            tipo="DESPESA",
                            categoria_dre="CUSTO_DIRETO_MAO_OBRA",
                            descricao=f"Medição empreiteira principal — {obra.nome}",
                            competencia="2026-11",
                            data_vencimento=date(2026, 11, 28),
                            data_pagamento=date(2026, 11, 28),
                            status="PAGO",
                            valor=(Decimal("165000.00") * fator).quantize(Decimal("0.01")),
                            contrato_id=ctr_ref,
                        ),
                        LancamentoFinanceiro(
                            id=uuid.uuid4(),
                            empreendimento_id=obra.id,
                            tipo="DESPESA",
                            categoria_dre="CUSTO_DIRETO_OUTROS",
                            descricao=f"Locação de equipamentos e canteiro — {obra.nome}",
                            competencia="2026-12",
                            data_vencimento=date(2026, 12, 18),
                            status="PREVISTO",
                            valor=(Decimal("42000.00") * fator).quantize(Decimal("0.01")),
                            contrato_id=None,
                        ),
                        LancamentoFinanceiro(
                            id=uuid.uuid4(),
                            empreendimento_id=obra.id,
                            tipo="DESPESA",
                            categoria_dre="DESPESA_ADMINISTRATIVA",
                            descricao=f"Taxas de engenharia, seguros e gestão — {obra.nome}",
                            competencia="2026-12",
                            data_vencimento=date(2026, 12, 22),
                            status="PREVISTO",
                            valor=(Decimal("28500.00") * fator).quantize(Decimal("0.01")),
                            contrato_id=None,
                        ),
                    ]
                )
                await session.flush()

        # 7. Leads da Vitrine Pública (LeadConstrutora)
        leads_existentes = await session.scalar(select(func.count()).select_from(LeadConstrutora))
        if not leads_existentes:
            session.add_all(
                [
                    LeadConstrutora(
                        nome="Eduardo Câmara",
                        empresa="Câmara Capital & Participações",
                        email="eduardo@camaracapital.com.br",
                        telefone="(63) 99811-2233",
                        empreendimento_id=horizon.id if horizon else None,
                        mensagem="Interesse em unidades acima do 15º andar e acompanhamento via painel Constructo.",
                    ),
                    LeadConstrutora(
                        nome="Fernanda Lima",
                        empresa="Grupo Cerrado Incorporações",
                        email="fernanda.lima@grupocerrado.com.br",
                        telefone="(62) 99944-5566",
                        empreendimento_id=lumina.id if lumina else None,
                        mensagem="Solicito apresentação de salas corporativas e memória técnica de entrega.",
                    ),
                    LeadConstrutora(
                        nome="Henrique Duarte",
                        empresa="Construtora Horizonte Sul",
                        email="henrique@horizontesul.eng.br",
                        telefone="(41) 99722-8800",
                        empreendimento_id=None,
                        mensagem="Gostaria de contratar a plataforma Constructo para auditar 4 obras simultâneas.",
                    ),
                ]
            )

        await session.commit()

        # Resumo final
        tabelas = [
            "empreendimentos",
            "usuarios",
            "auditorias_papeis_usuario",
            "empresa",
            "contrato",
            "itens_contratuais",
            "aditivos_contratuais",
            "boletins_medicao",
            "locais_obra",
            "etapas",
            "marcos",
            "progressos_marco",
            "protocolos_evidencia",
            "itens_protocolo",
            "evidencias",
            "arquivos_evidencia",
            "publicacoes",
            "lancamentos_financeiros",
            "leads_construtoras",
        ]
        from sqlalchemy import text

        for tb in tabelas:
            cnt = await session.scalar(text(f'SELECT count(*) FROM "{tb}"'))
            print(f"{tb}: {cnt}")
    finally:
        await session.close()


if __name__ == "__main__":
    asyncio.run(popular_cenarios())
