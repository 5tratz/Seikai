import { StrictMode } from "react";
import { createRoot } from "react-dom/client";

import { App } from "./app/App";
import "./styles/globals.css";

const container = document.getElementById("root");

if (!container) {
  throw new Error("Seikai could not find its root element (#root).");
}

createRoot(container).render(
  <StrictMode>
    <App />
  </StrictMode>,
);
