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
