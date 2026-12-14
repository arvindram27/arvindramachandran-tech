// Visual verification for the portfolio pages, using the built site in dist/.
// Serves dist/ locally, captures screenshots, and checks the computed layout.
import { createServer } from "node:http";
import { readFile, stat, mkdir } from "node:fs/promises";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { chromium } from "playwright";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const root = path.resolve(__dirname, "..");
const distDir = path.join(root, "dist");
const outputDir = path.join(root, ".verify");

const contentTypes = {
  ".css": "text/css; charset=utf-8",
  ".html": "text/html; charset=utf-8",
  ".ico": "image/x-icon",
  ".jpg": "image/jpeg",
  ".js": "text/javascript; charset=utf-8",
  ".json": "application/json; charset=utf-8",
  ".png": "image/png",
  ".svg": "image/svg+xml",
  ".webmanifest": "application/manifest+json",
  ".woff": "font/woff",
  ".woff2": "font/woff2",
  ".xml": "application/xml; charset=utf-8",
};

const results = [];

function check(label, passed, detail = "") {
  results.push({ label, passed, detail });
  console.log(`${passed ? "PASS" : "FAIL"} ${label}${detail ? ` — ${detail}` : ""}`);
}

function scaleYFromTransform(transform) {
  if (transform === "none") return 1;
  const matrix = transform.match(/^matrix\(([^)]+)\)$/);
  if (matrix) return Number(matrix[1].split(",")[3].trim());
  const matrix3d = transform.match(/^matrix3d\(([^)]+)\)$/);
  if (matrix3d) return Number(matrix3d[1].split(",")[9].trim());
  return Number.NaN;
}

async function launchBrowser() {
  const errors = [];
  for (const options of [{ channel: "chrome" }, { channel: "msedge" }, {}]) {
    try {
      return await chromium.launch({ headless: true, ...options });
    } catch (error) {
      errors.push(error.message);
    }
  }
  throw new Error(`Could not launch Chrome, Edge, or Playwright Chromium.\n${errors.join("\n")}`);
}

const server = createServer(async (request, response) => {
  try {
    const url = new URL(request.url, "http://127.0.0.1");
    let pathname = decodeURIComponent(url.pathname);
    if (pathname.endsWith("/")) pathname += "index.html";
    let filePath = path.resolve(distDir, `.${pathname}`);
    if (filePath !== distDir && !filePath.startsWith(`${distDir}${path.sep}`)) {
      response.writeHead(403);
      response.end("Forbidden");
      return;
    }
    try {
      const fileStat = await stat(filePath);
      if (fileStat.isDirectory()) filePath = path.join(filePath, "index.html");
    } catch {
      if (!path.extname(pathname)) filePath = path.join(filePath, "index.html");
    }
    const body = await readFile(filePath);
    response.writeHead(200, {
      "Content-Type": contentTypes[path.extname(filePath)] || "application/octet-stream",
    });
    response.end(body);
  } catch {
    response.writeHead(404, { "Content-Type": "text/plain; charset=utf-8" });
    response.end("Not found");
  }
});

let browser;

try {
  await mkdir(outputDir, { recursive: true });
  await new Promise((resolve) => server.listen(0, "127.0.0.1", resolve));
  const address = server.address();
  const baseUrl = `http://127.0.0.1:${address.port}`;
  console.log(`Serving dist/ at ${baseUrl}`);

  browser = await launchBrowser();
  const viewports = [
    { width: 1440, height: 900 },
    { width: 390, height: 844 },
  ];
  const routes = [
    { name: "home", path: "/" },
    { name: "work", path: "/work" },
    { name: "cartproof", path: "/work/cartproof" },
    { name: "journey", path: "/journey" },
  ];

  for (const viewport of viewports) {
    const context = await browser.newContext({
      viewport,
      deviceScaleFactor: 1,
      reducedMotion: "no-preference",
    });

    for (const route of routes) {
      const page = await context.newPage();
      await page.goto(`${baseUrl}${route.path}`, { waitUntil: "networkidle" });
      await page.evaluate(async () => {
        await document.fonts.ready;
      });
      await page.waitForTimeout(500);
      await page.screenshot({ path: path.join(outputDir, `${viewport.width}-${route.name}.png`) });

      if (route.name === "home") {
        const metrics = await page.evaluate(() => {
          const fontSize = (selector) => getComputedStyle(document.querySelector(selector)).fontSize;
          const intro = document.querySelector(".hero .intro").getBoundingClientRect();
          const facts = document.querySelector(".hero .facts").getBoundingClientRect();
          return {
            facts: fontSize(".hero .facts"),
            factsLabel: fontSize(".facts dt"),
            footerWrap: fontSize(".foot .wrap"),
            footerBuilt: fontSize(".foot .built"),
            introRight: intro.right,
            factsRight: facts.right,
          };
        });
        const expectedFacts = viewport.width === 1440 ? "13.5px" : "13px";
        const expectedBuilt = viewport.width === 1440 ? "14.5px" : "13.5px";
        const alignment = Math.abs(metrics.introRight - metrics.factsRight);
        check(
          `Home .hero .facts font size (${viewport.width}px)`,
          metrics.facts === expectedFacts,
          `${metrics.facts}, expected ${expectedFacts}`,
        );
        check(
          `Home .facts dt font size (${viewport.width}px)`,
          metrics.factsLabel === "11px",
          `${metrics.factsLabel}, expected 11px`,
        );
        check(
          `Footer .foot .wrap font size (${viewport.width}px)`,
          metrics.footerWrap === "12.5px",
          `${metrics.footerWrap}, expected 12.5px`,
        );
        check(
          `Footer .foot .built font size (${viewport.width}px)`,
          metrics.footerBuilt === expectedBuilt,
          `${metrics.footerBuilt}, expected ${expectedBuilt}`,
        );
        check(
          `Intro and facts hairline right edges align (${viewport.width}px)`,
          alignment <= 1,
          `${alignment.toFixed(2)}px apart, allowed 1px`,
        );
        const portrait = await page.evaluate(() => {
          const image = document.querySelector(".hero .portrait img");
          return {
            width: image?.getAttribute("width") ?? "",
            height: image?.getAttribute("height") ?? "",
            srcset: image?.getAttribute("srcset") ?? "",
          };
        });
        const portraitCandidates = portrait.srcset.split(",").filter((item) => item.trim()).length;
        check(
          `Home portrait has dimensions and a responsive srcset (${viewport.width}px)`,
          portrait.width.length > 0 && portrait.height.length > 0 && portraitCandidates >= 3,
          `${portrait.width}x${portrait.height}, ${portraitCandidates} candidates`,
        );
      }

      if (route.name === "work") {
        const hrefs = await page.locator('a[href^="/work/"]').evaluateAll((elements) =>
          elements.map((element) => element.getAttribute("href")),
        );
        const expectedProjects = [
          "/work/retail-insights-copilot",
          "/work/retail-feed-standardizer",
          "/work/cartproof",
        ];
        check(
          `Work page links to each project page (${viewport.width}px)`,
          expectedProjects.every((href) => hrefs.includes(href)),
          `found ${hrefs.join(", ")}`,
        );
      }

      if (route.name === "cartproof") {
        const stackSizes = await page.locator(".project .stack").evaluateAll((elements) =>
          elements.map((element) => getComputedStyle(element).fontSize),
        );
        const expectedStack = viewport.width === 1440 ? "13px" : "12.5px";
        check(
          `CartProof stack line font size (${viewport.width}px)`,
          stackSizes.length === 1 && stackSizes.every((size) => size === expectedStack),
          `${stackSizes.join(", ")}, expected one at ${expectedStack}`,
        );
      }

      if (route.name === "journey") {
        const scales = [];
        for (const percent of [50, 90]) {
          await page.evaluate((value) => {
            const maxScroll = document.documentElement.scrollHeight - window.innerHeight;
            window.scrollTo(0, maxScroll * (value / 100));
          }, percent);
          await page.waitForTimeout(500);
          await page.screenshot({
            path: path.join(outputDir, `${viewport.width}-journey-${percent}.png`),
          });
          const transform = await page.evaluate(() =>
            getComputedStyle(document.querySelector(".jrn-track"), "::after").transform,
          );
          const scaleY = scaleYFromTransform(transform);
          scales.push(scaleY);
          console.log(
            `INFO Journey fill scaleY at ${percent}% (${viewport.width}px): ${Number.isFinite(scaleY) ? scaleY.toFixed(4) : "unreadable"} (${transform})`,
          );
        }
        check(
          `Journey fill grows without shrinking (${viewport.width}px)`,
          scales.every(Number.isFinite) && scales[1] >= scales[0] && scales[1] > 0,
          `50%=${scales[0]}, 90%=${scales[1]}`,
        );
      }

      await page.close();
    }

    await context.close();
  }

  const clientContext = await browser.newContext({
    viewport: { width: 1440, height: 900 },
  });
  const clientPage = await clientContext.newPage();
  await clientPage.goto(`${baseUrl}/work`, { waitUntil: "networkidle" });
  await clientPage.evaluate(() => {
    window.__portfolioClientNav = { marker: "alive", loads: 0 };
    document.addEventListener("astro:page-load", () => {
      window.__portfolioClientNav.loads += 1;
    });
  });
  await clientPage.locator('a.proj-cta[href="/work/cartproof"]').click();
  await clientPage.waitForFunction(
    () =>
      location.pathname === "/work/cartproof" &&
      (document.querySelector("main h2")?.textContent ?? "").includes("The model said"),
    null,
    { timeout: 10000 },
  );
  const headingVisible = await clientPage.locator("main h2").isVisible();
  const clientNav = await clientPage.evaluate(() => ({
    marker: window.__portfolioClientNav?.marker,
    loads: window.__portfolioClientNav?.loads ?? 0,
    pathname: location.pathname,
    heading: document.querySelector("main h2")?.textContent?.trim() ?? "",
    nav: [...document.querySelectorAll(".top .nav > a")].map((item) => item.textContent?.trim()),
  }));
  const expectedNav = ["Work", "Journey", "Contact", "Resume"];
  check(
    "Client-side navigation to CartProof keeps the page alive",
    clientNav.marker === "alive" &&
      clientNav.loads > 0 &&
      clientNav.pathname === "/work/cartproof" &&
      headingVisible &&
      clientNav.heading.includes("The model said") &&
      expectedNav.every((label) => clientNav.nav.includes(label)),
    JSON.stringify(clientNav),
  );
  await clientPage.waitForTimeout(3000);
  await clientPage.screenshot({
    path: path.join(outputDir, "1440-client-cartproof.png"),
  });
  await clientContext.close();

  const reducedContext = await browser.newContext({
    viewport: { width: 1440, height: 900 },
    reducedMotion: "reduce",
  });
  const reducedPage = await reducedContext.newPage();
  await reducedPage.goto(`${baseUrl}/journey`, { waitUntil: "networkidle" });
  const reducedOpacities = await reducedPage.locator(".entry").evaluateAll((elements) =>
    elements.map((element) => getComputedStyle(element).opacity),
  );
  check(
    "Journey entries visible with reduced motion",
    reducedOpacities.length === 4 && reducedOpacities.every((opacity) => opacity === "1"),
    reducedOpacities.join(", "),
  );
  await reducedContext.close();
} catch (error) {
  console.error(error);
  results.push({ label: "Verification runner completed", passed: false, detail: error.message });
} finally {
  if (browser) await browser.close();
  await new Promise((resolve) => server.close(resolve));
}

const passed = results.filter((result) => result.passed).length;
const failed = results.length - passed;
console.log(`\nSUMMARY: ${passed} passed, ${failed} failed, ${results.length} assertions`);
console.log(`Screenshots: ${path.relative(root, outputDir)}`);
if (failed > 0) process.exitCode = 1;
