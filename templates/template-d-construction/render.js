// Template D – Construction: يولّد عرض السعر وسند القبض والملف المجمّع PDF
// الاستخدام: node render.js jobs/<job>.json [outDir]
const { chromium } = require("playwright");
const fs = require("fs"), path = require("path"), url = require("url");

(async () => {
  const jobFile = process.argv[2];
  if (!jobFile) { console.error("usage: node render.js jobs/<job>.json [outDir]"); process.exit(1); }
  const data = JSON.parse(fs.readFileSync(jobFile, "utf8"));
  const base = path.basename(jobFile, ".json");
  const outDir = process.argv[3] || path.join(__dirname, "output", base);
  fs.mkdirSync(outDir, { recursive: true });

  const browser = await chromium.launch();
  const page = await browser.newPage();
  await page.goto(url.pathToFileURL(path.join(__dirname, "template.html")).href);
  const outputs = { quote: "01-عرض-سعر.pdf", receipt: "02-سند-قبض.pdf", both: "03-مجمع-عرض-سعر-وسند-قبض.pdf" };
  for (const [which, name] of Object.entries(outputs)) {
    await page.evaluate(([d, w]) => window.renderDoc(d, w), [data, which]);
    await page.pdf({ path: path.join(outDir, name), format: "A4", printBackground: true,
      margin: { top: 0, right: 0, bottom: 0, left: 0 }, preferCSSPageSize: true });
    console.log("wrote", path.join(outDir, name));
  }
  await browser.close();
})().catch(e => { console.error(e); process.exit(1); });
