"""Laboratory review decision & comment endpoints (SQLite-backed)."""

from __future__ import annotations

from fastapi import APIRouter, HTTPException

from app.models.database import add_review, get_reviews_for_hypothesis
from app.models.schemas import ReviewCreateRequest, ReviewRecord
from app.state import state

router = APIRouter(prefix="/api/hypotheses", tags=["reviews"])


@router.get("/{hypothesis_id}/reviews", response_model=list[ReviewRecord])
def list_hypothesis_reviews(hypothesis_id: str) -> list[ReviewRecord]:
    engine = state.get_engine()
    if hypothesis_id not in engine.hypotheses:
        raise HTTPException(status_code=404, detail=f"Hypothesis '{hypothesis_id}' not found.")
    return get_reviews_for_hypothesis(hypothesis_id)


@router.post("/{hypothesis_id}/reviews", response_model=ReviewRecord, status_code=201)
def create_hypothesis_review(hypothesis_id: str, payload: ReviewCreateRequest) -> ReviewRecord:
    engine = state.get_engine()
    if hypothesis_id not in engine.hypotheses:
        raise HTTPException(status_code=404, detail=f"Hypothesis '{hypothesis_id}' not found.")
    return add_review(
        hypothesis_id=hypothesis_id,
        decision=payload.decision,
        reviewer_name=payload.reviewer_name,
        reviewer_role=payload.reviewer_role,
        comment=payload.comment,
    )
