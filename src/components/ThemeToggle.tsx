"use client";

import { useEffect, useState } from "react";

type Theme = "light" | "dark";

function applyTheme(theme: Theme) {
  document.documentElement.classList.toggle("dark", theme === "dark");
  try {
    localStorage.setItem("yn-theme", theme);
  } catch {
    // ignore
  }
}

export function ThemeToggle() {
  const [theme, setTheme] = useState<Theme>("light");

  useEffect(() => {
    const stored = localStorage.getItem("yn-theme");
    const next: Theme = stored === "dark" ? "dark" : "light";
    setTheme(next);
    applyTheme(next);
  }, []);

  const toggle = () => {
    const next: Theme = theme === "light" ? "dark" : "light";
    setTheme(next);
    applyTheme(next);
  };

  return (
    <button
      type="button"
      onClick={toggle}
      aria-label={theme === "light" ? "Switch to dark mode" : "Switch to light mode"}
      title={theme === "light" ? "Dark mode" : "Light mode"}
      className="grid h-8 w-8 place-items-center rounded-md text-yn-muted transition-colors hover:bg-yn-hover hover:text-yn-text"
    >
      {theme === "light" ? (
        <svg viewBox="0 0 24 24" className="h-[15px] w-[15px] fill-current" aria-hidden>
          <path d="M12.1 22a9.9 9.9 0 0 1-1.4-19.7 1 1 0 0 1 1.1 1.4A7.9 7.9 0 1 0 20.2 14a1 1 0 0 1 1.4 1.1A9.9 9.9 0 0 1 12.1 22z" />
        </svg>
      ) : (
        <svg viewBox="0 0 24 24" className="h-[15px] w-[15px] fill-current" aria-hidden>
          <path d="M12 4.5a1 1 0 0 1 1 1V7a1 1 0 1 1-2 0V5.5a1 1 0 0 1 1-1zm0 11a3.5 3.5 0 1 0 0-7 3.5 3.5 0 0 0 0 7zm7.5-2.5a1 1 0 0 1 0 2H18a1 1 0 1 1 0-2h1.5zM7 13a1 1 0 1 1 0 2H5.5a1 1 0 1 1 0-2H7zm9.95-5.45a1 1 0 0 1 0 1.4l-1.06 1.06a1 1 0 1 1-1.4-1.4l1.05-1.06a1 1 0 0 1 1.41 0zM8.51 14.99a1 1 0 0 1 0 1.4l-1.06 1.06a1 1 0 0 1-1.4-1.4l1.05-1.06a1 1 0 0 1 1.41 0zm8.48 0 1.06 1.06a1 1 0 0 1-1.4 1.4l-1.06-1.05a1 1 0 0 1 1.4-1.41zM8.51 7.55l1.06 1.06a1 1 0 0 1-1.4 1.4L7.1 8.95a1 1 0 0 1 1.41-1.4zM12 17a1 1 0 0 1 1 1v1.5a1 1 0 1 1-2 0V18a1 1 0 0 1 1-1z" />
        </svg>
      )}
    </button>
  );
}
