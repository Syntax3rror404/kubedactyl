// npm run e2e:local. Render production components without a server or access to a cluster.
import assert from "node:assert/strict"
import path from "node:path"
import react from "@vitejs/plugin-react"
import { build } from "vite"

import { launchBrowser } from "./browser.mjs"

const result = await build({
  configFile: false,
  plugins: [react()],
  logLevel: "warn",
  resolve: { alias: { "@": path.resolve("src") } },
  define: { __FRONTEND_VERSIONS__: "{}" },
  build: { write: false, rollupOptions: { input: "e2e/main.jsx" } },
})
const entry = result.output.find((chunk) => chunk.isEntry).fileName
const scripts = new Map(
  result.output.filter((chunk) => chunk.type === "chunk").map((chunk) => ["/" + chunk.fileName, chunk.code]),
)
const browser = await launchBrowser()

async function check(name, run) {
  const page = await browser.newPage()
  const errors = []
  page.on("pageerror", (err) => errors.push(err.message))
  page.on("requestfailed", (r) => {
    if (r.resourceType() === "script") errors.push(r.url())
  })
  page.setDefaultTimeout(5000)
  await page.setRequestInterception(true)
  page.on("request", (r) => {
    const url = new URL(r.url())
    if (url.origin !== "http://localhost") return r.abort()
    if (url.pathname === "/")
      return r.respond({
        contentType: "text/html",
        body:
          '<!doctype html><meta charset="utf-8"><div id="root"></div><script type="module" src="/' +
          entry +
          '"></script>',
      })
    const script = scripts.get(url.pathname)
    if (script) return r.respond({ contentType: "application/javascript", body: script })
    return r.abort()
  })
  const wait = (label) => page.waitForFunction((t) => document.body.textContent.includes(t), {}, label)
  const press = async (label) => {
    await wait(label)
    await page.evaluate(
      (t) =>
        [...document.querySelectorAll("button,[role=menuitem],[role=tab]")]
          .find((b) => b.textContent.trim().startsWith(t))
          .click(),
      label,
    )
  }
  try {
    await page.goto("http://localhost/#" + name)
    await run({ page, wait, press })
    assert.deepEqual(errors, [])
    console.log("ok", name)
  } catch (err) {
    console.error(name, errors, await page.evaluate(() => document.body.innerText.slice(0, 400)))
    throw err
  } finally {
    await page.close()
  }
}

try {
  await check("console", async ({ page, wait, press }) => {
    await page.waitForFunction(() => window.sockets?.length === 1)
    await page.evaluate(() => window.sockets[0].onopen())
    await wait("first online")
    await press("first online")
    await page.waitForFunction(() => window.sockets.length === 2)
    await page.evaluate(() => {
      const [old, current] = window.sockets
      current.onopen()
      for (let i = 0; i < 4500; i++) current.line(i)
      old.onopen()
      old.line("stale")
      old.onclose({ code: 1008 })
    })
    await wait("second online")
    assert.deepEqual(
      await page.evaluate(() => window.replay()),
      Array.from({ length: 2000 }, (_, i) => i + 2500),
    )
  })

  await check("dashboard", async ({ page, wait }) => {
    await wait("node-23")
    await page.waitForFunction(() => window.stats.includes("node-0"))
    assert.equal(await page.evaluate(() => window.summary), "true")
    assert.ok(await page.$eval('[role=link]:nth-child(2) [aria-label="Start"]', (b) => b.disabled))
    assert.ok(await page.evaluate(() => !window.stats.includes("node-23") && !window.stats.includes("node-1")))
    await page.evaluate(() => document.querySelectorAll("[role=link]")[23].scrollIntoView())
    await page.waitForFunction(() => window.stats.includes("node-23"))
  })

  await check("settings", async ({ page, press }) => {
    await page.waitForSelector("#brand-name")
    await page.type("#brand-name", "A")
    await press("Save changes")
    await page.waitForFunction(() => !!window.finish)
    await page.type("#brand-name", "B")
    await page.evaluate(() => window.finish())
    await page.waitForFunction(() =>
      [...document.querySelectorAll("button")].some((b) => b.textContent.trim() === "Save changes" && !b.disabled),
    )
    assert.equal(await page.$eval("#brand-name", (i) => i.value), "AB")
    await press("Save changes")
    await page.waitForFunction(() => !!window.finish)
    assert.deepEqual(await page.evaluate(() => window.writes.map((w) => [w.brandName, w.resourceVersion])), [
      ["A", "1"],
      ["AB", "2"],
    ])
    await page.evaluate(() => window.finish())
    await page.waitForFunction(() => !document.body.textContent.includes("Discard"))
  })
  await check("conflict", async ({ page, press, wait }) => {
    await page.waitForSelector("#brand-name")
    await page.type("#brand-name", "Here")
    await press("Save changes")
    await wait("Settings changed elsewhere")
    assert.equal(await page.$eval("#brand-name", (i) => i.value), "Here")
    await press("Discard")
    await page.waitForFunction(() => document.querySelector("#brand-name").value === "Elsewhere")
  })
  await check("startup", async ({ page, wait, press }) => {
    await page.waitForSelector("#image-reference")
    await page.evaluate(() => window.poll("v2"))
    await page.waitForFunction(() => document.querySelector("#image-reference").value === "v2")
    await page.type("#image-reference", "x")
    const draft = await page.$eval("#image-reference", (i) => i.value)
    await page.evaluate(() => window.poll("v3"))
    await wait("configuration changed elsewhere")
    assert.equal(await page.$eval("#image-reference", (i) => i.value), draft)
    await press("Discard and reload")
    await page.waitForFunction(() => document.querySelector("#image-reference").value === "v3")
  })
  await check("file", async ({ page, wait }) => {
    await page.waitForSelector(".cm-content")
    await page.focus(".cm-content")
    await page.keyboard.type("A")
    await wait("Unsaved changes")
    const shortcut = () =>
      page.evaluate(() => window.dispatchEvent(new KeyboardEvent("keydown", { key: "s", ctrlKey: true })))
    await shortcut()
    await page.waitForFunction(() => !!window.finish)
    await page.keyboard.type("B")
    await shortcut()
    assert.deepEqual(await page.evaluate(() => window.writes), ["A"])
    await page.evaluate(() => window.finish())
    await page.waitForFunction(() =>
      [...document.querySelectorAll("button")].some((b) => b.textContent.trim() === "Save" && !b.disabled),
    )
    await shortcut()
    await page.waitForFunction(() => !!window.finish)
    assert.deepEqual(await page.evaluate(() => window.writes), ["A", "AB"])
    await page.evaluate(() => window.finish())
    await page.waitForFunction(() => !document.body.textContent.includes("Unsaved changes"))
  })
  await check("session", async ({ page, press, wait }) => {
    await wait("Unavailable")
    await press("Try again")
    await wait("Files available")
    await page.waitForFunction(() => window.opens.length >= 3, { timeout: 8000 })
    assert.deepEqual(await page.evaluate(() => window.opens), ["POST", "POST", "GET"])
  })
  for (const action of ["Edit", "Delete"]) {
    await check("schedules", async ({ page, press, wait }) => {
      await press(action)
      await page.waitForSelector(action === "Edit" ? "#schedule-name" : "[role=alertdialog]")
      await page.evaluate(() => window.removeSchedule())
      await wait("changed or was removed")
      const selector = action === "Edit" ? 'button[type="submit"]' : "[role=alertdialog] button:last-child"
      assert.ok(await page.$eval(selector, (b) => b.disabled))
      assert.deepEqual(await page.evaluate(() => window.writes), [])
    })
  }
} finally {
  await browser.close()
}
