import { describe, expect, it } from "vitest";
import { deviceFor, isAutomated, shouldCountVisit } from "./site-visits";

describe("comptage des visites", () => {
  it("compte les pages du site en ligne", () => {
    expect(shouldCountVisit("msl-itech.com", "/", false)).toBe(true);
    expect(shouldCountVisit("www.msl-itech.com", "/blog", false)).toBe(true);
  });

  it("ne compte ni l'aperçu, ni l'espace admin, ni le trafic interne", () => {
    expect(shouldCountVisit("localhost", "/", false)).toBe(false);
    expect(shouldCountVisit("msl-itech-v2.lovable.app", "/", false)).toBe(false);
    expect(shouldCountVisit("msl-itech.com", "/admin", false)).toBe(false);
    expect(shouldCountVisit("msl-itech.com", "/admin/connexion", false)).toBe(false);
    expect(shouldCountVisit("msl-itech.com", "/", true)).toBe(false);
  });

  it("ignore les robots et les navigateurs automatisés", () => {
    expect(isAutomated("Mozilla/5.0 (compatible; Googlebot/2.1)", false)).toBe(true);
    expect(isAutomated("Mozilla/5.0 Chrome/130.0 Safari/537.36", true)).toBe(true);
    expect(isAutomated("Mozilla/5.0 (iPhone) Safari/604.1", false)).toBe(false);
  });

  it("classe l'appareil selon la largeur d'écran", () => {
    expect(deviceFor(390)).toBe("mobile");
    expect(deviceFor(800)).toBe("tablette");
    expect(deviceFor(1366)).toBe("ordinateur");
  });
});
