import { createContext, useCallback, useContext, useEffect, useMemo, useState } from "react";
import { readStored, writeStored } from "../lib/storage";

const ThemeContext = createContext(null);
const QUERY = "(prefers-color-scheme: dark)";

function systemTheme() {
  return window.matchMedia(QUERY).matches ? "dark" : "light";
}

export function ThemeProvider({ children }) {
  const [choice, setChoice] = useState(() => readStored("theme"));
  const [system, setSystem] = useState(systemTheme);

  useEffect(() => {
    const media = window.matchMedia(QUERY);
    const update = () => setSystem(media.matches ? "dark" : "light");
    media.addEventListener("change", update);
    return () => media.removeEventListener("change", update);
  }, []);

  const theme = choice ?? system;

  useEffect(() => {
    const root = document.documentElement;
    if (choice) {
      root.dataset.theme = choice;
    } else {
      delete root.dataset.theme;
    }
    document.querySelectorAll('meta[name="theme-color"]').forEach((meta) => {
      meta.setAttribute("content", theme === "dark" ? "#121212" : "#f7f7f5");
    });
  }, [choice, theme]);

  const toggle = useCallback(() => {
    const next = theme === "dark" ? "light" : "dark";
    const stored = next === system ? null : next;
    writeStored("theme", stored);
    setChoice(stored);
  }, [theme, system]);

  const value = useMemo(() => ({ theme, toggle }), [theme, toggle]);
  return <ThemeContext.Provider value={value}>{children}</ThemeContext.Provider>;
}

export function useTheme() {
  return useContext(ThemeContext);
}
