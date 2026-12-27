import React, { useMemo, useState } from "react";
import { ArrowLeft, ArrowRight, Save } from "lucide-react";
import {
  type BooleanFieldKey,
  DEFAULT_CONTEXT,
  type DeploymentContext,
} from "../types.js";

const DRAFT_KEY = "rolescope_assessment_wizard_draft_v1";

interface WizardQuestion {
  key: BooleanFieldKey;
  label: string;
  hint: string;
  showIf?: (ctx: Partial<DeploymentContext>) => boolean;
}

interface WizardStep {
  title: string;
  description: string;
  questions?: WizardQuestion[];
}

const STEPS: WizardStep[] = [
  {
    title: "1. Deployment Identity",
    description:
      "Identify the specific deployment and underlying model family so future re-assessments remain traceable.",
  },
  {
    title: "2. Operator Role & Supply Chain",
    description:
      "Determine whether your organisation acts as Provider, Deployer, Importer, Distributor, or Authorised Representative. Mark Unknown if unconfirmed — unknown facts are never assumed False.",
    questions: [
      {
        key: "personal_non_professional_use",
        label: "Is this strictly personal, non-professional use?",
        hint: "Art. 3(4) excludes personal non-professional activities.",
      },
      {
        key: "developed_by_org",
        label: "Did your organisation develop this AI system in-house?",
        hint: "Triggers Art. 3(3) Provider test when combined with own-name placement.",
        showIf: (c) => !c.personal_non_professional_use,
      },
      {
        key: "commissioned_development",
        label: "Did you commission a third party to develop this system?",
        hint: "Art. 3(3) 'has it developed' wording — gray zone if not placed under own name.",
        showIf: (c) => !c.personal_non_professional_use,
      },
      {
        key: "places_on_market_under_own_name",
        label: "Do you place it on the EU market under your own name or trademark?",
        hint: "Decisive element for Provider classification.",
        showIf: (c) => !c.personal_non_professional_use,
      },
      {
        key: "puts_into_service_under_own_name",
        label: "Do you put it into service for direct use under your own name?",
        hint: "First supply for own use in the Union.",
        showIf: (c) => !c.personal_non_professional_use,
      },
      {
        key: "uses_under_own_authority",
        label: "Do you use this AI system under your own operational authority?",
        hint: "Standard Deployer indicator under Art. 3(4).",
        showIf: (c) => !c.personal_non_professional_use,
      },
      {
        key: "org_established_in_eu",
        label: "Is your organisation established in the EU?",
        hint: "Determines Importer and Authorised Representative applicability.",
      },
      {
        key: "provider_established_outside_eu",
        label: "Is the upstream provider established outside the EU?",
        hint: "Relevant when importing or distributing third-country systems.",
      },
      {
        key: "makes_available_on_eu_market",
        label: "Do you make the system available on the EU market?",
        hint: "Supply for distribution or use on the Union market.",
      },
      {
        key: "is_reseller_or_marketplace",
        label: "Do you act as a reseller, distributor, or marketplace?",
        hint: "Evaluates Art. 3(7) Distributor classification.",
        showIf: (c) => Boolean(c.makes_available_on_eu_market),
      },
    ],
  },
  {
    title: "3. Article 25 Upgrades & Gray Zones",
    description:
      "Even when consuming a third-party model, rebranding, fine-tuning, or changing intended purpose can upgrade your role to Provider.",
    questions: [
      {
        key: "puts_own_name_or_trademark_on_system",
        label: "Do you put your own name or trademark on the system?",
        hint: "Triggers Art. 25(1)(a) role upgrade.",
      },
      {
        key: "makes_substantial_modification",
        label: "Do you fine-tune or make a substantial modification?",
        hint: "Triggers Art. 25(1)(b) when high-risk.",
      },
      {
        key: "changes_intended_purpose",
        label: "Do you change the upstream provider's intended purpose?",
        hint: "Triggers Art. 25(1)(c) when system becomes high-risk.",
      },
      {
        key: "system_remains_or_becomes_high_risk_after_change",
        label: "Does the system remain or become high-risk after the change?",
        hint: "Confirm with Annex I / Annex III screening.",
        showIf: (c) =>
          Boolean(
            c.makes_substantial_modification || c.changes_intended_purpose
          ),
      },
    ],
  },
  {
    title: "4. Risk, Annex III, Derogations & Prohibitions",
    description:
      "Evaluate Article 5 prohibitions, Annex I/III high-risk triggers, Article 6(3) exemptions, and Article 50 transparency obligations.",
    questions: [
      {
        key: "social_scoring",
        label: "Does the system perform social scoring of natural persons?",
        hint: "Prohibited practice under Art. 5.",
      },
      {
        key: "emotion_recognition_workplace_or_education",
        label: "Emotion recognition in workplace or educational institutions?",
        hint: "Prohibited practice under Art. 5 subject to narrow exceptions.",
      },
      {
        key: "used_for_recruitment_or_selection",
        label: "Used for recruitment, CV screening, or candidate selection?",
        hint: "Annex III area 4 (Employment).",
      },
      {
        key: "used_for_worker_management_or_evaluation",
        label: "Used for worker management or performance evaluation?",
        hint: "Annex III area 4 (Employment).",
      },
      {
        key: "used_for_credit_scoring_or_creditworthiness",
        label: "Used for credit scoring or creditworthiness evaluation?",
        hint: "Annex III area 5 (Essential Services).",
      },
      {
        key: "used_for_access_to_education",
        label: "Used for education admission or learning evaluation?",
        hint: "Annex III area 3 (Education).",
      },
      {
        key: "is_safety_component_of_product",
        label: "Is it a safety component of a regulated product?",
        hint: "Starts Annex I product-safety screening (Art. 6(1)).",
      },
      {
        key: "product_under_annex_i_legislation",
        label: "Is the product covered by Annex I EU harmonisation law?",
        hint: "Required together with third-party conformity assessment.",
        showIf: (c) => Boolean(c.is_safety_component_of_product),
      },
      {
        key: "product_requires_third_party_conformity",
        label: "Does that product require third-party conformity assessment?",
        hint: "Completes cumulative Art. 6(1) Annex I high-risk route.",
        showIf: (c) => Boolean(c.is_safety_component_of_product),
      },
      {
        key: "performs_profiling_of_natural_persons",
        label: "Does the system perform profiling of natural persons?",
        hint: "Blocks any Art. 6(3) exit from Annex III high-risk.",
      },
      {
        key: "performs_narrow_procedural_task",
        label: "Does it only perform a narrow procedural task?",
        hint: "Art. 6(3)(a) potential derogation condition.",
        showIf: (c) => !c.performs_profiling_of_natural_persons,
      },
      {
        key: "interacts_directly_with_natural_persons",
        label: "Does it interact directly with natural persons (e.g. chatbot)?",
        hint: "Triggers Art. 50 transparency obligations.",
      },
      {
        key: "generates_or_manipulates_content",
        label: "Does it generate or manipulate text, audio, image, or video?",
        hint: "Triggers Art. 50 synthetic content marking.",
      },
    ],
  },
  {
    title: "5. Review & Run Classification",
    description:
      "Confirm completeness, any facts explicitly marked Unknown, and generate your auditable decision log.",
  },
];

interface WizardViewProps {
  onComplete: (context: Partial<DeploymentContext>) => void;
  onNotify: (msg: string) => void;
}

export function WizardView({ onComplete, onNotify }: WizardViewProps) {
  const [step, setStep] = useState(0);
  const [draft, setDraft] = useState<Partial<DeploymentContext>>(() => {
    try {
      const saved = window.localStorage.getItem(DRAFT_KEY);
      if (saved) return { ...DEFAULT_CONTEXT, ...JSON.parse(saved) };
    } catch {
      // ignore corrupted draft
    }
    return { ...DEFAULT_CONTEXT };
  });

  const unknownSet = useMemo(
    () => new Set(draft.unknown_fields ?? []),
    [draft.unknown_fields]
  );

  const completeness = useMemo(() => {
    let filled = 0;
    let total = 4;
    if ((draft.system_name ?? "").trim()) filled += 1;
    if ((draft.organisation_name ?? "").trim()) filled += 1;
    if ((draft.model_family ?? "").trim()) filled += 1;
    if ((draft.intended_purpose ?? "").trim()) filled += 1;
    if (draft.poses_significant_risk_of_harm !== null) filled += 1;
    total += 1;
    return Math.round((filled / total) * 100);
  }, [draft]);

  function setTriState(key: BooleanFieldKey, mode: "yes" | "no" | "unknown") {
    const nextUnknown = new Set(draft.unknown_fields ?? []);
    if (mode === "unknown") {
      nextUnknown.add(key);
      setDraft({
        ...draft,
        [key]: false,
        unknown_fields: Array.from(nextUnknown),
      });
    } else {
      nextUnknown.delete(key);
      setDraft({
        ...draft,
        [key]: mode === "yes",
        unknown_fields: Array.from(nextUnknown),
      });
    }
  }

  function saveDraft() {
    try {
      window.localStorage.setItem(DRAFT_KEY, JSON.stringify(draft));
      onNotify("Assessment draft saved locally.");
    } catch {
      onNotify("Unable to save draft.");
    }
  }

  const current = STEPS[step];

  return (
    <div className="max-w-4xl mx-auto space-y-6">
      <section className="bg-white border border-slate-200 rounded-lg p-6 space-y-5">
        <div className="flex flex-wrap items-center justify-between gap-3 pb-4 border-b border-slate-200">
          <div>
            <p className="text-xs text-slate-500">
              Guided Assessment Wizard · Step {step + 1} of {STEPS.length}
            </p>
            <h1 className="text-xl font-semibold text-slate-900 mt-0.5">
              {current.title}
            </h1>
          </div>
          <div className="flex items-center gap-4">
            <div className="text-right">
              <p className="text-[11px] text-slate-500">Core Completeness</p>
              <p className="text-sm font-mono font-semibold tabular-nums text-slate-900">
                {completeness}%
              </p>
            </div>
            <button
              type="button"
              onClick={saveDraft}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium text-slate-700 border border-slate-200 rounded-md hover:bg-slate-50 whitespace-nowrap"
            >
              <Save className="w-3.5 h-3.5" aria-hidden="true" />
              Save Draft
            </button>
          </div>
        </div>

        {/* Step progress strip */}
        <div className="grid grid-cols-5 gap-1.5">
          {STEPS.map((s, idx) => (
            <button
              key={s.title}
              type="button"
              onClick={() => setStep(idx)}
              className={`h-2 rounded-sm transition-colors ${
                idx <= step ? "bg-slate-900" : "bg-slate-200"
              }`}
              aria-label={`Go to ${s.title}`}
            />
          ))}
        </div>

        <p className="text-sm text-slate-600 leading-relaxed">
          {current.description}
        </p>

        {/* Step 1: Identity */}
        {step === 0 && (
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <label className="block">
              <span className="text-xs font-medium text-slate-700">
                Deployment / System Name *
              </span>
              <input
                type="text"
                value={draft.system_name ?? ""}
                onChange={(e) =>
                  setDraft({ ...draft, system_name: e.target.value })
                }
                placeholder="e.g. CandidateScreener EU"
                className="mt-1 w-full px-3 py-2 text-sm border border-slate-300 rounded-md"
              />
            </label>
            <label className="block">
              <span className="text-xs font-medium text-slate-700">
                Organisation Name *
              </span>
              <input
                type="text"
                value={draft.organisation_name ?? ""}
                onChange={(e) =>
                  setDraft({ ...draft, organisation_name: e.target.value })
                }
                placeholder="e.g. Acme GmbH"
                className="mt-1 w-full px-3 py-2 text-sm border border-slate-300 rounded-md"
              />
            </label>
            <label className="block">
              <span className="text-xs font-medium text-slate-700">
                Underlying Model Family *
              </span>
              <input
                type="text"
                value={draft.model_family ?? ""}
                onChange={(e) =>
                  setDraft({ ...draft, model_family: e.target.value })
                }
                placeholder="e.g. Foundation Model X"
                className="mt-1 w-full px-3 py-2 text-sm border border-slate-300 rounded-md"
              />
            </label>
            <label className="block">
              <span className="text-xs font-medium text-slate-700">
                Use Sector
              </span>
              <input
                type="text"
                value={draft.use_sector ?? ""}
                onChange={(e) =>
                  setDraft({ ...draft, use_sector: e.target.value })
                }
                placeholder="e.g. Employment & HR"
                className="mt-1 w-full px-3 py-2 text-sm border border-slate-300 rounded-md"
              />
            </label>
            <label className="block sm:col-span-2">
              <span className="text-xs font-medium text-slate-700">
                Intended Purpose *
              </span>
              <textarea
                rows={2}
                value={draft.intended_purpose ?? ""}
                onChange={(e) =>
                  setDraft({ ...draft, intended_purpose: e.target.value })
                }
                placeholder="Describe precisely what decisions or outputs this deployment generates"
                className="mt-1 w-full px-3 py-2 text-sm border border-slate-300 rounded-md"
              />
            </label>
          </div>
        )}

        {/* Steps 2-4: Branching Tri-state Questions */}
        {current.questions && (
          <div className="divide-y divide-slate-200 border-t border-b border-slate-200">
            {current.questions
              .filter((q) => (q.showIf ? q.showIf(draft) : true))
              .map((q) => {
                const state = unknownSet.has(q.key)
                  ? "unknown"
                  : draft[q.key]
                  ? "yes"
                  : "no";
                return (
                  <div
                    key={q.key}
                    className="py-3.5 flex flex-wrap items-center justify-between gap-4"
                  >
                    <div className="min-w-0 flex-1">
                      <p className="text-sm font-medium text-slate-900">
                        {q.label}
                      </p>
                      <p className="text-xs text-slate-500 mt-0.5">{q.hint}</p>
                    </div>
                    <div className="inline-flex items-center gap-1 p-1 bg-slate-100 rounded-md shrink-0">
                      {(["yes", "no", "unknown"] as const).map((opt) => (
                        <button
                          key={opt}
                          type="button"
                          onClick={() => setTriState(q.key, opt)}
                          className={`px-3 py-1 text-xs font-medium rounded capitalize transition-colors ${
                            state === opt
                              ? opt === "unknown"
                                ? "bg-amber-700 text-white"
                                : "bg-slate-900 text-white"
                              : "text-slate-600 hover:text-slate-900"
                          }`}
                        >
                          {opt}
                        </button>
                      ))}
                    </div>
                  </div>
                );
              })}

            {step === 3 && (
              <div className="py-3.5 flex flex-wrap items-center justify-between gap-4">
                <div className="flex-1 min-w-0">
                  <p className="text-sm font-medium text-slate-900">
                    Significant risk of harm assessment (Art. 6(3))
                  </p>
                  <p className="text-xs text-slate-500 mt-0.5">
                    Required before any narrow-task derogation can be confirmed.
                  </p>
                </div>
                <select
                  value={
                    draft.poses_significant_risk_of_harm === null ||
                    draft.poses_significant_risk_of_harm === undefined
                      ? "unknown"
                      : String(draft.poses_significant_risk_of_harm)
                  }
                  onChange={(e) =>
                    setDraft({
                      ...draft,
                      poses_significant_risk_of_harm:
                        e.target.value === "unknown"
                          ? null
                          : e.target.value === "true",
                    })
                  }
                  className="px-3 py-1.5 text-xs border border-slate-300 rounded-md bg-white"
                >
                  <option value="unknown">Not assessed (Unknown)</option>
                  <option value="false">No significant risk</option>
                  <option value="true">Significant risk indicated</option>
                </select>
              </div>
            )}
          </div>
        )}

        {/* Step 5: Review */}
        {step === 4 && (
          <div className="space-y-4">
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-sm border border-slate-200 rounded-md p-4 bg-slate-50">
              <div>
                <span className="text-xs text-slate-500 block">System</span>
                <span className="font-semibold text-slate-900">
                  {draft.system_name || "Untitled deployment"}
                </span>
              </div>
              <div>
                <span className="text-xs text-slate-500 block">
                  Organisation
                </span>
                <span className="font-semibold text-slate-900">
                  {draft.organisation_name || "Not specified"}
                </span>
              </div>
              <div>
                <span className="text-xs text-slate-500 block">
                  Model Family
                </span>
                <span className="font-medium text-slate-900">
                  {draft.model_family || "Not specified"}
                </span>
              </div>
              <div>
                <span className="text-xs text-slate-500 block">
                  Facts Marked Unknown
                </span>
                <span
                  className={`font-mono font-semibold ${
                    unknownSet.size > 0 ? "text-amber-700" : "text-emerald-700"
                  }`}
                >
                  {unknownSet.size}
                </span>
              </div>
            </div>
            {unknownSet.size > 0 && (
              <div className="border border-amber-200 bg-amber-50/60 rounded-md p-3.5 text-xs text-slate-800">
                The engine will flag{" "}
                <strong className="font-mono">{unknownSet.size}</strong>{" "}
                explicitly unknown field(s) as missing facts and escalate for
                human legal review rather than assuming them False.
              </div>
            )}
            <label className="block">
              <span className="text-xs font-medium text-slate-700">
                Assessment Notes & Assumptions
              </span>
              <textarea
                rows={3}
                value={draft.notes ?? ""}
                onChange={(e) => setDraft({ ...draft, notes: e.target.value })}
                placeholder="Document vendor contracts, evaluation status, or open questions for counsel"
                className="mt-1 w-full px-3 py-2 text-sm border border-slate-300 rounded-md"
              />
            </label>
          </div>
        )}

        {/* Navigation footer */}
        <div className="flex items-center justify-between pt-4 border-t border-slate-200">
          <button
            type="button"
            disabled={step === 0}
            onClick={() => setStep((s) => Math.max(0, s - 1))}
            className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-medium text-slate-700 border border-slate-200 rounded-md hover:bg-slate-50 disabled:opacity-40"
          >
            <ArrowLeft className="w-3.5 h-3.5" aria-hidden="true" />
            Previous
          </button>

          {step < STEPS.length - 1 ? (
            <button
              type="button"
              onClick={() => setStep((s) => Math.min(STEPS.length - 1, s + 1))}
              className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-semibold text-white bg-slate-900 rounded-md hover:bg-slate-800"
            >
              Next Step
              <ArrowRight className="w-3.5 h-3.5" aria-hidden="true" />
            </button>
          ) : (
            <button
              type="button"
              onClick={() => onComplete(draft)}
              className="px-5 py-2 text-xs font-semibold text-white bg-slate-900 rounded-md hover:bg-slate-800"
            >
              Generate Classification & Decision Log
            </button>
          )}
        </div>
      </section>
    </div>
  );
}
