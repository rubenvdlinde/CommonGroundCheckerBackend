import { describe, expect, it } from "vitest";
import { CRITERION_IDS, sfpcSummaryOf } from "@/lib/sfpc";

function criterion(id: string, compliance: number, mustsMet: boolean, provenances: string[], notApplicable = false) {
  return {
    id: `sfpc-${id}`,
    ...(notApplicable ? { notApplicable: true } : {}),
    sfpc: { criterionId: id, compliance, mustsMet, standardVersion: "0.8.0", requirements: provenances.map((provenance) => ({ provenance })) },
  };
}

describe("sfpcSummaryOf", () => {
  it("averages the applicable criteria and counts the ones that meet every MUST", () => {
    const results = [
      { id: "license" },
      ...CRITERION_IDS.map((id, index) =>
        criterion(id, index === 0 ? 1 : 0.5, index < 3, index === 0 ? ["measured", "declared"] : ["unknown"], index === 15)
      ),
    ];
    const summary = sfpcSummaryOf(results)!;
    expect(summary.criteriaApplicable).toBe(15);
    expect(summary.criteriaMet).toBe(3);
    expect(summary.compliance).toBeCloseTo((1 + 14 * 0.5) / 15, 10);
    expect(summary.criteria["document-codebase-maturity"].compliance).toBeNull();
    expect([summary.measured, summary.declared, summary.unknown]).toEqual([1, 1, 15]);
    expect(summary.version).toBe("0.8.0");
  });

  it("gives no overall compliance while a criterion is missing, and nothing without criteria", () => {
    expect(sfpcSummaryOf([criterion("code-in-the-open", 1, true, [])])?.compliance).toBeNull();
    expect(sfpcSummaryOf([{ id: "license" }])).toBeNull();
    expect(sfpcSummaryOf(null)).toBeNull();
  });
});
