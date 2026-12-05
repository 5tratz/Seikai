import { Outlet } from "react-router-dom";

import { BackToTop } from "../components/BackToTop";
import { UpdateBanner } from "../components/UpdateBanner";
import { useTrackingEvents } from "../hooks/useTrackingEvents";
import { Sidebar } from "./Sidebar";
import { TopBar } from "./TopBar";

export function AppShell() {
  useTrackingEvents();

  return (
    <div className="flex h-full min-h-0">
      <Sidebar />
      <div className="flex min-w-0 flex-1 flex-col">
        <TopBar />
        <UpdateBanner />
        <main className="app-backdrop min-h-0 flex-1 overflow-y-auto">
          <div className="mx-auto w-full max-w-[1240px] px-10 pt-9 pb-16">
            <Outlet />
          </div>
        </main>
        <BackToTop />
      </div>
    </div>
  );
}
