import "@testing-library/jest-dom/vitest";
import { MotionGlobalConfig } from "framer-motion";

import { installBrowserStubs } from "./src/test/browser-stubs";

// `next-intl/server` only works inside Next.js' `react-server` build; Server Components under test
// get English translations from the real message files instead.
vi.mock("next-intl/server", () => import("./src/test/next-intl-server"));

// Animations jump straight to their end state, so tests assert outcomes without waiting.
MotionGlobalConfig.skipAnimations = true;

beforeEach(() => {
    // Server modules run under `// @vitest-environment node`, where there is no window to stub.
    if (typeof window !== "undefined") installBrowserStubs();
});
