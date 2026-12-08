/**
 * The Sovereignty (CSF) SEALs of an analysis, read from its sov-1 to sov-8
 * results. The repository list gives them, so the frontend can filter on the
 * overall SEAL and draw the sovereignty matrix without loading every analysis.
 */

export type CellMarker = "declared" | "measured" | "unknown";

export interface ObjectiveSummary {
  /** Null when every question of the objective was declared not applicable */
  seal: number | null;
  marker: CellMarker;
  measured: number;
  declared: number;
  unknown: number;
}

export interface SovereigntySummary {
  /** The lowest objective SEAL; null when an objective is missing */
  seal: number | null;
  objectives: Record<string, ObjectiveSummary>;
  measured: number;
  declared: number;
  unknown: number;
}

export const OBJECTIVE_IDS = ["SOV-1", "SOV-2", "SOV-3", "SOV-4", "SOV-5", "SOV-6", "SOV-7", "SOV-8"];

function isObject(value: unknown): value is Record<string, unknown> {
  return !!value && typeof value === "object" && !Array.isArray(value);
}

function isSeal(value: unknown): value is number {
  return typeof value === "number" && Number.isInteger(value) && value >= 0 && value <= 4;
}

/** The summary of an analysis's results; null when it has no sovereignty criteria. */
export function sovereigntySummaryOf(results: unknown): SovereigntySummary | null {
  if (!Array.isArray(results)) return null;
  const objectives: Record<string, ObjectiveSummary> = {};
  for (const item of results) {
    if (!isObject(item) || !isObject(item.sovereignty)) continue;
    const objective = item.sovereignty;
    if (typeof objective.objectiveId !== "string" || !(isSeal(objective.seal) || objective.seal === null)) continue;
    const questions = Array.isArray(objective.questions) ? objective.questions.filter(isObject) : [];
    const count = (...kinds: string[]) => questions.filter((question) => kinds.includes(String(question.provenance))).length;
    const measured = count("measured", "partial");
    const declared = count("declared");
    objectives[objective.objectiveId] = {
      seal: isSeal(objective.seal) ? objective.seal : null,
      marker: declared > 0 ? "declared" : measured > 0 ? "measured" : "unknown",
      measured,
      declared,
      unknown: count("unknown"),
    };
  }
  const found = Object.values(objectives);
  if (found.length === 0) return null;
  const applicable = found.flatMap((objective) => (objective.seal === null ? [] : [objective.seal]));
  return {
    seal: OBJECTIVE_IDS.every((id) => objectives[id]) && applicable.length > 0 ? Math.min(...applicable) : null,
    objectives,
    measured: found.reduce((sum, objective) => sum + objective.measured, 0),
    declared: found.reduce((sum, objective) => sum + objective.declared, 0),
    unknown: found.reduce((sum, objective) => sum + objective.unknown, 0),
  };
}
