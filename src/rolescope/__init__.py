"""
ROLESCOPE NAVIGATOR
Cloud Dynasty · Deployment-level EU AI Act Role & Risk Classification Engine

Beyond Boundaries. Beyond Time.
"""

__version__ = "1.0.0"
__brand__ = "Cloud Dynasty"
__product__ = "ROLESCOPE NAVIGATOR"

from .models import (
    DeploymentContext,
    RoleClassification,
    RiskClassification,
    ClassificationResult,
    DecisionLogEntry,
)
from .engine import RoleScopeEngine

__all__ = [
    "DeploymentContext",
    "RoleClassification",
    "RiskClassification",
    "ClassificationResult",
    "DecisionLogEntry",
    "RoleScopeEngine",
]
