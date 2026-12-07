"""SQLite persistence for lab reviews, RDKit 3D conformers, and AlphaFold lookups."""

from __future__ import annotations

import json
import sqlite3
from contextlib import contextmanager
from datetime import datetime, timezone
from typing import Any, Iterator, Optional

from app.config import SQLITE_DB_PATH
from app.models.schemas import DecisionType, ReviewRecord, ReviewStatus


def init_db() -> None:
    """Create SQLite tables if they do not already exist."""
    with get_conn() as conn:
        conn.executescript(
            """
            CREATE TABLE IF NOT EXISTS hypothesis_reviews (
                id INTEGER PRIMARY KEY AUTOINCREMENT,
                hypothesis_id TEXT NOT NULL,
                decision TEXT NOT NULL CHECK(decision IN ('validate', 'reject', 'needs_experiment')),
                reviewer_name TEXT NOT NULL,
                reviewer_role TEXT NOT NULL,
                comment TEXT NOT NULL DEFAULT '',
                created_at TEXT NOT NULL
            );

            CREATE INDEX IF NOT EXISTS idx_reviews_hypothesis
                ON hypothesis_reviews (hypothesis_id, created_at DESC);

            CREATE TABLE IF NOT EXISTS conformer_cache (
                molecule_chembl_id TEXT PRIMARY KEY,
                smiles TEXT NOT NULL,
                sdf_block TEXT NOT NULL,
                created_at TEXT NOT NULL
            );

            CREATE TABLE IF NOT EXISTS alphafold_cache (
                target_chembl_id TEXT PRIMARY KEY,
                payload_json TEXT NOT NULL,
                created_at TEXT NOT NULL
            );
            """
        )


@contextmanager
def get_conn() -> Iterator[sqlite3.Connection]:
    conn = sqlite3.connect(SQLITE_DB_PATH, check_same_thread=False)
    conn.row_factory = sqlite3.Row
    try:
        yield conn
        conn.commit()
    finally:
        conn.close()


def add_review(
    hypothesis_id: str,
    decision: DecisionType,
    reviewer_name: str,
    reviewer_role: str,
    comment: str,
) -> ReviewRecord:
    now_iso = datetime.now(timezone.utc).isoformat()
    with get_conn() as conn:
        cur = conn.execute(
            """
            INSERT INTO hypothesis_reviews
                (hypothesis_id, decision, reviewer_name, reviewer_role, comment, created_at)
            VALUES (?, ?, ?, ?, ?, ?)
            """,
            (hypothesis_id, decision, reviewer_name.strip(), reviewer_role.strip(), comment.strip(), now_iso),
        )
        review_id = int(cur.lastrowid)
    return ReviewRecord(
        id=review_id,
        hypothesis_id=hypothesis_id,
        decision=decision,
        reviewer_name=reviewer_name.strip(),
        reviewer_role=reviewer_role.strip(),
        comment=comment.strip(),
        created_at=datetime.fromisoformat(now_iso),
    )


def get_reviews_for_hypothesis(hypothesis_id: str) -> list[ReviewRecord]:
    with get_conn() as conn:
        rows = conn.execute(
            """
            SELECT id, hypothesis_id, decision, reviewer_name, reviewer_role, comment, created_at
            FROM hypothesis_reviews
            WHERE hypothesis_id = ?
            ORDER BY id DESC
            """,
            (hypothesis_id,),
        ).fetchall()
    return [
        ReviewRecord(
            id=row["id"],
            hypothesis_id=row["hypothesis_id"],
            decision=row["decision"],
            reviewer_name=row["reviewer_name"],
            reviewer_role=row["reviewer_role"],
            comment=row["comment"],
            created_at=datetime.fromisoformat(row["created_at"]),
        )
        for row in rows
    ]


def get_latest_review_summary_map() -> dict[str, tuple[ReviewStatus, int, Optional[str]]]:
    """Return mapping of hypothesis_id -> (latest_status, review_count, latest_reviewer)."""
    with get_conn() as conn:
        rows = conn.execute(
            """
            SELECT
                r.hypothesis_id,
                r.decision,
                r.reviewer_name,
                counts.cnt
            FROM hypothesis_reviews r
            INNER JOIN (
                SELECT hypothesis_id, MAX(id) AS max_id, COUNT(*) AS cnt
                FROM hypothesis_reviews
                GROUP BY hypothesis_id
            ) counts
                ON r.id = counts.max_id
            """
        ).fetchall()
    return {
        row["hypothesis_id"]: (row["decision"], int(row["cnt"]), row["reviewer_name"])
        for row in rows
    }


def get_cached_conformer(molecule_chembl_id: str, smiles: str) -> Optional[str]:
    with get_conn() as conn:
        row = conn.execute(
            "SELECT sdf_block FROM conformer_cache WHERE molecule_chembl_id = ? AND smiles = ?",
            (molecule_chembl_id, smiles),
        ).fetchone()
    return row["sdf_block"] if row else None


def save_cached_conformer(molecule_chembl_id: str, smiles: str, sdf_block: str) -> None:
    now_iso = datetime.now(timezone.utc).isoformat()
    with get_conn() as conn:
        conn.execute(
            """
            INSERT OR REPLACE INTO conformer_cache (molecule_chembl_id, smiles, sdf_block, created_at)
            VALUES (?, ?, ?, ?)
            """,
            (molecule_chembl_id, smiles, sdf_block, now_iso),
        )


def get_cached_alphafold(target_chembl_id: str) -> Optional[dict[str, Any]]:
    with get_conn() as conn:
        row = conn.execute(
            "SELECT payload_json FROM alphafold_cache WHERE target_chembl_id = ?",
            (target_chembl_id,),
        ).fetchone()
    if not row:
        return None
    return json.loads(row["payload_json"])


def save_cached_alphafold(target_chembl_id: str, payload: dict[str, Any]) -> None:
    now_iso = datetime.now(timezone.utc).isoformat()
    with get_conn() as conn:
        conn.execute(
            """
            INSERT OR REPLACE INTO alphafold_cache (target_chembl_id, payload_json, created_at)
            VALUES (?, ?, ?)
            """,
            (target_chembl_id, json.dumps(payload), now_iso),
        )
