const fs = require('fs');
const path = require('path');
const zlib = require('zlib');
const UTPDFParser = require('../pdf-parser.js');
const parser = new UTPDFParser();

const pdfDir = path.join(__dirname, '..', 'pdf soal');
const outputFile = path.join(__dirname, '..', 'data-matkul.js');

function parseCMap(cmapStr) {
    const map = new Map();
    if (!cmapStr) return map;

    // 1. Parse beginbfchar
    const bfcharRegex = /(\d+)\s+beginbfchar([\s\S]*?)endbfchar/g;
    let match;
    while ((match = bfcharRegex.exec(cmapStr)) !== null) {
        const lines = match[2].trim().split('\n');
        for (const line of lines) {
            const parts = line.trim().match(/<([0-9a-fA-F]+)>\s*<([0-9a-fA-F]+)>/);
            if (parts) {
                const src = parseInt(parts[1], 16);
                const dstHex = parts[2];
                let dstStr = '';
                for (let i = 0; i < dstHex.length; i += 4) {
                    dstStr += String.fromCharCode(parseInt(dstHex.substr(i, 4), 16));
                }
                map.set(src, dstStr);
            }
        }
    }

    // 2. Parse beginbfrange
    const bfrangeRegex = /(\d+)\s+beginbfrange([\s\S]*?)endbfrange/g;
    while ((match = bfrangeRegex.exec(cmapStr)) !== null) {
        const lines = match[2].trim().split('\n');
        for (let line of lines) {
            line = line.trim();
            if (!line) continue;

            const arrayMatch = line.match(/<([0-9a-fA-F]+)>\s*<([0-9a-fA-F]+)>\s*\[([\s\S]*?)\]/);
            if (arrayMatch) {
                const start = parseInt(arrayMatch[1], 16);
                const arrayItems = arrayMatch[3].match(/<([0-9a-fA-F]+)>/g);
                if (arrayItems) {
                    for (let i = 0; i < arrayItems.length; i++) {
                        const src = start + i;
                        const dstHex = arrayItems[i].replace(/[<>]/g, '');
                        let dstStr = '';
                        for (let j = 0; j < dstHex.length; j += 4) {
                            dstStr += String.fromCharCode(parseInt(dstHex.substr(j, 4), 16));
                        }
                        map.set(src, dstStr);
                    }
                }
                continue;
            }

            const linearMatch = line.match(/<([0-9a-fA-F]+)>\s*<([0-9a-fA-F]+)>\s*<([0-9a-fA-F]+)>/);
            if (linearMatch) {
                const start = parseInt(linearMatch[1], 16);
                const end = parseInt(linearMatch[2], 16);
                let dstStart = parseInt(linearMatch[3], 16);
                for (let src = start; src <= end; src++) {
                    map.set(src, String.fromCharCode(dstStart));
                    dstStart++;
                }
            }
        }
    }

    return map;
}

function decodePdfFile(filePath) {
    const buf = fs.readFileSync(filePath);
    const str = buf.toString('latin1');

    function getStream(objId) {
        const regex = new RegExp('(?:^|\\n)' + objId + '\\s+0\\s+obj[\\s\\S]*?stream\\r?\\n');
        const m = str.match(regex);
        if (!m) return null;
        const start = m.index + m[0].length;
        const end = str.indexOf('endstream', start);
        if (end === -1) return null;
        try {
            return zlib.inflateSync(buf.slice(start, end)).toString('latin1');
        } catch (e) {
            try {
                return zlib.inflateRawSync(buf.slice(start, end)).toString('latin1');
            } catch (e2) {
                return null;
            }
        }
    }

    // Ambil semua CMap di PDF ini
    const cmaps = new Map();
    const tuMatches = str.matchAll(/\/ToUnicode\s+(\d+)\s+0\s+R/g);
    for (const tum of tuMatches) {
        const id = tum[1];
        if (!cmaps.has(id)) {
            const stream = getStream(id);
            if (stream) cmaps.set(id, parseCMap(stream));
        }
    }

    // Mapping Font Name -> ToUnicode CMap
    // Cari objek font
    const fontToCMap = new Map();
    const fontObjMatches = str.matchAll(/(\d+)\s+0\s+obj[\s\S]*?\/Type\s*\/Font\b[\s\S]*?endobj/g);
    for (const fo of fontObjMatches) {
        const tuMatch = fo[0].match(/\/ToUnicode\s+(\d+)\s+0\s+R/);
        if (tuMatch && cmaps.has(tuMatch[1])) {
            fontToCMap.set(fo[1], cmaps.get(tuMatch[1]));
        }
    }

    // Cari mapping nama lokal font per halaman (atau global)
    const localFontNameToCMap = new Map();
    const resFontMatches = str.matchAll(/\/Font\s*<<([\s\S]*?)>>/g);
    for (const rfm of resFontMatches) {
        const entries = rfm[1].matchAll(/\/([A-Za-z0-9_]+)\s+(\d+)\s+0\s+R/g);
        for (const ent of entries) {
            const fontName = '/' + ent[1];
            const fontObjId = ent[2];
            if (fontToCMap.has(fontObjId)) {
                localFontNameToCMap.set(fontName, fontToCMap.get(fontObjId));
            }
        }
    }

    // Fallback: gabungkan CMap jika lokal font name tidak terdeteksi
    const globalMergedCMap = new Map();
    for (const cm of cmaps.values()) {
        for (const [k, v] of cm.entries()) {
            globalMergedCMap.set(k, v);
        }
    }

    // Ambil seluruh stream konten
    const contentMatches = str.matchAll(/\/Contents\s+(?:(\d+)\s+0\s+R|\[([\s\S]*?)\])/g);
    const contentIds = [];
    for (const cm of contentMatches) {
        if (cm[1]) contentIds.push(cm[1]);
        else if (cm[2]) {
            const ids = cm[2].match(/\d+(?=\s+0\s+R)/g);
            if (ids) ids.forEach(id => contentIds.push(id));
        }
    }

    let allDecoded = '';

    for (const cId of contentIds) {
        const stream = getStream(cId);
        if (!stream) continue;

        const btBlocks = stream.match(/BT[\s\S]*?ET/g);
        if (!btBlocks) continue;

        for (const bt of btBlocks) {
            let activeFont = '';
            const fontParts = bt.split(/(?=\/(?:[A-Za-z0-9_]+)\s+[0-9\.]+\s+Tf)/);

            for (const part of fontParts) {
                const fm = part.match(/^\/([A-Za-z0-9_]+)\s+[0-9\.]+\s+Tf/);
                if (fm) activeFont = '/' + fm[1];

                const activeCMap = localFontNameToCMap.get(activeFont) || globalMergedCMap;

                const tjRegex = /<([0-9a-fA-F]+)>\s*Tj|\(([^)]*)\)\s*Tj|\[([\s\S]*?)\]\s*TJ/g;
                let m;

                while ((m = tjRegex.exec(part)) !== null) {
                    if (m[1]) {
                        // Hex Tj
                        const hex = m[1];
                        for (let i = 0; i < hex.length; i += 4) {
                            const code = parseInt(hex.substr(i, 4), 16);
                            allDecoded += activeCMap.get(code) || ' ';
                        }
                    } else if (m[2] !== undefined) {
                        // Literal Tj
                        allDecoded += m[2];
                    } else if (m[3]) {
                        // Array TJ
                        const innerMatches = m[3].matchAll(/<([0-9a-fA-F]+)>|\(([^)]*)\)/g);
                        for (const im of innerMatches) {
                            if (im[1]) {
                                const hex = im[1];
                                for (let i = 0; i < hex.length; i += 4) {
                                    const code = parseInt(hex.substr(i, 4), 16);
                                    allDecoded += activeCMap.get(code) || ' ';
                                }
                            } else if (im[2] !== undefined) {
                                allDecoded += im[2];
                            }
                        }
                    }
                }
            }
            allDecoded += '\n';
        }
    }

    // Jika decoding CMap tidak menemukan stream konten standar (misal /ObjStm),
    // coba scan stream decompressed murni
    if (allDecoded.length < 500) {
        let pos = 0;
        while ((pos = buf.indexOf('stream', pos)) !== -1) {
            const end = buf.indexOf('endstream', pos);
            if (end !== -1) {
                let start = pos + 6;
                if (buf[start] === 13) start++;
                if (buf[start] === 10) start++;
                try {
                    const dec = zlib.inflateSync(buf.slice(start, end)).toString('latin1');
                    // Ambil teks dalam kurung (...) Tj atau (...)
                    const matches = dec.match(/\(([^)]*)\)/g);
                    if (matches) {
                        allDecoded += matches.map(s => s.slice(1, -1)).join(' ') + '\n';
                    }
                } catch(e) {}
            }
            pos += 6;
        }
    }

    return allDecoded;
}

const MATKUL_LIST = [
    { id: 'akuntansi_manajemen', file: 'akuntansi manajemen.pdf', title: 'Akuntansi Manajemen' },
    { id: 'hukum_bisnis', file: 'hukum bisnis.pdf', title: 'Hukum Bisnis' },
    { id: 'akm_ii', file: 'akm ii.pdf', title: 'Akuntansi Keuangan Menengah II' },
    { id: 'manajemen_keuangan', file: 'manajemen keuangan.pdf', title: 'Manajemen Keuangan' },
    { id: 'manajemen', file: 'manajemen.pdf', title: 'Manajemen Dasar' },
    { id: 'ekonomi_mikro', file: 'pengantar ekonomi mikro.pdf', title: 'Pengantar Ekonomi Mikro' }
];

const PRELOADED_DATA = {};

for (const m of MATKUL_LIST) {
    const fullPath = path.join(pdfDir, m.file);
    if (!fs.existsSync(fullPath)) {
        console.warn(`File not found: ${m.file}`);
        continue;
    }

    console.log(`Decoding ${m.title} (${m.file})...`);
    const rawText = decodePdfFile(fullPath);
    console.log(`  Raw text length: ${rawText.length}`);

    const questions = parser.parseQuestions(rawText);
    console.log(`  Parsed questions: ${questions.length}`);

    PRELOADED_DATA[m.id] = questions;
}

// Generate data-matkul.js
const code = `/**
 * PRELOADED BANK SOAL LENGKAP UNIVERSITAS TERBUKA
 * Soal disimpan langsung di dalam script agar:
 * 1. Tidak perlu upload-upload file PDF lagi
 * 2. Tidak terkena error blokir keamanan browser (CORS) saat dibuka langsung
 * 3. Langsung terbuka seketika di laptop dan HP (Online / Offline)
 */
window.PRELOADED_MATKUL = ${JSON.stringify(PRELOADED_DATA, null, 2)};
`;

fs.writeFileSync(outputFile, code, 'utf-8');
console.log(`\n🎉 SELESAI! data-matkul.js berhasil dibuat di: ${outputFile}`);
