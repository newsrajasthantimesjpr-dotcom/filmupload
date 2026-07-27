import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

const DEFAULT_PROJECT_ID = "0000000-0000-0000-0000-00000000000";

async function importLoadConfig() {
  vi.resetModules();
  const module = await import("./config");
  return module.loadConfig;
}

function unsetEnv(key: string): void {
  const { [key]: _removed, ...rest } = process.env;
  process.env = rest as NodeJS.ProcessEnv;
}

function jsonResponse(body: unknown): Response {
  return { json: async () => body } as unknown as Response;
}

describe("loadConfig", () => {
  const originalEnv = { ...process.env };

  beforeEach(() => {
    vi.spyOn(console, "error").mockImplementation(() => {});
  });

  afterEach(() => {
    process.env = { ...originalEnv };
    vi.unstubAllGlobals();
    vi.restoreAllMocks();
  });

  it("uses the values from env.json", async () => {
    process.env.STORAGE_GATEWAY_URL = "https://gateway.test";
    process.env.BASE_URL = "/app";
    const fetchMock = vi.fn().mockResolvedValue(
      jsonResponse({
        backend_host: "https://icp.test",
        backend_canister_id: "canister-from-json",
        project_id: "project-from-json",
        ii_derivation_origin: "https://origin.test",
      }),
    );
    vi.stubGlobal("fetch", fetchMock);

    const loadConfig = await importLoadConfig();
    await expect(loadConfig()).resolves.toEqual({
      backend_host: "https://icp.test",
      backend_canister_id: "canister-from-json",
      storage_gateway_url: "https://gateway.test",
      bucket_name: "default-bucket",
      project_id: "project-from-json",
      ii_derivation_origin: "https://origin.test",
    });
    expect(fetchMock).toHaveBeenCalledWith("/app/env.json");
  });

  it('treats "undefined" strings in env.json as unset', async () => {
    process.env.CANISTER_ID_BACKEND = "canister-from-env";
    process.env.STORAGE_GATEWAY_URL = "https://gateway.test";
    process.env.BASE_URL = "/";
    vi.stubGlobal(
      "fetch",
      vi.fn().mockResolvedValue(
        jsonResponse({
          backend_host: "undefined",
          backend_canister_id: "undefined",
          project_id: "undefined",
          ii_derivation_origin: "undefined",
        }),
      ),
    );

    const loadConfig = await importLoadConfig();
    await expect(loadConfig()).resolves.toEqual({
      backend_host: undefined,
      backend_canister_id: "canister-from-env",
      storage_gateway_url: "https://gateway.test",
      bucket_name: "default-bucket",
      project_id: DEFAULT_PROJECT_ID,
      ii_derivation_origin: undefined,
    });
  });

  it("falls back to a gateway placeholder when STORAGE_GATEWAY_URL is unset", async () => {
    process.env.BASE_URL = "/";
    unsetEnv("STORAGE_GATEWAY_URL");
    vi.stubGlobal(
      "fetch",
      vi.fn().mockResolvedValue(
        jsonResponse({
          backend_host: "https://icp.test",
          backend_canister_id: "canister-from-json",
          project_id: "project-from-json",
          ii_derivation_origin: "undefined",
        }),
      ),
    );

    const loadConfig = await importLoadConfig();
    await expect(loadConfig()).resolves.toMatchObject({
      storage_gateway_url: "nogateway",
    });
  });

  it("caches the config so env.json is only fetched once", async () => {
    process.env.BASE_URL = "/";
    const fetchMock = vi.fn().mockResolvedValue(
      jsonResponse({
        backend_host: "https://icp.test",
        backend_canister_id: "canister-from-json",
        project_id: "project-from-json",
        ii_derivation_origin: "undefined",
      }),
    );
    vi.stubGlobal("fetch", fetchMock);

    const loadConfig = await importLoadConfig();
    const first = await loadConfig();
    const second = await loadConfig();

    expect(second).toBe(first);
    expect(fetchMock).toHaveBeenCalledTimes(1);
  });

  it("falls back to defaults when env.json cannot be fetched", async () => {
    process.env.CANISTER_ID_BACKEND = "canister-from-env";
    process.env.BASE_URL = "/";
    vi.stubGlobal("fetch", vi.fn().mockRejectedValue(new Error("offline")));

    const loadConfig = await importLoadConfig();
    await expect(loadConfig()).resolves.toEqual({
      backend_host: undefined,
      backend_canister_id: "canister-from-env",
      storage_gateway_url: "https://blob.caffeine.ai",
      bucket_name: "default-bucket",
      project_id: DEFAULT_PROJECT_ID,
      ii_derivation_origin: undefined,
    });
  });

  it("does not cache the fallback config", async () => {
    process.env.CANISTER_ID_BACKEND = "canister-from-env";
    process.env.BASE_URL = "/";
    const fetchMock = vi.fn().mockRejectedValue(new Error("offline"));
    vi.stubGlobal("fetch", fetchMock);

    const loadConfig = await importLoadConfig();
    await loadConfig();
    await loadConfig();

    expect(fetchMock).toHaveBeenCalledTimes(2);
  });

  it("throws when neither env.json nor the environment provide a canister id", async () => {
    unsetEnv("CANISTER_ID_BACKEND");
    process.env.BASE_URL = "/";
    vi.stubGlobal("fetch", vi.fn().mockRejectedValue(new Error("offline")));

    const loadConfig = await importLoadConfig();
    await expect(loadConfig()).rejects.toThrow(
      "CANISTER_ID_BACKEND is not set",
    );
  });

  it('throws when env.json reports an "undefined" canister id and none is configured', async () => {
    unsetEnv("CANISTER_ID_BACKEND");
    process.env.BASE_URL = "/";
    vi.stubGlobal(
      "fetch",
      vi.fn().mockResolvedValue(
        jsonResponse({
          backend_host: "undefined",
          backend_canister_id: "undefined",
          project_id: "undefined",
          ii_derivation_origin: "undefined",
        }),
      ),
    );

    const loadConfig = await importLoadConfig();
    await expect(loadConfig()).rejects.toThrow(
      "CANISTER_ID_BACKEND is not set",
    );
  });
});
