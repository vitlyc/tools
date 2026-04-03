const fs = require("fs/promises");
const path = require("path");
const convert = require("heic-convert");

const DIR = path.join(__dirname, "screens");

const PRESETS = {
    low: 0.65,
    medium: 0.8,
    high: 0.9,
    max: 1,
};

const QUALITY = PRESETS.high;

async function convertHeicFile(filePath) {
    const ext = path.extname(filePath);
    const base = path.basename(filePath, ext);
    const dir = path.dirname(filePath);
    const outputPath = path.join(dir, `${base}.jpg`);

    const inputBuffer = await fs.readFile(filePath);
    const outputBuffer = await convert({
        buffer: inputBuffer,
        format: "JPEG",
        quality: QUALITY,
    });

    await fs.writeFile(outputPath, outputBuffer);
    console.log(`OK: ${path.basename(filePath)} -> ${path.basename(outputPath)}`);
}

async function main() {
    const entries = await fs.readdir(DIR, { withFileTypes: true });

    for (const entry of entries) {
        if (!entry.isFile()) continue;

        const ext = path.extname(entry.name).toLowerCase();
        if (ext !== ".heic" && ext !== ".heif") continue;

        await convertHeicFile(path.join(DIR, entry.name));
    }
}

main().catch(console.error);
