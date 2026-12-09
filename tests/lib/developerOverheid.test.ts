import { describe, expect, it } from "vitest";
import { developerOverheidSummaryOf, REPOSITORY_RULES } from "@/lib/developerOverheid";

const rule = (id: string, status: string) => ({ id, status });

describe("developerOverheidSummaryOf", () => {
  it("scores the share of the seven repository rules that pass, as a whole percentage", () => {
    const results = [
      ...REPOSITORY_RULES.slice(0, 4).map(({ criterionId }) => rule(criterionId, "pass")),
      ...REPOSITORY_RULES.slice(4).map(({ criterionId }) => rule(criterionId, "warn")),
      rule("supportfile", "pass"),
      rule("dco", "warn"),
      {
        id: "opensourcehealth",
        status: "pass",
        measurements: [{ id: "vulnerabilities", rows: [{ value: "2" }, { value: "1" }, { value: "0" }] }],
      },
    ];
    const summary = developerOverheidSummaryOf(results);
    expect(summary).toMatchObject({
      score: 57,
      passed: 4,
      measured: 7,
      vulnerableDependencies: 3,
      checklistFound: 1,
      checklistMeasured: 2,
      configVersion: "v0.0.4",
    });
    expect(summary?.rules.MISSING_README_FILE).toBe(true);
    expect(summary?.rules.MISSING_CHANGELOG_FILE).toBe(false);
  });

  it("gives no score when a rule was not measured, and no summary without any rule", () => {
    expect(developerOverheidSummaryOf([rule("readme", "pass")])?.score).toBeNull();
    expect(developerOverheidSummaryOf([rule("license", "pass")])).toBeNull();
    expect(developerOverheidSummaryOf(null)).toBeNull();
  });

  it("leaves the advisories unknown when Open Source Health measured nothing", () => {
    const results = REPOSITORY_RULES.map(({ criterionId }) => rule(criterionId, "pass"));
    expect(developerOverheidSummaryOf([...results, { id: "opensourcehealth", status: "warn" }])).toMatchObject({
      score: 100,
      vulnerableDependencies: null,
    });
  });
});
