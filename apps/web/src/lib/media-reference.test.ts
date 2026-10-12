import { describe, expect, it } from "vitest";
import { mediaPath, toStoredMediaReference } from "./media-reference";

describe("приватные ссылки на медиа", () => {
  it("читает внутреннюю ссылку media", () => {
    expect(mediaPath("media:user-id/folder/photo.jpg")).toBe("user-id/folder/photo.jpg");
  });

  it("переводит старую публичную ссылку в хранимый путь", () => {
    expect(
      toStoredMediaReference(
        "https://project.supabase.co/storage/v1/object/public/media/user-id/photo%201.jpg",
      ),
    ).toBe("media:user-id/photo 1.jpg");
  });

  it("извлекает путь из временной signed URL без query", () => {
    expect(
      mediaPath(
        "https://project.supabase.co/storage/v1/object/sign/media/user-id/photo.jpg?token=secret",
      ),
    ).toBe("user-id/photo.jpg");
  });

  it("не изменяет внешнюю картинку", () => {
    const url = "https://images.example.com/photo.jpg";
    expect(mediaPath(url)).toBeNull();
    expect(toStoredMediaReference(url)).toBe(url);
  });

  it("безопасно отклоняет пустые и повреждённые ссылки", () => {
    expect(mediaPath("media:")).toBeNull();
    expect(mediaPath("https://project.supabase.co/storage/v1/object/sign/media/%E0%A4%A"))
      .toBeNull();
    expect(mediaPath(null)).toBeNull();
  });
});
