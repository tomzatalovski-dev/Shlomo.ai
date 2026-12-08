import { describe, expect, it } from "vitest";
import { origineSure } from "@/lib/origine";

describe("adresse des liens envoyés", () => {
  it("garde le site et ses versions de test", () => {
    expect(origineSure("https://shlomo-ai.vercel.app/api/mandat")).toBe("https://shlomo-ai.vercel.app");
    expect(origineSure("https://shlomo.uk/api/retrouver")).toBe("https://shlomo.uk");
    expect(origineSure("https://shlomo-ai-git-essai-elx-team.vercel.app/x")).toBe("https://shlomo-ai-git-essai-elx-team.vercel.app");
    expect(origineSure("http://localhost:3000/x")).toBe("http://localhost:3000");
  });
  it("refuse un hôte inconnu, même s'il imite le nom", () => {
    expect(origineSure("https://pirate.example/api/retrouver")).toBe("https://shlomo-ai.vercel.app");
    expect(origineSure("https://shlomo-ai.vercel.app.pirate.example/")).toBe("https://shlomo-ai.vercel.app");
    expect(origineSure("https://shlomo-ai-x-elx-team.vercel.app.pirate.io/")).toBe("https://shlomo-ai.vercel.app");
  });
});
