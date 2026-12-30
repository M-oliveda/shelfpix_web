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
