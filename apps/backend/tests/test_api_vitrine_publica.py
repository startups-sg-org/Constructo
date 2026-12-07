import asyncio
from decimal import Decimal

from fastapi.testclient import TestClient
from sqlalchemy import event
from sqlalchemy.ext.asyncio import async_sessionmaker, create_async_engine

from backend.banco_de_dados.connections.database_postgres import Base, get_db
from backend.banco_de_dados.registro_modelos import registrar_modelos
from backend.main import app
from backend.modulos.dominio.modelos import (
    Empreendimento,
    Etapa,
    LocalObra,
    Marco,
    ProgressoMarco,
    Taxonomia,
)
from backend.modulos.dominio.regras import EstadoMarco, TipoLocal


def test_vitrine_publica_filtra_e_nao_expoe_obras_privadas(tmp_path):
    registrar_modelos()
    engine = create_async_engine(f"sqlite+aiosqlite:///{tmp_path / 'vitrine.db'}")

    @event.listens_for(engine.sync_engine, "connect")
    def ativar_fk(dbapi_connection, _):
        dbapi_connection.execute("PRAGMA foreign_keys=ON")

    factory = async_sessionmaker(engine, expire_on_commit=False)

    async def preparar():
        async with engine.begin() as connection:
            await connection.run_sync(Base.metadata.create_all)
        async with factory() as session:
            pub_1 = Empreendimento(
                nome="Residencial Horizon",
                descricao="Torre contemporânea de alto padrão.",
                endereco="Av. Teotônio Segurado, Quadra 201",
                status="EM_ANDAMENTO",
                publico_vitrine=True,
                destaque_vitrine=True,
                construtora_nome="Construtora Alpha",
                cidade_uf="Palmas, TO",
                tipologia="Alto Padrão",
                previsao_entrega="Dez/2026",
                area_total_m2=Decimal("12400.00"),
                capa_url="/images/obra-horizon.svg",
                contato_comercial="comercial@alpha.com.br",
            )
            privado = Empreendimento(
                nome="Obra Interna Privada",
                status="EM_ANDAMENTO",
                publico_vitrine=False,
                construtora_nome="Construtora Beta",
                cidade_uf="Goiânia, GO",
            )
            inativo = Empreendimento(
                nome="Empreendimento Arquivado",
                status="INATIVO",
                publico_vitrine=True,
                construtora_nome="Construtora Alpha",
                cidade_uf="Palmas, TO",
            )
            session.add_all([pub_1, privado, inativo])
            await session.flush()

            bloco = LocalObra(
                empreendimento_id=pub_1.id, nome="Torre A", tipo=TipoLocal.TORRE, ordem=1
            )
            session.add(bloco)
            await session.flush()
            pav = LocalObra(
                empreendimento_id=pub_1.id,
                parent_id=bloco.id,
                nome="1º Pavimento",
                tipo=TipoLocal.PAVIMENTO,
                ordem=1,
            )
            session.add(pav)
            await session.flush()
            uni = LocalObra(
                empreendimento_id=pub_1.id,
                parent_id=pav.id,
                nome="Unidade 101",
                tipo=TipoLocal.UNIDADE,
                ordem=1,
            )
            session.add(uni)
            await session.flush()

            tax = Taxonomia(empreendimento_id=pub_1.id, nome="Padrão")
            session.add(tax)
            await session.flush()
            etapa = Etapa(taxonomia_id=tax.id, nome="Fachada & Acabamentos", ordem=1)
            session.add(etapa)
            await session.flush()
            marco = Marco(etapa_id=etapa.id, nome="Execução", ordem=1)
            session.add(marco)
            await session.flush()
            session.add(
                ProgressoMarco(
                    local_obra_id=uni.id,
                    marco_id=marco.id,
                    status=EstadoMarco.CONCLUIDO.value,
                    iniciado_em=pub_1.criado_em,
                    concluido_em=pub_1.criado_em,
                )
            )
            await session.commit()
            return pub_1.id

    pub_id = asyncio.run(preparar())

    async def fornecer_sessao():
        async with factory() as session:
            try:
                yield session
                await session.commit()
            except Exception:
                await session.rollback()
                raise

    app.dependency_overrides[get_db] = fornecer_sessao

    try:
        with TestClient(app) as cliente:
            # Sem autenticacao!
            resp = cliente.get("/publico/empreendimentos")
            assert resp.status_code == 200
            dados = resp.json()
            assert len(dados) == 1
            item = dados[0]
            assert item["id"] == pub_id
            assert item["nome"] == "Residencial Horizon"
            assert item["total_torres"] == 1
            assert item["total_pavimentos"] == 1
            assert item["total_unidades"] == 1
            assert item["percentual_fisico"] == "100.00"
            assert "valor_contratado" not in item

            # Filtro por cidade / tipologia / progresso
            assert (
                len(cliente.get("/publico/empreendimentos?cidade=Palmas").json()) == 1
            )
            assert (
                len(cliente.get("/publico/empreendimentos?cidade=Curitiba").json()) == 0
            )
            assert (
                len(cliente.get("/publico/empreendimentos?estagio=EM_OBRAS").json()) == 1
            )
            assert (
                len(cliente.get("/publico/empreendimentos?progresso_min=50").json()) == 1
            )

            # Envio de lead publico
            lead = cliente.post(
                "/publico/leads-construtoras",
                json={
                    "nome": "Carlos Diretor",
                    "empresa": "Vértice Incorporadora",
                    "email": "carlos@vertice.com.br",
                    "telefone": "63999990000",
                    "empreendimento_id": pub_id,
                    "mensagem": "Interesse em demonstração do Constructo.",
                },
            )
            assert lead.status_code == 201
            assert lead.json()["empresa"] == "Vértice Incorporadora"
    finally:
        app.dependency_overrides.clear()
        asyncio.run(engine.dispose())
