import { StrictMode } from "react";
import { createRoot } from "react-dom/client";
import "./index.css";
import App from "./App.tsx";

createRoot(document.getElementById("root")!).render(
  <StrictMode>
    <div className="mx-4 flex min-h-dvh max-w-6xl flex-col sm:mx-auto">
      <App />
    </div>
  </StrictMode>,
);
