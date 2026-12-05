import { describe, expect, it } from "vitest";

import { describeError, isTauriRuntime } from "./system";

describe("describeError", () => {
  it("returns a plain string unchanged", () => {
    expect(describeError("profile is not public")).toBe("profile is not public");
  });

  it("reads the message from a Rust error payload", () => {
    expect(describeError({ code: "database_error", message: "database is locked" })).toBe(
      "database is locked",
    );
  });

  it("falls back to the Error message", () => {
    expect(describeError(new Error("network unreachable"))).toBe("network unreachable");
  });

  it("never returns an empty string", () => {
    expect(describeError({ code: "x", message: "" })).toBe("An unexpected error occurred.");
    expect(describeError(undefined)).toBe("An unexpected error occurred.");
  });
});

describe("isTauriRuntime", () => {
  it("is false in a plain browser environment", () => {
    expect(isTauriRuntime()).toBe(false);
  });
});
