"use client";

import { MoonIcon, SunIcon } from "lucide-react";
import { useLayoutEffect } from "react";

import { Button } from "@/components/ui/button";

/**
 * Switches between the light and dark theme. With no saved choice the page
 * follows the system. Both icons are always rendered and CSS shows the one for
 * the active theme, so server and client markup never differ.
 */
export function ThemeToggle({ label }: { label: string }) {
  // React clears attributes it does not manage on the dev remount; re-apply the saved one.
  useLayoutEffect(() => {
    try {
      const saved = localStorage.getItem("theme");
      if (saved === "light" || saved === "dark") {
        document.documentElement.setAttribute("data-theme", saved);
      }
    } catch {
      /* storage unavailable: the system theme stays */
    }
  }, []);

  function toggle() {
    const root = document.documentElement;
    const current =
      root.getAttribute("data-theme") ??
      (window.matchMedia("(prefers-color-scheme: dark)").matches ? "dark" : "light");
    const next = current === "dark" ? "light" : "dark";
    root.setAttribute("data-theme", next);
    try {
      localStorage.setItem("theme", next);
    } catch {
      /* the choice just lasts for this visit */
    }
  }

  return (
    <Button type="button" variant="outline" size="icon" className="rounded-full" onClick={toggle} aria-label={label} title={label}>
      {/* The icon shows the theme you will get: a moon in light, a sun in dark. */}
      <MoonIcon className="in-data-[theme=dark]:hidden [@media(prefers-color-scheme:dark)]:in-[:root:not([data-theme=light])]:hidden" />
      <SunIcon className="hidden in-data-[theme=dark]:block [@media(prefers-color-scheme:dark)]:in-[:root:not([data-theme=light])]:block" />
    </Button>
  );
}
