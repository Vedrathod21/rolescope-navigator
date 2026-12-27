import React, { useEffect, useState } from "react";
import {
  Activity,
  BookOpen,
  Building2,
  CheckSquare,
  ClipboardList,
  FileBarChart2,
  FileCheck2,
  GitCompare,
  History,
  LayoutDashboard,
  ListChecks,
  Lock,
  Menu,
  Network,
  Plus,
  Scale,
  Search,
  Settings,
  ShieldCheck,
  X,
} from "lucide-react";
import { ActionsView } from "./components/ActionsView.js";
import { AuditView } from "./components/AuditView.js";
import { AuthModal, type AuthUserInfo } from "./components/AuthModal.js";
import { ClassifierView } from "./components/ClassifierView.js";
import { CompareView } from "./components/CompareView.js";
import { DashboardView } from "./components/DashboardView.js";
import { DynastyEmblem } from "./components/DynastyEmblem.js";
import { EvidenceView } from "./components/EvidenceView.js";
import { GlobalSearchModal } from "./components/GlobalSearchModal.js";
import { KnowledgeGraphView } from "./components/KnowledgeGraphView.js";
import { LegalView } from "./components/LegalView.js";
import { OrganisationView } from "./components/OrganisationView.js";
import { PlaybookView } from "./components/PlaybookView.js";
import { RegistryView } from "./components/RegistryView.js";
import { ReportsView } from "./components/ReportsView.js";
import { RiskIntelligenceView } from "./components/RiskIntelligenceView.js";
import { ScenarioLabView } from "./components/ScenarioLabView.js";
import { SettingsView } from "./components/SettingsView.js";
import { WizardView } from "./components/WizardView.js";
import {
  type ClassificationResult,
  type ComplianceTask,
  DEFAULT_CONTEXT,
  DEFAULT_SETTINGS,
  type DemoScenario,
  type DeploymentContext,
  type EvidenceItem,
  type EvidenceStatus,
  type OrganisationProfile,
  type SavedDeployment,
  type SystemSettings,
  type WorkspaceMember,
  type WorkspaceRole,
} from "./types.js";

type NavTab =
  | "dashboard"
  | "wizard"
  | "classify"
  | "compare"
  | "risk"
  | "scenarios"
  | "graph"
  | "evidence"
  | "actions"
  | "legal"
  | "reports"
  | "audit"
  | "registry"
  | "playbook"
  | "organisations"
  | "rbac"
  | "settings";

const STORAGE_REGISTRY = "rolescope_navigator_registry_v2";
const STORAGE_EVIDENCE = "rolescope_navigator_evidence_v2";
const STORAGE_TASKS = "rolescope_navigator_tasks_v2";
const STORAGE_ORGS = "rolescope_navigator_orgs_v1";
const STORAGE_MEMBERS = "rolescope_navigator_members_v1";
const STORAGE_SETTINGS = "rolescope_navigator_settings_v1";

interface NavGroup {
  label: string;
  items: Array<{
    id: NavTab;
    label: string;
    breadcrumb: string;
    icon: React.ComponentType<{ className?: string }>;
  }>;
}

const NAV_GROUPS: NavGroup[] = [
  {
    label: "Overview",
    items: [
      {
        id: "dashboard",
        label: "Dashboard",
        breadcrumb: "Overview / Executive Dashboard",
        icon: LayoutDashboard,
      },
      {
        id: "risk",
        label: "Risk Intelligence",
        breadcrumb: "Overview / Risk Intelligence",
        icon: Activity,
      },
      {
        id: "scenarios",
        label: "Stress Lab",
        breadcrumb: "Overview / 6-Scenario Stress & Simulation Lab",
        icon: Activity,
      },
    ],
  },
  {
    label: "Assess",
    items: [
      {
        id: "wizard",
        label: "Assessment Wizard",
        breadcrumb: "Assessment / Guided Wizard",
        icon: ListChecks,
      },
      {
        id: "classify",
        label: "Classifier",
        breadcrumb: "Assessment / Expert Classifier",
        icon: Scale,
      },
      {
        id: "compare",
        label: "Compare",
        breadcrumb: "Assessment / Model Comparison",
        icon: GitCompare,
      },
    ],
  },
  {
    label: "Govern",
    items: [
      {
        id: "registry",
        label: "Registry",
        breadcrumb: "Governance / Deployment Registry",
        icon: ClipboardList,
      },
      {
        id: "evidence",
        label: "Evidence",
        breadcrumb: "Governance / Evidence Library",
        icon: FileCheck2,
      },
      {
        id: "actions",
        label: "Actions",
        breadcrumb: "Governance / Compliance Action Center",
        icon: CheckSquare,
      },
      {
        id: "reports",
        label: "Reports",
        breadcrumb: "Governance / Reports Center",
        icon: FileBarChart2,
      },
      {
        id: "audit",
        label: "Audit History",
        breadcrumb: "Governance / Tamper-Evident Audit Ledger",
        icon: History,
      },
    ],
  },
  {
    label: "Reference",
    items: [
      {
        id: "graph",
        label: "Knowledge Graph",
        breadcrumb: "Reference / Regulatory Knowledge Graph",
        icon: Network,
      },
      {
        id: "legal",
        label: "Legal Sources",
        breadcrumb: "Reference / Legal Intelligence",
        icon: BookOpen,
      },
      {
        id: "playbook",
        label: "Gray Zones",
        breadcrumb: "Reference / Practitioner Playbook",
        icon: BookOpen,
      },
    ],
  },
  {
    label: "Workspace",
    items: [
      {
        id: "organisations",
        label: "Organisations",
        breadcrumb: "Workspace / Organisation Management",
        icon: Building2,
      },
      {
        id: "rbac",
        label: "Users & Roles",
        breadcrumb: "Workspace / Role Permissions (RBAC)",
        icon: ShieldCheck,
      },
      {
        id: "settings",
        label: "Settings",
        breadcrumb: "Workspace / System Settings",
        icon: Settings,
      },
    ],
  },
];

const ALL_NAV_ITEMS = NAV_GROUPS.flatMap((g) => g.items);

function loadStorage<T>(key: string, fallback: T): T {
  try {
    const raw = window.localStorage.getItem(key);
    if (raw) {
      return JSON.parse(raw) as T;
    }
  } catch {
    // ignore corrupt storage
  }
  return fallback;
}

export default function App() {
  const [activeTab, setActiveTab] = useState<NavTab>("dashboard");
  const [mobileNavOpen, setMobileNavOpen] = useState(false);

  const [scenarios, setScenarios] = useState<DemoScenario[]>([]);
  const [activeScenarioId, setActiveScenarioId] = useState<string>("");
  const [context, setContext] =
    useState<Partial<DeploymentContext>>(DEFAULT_CONTEXT);
  const [result, setResult] = useState<ClassificationResult | null>(null);
  const [markdown, setMarkdown] = useState<string>("");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const [registry, setRegistry] = useState<SavedDeployment[]>(() =>
    loadStorage<SavedDeployment[]>(STORAGE_REGISTRY, [])
  );
  const [evidence, setEvidence] = useState<EvidenceItem[]>(() =>
    loadStorage<EvidenceItem[]>(STORAGE_EVIDENCE, [])
  );
  const [tasks, setTasks] = useState<ComplianceTask[]>(() =>
    loadStorage<ComplianceTask[]>(STORAGE_TASKS, [])
  );
  const [organisations, setOrganisations] = useState<OrganisationProfile[]>(() =>
    loadStorage<OrganisationProfile[]>(STORAGE_ORGS, [])
  );
  const [members, setMembers] = useState<WorkspaceMember[]>(() =>
    loadStorage<WorkspaceMember[]>(STORAGE_MEMBERS, [])
  );
  const [settings, setSettings] = useState<SystemSettings>(() =>
    loadStorage<SystemSettings>(STORAGE_SETTINGS, DEFAULT_SETTINGS)
  );
  const [activeOrgName, setActiveOrgName] = useState<string>("");
  const [activeRole, setActiveRole] = useState<WorkspaceRole>("org_admin");
  const [searchOpen, setSearchOpen] = useState(false);

  // Server session held strictly in React JS memory (never localStorage/sessionStorage)
  const [authToken, setAuthToken] = useState<string | null>(null);
  const [authUser, setAuthUser] = useState<AuthUserInfo | null>(null);
  const [authPermissions, setAuthPermissions] = useState<string[]>([]);
  const [authModalOpen, setAuthModalOpen] = useState(false);

  const [compareIds, setCompareIds] = useState<{ a?: string; b?: string }>({});
  const [toast, setToast] = useState<string | null>(null);
  const [scrollProgress, setScrollProgress] = useState(0);

  useEffect(() => {
    function updateProgress() {
      const scrollTop = window.scrollY || document.documentElement.scrollTop;
      const docHeight =
        document.documentElement.scrollHeight - window.innerHeight;
      const pct = docHeight > 0 ? Math.min(100, (scrollTop / docHeight) * 100) : 0;
      setScrollProgress(pct);
    }
    window.addEventListener("scroll", updateProgress, { passive: true });
    updateProgress();
    return () => window.removeEventListener("scroll", updateProgress);
  }, [activeTab]);

  useEffect(() => {
    function onKeyDown(e: KeyboardEvent) {
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === "k") {
        e.preventDefault();
        setSearchOpen((prev) => !prev);
      }
      if (e.key === "Escape") {
        setSearchOpen(false);
      }
    }
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, []);

  function showToast(message: string) {
    setToast(message);
    window.setTimeout(() => setToast(null), 2800);
  }

  function persistOrgs(next: OrganisationProfile[]) {
    setOrganisations(next);
    try {
      window.localStorage.setItem(STORAGE_ORGS, JSON.stringify(next));
    } catch {
      // ignore quota error
    }
  }

  function persistMembers(next: WorkspaceMember[]) {
    setMembers(next);
    try {
      window.localStorage.setItem(STORAGE_MEMBERS, JSON.stringify(next));
    } catch {
      // ignore quota error
    }
  }

  function persistSettings(next: SystemSettings) {
    setSettings(next);
    try {
      window.localStorage.setItem(STORAGE_SETTINGS, JSON.stringify(next));
    } catch {
      // ignore quota error
    }
  }

  function persistRegistry(next: SavedDeployment[]) {
    setRegistry(next);
    try {
      window.localStorage.setItem(STORAGE_REGISTRY, JSON.stringify(next));
    } catch {
      // ignore quota error
    }
  }

  function persistEvidence(next: EvidenceItem[]) {
    setEvidence(next);
    try {
      window.localStorage.setItem(STORAGE_EVIDENCE, JSON.stringify(next));
    } catch {
      // ignore quota error
    }
  }

  function persistTasks(next: ComplianceTask[]) {
    setTasks(next);
    try {
      window.localStorage.setItem(STORAGE_TASKS, JSON.stringify(next));
    } catch {
      // ignore quota error
    }
  }

  async function runClassify(payload: Partial<DeploymentContext>) {
    setLoading(true);
    setError(null);
    try {
      const res = await fetch("/api/classify", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
      });
      if (!res.ok) throw new Error(`Classification failed (${res.status})`);
      const data = (await res.json()) as {
        result: ClassificationResult;
        markdown: string;
      };
      setResult(data.result);
      setMarkdown(data.markdown);
      return data;
    } catch (err) {
      setError(
        err instanceof Error
          ? err.message
          : "Unable to reach classification API."
      );
      return null;
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    let active = true;
    fetch("/api/scenarios")
      .then((res) => res.json())
      .then(async (data: { scenarios: DemoScenario[] }) => {
        if (!active) return;
        const list = data.scenarios ?? [];
        setScenarios(list);

        const initial = list[2] ?? list[0];
        if (initial) {
          const merged = { ...DEFAULT_CONTEXT, ...initial.context };
          setActiveScenarioId(initial.id);
          setContext(merged);
          void runClassify(merged);
        }

        if (registry.length === 0 && list.length > 0) {
          const seeded: SavedDeployment[] = [];
          for (const scenario of list) {
            const res = await fetch("/api/classify", {
              method: "POST",
              headers: { "Content-Type": "application/json" },
              body: JSON.stringify({ ...DEFAULT_CONTEXT, ...scenario.context }),
            });
            if (res.ok) {
              const classified = (await res.json()) as {
                result: ClassificationResult;
                markdown: string;
              };
              seeded.push({
                id: scenario.id,
                saved_at: classified.result.classified_at,
                version_number: 1,
                source: "scenario",
                context: { ...DEFAULT_CONTEXT, ...scenario.context },
                result: classified.result,
                markdown: classified.markdown,
              });
            }
          }
          if (active && seeded.length > 0) {
            persistRegistry(seeded);
          }
        }
      })
      .catch(() => {
        if (active) setError("Failed to load benchmark scenarios.");
      });

    return () => {
      active = false;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  function navigate(tab: NavTab) {
    setActiveTab(tab);
    setMobileNavOpen(false);
  }

  function handleSelectScenario(scenario: DemoScenario) {
    const merged = { ...DEFAULT_CONTEXT, ...scenario.context };
    setActiveScenarioId(scenario.id);
    setContext(merged);
    navigate("classify");
    void runClassify(merged);
  }

  function handleNewAssessment() {
    setActiveScenarioId("");
    setContext(DEFAULT_CONTEXT);
    setResult(null);
    setMarkdown("");
    setError(null);
    navigate("wizard");
  }

  function handleSaveToRegistry() {
    if (!result) return;
    const priorVersions = registry.filter(
      (r) =>
        r.result.system_name.toLowerCase() ===
        result.system_name.toLowerCase()
    ).length;

    const entry: SavedDeployment = {
      id: result.result_id,
      saved_at: result.classified_at,
      version_number: priorVersions + 1,
      source: "custom",
      context: { ...context },
      result,
      markdown,
    };
    persistRegistry([entry, ...registry]);
    if (authToken && authPermissions.includes("classify")) {
      void fetch("/api/workspace/deployments", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${authToken}`,
        },
        body: JSON.stringify({ context: { ...context } }),
      }).catch(() => undefined);
    }
    showToast(
      `Saved "${result.system_name || "Untitled"}" v${entry.version_number} to Registry${
        authToken ? " & synced to server store" : " (previous history preserved)"
      }.`
    );
  }

  function handleGenerateTasks(depResult: ClassificationResult) {
    const templates = depResult.recommended_tasks ?? [];
    if (templates.length === 0) {
      showToast("No compliance tasks suggested for this record.");
      return;
    }
    const now = new Date().toISOString();
    const newTasks: ComplianceTask[] = templates
      .filter(
        (tpl) =>
          !tasks.some(
            (existing) =>
              existing.deployment_id === depResult.deployment_id &&
              existing.title === tpl.title
          )
      )
      .map((tpl) => ({
        id: `${depResult.result_id.slice(0, 6)}-${tpl.id}-${Date.now().toString(36)}`,
        deployment_id: depResult.deployment_id,
        deployment_name: depResult.system_name || "Untitled deployment",
        title: tpl.title,
        article: tpl.article,
        priority: tpl.priority,
        status: "todo",
        assignee: tpl.owner_role,
        due_date: "",
        description: tpl.description,
        reviewer_comment: "",
        created_at: now,
        updated_at: now,
      }));

    if (newTasks.length === 0) {
      showToast("Tasks for this deployment already exist in Action Center.");
      navigate("actions");
      return;
    }
    persistTasks([...newTasks, ...tasks]);
    showToast(
      `Created ${newTasks.length} compliance task(s) in Action Center.`
    );
    navigate("actions");
  }

  function handleUpdateTask(id: string, patch: Partial<ComplianceTask>) {
    persistTasks(
      tasks.map((t) =>
        t.id === id
          ? { ...t, ...patch, updated_at: new Date().toISOString() }
          : t
      )
    );
  }

  function handleDeleteTask(id: string) {
    persistTasks(tasks.filter((t) => t.id !== id));
    showToast("Removed task from Action Center.");
  }

  function handleAddEvidence(item: EvidenceItem) {
    persistEvidence([item, ...evidence]);
    showToast(`Registered evidence "${item.title}" with verified SHA-256.`);
  }

  function handleUpdateEvidenceStatus(id: string, status: EvidenceStatus) {
    persistEvidence(
      evidence.map((e) => (e.id === id ? { ...e, status } : e))
    );
    showToast(`Evidence status updated to ${status}.`);
  }

  function handleDeleteEvidence(id: string) {
    persistEvidence(evidence.filter((e) => e.id !== id));
    showToast("Removed evidence record.");
  }

  function handleDeleteDeployment(id: string) {
    persistRegistry(registry.filter((d) => d.id !== id));
    showToast("Removed deployment snapshot from Registry.");
  }

  function handleOpenDeployment(dep: SavedDeployment) {
    setActiveScenarioId("");
    setContext({ ...DEFAULT_CONTEXT, ...dep.context });
    setResult(dep.result);
    setMarkdown(dep.markdown);
    navigate("classify");
  }

  function handleComparePair(scenarioAId: string, scenarioBId: string) {
    const a = registry.find((r) => r.id === scenarioAId);
    const b = registry.find((r) => r.id === scenarioBId);
    setCompareIds({ a: a?.id, b: b?.id });
    navigate("compare");
  }

  const currentNav =
    ALL_NAV_ITEMS.find((item) => item.id === activeTab) ?? ALL_NAV_ITEMS[0];

  const scopedRegistry = activeOrgName
    ? registry.filter(
        (d) =>
          (d.result.organisation_name || "").toLowerCase() ===
          activeOrgName.toLowerCase()
      )
    : registry;

  const scopedEvidence = activeOrgName
    ? evidence.filter(
        (e) =>
          (e.organisation_name || "").toLowerCase() ===
          activeOrgName.toLowerCase()
      )
    : evidence;

  const scopedTasks = activeOrgName
    ? tasks.filter((t) =>
        scopedRegistry.some((d) => d.result.deployment_id === t.deployment_id)
      )
    : tasks;

  const deploymentCountsByOrg = registry.reduce<Record<string, number>>(
    (acc, dep) => {
      const key = (dep.result.organisation_name || "").toLowerCase();
      if (key) acc[key] = (acc[key] ?? 0) + 1;
      return acc;
    },
    {}
  );

  function renderNavButtons() {
    return NAV_GROUPS.map((group) => (
      <div key={group.label} className="space-y-1">
        <p className="px-3 text-[10px] font-mono uppercase tracking-[0.2em] text-[#929CAB] pt-3 first:pt-1">
          {group.label}
        </p>
        {group.items.map((item) => {
          const Icon = item.icon;
          const active = activeTab === item.id;
          return (
            <button
              key={item.id}
              type="button"
              onClick={() => navigate(item.id)}
              className={`cd-nav-item w-full flex items-center justify-between gap-2 px-3 py-2 text-xs font-medium rounded-md whitespace-nowrap ${
                active
                  ? "cd-nav-item-active"
                  : "text-[#AAB7C8] hover:text-[#F4F3EF] hover:bg-white/[0.04] border-l-2 border-transparent"
              }`}
            >
              <span className="inline-flex items-center gap-2.5">
                <Icon
                  className={`w-3.5 h-3.5 shrink-0 ${
                    active ? "text-[#C8A96B]" : "text-[#929CAB]"
                  }`}
                  aria-hidden="true"
                />
                {item.label}
              </span>
              {item.id === "registry" && (
                <span
                  className={`font-mono text-[11px] tabular-nums ${
                    active ? "text-[#C8A96B]" : "text-[#929CAB]"
                  }`}
                >
                  {registry.length}
                </span>
              )}
              {item.id === "actions" &&
                tasks.filter((t) => t.status !== "done").length > 0 && (
                  <span
                    className={`font-mono text-[11px] tabular-nums ${
                      active ? "text-[#C8A96B]" : "text-[#929CAB]"
                    }`}
                  >
                    {tasks.filter((t) => t.status !== "done").length}
                  </span>
                )}
            </button>
          );
        })}
      </div>
    ));
  }

  return (
    <div className="cd-theme cd-atmosphere min-h-screen flex text-[#F4F3EF]">
      {/* Subtle Celestial Scroll Progress Indicator */}
      <div className="cd-progress-track no-print" aria-hidden="true">
        <div
          className="cd-progress-fill"
          style={{ width: `${scrollProgress}%` }}
        />
      </div>

      {/* Desktop Sidebar */}
      <aside className="cd-sidebar-glass hidden lg:flex lg:flex-col lg:w-64 lg:fixed lg:inset-y-0 z-20">
        <div className="h-20 px-5 flex items-center gap-3 border-b border-[#252F3D]">
          <DynastyEmblem size={34} />
          <div className="min-w-0">
            <span className="font-display text-sm font-semibold tracking-[0.16em] text-[#F4F3EF] block leading-tight">
              CLOUD DYNASTY
            </span>
            <span className="font-mono text-[10px] tracking-[0.14em] uppercase text-[#C8A96B] block mt-0.5 truncate">
              RoleScope Navigator
            </span>
          </div>
        </div>

        <nav className="flex-1 p-3.5 space-y-2 overflow-y-auto">
          {renderNavButtons()}
        </nav>

        <div className="p-4 border-t border-[#252F3D] text-xs space-y-1">
          <p className="font-display italic text-sm text-[#D9E0E8]">
            Beyond Boundaries, Beyond Time.
          </p>
          <p className="font-mono text-[10px] tracking-[0.12em] uppercase text-[#929CAB]">
            Reg. (EU) 2024/1689
          </p>
        </div>
      </aside>

      {/* Mobile Drawer */}
      {mobileNavOpen && (
        <div className="fixed inset-0 z-40 lg:hidden flex">
          <div
            className="fixed inset-0 bg-black/70 backdrop-blur-xs"
            onClick={() => setMobileNavOpen(false)}
          />
          <aside className="cd-sidebar-glass relative w-64 max-w-[80vw] flex flex-col z-50">
            <div className="h-16 px-4 flex items-center justify-between border-b border-[#252F3D]">
              <div className="flex items-center gap-2.5">
                <DynastyEmblem size={28} />
                <span className="font-display text-xs font-semibold tracking-[0.14em] text-[#F4F3EF] whitespace-nowrap">
                  CLOUD DYNASTY
                </span>
              </div>
              <button
                type="button"
                aria-label="Close navigation"
                onClick={() => setMobileNavOpen(false)}
                className="p-1 text-[#AAB7C8] hover:text-[#F4F3EF]"
              >
                <X className="w-5 h-5" aria-hidden="true" />
              </button>
            </div>
            <nav className="flex-1 p-3.5 space-y-2 overflow-y-auto">
              {renderNavButtons()}
            </nav>
          </aside>
        </div>
      )}

      {/* Main Content Shell */}
      <div className="flex-1 flex flex-col lg:pl-64 min-w-0">
        <header className="cd-header-glass h-16 sticky top-0 z-10 px-4 sm:px-8 flex items-center justify-between gap-4">
          <div className="flex items-center gap-3 min-w-0">
            <button
              type="button"
              aria-label="Open navigation"
              onClick={() => setMobileNavOpen(true)}
              className="lg:hidden p-1.5 text-[#D9E0E8] border border-[#252F3D] rounded-md hover:border-[#C8A96B]"
            >
              <Menu className="w-4 h-4" aria-hidden="true" />
            </button>
            <span className="font-mono text-[11px] uppercase tracking-[0.16em] text-[#AAB7C8] truncate">
              {currentNav.breadcrumb}
            </span>
          </div>

          <div className="flex items-center gap-2 shrink-0">
            {activeOrgName && (
              <button
                type="button"
                onClick={() => navigate("organisations")}
                className="hidden sm:inline-flex items-center px-2.5 py-1.5 text-xs font-mono text-[#C8A96B] border border-[#C8A96B]/30 rounded-md hover:border-[#C8A96B] whitespace-nowrap"
              >
                {activeOrgName}
              </button>
            )}
            <button
              type="button"
              onClick={() => setSearchOpen(true)}
              className="cd-btn-metallic inline-flex items-center gap-1.5 px-3 py-2 text-xs font-medium rounded-md whitespace-nowrap shrink-0"
            >
              <Search className="w-3.5 h-3.5 text-[#C8A96B]" aria-hidden="true" />
              <span className="hidden sm:inline">Search</span>
            </button>
            <button
              type="button"
              onClick={() => setAuthModalOpen(true)}
              className="cd-btn-metallic inline-flex items-center gap-1.5 px-3 py-2 text-xs font-medium rounded-md whitespace-nowrap shrink-0"
            >
              <Lock className="w-3.5 h-3.5 text-[#C8A96B]" aria-hidden="true" />
              <span className="hidden sm:inline">
                {authUser ? authUser.name : "Sign In"}
              </span>
            </button>
            <button
              type="button"
              onClick={handleNewAssessment}
              className="cd-btn-gold inline-flex items-center gap-1.5 px-4 py-2 text-xs font-semibold tracking-wide rounded-md whitespace-nowrap shrink-0"
            >
              <Plus className="w-3.5 h-3.5" aria-hidden="true" />
              New Assessment
            </button>
          </div>
        </header>

        <main className="cd-reveal flex-1 w-full max-w-[1440px] mx-auto px-4 sm:px-8 py-7">
          {toast && (
            <div
              role="status"
              className="no-print mb-5 px-4 py-3 text-xs font-medium bg-[#101827] border border-[#C8A96B]/45 text-[#F4F3EF] rounded-md flex items-center justify-between"
            >
              <span>{toast}</span>
              <button
                type="button"
                onClick={() => setToast(null)}
                className="text-[#C8A96B] hover:text-[#F4F3EF] ml-4"
              >
                Dismiss
              </button>
            </div>
          )}

          {activeTab === "dashboard" && (
            <DashboardView
              deployments={scopedRegistry}
              tasks={scopedTasks}
              evidence={scopedEvidence}
              onNavigate={navigate}
              onOpenDeployment={handleOpenDeployment}
            />
          )}

          {activeTab === "wizard" && (
            <WizardView
              onComplete={(ctx) => {
                setActiveScenarioId("");
                setContext(ctx);
                navigate("classify");
                void runClassify(ctx);
              }}
              onNotify={showToast}
            />
          )}

          {activeTab === "classify" && (
            <ClassifierView
              scenarios={scenarios}
              activeScenarioId={activeScenarioId}
              context={context}
              result={result}
              markdown={markdown}
              loading={loading}
              error={error}
              onSelectScenario={handleSelectScenario}
              onChangeContext={(next) => {
                setActiveScenarioId("");
                setContext(next);
              }}
              onReset={() => {
                setActiveScenarioId("");
                setContext(DEFAULT_CONTEXT);
                setResult(null);
                setMarkdown("");
              }}
              onClassify={() => void runClassify(context)}
              onSaveToRegistry={handleSaveToRegistry}
              onOpenCompareWith={() => {
                const match = registry.find(
                  (d) =>
                    d.result.system_name === result?.system_name &&
                    d.result.organisation_name === result?.organisation_name
                );
                const other = registry.find((d) => d.id !== match?.id);
                setCompareIds({ a: other?.id, b: match?.id });
                navigate("compare");
              }}
              onGenerateTasks={() => {
                if (result) handleGenerateTasks(result);
              }}
            />
          )}

          {activeTab === "compare" && (
            <CompareView
              deployments={registry}
              initialAId={compareIds.a}
              initialBId={compareIds.b}
              onOpenInClassifier={(ctx) => {
                setActiveScenarioId("");
                setContext({ ...DEFAULT_CONTEXT, ...ctx });
                navigate("classify");
                void runClassify(ctx);
              }}
            />
          )}

          {activeTab === "risk" && (
            <RiskIntelligenceView deployments={scopedRegistry} />
          )}

          {activeTab === "scenarios" && (
            <ScenarioLabView
              deployments={scopedRegistry}
              onOpenInClassifier={(ctx) => {
                setActiveScenarioId("");
                setContext({ ...DEFAULT_CONTEXT, ...ctx });
                navigate("classify");
                void runClassify(ctx);
              }}
            />
          )}

          {activeTab === "graph" && (
            <KnowledgeGraphView
              deployments={scopedRegistry}
              evidence={scopedEvidence}
            />
          )}

          {activeTab === "evidence" && (
            <EvidenceView
              deployments={scopedRegistry}
              evidence={scopedEvidence}
              authToken={authToken}
              authPermissions={authPermissions}
              onOpenAuth={() => setAuthModalOpen(true)}
              onAddEvidence={handleAddEvidence}
              onUpdateStatus={handleUpdateEvidenceStatus}
              onDeleteEvidence={handleDeleteEvidence}
            />
          )}

          {activeTab === "actions" && (
            <ActionsView
              deployments={scopedRegistry}
              tasks={scopedTasks}
              onGenerateTasksForDeployment={(dep) =>
                handleGenerateTasks(dep.result)
              }
              onUpdateTask={handleUpdateTask}
              onDeleteTask={handleDeleteTask}
            />
          )}

          {activeTab === "legal" && <LegalView />}

          {activeTab === "reports" && (
            <ReportsView
              deployments={scopedRegistry}
              tasks={scopedTasks}
              evidence={scopedEvidence}
              activeOrganisation={activeOrgName || undefined}
            />
          )}

          {activeTab === "audit" && <AuditView />}

          {activeTab === "registry" && (
            <RegistryView
              deployments={scopedRegistry}
              onOpenDeployment={handleOpenDeployment}
              onCompareWithFirst={(dep) => {
                const baseline =
                  scopedRegistry.find((d) => d.id !== dep.id) ??
                  scopedRegistry[0];
                setCompareIds({ a: baseline?.id, b: dep.id });
                navigate("compare");
              }}
              onComparePair={(idA, idB) => {
                setCompareIds({ a: idA, b: idB });
                navigate("compare");
              }}
              onDeleteDeployment={handleDeleteDeployment}
              onNewAssessment={handleNewAssessment}
            />
          )}

          {activeTab === "playbook" && (
            <PlaybookView
              scenarios={scenarios}
              onLoadScenario={handleSelectScenario}
              onRunComparisonPair={handleComparePair}
            />
          )}

          {(activeTab === "organisations" || activeTab === "rbac") && (
            <OrganisationView
              mode={activeTab === "organisations" ? "organisations" : "rbac"}
              organisations={organisations}
              activeOrgName={activeOrgName}
              members={members}
              activeRole={activeRole}
              deploymentCounts={deploymentCountsByOrg}
              onSelectOrg={(org) => {
                setActiveOrgName(org);
                showToast(
                  org
                    ? `Workspace scoped to "${org}".`
                    : "Showing all organisations."
                );
              }}
              onAddOrg={(org) => {
                persistOrgs([...organisations, org]);
                showToast(`Added organisation "${org.name}".`);
              }}
              onDeleteOrg={(id) => {
                const target = organisations.find((o) => o.id === id);
                persistOrgs(organisations.filter((o) => o.id !== id));
                if (
                  target &&
                  activeOrgName.toLowerCase() === target.name.toLowerCase()
                ) {
                  setActiveOrgName("");
                }
                showToast("Removed organisation profile.");
              }}
              onAddMember={(mem) => {
                persistMembers([...members, mem]);
                showToast(`Added "${mem.name}" to workspace directory.`);
              }}
              onUpdateMemberRole={(id, role) => {
                persistMembers(
                  members.map((m) => (m.id === id ? { ...m, role } : m))
                );
                showToast("Updated member role.");
              }}
              onDeleteMember={(id) => {
                persistMembers(members.filter((m) => m.id !== id));
                showToast("Removed workspace member.");
              }}
              onSelectActiveRole={setActiveRole}
            />
          )}

          {activeTab === "settings" && (
            <SettingsView
              settings={settings}
              registry={registry}
              evidence={evidence}
              tasks={tasks}
              organisations={organisations}
              members={members}
              onUpdateSettings={(next) => {
                persistSettings(next);
                showToast("Saved system preferences.");
              }}
              onImportBackup={(data) => {
                if (data.registry) persistRegistry(data.registry);
                if (data.evidence) persistEvidence(data.evidence);
                if (data.tasks) persistTasks(data.tasks);
                if (data.organisations) persistOrgs(data.organisations);
                if (data.members) persistMembers(data.members);
                if (data.settings) persistSettings(data.settings);
                showToast("Workspace backup imported.");
              }}
              onResetWorkspace={() => {
                persistRegistry([]);
                persistEvidence([]);
                persistTasks([]);
                persistOrgs([]);
                persistMembers([]);
                persistSettings(DEFAULT_SETTINGS);
                setActiveOrgName("");
                window.localStorage.removeItem(
                  "rolescope_assessment_wizard_draft_v1"
                );
                showToast("Workspace cleared.");
              }}
            />
          )}
        </main>

        {/* 07 · THE CONNECTION — Monumental Cloud Dynasty Footer */}
        <footer className="no-print mt-12 border-t border-[#252F3D] px-4 sm:px-8 py-12">
          <div className="max-w-[1440px] mx-auto space-y-6">
            <div className="flex flex-wrap items-end justify-between gap-6">
              <div className="space-y-2">
                <p className="font-mono text-[10px] uppercase tracking-[0.26em] text-[#C8A96B]">
                  07 · The Dynasty Manifesto
                </p>
                <p className="font-display text-3xl sm:text-5xl font-medium tracking-[0.14em] text-[#F4F3EF]">
                  CLOUD DYNASTY
                </p>
                <p className="font-display italic text-lg text-[#D9E0E8]">
                  Beyond Boundaries, Beyond Time.
                </p>
              </div>
              <div className="text-xs text-[#929CAB] space-y-1 sm:text-right">
                <p className="font-mono uppercase tracking-[0.18em] text-[#AAB7C8]">
                  Built on Vision · United by Purpose · Defined by Infinity
                </p>
                <p>Infinite Possibilities, One Eternal Dynasty.</p>
                <p className="font-mono text-[11px] text-[#929CAB]">
                  ROLESCOPE NAVIGATOR · Regulation (EU) 2024/1689
                </p>
              </div>
            </div>
          </div>
        </footer>
      </div>

      <GlobalSearchModal
        open={searchOpen}
        onClose={() => setSearchOpen(false)}
        deployments={registry}
        evidence={evidence}
        tasks={tasks}
        onOpenDeployment={handleOpenDeployment}
        onNavigateTab={(tab) => navigate(tab)}
      />

      <AuthModal
        open={authModalOpen}
        onClose={() => setAuthModalOpen(false)}
        token={authToken}
        user={authUser}
        permissions={authPermissions}
        onAuthenticated={({ token, user, permissions }) => {
          setAuthToken(token);
          setAuthUser(user);
          setAuthPermissions(permissions);
          setActiveRole(user.role);
        }}
        onSignedOut={() => {
          setAuthToken(null);
          setAuthUser(null);
          setAuthPermissions([]);
        }}
        onNotify={showToast}
      />
    </div>
  );
}
