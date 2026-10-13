import { describe, expect, it } from "vitest";
import { BUTTON, CARD, INPUT_CLASS, pillClass } from "./styles";

describe("единые стили", () => {
  it("активная таблетка контрастная, неактивная стеклянная", () => {
    expect(pillClass(true)).toContain("--h-pill-bg");
    expect(pillClass(false)).toContain("--h-chip");
    expect(pillClass(true)).not.toEqual(pillClass(false));
  });

  it("все кнопки — таблетки с общей базой", () => {
    for (const style of Object.values(BUTTON)) expect(style).toContain("rounded-full");
    expect(BUTTON.primary).toContain("--h-accent");
    expect(BUTTON.danger).toContain("red");
  });

  it("карточка и поле берут цвета из переменных стекла", () => {
    expect(CARD).toBe("h-glass");
    expect(INPUT_CLASS).toContain("--h-border");
  });
});
