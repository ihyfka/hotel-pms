import { describe, expect, it } from "vitest";
import { assertSeedAllowed } from "../../src/db/seeds/index.js";

describe("demo database seed", () => {
  it("refuses to run in production", () => {
    expect(() => assertSeedAllowed("production")).toThrow(
      "The demo database seed cannot run in production.",
    );
  });

  it("allows development and staging environments", () => {
    expect(() => assertSeedAllowed("development")).not.toThrow();
    expect(() => assertSeedAllowed("staging")).not.toThrow();
  });
});
