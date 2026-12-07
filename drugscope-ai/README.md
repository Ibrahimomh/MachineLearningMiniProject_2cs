# DrugScope AI

A scientific web platform for biology/pharmacology labs and medical researchers to explore, explain, inspect in 2D/3D, and review AI-generated **Molecule → Kinase Target → Disease** drug-repurposing hypotheses.

> **Research Use Only:** All hypotheses presented by DrugScope AI are computational research hypotheses generated from ChEMBL bioactivities and association-rule models. They are **not** clinical recommendations or medical advice.

---

## How to Start the Servers

Run all commands from `c:\Users\ibrah\Downloads\ML\MINIPROJET\MiniProject\MachineLearningMiniProject_2cs`.

### Option 1 — One Command (Recommended)

```powershell
.\drugscope-ai\start.ps1
```

This opens two PowerShell windows automatically: one for the FastAPI backend (`:8000`) and one for the Next.js frontend (`:3000`).

### Option 2 — Two Terminals Manually

**Terminal 1 — FastAPI Backend (port 8000):**

```powershell
cd drugscope-ai\backend
python -m uvicorn app.main:app --host 127.0.0.1 --port 8000 --reload
```

*(You can also run `python app\main.py` directly from `drugscope-ai\backend`.)*

**Terminal 2 — Next.js 14 Frontend (port 3000):**

```powershell
cd drugscope-ai\frontend
npm install   # first time only
npm run dev
```

---

## URLs & Platform Sections

Once both servers are running:

- **DrugScope AI Platform:** http://localhost:3000
- **FastAPI Interactive API Docs (Swagger):** http://127.0.0.1:8000/docs

### Available Pages
| Route | Description |
| :--- | :--- |
| `/` | **Hypothesis Explorer** — Filter & review 279 hypotheses (59 Association-Rule Leads + 220 ChEMBL Bioactivity + Rules), Tier B filter & CSV lab testing export |
| `/hypotheses/[id]` | **Hypothesis Deep-Dive** — Plain-language biological rationale, 2D structure, 3Dmol.js conformer, **Side-by-Side 3D Lead Map**, **Mol\* AlphaFold** kinase target, and SQLite Lab Review Workbench |
| `/families` | **Chemical Families** — 54,949 clustered molecules grouped into 30 Ward families (24 rule-mined), 2D Murcko scaffolds, enriched kinases & diseases |
| `/rules` | **Rule Explorer** — 7,382 mined association rules filterable by both **Ward families** and **HDBSCAN clusters** (with Lift ≥ 3 default) |
| `/molecules` | **Molecule Library** — Small molecules, rule-lead candidates, and biologics (antibodies/proteins handled gracefully without SMILES) |
| `/targets` | **Kinase Targets** — Human kinase directory with live ChEMBL → UniProt → AlphaFold DB 3D Mol\* viewer |
| `/models` | **Model Limits & Benchmarks** — ROC-AUC / PR-AUC comparison (0.617 per-family vs 0.706 global vs Random Forest baselines) |

---

## Architecture

- **Backend (`drugscope-ai/backend/`):** FastAPI + Pydantic v2 + Pandas + RDKit + SQLite
  - Reads the 5 raw ChEMBL CSVs from `MachineLearningMiniProject_2cs/data/raw/` and model results from `MachineLearningMiniProject_2cs/data/results/`.
  - Generates server-side **RDKit 3D conformers** (`ETKDGv3 + MMFF94`, cached in SQLite) and resolves **ChEMBL → UniProt → AlphaFold DB** structures (cached in SQLite).
  - Persists lab decisions (`validate`, `needs_experiment`, `reject`) and reviewer comments in `drugscope-ai/backend/storage/drugscope.db`.
- **Frontend (`drugscope-ai/frontend/`):** Next.js 14 (App Router) + TypeScript + Tailwind CSS + TanStack Query + Zustand + Dark/Light Mode + `smiles-drawer` + `3dmol` + **Mol\***.

## Troubleshooting

- **Port already in use (`8000` or `3000`):** The servers may already be running — check http://localhost:3000 first, or stop the old process with `Stop-Process -Id <PID>`.
- **First-time Python dependencies:** Run `pip install -r drugscope-ai\backend\requirements.txt`.
