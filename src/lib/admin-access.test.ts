import { describe, expect, it } from "vitest";
import { reasonForStatus } from "./admin-access";

describe("accès admin par mot de passe", () => {
  it("un refus du serveur (401) est un mauvais mot de passe", () => {
    expect(reasonForStatus(401)).toBe("wrong-password");
  });
  it("un mot de passe non défini (503) n'est pas confondu avec un mauvais mot de passe", () => {
    expect(reasonForStatus(503)).toBe("not-configured");
  });
  it("toute autre erreur est une panne, jamais un accès accordé", () => {
    expect(reasonForStatus(500)).toBe("unavailable");
  });
});
