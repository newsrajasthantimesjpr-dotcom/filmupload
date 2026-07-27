import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import type { CreateActorOptions, ExternalBlob } from "./backend";

const createActorMock = vi.fn();
const fromURLMock = vi.fn((url: string) => ({ directURL: url }));
const putFileMock = vi.fn(async () => ({ hash: `sha256:${"a".repeat(64)}` }));
const getDirectURLMock = vi.fn(async (hash: string) => `https://blob/${hash}`);
const fetchRootKeyMock = vi.fn(async () => new Uint8Array());

vi.mock("./backend", () => ({
  createActor: (...args: unknown[]) => createActorMock(...args),
  ExternalBlob: {
    fromURL: (url: string) => fromURLMock(url),
  },
}));

vi.mock("@icp-sdk/core/agent", () => ({
  HttpAgent: class {
    public host?: string;
    constructor(options: { host?: string }) {
      this.host = options.host;
    }
    fetchRootKey = fetchRootKeyMock;
  },
}));

vi.mock("./utils/StorageClient", () => ({
  StorageClient: class {
    putFile = putFileMock;
    getDirectURL = getDirectURLMock;
  },
}));

type ActorCall = [
  string,
  (file: ExternalBlob) => Promise<Uint8Array>,
  (bytes: Uint8Array) => Promise<unknown>,
  CreateActorOptions & { processError: (error: unknown) => never },
];

async function importCreateActorWithConfig() {
  vi.resetModules();
  const module = await import("./config");
  return module.createActorWithConfig;
}

function stubEnvJson(backendHost: string): void {
  vi.stubGlobal(
    "fetch",
    vi.fn().mockResolvedValue({
      json: async () => ({
        backend_host: backendHost,
        backend_canister_id: "canister-1",
        project_id: "project-1",
        ii_derivation_origin: "undefined",
      }),
    }),
  );
}

describe("createActorWithConfig", () => {
  beforeEach(() => {
    process.env.BASE_URL = "/";
    process.env.STORAGE_GATEWAY_URL = "https://gateway.test";
    createActorMock.mockReturnValue({ actor: true });
    stubEnvJson("https://icp.test");
  });

  afterEach(() => {
    vi.unstubAllGlobals();
    vi.clearAllMocks();
  });

  it("creates the actor with the configured canister id", async () => {
    const createActorWithConfig = await importCreateActorWithConfig();
    await expect(createActorWithConfig()).resolves.toEqual({ actor: true });

    const [canisterId] = createActorMock.mock.calls[0] as ActorCall;
    expect(canisterId).toBe("canister-1");
    expect(fetchRootKeyMock).not.toHaveBeenCalled();
  });

  it("fetches the root key when talking to a local replica", async () => {
    stubEnvJson("http://localhost:4943");
    const createActorWithConfig = await importCreateActorWithConfig();
    await createActorWithConfig();
    expect(fetchRootKeyMock).toHaveBeenCalled();
  });

  it("prefixes uploaded file hashes with the deduplication sentinel", async () => {
    const createActorWithConfig = await importCreateActorWithConfig();
    await createActorWithConfig();

    const [, uploadFile] = createActorMock.mock.calls[0] as ActorCall;
    const bytes = new Uint8Array([1, 2, 3]);
    const onProgress = vi.fn();
    const result = await uploadFile({
      getBytes: async () => bytes,
      onProgress,
    } as unknown as ExternalBlob);

    expect(putFileMock).toHaveBeenCalledWith(bytes, onProgress);
    expect(new TextDecoder().decode(result)).toBe(
      `!caf!sha256:${"a".repeat(64)}`,
    );
  });

  it("strips the sentinel when resolving a stored file back to a URL", async () => {
    const createActorWithConfig = await importCreateActorWithConfig();
    await createActorWithConfig();

    const [, , downloadFile] = createActorMock.mock.calls[0] as ActorCall;
    const stored = new TextEncoder().encode("!caf!sha256:deadbeef");
    await expect(downloadFile(stored)).resolves.toEqual({
      directURL: "https://blob/sha256:deadbeef",
    });
    expect(getDirectURLMock).toHaveBeenCalledWith("sha256:deadbeef");
  });

  it("unwraps the inner message of agent errors", async () => {
    const createActorWithConfig = await importCreateActorWithConfig();
    await createActorWithConfig();

    const [, , , options] = createActorMock.mock.calls[0] as ActorCall;
    expect(() =>
      options.processError({
        message: "Call failed with message: 'Film not found'",
      }),
    ).toThrow("Film not found");
  });

  it("keeps the original message when no inner message is present", async () => {
    const createActorWithConfig = await importCreateActorWithConfig();
    await createActorWithConfig();

    const [, , , options] = createActorMock.mock.calls[0] as ActorCall;
    expect(() => options.processError({ message: "plain failure" })).toThrow(
      "plain failure",
    );
  });

  it("rethrows values that are not error-like", async () => {
    const createActorWithConfig = await importCreateActorWithConfig();
    await createActorWithConfig();

    const [, , , options] = createActorMock.mock.calls[0] as ActorCall;
    expect(() => options.processError("boom")).toThrow("boom");
  });
});
