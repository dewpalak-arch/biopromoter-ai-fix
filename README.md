# BioPromoter AI
**AI-Powered Bacterial DNA Promoter Prediction, Comparative Sequence Analysis & Protein Annotation Platform**

> *Decoding Bacterial Promoters Through Artificial Intelligence* — M.Sc. Industrial Biotechnology Research Project

---

## Repository Structure

```text
biopromoter-ai/
├── backend/                   # FastAPI Python ML & Bioinformatics API
│   ├── main.py                # REST API endpoints
│   ├── ml_pipeline.py         # Multi-species ML training, CV evaluation & XAI
│   ├── bioinformatics.py      # FASTA parser, IUPAC validation, motifs & Smith-Waterman alignment
│   ├── ncbi_client.py         # Live NCBI RefSeq & Nucleotide E-utilities client
│   ├── uniprot_client.py      # Bacterial ORF translator (Table 11) & UniProtKB REST API client
│   ├── requirements.txt       # Python dependencies
│   ├── Dockerfile             # Container build for Render / Railway / Fly.io
│   └── .env.example           # Backend environment variable template
├── frontend/                  # Next.js 15 + React 19 + TypeScript + Tailwind CSS UI
│   ├── src/
│   │   ├── app/               # App Router layout, global styles & main page
│   │   ├── components/        # 9 research modules + persistent Sidebar
│   │   ├── context/           # Shared session state (BioContext)
│   │   ├── lib/api.ts         # Typed API client
│   │   └── types/bio.ts       # Shared TypeScript interfaces
│   ├── package.json           # Node dependencies
│   ├── vercel.json            # Vercel configuration
│   └── .env.example           # Frontend environment variable template
├── render.yaml                # Render deployment blueprint for backend/
├── .gitignore
├── LICENSE
└── README.md
```

---

## Core Modules

1. **Research Overview / Dashboard**: Live session counters, 7-stage pipeline diagram, and real CV metrics (zero fabricated numbers).
2. **DNA Sequence Analyser + Live NCBI Test-Sample Fetcher**: Paste DNA/FASTA, upload single/multi-FASTA, or fetch real test samples directly from NCBI Nucleotide (E-utilities). Strict IUPAC validation (preserves ambiguous bases transparently), GC/AT%, dinucleotide & trinucleotide frequencies, sliding-window GC distribution, nucleotide track, and reverse complement.
3. **AI Promoter Prediction Lab (Multi-Species)**:
   - *Escherichia coli* (UCI Benchmark, 57 bp)
   - *Escherichia coli* K-12 (RegulonDB / CNNPromoterData, 81 bp)
   - *Bacillus subtilis* (DBTBS / CNNPromoterData, 81 bp)
   - *Salmonella enterica* Typhimurium SL1344 (TIMER, 81 bp)
   - *Bacillus amyloliquefaciens* (TIMER, 81 bp)
   - Custom Organism (user-uploaded positive & negative FASTA)
   - Trains & cross-validates Logistic Regression, RBF SVM, Random Forest, and XGBoost with ROC curves, Confusion Matrices, data leakage audits, and sliding-window prediction.
4. **Reference Organism Comparison**: Live NCBI RefSeq (E-utilities) retrieval with local caching and genuine Smith-Waterman local alignment for *E. coli* K-12, *B. subtilis*, *S. enterica*, *P. aeruginosa*, *S. aureus*, *L. plantarum*, or custom FASTA.
5. **Promoter Motif Explorer**: Scans `-10` (`TATAAT`), `-35` (`TTGACA`), extended `-10`, AT-rich UP-like tracts, and `-35`/`-10` spacer pairs with adjustable mismatch thresholds.
6. **Explainable AI (XAI)**: Exact Logistic Regression coefficients, SHAP TreeExplainer / directional gain importance, or local perturbation sensitivity + positional nucleotide attribution heatmap.
7. **Comparative Genomics**: Multi-FASTA pairwise local alignment identity matrix, GC/AT comparison, motif distribution summary, and CSV export.
8. **Bacterial Gene ORF & UniProtKB Protein Explorer**: 6-frame bacterial ORF translation (NCBI Table 11: `ATG`/`GTG`/`TTG` starts) with physicochemical profiling, plus live UniProtKB REST API search for curated Swiss-Prot/TrEMBL annotations, GO terms, and protein sequences.
9. **Research Report Generator**: Exports complete academic reports in **PDF**, **CSV**, **FASTA**, and **JSON**.

---

## Local Development Setup

### 1. Start the Python Backend (`http://localhost:8000`)
```powershell
cd backend
python -m venv .venv
.\.venv\Scripts\pip install -r requirements.txt
.\.venv\Scripts\python.exe -m uvicorn main:app --host 0.0.0.0 --port 8000 --reload
```
*(Interactive API docs available at `http://localhost:8000/docs`)*

### 2. Start the Next.js Frontend (`http://localhost:3000`)
```powershell
cd frontend
npm install
npm run dev
```
Open **http://localhost:3000** in your browser.

---

## Environment Variables

### Frontend (`frontend/.env.local` / Vercel)
| Variable | Default | Description |
|---|---|---|
| `NEXT_PUBLIC_API_URL` | `http://localhost:8000` | Public URL of the deployed FastAPI backend |

### Backend (`backend/.env` / Render / Railway)
| Variable | Default | Description |
|---|---|---|
| `CORS_ORIGINS` | `http://localhost:3000` | Comma-separated allowed frontend origins (include your `https://*.vercel.app` URL) |
| `NCBI_API_KEY` | *(optional)* | NCBI E-utilities API key for higher rate limits |

---

## Pushing to GitHub

1. Create a new empty repository on [GitHub](https://github.com/new) named `biopromoter-ai`.
2. In PowerShell inside this project folder:
```powershell
# Install Git if not already installed:
winget install --id Git.Git -e --source winget

# Initialize & push
git init
git add .
git commit -m "Initial commit: BioPromoter AI full-stack platform"
git branch -M main
git remote add origin https://github.com/<YOUR-USERNAME>/biopromoter-ai.git
git push -u origin main
```

---

## Deployment (Backend + Vercel Frontend)

1. **Deploy `backend/`**:
   - Connect your GitHub repo to **Render** (uses `render.yaml` automatically), **Railway**, or **Fly.io** using `backend/Dockerfile`.
   - Set `CORS_ORIGINS` to your Vercel domain (e.g., `https://biopromoter-ai.vercel.app`).
2. **Deploy `frontend/` on Vercel**:
   - Import your GitHub repo in **Vercel** and set **Root Directory** to `frontend`.
   - Add Environment Variable: `NEXT_PUBLIC_API_URL=https://your-backend-service.onrender.com`.
   - Click **Deploy**.
