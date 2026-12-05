import tailwindcss from "@tailwindcss/vite";
import react from "@vitejs/plugin-react";
import { defineConfig } from "vitest/config";

export default defineConfig({
  plugins: [react(), tailwindcss()],
  clearScreen: false,
  server: {
    port: 1420,
    strictPort: true,
    // Bind explicitly to IPv4: "localhost" can resolve to ::1 only, which the
    // Tauri dev URL and WebView2 do not always agree on.
    host: "127.0.0.1",
    watch: {
      // Tauri rebuilds its own side; watching it from Vite only causes churn.
      ignored: ["**/src-tauri/**"],
    },
  },
  build: {
    // WebView2 on Windows 10/11 is evergreen Chromium; this is a safe floor.
    target: "chrome120",
    sourcemap: false,
  },
  test: {
    environment: "jsdom",
    setupFiles: ["./src/test/setup.ts"],
    include: ["src/**/*.test.{ts,tsx}"],
    restoreMocks: true,
    // Thread workers run in-process. The fork pool is also fine in CI, but the
    // thread pool keeps tests runnable in restricted shells that deny spawn.
    pool: "threads",
  },
});
