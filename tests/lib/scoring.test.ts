import { describe, it, expect, vi, beforeEach } from "vitest";

vi.mock("@/lib/db", () => ({
  prisma: {
    scoringConfig: {
      findFirst: vi.fn(),
    },
  },
}));

import { prisma } from "@/lib/db";
import {
  DEFAULT_CATEGORY_WEIGHTS,
  DEFAULT_CRITERION_CONFIG_BY_CHECK_ID,
  getActiveScoringConfig,
  migrateLegacyCategoryWeights,
} from "@/lib/scoring";

// Mirrors CATEGORY_WEIGHTS in the frontend, src/lib/criteria.ts of
// https://github.com/Hugo-ter-Doest/CommonGroundChecker
const FRONTEND_CATEGORY_WEIGHTS = {
  Governance: 0.2,
  Architecture: 0.2,
  Security: 0.25,
  "Deployment & Operations": 0.2,
  Maintainability: 0.15,
};

const findFirst = (prisma as unknown as {
  scoringConfig: { findFirst: ReturnType<typeof vi.fn> };
}).scoringConfig.findFirst;

describe("default category weights", () => {
  beforeEach(() => {
    findFirst.mockReset();
  });

  it("equal the frontend defaults", () => {
    expect(DEFAULT_CATEGORY_WEIGHTS).toEqual(FRONTEND_CATEGORY_WEIGHTS);
  });

  it("are used when no scoring configuration is stored", async () => {
    findFirst.mockResolvedValue(null);

    const active = await getActiveScoringConfig();

    expect(active.id).toBeNull();
    expect(active.config.categoryWeights).toEqual(FRONTEND_CATEGORY_WEIGHTS);
  });

  it("fill categories a stored configuration does not set", async () => {
    findFirst.mockResolvedValue({
      id: "cfg-1",
      criterionWeights: {},
      categoryWeights: { Governance: 0.5 },
      criterionRequirementLevels: {},
      complexityThreshold: null,
      complexityMaxCcnThreshold: null,
      spectralRulesetSource: null,
    });

    const active = await getActiveScoringConfig();

    expect(active.config.categoryWeights).toEqual({
      ...FRONTEND_CATEGORY_WEIGHTS,
      Governance: 0.5,
    });
  });
});

describe("scoring defaults", () => {
  beforeEach(() => {
    findFirst.mockReset();
  });

  it("rates maintainability as a recommended criterion by default", async () => {
    findFirst.mockResolvedValueOnce(null);

    const active = await getActiveScoringConfig();

    expect(active.config.criterionConfigByCheckId.maintainability).toEqual({
      weight: 1,
      requirementLevel: "recommended",
    });
  });

  it("keeps a stored requirement level for maintainability", async () => {
    findFirst.mockResolvedValueOnce({
      id: "cfg-1",
      criterionWeights: { maintainability: 0.5 },
      categoryWeights: {},
      criterionRequirementLevels: { maintainability: "mandatory" },
      complexityThreshold: 15,
      complexityMaxCcnThreshold: 30,
      spectralRulesetSource: null,
    });

    const active = await getActiveScoringConfig();

    expect(active.id).toBe("cfg-1");
    expect(active.config.criterionConfigByCheckId.maintainability).toEqual({
      weight: 0.5,
      requirementLevel: "mandatory",
    });
  });
});

describe("DEFAULT_CATEGORY_WEIGHTS", () => {
  it("weights Maintainability at 0.15 and has no Software Quality category", () => {
    expect(DEFAULT_CATEGORY_WEIGHTS.Maintainability).toBe(0.15);
    expect(DEFAULT_CATEGORY_WEIGHTS).not.toHaveProperty("Software Quality");
    expect(Object.keys(DEFAULT_CATEGORY_WEIGHTS).sort()).toEqual([
      "Architecture",
      "Deployment & Operations",
      "Governance",
      "Maintainability",
      "Security",
    ]);
  });
});

describe("migrateLegacyCategoryWeights", () => {
  it("maps a Software Quality weight to Maintainability", () => {
    expect(
      migrateLegacyCategoryWeights({ Governance: 0.3, "Software Quality": 0.4 })
    ).toEqual({ Governance: 0.3, Maintainability: 0.4 });
  });

  it("keeps an existing Maintainability weight over the legacy one", () => {
    expect(
      migrateLegacyCategoryWeights({ Maintainability: 0.1, "Software Quality": 0.4 })
    ).toEqual({ Maintainability: 0.1 });
  });

  it("leaves weights without legacy keys unchanged", () => {
    const weights = { Governance: 0.2, Maintainability: 0.15 };
    expect(migrateLegacyCategoryWeights(weights)).toEqual(weights);
  });
});

describe("scoring configuration", () => {
  beforeEach(() => {
    findFirst.mockReset();
  });

  it("knows the Artifact Hub criterion: mandatory with weight 1, like the frontend", async () => {
    findFirst.mockResolvedValue(null);

    expect(DEFAULT_CRITERION_CONFIG_BY_CHECK_ID.artifacthub).toEqual({ weight: 1, requirementLevel: "mandatory" });
    expect((await getActiveScoringConfig()).config.criterionConfigByCheckId.artifacthub).toEqual({
      weight: 1,
      requirementLevel: "mandatory",
    });
  });

  it("applies a stored weight and requirement level to the Artifact Hub criterion", async () => {
    findFirst.mockResolvedValue({
      id: "cfg-1",
      criterionWeights: { artifacthub: 0.5 },
      categoryWeights: null,
      criterionRequirementLevels: { artifacthub: "recommended" },
      complexityThreshold: null,
      complexityMaxCcnThreshold: null,
      spectralRulesetSource: null,
    });

    const active = await getActiveScoringConfig();

    expect(active.id).toBe("cfg-1");
    expect(active.config.criterionConfigByCheckId.artifacthub).toEqual({ weight: 0.5, requirementLevel: "recommended" });
  });
});

describe("default criterion config", () => {
  it("includes the Maintenance contract criterion as recommended, like the frontend", () => {
    expect(DEFAULT_CRITERION_CONFIG_BY_CHECK_ID.maintenance).toEqual({ weight: 1, requirementLevel: "recommended" });
  });
});
