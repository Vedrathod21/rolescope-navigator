import React from "react";
import { ArrowRight } from "lucide-react";
import { type DemoScenario, GRAY_ZONE_PLAYBOOK } from "../types.js";

interface PlaybookViewProps {
  scenarios: DemoScenario[];
  onLoadScenario: (scenario: DemoScenario) => void;
  onRunComparisonPair: (scenarioAId: string, scenarioBId: string) => void;
}

export function PlaybookView({
  scenarios,
  onLoadScenario,
  onRunComparisonPair,
}: PlaybookViewProps) {
  return (
    <div className="space-y-6">
      <section className="bg-white border border-slate-200 rounded-lg p-6">
        <h2 className="text-lg font-semibold text-slate-900">
          Practitioner Gray-Zone Playbook
        </h2>
        <p className="text-sm text-slate-600 mt-1 max-w-3xl leading-relaxed">
          Most internal re-litigation happens at the boundaries between API
          consumption, rebranding, fine-tuning, and Article 6(3) exemptions.
          Open any pattern directly in the classifier to generate an auditable
          record for legal counsel.
        </p>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-4 mt-6">
          {GRAY_ZONE_PLAYBOOK.map((item) => {
            const linkedScenario = scenarios.find(
              (s) => s.id === item.scenarioId
            );
            return (
              <article
                key={item.id}
                className="border border-slate-200 rounded-md p-5 flex flex-col justify-between gap-4"
              >
                <div className="space-y-2">
                  <div className="flex flex-wrap items-baseline justify-between gap-2 text-xs">
                    <span className="font-mono text-slate-500">
                      {item.article}
                    </span>
                    <span className="text-slate-700 font-medium">
                      {item.riskSummary}
                    </span>
                  </div>
                  <h3 className="text-base font-semibold text-slate-900">
                    {item.title}
                  </h3>
                  <p className="text-sm text-slate-600 leading-relaxed">
                    {item.explanation}
                  </p>
                  <p className="text-xs text-slate-500 pt-1">
                    <span className="font-semibold text-slate-700">
                      Evidence to retain:
                    </span>{" "}
                    {item.evidenceToKeep}
                  </p>
                </div>

                <div className="flex flex-wrap items-center gap-3 pt-2 border-t border-slate-100">
                  {linkedScenario && (
                    <button
                      type="button"
                      onClick={() => onLoadScenario(linkedScenario)}
                      className="inline-flex items-center gap-1.5 text-xs font-semibold text-slate-900 hover:underline underline-offset-4 whitespace-nowrap"
                    >
                      Open in Classifier
                      <ArrowRight className="w-3.5 h-3.5" aria-hidden="true" />
                    </button>
                  )}
                  {item.comparePair && (
                    <button
                      type="button"
                      onClick={() =>
                        onRunComparisonPair(
                          item.comparePair![0],
                          item.comparePair![1]
                        )
                      }
                      className="inline-flex items-center gap-1.5 text-xs font-medium text-slate-600 hover:text-slate-900 underline underline-offset-4 whitespace-nowrap"
                    >
                      Compare Same Model
                    </button>
                  )}
                </div>
              </article>
            );
          })}
        </div>
      </section>

      <section className="bg-white border border-slate-200 rounded-lg p-6">
        <h3 className="text-base font-semibold text-slate-900 mb-3">
          Rule Coverage Matrix
        </h3>
        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse text-sm">
            <thead>
              <tr className="border-b border-slate-200 bg-slate-50 text-xs font-semibold text-slate-600">
                <th className="py-2.5 px-4 whitespace-nowrap">Dimension</th>
                <th className="py-2.5 px-4 whitespace-nowrap">Rule IDs</th>
                <th className="py-2.5 px-4">EU AI Act Coverage</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-200 text-xs">
              <tr>
                <td className="py-3 px-4 font-medium text-slate-900 whitespace-nowrap">
                  Operator Roles
                </td>
                <td className="py-3 px-4 font-mono text-slate-600 whitespace-nowrap">
                  R-01 – R-08
                </td>
                <td className="py-3 px-4 text-slate-700">
                  Personal exclusion (Art. 3(4)), Provider (Art. 3(3)), Importer
                  (Art. 3(6)), Distributor (Art. 3(7)), Authorised
                  Representative (Art. 3(5)), Deployer default (Art. 3(4))
                </td>
              </tr>
              <tr>
                <td className="py-3 px-4 font-medium text-slate-900 whitespace-nowrap">
                  Role Upgrades & Gray Zones
                </td>
                <td className="py-3 px-4 font-mono text-slate-600 whitespace-nowrap">
                  R-03 · R-G1
                </td>
                <td className="py-3 px-4 text-slate-700">
                  Rebranding (Art. 25(1)(a)), substantial modification /
                  fine-tuning (Art. 25(1)(b)), intended-purpose shift (Art.
                  25(1)(c)), commissioned development without own-name placement
                </td>
              </tr>
              <tr>
                <td className="py-3 px-4 font-medium text-slate-900 whitespace-nowrap">
                  Risk Classification
                </td>
                <td className="py-3 px-4 font-mono text-slate-600 whitespace-nowrap">
                  K-01 – K-07
                </td>
                <td className="py-3 px-4 text-slate-700">
                  Prohibited practices (Art. 5), Annex I product safety (Art.
                  6(1)), Annex III eight high-risk areas (Art. 6(2)), Art. 6(3)
                  derogation with profiling override, transparency (Art. 50),
                  minimal-risk default
                </td>
              </tr>
            </tbody>
          </table>
        </div>
      </section>
    </div>
  );
}
