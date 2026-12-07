"""Application configuration and filesystem paths for DrugScope AI."""

from __future__ import annotations

import os
from pathlib import Path

# MachineLearningMiniProject_2cs/drugscope-ai/backend/app/config.py -> parents[3] is MachineLearningMiniProject_2cs/
BACKEND_DIR = Path(__file__).resolve().parents[1]
PROJECT_ROOT = Path(__file__).resolve().parents[3]

# Source data directories (read-only)
DEFAULT_RAW_DATA_DIR = PROJECT_ROOT / "data" / "raw"
DEFAULT_RULES_DATA_DIR = PROJECT_ROOT / "data" / "results" / "association_by_family"
DEFAULT_CLUSTERING_WARD_DIR = PROJECT_ROOT / "data" / "results" / "clustering" / "ward"
DEFAULT_CLUSTERING_HDBSCAN_DIR = PROJECT_ROOT / "data" / "results" / "clustering" / "hdbscan"

RAW_DATA_DIR = Path(os.getenv("DRUGSCOPE_RAW_DATA_DIR", str(DEFAULT_RAW_DATA_DIR)))
RULES_DATA_DIR = Path(os.getenv("DRUGSCOPE_RULES_DATA_DIR", str(DEFAULT_RULES_DATA_DIR)))
CLUSTERING_WARD_DIR = Path(
    os.getenv("DRUGSCOPE_CLUSTERING_WARD_DIR", str(DEFAULT_CLUSTERING_WARD_DIR))
)
CLUSTERING_HDBSCAN_DIR = Path(
    os.getenv("DRUGSCOPE_CLUSTERING_HDBSCAN_DIR", str(DEFAULT_CLUSTERING_HDBSCAN_DIR))
)

# Local SQLite database for lab reviews, comments, and structure caches
DATA_STORE_DIR = BACKEND_DIR / "storage"
DATA_STORE_DIR.mkdir(parents=True, exist_ok=True)
SQLITE_DB_PATH = Path(os.getenv("DRUGSCOPE_DB_PATH", str(DATA_STORE_DIR / "drugscope.db")))

# External API base URLs (for target_chembl_id -> UniProt -> AlphaFold DB)
CHEMBL_API_BASE = "https://www.ebi.ac.uk/chembl/api/data"
ALPHAFOLD_API_BASE = "https://alphafold.ebi.ac.uk/api/prediction"

# CORS origins allowed for the Next.js frontend
CORS_ORIGINS = [
    origin.strip()
    for origin in os.getenv(
        "DRUGSCOPE_CORS_ORIGINS",
        "http://localhost:3000,http://127.0.0.1:3000,http://localhost:3001",
    ).split(",")
    if origin.strip()
]

RESEARCH_DISCLAIMER = (
    "Computational research hypothesis generated from ChEMBL bioactivity and association-rule "
    "models. For laboratory research and hypothesis prioritization only — NOT a clinical "
    "recommendation or medical advice."
)
