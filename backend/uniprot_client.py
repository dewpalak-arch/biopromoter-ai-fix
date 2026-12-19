"""
UniProtKB Integration & Bacterial ORF / Protein Analysis for BioPromoter AI.
Queries the official UniProt REST API (https://rest.uniprot.org) and performs
bacterial genetic code (Table 11) ORF translation & physicochemical profiling.
"""

from __future__ import annotations

import re
from datetime import datetime, timezone
from typing import Any, Dict, List, Optional

import httpx

UNIPROT_SEARCH_URL = "https://rest.uniprot.org/uniprotkb/search"
UNIPROT_ENTRY_URL = "https://rest.uniprot.org/uniprotkb"

# Standard / Bacterial genetic code (NCBI Table 11)
CODON_TABLE = {
    "TTT": "F", "TTC": "F", "TTA": "L", "TTG": "L",
    "CTT": "L", "CTC": "L", "CTA": "L", "CTG": "L",
    "ATT": "I", "ATC": "I", "ATA": "I", "ATG": "M",
    "GTT": "V", "GTC": "V", "GTA": "V", "GTG": "V",
    "TCT": "S", "TCC": "S", "TCA": "S", "TCG": "S",
    "CCT": "P", "CCC": "P", "CCA": "P", "CCG": "P",
    "ACT": "T", "ACC": "T", "ACA": "T", "ACG": "T",
    "GCT": "A", "GCC": "A", "GCA": "A", "GCG": "A",
    "TAT": "Y", "TAC": "Y", "TAA": "*", "TAG": "*",
    "CAT": "H", "CAC": "H", "CAA": "Q", "CAG": "Q",
    "AAT": "N", "AAC": "N", "AAA": "K", "AAG": "K",
    "GAT": "D", "GAC": "D", "GAA": "E", "GAG": "E",
    "TGT": "C", "TGC": "C", "TGA": "*", "TGG": "W",
    "CGT": "R", "CGC": "R", "CGA": "R", "CGG": "R",
    "AGT": "S", "AGC": "S", "AGA": "R", "AGG": "R",
    "GGT": "G", "GGC": "G", "GGA": "G", "GGG": "G",
}

BACTERIAL_START_CODONS = {"ATG", "GTG", "TTG"}
STOP_CODONS = {"TAA", "TAG", "TGA"}

AA_WEIGHTS = {
    "A": 89.09, "R": 174.20, "N": 132.12, "D": 133.10, "C": 121.16,
    "Q": 146.15, "E": 147.13, "G": 75.07, "H": 155.16, "I": 131.17,
    "L": 131.17, "K": 146.19, "M": 149.21, "F": 165.19, "P": 115.13,
    "S": 105.09, "T": 119.12, "W": 204.23, "Y": 181.19, "V": 117.15,
}

KYTE_DOOLITTLE = {
    "A": 1.8, "R": -4.5, "N": -3.5, "D": -3.5, "C": 2.5,
    "Q": -3.5, "E": -3.5, "G": -0.4, "H": -3.2, "I": 4.5,
    "L": 3.8, "K": -3.9, "M": 1.9, "F": 2.8, "P": -1.6,
    "S": -0.8, "T": -0.7, "W": -0.9, "Y": -1.3, "V": 4.2,
}


def _rev_comp(seq: str) -> str:
    comp = {"A": "T", "T": "A", "G": "C", "C": "G"}
    return "".join(comp.get(b, "N") for b in reversed(seq))


def _protein_props(aa_seq: str) -> Dict[str, Any]:
    if not aa_seq:
        return {"length_aa": 0, "molecular_weight_kda": 0.0, "gravy": 0.0, "aromaticity_pct": 0.0}
    n = len(aa_seq)
    mw = sum(AA_WEIGHTS.get(a, 110.0) for a in aa_seq) - 18.015 * max(0, n - 1)
    gravy = sum(KYTE_DOOLITTLE.get(a, 0.0) for a in aa_seq) / n
    aromatic = sum(1 for a in aa_seq if a in {"F", "W", "Y"}) / n * 100.0
    pos_charged = sum(1 for a in aa_seq if a in {"K", "R", "H"})
    neg_charged = sum(1 for a in aa_seq if a in {"D", "E"})
    return {
        "length_aa": n,
        "molecular_weight_kda": round(mw / 1000.0, 2),
        "gravy_hydropathy": round(gravy, 3),
        "aromaticity_pct": round(aromatic, 2),
        "basic_residues_KRH": pos_charged,
        "acidic_residues_DE": neg_charged,
    }


def predict_bacterial_orfs(dna_seq: str, min_aa: int = 15) -> Dict[str, Any]:
    """
    Scan all 6 reading frames using Bacterial Genetic Code (Table 11: ATG/GTG/TTG starts)
    for Open Reading Frames (ORFs) and compute physicochemical properties.
    """
    seq = re.sub(r"\s+", "", dna_seq).upper()
    if not seq:
        return {"orfs": [], "note": "Empty sequence."}

    strands = [("+", seq), ("-", _rev_comp(seq))]
    orfs: List[Dict[str, Any]] = []

    for strand_label, s in strands:
        for frame in range(3):
            i = frame
            while i + 3 <= len(s):
                codon = s[i : i + 3]
                if codon in BACTERIAL_START_CODONS:
                    aa_list = ["M"]  # Bacterial initiation codon translates as fMet/M at start
                    j = i + 3
                    found_stop = False
                    while j + 3 <= len(s):
                        c = s[j : j + 3]
                        if c in STOP_CODONS:
                            found_stop = True
                            break
                        aa = CODON_TABLE.get(c, "X")
                        aa_list.append(aa)
                        j += 3
                    if len(aa_list) >= min_aa:
                        prot = "".join(aa_list)
                        orfs.append({
                            "strand": strand_label,
                            "frame": frame + 1,
                            "nt_start": i + 1,
                            "nt_end": j + (3 if found_stop else 0),
                            "start_codon": codon,
                            "has_stop_codon": found_stop,
                            "protein_sequence": prot,
                            "properties": _protein_props(prot),
                        })
                    i = j + 3 if found_stop else i + 3
                else:
                    i += 3

    orfs.sort(key=lambda o: -o["properties"]["length_aa"])
    return {
        "dna_length": len(seq),
        "genetic_code": "NCBI Table 11 (Bacterial, Archaeal and Plant Plastid Code)",
        "orfs_found": len(orfs),
        "orfs": orfs[:10],
        "note": (
            "Promoter regions themselves are typically non-coding regulatory DNA upstream of a gene's "
            "coding sequence (CDS). If your submitted sequence includes downstream CDS bases, ORFs (>=15 aa) "
            "are translated here."
        ),
    }


def search_uniprot(query: str, organism: Optional[str] = None, size: int = 5) -> Dict[str, Any]:
    """
    Query the official UniProtKB REST API for real curated protein records.
    Never fabricates records if the API fails.
    """
    q_clean = query.strip()
    if not q_clean:
        raise ValueError("Please provide a gene name, protein name, or UniProt accession.")

    search_expr = q_clean
    if organism and organism.strip() and organism != "Custom organism":
        org_short = organism.replace(" K-12", "").strip()
        search_expr = f"({q_clean}) AND (organism_name:\"{org_short}\")"

    params = {
        "query": search_expr,
        "format": "json",
        "size": min(max(1, size), 10),
    }

    try:
        with httpx.Client(timeout=20.0, follow_redirects=True) as client:
            resp = client.get(UNIPROT_SEARCH_URL, params=params)
            resp.raise_for_status()
            data = resp.json()
    except Exception as exc:
        raise RuntimeError(f"UniProtKB API request failed: {exc}") from exc

    results = data.get("results", [])
    parsed_entries: List[Dict[str, Any]] = []

    for entry in results:
        acc = entry.get("primaryAccession", "")
        entry_type = entry.get("entryType", "")
        reviewed = "Swiss-Prot" in entry_type
        uni_id = entry.get("uniProtkbId", "")

        prot_desc = entry.get("proteinDescription", {})
        rec_name = (
            prot_desc.get("recommendedName", {}).get("fullName", {}).get("value")
            or (prot_desc.get("submissionNames", [{}])[0].get("fullName", {}).get("value") if prot_desc.get("submissionNames") else None)
            or "Unnamed protein"
        )

        org_obj = entry.get("organism", {})
        org_name = org_obj.get("scientificName", "")
        taxon_id = org_obj.get("taxonId")

        genes = [g.get("geneName", {}).get("value") for g in entry.get("genes", []) if g.get("geneName")]

        seq_obj = entry.get("sequence", {})
        aa_seq = seq_obj.get("value", "")
        aa_len = seq_obj.get("length", len(aa_seq))
        mass_da = seq_obj.get("molWeight", 0)

        # Extract Function and Subcellular Location comments
        functions: List[str] = []
        locations: List[str] = []
        for cmt in entry.get("comments", []):
            ctype = cmt.get("commentType", "")
            if ctype == "FUNCTION":
                for t in cmt.get("texts", []):
                    if t.get("value"):
                        functions.append(t["value"])
            elif ctype == "SUBCELLULAR LOCATION":
                for sl in cmt.get("subcellularLocations", []):
                    loc = sl.get("location", {}).get("value")
                    if loc:
                        locations.append(loc)

        go_terms: List[str] = []
        for xref in entry.get("uniProtKBCrossReferences", []):
            if xref.get("database") == "GO":
                for prop in xref.get("properties", []):
                    if prop.get("key") == "GoTerm" and prop.get("value"):
                        go_terms.append(prop["value"])

        parsed_entries.append({
            "accession": acc,
            "uniprot_id": uni_id,
            "reviewed": reviewed,
            "review_status": "Reviewed (Swiss-Prot)" if reviewed else "Unreviewed (TrEMBL)",
            "protein_name": rec_name,
            "gene_names": genes,
            "organism": org_name,
            "taxon_id": taxon_id,
            "length_aa": aa_len,
            "molecular_mass_kda": round(mass_da / 1000.0, 2) if mass_da else 0.0,
            "function": " ".join(functions[:2]) if functions else "No functional summary annotated.",
            "subcellular_location": locations[:4],
            "go_terms": go_terms[:6],
            "sequence": aa_seq,
            "properties": _protein_props(aa_seq),
            "uniprot_url": f"https://www.uniprot.org/uniprotkb/{acc}",
        })

    return {
        "query": search_expr,
        "source": "UniProtKB REST API (rest.uniprot.org)",
        "retrieval_date": datetime.now(timezone.utc).isoformat(),
        "count": len(parsed_entries),
        "entries": parsed_entries,
    }
