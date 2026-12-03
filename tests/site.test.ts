import { describe, expect, it } from "vitest";
import { adressePrivee, extraireSiren, lectureInterdite, texteBrut } from "@/lib/site";

describe("lecture de site", () => {
  it("trouve le numéro de société qu'un site britannique affiche", () => {
    expect(extraireSiren("Martin Joinery Ltd. Registered in England and Wales. Company No. 05098701. VAT No. GB 123 4567 89")).toBe("05098701");
    expect(extraireSiren("Registered in England & Wales number 5098701")).toBe("05098701");
    expect(extraireSiren("Company number: SC123456, registered office Glasgow")).toBe("SC123456");
    expect(extraireSiren("Company Registration Number 12345678")).toBe("12345678");
    expect(extraireSiren("Registered in Scotland No: SC 654321")).toBe("SC654321");
  });
  it("ignore un téléphone, un numéro de TVA ou un numéro quelconque", () => {
    expect(extraireSiren("Call us on 0113 245 6789")).toBeUndefined();
    expect(extraireSiren("VAT Registration Number 123456789")).toBeUndefined();
    expect(extraireSiren("Over 12345678 parts shipped by our company since 1990")).toBeUndefined();
  });
  it("retire scripts et balises", () => {
    expect(texteBrut("<p>Bonjour <b>vous</b></p><script>alert(1)</script>")).toBe("Bonjour vous");
  });
  it("respecte un robots.txt qui interdit tout", () => {
    expect(lectureInterdite("User-agent: *\nDisallow: /")).toBe(true);
    expect(lectureInterdite("User-agent: *\nDisallow: /admin")).toBe(false);
    expect(lectureInterdite("User-agent: Googlebot\nDisallow: /")).toBe(false);
  });
  it("refuse les adresses privées et locales", () => {
    for (const ip of ["127.0.0.1", "10.1.2.3", "192.168.0.10", "172.20.0.1", "169.254.169.254", "::1", "fd00::1"]) expect(adressePrivee(ip)).toBe(true);
    expect(adressePrivee("93.184.216.34")).toBe(false);
  });
});
