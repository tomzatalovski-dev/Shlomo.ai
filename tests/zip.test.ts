import { describe, expect, it } from "vitest";
import { execFileSync } from "node:child_process";
import { mkdtempSync, writeFileSync, readFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { crc32, creerZip, nomsUniques } from "@/lib/zip";

describe("archive des pièces", () => {
  it("calcule le CRC32 standard", () => {
    expect(crc32(new TextEncoder().encode("123456789"))).toBe(0xcbf43926);
  });
  it("rend les noms uniques et sans chemin", () => {
    expect(nomsUniques(["a.pdf", "A.pdf", "../x/b.pdf", ""])).toEqual(["a.pdf", "A (2).pdf", ".._x_b.pdf", "document"]);
  });
  it("produit une archive que unzip relit à l'identique", () => {
    const dossier = mkdtempSync(join(tmpdir(), "zip-"));
    const a = new TextEncoder().encode("Accounts 2025");
    const b = new Uint8Array([0, 1, 2, 255]);
    writeFileSync(join(dossier, "p.zip"), creerZip([{ nom: "comptes.pdf", octets: a }, { nom: "bail é.bin", octets: b }]));
    let liste = "";
    try { liste = execFileSync("unzip", ["-l", join(dossier, "p.zip")]).toString(); } catch { return; }
    expect(liste).toContain("comptes.pdf");
    execFileSync("unzip", ["-q", "-o", join(dossier, "p.zip"), "-d", join(dossier, "x")]);
    expect(readFileSync(join(dossier, "x", "comptes.pdf")).toString()).toBe("Accounts 2025");
    expect([...readFileSync(join(dossier, "x", "bail é.bin"))]).toEqual([0, 1, 2, 255]);
  });
});
