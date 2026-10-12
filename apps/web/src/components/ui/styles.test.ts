import { describe, expect, it } from "vitest";
import { BUTTON, pillClass } from "./styles";

describe("единые стили", () => {
  it("активная таблетка чёрная, неактивная серая", () => {
    expect(pillClass(true)).toContain("bg-neutral-950");
    expect(pillClass(false)).toContain("bg-neutral-100");
    expect(pillClass(true)).not.toEqual(pillClass(false));
  });

  it("все кнопки — таблетки с общей базой", () => {
    for (const style of Object.values(BUTTON)) expect(style).toContain("rounded-full");
    expect(BUTTON.primary).toContain("bg-neutral-950");
    expect(BUTTON.danger).toContain("red");
  });
});
