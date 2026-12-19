"""
FastAPI Backend for BioPromoter AI
AI-Powered Bacterial DNA Promoter Prediction and Comparative Sequence Analysis Platform
"""

from __future__ import annotations

import os
from typing import List, Optional

from fastapi import FastAPI, HTTPException
from fastapi.middleware.cors import CORSMiddleware
from pydantic import BaseModel, Field

from bioinformatics import (
    analyze_sequence,
    compare_multiple_sequences,
    parse_fasta_or_raw,
    scan_promoter_motifs,
)
from ml_pipeline import TRAINING_DATASETS, ml_manager
from ncbi_client import (
    ORGANISM_CATALOG,
    PRESET_NCBI_SAMPLES,
    compare_against_organism,
    fetch_ncbi_test_sample,
    search_ncbi_nuccore,
)
from uniprot_client import predict_bacterial_orfs, search_uniprot

app = FastAPI(
    title="BioPromoter AI API",
    description="Machine-learning and bioinformatics backend for bacterial DNA promoter analysis.",
    version="1.0.0",
)

raw_origins = os.getenv("CORS_ORIGINS", "*")
allowed_origins = [o.strip().rstrip("/") for o in raw_origins.split(",") if o.strip()]
if not allowed_origins:
    allowed_origins = ["*"]
app.add_middleware(
    CORSMiddleware,
    allow_origins=allowed_origins,
    allow_credentials="*" not in allowed_origins,
    allow_methods=["*"],
    allow_headers=["*"],
)


class SequenceInput(BaseModel):
    raw_input: str = Field(..., description="Raw DNA sequence or single/multi-FASTA text")
    window_size: int = Field(15, ge=5, le=100)


class TrainRequest(BaseModel):
    dataset_key: str = "uci_ecoli"
    force_download: bool = False
    n_splits: int = Field(5, ge=3, le=10)
    n_repeats: int = Field(2, ge=1, le=5)
    max_samples_per_class: int = Field(250, ge=20, le=1000)
    custom_pos_fasta: Optional[str] = None
    custom_neg_fasta: Optional[str] = None
    custom_organism_name: Optional[str] = None


class PredictRequest(BaseModel):
    sequence: str
    model_key: Optional[str] = None


class MotifRequest(BaseModel):
    sequence: str
    max_mismatches: int = Field(1, ge=0, le=3)
    organism: str = "Escherichia coli K-12"


class ReferenceCompareRequest(BaseModel):
    sequence: str
    organism: str
    custom_fasta: Optional[str] = None


class ComparativeGenomicsRequest(BaseModel):
    raw_fasta: str


class NcbiFetchRequest(BaseModel):
    accession: str
    seq_start: Optional[int] = None
    seq_stop: Optional[int] = None
    strand: int = Field(1, ge=1, le=2)


class OrfPredictRequest(BaseModel):
    sequence: str
    min_aa: int = Field(15, ge=5, le=100)


class UniProtSearchRequest(BaseModel):
    query: str
    organism: Optional[str] = None
    size: int = Field(5, ge=1, le=10)


@app.get("/api/health")
def health_check():
    return {
        "status": "ok",
        "models_trained": len(ml_manager.trained_models) > 0,
        "best_model_key": ml_manager.best_model_key,
        "dataset_loaded": ml_manager.dataset_info is not None,
        "organisms_available": list(ORGANISM_CATALOG.keys()) + ["Custom organism"],
    }


@app.post("/api/analyze-sequence")
def api_analyze_sequence(req: SequenceInput):
    try:
        records = parse_fasta_or_raw(req.raw_input)
    except ValueError as exc:
        raise HTTPException(status_code=400, detail=str(exc))

    if not records:
        raise HTTPException(status_code=400, detail="No DNA sequence or FASTA record found in input.")

    seen_seqs: dict[str, str] = {}
    duplicates: List[dict] = []
    results = []

    for rec in records:
        seq = rec["sequence"]
        if seq in seen_seqs:
            duplicates.append({"duplicate_id": rec["id"], "matches_id": seen_seqs[seq]})
        else:
            seen_seqs[seq] = rec["id"]
        results.append(analyze_sequence(seq, seq_id=rec["id"], window_size=req.window_size))

    return {
        "count": len(results),
        "duplicates": duplicates,
        "sequences": results,
    }


@app.get("/api/ml/status")
def api_ml_status():
    if not ml_manager.trained_models:
        return {
            "status": "untrained",
            "dataset": ml_manager.dataset_info,
            "models": [],
            "best_model_key": None,
        }
    return {
        "status": "trained",
        "trained_at": ml_manager.last_trained_at,
        "best_model_key": ml_manager.best_model_key,
        "best_model_name": ml_manager.evaluation_results[ml_manager.best_model_key]["model_name"],
        "dataset": ml_manager.dataset_info,
        "models": list(ml_manager.evaluation_results.values()),
    }


@app.get("/api/ml/datasets")
def api_ml_datasets():
    items = [
        {
            "key": v["key"],
            "label": v["label"],
            "organism": v["organism"],
            "source": v["source"],
        }
        for v in TRAINING_DATASETS.values()
    ]
    items.append({
        "key": "custom",
        "label": "Custom Organism (Upload Positive & Negative FASTA)",
        "organism": "Custom Bacterial Organism",
        "source": "User FASTA Upload",
    })
    return {"datasets": items}


@app.post("/api/ml/train")
def api_ml_train(req: TrainRequest):
    try:
        ml_manager.load_dataset(
            dataset_key=req.dataset_key,
            force_download=req.force_download,
            max_samples_per_class=req.max_samples_per_class,
            custom_pos_fasta=req.custom_pos_fasta,
            custom_neg_fasta=req.custom_neg_fasta,
            custom_organism_name=req.custom_organism_name,
        )
        report = ml_manager.train_and_evaluate(n_splits=req.n_splits, n_repeats=req.n_repeats)
        return report
    except ValueError as exc:
        raise HTTPException(status_code=400, detail=str(exc))
    except Exception as exc:
        raise HTTPException(status_code=500, detail=str(exc))


@app.get("/api/ml/sample-sequences")
def api_ml_sample_sequences():
    """Return a few real sequences from the UCI dataset for quick testing (never fabricated)."""
    if ml_manager.records:
        promoters = [r for r in ml_manager.records if r["label"] == 1][:3]
        non_promoters = [r for r in ml_manager.records if r["label"] == 0][:2]
        return {"samples": promoters + non_promoters}
    return {"samples": []}


@app.post("/api/ml/predict")
def api_ml_predict(req: PredictRequest):
    try:
        records = parse_fasta_or_raw(req.sequence)
        if not records:
            raise HTTPException(status_code=400, detail="Empty sequence provided.")
        seq = records[0]["sequence"]
        return ml_manager.predict_sequence(seq, model_key=req.model_key)
    except RuntimeError as exc:
        raise HTTPException(status_code=409, detail=str(exc))
    except ValueError as exc:
        raise HTTPException(status_code=400, detail=str(exc))
    except Exception as exc:
        raise HTTPException(status_code=500, detail=str(exc))


@app.post("/api/ml/explain")
def api_ml_explain(req: PredictRequest):
    try:
        records = parse_fasta_or_raw(req.sequence)
        if not records:
            raise HTTPException(status_code=400, detail="Empty sequence provided.")
        seq = records[0]["sequence"]
        return ml_manager.explain_prediction(seq, model_key=req.model_key)
    except RuntimeError as exc:
        raise HTTPException(status_code=409, detail=str(exc))
    except ValueError as exc:
        raise HTTPException(status_code=400, detail=str(exc))
    except Exception as exc:
        raise HTTPException(status_code=500, detail=str(exc))


@app.post("/api/motifs/scan")
def api_scan_motifs(req: MotifRequest):
    try:
        records = parse_fasta_or_raw(req.sequence)
        if not records:
            raise HTTPException(status_code=400, detail="Empty sequence provided.")
        res = scan_promoter_motifs(
            records[0]["sequence"],
            max_mismatches=req.max_mismatches,
            organism=req.organism,
        )
        if "error" in res:
            raise HTTPException(status_code=400, detail=res["error"])
        return res
    except HTTPException:
        raise
    except Exception as exc:
        raise HTTPException(status_code=400, detail=str(exc))


@app.get("/api/reference/organisms")
def api_list_organisms():
    items = []
    for key, val in ORGANISM_CATALOG.items():
        items.append({
            "key": key,
            "organism": val["organism"],
            "has_curated_promoter_annotation": val["has_curated_promoter_annotation"],
            "reference_count": len(val["references"]),
        })
    items.append({
        "key": "Custom organism",
        "organism": "User-supplied reference FASTA",
        "has_curated_promoter_annotation": False,
        "reference_count": 0,
    })
    return {"organisms": items}


@app.post("/api/reference/compare")
def api_reference_compare(req: ReferenceCompareRequest):
    try:
        records = parse_fasta_or_raw(req.sequence)
        if not records:
            raise HTTPException(status_code=400, detail="Empty query sequence provided.")
        return compare_against_organism(
            query_seq=records[0]["sequence"],
            organism_key=req.organism,
            custom_fasta=req.custom_fasta,
        )
    except ValueError as exc:
        raise HTTPException(status_code=400, detail=str(exc))
    except RuntimeError as exc:
        raise HTTPException(status_code=502, detail=str(exc))
    except Exception as exc:
        raise HTTPException(status_code=500, detail=str(exc))


@app.post("/api/comparative-genomics")
def api_comparative_genomics(req: ComparativeGenomicsRequest):
    try:
        records = parse_fasta_or_raw(req.raw_fasta)
        return compare_multiple_sequences(records)
    except ValueError as exc:
        raise HTTPException(status_code=400, detail=str(exc))
    except Exception as exc:
        raise HTTPException(status_code=500, detail=str(exc))


@app.get("/api/ncbi/presets")
def api_ncbi_presets():
    return {"presets": PRESET_NCBI_SAMPLES}


@app.get("/api/ncbi/search")
def api_ncbi_search(term: str, retmax: int = 6):
    try:
        return search_ncbi_nuccore(term=term, retmax=retmax)
    except ValueError as exc:
        raise HTTPException(status_code=400, detail=str(exc))
    except RuntimeError as exc:
        raise HTTPException(status_code=502, detail=str(exc))


@app.post("/api/ncbi/fetch-sample")
def api_ncbi_fetch_sample(req: NcbiFetchRequest):
    try:
        return fetch_ncbi_test_sample(
            accession=req.accession,
            seq_start=req.seq_start,
            seq_stop=req.seq_stop,
            strand=req.strand,
        )
    except ValueError as exc:
        raise HTTPException(status_code=400, detail=str(exc))
    except RuntimeError as exc:
        raise HTTPException(status_code=502, detail=str(exc))


@app.post("/api/protein/predict-orfs")
def api_protein_predict_orfs(req: OrfPredictRequest):
    try:
        records = parse_fasta_or_raw(req.sequence)
        if not records:
            raise HTTPException(status_code=400, detail="Empty DNA sequence provided.")
        return predict_bacterial_orfs(records[0]["sequence"], min_aa=req.min_aa)
    except HTTPException:
        raise
    except Exception as exc:
        raise HTTPException(status_code=400, detail=str(exc))


@app.post("/api/uniprot/search")
def api_uniprot_search(req: UniProtSearchRequest):
    try:
        return search_uniprot(query=req.query, organism=req.organism, size=req.size)
    except ValueError as exc:
        raise HTTPException(status_code=400, detail=str(exc))
    except RuntimeError as exc:
        raise HTTPException(status_code=502, detail=str(exc))
