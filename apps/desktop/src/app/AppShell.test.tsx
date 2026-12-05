import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { render, screen, within } from "@testing-library/react";
import { MemoryRouter, Route, Routes } from "react-router-dom";
import { describe, expect, it } from "vitest";

import { AppShell } from "./AppShell";

function renderShell(initialPath = "/") {
  // The sidebar reads the linked account; without the Tauri runtime that query
  // fails, which is exactly the state a browser preview is in.
  const queryClient = new QueryClient({
    defaultOptions: { queries: { retry: false, gcTime: 0 } },
  });

  return render(
    <QueryClientProvider client={queryClient}>
      <MemoryRouter initialEntries={[initialPath]}>
        <Routes>
          <Route element={<AppShell />}>
            <Route index element={<div>dashboard-outlet</div>} />
            <Route path="library" element={<div>library-outlet</div>} />
          </Route>
        </Routes>
      </MemoryRouter>
    </QueryClientProvider>,
  );
}

describe("AppShell", () => {
  it("renders the navigation rail and the routed screen", () => {
    renderShell();

    expect(screen.getByRole("navigation", { name: "Main" })).toBeTruthy();
    expect(screen.getByText("dashboard-outlet")).toBeTruthy();
    expect(screen.getByText("SEIKAI")).toBeTruthy();
  });

  it("marks the active rail item for assistive technology", () => {
    renderShell("/library");

    const link = screen.getByRole("link", { name: /game library/i });
    expect(link.getAttribute("aria-current")).toBe("page");
    expect(screen.getByText("library-outlet")).toBeTruthy();
  });

  it("names the current section in the top bar", () => {
    renderShell("/library");

    const banner = screen.getByRole("banner");
    expect(within(banner).getByText("Game Library")).toBeTruthy();
  });

  it("keeps the Valve disclaimer visible when no account is linked", () => {
    renderShell();
    expect(screen.getByText(/not affiliated with valve/i)).toBeTruthy();
  });
});
