import { describe, expect, it } from "vitest";
import { passwordProblem } from "./password";

describe("новый пароль", () => {
  it("не принимает короткий пароль", () => {
    expect(passwordProblem("short", "short")).toContain("не короче 8");
  });

  it("не принимает разные пароли", () => {
    expect(passwordProblem("longenough1", "longenough2")).toBe("Пароли не совпадают.");
  });

  it("принимает подходящий пароль", () => {
    expect(passwordProblem("longenough1", "longenough1")).toBeNull();
  });
});
