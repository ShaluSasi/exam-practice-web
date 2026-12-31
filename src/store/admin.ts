import { useEffect } from "react";
import { useAuth } from "./auth";
import { useNav, type Screen } from "./nav";

/** Pages only admins (ADMIN_EMAILS in wrangler.jsonc) may open; App.tsx sends everyone else home. */
export const ADMIN_SCREENS: Screen[] = ["admin", "difficulty", "sequence", "reports", "preview", "quizadmin", "users", "userprogress"];

/** True once sign-in is known and the account is not an admin: admin pages must not show. */
export function useNotAdmin(): boolean {
  const status = useAuth((s) => s.status);
  const role = useAuth((s) => s.user?.role);
  return status !== "loading" && role !== "admin";
}

/** Leaves an admin page for anyone who is not (or is no longer) an admin. */
export function useAdminGuard(screen: Screen) {
  const notAdmin = useNotAdmin();
  const go = useNav((s) => s.go);
  useEffect(() => {
    if (ADMIN_SCREENS.includes(screen) && notAdmin) go("home");
  }, [screen, notAdmin, go]);
}
