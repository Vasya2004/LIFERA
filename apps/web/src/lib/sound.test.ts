import { describe, expect, it } from "vitest";
import { ATTACK, COMPLETE_NOTES, MASTER_GAIN, PERFECT_NOTES, UNDO_NOTES, parseSoundSetting } from "./sound";

describe("звуки", () => {
  it("звук включён, пока пользователь явно не выключил", () => {
    expect(parseSoundSetting(null)).toBe(true);
    expect(parseSoundSetting("on")).toBe(true);
    expect(parseSoundSetting("off")).toBe(false);
  });

  it("все ноты в слышимом диапазоне и идут по возрастанию во времени", () => {
    for (const notes of [COMPLETE_NOTES, PERFECT_NOTES, UNDO_NOTES]) {
      for (const n of notes) {
        expect(n.freq).toBeGreaterThan(200);
        expect(n.freq).toBeLessThan(2000);
        expect(n.length).toBeGreaterThan(ATTACK);
      }
      expect(notes.map((n) => n.at)).toEqual([...notes.map((n) => n.at)].sort((a, b) => a - b));
    }
  });

  it("громкость умеренная", () => {
    expect(MASTER_GAIN).toBeLessThanOrEqual(0.2);
  });
});
