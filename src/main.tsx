import { StrictMode } from "react";
import { createRoot } from "react-dom/client";
import { App } from "./App";
import { SoundToggle } from "./SoundToggle";
import "./styles.css";

createRoot(document.getElementById("root")!).render(
  <StrictMode>
    <App />
    <SoundToggle />
  </StrictMode>,
);
