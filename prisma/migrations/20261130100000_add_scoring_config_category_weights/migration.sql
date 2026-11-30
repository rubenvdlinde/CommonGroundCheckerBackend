-- Databases created before 20261111120000_add_category_weights_to_scoring_config
-- was in the migration history can lack the column; IF NOT EXISTS keeps this
-- a no-op where it is already there.
ALTER TABLE "ScoringConfig" ADD COLUMN IF NOT EXISTS "categoryWeights" JSONB NOT NULL DEFAULT '{}';
