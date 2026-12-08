/**
 * The Standard for Public Code compliance of an analysis, read from its
 * sfpc-* results. The repository list gives it, so the frontend shows the
 * compliance pill without loading every analysis. The same shape as the
 * frontend's src/lib/sfpc/summary.ts.
 */

export interface CriterionSummary {
  /** 0 to 1; null when the criterion is not applicable */
  compliance: number | null;
  mustsMet: boolean;
  measured: number;
  declared: number;
  unknown: number;
}

export interface SfpcSummary {
  /** Mean compliance of the applicable criteria, 0 to 1; null when a criterion is missing or none applies */
  compliance: number | null;
  /** Applicable criteria whose MUST requirements are all met */
  criteriaMet: number;
  /** Applicable criteria */
  criteriaApplicable: number;
  /** By criterion id, for example "code-in-the-open" */
  criteria: Record<string, CriterionSummary>;
  measured: number;
  declared: number;
  unknown: number;
  /** The version of the Standard, for example "0.8.0" */
  version: string;
}

/** The criteria of the Standard for Public Code, version 0.8.0, in its order. */
export const CRITERION_IDS = [
  "code-in-the-open",
  "bundle-policy-and-source-code",
  "make-the-codebase-reusable-and-portable",
  "welcome-contributors",
  "make-contributing-easy",
  "maintain-version-control",
  "require-review-of-contributions",
  "document-codebase-objectives",
  "document-the-code",
  "use-plain-english",
  "use-open-standards",
  "use-continuous-integration",
  "publish-with-an-open-license",
  "make-the-codebase-findable",
  "use-a-coherent-style",
  "document-codebase-maturity",
];

const DEFAULT_VERSION = "0.8.0";

function isObject(value: unknown): value is Record<string, unknown> {
  return !!value && typeof value === "object" && !Array.isArray(value);
}

function isShare(value: unknown): value is number {
  return typeof value === "number" && Number.isFinite(value) && value >= 0 && value <= 1;
}

function total(criteria: CriterionSummary[], key: "measured" | "declared" | "unknown"): number {
  return criteria.reduce((sum, criterion) => sum + criterion[key], 0);
}

function summarise(criteria: Record<string, CriterionSummary>, version: string): SfpcSummary | null {
  const found = Object.values(criteria);
  if (found.length === 0) return null;
  const applicable = found.filter((criterion) => criterion.compliance !== null);
  const complete = CRITERION_IDS.every((id) => criteria[id]);
  return {
    compliance:
      complete && applicable.length > 0
        ? applicable.reduce((sum, criterion) => sum + (criterion.compliance ?? 0), 0) / applicable.length
        : null,
    criteriaMet: applicable.filter((criterion) => criterion.mustsMet).length,
    criteriaApplicable: applicable.length,
    criteria,
    measured: total(found, "measured"),
    declared: total(found, "declared"),
    unknown: total(found, "unknown"),
    version,
  };
}

/** The summary of an analysis's results; null when it has no Standard for Public Code criteria. */
export function sfpcSummaryOf(results: unknown): SfpcSummary | null {
  if (!Array.isArray(results)) return null;
  const criteria: Record<string, CriterionSummary> = {};
  let version = DEFAULT_VERSION;
  for (const item of results) {
    if (!isObject(item) || !isObject(item.sfpc)) continue;
    const criterion = item.sfpc;
    if (typeof criterion.criterionId !== "string" || !isShare(criterion.compliance)) continue;
    if (typeof criterion.standardVersion === "string") version = criterion.standardVersion;
    const requirements = Array.isArray(criterion.requirements) ? criterion.requirements.filter(isObject) : [];
    const count = (...kinds: string[]) => requirements.filter((requirement) => kinds.includes(String(requirement.provenance))).length;
    criteria[criterion.criterionId] = {
      compliance: item.notApplicable === true ? null : criterion.compliance,
      mustsMet: criterion.mustsMet === true,
      measured: count("measured", "partial"),
      declared: count("declared"),
      unknown: count("unknown"),
    };
  }
  return summarise(criteria, version);
}
