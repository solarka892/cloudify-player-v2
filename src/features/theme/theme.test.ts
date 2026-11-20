import { describe, expect, it } from "vitest";
import { resolveTheme } from "@/features/theme/theme";

describe("resolveTheme", () => {
  it("keeps a chosen theme whatever the system says", () => {
    expect(resolveTheme("dark", true)).toBe("dark");
    expect(resolveTheme("light", false)).toBe("light");
  });

  it("follows the system when asked to", () => {
    expect(resolveTheme("system", true)).toBe("light");
    expect(resolveTheme("system", false)).toBe("dark");
  });
});
