from fastapi import FastAPI, Request
from fastapi.middleware.cors import CORSMiddleware
from fastapi.staticfiles import StaticFiles

from backend.modulos.contracts.routes import (
    contratos_router,
    empresas_router,
    itens_contratuais_router,
    medicoes_router,
)
from backend.modulos.dominio.protocolos_rotas import protocolos_router
from backend.modulos.dominio.rotas import progresso_router, publico_router
from backend.modulos.dominio.rotas import router as dominio_router
from backend.modulos.evidencias.routes import (
    router as evidencias_router,
)
from backend.modulos.evidencias.routes import (
    upload_router as evidencias_upload_router,
)
from backend.modulos.evidencias.storage import DIRETORIO_UPLOADS
from backend.modulos.financeiro.routes import financeiro_router
from backend.modulos.usuarios.rotas import router as usuarios_router

origins = [
    "http://localhost:5173",
    "http://127.0.0.1:5173",
    "http://localhost:5174",

]

app = FastAPI()

app.add_middleware(
    CORSMiddleware,
    allow_origins=origins,
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

app.include_router(usuarios_router)
app.include_router(dominio_router)
app.include_router(publico_router)
app.include_router(protocolos_router)
app.include_router(progresso_router)
app.include_router(evidencias_router)
app.include_router(evidencias_upload_router)
app.mount("/uploads", StaticFiles(directory=DIRETORIO_UPLOADS), name="evidencias_publicas")


@app.middleware("http")
async def garantir_vary_uploads(request: Request, call_next):
    response = await call_next(request)
    if request.url.path.startswith("/uploads"):
        # Evita reaproveitamento incorreto de cache sem CORS ao rasterizar evidências para PDF
        response.headers.setdefault("Vary", "Origin")
        response.headers.setdefault("Cache-Control", "no-cache")
    return response

#--------------------------------------
# Rotas do módulo contracts
#--------------------------------------
app.include_router(empresas_router)
app.include_router(contratos_router)
app.include_router(itens_contratuais_router)
app.include_router(medicoes_router)
app.include_router(financeiro_router)


@app.get("/health", tags=["health"])
async def health_check() -> dict[str, str]:
    return {"status": "ok"}
