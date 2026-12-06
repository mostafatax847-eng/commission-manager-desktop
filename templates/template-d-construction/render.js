// Template D – Construction
// يولّد: عرض السعر، سند القبض، والملف المجمّع (PDF – A4 رأسي)
// الاستخدام: node render.js jobs/<job>.json [outDir]
//
// شرط داخلي: لا يصدر سند القبض النهائي إلا إذا كان receipt.verification.amountReceived = true
// وتم إدخال receipt.verification.receivedDate. غير ذلك يصدر السند "مسودة" بعلامة مائية واسم ملف مميز.
const { chromium } = require("playwright");
const fs = require("fs"), path = require("path"), url = require("url");

(async () => {
  const jobFile = process.argv[2];
  if (!jobFile) { console.error("usage: node render.js jobs/<job>.json [outDir]"); process.exit(1); }
  const job = JSON.parse(fs.readFileSync(jobFile, "utf8"));
  const company = JSON.parse(fs.readFileSync(path.join(__dirname, "company.json"), "utf8"));
  const data = { ...job, company: { ...company, ...(job.company || {}) } };
  const base = path.basename(jobFile, ".json");
  const outDir = process.argv[3] || path.join(__dirname, "output", base);
  fs.mkdirSync(outDir, { recursive: true });

  // نسخة السند بدون أي إشارة ضريبية (حتى بيانات البطاقة الضريبية في الترويسة)
  const receiptData = { ...data, company: { ...data.company,
    registry: (data.company.registry || []).filter(r => !r.hideOnReceipt) } };

  const v = (data.receipt && data.receipt.verification) || {};
  const verified = v.amountReceived === true && String(v.receivedDate || "").trim() !== "";
  if (data.receipt && !verified)
    console.warn("⚠ لم يكتمل التحقق من الاستلام الفعلي وتاريخه: سيصدر سند القبض كمسودة فقط.");
  const draft = verified ? null : "بانتظار التحقق من الاستلام الفعلي وتاريخه";
  const sfx = verified ? "" : "-مسودة";

  const browser = await chromium.launch();
  const page = await browser.newPage();
  await page.goto(url.pathToFileURL(path.join(__dirname, "template.html")).href);

  async function out(name, html) {
    const overflow = await page.evaluate(html);
    if (overflow.some(o => o > 0)) throw new Error(`المحتوى يتجاوز حدود الصفحة في ${name}: ${overflow}`);
    await page.pdf({ path: path.join(outDir, name), format: "A4", printBackground: true,
      margin: { top: 0, right: 0, bottom: 0, left: 0 }, preferCSSPageSize: true });
    console.log("wrote", path.join(outDir, name));
  }
  // يحذف أي إصدار سابق (نهائي/مسودة) حتى لا تختلط الملفات
  for (const f of fs.readdirSync(outDir)) if (f.endsWith(".pdf")) fs.unlinkSync(path.join(outDir, f));

  await out("01-عرض-سعر.pdf", `window.renderDoc(${JSON.stringify(data)}, "quote")`);
  if (data.receipt) {
    await out(`02-سند-قبض${sfx}.pdf`, `window.renderDoc(${JSON.stringify(receiptData)}, "receipt", ${JSON.stringify({ receiptDraft: draft })})`);
    // الملف المجمّع: صفحة عرض السعر بترويسة كاملة + صفحة السند بدون البطاقة الضريبية
    const both = `(() => { const q = document.createElement("div");
      return window.renderDoc(${JSON.stringify(data)}, "quote").then(o1 => { q.innerHTML = document.getElementById("root").innerHTML;
        return window.renderDoc(${JSON.stringify(receiptData)}, "receipt", ${JSON.stringify({ receiptDraft: draft })}).then(o2 => {
          const root = document.getElementById("root"); root.insertAdjacentHTML("afterbegin", q.innerHTML);
          return document.fonts.ready.then(() => [...o1, ...o2]); }); }); })()`;
    await out(`03-مجمع-عرض-سعر-وسند-قبض${sfx}.pdf`, both);
  }
  await browser.close();
})().catch(e => { console.error("✖", e.message || e); process.exit(1); });
