"""
Reference Organism Comparison & Biological Database Integration for BioPromoter AI.
Queries NCBI E-utilities (RefSeq / GenBank) with local caching and transparent error handling.
"""

from __future__ import annotations

import json
import os
from datetime import datetime, timezone
from pathlib import Path
from typing import Any, Dict, List, Optional

import httpx

from bioinformatics import local_sequence_alignment, parse_fasta_or_raw, validate_dna_sequence

CACHE_DIR = Path(__file__).parent / "cache"
CACHE_FILE = CACHE_DIR / "ncbi_references.json"

NCBI_EFETCH_URL = "https://eutils.ncbi.nlm.nih.gov/entrez/eutils/efetch.fcgi"
NCBI_ESEARCH_URL = "https://eutils.ncbi.nlm.nih.gov/entrez/eutils/esearch.fcgi"
NCBI_ESUMMARY_URL = "https://eutils.ncbi.nlm.nih.gov/entrez/eutils/esummary.fcgi"

PRESET_NCBI_SAMPLES: List[Dict[str, Any]] = [
    {
        "id": "ecoli_lacZ_promoter",
        "label": "E. coli K-12 lacZYA Promoter + 5' CDS (NC_000913.3)",
        "accession": "NC_000913.3",
        "seq_start": 366200,
        "seq_stop": 366450,
        "strand": 2,
        "gene": "lacZ",
        "organism": "Escherichia coli",
    },
    {
        "id": "ecoli_trpE_promoter",
        "label": "E. coli K-12 trpEDCBA Promoter Region (NC_000913.3)",
        "accession": "NC_000913.3",
        "seq_start": 1321000,
        "seq_stop": 1321220,
        "strand": 2,
        "gene": "trpE",
        "organism": "Escherichia coli",
    },
    {
        "id": "bsubtilis_dnaA_region",
        "label": "Bacillus subtilis 168 dnaA Upstream + Start (NC_000964.3)",
        "accession": "NC_000964.3",
        "seq_start": 250,
        "seq_stop": 580,
        "strand": 1,
        "gene": "dnaA",
        "organism": "Bacillus subtilis",
    },
    {
        "id": "salmonella_thrL_region",
        "label": "Salmonella enterica LT2 thrL Upstream + CDS (NC_003197.2)",
        "accession": "NC_003197.2",
        "seq_start": 100,
        "seq_stop": 360,
        "strand": 1,
        "gene": "thrL",
        "organism": "Salmonella enterica",
    },
]

# Curated organism reference definitions pointing to real NCBI RefSeq accessions
ORGANISM_CATALOG: Dict[str, Dict[str, Any]] = {
    "Escherichia coli K-12": {
        "organism": "Escherichia coli str. K-12 substr. MG1655",
        "has_curated_promoter_annotation": True,
        "annotation_note": (
            "E. coli K-12 has curated regulatory annotations in RegulonDB / EcoCyc. "
            "Reference segments below correspond to documented regulatory regions in NC_000913.3."
        ),
        "references": [
            {
                "name": "E. coli K-12 lacZYA promoter-operator region (RegulonDB / RefSeq)",
                "accession": "NC_000913.3",
                "seq_start": 366250,
                "seq_stop": 366450,
                "strand": 2,
                "source": "NCBI RefSeq (NC_000913.3) / RegulonDB-documented locus",
                "annotation_type": "Curated annotated promoter region",
            },
            {
                "name": "E. coli K-12 trpEDCBA promoter region (RegulonDB / RefSeq)",
                "accession": "NC_000913.3",
                "seq_start": 1321000,
                "seq_stop": 1321200,
                "strand": 2,
                "source": "NCBI RefSeq (NC_000913.3) / RegulonDB-documented locus",
                "annotation_type": "Curated annotated promoter region",
            },
        ],
    },
    "Bacillus subtilis": {
        "organism": "Bacillus subtilis subsp. subtilis str. 168",
        "has_curated_promoter_annotation": False,
        "annotation_note": (
            "Reference fetched from NCBI RefSeq chromosome NC_000964.3 (upstream regulatory locus). "
            "Not every genome record contains experimentally verified promoter annotations; "
            "high sequence similarity does not prove promoter activity."
        ),
        "references": [
            {
                "name": "B. subtilis 168 dnaA upstream genomic region",
                "accession": "NC_000964.3",
                "seq_start": 1,
                "seq_stop": 450,
                "strand": 1,
                "source": "NCBI RefSeq (NC_000964.3)",
                "annotation_type": "Genomic RefSeq upstream region (unannotated promoter)",
            }
        ],
    },
    "Salmonella enterica": {
        "organism": "Salmonella enterica subsp. enterica serovar Typhimurium str. LT2",
        "has_curated_promoter_annotation": False,
        "annotation_note": (
            "Warning: S. enterica reference is a genomic RefSeq segment (NC_003197.2) without curated "
            "promoter database annotations in this pipeline."
        ),
        "references": [
            {
                "name": "S. enterica LT2 thrL-thrA upstream genomic region",
                "accession": "NC_003197.2",
                "seq_start": 1,
                "seq_stop": 450,
                "strand": 1,
                "source": "NCBI RefSeq (NC_003197.2)",
                "annotation_type": "Genomic RefSeq region (unannotated promoter)",
            }
        ],
    },
    "Pseudomonas aeruginosa": {
        "organism": "Pseudomonas aeruginosa PAO1",
        "has_curated_promoter_annotation": False,
        "annotation_note": (
            "Warning: P. aeruginosa PAO1 is a high-GC (~66%) organism. Reference is a genomic RefSeq segment "
            "(NC_002516.2) without curated promoter annotations here."
        ),
        "references": [
            {
                "name": "P. aeruginosa PAO1 dnaA upstream genomic region",
                "accession": "NC_002516.2",
                "seq_start": 1,
                "seq_stop": 450,
                "strand": 1,
                "source": "NCBI RefSeq (NC_002516.2)",
                "annotation_type": "Genomic RefSeq region (unannotated promoter)",
            }
        ],
    },
    "Staphylococcus aureus": {
        "organism": "Staphylococcus aureus subsp. aureus NCTC 8325",
        "has_curated_promoter_annotation": False,
        "annotation_note": (
            "Warning: S. aureus is a low-GC (~33%) Gram-positive organism. Reference is a genomic RefSeq segment "
            "(NC_007795.1) without curated promoter annotations here."
        ),
        "references": [
            {
                "name": "S. aureus NCTC 8325 dnaA upstream genomic region",
                "accession": "NC_007795.1",
                "seq_start": 1,
                "seq_stop": 450,
                "strand": 1,
                "source": "NCBI RefSeq (NC_007795.1)",
                "annotation_type": "Genomic RefSeq region (unannotated promoter)",
            }
        ],
    },
    "Lactobacillus plantarum": {
        "organism": "Lactiplantibacillus plantarum WCFS1",
        "has_curated_promoter_annotation": False,
        "annotation_note": (
            "Warning: L. plantarum WCFS1 reference is a genomic RefSeq segment (NC_004567.2) without "
            "curated promoter annotations here."
        ),
        "references": [
            {
                "name": "L. plantarum WCFS1 dnaA upstream genomic region",
                "accession": "NC_004567.2",
                "seq_start": 1,
                "seq_stop": 450,
                "strand": 1,
                "source": "NCBI RefSeq (NC_004567.2)",
                "annotation_type": "Genomic RefSeq region (unannotated promoter)",
            }
        ],
    },
}


def _load_cache() -> Dict[str, Any]:
    if CACHE_FILE.exists():
        try:
            return json.loads(CACHE_FILE.read_text(encoding="utf-8"))
        except Exception:
            return {}
    return {}


def _save_cache(cache: Dict[str, Any]) -> None:
    CACHE_DIR.mkdir(parents=True, exist_ok=True)
    CACHE_FILE.write_text(json.dumps(cache, indent=2), encoding="utf-8")


def fetch_ncbi_ref_sequence(ref: Dict[str, Any]) -> Dict[str, Any]:
    """
    Retrieve a sequence from NCBI E-utilities or return cached copy if already retrieved.
    Never fabricates sequences on failure.
    """
    cache_key = f"{ref['accession']}:{ref['seq_start']}-{ref['seq_stop']}:s{ref['strand']}"
    cache = _load_cache()
    if cache_key in cache:
        cached = dict(cache[cache_key])
        cached["from_cache"] = True
        return cached

    params: Dict[str, Any] = {
        "db": "nuccore",
        "id": ref["accession"],
        "seq_start": ref["seq_start"],
        "seq_stop": ref["seq_stop"],
        "strand": ref["strand"],
        "rettype": "fasta",
        "retmode": "text",
    }
    api_key = os.getenv("NCBI_API_KEY")
    if api_key:
        params["api_key"] = api_key

    try:
        with httpx.Client(timeout=20.0, follow_redirects=True) as client:
            resp = client.get(NCBI_EFETCH_URL, params=params)
            resp.raise_for_status()
            parsed = parse_fasta_or_raw(resp.text)
            if not parsed or not parsed[0]["sequence"]:
                raise RuntimeError("NCBI returned an empty FASTA record.")
            seq = parsed[0]["sequence"]
    except Exception as exc:
        raise RuntimeError(
            f"NCBI E-utilities request failed for {ref['accession']} ({exc}). "
            "You may upload a custom reference FASTA file instead."
        ) from exc

    record = {
        "name": ref["name"],
        "accession": ref["accession"],
        "source": ref["source"],
        "annotation_type": ref["annotation_type"],
        "retrieval_date": datetime.now(timezone.utc).isoformat(),
        "sequence": seq,
        "length": len(seq),
        "from_cache": False,
    }
    cache[cache_key] = record
    _save_cache(cache)
    return record


def compare_against_organism(
    query_seq: str,
    organism_key: str,
    custom_fasta: Optional[str] = None,
) -> Dict[str, Any]:
    """
    Compare submitted query sequence against selected organism's reference sequences
    using genuine local alignment (Smith-Waterman via Biopython PairwiseAligner).
    """
    q_clean = "".join(query_seq.split()).upper()
    q_val = validate_dna_sequence(q_clean)
    if not q_val["is_valid"]:
        raise ValueError("; ".join(q_val["errors"]))

    if organism_key == "Custom organism":
        if not custom_fasta or not custom_fasta.strip():
            raise ValueError("Custom organism selected, but no reference FASTA sequence was provided.")
        records = parse_fasta_or_raw(custom_fasta)
        if not records:
            raise ValueError("Could not parse custom reference FASTA.")
        ref_results = []
        for rec in records[:5]:
            r_val = validate_dna_sequence(rec["sequence"])
            if not r_val["is_valid"]:
                raise ValueError(f"Invalid custom reference '{rec['id']}': {'; '.join(r_val['errors'])}")
            aln = local_sequence_alignment(q_clean, rec["sequence"])
            ref_results.append({
                "reference_name": rec["id"],
                "accession": "User-provided FASTA",
                "source": "Custom User Upload",
                "annotation_type": "Unverified user-supplied reference",
                "retrieval_date": datetime.now(timezone.utc).isoformat(),
                "reference_length": len(rec["sequence"]),
                "from_cache": False,
                "alignment": aln,
            })
        return {
            "selected_organism": "Custom organism",
            "has_curated_promoter_annotation": False,
            "annotation_warning": (
                "Custom user-provided reference FASTA. Promoter annotation status is unknown unless verified by the user."
            ),
            "comparisons": ref_results,
            "scientific_distinction": (
                "Local sequence alignment measures nucleotide similarity only. "
                "It does not establish promoter motif equivalence or biological promoter function."
            ),
        }

    if organism_key not in ORGANISM_CATALOG:
        raise ValueError(f"Unknown reference organism: {organism_key}")

    org_entry = ORGANISM_CATALOG[organism_key]
    comparisons: List[Dict[str, Any]] = []
    errors: List[str] = []

    for ref in org_entry["references"]:
        try:
            rec = fetch_ncbi_ref_sequence(ref)
            aln = local_sequence_alignment(q_clean, rec["sequence"])
            comparisons.append({
                "reference_name": rec["name"],
                "accession": rec["accession"],
                "source": rec["source"],
                "annotation_type": rec["annotation_type"],
                "retrieval_date": rec["retrieval_date"],
                "reference_length": rec["length"],
                "from_cache": rec["from_cache"],
                "alignment": aln,
            })
        except Exception as exc:
            errors.append(str(exc))

    if not comparisons and errors:
        raise RuntimeError(" | ".join(errors))

    return {
        "selected_organism": organism_key,
        "organism_full_name": org_entry["organism"],
        "has_curated_promoter_annotation": org_entry["has_curated_promoter_annotation"],
        "annotation_warning": org_entry["annotation_note"],
        "comparisons": comparisons,
        "partial_errors": errors,
        "scientific_distinction": (
            "1) Genome-level sequence similarity (RefSeq alignment) is distinct from "
            "2) Promoter motif similarity (-10/-35 boxes), "
            "3) Curated annotated promoter similarity (RegulonDB), and "
            "4) Machine-learning promoter classification. "
            "A sequence similar to a bacterial reference is NOT automatically a promoter."
        ),
    }


def search_ncbi_nuccore(term: str, retmax: int = 6) -> Dict[str, Any]:
    """Search NCBI Nucleotide database for bacterial accessions matching a query term."""
    q = term.strip()
    if not q:
        raise ValueError("Search term cannot be empty.")

    params: Dict[str, Any] = {
        "db": "nuccore",
        "term": q,
        "retmax": min(max(1, retmax), 10),
        "retmode": "json",
    }
    api_key = os.getenv("NCBI_API_KEY")
    if api_key:
        params["api_key"] = api_key

    try:
        with httpx.Client(timeout=20.0, follow_redirects=True) as client:
            es = client.get(NCBI_ESEARCH_URL, params=params)
            es.raise_for_status()
            id_list = es.json().get("esearchresult", {}).get("idlist", [])
            if not id_list:
                return {"term": q, "results": []}

            sum_params: Dict[str, Any] = {"db": "nuccore", "id": ",".join(id_list), "retmode": "json"}
            if api_key:
                sum_params["api_key"] = api_key
            sm = client.get(NCBI_ESUMMARY_URL, params=sum_params)
            sm.raise_for_status()
            sum_json = sm.json().get("result", {})
    except Exception as exc:
        raise RuntimeError(f"NCBI E-utilities search failed: {exc}") from exc

    items = []
    for uid in id_list:
        rec = sum_json.get(uid)
        if isinstance(rec, dict):
            items.append({
                "uid": uid,
                "accession": rec.get("accessionversion") or rec.get("caption") or uid,
                "title": rec.get("title", ""),
                "organism": rec.get("organism", ""),
                "length": rec.get("slen", 0),
            })
    return {"term": q, "results": items}


def fetch_ncbi_test_sample(
    accession: str,
    seq_start: Optional[int] = None,
    seq_stop: Optional[int] = None,
    strand: int = 1,
) -> Dict[str, Any]:
    """Fetch a real DNA sequence sample from NCBI Nucleotide by accession and optional coordinates."""
    acc = accession.strip()
    if not acc:
        raise ValueError("NCBI accession is required.")

    # Guard against accidentally downloading an entire 5MB bacterial chromosome
    if seq_start is not None and seq_stop is not None:
        if seq_stop < seq_start:
            raise ValueError("seq_stop must be >= seq_start.")
        if (seq_stop - seq_start) > 10000:
            raise ValueError("Requested region exceeds 10,000 bp limit. Specify a smaller promoter/gene window.")

    params: Dict[str, Any] = {
        "db": "nuccore",
        "id": acc,
        "rettype": "fasta",
        "retmode": "text",
    }
    if seq_start is not None and seq_stop is not None:
        params["seq_start"] = seq_start
        params["seq_stop"] = seq_stop
        params["strand"] = strand
    else:
        # Default to first 600 bp if no coordinates specified so whole genomes don't overload
        params["seq_start"] = 1
        params["seq_stop"] = 600
        params["strand"] = strand

    api_key = os.getenv("NCBI_API_KEY")
    if api_key:
        params["api_key"] = api_key

    try:
        with httpx.Client(timeout=20.0, follow_redirects=True) as client:
            resp = client.get(NCBI_EFETCH_URL, params=params)
            resp.raise_for_status()
            parsed = parse_fasta_or_raw(resp.text)
            if not parsed or not parsed[0]["sequence"]:
                raise RuntimeError("NCBI returned an empty FASTA sequence.")
            rec = parsed[0]
    except Exception as exc:
        raise RuntimeError(f"Failed to fetch NCBI sample '{acc}': {exc}") from exc

    return {
        "accession": acc,
        "header": f">{rec['id']} {rec['description']}".strip(),
        "sequence": rec["sequence"],
        "length": len(rec["sequence"]),
        "seq_start": params["seq_start"],
        "seq_stop": params["seq_stop"],
        "strand": strand,
        "source": "NCBI Nucleotide (E-utilities efetch)",
        "retrieval_date": datetime.now(timezone.utc).isoformat(),
    }

