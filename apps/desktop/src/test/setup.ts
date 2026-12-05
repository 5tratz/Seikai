import { cleanup } from "@testing-library/react";
import { afterEach } from "vitest";

// Testing Library's automatic cleanup relies on globals being enabled, which
// this project keeps off on purpose.
afterEach(() => {
  cleanup();
});
