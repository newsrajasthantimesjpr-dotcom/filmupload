import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import {
  clearSessionParameter,
  getPersistedUrlParameter,
  getSecretFromHash,
  getSecretParameter,
  getSessionParameter,
  getUrlParameter,
  storeSessionParameter,
} from "./urlParams";

function setLocation(url: string): void {
  window.history.replaceState(null, "", url);
}

describe("getUrlParameter", () => {
  beforeEach(() => {
    setLocation("/");
  });

  it("reads a parameter from the query string", () => {
    setLocation("/page?token=abc&other=1");
    expect(getUrlParameter("token")).toBe("abc");
  });

  it("reads a parameter from a hash query string", () => {
    setLocation("/#/dashboard?token=hash-value");
    expect(getUrlParameter("token")).toBe("hash-value");
  });

  it("prefers the query string over the hash", () => {
    setLocation("/?token=query#/dashboard?token=hash");
    expect(getUrlParameter("token")).toBe("query");
  });

  it("returns an empty string for a parameter present without a value", () => {
    setLocation("/?token=");
    expect(getUrlParameter("token")).toBe("");
  });

  it("returns null when the parameter is missing entirely", () => {
    setLocation("/#/dashboard?other=1");
    expect(getUrlParameter("token")).toBeNull();
  });

  it("returns null when the hash has no query string", () => {
    setLocation("/#/dashboard");
    expect(getUrlParameter("token")).toBeNull();
  });
});

describe("session parameter helpers", () => {
  beforeEach(() => {
    sessionStorage.clear();
  });

  afterEach(() => {
    vi.restoreAllMocks();
  });

  it("stores and retrieves a value", () => {
    storeSessionParameter("key", "value");
    expect(getSessionParameter("key")).toBe("value");
  });

  it("returns null for an unknown key", () => {
    expect(getSessionParameter("missing")).toBeNull();
  });

  it("removes a stored value", () => {
    storeSessionParameter("key", "value");
    clearSessionParameter("key");
    expect(getSessionParameter("key")).toBeNull();
  });

  it("does not throw when sessionStorage writes fail", () => {
    const warn = vi.spyOn(console, "warn").mockImplementation(() => {});
    vi.spyOn(Storage.prototype, "setItem").mockImplementation(() => {
      throw new Error("quota exceeded");
    });
    expect(() => storeSessionParameter("key", "value")).not.toThrow();
    expect(warn).toHaveBeenCalled();
  });

  it("returns null when sessionStorage reads fail", () => {
    const warn = vi.spyOn(console, "warn").mockImplementation(() => {});
    vi.spyOn(Storage.prototype, "getItem").mockImplementation(() => {
      throw new Error("blocked");
    });
    expect(getSessionParameter("key")).toBeNull();
    expect(warn).toHaveBeenCalled();
  });

  it("does not throw when sessionStorage removal fails", () => {
    const warn = vi.spyOn(console, "warn").mockImplementation(() => {});
    vi.spyOn(Storage.prototype, "removeItem").mockImplementation(() => {
      throw new Error("blocked");
    });
    expect(() => clearSessionParameter("key")).not.toThrow();
    expect(warn).toHaveBeenCalled();
  });
});

describe("getPersistedUrlParameter", () => {
  beforeEach(() => {
    sessionStorage.clear();
    setLocation("/");
  });

  it("persists a value found in the URL", () => {
    setLocation("/?token=from-url");
    expect(getPersistedUrlParameter("token")).toBe("from-url");
    expect(getSessionParameter("token")).toBe("from-url");
  });

  it("persists under a custom storage key", () => {
    setLocation("/?token=from-url");
    expect(getPersistedUrlParameter("token", "adminToken")).toBe("from-url");
    expect(getSessionParameter("adminToken")).toBe("from-url");
    expect(getSessionParameter("token")).toBeNull();
  });

  it("falls back to the session value when the URL has none", () => {
    storeSessionParameter("token", "from-session");
    expect(getPersistedUrlParameter("token")).toBe("from-session");
  });

  it("returns null when neither URL nor session has the value", () => {
    expect(getPersistedUrlParameter("token")).toBeNull();
  });
});

describe("getSecretFromHash", () => {
  beforeEach(() => {
    sessionStorage.clear();
    setLocation("/");
  });

  it("extracts a secret from the hash and persists it", () => {
    setLocation("/app#secret=s3cret");
    expect(getSecretFromHash("secret")).toBe("s3cret");
    expect(getSessionParameter("secret")).toBe("s3cret");
  });

  it("strips the secret from a hash that also holds a route and other parameters", () => {
    setLocation("/app#?secret=s3cret&other=value");
    expect(getSecretFromHash("secret")).toBe("s3cret");
    expect(window.location.hash).toBe("#?other=value");
  });

  it("removes the hash entirely when the secret was its only parameter", () => {
    setLocation("/app#?secret=s3cret");
    expect(getSecretFromHash("secret")).toBe("s3cret");
    expect(window.location.hash).toBe("");
  });

  it("does not find a secret placed after a route path in the hash", () => {
    setLocation("/app#/dashboard?secret=s3cret");
    expect(getSecretFromHash("secret")).toBeNull();
  });

  it("returns the session value without touching the URL", () => {
    storeSessionParameter("secret", "cached");
    setLocation("/app#secret=fresh");
    expect(getSecretFromHash("secret")).toBe("cached");
    expect(window.location.hash).toBe("#secret=fresh");
  });

  it("returns null when there is no hash", () => {
    expect(getSecretFromHash("secret")).toBeNull();
  });

  it("returns null when the hash does not contain the secret", () => {
    setLocation("/app#/dashboard?other=value");
    expect(getSecretFromHash("secret")).toBeNull();
    expect(window.location.hash).toBe("#/dashboard?other=value");
  });

  it("leaves a hash without a query separator untouched", () => {
    setLocation("/app#secret=only");
    expect(getSecretFromHash("secret")).toBe("only");
    expect(window.location.hash).toBe("#secret=only");
  });
});

describe("getSecretParameter", () => {
  beforeEach(() => {
    sessionStorage.clear();
    setLocation("/");
  });

  it("delegates to the hash lookup", () => {
    setLocation("/app#adminToken=tok");
    expect(getSecretParameter("adminToken")).toBe("tok");
  });
});
