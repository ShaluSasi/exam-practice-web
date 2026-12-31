import { useEffect, useSyncExternalStore } from "react";
import { registerPlugin } from "@capacitor/core";
import { useProfile } from "../store/profile";
import { isNative } from "./platform";

/** The app's own plugin (SystemBarThemePlugin.java): colours the area behind the phone's status and navigation bars. */
const SystemBarTheme = registerPlugin<{ set: (options: { background: string; dark: boolean }) => Promise<void> }>("SystemBarTheme");

export function useMediaQuery(query: string): boolean {
  return useSyncExternalStore(
    (cb) => {
      const mq = window.matchMedia(query);
      mq.addEventListener("change", cb);
      return () => mq.removeEventListener("change", cb);
    },
    () => window.matchMedia(query).matches,
    () => false,
  );
}

/** Whether the dark theme is currently showing (user choice or system setting). */
export function useIsDark(): boolean {
  const theme = useProfile((s) => s.theme);
  const systemDark = useMediaQuery("(prefers-color-scheme: dark)");
  return theme === "dark" || (theme === "system" && systemDark);
}

export function useApplyTheme() {
  const theme = useProfile((s) => s.theme);
  useEffect(() => {
    const mq = window.matchMedia("(prefers-color-scheme: dark)");
    const apply = () => {
      const dark = theme === "dark" || (theme === "system" && mq.matches);
      document.documentElement.classList.toggle("dark", dark);
      document.documentElement.style.colorScheme = dark ? "dark" : "light";
      if (isNative) {
        const background = getComputedStyle(document.documentElement).getPropertyValue("--bg").trim();
        void SystemBarTheme.set({ background, dark }).catch(() => undefined);
      }
    };
    apply();
    mq.addEventListener("change", apply);
    return () => mq.removeEventListener("change", apply);
  }, [theme]);
}
