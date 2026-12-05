import { describe, expect, it } from "vitest";

import handlersSource from "../../src-tauri/src/lib.rs?raw";

/**
 * Guards the one seam a type checker cannot see: `invoke("name")` is a string, so
 * a renamed or forgotten Rust command fails only at runtime. This reads every
 * frontend source file at build time and requires a matching entry in the Tauri
 * handler list.
 */

const sources = import.meta.glob("/src/**/*.{ts,tsx}", {
  query: "?raw",
  import: "default",
  eager: true,
}) as Record<string, string>;

const invoked = new Set<string>();

for (const [path, source] of Object.entries(sources)) {
  if (path.includes(".test.")) {
    continue;
  }

  for (const match of source.matchAll(/invoke(?:<[^>]*>)?\("([a-z0-9_]+)"/g)) {
    invoked.add(match[1]!);
  }
}

const handlers = new Set(
  [...handlersSource.matchAll(/commands::[a-z_]+::([a-z0-9_]+)/g)].map((match) => match[1]!),
);

describe("command wiring", () => {
  it("finds commands on both sides", () => {
    expect(invoked.size).toBeGreaterThan(30);
    expect(handlers.size).toBeGreaterThan(30);
  });

  it("registers a Rust handler for every command the interface invokes", () => {
    const missing = [...invoked].filter((name) => !handlers.has(name)).sort();
    expect(missing).toEqual([]);
  });
});
