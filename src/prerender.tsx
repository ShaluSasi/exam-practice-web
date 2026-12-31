import { renderToString } from "react-dom/server";
import { HomeScreen } from "./screens/HomeScreen";

/** The landing page as a first-time visitor sees it, as HTML. Run at build time only (scripts/prerender.mjs). */
export const renderLanding = () => renderToString(<HomeScreen onStart={() => undefined} />);
