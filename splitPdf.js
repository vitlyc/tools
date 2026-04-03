const path = require("node:path");
const fs = require("node:fs/promises");
const { PDFDocument } = require("pdf-lib");

const LIST_DIR = path.join(__dirname, "list");
const OUT_DIR = path.join(__dirname, "split");

async function findSinglePdf(dir) {
    const dirents = await fs.readdir(dir, { withFileTypes: true });
    const pdfs = dirents
        .filter(d => d.isFile() && d.name.toLowerCase().endsWith(".pdf"))
        .map(d => path.join(dir, d.name));

    if (pdfs.length === 0) throw new Error(`В папке ${dir} нет PDF`);
    if (pdfs.length > 1) throw new Error(`В папке ${dir} больше одного PDF: ${pdfs.map(p => path.basename(p)).join(", ")}`);

    return pdfs[0];
}

async function savePdfWithPages(srcPdf, pageIndices0Based, outPath) {
    const outPdf = await PDFDocument.create();
    const copied = await outPdf.copyPages(srcPdf, pageIndices0Based);
    for (const p of copied) outPdf.addPage(p);
    await fs.writeFile(outPath, await outPdf.save());
}

async function main() {
    const PDF_IN = await findSinglePdf(LIST_DIR);
    const baseName = path.parse(path.basename(PDF_IN)).name;

    const bytes = await fs.readFile(PDF_IN);
    const srcPdf = await PDFDocument.load(bytes);
    const n = srcPdf.getPageCount();

    console.log(`Input: ${PDF_IN}`);
    console.log(`Total pages: ${n}`);

    const lastPageWithRecipients = n - 2; // 1-based
    const lastPageIdx = n - 1;            // 0-based

    await fs.mkdir(OUT_DIR, { recursive: true });

    // 1) файл: стр 1 + последняя
    await savePdfWithPages(
        srcPdf,
        [0, lastPageIdx],
        path.join(OUT_DIR, `${baseName}_1.pdf`)
    );

    // 2..lastPageWithRecipients: стр 1 + стр i + последняя
    for (let i = 2; i <= lastPageWithRecipients; i++) {
        await savePdfWithPages(
            srcPdf,
            [0, i - 1, lastPageIdx],
            path.join(OUT_DIR, `${baseName}_${i}.pdf`)
        );
    }

    console.log(`Done. Created ${lastPageWithRecipients} files in: ${OUT_DIR}`);
}

main().catch(e => {
    console.error("ERROR:", e.message);
    process.exit(1);
});
