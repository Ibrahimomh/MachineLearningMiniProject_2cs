"""Shared in-memory application state initialized on FastAPI startup."""

from __future__ import annotations

from typing import Optional

from app.services.data_loader import DrugScopeDataset, load_dataset
from app.services.discovery_service import DiscoveryService
from app.services.hypothesis_engine import HypothesisEngine


class AppState:
    dataset: Optional[DrugScopeDataset] = None
    engine: Optional[HypothesisEngine] = None
    discovery: Optional[DiscoveryService] = None

    def initialize(self) -> None:
        self.dataset = load_dataset()
        self.engine = HypothesisEngine(self.dataset)
        self.discovery = DiscoveryService()

    def get_dataset(self) -> DrugScopeDataset:
        if self.dataset is None:
            self.initialize()
        assert self.dataset is not None
        return self.dataset

    def get_engine(self) -> HypothesisEngine:
        if self.engine is None:
            self.initialize()
        assert self.engine is not None
        return self.engine

    def get_discovery(self) -> DiscoveryService:
        if self.discovery is None:
            self.initialize()
        assert self.discovery is not None
        return self.discovery


state = AppState()
