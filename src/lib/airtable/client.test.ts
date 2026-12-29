import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { listerBrut } from "./client";

describe("lecture interrompue par Next (pré-chargement abandonné)", () => {
  beforeEach(() => {
    vi.stubEnv("AIRTABLE_TOKEN", "faux");
    vi.stubEnv("AIRTABLE_MODE", "normal");
    vi.stubEnv("AIRTABLE_BASE_ID", "appFAUX");
  });
  afterEach(() => {
    vi.unstubAllEnvs();
    vi.unstubAllGlobals();
    vi.restoreAllMocks();
  });

  it("n'est ni relancée ni signalée comme une panne", async () => {
    const interruption = Object.assign(new Error("During prerendering, fetch() rejects"), { digest: "HANGING_PROMISE_REJECTION" });
    const fetch = vi.fn().mockRejectedValue(interruption);
    vi.stubGlobal("fetch", fetch);
    const log = vi.spyOn(console, "error").mockImplementation(() => {});
    await expect(listerBrut("campagnes")).rejects.toBe(interruption);
    expect(fetch).toHaveBeenCalledTimes(1);
    expect(log).not.toHaveBeenCalled();
  });
});
