/**
 * The developer.overheid.nl score of an analysis, read from its results. The
 * repository list gives it, so the frontend shows the score pill and filters
 * on it without loading every analysis. The same shape as the frontend's
 * src/lib/developerOverheid/summary.ts.
 */

export interface DeveloperOverheidSummary {
  /** Their score: the whole percentage of the seven repository rules that pass; null when a rule was not measured */
  score: number | null;
  passed: number;
  /** The repository rules measured, 7 for a complete scan */
  measured: number;
  /** Per rule id, true when it passes */
  rules: Record<string, boolean>;
  /** Dependencies with a known OSV advisory; null when not measured. Their score leaves this rule out */
  vulnerableDependencies: number | null;
  /** Launch checklist items found, of the measured ones */
  checklistFound: number;
  checklistMeasured: number;
  /** The release of their rule set the rules follow */
  configVersion: string;
}

/** The repository rules of developer-overheid-nl/ort-config v0.0.4 and the criterion that applies each. */
export const REPOSITORY_RULES: Array<{ rule: string; criterionId: string }> = [
  { rule: "MISSING_README_FILE", criterionId: "readme" },
  { rule: "MISSING_LICENSE_FILE", criterionId: "licensefile" },
  { rule: "MISSING_PUBLICCODE_FILE", criterionId: "publiccodefile" },
  { rule: "MISSING_CONTRIBUTING_FILE", criterionId: "contributing" },
  { rule: "MISSING_SECURITY_FILE", criterionId: "security" },
  { rule: "MISSING_CODE_OF_CONDUCT_FILE", criterionId: "codeofconduct" },
  { rule: "MISSING_CHANGELOG_FILE", criterionId: "changelog" },
];

export const LAUNCH_CHECKLIST_IDS = ["supportfile", "governancefile", "dco", "bestpracticesbadge"];

const CONFIG_VERSION = "v0.0.4";

function isObject(value: unknown): value is Record<string, unknown> {
  return !!value && typeof value === "object" && !Array.isArray(value);
}

function measuredStatus(value: unknown): value is "pass" | "warn" | "fail" {
  return value === "pass" || value === "warn" || value === "fail";
}

/** The dependencies with a known OSV advisory, from the vulnerability rows of the Open Source Health result. */
function vulnerableDependencies(result: Record<string, unknown> | undefined): number | null {
  const measurements: unknown = result?.measurements;
  if (!Array.isArray(measurements)) return null;
  const group: unknown = measurements.find((item) => isObject(item) && item.id === "vulnerabilities");
  if (!isObject(group) || !Array.isArray(group.rows)) return null;
  const counts = group.rows.flatMap((row) => {
    const value = isObject(row) ? Number(row.value) : Number.NaN;
    return Number.isInteger(value) && value >= 0 ? [value] : [];
  });
  return counts.length > 0 ? counts.reduce((sum, count) => sum + count, 0) : null;
}

/** The summary of an analysis's results; null when it has none of the repository rules. */
export function developerOverheidSummaryOf(results: unknown): DeveloperOverheidSummary | null {
  if (!Array.isArray(results)) return null;
  const byId = new Map<string, Record<string, unknown>>();
  for (const item of results) {
    if (isObject(item) && typeof item.id === "string") byId.set(item.id, item);
  }
  const rules: Record<string, boolean> = {};
  for (const { rule, criterionId } of REPOSITORY_RULES) {
    const status = byId.get(criterionId)?.status;
    if (measuredStatus(status)) rules[rule] = status === "pass";
  }
  const measured = Object.keys(rules).length;
  if (measured === 0) return null;
  const passed = Object.values(rules).filter(Boolean).length;
  const checklist = LAUNCH_CHECKLIST_IDS.map((id) => byId.get(id)?.status).filter(measuredStatus);
  return {
    score: measured === REPOSITORY_RULES.length ? Math.round((passed * 100) / measured) : null,
    passed,
    measured,
    rules,
    vulnerableDependencies: vulnerableDependencies(byId.get("opensourcehealth")),
    checklistFound: checklist.filter((status) => status === "pass").length,
    checklistMeasured: checklist.length,
    configVersion: CONFIG_VERSION,
  };
}
