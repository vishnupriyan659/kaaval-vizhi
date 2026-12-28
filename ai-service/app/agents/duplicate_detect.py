"""Module 4: Duplicate Detection & Pattern Recognition using Scikit-learn TF-IDF + Identifier Overlap."""
from __future__ import annotations

import hashlib
import re
from typing import List

from sklearn.feature_extraction.text import TfidfVectorizer
from sklearn.metrics.pairwise import cosine_similarity

from app.schemas import DuplicateCheckRequest, DuplicateCheckResponse, DuplicateMatch


def _normalize_text(s: str) -> str:
    return re.sub(r"\s+", " ", (s or "").strip().lower())


def detect_duplicates(req: DuplicateCheckRequest) -> DuplicateCheckResponse:
    target = req.target
    corpus = [c for c in req.corpus if c.complaint_id != target.complaint_id]
    if not corpus:
        return DuplicateCheckResponse(
            target_complaint_id=target.complaint_id,
            total_related_complaints=0,
            possible_duplicates_count=0,
            independent_supporting_reports=1,
            matches=[],
        )

    target_norm = _normalize_text(target.description)
    target_hash = hashlib.sha256(target_norm.encode("utf-8")).hexdigest()
    target_inds = {i.strip().lower() for i in target.indicators if i and i.strip()}

    docs = [target_norm] + [_normalize_text(c.description) for c in corpus]
    try:
        vectorizer = TfidfVectorizer(ngram_range=(1, 2), min_df=1, max_features=4000)
        tfidf = vectorizer.fit_transform(docs)
        sims = cosine_similarity(tfidf[0:1], tfidf[1:]).flatten()
    except Exception:
        sims = [0.0] * len(corpus)

    matches: List[DuplicateMatch] = []
    possible_dups = 0
    independent_related = 0

    for idx, item in enumerate(corpus):
        item_norm = _normalize_text(item.description)
        item_hash = hashlib.sha256(item_norm.encode("utf-8")).hexdigest()
        sim = float(sims[idx])
        item_inds = {i.strip().lower() for i in item.indicators if i and i.strip()}
        shared = sorted(target_inds & item_inds)

        if target_hash == item_hash or sim >= 0.94:
            possible_dups += 1
            matches.append(
                DuplicateMatch(
                    complaint_id=item.complaint_id,
                    match_type="exact_duplicate",
                    similarity_score=round(max(sim, 0.99), 3),
                    shared_indicators=shared,
                    reason="Identical or near-identical complaint narrative text (possible repeated submission).",
                )
            )
        elif sim >= req.near_duplicate_threshold:
            possible_dups += 1
            matches.append(
                DuplicateMatch(
                    complaint_id=item.complaint_id,
                    match_type="near_duplicate",
                    similarity_score=round(sim, 3),
                    shared_indicators=shared,
                    reason=f"High semantic narrative similarity ({sim:.2f}) suggesting duplicate or copy-pasted submission.",
                )
            )
        elif shared:
            independent_related += 1
            matches.append(
                DuplicateMatch(
                    complaint_id=item.complaint_id,
                    match_type="shared_indicator_related",
                    similarity_score=round(sim, 3),
                    shared_indicators=shared,
                    reason=f"Independent complaint sharing {len(shared)} digital indicator(s): {', '.join(shared[:3])}.",
                )
            )
        elif sim >= req.related_threshold:
            independent_related += 1
            matches.append(
                DuplicateMatch(
                    complaint_id=item.complaint_id,
                    match_type="similar_modus_operandi",
                    similarity_score=round(sim, 3),
                    shared_indicators=[],
                    reason=f"Moderate semantic similarity ({sim:.2f}) indicating comparable fraud modus operandi.",
                )
            )

    matches.sort(key=lambda m: (m.match_type != "exact_duplicate", -len(m.shared_indicators), -m.similarity_score))
    return DuplicateCheckResponse(
        target_complaint_id=target.complaint_id,
        total_related_complaints=len(matches),
        possible_duplicates_count=possible_dups,
        independent_supporting_reports=1 + independent_related,
        matches=matches[:25],
    )
