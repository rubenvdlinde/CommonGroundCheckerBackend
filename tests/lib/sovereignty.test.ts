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
    expect(summary?.objectives["SOV-1"]).toEqual({ seal: 3, marker: "declared", measured: 0, declared: 1, unknown: 1 });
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
  });

  it("has no overall SEAL when an objective is missing, and is null without sovereignty results", () => {
    expect(sovereigntySummaryOf([objective("SOV-1", 2, [])])?.seal).toBeNull();
    expect(sovereigntySummaryOf([{ id: "license" }])).toBeNull();
    expect(sovereigntySummaryOf(null)).toBeNull();
  });
});
