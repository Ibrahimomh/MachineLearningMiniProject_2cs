# DrugScope

A web platform for biology and pharmacology labs to explore, inspect in 2D/3D, and review **Molecule → Kinase Target → Disease** drug-repurposing hypotheses built from ChEMBL bioactivity data and per-family association rules.

> **Research use only:** every lead shown by DrugScope is a computational hypothesis to be tested in the lab. It is not evidence of activity, a clinical recommendation or medical advice.

---

## How to Start the Servers

Run all commands from the repository root (`MachineLearningMiniProject_2cs`).

### Option 1: one command (Windows PowerShell)

```powershell
.\drugscope-ai\start.ps1
```

This opens two PowerShell windows automatically: one for the FastAPI backend (`:8000`) and one for the Next.js frontend (`:3000`).

### Option 2: two terminals

**Terminal 1, FastAPI backend (port 8000):**

```powershell
cd drugscope-ai\backend
python -m uvicorn app.main:app --host 127.0.0.1 --port 8000 --reload
```

*(You can also run `python app\main.py` directly from `drugscope-ai\backend`.)*

**Terminal 2, Next.js frontend (port 3000):**

```powershell
cd drugscope-ai\frontend
npm install   # first time only
npm run dev
```

---

## URLs and pages

Once both servers are running:

- **DrugScope:** http://localhost:3000
- **API docs (Swagger):** http://127.0.0.1:8000/docs

### Pages
| Route | Description |
| :--- | :--- |
| `/` | **Hypotheses**: filter and review 279 hypotheses (59 association-rule leads, 37 Tier A and 22 Tier B, plus 220 ChEMBL bioactivity hypotheses), with a CSV export of the Tier B lab-testing list |
| `/hypotheses/[id]` | **Hypothesis detail**: the reasoning in plain language, 2D structure, 3D conformer, side-by-side comparison with the reference drug, AlphaFold kinase structure, and the lab review form |
| `/families` | **Chemical families**: 54,949 clustered molecules in 30 Ward families (24 mined for rules), Murcko scaffolds, enriched kinases and diseases |
| `/rules` | **Rules**: the 7,382 mined association rules as a table, filterable by Ward family or HDBSCAN cluster (lift ≥ 3 by default) |
| `/molecules` | **Molecules**: small molecules, rule-lead candidates and biologics (biologics have no SMILES, so no structure is drawn) |
| `/targets` | **Targets**: human kinases with the ChEMBL → UniProt → AlphaFold DB structure in a Mol\* viewer |
| `/models` | **Model limits**: ROC-AUC / PR-AUC comparison (0.617 per-family rules vs 0.706 global rules vs Random Forest baselines) |

---

## Architecture

- **Backend (`drugscope-ai/backend/`):** FastAPI + Pydantic v2 + Pandas + RDKit + SQLite
  - Reads the 5 raw ChEMBL CSVs from `MachineLearningMiniProject_2cs/data/raw/` and model results from `MachineLearningMiniProject_2cs/data/results/`.
  - Generates server-side **RDKit 3D conformers** (`ETKDGv3 + MMFF94`, cached in SQLite) and resolves **ChEMBL → UniProt → AlphaFold DB** structures (cached in SQLite).
  - Persists lab decisions (`validate`, `needs_experiment`, `reject`) and reviewer comments in `drugscope-ai/backend/storage/drugscope.db`.
- **Frontend (`drugscope-ai/frontend/`):** Next.js 14 (App Router) + TypeScript + Tailwind CSS + TanStack Query + Zustand + light and dark themes + `smiles-drawer` + `3dmol` + **Mol\***.

## Troubleshooting

- **Port already in use (`8000` or `3000`):** The servers may already be running. Check http://localhost:3000 first, or stop the old process with `Stop-Process -Id <PID>`.
- **First-time Python dependencies:** Run `pip install -r drugscope-ai\backend\requirements.txt`.
