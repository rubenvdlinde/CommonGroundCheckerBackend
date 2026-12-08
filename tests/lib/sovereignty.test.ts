import { describe, expect, it } from "vitest";
import { OBJECTIVE_IDS, sovereigntySummaryOf } from "@/lib/sovereignty";

function objective(id: string, seal: number | null, provenances: string[]) {
  return {
    id: id.toLowerCase(),
    sovereignty: { objectiveId: id, seal, questions: provenances.map((provenance) => ({ provenance })) },
  };
}

describe("sovereigntySummaryOf", () => {
  it("gives the lowest objective SEAL and a marker per objective", () => {
    const results = [
      { id: "license" },
      ...OBJECTIVE_IDS.map((id, index) =>
        objective(id, index === 2 ? 1 : 3, index === 0 ? ["declared", "unknown"] : index === 1 ? ["measured", "partial"] : ["unknown"])
      ),
    ];
    const summary = sovereigntySummaryOf(results);
    expect(summary?.seal).toBe(1);
    expect(summary?.objectives["SOV-1"]).toEqual({
      seal: 3,
      marker: "declared",
      measured: 0,
      declared: 1,
      unknown: 1,
      answered: 1,
      applicable: 2,
    });
    expect(summary?.objectives["SOV-2"].marker).toBe("measured");
    expect(summary?.objectives["SOV-3"].marker).toBe("unknown");
    expect([summary?.measured, summary?.declared, summary?.unknown]).toEqual([2, 1, 7]);
  });

  it("leaves an objective declared not applicable out of the overall SEAL", () => {
    const results = OBJECTIVE_IDS.map((id) => ({
      id: id.toLowerCase(),
      sovereignty: { objectiveId: id, seal: id === "SOV-8" ? null : 2, questions: [{ provenance: "declared" }] },
    }));
    const summary = sovereigntySummaryOf(results);
    expect(summary?.seal).toBe(2);
    expect(summary?.objectives["SOV-8"].seal).toBeNull();
    expect(summary?.objectives["SOV-8"].applicable).toBe(0);
  });

  it("leaves unanswered questions out of the SEAL, gives the coverage, and skips an objective with no answers", () => {
    const question = (answerId: string | null, seal: number | null) => ({
      answerId,
      seal,
      provenance: answerId === null ? "unknown" : "measured",
    });
    const results = OBJECTIVE_IDS.map((id) => ({
      id: id.toLowerCase(),
      sovereignty: {
        objectiveId: id,
        // Stored under the old rule, where an unanswered question set SEAL-0.
        seal: 0,
        questions:
          id === "SOV-3"
            ? [question(null, 0), question(null, 0)]
            : id === "SOV-8"
              ? [question("not-applicable", null), question("3", 3)]
              : [question("4", 4), question(null, 0), question("3", 2)],
      },
    }));
    const summary = sovereigntySummaryOf(results);
    expect(summary?.objectives["SOV-1"]).toMatchObject({ seal: 2, answered: 2, applicable: 3 });
    expect(summary?.objectives["SOV-3"]).toMatchObject({ seal: null, answered: 0, applicable: 2 });
    expect(summary?.objectives["SOV-8"]).toMatchObject({ seal: 3, answered: 1, applicable: 1 });
    expect(summary?.seal).toBe(2);
    expect([summary?.answered, summary?.applicable]).toEqual([13, 21]);
  });

  it("has no overall SEAL when no objective is assessed", () => {
    const results = OBJECTIVE_IDS.map((id) => ({
      id: id.toLowerCase(),
      sovereignty: { objectiveId: id, seal: 0, questions: [{ answerId: null, seal: 0, provenance: "unknown" }] },
    }));
    expect(sovereigntySummaryOf(results)?.seal).toBeNull();
  });

  it("has no overall SEAL when an objective is missing, and is null without sovereignty results", () => {
    expect(sovereigntySummaryOf([objective("SOV-1", 2, [])])?.seal).toBeNull();
    expect(sovereigntySummaryOf([{ id: "license" }])).toBeNull();
    expect(sovereigntySummaryOf(null)).toBeNull();
  });
});
