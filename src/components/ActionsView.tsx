import React, { useMemo, useState } from "react";
import { Plus, Trash2 } from "lucide-react";
import {
  type ComplianceTask,
  type SavedDeployment,
  type TaskPriority,
  type TaskStatus,
} from "../types.js";

interface ActionsViewProps {
  deployments: SavedDeployment[];
  tasks: ComplianceTask[];
  onGenerateTasksForDeployment: (dep: SavedDeployment) => void;
  onUpdateTask: (id: string, patch: Partial<ComplianceTask>) => void;
  onDeleteTask: (id: string) => void;
}

const PRIORITY_STYLES: Record<TaskPriority, string> = {
  critical: "text-red-700 font-semibold",
  high: "text-amber-700 font-semibold",
  medium: "text-blue-700 font-medium",
  low: "text-slate-500",
};

export function ActionsView({
  deployments,
  tasks,
  onGenerateTasksForDeployment,
  onUpdateTask,
  onDeleteTask,
}: ActionsViewProps) {
  const [selectedDepId, setSelectedDepId] = useState(deployments[0]?.id ?? "");
  const [statusFilter, setStatusFilter] = useState<string>("all");

  const filtered = useMemo(() => {
    if (statusFilter === "all") return tasks;
    return tasks.filter((t) => t.status === statusFilter);
  }, [tasks, statusFilter]);

  function handleGenerate() {
    const dep = deployments.find((d) => d.id === selectedDepId) ?? deployments[0];
    if (dep) onGenerateTasksForDeployment(dep);
  }

  return (
    <div className="space-y-6">
      <section className="bg-white border border-slate-200 rounded-lg p-5 flex flex-wrap items-end justify-between gap-4">
        <div>
          <h2 className="text-base font-semibold text-slate-900">
            Compliance Action Center
          </h2>
          <p className="text-xs text-slate-500 mt-0.5">
            Generate remediation checklists directly from deterministic EU AI Act
            classification results and track sign-off.
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <select
            value={selectedDepId}
            onChange={(e) => setSelectedDepId(e.target.value)}
            className="px-3 py-2 text-xs border border-slate-300 rounded-md bg-white max-w-xs"
          >
            {deployments.map((d) => (
              <option key={d.id} value={d.id}>
                {d.result.system_name || "Untitled"} ({d.result.risk.risk_tier})
              </option>
            ))}
          </select>
          <button
            type="button"
            disabled={deployments.length === 0}
            onClick={handleGenerate}
            className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-semibold text-white bg-slate-900 rounded-md hover:bg-slate-800 disabled:opacity-50 whitespace-nowrap"
          >
            <Plus className="w-3.5 h-3.5" aria-hidden="true" />
            Generate Tasks
          </button>
        </div>
      </section>

      <section className="bg-white border border-slate-200 rounded-lg overflow-hidden">
        <div className="px-5 py-3.5 border-b border-slate-200 flex flex-wrap items-center justify-between gap-3">
          <span className="text-sm font-semibold text-slate-900 tabular-nums">
            {filtered.length} Action Item(s)
          </span>
          <div className="inline-flex items-center gap-1 p-1 bg-slate-100 rounded-md">
            {(["all", "todo", "in_progress", "review", "done"] as const).map(
              (st) => (
                <button
                  key={st}
                  type="button"
                  onClick={() => setStatusFilter(st)}
                  className={`px-2.5 py-1 text-xs font-medium rounded whitespace-nowrap ${
                    statusFilter === st
                      ? "bg-white text-slate-900 shadow-xs"
                      : "text-slate-600 hover:text-slate-900"
                  }`}
                >
                  {st === "in_progress"
                    ? "In Progress"
                    : st.charAt(0).toUpperCase() + st.slice(1)}
                </button>
              )
            )}
          </div>
        </div>

        {filtered.length === 0 ? (
          <div className="p-10 text-center">
            <p className="text-sm font-medium text-slate-900">
              No compliance tasks in this view
            </p>
            <p className="text-xs text-slate-500 mt-1">
              Select a deployment above and click Generate Tasks to populate an
              article-linked action checklist.
            </p>
          </div>
        ) : (
          <div className="divide-y divide-slate-200">
            {filtered.map((task) => (
              <article key={task.id} className="p-4 space-y-2.5 hover:bg-slate-50">
                <div className="flex flex-wrap items-start justify-between gap-3">
                  <div className="min-w-0 flex-1">
                    <div className="flex flex-wrap items-baseline gap-2 text-xs">
                      <span className={PRIORITY_STYLES[task.priority]}>
                        {task.priority.toUpperCase()}
                      </span>
                      <span className="text-slate-400">·</span>
                      <span className="font-mono text-slate-600">
                        {task.article}
                      </span>
                      <span className="text-slate-400">·</span>
                      <span className="text-slate-500">
                        {task.deployment_name}
                      </span>
                    </div>
                    <h3 className="text-sm font-semibold text-slate-900 mt-1">
                      {task.title}
                    </h3>
                    <p className="text-xs text-slate-600 mt-0.5 leading-relaxed">
                      {task.description}
                    </p>
                  </div>

                  <div className="flex flex-wrap items-center gap-2 shrink-0">
                    <select
                      aria-label={`Status for ${task.title}`}
                      value={task.status}
                      onChange={(e) =>
                        onUpdateTask(task.id, {
                          status: e.target.value as TaskStatus,
                        })
                      }
                      className="px-2 py-1 text-xs border border-slate-300 rounded bg-white"
                    >
                      <option value="todo">To Do</option>
                      <option value="in_progress">In Progress</option>
                      <option value="review">In Review</option>
                      <option value="done">Completed</option>
                    </select>
                    <button
                      type="button"
                      aria-label={`Delete task ${task.title}`}
                      onClick={() => onDeleteTask(task.id)}
                      className="text-slate-400 hover:text-red-700 p-1"
                    >
                      <Trash2 className="w-3.5 h-3.5" aria-hidden="true" />
                    </button>
                  </div>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5 pt-1">
                  <input
                    type="text"
                    value={task.assignee}
                    onChange={(e) =>
                      onUpdateTask(task.id, { assignee: e.target.value })
                    }
                    placeholder="Assignee"
                    className="px-2.5 py-1.5 text-xs border border-slate-200 rounded bg-white"
                  />
                  <input
                    type="date"
                    value={task.due_date}
                    onChange={(e) =>
                      onUpdateTask(task.id, { due_date: e.target.value })
                    }
                    className="px-2.5 py-1.5 text-xs font-mono border border-slate-200 rounded bg-white"
                  />
                  <input
                    type="text"
                    value={task.reviewer_comment}
                    onChange={(e) =>
                      onUpdateTask(task.id, {
                        reviewer_comment: e.target.value,
                      })
                    }
                    placeholder="Reviewer comment / sign-off note"
                    className="px-2.5 py-1.5 text-xs border border-slate-200 rounded bg-white"
                  />
                </div>
              </article>
            ))}
          </div>
        )}
      </section>
    </div>
  );
}
