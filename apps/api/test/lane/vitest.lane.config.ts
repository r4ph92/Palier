import { defineConfig } from 'vitest/config';

// Opt-in: runs against a running lane API and its database (PALIER_LANE_API, PALIER_LANE_DB_CONTAINER, PALIER_LANE_DB).
export default defineConfig({
  test: {
    include: ['test/lane/**/*.lane.test.ts'],
    testTimeout: 60_000,
  },
});
