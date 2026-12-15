import { afterEach, describe, expect, it, vi } from "vitest";

const getSupabaseAdmin = vi.fn();
vi.mock("@/lib/diagnostico/supabase-server", () => ({ getSupabaseAdmin: () => getSupabaseAdmin() }));

import { handleResultGalleryPhoto } from "@/app/api/diagnostico/result/gallery/[token]/[place]/[position]/handler";

const TOKEN = "T".repeat(43);

afterEach(() => {
  getSupabaseAdmin.mockReset();
  vi.restoreAllMocks();
});

describe("the gallery photo handler", () => {
  it("refuses an unknown place or a bad position before it touches the database", async () => {
    for (const [place, position] of [
      ["secondary", "1"],
      ["predominant-looks", "0"],
      ["predominant-looks", "7"],
      ["secondary-looks", "5"],
      ["predominant-pieces-looks", "4"],
      ["secondary-accessories", "4"],
      ["inspiration-looks", "9"],
      ["inspiration-looks", "10"],
      ["predominant-looks", "09"],
      ["predominant-accessories", "x"],
      ["predominant-looks", "01"],
    ]) {
      const response = await handleResultGalleryPhoto({ token: TOKEN, place, position });
      expect(response.status, `${place}/${position}`).toBe(404);
      expect(await response.json()).toEqual({ error: { code: "NOT_FOUND", message: "Imagem não encontrada." } });
    }
    expect(getSupabaseAdmin).not.toHaveBeenCalled();
  });

  it("answers 500 with a generic body and does not log the token when the database fails", async () => {
    getSupabaseAdmin.mockImplementation(() => {
      throw new Error("database unreachable");
    });
    const logged = vi.spyOn(console, "error").mockImplementation(() => {});
    const response = await handleResultGalleryPhoto({ token: TOKEN, place: "predominant-looks", position: "1" });
    expect(response.status).toBe(500);
    const body = await response.text();
    expect(body).toContain("INTERNAL_ERROR");
    expect(body).not.toContain(TOKEN);
    expect(logged).toHaveBeenCalled();
    for (const call of logged.mock.calls) expect(call.map(String).join(" ")).not.toContain(TOKEN);
  });
});
