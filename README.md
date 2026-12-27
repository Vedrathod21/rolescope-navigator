# ROLESCOPE NAVIGATOR

**Cloud Dynasty** · Deployment-level EU AI Act Role + Risk Classification Engine

> Beyond Boundaries. Beyond Time.  
> Built on Vision. United by Purpose. Defined by Infinity.

---

## Problem

Organisations repeatedly re-litigate AI Act **role** classification (provider vs deployer vs distributor / importer) and **risk** classification (high-risk vs limited-risk vs minimal / prohibited) **per deployment**.  

The same underlying model can be:

- a **deployer + limited-risk** use when consumed via API for a chatbot, and  
- a **provider + high-risk** system when rebranded or substantially modified for credit scoring or recruitment.

This produces slow approvals, inconsistent governance, and expensive legal/engineering cycles.

## Solution

ROLESCOPE NAVIGATOR is a deterministic, auditable classification engine that:

1. Takes a structured **DeploymentContext** (facts about development, market placement, intended purpose, modifications, supply-chain position).
2. Applies the EU AI Act definitions and decision rules (Art. 3, Art. 5, Art. 6, Art. 25, Art. 50, Annex I, Annex III).
3. Emits a **ClassificationResult** containing:
   - Primary (and secondary) **role**
   - **Risk tier**
   - Full **decision log** (every rule fired, legal reference, observed fact, conclusion, confidence)
   - Recommendations and a clear flag when human legal review is required

The decision log is designed to be **defensible**: it can be attached to internal governance records, shared with counsel, or produced in an audit.

## Quick Start

```bash
# From the package root
pip install -r requirements.txt

# Run the demo (six realistic scenarios)
python examples/demo.py

# Run the test suite
python -m pytest tests/ -v
```

## Core API

```python
from rolescope import RoleScopeEngine, DeploymentContext

engine = RoleScopeEngine()

ctx = DeploymentContext(
    system_name="TalentRank Pro",
    organisation_name="HRVision GmbH",
    developed_by_org=True,
    places_on_market_under_own_name=True,
    used_for_recruitment_or_selection=True,
    performs_profiling_of_natural_persons=True,
)

result = engine.classify(ctx)

print(result.role.primary_role)          # provider
print(result.risk.risk_tier)             # high_risk
print(result.decision_log_markdown())    # full auditable log
print(result.to_json())                  # machine-readable
```

## Classification Coverage

| Dimension | Rules applied |
|-----------|---------------|
| **Role** | Art. 3(3) Provider · Art. 3(4) Deployer · Art. 3(5) Authorised Representative · Art. 3(6) Importer · Art. 3(7) Distributor · **Art. 25** role-upgrade triggers (rebrand, substantial modification, purpose change) |
| **Risk** | Art. 5 Prohibited · Art. 6(1) + Annex I product route · Art. 6(2) + Annex III (8 areas) · Art. 6(3) derogation + profiling override · Art. 50 transparency / limited risk · Minimal-risk default |
| **Gray zones surfaced** | Commissioned development without own-name placement · Fine-tuning / substantial modification · Purpose change · Missing significant-risk assessment for Art. 6(3) |

## Decision Log

Every classification produces a step-by-step log:

```
### Step N — `R-03`
- Legal reference: Art. 25
- Question: Do any Article 25 conditions apply that reclassify the operator as Provider?
- Observed fact: Puts own name or trademark on a high-risk AI system...
- Conclusion: Article 25 upgrade triggered. Organisation is treated as Provider...
- Confidence: high
```

This is the artefact you can defend.

## Package Layout

```
rolescope_navigator/
├── src/rolescope/
│   ├── __init__.py
│   ├── models.py      # DeploymentContext, ClassificationResult, DecisionLogEntry...
│   └── engine.py      # RoleScopeEngine
├── tests/
│   └── test_engine.py
├── examples/
│   ├── demo.py
│   └── output/        # generated sample log + JSON
├── docs/              # product documentation
├── requirements.txt
└── README.md
```

## Disclaimer

This software is a **decision-support tool**. It applies publicly available text of Regulation (EU) 2024/1689 to the facts you supply. It does **not** constitute legal advice. Final determinations for regulated activity must be confirmed by qualified legal counsel.

## Brand

**Cloud Dynasty**  
Eternal Luxury × Celestial Futurism × Architectural Minimalism × Digital Sovereignty  

*Royal in presence. Futuristic in execution. Eternal in identity.*

---

© Cloud Dynasty · ROLESCOPE NAVIGATOR v1.0.0
