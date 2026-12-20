import { StrictMode } from "react";
import { createRoot } from "react-dom/client";
import { MotionConfig } from "motion/react";
import { Toaster } from "react-hot-toast";

import App from "./App.jsx";
import "./global.css";

createRoot(document.getElementById("root")).render(
  <StrictMode>
    <MotionConfig reducedMotion="user">
      <App />
      <Toaster
        position="top-right"
        toastOptions={{
          style: {
            background: "#151C2C",
            color: "#F1F5F9",
            border: "1px solid #263247",
          },
          success: { iconTheme: { primary: "#22C55E", secondary: "#0B0F19" } },
          error: { iconTheme: { primary: "#EF4444", secondary: "#0B0F19" } },
        }}
      />
    </MotionConfig>
  </StrictMode>,
);
