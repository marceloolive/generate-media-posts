"use client";

import { PanelLeftIcon } from "lucide-react";
import { useLayoutEffect } from "react";

import { Button } from "@/components/ui/button";

/**
 * Opens and closes the side menu. The state lives on <html data-sidebar> so
 * CSS can react to it before React loads; a script in the layout restores it.
 */
export function SidebarToggle({ label }: { label: string }) {
  // React clears attributes it does not manage on the dev remount; re-apply the saved one.
  useLayoutEffect(() => {
    try {
      if (localStorage.getItem("sidebar") === "collapsed") {
        document.documentElement.setAttribute("data-sidebar", "collapsed");
      }
    } catch {
      /* storage unavailable: the menu stays open */
    }
  }, []);

  function toggle() {
    const root = document.documentElement;
    const collapsed = root.getAttribute("data-sidebar") === "collapsed";
    if (collapsed) root.removeAttribute("data-sidebar");
    else root.setAttribute("data-sidebar", "collapsed");
    try {
      localStorage.setItem("sidebar", collapsed ? "open" : "collapsed");
    } catch {
      /* the choice just lasts for this visit */
    }
  }

  return (
    <Button type="button" variant="ghost" size="icon" onClick={toggle} aria-label={label} title={label}>
      <PanelLeftIcon />
    </Button>
  );
}
