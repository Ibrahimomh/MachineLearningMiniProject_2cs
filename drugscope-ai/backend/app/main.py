"""FastAPI application entrypoint for DrugScope."""

from __future__ import annotations

import logging
import sys
from contextlib import asynccontextmanager
from pathlib import Path
from typing import AsyncIterator

# Allow running directly via `python drugscope-ai/backend/app/main.py`
_BACKEND_DIR = str(Path(__file__).resolve().parents[1])
if _BACKEND_DIR not in sys.path:
    sys.path.insert(0, _BACKEND_DIR)

from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware
from fastapi.middleware.gzip import GZipMiddleware

from app.config import CORS_ORIGINS, RESEARCH_DISCLAIMER
from app.models.database import init_db
from app.routers import discovery, hypotheses, molecules, reviews, targets
from app.state import state

logging.basicConfig(
    level=logging.INFO,
    format="%(asctime)s [%(levelname)s] %(name)s: %(message)s",
)


@asynccontextmanager
async def lifespan(_app: FastAPI) -> AsyncIterator[None]:
    init_db()
    state.initialize()
    yield


app = FastAPI(
    title="DrugScope API",
    description=(
        "Scientific hypothesis exploration API for ChEMBL human kinase drug repurposing. "
        + RESEARCH_DISCLAIMER
    ),
    version="1.0.0",
    lifespan=lifespan,
)

# Compresses the larger payloads, such as the molecule map.
app.add_middleware(GZipMiddleware, minimum_size=2048)

app.add_middleware(
    CORSMiddleware,
    allow_origins=CORS_ORIGINS,
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

app.include_router(hypotheses.router)
app.include_router(molecules.router)
app.include_router(targets.router)
app.include_router(reviews.router)
app.include_router(discovery.router)


@app.get("/api/health")
def health_check() -> dict[str, str]:
    return {
        "status": "ok",
        "service": "DrugScope API",
        "disclaimer": RESEARCH_DISCLAIMER,
    }


if __name__ == "__main__":
    import uvicorn

    uvicorn.run("app.main:app", host="127.0.0.1", port=8000, reload=False)
