/**
 * Reason for skipping keyboard-walk tests on WebKit: like Safari, it leaves links and buttons out
 * of the Tab order unless macOS "Full Keyboard Access" is on, so native Tab cannot reach them.
 * Chromium and Firefox run these tests; the WebKit projects still run everything else.
 */
export const WEBKIT_TAB_ORDER =
    "WebKit skips links and buttons on Tab unless macOS Full Keyboard Access is on";

/**
 * Reason for skipping axe scans of the payment panel on Firefox: with Playwright 1.65's Firefox
 * build, running axe on the order page and then changing it (or scanning it after a payment
 * started) crashes the page process, while the same flows pass without the scan. The payment
 * flows still run on Firefox; Chromium and WebKit scan every payment screen.
 */
export const FIREFOX_AXE_CRASH =
    "Playwright's Firefox crashes when axe scans the payment panel; Chromium and WebKit scan it";

/**
 * Selector excluded from axe scans: Base UI's dialog focus guards, visually hidden 1 px spans that
 * keep Tab inside an open dialog. On WebKit, Base UI gives them `role="button"` (for VoiceOver),
 * so axe reports them as unnamed buttons (`aria-command-name`); they are not real controls.
 */
export const BASE_UI_FOCUS_GUARD = "[data-base-ui-focus-guard]";

/**
 * Reason for skipping axe scans of the admin screen on Firefox: like the payment panel
 * ({@link FIREFOX_AXE_CRASH}), Playwright's Firefox page process crashes once axe has scanned the
 * screen and the test keeps using it. The admin flows still run on Firefox without the scan.
 */
export const FIREFOX_AXE_CRASH_ADMIN =
    "Playwright's Firefox crashes when axe scans the admin screen; Chromium and WebKit scan it";
