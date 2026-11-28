/**
 * PDF & Text Parser Khusus Kisi-kisi & Soal Universitas Terbuka (UT)
 * v3.0 Update:
 * - Pembersihan otomatis watermark / iklan:
 *   "Latihan soal By. Tata Tiktok @Taataa00_00 Wa. 085745040692 Rp. 20.000/matkul"
 * - Deteksi opsi pilgan bercentang (✓, ✔, √, ☑, [v], (v), dll)
 * - Deteksi kunci jawaban & pembahasan di bawah soal
 * - Support cMapUrl & cMapPacked untuk PDF dengan font Type 0 / CIDFont
 * - Fallback binary stream decoder untuk file PDF offline / non-standar
 */

class UTPDFParser {
    constructor() {
        // Simbol centang umum dalam PDF dan dokumen
        this.checkmarkRegex = /[✓✔√☑]|\[[vVxX\u2713\u2714]\]|\([vVxX\u2713\u2714]\)|\(benar\)|\bbenar\b|\(kunci\)/i;

        // Regex untuk menghapus watermark / promosi pihak ketiga
        this.watermarkRegex = /(?:Latihan\s+soal\s+)?By\.?\s*Tata[^\n]*|\bTiktok\s*@?Taataa00_00[^\n]*|\bWa\.?\s*085745040692[^\n]*|\bRp\.?\s*20\.?000(?:\s*\/\s*matkul)?[^\n]*|@?Taataa00_00|\b085745040692\b|Rp\.?\s*20\.?000\/matkul/gi;
    }

    /**
     * Ekstraksi teks dari file PDF menggunakan PDF.js + Fallback Binary Decoder
     * @param {File|ArrayBuffer} fileData 
     * @param {Function} onProgress Callback progress (current, total)
     * @returns {Promise<string>}
     */
    async extractTextFromPDF(fileData, onProgress = null) {
        let arrayBuffer;
        if (fileData instanceof File) {
            arrayBuffer = await fileData.arrayBuffer();
        } else {
            arrayBuffer = fileData;
        }

        let fullText = '';

        // 1. Coba ekstraksi menggunakan PDF.js terlebih dahulu
        if (typeof pdfjsLib !== 'undefined') {
            try {
                const loadingTask = pdfjsLib.getDocument({
                    data: arrayBuffer,
                    cMapUrl: 'https://cdnjs.cloudflare.com/ajax/libs/pdf.js/3.11.174/cmaps/',
                    cMapPacked: true,
                    standardFontDataUrl: 'https://cdnjs.cloudflare.com/ajax/libs/pdf.js/3.11.174/standard_fonts/'
                });

                const pdf = await loadingTask.promise;
                const numPages = pdf.numPages;

                for (let pageNum = 1; pageNum <= numPages; pageNum++) {
                    if (onProgress) onProgress(pageNum, numPages);
                    const page = await pdf.getPage(pageNum);
                    const textContent = await page.getTextContent();
                    
                    const items = textContent.items;
                    if (!items || items.length === 0) continue;

                    const lines = [];
                    let currentLine = [];
                    let lastY = null;

                    for (const item of items) {
                        if (!item.str || item.str.trim() === '') continue;
                        const y = Math.round(item.transform[5]);
                        
                        if (lastY === null || Math.abs(y - lastY) > 4) {
                            if (currentLine.length > 0) {
                                lines.push(currentLine.map(t => t.str).join(' '));
                            }
                            currentLine = [item];
                            lastY = y;
                        } else {
                            currentLine.push(item);
                        }
                    }
                    if (currentLine.length > 0) {
                        lines.push(currentLine.map(t => t.str).join(' '));
                    }

                    const cleanLines = this.filterPageArtifacts(lines);
                    fullText += cleanLines.join('\n') + '\n\n';
                }
            } catch (pdfErr) {
                console.warn('PDF.js extract encountered an issue, trying fallback decoder...', pdfErr);
            }
        }

        // 2. Jika teks masih kosong atau sangat pendek (misal karakter CID font tidak terbaca di PDF.js)
        if (fullText.trim().length < 150) {
            console.log('Using binary stream fallback decoder...');
            try {
                const fallbackText = await this.decodeBinaryStreams(arrayBuffer);
                if (fallbackText && fallbackText.trim().length > fullText.trim().length) {
                    fullText = fallbackText;
                }
            } catch (fbErr) {
                console.warn('Fallback decoder error:', fbErr);
            }
        }

        return fullText;
    }

    /**
     * Fallback binary stream decoder untuk file PDF dengan CIDFont / ToUnicode
     */
    async decodeBinaryStreams(arrayBuffer) {
        const uint8 = new Uint8Array(arrayBuffer);
        let str = '';
        const len = uint8.length;
        // Baca sebagai latin1 string untuk pencarian regex marker
        for (let i = 0; i < len; i += 8192) {
            const chunk = uint8.subarray(i, Math.min(i + 8192, len));
            str += String.fromCharCode.apply(null, chunk);
        }

        // Parse CMap ToUnicode
        const cmaps = new Map();
        const tuRegex = /\/ToUnicode\s+(\d+)\s+0\s+R/g;
        let tum;
        while ((tum = tuRegex.exec(str)) !== null) {
            const objId = tum[1];
            if (!cmaps.has(objId)) {
                const streamData = await this.extractStreamFromPDFString(str, uint8, objId);
                if (streamData) {
                    cmaps.set(objId, this.parseCMapString(streamData));
                }
            }
        }

        // Global merged cmap
        const mergedCMap = new Map();
        for (const cm of cmaps.values()) {
            for (const [k, v] of cm.entries()) {
                mergedCMap.set(k, v);
            }
        }

        // Cari seluruh konten stream
        const contentRegex = /\/Contents\s+(?:(\d+)\s+0\s+R|\[([\s\S]*?)\])/g;
        const contentIds = [];
        let cmMatch;
        while ((cmMatch = contentRegex.exec(str)) !== null) {
            if (cmMatch[1]) contentIds.push(cmMatch[1]);
            else if (cmMatch[2]) {
                const ids = cmMatch[2].match(/\d+(?=\s+0\s+R)/g);
                if (ids) ids.forEach(id => contentIds.push(id));
            }
        }

        let decodedText = '';
        for (const cId of contentIds) {
            const streamStr = await this.extractStreamFromPDFString(str, uint8, cId);
            if (!streamStr) continue;

            // BT ... ET blocks
            const btBlocks = streamStr.match(/BT[\s\S]*?ET/g);
            if (!btBlocks) continue;

            for (const bt of btBlocks) {
                const tjRegex = /<([0-9a-fA-F]+)>\s*Tj|\(([^)]*)\)\s*Tj|\[([\s\S]*?)\]\s*TJ/g;
                let m;
                while ((m = tjRegex.exec(bt)) !== null) {
                    if (m[1]) {
                        const hex = m[1];
                        for (let i = 0; i < hex.length; i += 4) {
                            const code = parseInt(hex.substr(i, 4), 16);
                            decodedText += mergedCMap.get(code) || ' ';
                        }
                    } else if (m[2] !== undefined) {
                        decodedText += m[2];
                    } else if (m[3]) {
                        const innerMatches = m[3].matchAll(/<([0-9a-fA-F]+)>|\(([^)]*)\)/g);
                        for (const im of innerMatches) {
                            if (im[1]) {
                                const hex = im[1];
                                for (let i = 0; i < hex.length; i += 4) {
                                    const code = parseInt(hex.substr(i, 4), 16);
                                    decodedText += mergedCMap.get(code) || ' ';
                                }
                            } else if (im[2] !== undefined) {
                                decodedText += im[2];
                            }
                        }
                    }
                }
                decodedText += '\n';
            }
        }

        return decodedText;
    }

    async extractStreamFromPDFString(pdfStr, uint8, objId) {
        const regex = new RegExp('(?:^|\\n)' + objId + '\\s+0\\s+obj[\\s\\S]*?stream\\r?\\n');
        const m = pdfStr.match(regex);
        if (!m) return null;
        const start = m.index + m[0].length;
        const end = pdfStr.indexOf('endstream', start);
        if (end === -1) return null;

        const slice = uint8.subarray(start, end);

        // Decompress with DecompressionStream if available
        if (typeof DecompressionStream !== 'undefined') {
            try {
                const ds = new DecompressionStream('deflate');
                const writer = ds.writable.getWriter();
                writer.write(slice);
                writer.close();
                const res = new Response(ds.readable);
                const ab = await res.arrayBuffer();
                const u8 = new Uint8Array(ab);
                let out = '';
                for (let i = 0; i < u8.length; i += 8192) {
                    out += String.fromCharCode.apply(null, u8.subarray(i, Math.min(i + 8192, u8.length)));
                }
                return out;
            } catch (e) {
                try {
                    const ds2 = new DecompressionStream('deflate-raw');
                    const writer2 = ds2.writable.getWriter();
                    writer2.write(slice);
                    writer2.close();
                    const res2 = new Response(ds2.readable);
                    const ab2 = await res2.arrayBuffer();
                    const u8_2 = new Uint8Array(ab2);
                    let out2 = '';
                    for (let i = 0; i < u8_2.length; i += 8192) {
                        out2 += String.fromCharCode.apply(null, u8_2.subarray(i, Math.min(i + 8192, u8_2.length)));
                    }
                    return out2;
                } catch (e2) {}
            }
        }

        // Fallback in Node environment
        if (typeof require !== 'undefined') {
            try {
                const zlib = require('zlib');
                const buf = Buffer.from(slice);
                return zlib.inflateSync(buf).toString('latin1');
            } catch (e) {
                try {
                    const zlib = require('zlib');
                    const buf = Buffer.from(slice);
                    return zlib.inflateRawSync(buf).toString('latin1');
                } catch (e2) {}
            }
        }

        return null;
    }

    parseCMapString(cmapStr) {
        const map = new Map();
        if (!cmapStr) return map;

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

        const bfrangeRegex = /(\d+)\s+beginbfrange([\s\S]*?)endbfrange/g;
        while ((match = bfrangeRegex.exec(cmapStr)) !== null) {
            const lines = match[2].trim().split('\n');
            for (const line of lines) {
                const trimmed = line.trim();
                if (!trimmed) continue;

                const arrayMatch = trimmed.match(/<([0-9a-fA-F]+)>\s*<([0-9a-fA-F]+)>\s*\[([\s\S]*?)\]/);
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

                const linearMatch = trimmed.match(/<([0-9a-fA-F]+)>\s*<([0-9a-fA-F]+)>\s*<([0-9a-fA-F]+)>/);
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

    /**
     * Bersihkan baris teks dari artefak umum, nomor halaman, dan watermark iklan
     */
    filterPageArtifacts(lines) {
        return lines.filter(line => {
            const trim = line.trim();

            // 1. Filter Watermark Iklan By Tata / Tiktok / Wa 085745040692
            if (this.isWatermarkLine(trim)) return false;

            // 2. Lewati nomor halaman murni seperti "Halaman 1", "- 12 -", "Page 1 of 40"
            if (/^(?:halaman|page|\-)\s*\d+(\s*(?:dari|of|\-)\s*\d+)?$/i.test(trim)) return false;
            if (/^\d{1,3}\s*$/i.test(trim) && trim.length <= 3) return false;
            if (/^KISI-KISI\s+UAS\s+UT/i.test(trim) && trim.length < 35) return false;

            return true;
        });
    }

    /**
     * Cek apakah suatu baris merupakan teks watermark iklan
     */
    isWatermarkLine(text) {
        if (!text) return false;
        const lower = text.toLowerCase();
        if (lower.includes('taataa00_00')) return true;
        if (lower.includes('085745040692')) return true;
        if (lower.includes('20.000/matkul') || lower.includes('20000/matkul')) return true;
        if (lower.includes('by. tata') || lower.includes('by tata')) return true;
        if (lower.includes('latihan soal by') && lower.includes('tata')) return true;
        return false;
    }

    /**
     * Membersihkan teks dari sisa-sisa watermark di dalam kalimat
     */
    cleanWatermarkText(text) {
        if (!text) return '';
        let cleaned = text.replace(this.watermarkRegex, '');
        cleaned = cleaned.replace(/Latihan\s+soal\s+By\.?\s*Tata/gi, '');
        cleaned = cleaned.replace(/Tiktok\s*@?Taataa00_00/gi, '');
        cleaned = cleaned.replace(/Wa\.?\s*085745040692/gi, '');
        cleaned = cleaned.replace(/Rp\.?\s*20\.?000\s*\/?\s*matkul/gi, '');
        cleaned = cleaned.replace(/[ \t]+/g, ' ');
        return cleaned.trim();
    }

    /**
     * Parse teks mentah menjadi daftar soal terstruktur
     * @param {string} rawText
     * @returns {Array<Object>}
     */
    parseQuestions(rawText) {
        if (!rawText || !rawText.trim()) return [];

        let normalizedText = rawText
            .replace(/\r\n/g, '\n')
            .replace(/\r/g, '\n')
            .replace(/\t/g, ' ');

        normalizedText = this.cleanWatermarkText(normalizedText);

        // Satukan nomor soal atau opsi yang terpisah baris baru sendirian
        normalizedText = normalizedText.replace(/(?:^|\n)\s*([0-9]{1,3}[\.\)])\s*\n+/g, '\n$1 ');
        normalizedText = normalizedText.replace(/(?:^|\n)\s*([✓✔√☑]|\[[vVxX\u2713\u2714]\]|\([vVxX\u2713\u2714]\))?\s*([A-Ea-e][\.\)])\s*\n+/g, '\n$1 $2 ');
        normalizedText = normalizedText.replace(/([a-zA-Z0-9])\s*\n\s*-\s*\n\s*([a-zA-Z0-9])/g, '$1-$2');

        const questionStartRegex = /(?:^|\n)\s*(?:(?:Soal|No\.?)\s*)?([0-9]{1,3})[\.\)]\s+/gi;
        
        const questionMatches = [];
        let match;
        while ((match = questionStartRegex.exec(normalizedText)) !== null) {
            questionMatches.push({
                index: match.index,
                number: parseInt(match[1], 10),
                fullMatchLength: match[0].length
            });
        }

        if (questionMatches.length === 0) {
            return this.fallbackParse(normalizedText);
        }

        const questions = [];

        for (let i = 0; i < questionMatches.length; i++) {
            const current = questionMatches[i];
            const next = questionMatches[i + 1];

            const blockText = next 
                ? normalizedText.substring(current.index, next.index)
                : normalizedText.substring(current.index);

            const parsedQuestion = this.parseSingleQuestionBlock(blockText, current.number);
            if (parsedQuestion) {
                questions.push(parsedQuestion);
            }
        }

        return questions;
    }

    /**
     * Memproses satu blok teks soal untuk mengekstrak pertanyaan, opsi, kunci, dan pembahasan
     */
    parseSingleQuestionBlock(blockText, questionNumber) {
        let text = blockText.trim();
        text = text.replace(/^(?:(?:Soal|No\.?)\s*)?[0-9]{1,3}[\.\)]\s+/i, '');

        let correctAnswer = null;
        let pembahasan = '';

        // Deteksi Kunci Jawaban
        const kunciRegex = /(?:kunci\s*jawaban|kunci|jawaban\s*benar|jawaban|kunci\s*soal)\s*(?:no\.?\s*\d+)?\s*[:\-=]\s*([A-Ea-e])/i;
        const kunciMatch = text.match(kunciRegex);
        if (kunciMatch) {
            correctAnswer = kunciMatch[1].toUpperCase();
        }

        // Deteksi Pembahasan / Penjelasan
        const pembRegex = /(?:pembahasan|penjelasan|petunjuk(?:\s*jawaban)?|alasan|ulasan)\s*[:\-=]\s*([\s\S]+?)$/i;
        const pembMatch = text.match(pembRegex);
        if (pembMatch) {
            pembahasan = this.cleanWatermarkText(pembMatch[1].trim());
            text = text.substring(0, text.search(pembRegex)).trim();
        }

        if (kunciMatch) {
            text = text.replace(kunciRegex, '').trim();
        }

        // Opsi Pilihan Ganda (A, B, C, D, E)
        const optionRegex = /(?:^|\n)\s*([✓✔√☑]|\[[vVxX\u2713\u2714]\]|\([vVxX\u2713\u2714]\))?\s*([A-Ea-e])[\.\)]\s*([\s\S]*?)(?=(?:\n\s*(?:[✓✔√☑]|\[[vVxX\u2713\u2714]\]|\([vVxX\u2713\u2714]\))?\s*[A-Ea-e][\.\)]|$))/gi;

        const options = [];
        let firstOptionIndex = -1;
        let optMatch;

        while ((optMatch = optionRegex.exec(text)) !== null) {
            if (firstOptionIndex === -1) {
                firstOptionIndex = optMatch.index;
            }

            const prefixSymbol = optMatch[1] || '';
            const optLetter = optMatch[2].toUpperCase();
            let optText = (optMatch[3] || '').trim();

            let hasCheckmark = false;
            if (prefixSymbol && this.checkmarkRegex.test(prefixSymbol)) {
                hasCheckmark = true;
            } else if (this.checkmarkRegex.test(optText)) {
                hasCheckmark = true;
                optText = optText.replace(this.checkmarkRegex, '').trim();
            }

            optText = this.cleanWatermarkText(optText);
            optText = optText.replace(/^[\-\:\.]\s*/, '').trim();

            if (hasCheckmark && !correctAnswer) {
                correctAnswer = optLetter;
            }

            options.push({
                key: optLetter,
                text: optText,
                isCheckmarked: hasCheckmark
            });
        }

        if (options.length === 0) {
            const inlineOptionRegex = /\b([A-Ea-e])[\.\)]\s+([^A-Ea-e\.\)]+?)(?=\s+[A-Ea-e][\.\)]|$)/g;
            let inlineMatch;
            while ((inlineMatch = inlineOptionRegex.exec(text)) !== null) {
                if (firstOptionIndex === -1) {
                    firstOptionIndex = inlineMatch.index;
                }
                const optLetter = inlineMatch[1].toUpperCase();
                let optText = inlineMatch[2].trim();

                let hasCheckmark = false;
                if (this.checkmarkRegex.test(optText)) {
                    hasCheckmark = true;
                    optText = optText.replace(this.checkmarkRegex, '').trim();
                }

                optText = this.cleanWatermarkText(optText);

                if (hasCheckmark && !correctAnswer) {
                    correctAnswer = optLetter;
                }

                options.push({
                    key: optLetter,
                    text: optText,
                    isCheckmarked: hasCheckmark
                });
            }
        }

        let questionText = firstOptionIndex !== -1 
            ? text.substring(0, firstOptionIndex).trim() 
            : text.trim();

        questionText = this.cleanWatermarkText(questionText);

        if (options.length < 2 && questionText.length < 5) {
            return null;
        }

        const formattedOptions = {};
        options.forEach(opt => {
            formattedOptions[opt.key] = opt.text;
        });

        const keys = Object.keys(formattedOptions).sort();

        return {
            id: questionNumber || Date.now() + Math.random(),
            number: questionNumber,
            question: questionText || `Soal Nomor ${questionNumber}`,
            options: formattedOptions,
            keys: keys,
            correctAnswer: correctAnswer || null,
            pembahasan: pembahasan || 'Belum ada pembahasan khusus untuk soal ini.',
            status: correctAnswer ? 'valid' : 'needs_review'
        };
    }

    fallbackParse(text) {
        const lines = text.split('\n').map(l => l.trim()).filter(Boolean);
        const questions = [];
        let currentQ = null;

        for (const line of lines) {
            if (this.isWatermarkLine(line)) continue;

            const qMatch = line.match(/^([0-9]{1,3})[\.\)]\s*(.*)/);
            if (qMatch) {
                if (currentQ) questions.push(this.finalizeQuestion(currentQ));
                currentQ = {
                    number: parseInt(qMatch[1], 10),
                    question: this.cleanWatermarkText(qMatch[2] || ''),
                    options: {},
                    correctAnswer: null,
                    pembahasan: ''
                };
                continue;
            }

            const optMatch = line.match(/^([✓✔√☑]|\[[vVxX\u2713\u2714]\])?\s*([A-Ea-e])[\.\)]\s*(.*)/);
            if (optMatch && currentQ) {
                const optLetter = optMatch[2].toUpperCase();
                let optText = this.cleanWatermarkText(optMatch[3] || '');
                if (optMatch[1] || this.checkmarkRegex.test(optText)) {
                    currentQ.correctAnswer = optLetter;
                    optText = optText.replace(this.checkmarkRegex, '').trim();
                }
                currentQ.options[optLetter] = optText;
                continue;
            }

            const kunciMatch = line.match(/(?:kunci|jawaban)\s*[:\-=]\s*([A-Ea-e])/i);
            if (kunciMatch && currentQ) {
                currentQ.correctAnswer = kunciMatch[1].toUpperCase();
                continue;
            }

            const pembMatch = line.match(/(?:pembahasan|penjelasan)\s*[:\-=]\s*(.*)/i);
            if (pembMatch && currentQ) {
                currentQ.pembahasan = this.cleanWatermarkText(pembMatch[1]);
                continue;
            }

            if (currentQ) {
                if (Object.keys(currentQ.options).length === 0) {
                    currentQ.question += ' ' + this.cleanWatermarkText(line);
                } else if (currentQ.pembahasan) {
                    currentQ.pembahasan += ' ' + this.cleanWatermarkText(line);
                }
            }
        }

        if (currentQ) questions.push(this.finalizeQuestion(currentQ));
        return questions.filter(q => q && Object.keys(q.options).length >= 2);
    }

    finalizeQuestion(raw) {
        const keys = Object.keys(raw.options).sort();
        return {
            id: raw.number || Date.now() + Math.random(),
            number: raw.number,
            question: raw.question || `Soal Nomor ${raw.number}`,
            options: raw.options,
            keys: keys,
            correctAnswer: raw.correctAnswer,
            pembahasan: raw.pembahasan || 'Belum ada pembahasan khusus untuk soal ini.',
            status: raw.correctAnswer ? 'valid' : 'needs_review'
        };
    }
}

if (typeof module !== 'undefined' && module.exports) {
    module.exports = UTPDFParser;
}
