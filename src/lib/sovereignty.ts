/**
 * The Sovereignty (CSF) SEALs of an analysis, read from its sov-1 to sov-8
 * results. The repository list gives them, so the frontend can filter on the
 * overall SEAL and draw the sovereignty matrix without loading every analysis.
 * The same rules as the frontend's src/lib/sovereignty/summary.ts: an
 * unanswered question is left out of the SEAL and every SEAL carries its
 * coverage, the answered of the applicable questions.
 */

export type CellMarker = "declared" | "measured" | "unknown";

const ANSWER_NOT_APPLICABLE = "not-applicable";

export interface ObjectiveSummary {
  /** Null when no question is answered (not assessed, `applicable` > 0) or every question was declared not applicable (`applicable` 0) */
  seal: number | null;
  marker: CellMarker;
  measured: number;
  declared: number;
  unknown: number;
  /** Answered questions among the applicable ones: the SEAL's coverage */
  answered: number;
  /** Questions not declared not applicable */
  applicable: number;
}

export interface SovereigntySummary {
  /** The lowest SEAL of the assessed objectives; null when an objective is missing or none is assessed */
  seal: number | null;
  /** By objective id, for example "SOV-6" */
  objectives: Record<string, ObjectiveSummary>;
  measured: number;
  declared: number;
  unknown: number;
  /** Answered questions among the applicable ones, over all objectives */
  answered: number;
  applicable: number;
}

/** How many questions count (not declared not applicable) and how many of those are answered. */
export interface Coverage {
  answered: number;
  applicable: number;
}

/** The coverage of a list of questions. */
export function coverageOf(questions: Array<{ answerId: string | null }>): Coverage {
  const applicable = questions.filter((question) => question.answerId !== ANSWER_NOT_APPLICABLE);
  return { answered: applicable.filter((question) => question.answerId !== null).length, applicable: applicable.length };
}

/** "not-applicable", "not-assessed" or "assessed". */
export function objectiveState(objective: Pick<ObjectiveSummary, "seal" | "applicable">): "assessed" | "not-assessed" | "not-applicable" {
  if (objective.seal !== null) return "assessed";
  return objective.applicable > 0 ? "not-assessed" : "not-applicable";
}

/** "SEAL-2, 20 of 48 answered", or "SEAL ?" with the coverage when nothing is assessed. */
export function sealCoverageText(seal: number | null, coverage: { answered: number; applicable: number } | null | undefined): string {
  const level = seal === null ? "SEAL ?" : `SEAL-${seal}`;
  return coverage && coverage.applicable > 0 ? `${level}, ${coverage.answered} of ${coverage.applicable} answered` : level;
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
    const withAnswers = questions.some((question) => "answerId" in question);
    // Without answer ids an objective stored without a SEAL was not applicable.
    const applicable =
      withAnswers || objective.seal !== null ? questions.filter((question) => question.answerId !== ANSWER_NOT_APPLICABLE) : [];
    const answered = applicable.filter((question) =>
      withAnswers ? typeof question.answerId === "string" : question.provenance !== "unknown"
    ).length;
    // Read from the questions, so results stored when an unanswered question was SEAL-0 get the current rule.
    const seal = withAnswers ? lowestAnswered(applicable) : isSeal(objective.seal) ? objective.seal : null;
    objectives[objective.objectiveId] = {
      seal,
      marker: declared > 0 ? "declared" : measured > 0 ? "measured" : "unknown",
      measured,
      declared,
      unknown: count("unknown"),
      answered,
      applicable: applicable.length,
    };
  }
  return summaryOf(objectives);
}

/** The lowest SEAL of the answered questions; null when none carries one. */
function lowestAnswered(questions: Array<Record<string, unknown>>): number | null {
  const seals = questions.flatMap((question) => (typeof question.answerId === "string" && isSeal(question.seal) ? [question.seal] : []));
  return seals.length > 0 ? Math.min(...seals) : null;
}

function summaryOf(objectives: Record<string, ObjectiveSummary>): SovereigntySummary | null {
  const found = Object.values(objectives);
  if (found.length === 0) return null;
  const complete = OBJECTIVE_IDS.every((id) => objectives[id]);
  const assessed = found.flatMap((objective) => (objective.seal === null ? [] : [objective.seal]));
  const total = (key: "measured" | "declared" | "unknown" | "answered" | "applicable") =>
    found.reduce((sum, objective) => sum + objective[key], 0);
  return {
    seal: complete && assessed.length > 0 ? Math.min(...assessed) : null,
    objectives,
    measured: total("measured"),
    declared: total("declared"),
    unknown: total("unknown"),
    answered: total("answered"),
    applicable: total("applicable"),
  };
}
