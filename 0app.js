//ПЕРЕИМЕНОВАТЬ ФАЙЛ ПО АДРЕСУ
const path = require("node:path");
const fs = require("node:fs/promises");
const sanitize = require("sanitize-filename");

const DIR = path.join(__dirname, "egrn"); //
const PREFIX = "Российская Федерация, Кировская область,";

function normalizeSpaces(s) {
    return String(s || "")
        .replace(/\r/g, "")
        .replace(/[ \t]+/g, " ")
        .replace(/\n{2,}/g, "\n")
        .trim();
}

function cleanupAddress(addr) {
    let a = normalizeSpaces(addr)
        .replace(/\n+/g, " ")
        .replace(/[ ]{2,}/g, " ")
        .trim();
    // убрать префикс: "Российская Федерация, " (опционально) + "Кировская область,"
    a = a.replace(/^\s*(?:Российская Федерация,\s*)?Кировская область,\s*/i, "");
    // убрать все запятые
    a = a.replaceAll(",", ""); // [web:89][web:81]
    // подчистить возможные двойные пробелы после удаления запятых
    a = a.replace(/[ ]{2,}/g, " ").trim();
    return a;
}



function escapeRe(s) {
    return s.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
}

async function extractAddressFromFirstPage(pdfPath, pdfjsLib) {
    const data = new Uint8Array(await fs.readFile(pdfPath));
    const doc = await pdfjsLib.getDocument({ data }).promise;

    const page = await doc.getPage(1);
    const tc = await page.getTextContent();
    const raw = tc.items.map((i) => String(i.str || "")).join("\n");
    const text = normalizeSpaces(raw);

    const stopLabels = [
        "Площадь",
        "Назначение",
        "Наименование",
        "Номер, тип этажа",
        "Вид жилого помещения",
        "Кадастровая стоимость",
        "Кадастровые номера",
        "Сведения",
        "Виды разрешенного использования",
        "Сведения о кадастровом инженере",
    ];
    const stopPart = stopLabels.map(escapeRe).join("|");

    const re = new RegExp(
        String.raw`(?:^|\n)\s*Местоположение\s*:\s*([\s\S]+?)(?=\n\s*(?:${stopPart})\s*:|\n\s*\w+\s*:|$)`,
        "i"
    );

    const m = text.match(re);
    return m ? cleanupAddress(m[1]) : null;
}

async function safeRename(oldPath, newPath) {
    const dir = path.dirname(newPath);
    const ext = path.extname(newPath);
    const base = path.basename(newPath, ext);

    let candidate = newPath;
    for (let i = 1; i < 1000; i++) {
        try {
            await fs.access(candidate);
            candidate = path.join(dir, `${base} (${i})${ext}`);
        } catch {
            break;
        }
    }

    await fs.rename(oldPath, candidate);
    return candidate;
}

(async () => {
    console.log("Scanning DIR =", DIR);

    const pdfjsLib = await import("pdfjs-dist/legacy/build/pdf.mjs");

    const dirents = await fs.readdir(DIR, { withFileTypes: true });
    const pdfs = dirents
        .filter((d) => d.isFile() && d.name.toLowerCase().endsWith(".pdf"))
        .map((d) => d.name);

    console.log("PDF files:", pdfs);
    if (pdfs.length === 0) {
        console.log("В папке нет PDF.");
        return;
    }

    for (const file of pdfs) {
        const fullPath = path.join(DIR, file);

        const addr = await extractAddressFromFirstPage(fullPath, pdfjsLib);
        if (!addr) {
            console.log(`[skip] ${file} -> адрес не найден`);
            continue;
        }

        const safeBase = sanitize(addr, { replacement: " " })
            .replace(/[ ]{2,}/g, " ")
            .trim()
            .slice(0, 180);

        const newFullPath = path.join(DIR, `${safeBase}.pdf`);
        const finalPath = await safeRename(fullPath, newFullPath);
        console.log(`[ok] ${file} -> ${path.basename(finalPath)}`);
    }
})().catch((e) => {
    console.error("FATAL:", e);
    process.exit(99);
});
