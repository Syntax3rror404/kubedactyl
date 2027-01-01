import { existsSync } from "node:fs"
import puppeteer from "puppeteer-core"

/** Use an installed browser so both suites run without downloading one. */
export function launchBrowser() {
  const browserPath =
    process.env.BROWSER ??
    [
      "/Applications/Google Chrome.app/Contents/MacOS/Google Chrome",
      "/Applications/Microsoft Edge.app/Contents/MacOS/Microsoft Edge",
      "/usr/bin/chromium",
      "/usr/bin/google-chrome",
    ].find(existsSync)
  if (!browserPath) throw new Error("no browser found, set BROWSER")

  return puppeteer.launch({ executablePath: browserPath, headless: true })
}
