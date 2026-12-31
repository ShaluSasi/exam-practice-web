import { useEffect, useState, type ComponentType } from "react";
import { LoadingScreen, OfflineScreen } from "../screens/StatusScreens";

/**
 * A screen whose code is loaded only when needed, so the front page starts fast.
 * Unlike React.lazy, one that has been preloaded shows at once, without a spinner in
 * between, and one that can't be loaded offers to try again.
 */
export function lazyScreen<P extends object>(load: () => Promise<ComponentType<P>>) {
  let Loaded: ComponentType<P> | null = null;
  let loading: Promise<void> | null = null;

  const preload = (): Promise<void> =>
    (loading ??= load().then(
      (component) => {
        Loaded = component;
      },
      (e: unknown) => {
        loading = null;
        throw e;
      },
    ));

  function LazyScreen(props: P) {
    const [state, setState] = useState<"loading" | "ready" | "failed">(Loaded ? "ready" : "loading");
    useEffect(() => {
      if (state !== "loading") return;
      let live = true;
      preload().then(
        () => live && setState("ready"),
        () => live && setState("failed"),
      );
      return () => {
        live = false;
      };
    }, [state]);

    if (Loaded) return <Loaded {...props} />;
    if (state === "failed") {
      const retry = () =>
        void preload().then(
          () => setState("ready"),
          // Online and still not there: the site was updated since this page was opened, and has new files.
          () => navigator.onLine && window.location.reload(),
        );
      return <OfflineScreen onRetry={retry} problem={navigator.onLine ? "Couldn't load this page. Please try again." : undefined} />;
    }
    return <LoadingScreen />;
  }

  return Object.assign(LazyScreen, { preload });
}
