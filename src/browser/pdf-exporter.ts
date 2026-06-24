export async function exportHtmlToPdf(html: string, outputPath: string) {
  // Install playwright before enabling PDF export: npm install -D playwright
  // @ts-ignore - Playwright is intentionally optional for the MVP.
  const { chromium } = await import("playwright");
  const browser = await chromium.launch();
  try {
    const page = await browser.newPage();
    await page.setContent(html, { waitUntil: "networkidle" });
    await page.pdf({ path: outputPath, format: "A4", printBackground: true });
  } finally {
    await browser.close();
  }
}
