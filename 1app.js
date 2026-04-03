//ПОЛУЧИТЬ СПИСОК ПРАВООБЛАДАТЕЛЕЙ
const path = require("node:path");
const fs = require("node:fs/promises");

const DIR = path.join(__dirname, "egrn");
const OUT_TXT = path.join(__dirname, "egrn_owners.txt");

function normalizeSpaces(s) {
    return String(s || "")
        .replace(/\r/g, "")
        .replace(/[ \t]+/g, " ")
        .replace(/\n{2,}/g, "\n")
        .trim();
}

// Пытаемся извлечь правообладателя с 3 страницы.
// На примере: "Правообладатель (правообладатели): 1.1 Физическое лицо"
function extractOwnerFromPageText(text) {
    const t = normalizeSpaces(text);

    // Вариант 1: "Правообладатель ... : <значение до конца строки>"
    let m = t.match(/Правообладатель\s*\(правообладатели\)\s*:\s*([^\n]+)/i);
    if (m) return normalizeSpaces(m[1]);

    // Вариант 2: если ":" оказался на другой строке, берём ближайший текст после метки
    // (ограничиваемся небольшим "окном", чтобы не утащить половину страницы)
    m = t.match(/Правообладатель\s*\(правообладатели\)\s*[:\n]\s*([\s\S]{1,120})/i);
    if (m) {
        const candidate = normalizeSpaces(m[1]);
        // Обрежем по типичным "следующим" меткам (если встретятся)
        return candidate.split(/\bСведения\b|\bВид\b|\bОграничение\b|\bДоговоры\b/i)[0].trim();
    }

    return null;
}
function extractFirstOwnerFromTextContent(textContent) {
    const items = textContent.items || [];
    const norm = (s) => String(s || "").replace(/\s+/g, " ").trim();

    const labelRe = /Правообладатель\s*\(правообладатели\)/i;

    for (let i = 0; i < items.length; i++) {
        const s = norm(items[i].str);
        if (!labelRe.test(s)) continue;

        // Собираем всё "после двоеточия" из текущего и следующих items
        // 1) если двоеточие уже в этом же item — берём хвост после ":"
        let after = "";
        const colonPos = s.indexOf(":");
        if (colonPos >= 0) after = s.slice(colonPos + 1).trim();

        const parts = [];
        if (after) parts.push(after);

        // 2) добираем следующие items, пока не встретили конец строки (hasEOL) или другой блок
        for (let j = i + 1; j < items.length && parts.length < 20; j++) {
            const sj = norm(items[j].str);
            if (sj) parts.push(sj);

            if (items[j].hasEOL) break; // часто сигнал конца строки [web:36]
            // запасной стоп: если встретили следующую "шапку" таблицы
            if (/^Сведения\b|^Вид\b|^Огранич/i.test(sj)) break;
        }

        const value = norm(parts.join(" "));
        return value || null; // вернёт "1.1 Физическое лицо"
    }

    return null;
}


async function getPageText(doc, pageNum) {
    const page = await doc.getPage(pageNum);
    const tc = await page.getTextContent();
    // pdf.js часто возвращает текст кусками; склеиваем в одну строку/текст
    return tc.items.map((i) => String(i.str || "")).join("\n"); // items[].str -> text [web:8]
}

async function extractOwnerFrom3rdPage(pdfPath, pdfjsLib) {
    const data = new Uint8Array(await fs.readFile(pdfPath));
    const doc = await pdfjsLib.getDocument({ data }).promise;

    if (doc.numPages < 3) return null;

    const page = await doc.getPage(3);
    const textContent = await page.getTextContent();
    return extractFirstOwnerFromTextContent(textContent);
}



(async () => {
    const pdfjsLib = await import("pdfjs-dist/legacy/build/pdf.mjs");

    const dirents = await fs.readdir(DIR, { withFileTypes: true });
    const pdfs = dirents
        .filter((d) => d.isFile() && d.name.toLowerCase().endsWith(".pdf"))
        .map((d) => d.name);

    // перезапишем файл результатов с нуля
    await fs.writeFile(OUT_TXT, "", "utf8");

    for (const file of pdfs) {
        const fullPath = path.join(DIR, file);

        let owner = null;
        try {
            owner = await extractOwnerFrom3rdPage(fullPath, pdfjsLib);
        } catch {
            owner = null;
        }

        const value = owner ? owner : "-";
        await fs.appendFile(OUT_TXT, `${file}\t${value}\n`, "utf8"); // appendFile дописывает в конец [web:9]
    }

    console.log(`Done. Written: ${OUT_TXT}`);
})().catch((e) => {
    console.error("FATAL:", e);
    process.exit(99);
});
