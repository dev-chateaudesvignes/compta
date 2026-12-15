import { afterEach, describe, expect, it, vi } from "vitest";
import { echecConnexion, effacerEchecs, minutesDeBlocage } from "./essais-connexion";

const MIN = 60_000;
afterEach(() => vi.unstubAllEnvs());

describe("blocage de la connexion (X-01)", () => {
  it("3 essais, puis 15 minutes, par adresse", () => {
    vi.stubEnv("CONNEXION_BLOCAGE_MINUTES", "");
    for (let i = 0; i < 2; i++) echecConnexion("a", 0);
    expect(minutesDeBlocage("a", 0)).toBe(0);
    echecConnexion("a", 0);
    expect(minutesDeBlocage("a", 0)).toBe(15);
    expect(minutesDeBlocage("b", 0)).toBe(0);
    expect(minutesDeBlocage("a", 14.5 * MIN)).toBe(1);
    expect(minutesDeBlocage("a", 15 * MIN)).toBe(0);
  });
  it("une connexion réussie remet à zéro ; durée réglable", () => {
    for (let i = 0; i < 2; i++) echecConnexion("c", 0);
    effacerEchecs("c");
    echecConnexion("c", 0);
    expect(minutesDeBlocage("c", 0)).toBe(0);
    vi.stubEnv("CONNEXION_BLOCAGE_MINUTES", "0");
    for (let i = 0; i < 5; i++) echecConnexion("d", 0);
    expect(minutesDeBlocage("d", 0)).toBe(0);
  });
});
