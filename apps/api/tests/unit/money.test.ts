import { describe, it, expect } from "vitest";
import {
  addMoney,
  compareMoney,
  formatMoney,
  multiplyMoney,
  subtractMoney,
} from "../../src/shared/utils/money.js";

describe("NGN Money Utilities", () => {
  it("formats and computes exact two-decimal amounts without float drift", () => {
    expect(formatMoney(45000)).toBe("45000.00");
    expect(multiplyMoney("45000.00", 3)).toBe("135000.00");
    expect(addMoney("45000.10", "0.20")).toBe("45000.30");
    expect(subtractMoney("135000.00", "45000.00")).toBe("90000.00");
    expect(compareMoney("75000.00", "45000.00")).toBe(1);
    expect(compareMoney("45000.00", "45000.00")).toBe(0);
  });
});
