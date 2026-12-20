"use client";

import { Moon, Sun } from "lucide-react";

export function ThemeToggle() {
  function toggle() {
    const root = document.documentElement;
    const theme = root.dataset.theme === "dark" ? "light" : "dark";
    root.dataset.theme = theme;
    try {
      localStorage.setItem("koprice-theme", theme);
    } catch {
      // Storage can be blocked in private browsing. The current page still switches.
    }
  }

  return (
    <button type="button" aria-label="Toggle light and dark mode" onClick={toggle}
      title="Toggle light and dark mode" className="theme-switch grid size-10 shrink-0 place-items-center rounded-xl bg-[#233550] text-[#ffba73]">
      <Moon aria-hidden size={20} />
      <Sun aria-hidden size={20} />
    </button>
  );
}
