import { createRoot } from "react-dom/client";
import App from "./App.tsx";
import "./index.css";

// Globally prevent mouse scroll wheel from changing number input values across all forms
window.addEventListener(
  "wheel",
  (e) => {
    const active = document.activeElement;
    if (active instanceof HTMLInputElement && active.type === "number") {
      active.blur();
    }
    const target = e.target;
    if (target instanceof HTMLInputElement && target.type === "number") {
      target.blur();
    }
  },
  { passive: true }
);

createRoot(document.getElementById("root")!).render(<App />);