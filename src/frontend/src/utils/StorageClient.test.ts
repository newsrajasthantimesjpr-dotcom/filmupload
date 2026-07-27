import type { HttpAgent } from "@icp-sdk/core/agent";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { StorageClient } from "./StorageClient";

const GATEWAY = "https://gateway.test";
const BUCKET = "test-bucket";
const CANISTER_ID = "aaaaa-aa";
const PROJECT_ID = "project-1";

const VALID_HASH = `sha256:${"a".repeat(64)}`;

function createAgent(certificate = new Uint8Array([1, 2, 3])): HttpAgent {
  return {
    call: vi.fn().mockResolvedValue({
      response: {
        body: {
          certificate,
          tree: {},
        },
      },
    }),
  } as unknown as HttpAgent;
}

function createClient(agent: HttpAgent = createAgent()): StorageClient {
  return new StorageClient(BUCKET, GATEWAY, CANISTER_ID, PROJECT_ID, agent);
}

function okResponse(body: unknown = { status: "blob_complete" }): Response {
  return {
    ok: true,
    status: 200,
    statusText: "OK",
    json: async () => body,
    text: async () => JSON.stringify(body),
  } as unknown as Response;
}

// Makes the retry backoff instant so retry behaviour can be asserted quickly.
function skipBackoffDelays(): void {
  vi.spyOn(globalThis, "setTimeout").mockImplementation(((
    callback: () => void,
  ) => {
    queueMicrotask(callback);
    return 0;
  }) as unknown as typeof setTimeout);
}

function errorResponse(status: number, text = "boom"): Response {
  return {
    ok: false,
    status,
    statusText: "Error",
    json: async () => ({}),
    text: async () => text,
  } as unknown as Response;
}

describe("StorageClient.getDirectURL", () => {
  it("builds a gateway URL with encoded parameters", async () => {
    const url = await createClient().getDirectURL(VALID_HASH);
    expect(url).toBe(
      `${GATEWAY}/v1/blob/?blob_hash=${encodeURIComponent(VALID_HASH)}&owner_id=${CANISTER_ID}&project_id=${PROJECT_ID}`,
    );
  });

  it("rejects an empty hash", async () => {
    await expect(createClient().getDirectURL("")).rejects.toThrow(
      "Hash must not be empty",
    );
  });

  it("rejects a hash without the sha256 prefix", async () => {
    await expect(createClient().getDirectURL("a".repeat(64))).rejects.toThrow(
      /Invalid hash format\. Expected format/,
    );
  });

  it("rejects a hash of the wrong length", async () => {
    await expect(
      createClient().getDirectURL(`sha256:${"a".repeat(63)}`),
    ).rejects.toThrow(/Expected 64 hex characters/);
  });

  it("rejects a hash with non-hex characters", async () => {
    await expect(
      createClient().getDirectURL(`sha256:${"z".repeat(64)}`),
    ).rejects.toThrow(/only hex characters/);
  });
});

describe("StorageClient.putFile", () => {
  let fetchMock: ReturnType<typeof vi.fn>;

  beforeEach(() => {
    fetchMock = vi.fn().mockResolvedValue(okResponse());
    vi.stubGlobal("fetch", fetchMock);
    vi.spyOn(console, "warn").mockImplementation(() => {});
    vi.spyOn(console, "log").mockImplementation(() => {});
  });

  afterEach(() => {
    vi.unstubAllGlobals();
    vi.restoreAllMocks();
  });

  it("uploads the blob tree then the chunks and returns the root hash", async () => {
    const agent = createAgent();
    const { hash } = await createClient(agent).putFile(
      new Uint8Array([1, 2, 3, 4]),
    );

    expect(hash).toMatch(/^sha256:[0-9a-f]{64}$/);
    expect(agent.call).toHaveBeenCalledWith(CANISTER_ID, {
      methodName: "_caffeineStorageCreateCertificate",
      arg: expect.anything(),
    });

    const urls = fetchMock.mock.calls.map((call) => String(call[0]));
    expect(urls[0]).toBe(`${GATEWAY}/v1/blob-tree/`);
    expect(urls[1]).toContain(`${GATEWAY}/v1/chunk/?`);
    expect(urls[1]).toContain(`bucket_name=${BUCKET}`);
    expect(urls[1]).toContain(`project_id=${PROJECT_ID}`);
    expect(urls[1]).toContain("chunk_index=0");
  });

  it("is deterministic: identical bytes produce the same hash", async () => {
    const client = createClient();
    const first = await client.putFile(new Uint8Array([9, 9, 9]));
    const second = await client.putFile(new Uint8Array([9, 9, 9]));
    const third = await client.putFile(new Uint8Array([9, 9, 8]));

    expect(first.hash).toBe(second.hash);
    expect(third.hash).not.toBe(first.hash);
  });

  it("splits large payloads into 1MiB chunks and reports progress", async () => {
    const bytes = new Uint8Array(1024 * 1024 * 2 + 10);
    const onProgress = vi.fn();

    await createClient().putFile(bytes, onProgress);

    const chunkCalls = fetchMock.mock.calls.filter((call) =>
      String(call[0]).includes("/v1/chunk/"),
    );
    expect(chunkCalls).toHaveLength(3);
    expect(onProgress).toHaveBeenCalledTimes(3);
    expect(onProgress).toHaveBeenLastCalledWith(100);
  });

  it("sends the certificate bytes with the blob tree", async () => {
    await createClient(createAgent(new Uint8Array([7, 8]))).putFile(
      new Uint8Array([1]),
    );

    const body = JSON.parse(String(fetchMock.mock.calls[0][1].body));
    expect(body.auth.OwnerEgressSignature).toEqual([7, 8]);
    expect(body.bucket_name).toBe(BUCKET);
    expect(body.num_blob_bytes).toBe(1);
    expect(body.blob_tree.tree_type).toBe("DSBMTWH");
    expect(body.headers).toEqual([
      "Content-Length: 1",
      "Content-Type: application/octet-stream",
    ]);
  });

  it("fails when the agent does not return a v3 response body", async () => {
    const agent = {
      call: vi.fn().mockResolvedValue({ response: { body: null } }),
    } as unknown as HttpAgent;

    await expect(
      createClient(agent).putFile(new Uint8Array([1])),
    ).rejects.toThrow("Expected v3 response body");
    expect(fetchMock).not.toHaveBeenCalled();
  });

  it("does not retry client errors from the gateway", async () => {
    fetchMock.mockResolvedValue(errorResponse(400, "bad request"));

    await expect(createClient().putFile(new Uint8Array([1]))).rejects.toThrow(
      /Failed to upload blob tree: 400/,
    );
    expect(fetchMock).toHaveBeenCalledTimes(1);
  });

  it("retries server errors and succeeds once the gateway recovers", async () => {
    skipBackoffDelays();
    fetchMock
      .mockResolvedValueOnce(errorResponse(503))
      .mockResolvedValue(okResponse());

    await expect(createClient().putFile(new Uint8Array([1]))).resolves.toEqual({
      hash: expect.stringMatching(/^sha256:/),
    });

    const treeCalls = fetchMock.mock.calls.filter(
      (call) => String(call[0]) === `${GATEWAY}/v1/blob-tree/`,
    );
    expect(treeCalls).toHaveLength(2);
  });

  it("gives up after exhausting retries on chunk uploads", async () => {
    skipBackoffDelays();
    fetchMock.mockImplementation(async (url: string) =>
      String(url).includes("/v1/chunk/")
        ? errorResponse(500)
        : okResponse({ status: "ok" }),
    );

    await expect(createClient().putFile(new Uint8Array([1]))).rejects.toThrow(
      /Failed to upload chunk 0: 500/,
    );

    const chunkCalls = fetchMock.mock.calls.filter((call) =>
      String(call[0]).includes("/v1/chunk/"),
    );
    expect(chunkCalls).toHaveLength(4);
  });

  it("does not retry validation-style errors surfaced by the gateway", async () => {
    skipBackoffDelays();
    fetchMock.mockRejectedValue(new Error("invalid payload"));

    await expect(createClient().putFile(new Uint8Array([1]))).rejects.toThrow(
      "invalid payload",
    );
    expect(fetchMock).toHaveBeenCalledTimes(1);
  });

  it("retries transient network failures", async () => {
    skipBackoffDelays();
    fetchMock
      .mockRejectedValueOnce(new Error("network error"))
      .mockResolvedValue(okResponse());

    await expect(createClient().putFile(new Uint8Array([1]))).resolves.toEqual({
      hash: expect.stringMatching(/^sha256:/),
    });
  });
});
