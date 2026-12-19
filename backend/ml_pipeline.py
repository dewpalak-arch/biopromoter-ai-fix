"""
Machine Learning Pipeline & Explainable AI for BioPromoter AI.
Supports multiple real bacterial organism promoter datasets:
- UCI Molecular Biology Promoter Gene Sequences (E. coli, 57 bp)
- CNNPromoterData E. coli (RegulonDB, 81 bp)
- CNNPromoterData Bacillus subtilis (DBTBS, 81 bp)
- TIMER Salmonella enterica serovar Typhimurium (81 bp)
- TIMER Bacillus amyloliquefaciens (81 bp)
- Custom Organism (user-supplied positive & negative FASTA)
"""

from __future__ import annotations

import math
import re
from datetime import datetime, timezone
from pathlib import Path
from typing import Any, Dict, List, Optional, Tuple

import httpx
import numpy as np
from scipy.optimize import minimize

try:
    from sklearn.ensemble import RandomForestClassifier
    from sklearn.linear_model import LogisticRegression
    from sklearn.pipeline import Pipeline
    from sklearn.preprocessing import StandardScaler
    from sklearn.svm import SVC
    HAS_SKLEARN = True
except ImportError:
    HAS_SKLEARN = False

try:
    import xgboost as xgb
    from xgboost import XGBClassifier
    HAS_XGBOOST = True
except Exception:
    xgb = None
    XGBClassifier = None
    HAS_XGBOOST = False

try:
    import shap
    HAS_SHAP = True
except Exception:
    HAS_SHAP = False

from bioinformatics import (
    ALL_DINUCLEOTIDES,
    ALL_TRINUCLEOTIDES,
    parse_fasta_or_raw,
    validate_dna_sequence,
)

UCI_PROMOTER_URL = (
    "https://archive.ics.uci.edu/ml/machine-learning-databases/molecular-biology/"
    "promoter-gene-sequences/promoters.data"
)
DATA_DIR = Path(__file__).parent / "data"
BASES = ["A", "T", "G", "C"]

TRAINING_DATASETS: Dict[str, Dict[str, Any]] = {
    "uci_ecoli": {
        "key": "uci_ecoli",
        "label": "Escherichia coli (UCI Benchmark, 57 bp)",
        "organism": "Escherichia coli",
        "source": "UCI Machine Learning Repository (Molecular Biology Promoter Gene Sequences)",
        "format": "uci",
        "url": UCI_PROMOTER_URL,
        "cache_file": "promoters.data",
    },
    "regulondb_ecoli": {
        "key": "regulondb_ecoli",
        "label": "Escherichia coli K-12 (RegulonDB / CNNPromoterData, 81 bp)",
        "organism": "Escherichia coli K-12",
        "source": "RegulonDB via Umarov & Solovyev (CNNPromoterData, PLOS ONE)",
        "format": "dual_fasta",
        "pos_url": "https://raw.githubusercontent.com/solovictor/CNNPromoterData/master/Ecoli_prom.fa",
        "neg_url": "https://raw.githubusercontent.com/solovictor/CNNPromoterData/master/Ecoli_non_prom.fa",
        "pos_cache": "ecoli_prom.fa",
        "neg_cache": "ecoli_non_prom.fa",
    },
    "bsubtilis_dbtbs": {
        "key": "bsubtilis_dbtbs",
        "label": "Bacillus subtilis (DBTBS / CNNPromoterData, 81 bp)",
        "organism": "Bacillus subtilis",
        "source": "DBTBS via Umarov & Solovyev (CNNPromoterData, PLOS ONE)",
        "format": "dual_fasta",
        "pos_url": "https://raw.githubusercontent.com/solovictor/CNNPromoterData/master/Bacillus_prom.fa",
        "neg_url": "https://raw.githubusercontent.com/solovictor/CNNPromoterData/master/Bacillus_non_prom.fa",
        "pos_cache": "bacillus_prom.fa",
        "neg_cache": "bacillus_non_prom.fa",
    },
    "salmonella_typhimurium": {
        "key": "salmonella_typhimurium",
        "label": "Salmonella enterica Typhimurium SL1344 (TIMER, 81 bp)",
        "organism": "Salmonella enterica serovar Typhimurium",
        "source": "TIMER Benchmark (NC_016810.1, github.com/yanzhu22/TIMER)",
        "format": "dual_fasta",
        "pos_url": "https://raw.githubusercontent.com/yanzhu22/TIMER/main/train_data/S.Typhimurium/train_all_p.txt",
        "neg_url": "https://raw.githubusercontent.com/yanzhu22/TIMER/main/train_data/S.Typhimurium/train_all_n.txt",
        "pos_cache": "salmonella_prom.fa",
        "neg_cache": "salmonella_non_prom.fa",
    },
    "bacillus_amyloliquefaciens": {
        "key": "bacillus_amyloliquefaciens",
        "label": "Bacillus amyloliquefaciens (TIMER, 81 bp)",
        "organism": "Bacillus amyloliquefaciens",
        "source": "TIMER Benchmark (github.com/yanzhu22/TIMER)",
        "format": "dual_fasta",
        "pos_url": "https://raw.githubusercontent.com/yanzhu22/TIMER/main/train_data/B.amyloliquefaciens/tain_all_p.txt",
        "neg_url": "https://raw.githubusercontent.com/yanzhu22/TIMER/main/train_data/B.amyloliquefaciens/train_all_n.txt",
        "pos_cache": "bamylo_prom.fa",
        "neg_cache": "bamylo_non_prom.fa",
    },
}


def build_feature_names(window_len: int) -> List[str]:
    names: List[str] = []
    for pos in range(1, window_len + 1):
        for b in BASES:
            names.append(f"pos{pos:02d}_{b}")
    for b in BASES:
        names.append(f"freq_{b}")
    names.extend(["gc_content", "at_content"])
    for di in ALL_DINUCLEOTIDES:
        names.append(f"di_{di}")
    for tri in ALL_TRINUCLEOTIDES:
        names.append(f"tri_{tri}")
    names.extend([
        "box10_max_sim",
        "box35_max_sim",
        "spacer_optimal_flag",
        "at_rich_minus10_region",
    ])
    return names


def extract_features(seq: str, window_len: int) -> np.ndarray:
    """Extract consistent feature vector for a fixed-length DNA window."""
    s = seq.upper()
    if len(s) != window_len:
        raise ValueError(f"Expected {window_len} bp sequence for feature extraction, got {len(s)} bp.")

    feats: List[float] = []
    for ch in s:
        for b in BASES:
            feats.append(1.0 if ch == b else 0.0)

    total = float(window_len)
    counts = {b: s.count(b) for b in BASES}
    for b in BASES:
        feats.append(counts[b] / total)

    feats.append((counts["G"] + counts["C"]) / total)
    feats.append((counts["A"] + counts["T"]) / total)

    di_counts = {di: 0 for di in ALL_DINUCLEOTIDES}
    valid_di = 0
    for i in range(window_len - 1):
        di = s[i : i + 2]
        if di in di_counts:
            di_counts[di] += 1
            valid_di += 1
    for di in ALL_DINUCLEOTIDES:
        feats.append(di_counts[di] / valid_di if valid_di > 0 else 0.0)

    tri_counts = {tri: 0 for tri in ALL_TRINUCLEOTIDES}
    valid_tri = 0
    for i in range(window_len - 2):
        tri = s[i : i + 3]
        if tri in tri_counts:
            tri_counts[tri] += 1
            valid_tri += 1
    for tri in ALL_TRINUCLEOTIDES:
        feats.append(tri_counts[tri] / valid_tri if valid_tri > 0 else 0.0)

    # Dynamic -10 and -35 windows scaled to window_len (TSS typically near 70-80% of window)
    m10_start = max(0, int(window_len * 0.50))
    m10_end = max(m10_start + 6, int(window_len * 0.92))
    box10_cons = "TATAAT"
    best_10 = 0.0
    box10_positions: List[int] = []
    for i in range(m10_start, min(window_len - 6 + 1, m10_end)):
        sub = s[i : i + 6]
        sim = sum(1 for a, b in zip(sub, box10_cons) if a == b) / 6.0
        if sim > best_10:
            best_10 = sim
        if sim >= 4.0 / 6.0:
            box10_positions.append(i)

    m35_start = max(0, int(window_len * 0.10))
    m35_end = max(m35_start + 6, int(window_len * 0.62))
    box35_cons = "TTGACA"
    best_35 = 0.0
    box35_positions: List[int] = []
    for i in range(m35_start, min(window_len - 6 + 1, m35_end)):
        sub = s[i : i + 6]
        sim = sum(1 for a, b in zip(sub, box35_cons) if a == b) / 6.0
        if sim > best_35:
            best_35 = sim
        if sim >= 4.0 / 6.0:
            box35_positions.append(i)

    spacer_flag = 0.0
    for p35 in box35_positions:
        for p10 in box10_positions:
            spacer = p10 - (p35 + 6)
            if 15 <= spacer <= 19:
                spacer_flag = 1.0
                break

    w10_slice = s[max(0, int(window_len * 0.60)) : min(window_len, int(window_len * 0.90))]
    at_minus10 = (w10_slice.count("A") + w10_slice.count("T")) / float(max(1, len(w10_slice)))
    feats.extend([best_10, best_35, spacer_flag, at_minus10])
    return np.array(feats, dtype=np.float64)


class SciPyLogisticRegression:
    def __init__(self, reg_c: float = 0.25) -> None:
        self.reg_c = reg_c
        self.mean_: np.ndarray = np.array([])
        self.std_: np.ndarray = np.array([])
        self.coef_: np.ndarray = np.array([])
        self.intercept_: float = 0.0

    def _standardize(self, X: np.ndarray, fit: bool = False) -> np.ndarray:
        if fit:
            self.mean_ = np.mean(X, axis=0)
            self.std_ = np.std(X, axis=0)
            self.std_[self.std_ < 1e-8] = 1.0
        return (X - self.mean_) / self.std_

    def fit(self, X: np.ndarray, y: np.ndarray) -> "SciPyLogisticRegression":
        Xs = self._standardize(X, fit=True)
        n, d = Xs.shape
        lam = 1.0 / (self.reg_c * n)

        def loss_and_grad(params: np.ndarray) -> Tuple[float, np.ndarray]:
            w = params[:d]
            b = params[d]
            z = np.clip(Xs @ w + b, -30.0, 30.0)
            p = 1.0 / (1.0 + np.exp(-z))
            eps = 1e-12
            nll = -np.mean(y * np.log(p + eps) + (1.0 - y) * np.log(1.0 - p + eps))
            reg = 0.5 * lam * float(np.sum(w * w))
            err = (p - y) / n
            gw = Xs.T @ err + lam * w
            gb = float(np.sum(err))
            return float(nll + reg), np.concatenate([gw, [gb]])

        res = minimize(loss_and_grad, np.zeros(d + 1), jac=True, method="L-BFGS-B", options={"maxiter": 400})
        self.coef_ = res.x[:d]
        self.intercept_ = float(res.x[d])
        return self

    def predict_proba(self, X: np.ndarray) -> np.ndarray:
        Xs = self._standardize(X, fit=False)
        z = np.clip(Xs @ self.coef_ + self.intercept_, -30.0, 30.0)
        p1 = 1.0 / (1.0 + np.exp(-z))
        return np.column_stack([1.0 - p1, p1])


class SciPyRBFClassifier:
    """RBF Kernel Classifier trained via L2-regularized dual logistic objective."""
    def __init__(self, reg_c: float = 1.0) -> None:
        self.reg_c = reg_c
        self.mean_: np.ndarray = np.array([])
        self.std_: np.ndarray = np.array([])
        self.X_train_: np.ndarray = np.array([])
        self.alpha_: np.ndarray = np.array([])
        self.bias_: float = 0.0
        self.gamma_: float = 1.0

    def _standardize(self, X: np.ndarray, fit: bool = False) -> np.ndarray:
        if fit:
            self.mean_ = np.mean(X, axis=0)
            self.std_ = np.std(X, axis=0)
            self.std_[self.std_ < 1e-8] = 1.0
        return (X - self.mean_) / self.std_

    def _rbf(self, A: np.ndarray, B: np.ndarray) -> np.ndarray:
        sq_a = np.sum(A ** 2, axis=1, keepdims=True)
        sq_b = np.sum(B ** 2, axis=1, keepdims=True).T
        dist = np.maximum(0.0, sq_a + sq_b - 2.0 * (A @ B.T))
        return np.exp(-self.gamma_ * dist)

    def fit(self, X: np.ndarray, y: np.ndarray) -> "SciPyRBFClassifier":
        Xs = self._standardize(X, fit=True)
        self.X_train_ = Xs
        n, d = Xs.shape
        self.gamma_ = 1.0 / max(1, d)
        K = self._rbf(Xs, Xs)
        lam = 1.0 / (self.reg_c * n)

        def loss_and_grad(params: np.ndarray) -> Tuple[float, np.ndarray]:
            a = params[:n]
            b = params[n]
            Ka = K @ a
            z = np.clip(Ka + b, -30.0, 30.0)
            p = 1.0 / (1.0 + np.exp(-z))
            eps = 1e-12
            nll = -np.mean(y * np.log(p + eps) + (1.0 - y) * np.log(1.0 - p + eps))
            reg = 0.5 * lam * float(a @ Ka)
            err = (p - y) / n
            ga = K @ err + lam * Ka
            gb = float(np.sum(err))
            return float(nll + reg), np.concatenate([ga, [gb]])

        res = minimize(loss_and_grad, np.zeros(n + 1), jac=True, method="L-BFGS-B", options={"maxiter": 300})
        self.alpha_ = res.x[:n]
        self.bias_ = float(res.x[n])
        return self

    def predict_proba(self, X: np.ndarray) -> np.ndarray:
        Xs = self._standardize(X, fit=False)
        K = self._rbf(Xs, self.X_train_)
        z = np.clip(K @ self.alpha_ + self.bias_, -30.0, 30.0)
        p1 = 1.0 / (1.0 + np.exp(-z))
        return np.column_stack([1.0 - p1, p1])


class XGBNativeClassifier:
    """Native xgboost.train wrapper that works without scikit-learn."""
    def __init__(self, params: Dict[str, Any], num_boost_round: int = 150) -> None:
        self.params = params
        self.num_boost_round = num_boost_round
        self.booster: Any = None
        self.feature_importances_: np.ndarray = np.array([])

    def fit(self, X: np.ndarray, y: np.ndarray) -> "XGBNativeClassifier":
        dtrain = xgb.DMatrix(X, label=y)
        self.booster = xgb.train(self.params, dtrain, num_boost_round=self.num_boost_round)
        scores = self.booster.get_score(importance_type="gain")
        imp = np.zeros(X.shape[1], dtype=np.float64)
        for k, v in scores.items():
            if k.startswith("f"):
                idx = int(k[1:])
                if idx < len(imp):
                    imp[idx] = float(v)
        total = float(np.sum(imp))
        self.feature_importances_ = imp / total if total > 0 else imp
        return self

    def predict_proba(self, X: np.ndarray) -> np.ndarray:
        dtest = xgb.DMatrix(X)
        p1 = self.booster.predict(dtest)
        return np.column_stack([1.0 - p1, p1])


def _stratified_folds(y: np.ndarray, n_splits: int, seed: int) -> List[Tuple[np.ndarray, np.ndarray]]:
    rng = np.random.default_rng(seed)
    idx0 = np.where(y == 0)[0]
    idx1 = np.where(y == 1)[0]
    rng.shuffle(idx0)
    rng.shuffle(idx1)
    splits0 = np.array_split(idx0, n_splits)
    splits1 = np.array_split(idx1, n_splits)
    folds: List[Tuple[np.ndarray, np.ndarray]] = []
    all_idx = np.arange(len(y))
    for k in range(n_splits):
        val_idx = np.concatenate([splits0[k], splits1[k]])
        train_mask = np.ones(len(y), dtype=bool)
        train_mask[val_idx] = False
        folds.append((all_idx[train_mask], val_idx))
    return folds


def _compute_metrics_np(y_true: np.ndarray, probs: np.ndarray) -> Dict[str, Any]:
    preds = (probs >= 0.5).astype(int)
    tp = int(np.sum((y_true == 1) & (preds == 1)))
    tn = int(np.sum((y_true == 0) & (preds == 0)))
    fp = int(np.sum((y_true == 0) & (preds == 1)))
    fn = int(np.sum((y_true == 1) & (preds == 0)))

    acc = (tp + tn) / max(1, len(y_true))
    prec = tp / max(1, tp + fp)
    rec = tp / max(1, tp + fn)
    f1 = (2 * prec * rec) / max(1e-12, prec + rec) if (prec + rec) > 0 else 0.0
    denom = math.sqrt(float((tp + fp) * (tp + fn) * (tn + fp) * (tn + fn)))
    mcc = ((tp * tn) - (fp * fn)) / denom if denom > 0 else 0.0

    thresholds = np.unique(np.concatenate([[1.01], probs, [-0.01]]))[::-1]
    P = max(1, int(np.sum(y_true == 1)))
    N = max(1, int(np.sum(y_true == 0)))
    roc_pts: List[Dict[str, float]] = []
    pr_pts: List[Dict[str, float]] = []
    for thr in thresholds:
        p_hat = probs >= thr
        c_tp = int(np.sum((y_true == 1) & p_hat))
        c_fp = int(np.sum((y_true == 0) & p_hat))
        fpr = c_fp / N
        tpr = c_tp / P
        roc_pts.append({"fpr": round(fpr, 4), "tpr": round(tpr, 4)})
        if (c_tp + c_fp) > 0:
            pr_pts.append({"recall": round(tpr, 4), "precision": round(c_tp / (c_tp + c_fp), 4)})

    roc_sorted = sorted(roc_pts, key=lambda d: (d["fpr"], d["tpr"]))
    if len(roc_sorted) > 80:
        step = max(1, len(roc_sorted) // 80)
        roc_sorted = roc_sorted[::step] + [roc_sorted[-1]]
    auc = 0.0
    for i in range(1, len(roc_sorted)):
        dx = roc_sorted[i]["fpr"] - roc_sorted[i - 1]["fpr"]
        avg_y = 0.5 * (roc_sorted[i]["tpr"] + roc_sorted[i - 1]["tpr"])
        auc += dx * avg_y

    return {
        "accuracy": round(acc, 4),
        "precision": round(prec, 4),
        "recall": round(rec, 4),
        "f1_score": round(f1, 4),
        "mcc": round(mcc, 4),
        "roc_auc": round(auc, 4),
        "confusion_matrix": [[tn, fp], [fn, tp]],
        "roc_curve": roc_sorted,
        "pr_curve": pr_pts[:80] if pr_pts else [{"recall": 0.0, "precision": 1.0}],
    }


def _fetch_or_cache(url: str, filename: str, force_download: bool = False) -> Tuple[str, str]:
    DATA_DIR.mkdir(parents=True, exist_ok=True)
    path = DATA_DIR / filename
    if force_download or not path.exists():
        try:
            with httpx.Client(timeout=25.0, follow_redirects=True) as client:
                resp = client.get(url)
                resp.raise_for_status()
                path.write_text(resp.text, encoding="utf-8")
            return path.read_text(encoding="utf-8"), "downloaded"
        except Exception as exc:
            if not path.exists():
                raise RuntimeError(f"Failed to download dataset from {url}: {exc}") from exc
            return path.read_text(encoding="utf-8"), "cached_fallback"
    return path.read_text(encoding="utf-8"), "cached"


class PromoterMLManager:
    def __init__(self) -> None:
        self.dataset_key: str = "uci_ecoli"
        self.window_len: int = 57
        self.feature_names: List[str] = build_feature_names(57)
        self.dataset_info: Optional[Dict[str, Any]] = None
        self.records: List[Dict[str, Any]] = []
        self.X: Optional[np.ndarray] = None
        self.y: Optional[np.ndarray] = None
        self.trained_models: Dict[str, Any] = {}
        self.evaluation_results: Dict[str, Any] = {}
        self.best_model_key: Optional[str] = None
        self.last_trained_at: Optional[str] = None

    def load_dataset(
        self,
        dataset_key: str = "uci_ecoli",
        force_download: bool = False,
        max_samples_per_class: int = 250,
        custom_pos_fasta: Optional[str] = None,
        custom_neg_fasta: Optional[str] = None,
        custom_organism_name: Optional[str] = None,
    ) -> Dict[str, Any]:
        """
        Load and audit a labelled bacterial promoter/non-promoter dataset.
        """
        raw_records: List[Dict[str, Any]] = []
        invalid_count = 0
        source_status = "custom_upload"

        if dataset_key == "custom":
            if not custom_pos_fasta or not custom_neg_fasta:
                raise ValueError("Custom organism training requires both positive promoter FASTA and negative non-promoter FASTA.")
            pos_parsed = parse_fasta_or_raw(custom_pos_fasta)
            neg_parsed = parse_fasta_or_raw(custom_neg_fasta)
            for r in pos_parsed:
                raw_records.append({"name": r["id"], "label": 1, "label_str": "+", "sequence": r["sequence"]})
            for r in neg_parsed:
                raw_records.append({"name": r["id"], "label": 0, "label_str": "-", "sequence": r["sequence"]})
            meta = {
                "dataset_name": f"Custom Organism ({custom_organism_name or 'User-provided'})",
                "source_url": "User FASTA Upload",
                "organism": custom_organism_name or "Custom Bacterial Organism",
            }
        else:
            if dataset_key not in TRAINING_DATASETS:
                raise ValueError(f"Unknown dataset_key: {dataset_key}")
            cfg = TRAINING_DATASETS[dataset_key]
            meta = {
                "dataset_name": cfg["label"],
                "source_url": cfg.get("url") or cfg.get("pos_url"),
                "organism": cfg["organism"],
            }
            if cfg["format"] == "uci":
                text, source_status = _fetch_or_cache(cfg["url"], cfg["cache_file"], force_download)
                for line in text.splitlines():
                    line = line.strip()
                    if not line:
                        continue
                    parts = [p.strip() for p in line.split(",")]
                    if len(parts) < 3 or parts[0] not in {"+", "-"}:
                        invalid_count += 1
                        continue
                    raw_records.append({
                        "name": parts[1],
                        "label": 1 if parts[0] == "+" else 0,
                        "label_str": parts[0],
                        "sequence": re.sub(r"\s+", "", parts[2]).upper(),
                    })
            else:
                pos_txt, s1 = _fetch_or_cache(cfg["pos_url"], cfg["pos_cache"], force_download)
                neg_txt, s2 = _fetch_or_cache(cfg["neg_url"], cfg["neg_cache"], force_download)
                source_status = s1 if s1 == s2 else f"{s1}/{s2}"
                for r in parse_fasta_or_raw(pos_txt):
                    raw_records.append({"name": r["id"], "label": 1, "label_str": "+", "sequence": r["sequence"]})
                for r in parse_fasta_or_raw(neg_txt):
                    raw_records.append({"name": r["id"], "label": 0, "label_str": "-", "sequence": r["sequence"]})

        # Validate strict ATGC and determine canonical sequence length
        valid_records: List[Dict[str, Any]] = []
        len_counts: Dict[int, int] = {}
        for r in raw_records:
            seq = r["sequence"]
            val = validate_dna_sequence(seq)
            if not val["is_valid"] or val["has_ambiguous"] or len(seq) < 25:
                invalid_count += 1
                continue
            len_counts[len(seq)] = len_counts.get(len(seq), 0) + 1
            valid_records.append({**r, "length": len(seq)})

        if not valid_records:
            raise RuntimeError("Dataset contained 0 valid strict-ATGC sequences.")

        canonical_len = max(len_counts.keys(), key=lambda l: len_counts[l])
        filtered = [r for r in valid_records if r["length"] == canonical_len]

        pos_all = [r for r in filtered if r["label"] == 1]
        neg_all = [r for r in filtered if r["label"] == 0]
        if len(pos_all) < 10 or len(neg_all) < 10:
            raise ValueError(
                f"Insufficient balanced records at length {canonical_len} bp "
                f"(promoters={len(pos_all)}, non-promoters={len(neg_all)}). Need >= 10 each."
            )

        # Balanced deterministic sampling for large datasets so CV runs swiftly
        rng = np.random.default_rng(42)
        if len(pos_all) > max_samples_per_class:
            idx = rng.choice(len(pos_all), size=max_samples_per_class, replace=False)
            pos_used = [pos_all[i] for i in sorted(idx)]
        else:
            pos_used = pos_all

        if len(neg_all) > max_samples_per_class:
            idx = rng.choice(len(neg_all), size=max_samples_per_class, replace=False)
            neg_used = [neg_all[i] for i in sorted(idx)]
        else:
            neg_used = neg_all

        parsed = pos_used + neg_used
        seen_seqs: Dict[str, int] = {}
        duplicates = 0
        for r in parsed:
            if r["sequence"] in seen_seqs:
                duplicates += 1
            seen_seqs[r["sequence"]] = seen_seqs.get(r["sequence"], 0) + 1

        # Pairwise identity leakage check (sample up to 150 sequences if large)
        check_seqs = [r["sequence"] for r in parsed[:150]]
        max_pairwise_id = 0.0
        high_sim_pairs = 0
        nc = len(check_seqs)
        for i in range(nc):
            for j in range(i + 1, nc):
                ident = sum(1 for a, b in zip(check_seqs[i], check_seqs[j]) if a == b) / float(canonical_len)
                if ident > max_pairwise_id:
                    max_pairwise_id = ident
                if ident >= 0.70:
                    high_sim_pairs += 1

        self.dataset_key = dataset_key
        self.window_len = canonical_len
        self.feature_names = build_feature_names(canonical_len)
        self.records = parsed
        self.X = np.vstack([extract_features(r["sequence"], canonical_len) for r in parsed])
        self.y = np.array([r["label"] for r in parsed], dtype=np.int32)

        self.dataset_info = {
            "dataset_key": dataset_key,
            "dataset_name": meta["dataset_name"],
            "source_url": meta["source_url"],
            "source_status": source_status,
            "organism": meta["organism"],
            "total_available_records": len(pos_all) + len(neg_all),
            "total_records": len(parsed),
            "promoter_count": len(pos_used),
            "non_promoter_count": len(neg_used),
            "sequence_lengths": [canonical_len],
            "invalid_or_skipped": invalid_count,
            "exact_duplicates": duplicates,
            "max_pairwise_identity_pct": round(max_pairwise_id * 100.0, 2),
            "high_similarity_pairs_ge70pct": high_sim_pairs,
            "feature_count": len(self.feature_names),
            "leakage_note": (
                f"Audited {nc*(nc-1)//2} pairs ({canonical_len} bp): {duplicates} exact duplicates, "
                f"max pairwise nucleotide identity {max_pairwise_id*100:.2f}%, "
                f"{high_sim_pairs} pairs >=70% identity. Trained on {len(parsed)} of {len(pos_all)+len(neg_all)} available records."
            ),
        }
        return self.dataset_info

    def _build_estimator(self, key: str) -> Tuple[str, Any]:
        if HAS_SKLEARN:
            if key == "logistic_regression":
                return "Logistic Regression", Pipeline([("scaler", StandardScaler()), ("clf", LogisticRegression(max_iter=2000, C=0.25, random_state=42))])
            if key == "svm":
                return "Support Vector Machine (RBF)", Pipeline([("scaler", StandardScaler()), ("clf", SVC(kernel="rbf", C=1.0, probability=True, random_state=42))])
            if key == "random_forest":
                return "Random Forest", RandomForestClassifier(n_estimators=200, max_depth=8, random_state=42)
        else:
            if key == "logistic_regression":
                return "Logistic Regression (SciPy L-BFGS-B)", SciPyLogisticRegression(reg_c=0.25)
            if key == "svm":
                return "Support Vector Machine (RBF Kernel)", SciPyRBFClassifier(reg_c=1.0)
            if key == "random_forest" and HAS_XGBOOST:
                return "Random Forest (XGBoost RF)", XGBNativeClassifier(
                    params={
                        "objective": "binary:logistic",
                        "eval_metric": "logloss",
                        "max_depth": 8,
                        "eta": 1.0,
                        "subsample": 0.8,
                        "colsample_bynode": 0.8,
                        "num_parallel_tree": 200,
                        "seed": 42,
                    },
                    num_boost_round=1,
                )

        if key == "xgboost" and HAS_XGBOOST:
            if HAS_SKLEARN and XGBClassifier is not None:
                return "XGBoost", XGBClassifier(
                    n_estimators=150, max_depth=4, learning_rate=0.08, subsample=0.85, colsample_bytree=0.85, eval_metric="logloss", random_state=42
                )
            return "XGBoost", XGBNativeClassifier(
                params={
                    "objective": "binary:logistic",
                    "eval_metric": "logloss",
                    "max_depth": 4,
                    "eta": 0.08,
                    "subsample": 0.85,
                    "colsample_bytree": 0.85,
                    "seed": 42,
                },
                num_boost_round=150,
            )
        raise ValueError(f"Unsupported model key: {key}")

    def train_and_evaluate(self, n_splits: int = 5, n_repeats: int = 2) -> Dict[str, Any]:
        if self.X is None or self.y is None:
            self.load_dataset("uci_ecoli")

        assert self.X is not None and self.y is not None
        X, y = self.X, self.y

        keys = ["logistic_regression", "svm"]
        if HAS_SKLEARN or HAS_XGBOOST:
            keys.append("random_forest")
        if HAS_XGBOOST:
            keys.append("xgboost")

        results: Dict[str, Any] = {}
        trained: Dict[str, Any] = {}

        for key in keys:
            display_name, estimator = self._build_estimator(key)

            oof_probs = np.zeros(len(y), dtype=np.float64)
            for tr_idx, val_idx in _stratified_folds(y, n_splits, seed=42):
                _, fold_est = self._build_estimator(key)
                fold_est.fit(X[tr_idx], y[tr_idx])
                oof_probs[val_idx] = fold_est.predict_proba(X[val_idx])[:, 1]

            metrics = _compute_metrics_np(y, oof_probs)

            rep_accs, rep_mccs, rep_aucs = [], [], []
            for rep in range(n_repeats):
                for tr_idx, val_idx in _stratified_folds(y, n_splits, seed=100 + rep):
                    _, fold_est = self._build_estimator(key)
                    fold_est.fit(X[tr_idx], y[tr_idx])
                    vp = fold_est.predict_proba(X[val_idx])[:, 1]
                    fm = _compute_metrics_np(y[val_idx], vp)
                    rep_accs.append(fm["accuracy"])
                    rep_mccs.append(fm["mcc"])
                    rep_aucs.append(fm["roc_auc"])

            estimator.fit(X, y)
            trained[key] = estimator

            results[key] = {
                "model_key": key,
                "model_name": display_name,
                **metrics,
                "repeated_cv_accuracy_mean": round(float(np.mean(rep_accs)), 4),
                "repeated_cv_accuracy_std": round(float(np.std(rep_accs)), 4),
                "repeated_cv_mcc_mean": round(float(np.mean(rep_mccs)), 4),
                "repeated_cv_auc_mean": round(float(np.mean(rep_aucs)), 4),
            }

        best_key = max(results.keys(), key=lambda k: (results[k]["mcc"], results[k]["roc_auc"]))
        self.trained_models = trained
        self.evaluation_results = results
        self.best_model_key = best_key
        self.last_trained_at = datetime.now(timezone.utc).isoformat()

        return {
            "status": "trained",
            "trained_at": self.last_trained_at,
            "cv_config": f"{n_splits}-fold Stratified CV & {n_repeats}x{n_splits} Repeated Stratified CV",
            "selection_metric": "Matthews Correlation Coefficient (MCC)",
            "best_model_key": best_key,
            "best_model_name": results[best_key]["model_name"],
            "xgboost_available": HAS_XGBOOST,
            "shap_available": HAS_SHAP,
            "dataset": self.dataset_info,
            "models": list(results.values()),
        }

    def predict_sequence(self, seq: str, model_key: Optional[str] = None) -> Dict[str, Any]:
        if not self.trained_models:
            raise RuntimeError("Models are not trained yet. Run training first.")

        chosen_key = model_key or self.best_model_key or "logistic_regression"
        if chosen_key not in self.trained_models:
            raise ValueError(f"Model '{chosen_key}' is not available.")

        seq_clean = re.sub(r"\s+", "", seq).upper()
        val = validate_dna_sequence(seq_clean)
        if not val["is_valid"]:
            raise ValueError("; ".join(val["errors"]))
        if len(seq_clean) < self.window_len:
            raise ValueError(
                f"Sequence length is {len(seq_clean)} bp. The currently trained {self.dataset_info['organism']} "
                f"model requires at least {self.window_len} bp."
            )
        if val["has_ambiguous"]:
            raise ValueError(
                "Sequence contains ambiguous IUPAC nucleotides. The ML feature encoder requires strict A/T/G/C bases."
            )

        model = self.trained_models[chosen_key]
        best_score = -1.0
        best_start = 0
        best_window = seq_clean[: self.window_len]
        best_vec = None

        step = 1 if len(seq_clean) <= 220 else 3
        window_scores: List[Dict[str, Any]] = []
        for start in range(0, len(seq_clean) - self.window_len + 1, step):
            win = seq_clean[start : start + self.window_len]
            vec = extract_features(win, self.window_len)
            prob = float(model.predict_proba(vec.reshape(1, -1))[0, 1])
            window_scores.append({"start": start + 1, "end": start + self.window_len, "score": round(prob, 4)})
            if prob > best_score:
                best_score = prob
                best_start = start
                best_window = win
                best_vec = vec

        assert best_vec is not None
        predicted_class = "Promoter" if best_score >= 0.5 else "Non-promoter"
        gc_pct = ((best_window.count("G") + best_window.count("C")) / self.window_len) * 100.0
        trained_org = self.dataset_info["organism"] if self.dataset_info else "Escherichia coli"

        return {
            "predicted_class": predicted_class,
            "decision_score": round(best_score, 4),
            "score_note": (
                "Uncalibrated model decision score (0 to 1). This is NOT a true biological probability "
                "and does not constitute experimental confirmation."
            ),
            "model_key": chosen_key,
            "model_name": self.evaluation_results[chosen_key]["model_name"],
            "trained_organism": trained_org,
            "evaluated_window": {
                "sequence": best_window,
                "start": best_start + 1,
                "end": best_start + self.window_len,
                "total_input_length": len(seq_clean),
                "scanned_windows": len(window_scores),
                "gc_percent": round(gc_pct, 2),
                "at_percent": round(100.0 - gc_pct, 2),
                "box10_similarity": round(float(best_vec[-4]), 3),
                "box35_similarity": round(float(best_vec[-3]), 3),
                "optimal_spacer_detected": bool(best_vec[-2] == 1.0),
                "minus10_region_at_content": round(float(best_vec[-1]) * 100.0, 2),
            },
            "window_profile": window_scores[:100],
            "limitations": [
                f"Model trained on {trained_org} ({self.window_len}-bp window, {self.dataset_info['total_records']} sequences).",
                "Cross-species predictions outside the training organism may exhibit reduced reliability.",
                "Computational classification requires experimental validation (TSS mapping / reporter assay).",
            ],
        }

    def explain_prediction(self, seq: str, model_key: Optional[str] = None) -> Dict[str, Any]:
        pred = self.predict_sequence(seq, model_key=model_key)
        chosen_key = pred["model_key"]
        win_seq = pred["evaluated_window"]["sequence"]
        vec = extract_features(win_seq, self.window_len)
        model = self.trained_models[chosen_key]

        assert self.X is not None and self.y is not None

        if chosen_key == "logistic_regression":
            if HAS_SKLEARN and hasattr(model, "named_steps"):
                x_scaled = model.named_steps["scaler"].transform(vec.reshape(1, -1))[0]
                contributions = model.named_steps["clf"].coef_[0] * x_scaled
            else:
                x_scaled = model._standardize(vec.reshape(1, -1), fit=False)[0]
                contributions = model.coef_ * x_scaled
            method_used = "Logistic Regression Exact Coefficient Attribution (w_i * x_scaled_i)"
        elif chosen_key in ("random_forest", "xgboost") and HAS_SHAP:
            explainer = shap.TreeExplainer(model)
            shap_vals = explainer.shap_values(vec.reshape(1, -1))
            if isinstance(shap_vals, list):
                contributions = np.array(shap_vals[1][0], dtype=np.float64)
            elif shap_vals.ndim == 3:
                contributions = np.array(shap_vals[0, :, 1], dtype=np.float64)
            else:
                contributions = np.array(shap_vals[0], dtype=np.float64)
            method_used = f"SHAP TreeExplainer ({pred['model_name']})"
        elif chosen_key in ("random_forest", "xgboost") and hasattr(model, "feature_importances_"):
            importances = model.feature_importances_
            means = np.mean(self.X, axis=0)
            contributions = importances * np.sign(vec - means)
            method_used = f"Tree Feature Importance Directional Attribution ({pred['model_name']})"
        else:
            base_prob = float(model.predict_proba(vec.reshape(1, -1))[0, 1])
            local_contribs = np.zeros(len(self.feature_names), dtype=np.float64)
            means = np.mean(self.X, axis=0)
            for idx in range(len(self.feature_names)):
                if vec[idx] != 0.0:
                    pert = vec.copy()
                    pert[idx] = means[idx]
                    p_prob = float(model.predict_proba(pert.reshape(1, -1))[0, 1])
                    local_contribs[idx] = base_prob - p_prob
            contributions = local_contribs
            method_used = f"Local Perturbation Sensitivity Attribution ({pred['model_name']})"

        indexed = [
            {
                "feature": self.feature_names[i],
                "value": round(float(vec[i]), 4),
                "contribution": round(float(contributions[i]), 5),
            }
            for i in range(len(self.feature_names))
        ]
        top_positive = sorted([x for x in indexed if x["contribution"] > 0], key=lambda x: -x["contribution"])[:10]
        top_negative = sorted([x for x in indexed if x["contribution"] < 0], key=lambda x: x["contribution"])[:10]
        kmer_features = sorted(
            [x for x in indexed if x["feature"].startswith(("di_", "tri_"))],
            key=lambda x: -abs(x["contribution"]),
        )[:12]

        positional_heatmap: List[Dict[str, Any]] = []
        for pos in range(self.window_len):
            start_i = pos * 4
            pos_contrib = float(np.sum(contributions[start_i : start_i + 4]))
            positional_heatmap.append({
                "position": pos + 1,
                "base": win_seq[pos],
                "contribution": round(pos_contrib, 5),
                "abs_importance": round(abs(pos_contrib), 5),
            })

        return {
            "prediction": pred,
            "xai_method": method_used,
            "top_positive_features": top_positive,
            "top_negative_features": top_negative,
            "top_kmer_features": kmer_features,
            "positional_heatmap": positional_heatmap,
            "scientific_explanation": (
                "Feature importance and SHAP/coefficient attributions explain how the machine-learning model "
                "weighted sequence patterns to produce its mathematical score. High model importance does NOT "
                "prove biological causation or direct RNA polymerase binding without experimental validation."
            ),
        }


ml_manager = PromoterMLManager()
