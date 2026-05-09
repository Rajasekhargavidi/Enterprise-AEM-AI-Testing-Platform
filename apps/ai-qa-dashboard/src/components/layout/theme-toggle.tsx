"use client";

// AI Generated Code by Deloitte + Cursor (BEGIN)

import { Moon, Sun } from "lucide-react";
import { useTheme } from "next-themes";

import { Button } from "@/components/ui/button";

export function ThemeToggle() {
  const { setTheme, theme, resolvedTheme } = useTheme();

  const isDark =
    resolvedTheme === "dark" || (theme === "system" && resolvedTheme === "dark");

  return (
    <Button
      type="button"
      variant="outline"
      size="icon"
      aria-label="Toggle color theme"
      onClick={() => setTheme(isDark ? "light" : "dark")}
    >
      {isDark ? <Sun /> : <Moon />}
    </Button>
  );
}

// AI Generated Code by Deloitte + Cursor (END)
