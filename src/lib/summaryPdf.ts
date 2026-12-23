import { jsPDF } from 'jspdf';
import bidiFactory from 'bidi-js';
import type { StudySummary } from '../types.ts';
import { t } from '../data/i18n.ts';

const bidi = bidiFactory();

const FONT_REGULAR_URL = '/fonts/Cairo-Regular.ttf';
const FONT_BOLD_URL = '/fonts/Cairo-Bold.ttf';

// A4 dimensions in mm
const PAGE_W = 210;
const PAGE_H = 297;
const MARGIN_X = 16;
const MARGIN_TOP = 16;
const MARGIN_BOTTOM = 18;
const CONTENT_W = PAGE_W - MARGIN_X * 2;
const BOTTOM_LIMIT = PAGE_H - MARGIN_BOTTOM;

// TULLAB PRO exact brand palette
const COLORS = {
  primary: [118, 85, 217] as const, // #7655D9
  dark: [23, 21, 43] as const, // #17152B
  lavender: [189, 167, 255] as const, // #BDA7FF
  surfaceSoft: [247, 246, 250] as const, // #F7F6FA
  surfaceTint: [239, 235, 249] as const, // #EFEBF9
  border: [228, 223, 243] as const, // #E4DFF3
  text: [32, 32, 42] as const, // #20202A
  body: [52, 50, 68] as const, // #343244
  muted: [104, 101, 124] as const, // #68657C
  white: [255, 255, 255] as const,
};

/**
 * Arabic shaping table tuned specifically for Cairo-Regular.ttf / Cairo-Bold.ttf:
 * - Isolated forms use base Unicode (U+0621..U+064A) because Cairo stores isolated glyphs there.
 * - Final, initial, and medial forms use Presentation Forms-B (U+FE82..U+FEF4), all verified in Cairo.
 * Tuple: [isolated, final, initial, medial] (0 = form does not exist / non-connecting)
 */
const ARABIC_FORMS: Record<number, readonly [number, number, number, number]> = {
  0x0621: [0x0621, 0, 0, 0], // ء
  0x0622: [0x0622, 0xfe82, 0, 0], // آ
  0x0623: [0x0623, 0xfe84, 0, 0], // أ
  0x0624: [0x0624, 0xfe86, 0, 0], // ؤ
  0x0625: [0x0625, 0xfe88, 0, 0], // إ
  0x0626: [0x0626, 0xfe8a, 0xfe8b, 0xfe8c], // ئ
  0x0627: [0x0627, 0xfe8e, 0, 0], // ا
  0x0628: [0x0628, 0xfe90, 0xfe91, 0xfe92], // ب
  0x0629: [0x0629, 0xfe94, 0, 0], // ة
  0x062a: [0x062a, 0xfe96, 0xfe97, 0xfe98], // ت
  0x062b: [0x062b, 0xfe9a, 0xfe9b, 0xfe9c], // ث
  0x062c: [0x062c, 0xfe9e, 0xfe9f, 0xfea0], // ج
  0x062d: [0x062d, 0xfea2, 0xfea3, 0xfea4], // ح
  0x062e: [0x062e, 0xfea6, 0xfea7, 0xfea8], // خ
  0x062f: [0x062f, 0xfeaa, 0, 0], // د
  0x0630: [0x0630, 0xfeac, 0, 0], // ذ
  0x0631: [0x0631, 0xfeae, 0, 0], // ر
  0x0632: [0x0632, 0xfeb0, 0, 0], // ز
  0x0633: [0x0633, 0xfeb2, 0xfeb3, 0xfeb4], // س
  0x0634: [0x0634, 0xfeb6, 0xfeb7, 0xfeb8], // ش
  0x0635: [0x0635, 0xfeba, 0xfebb, 0xfebc], // ص
  0x0636: [0x0636, 0xfebe, 0xfebf, 0xfec0], // ض
  0x0637: [0x0637, 0xfec2, 0xfec3, 0xfec4], // ط
  0x0638: [0x0638, 0xfec6, 0xfec7, 0xfec8], // ظ
  0x0639: [0x0639, 0xfeca, 0xfecb, 0xfecc], // ع
  0x063a: [0x063a, 0xfece, 0xfecf, 0xfed0], // غ
  0x0641: [0x0641, 0xfed2, 0xfed3, 0xfed4], // ف
  0x0642: [0x0642, 0xfed6, 0xfed7, 0xfed8], // ق
  0x0643: [0x0643, 0xfeda, 0xfedb, 0xfedc], // ك
  0x0644: [0x0644, 0xfede, 0xfedf, 0xfee0], // ل
  0x0645: [0x0645, 0xfee2, 0xfee3, 0xfee4], // م
  0x0646: [0x0646, 0xfee6, 0xfee7, 0xfee8], // ن
  0x0647: [0x0647, 0xfeea, 0xfeeb, 0xfeec], // ه
  0x0648: [0x0648, 0xfeee, 0, 0], // و
  0x0649: [0x0649, 0xfef0, 0, 0], // ى
  0x064a: [0x064a, 0xfef2, 0xfef3, 0xfef4], // ي
  0x0671: [0x0671, 0xfb51, 0, 0], // ٱ
  // Common Persian / regional extensions present in Cairo
  0x067e: [0x067e, 0xfb57, 0xfb58, 0xfb59], // پ
  0x0686: [0x0686, 0xfb7b, 0xfb7c, 0xfb7d], // چ
  0x0698: [0x0698, 0xfb8b, 0, 0], // ژ
  0x06a9: [0x06a9, 0xfb8f, 0xfb90, 0xfb91], // ک
  0x06af: [0x06af, 0xfb93, 0xfb94, 0xfb95], // گ
  0x06cc: [0x06cc, 0xfef2, 0xfef3, 0xfef4], // ی mapped safely to Cairo Yeh
};

// Lam-Alef ligatures [isolated, final]
const LAM_ALEF_LIGATURES: Record<number, readonly [number, number]> = {
  0x0622: [0xfef5, 0xfef6], // لآ
  0x0623: [0xfef7, 0xfef8], // لأ
  0x0625: [0xfef9, 0xfefa], // لإ
  0x0627: [0xfefb, 0xfefc], // لا
};

function isTransparentMark(cp: number): boolean {
  return (cp >= 0x064b && cp <= 0x065f) || cp === 0x0670;
}

function isTatweel(cp: number): boolean {
  return cp === 0x0640;
}

function canJoinAfter(cp: number): boolean {
  if (isTatweel(cp)) return true;
  const forms = ARABIC_FORMS[cp];
  return Boolean(forms && forms[2] !== 0);
}

function canJoinBefore(cp: number): boolean {
  if (isTatweel(cp)) return true;
  const forms = ARABIC_FORMS[cp];
  return Boolean(forms && forms[1] !== 0);
}

function isSupportedByCairo(cp: number): boolean {
  if (cp >= 0x20 && cp <= 0x7e) return true;
  if (cp === 0x00a0 || cp === 0x00b0 || cp === 0x00b1 || cp === 0x00b2 || cp === 0x00b3) return true;
  if (cp === 0x00b7 || cp === 0x00d7 || cp === 0x00f7) return true;
  if (cp === 0x03c0) return true; // π
  if (cp >= 0x0600 && cp <= 0x06ff) return true;
  if (cp >= 0xfb50 && cp <= 0xfef4) return true;
  if (cp >= 0xfef5 && cp <= 0xfefc) return true;
  if (cp === 0x2013 || cp === 0x2014 || cp === 0x2018 || cp === 0x2019) return true;
  if (cp === 0x201c || cp === 0x201d || cp === 0x2022 || cp === 0x2026) return true;
  if (cp === 0x20ac || cp === 0x2202 || cp === 0x2206 || cp === 0x220f) return true;
  if (cp === 0x2211 || cp === 0x2212 || cp === 0x2215 || cp === 0x221a || cp === 0x221e) return true;
  if (cp === 0x222b || cp === 0x2248 || cp === 0x2260 || cp === 0x2264 || cp === 0x2265) return true;
  if (cp >= 0x2070 && cp <= 0x2089) return true;
  return false;
}

function sanitizeText(input: string): string {
  const normalized = input
    .replace(/\r\n?/g, '\n')
    .replace(/\u00a0/g, ' ')
    .replace(/\u0394/g, '\u2206') // Greek Δ -> Increment ∆ (present in Cairo)
    .replace(/\u03A3/g, '\u2211') // Greek Σ -> Summation ∑
    .replace(/\u03A0/g, '\u220F') // Greek Π -> Product ∏
    .replace(/\u03BC/g, 'u') // μ safe fallback
    .replace(/[→⇒➔]/g, '->')
    .replace(/[←⇐]/g, '<-')
    .replace(/[✓✔]/g, '*')
    .replace(/[•◦▪▫]/g, '•');

  let out = '';
  for (const ch of normalized) {
    const cp = ch.codePointAt(0) ?? 0;
    if (ch === '\n' || ch === '\t') {
      out += ch === '\t' ? ' ' : ch;
      continue;
    }
    if (isSupportedByCairo(cp)) {
      out += ch;
    }
  }
  return out;
}

interface VisualCluster {
  base: string;
  shaped: string;
}

/**
 * Shapes Arabic letters using Cairo-verified codepoints (isolated at base U+0621..U+064A,
 * initial/medial/final at PF-B, lam-alef ligatures at U+FEF5..U+FEFC), then applies
 * full Unicode UAX #9 BiDi reordering and bracket mirroring via bidi-js.
 * Combined with skipping jsPDF's preProcessText Arabic parser and passing
 * { isInputVisual: true, isOutputVisual: true } to doc.text(), every Arabic glyph,
 * English phrase, parenthesis, and equation renders cleanly in exact visual order.
 */
function buildVisualLine(logicalLine: string, baseDir: 'rtl' | 'ltr'): string {
  const clean = sanitizeText(logicalLine);
  if (!clean) return '';

  const effectiveChars: string[] = [];
  for (const ch of Array.from(clean)) {
    const cp = ch.codePointAt(0) ?? 0;
    if (!isTransparentMark(cp)) {
      effectiveChars.push(ch);
    }
  }

  const clusters: VisualCluster[] = [];
  const len = effectiveChars.length;
  for (let i = 0; i < len; i++) {
    const ch = effectiveChars[i];
    const cp = ch.codePointAt(0) ?? 0;
    const safeCp = cp === 0x06cc ? 0x064a : cp;
    const prevCp = i > 0 ? effectiveChars[i - 1].codePointAt(0) ?? 0 : 0;
    const nextCp = i < len - 1 ? effectiveChars[i + 1].codePointAt(0) ?? 0 : 0;
    const joinPrev = canJoinAfter(prevCp === 0x06cc ? 0x064a : prevCp);

    if (safeCp === 0x0644 && nextCp in LAM_ALEF_LIGATURES) {
      const lig = LAM_ALEF_LIGATURES[nextCp];
      clusters.push({
        base: ch,
        shaped: String.fromCodePoint(joinPrev ? lig[1] : lig[0]),
      });
      i += 1;
      continue;
    }

    const forms = ARABIC_FORMS[safeCp];
    if (!forms) {
      clusters.push({ base: ch, shaped: ch });
      continue;
    }

    const joinNext = canJoinBefore(nextCp === 0x06cc ? 0x064a : nextCp);
    let glyphCp = forms[0];
    if (joinPrev && joinNext && forms[3]) {
      glyphCp = forms[3];
    } else if (joinPrev && forms[1]) {
      glyphCp = forms[1];
    } else if (joinNext && forms[2]) {
      glyphCp = forms[2];
    }

    clusters.push({
      base: ch,
      shaped: String.fromCodePoint(glyphCp),
    });
  }

  const baseLine = clusters.map((c) => c.base).join('');
  const embeddingLevels = bidi.getEmbeddingLevels(baseLine, baseDir);

  const mirrored = bidi.getMirroredCharactersMap(baseLine, embeddingLevels.levels);
  mirrored.forEach((replacement, idx) => {
    if (clusters[idx] && clusters[idx].base === clusters[idx].shaped) {
      clusters[idx].shaped = replacement;
    }
  });

  const segments = bidi.getReorderSegments(baseLine, embeddingLevels, 0, clusters.length - 1);
  for (const [start, end] of segments) {
    let l = start;
    let r = end;
    while (l < r) {
      const tmp = clusters[l];
      clusters[l] = clusters[r];
      clusters[r] = tmp;
      l += 1;
      r -= 1;
    }
  }

  return clusters.map((c) => c.shaped).join('');
}

/**
 * Measures exact visual text width in mm directly from the embedded Cairo TTF cmap & hmtx tables.
 * Works accurately for ASCII, math glyphs, Presentation Forms-B, lam-alef ligatures, AND
 * isolated Arabic base codepoints (U+0621..U+064A) where jsPDF's default width helper drifts.
 */
function measureCairoTextWidth(doc: jsPDF, text: string): number {
  if (!text) return 0;
  try {
    const fontObj = (doc.internal as unknown as {
      getFont: () => {
        metadata?: {
          Unicode?: { widths?: Record<number, number> };
          cmap?: { unicode?: { codeMap?: Record<number, number> } };
          hmtx?: { widths?: number[] };
          head?: { unitsPerEm?: number };
        };
      };
    }).getFont();
    const meta = fontObj?.metadata;
    const codeMap = meta?.cmap?.unicode?.codeMap;
    const hmtxWidths = meta?.hmtx?.widths;
    const upm = meta?.head?.unitsPerEm || 1000;
    if (codeMap && hmtxWidths) {
      let total = 0;
      for (const ch of Array.from(text)) {
        const cp = ch.codePointAt(0) ?? 0;
        const gid = codeMap[cp];
        const adv = gid !== undefined && hmtxWidths[gid] !== undefined ? hmtxWidths[gid] : 500;
        total += adv;
      }
      return ((total / upm) * doc.getFontSize()) / doc.internal.scaleFactor;
    }
  } catch {
    // Fallback to jsPDF width
  }
  return doc.getTextWidth(text);
}

/**
 * Splits a single paragraph into visual lines fitting maxWidth using the real embedded Cairo font metrics.
 * Wrapping always runs in logical reading order so line 1 contains the start of the sentence.
 */
function wrapParagraphToVisualLines(
  doc: jsPDF,
  text: string,
  maxWidth: number,
  baseDir: 'rtl' | 'ltr'
): string[] {
  const cleanParagraphs = sanitizeText(text).split('\n');
  const result: string[] = [];

  for (const rawPara of cleanParagraphs) {
    const trimmed = rawPara.trim();
    if (!trimmed) {
      result.push('');
      continue;
    }

    const words = trimmed.split(/\s+/);
    let current = '';

    for (const word of words) {
      const candidate = current ? `${current} ${word}` : word;
      const visualCandidate = buildVisualLine(candidate, baseDir);
      const candidateWidth = measureCairoTextWidth(doc, visualCandidate);

      if (candidateWidth <= maxWidth || !current) {
        if (candidateWidth > maxWidth && !current) {
          let chunk = '';
          for (const ch of Array.from(word)) {
            const testChunk = chunk + ch;
            if (measureCairoTextWidth(doc, buildVisualLine(testChunk, baseDir)) > maxWidth && chunk) {
              result.push(buildVisualLine(chunk, baseDir));
              chunk = ch;
            } else {
              chunk = testChunk;
            }
          }
          current = chunk;
        } else {
          current = candidate;
        }
      } else {
        result.push(buildVisualLine(current, baseDir));
        current = word;
      }
    }

    if (current) {
      result.push(buildVisualLine(current, baseDir));
    }
  }

  return result;
}

export function buildPdfFilename(summary: StudySummary): string {
  const rawName = (summary.subject || summary.title || 'tullab-pro-summary').trim();
  const safe = rawName
    .replace(/[\\/:*?"<>|]+/g, ' ')
    .replace(/\s+/g, ' ')
    .trim()
    .slice(0, 80);
  const base = safe || 'tullab-pro-summary';
  return base.toLowerCase().endsWith('.pdf') ? base : `${base}.pdf`;
}

function arrayBufferToBase64(buffer: ArrayBuffer): string {
  const bytes = new Uint8Array(buffer);
  const chunkSize = 0x8000;
  let binary = '';
  for (let i = 0; i < bytes.length; i += chunkSize) {
    binary += String.fromCharCode(...bytes.subarray(i, i + chunkSize));
  }
  return btoa(binary);
}

let cachedFontsPromise: Promise<{ regular: string; bold: string }> | null = null;

async function loadEmbeddedCairoFonts(): Promise<{ regular: string; bold: string }> {
  if (!cachedFontsPromise) {
    cachedFontsPromise = (async () => {
      const [regRes, boldRes] = await Promise.all([
        fetch(FONT_REGULAR_URL),
        fetch(FONT_BOLD_URL),
      ]);
      if (!regRes.ok || !boldRes.ok) {
        throw new Error('FONT_LOAD_FAILED');
      }
      const [regBuf, boldBuf] = await Promise.all([
        regRes.arrayBuffer(),
        boldRes.arrayBuffer(),
      ]);
      return {
        regular: arrayBufferToBase64(regBuf),
        bold: arrayBufferToBase64(boldBuf),
      };
    })().catch((err) => {
      cachedFontsPromise = null;
      throw err;
    });
  }
  return cachedFontsPromise;
}

/**
 * Pure PDF builder — usable in browser and Node tests.
 * Embeds Cairo Regular & Bold TTF fonts with Identity-H Unicode encoding.
 */
export function buildSummaryPdfDocument(
  summary: StudySummary,
  fonts: { regular: string; bold: string }
): jsPDF {
  const isRtl = summary.language === 'ar';
  const dir: 'rtl' | 'ltr' = isRtl ? 'rtl' : 'ltr';
  const align = isRtl ? 'right' : 'left';
  const startX = isRtl ? PAGE_W - MARGIN_X : MARGIN_X;
  const labels = t(summary.language).ai;

  const doc = new jsPDF({
    orientation: 'portrait',
    unit: 'mm',
    format: 'a4',
    compress: true,
    putOnlyUsedFonts: true,
  });

  // Bypass jsPDF's built-in Arabic pre-processor on this instance ONLY so it never
  // replaces Cairo's valid isolated base glyphs (U+0621..U+064A) with missing PF-B glyphs.
  const eventsApi = (doc.internal as unknown as {
    events?: { publish: (topic: string, ...args: unknown[]) => unknown };
  }).events;
  if (eventsApi && typeof eventsApi.publish === 'function') {
    const originalPublish = eventsApi.publish.bind(eventsApi);
    eventsApi.publish = (topic: string, ...args: unknown[]) => {
      if (topic === 'preProcessText') return;
      return originalPublish(topic, ...args);
    };
  }
  (doc as unknown as { processArabic?: (t: string) => string }).processArabic = (value: string) =>
    value;

  const drawTextVisual = (
    visualText: string,
    x: number,
    yPos: number,
    lineAlign: 'left' | 'right' | 'center' = align
  ) => {
    if (!visualText) return;
    let drawX = x;
    if (lineAlign === 'right') {
      drawX = x - measureCairoTextWidth(doc, visualText);
    } else if (lineAlign === 'center') {
      drawX = x - measureCairoTextWidth(doc, visualText) / 2;
    }
    doc.text(visualText, drawX, yPos, {
      align: 'left',
      isInputVisual: true,
      isOutputVisual: true,
    } as Record<string, unknown>);
  };

  // Embed Cairo Arabic + Latin Unicode fonts directly inside the PDF
  doc.addFileToVFS('Cairo-Regular.ttf', fonts.regular);
  doc.addFont('Cairo-Regular.ttf', 'Cairo', 'normal', 'Identity-H');
  doc.addFileToVFS('Cairo-Bold.ttf', fonts.bold);
  doc.addFont('Cairo-Bold.ttf', 'Cairo', 'bold', 'Identity-H');

  doc.setProperties({
    title: summary.title || 'TULLAB PRO Summary',
    subject: summary.subject || summary.title || 'Academic Lecture Summary',
    author: 'TULLAB PRO | طلاب برو',
    creator: 'TULLAB PRO AI Study Assistant',
  });

  let y = MARGIN_TOP;

  const setCairo = (weight: 'normal' | 'bold', sizePt: number, color: readonly [number, number, number]) => {
    doc.setFont('Cairo', weight);
    doc.setFontSize(sizePt);
    doc.setTextColor(color[0], color[1], color[2]);
  };

  const ensureSpace = (neededMm: number) => {
    if (y + neededMm > BOTTOM_LIMIT) {
      doc.addPage();
      y = MARGIN_TOP;
    }
  };

  const drawSingleLine = (text: string, x: number, yPos: number, lineAlign: 'left' | 'right' | 'center' = align) => {
    const visual = buildVisualLine(text, dir);
    drawTextVisual(visual, x, yPos, lineAlign);
  };

  const drawParagraph = (
    text: string,
    opts: {
      weight?: 'normal' | 'bold';
      sizePt?: number;
      lineHeightMm?: number;
      color?: readonly [number, number, number];
      x?: number;
      maxWidth?: number;
      paragraphGapMm?: number;
    } = {}
  ) => {
    const {
      weight = 'normal',
      sizePt = 10.5,
      lineHeightMm = 6.2,
      color = COLORS.body,
      x = startX,
      maxWidth = CONTENT_W,
      paragraphGapMm = 2,
    } = opts;

    setCairo(weight, sizePt, color);
    const lines = wrapParagraphToVisualLines(doc, text, maxWidth, dir);
    for (const line of lines) {
      ensureSpace(lineHeightMm + 1);
      if (line) {
        drawTextVisual(line, x, y, align);
      }
      y += lineHeightMm;
    }
    y += paragraphGapMm;
  };

  const drawBullets = (
    items: string[],
    opts: {
      sizePt?: number;
      lineHeightMm?: number;
      color?: readonly [number, number, number];
      bulletColor?: readonly [number, number, number];
      boxPaddingX?: number;
      extraIndent?: number;
    } = {}
  ) => {
    const {
      sizePt = 10,
      lineHeightMm = 5.8,
      color = COLORS.body,
      bulletColor = COLORS.primary,
      boxPaddingX = 0,
      extraIndent = 0,
    } = opts;

    const indent = 4.5 + extraIndent;
    const bulletX = isRtl ? PAGE_W - MARGIN_X - boxPaddingX - extraIndent - 1.2 : MARGIN_X + boxPaddingX + extraIndent + 1.2;
    const textX = isRtl ? PAGE_W - MARGIN_X - boxPaddingX - indent : MARGIN_X + boxPaddingX + indent;
    const maxW = CONTENT_W - boxPaddingX * 2 - indent;

    for (const item of items) {
      if (!item?.trim()) continue;
      setCairo('normal', sizePt, color);
      const lines = wrapParagraphToVisualLines(doc, item.trim(), maxW, dir);
      ensureSpace(lineHeightMm + 1.5);

      // Draw crisp purple bullet circle on the first line
      doc.setFillColor(bulletColor[0], bulletColor[1], bulletColor[2]);
      doc.circle(bulletX, y - 1.35, 0.85, 'F');

      for (const line of lines) {
        ensureSpace(lineHeightMm + 1);
        if (line) {
          drawTextVisual(line, textX, y, align);
        }
        y += lineHeightMm;
      }
      y += 1.2;
    }
  };

  const drawSectionHeading = (title: string, color: readonly [number, number, number] = COLORS.dark) => {
    ensureSpace(16);
    setCairo('bold', 13, color);
    drawSingleLine(title, startX, y);
    y += 2.2;
    const barW = 16;
    const barX = isRtl ? PAGE_W - MARGIN_X - barW : MARGIN_X;
    doc.setFillColor(COLORS.primary[0], COLORS.primary[1], COLORS.primary[2]);
    doc.roundedRect(barX, y, barW, 0.9, 0.45, 0.45, 'F');
    y += 5.5;
  };

  // --- Brand Header Banner (Page 1) ---
  doc.setFillColor(COLORS.dark[0], COLORS.dark[1], COLORS.dark[2]);
  doc.roundedRect(MARGIN_X, y, CONTENT_W, 17, 3, 3, 'F');
  doc.setFillColor(COLORS.primary[0], COLORS.primary[1], COLORS.primary[2]);
  doc.roundedRect(MARGIN_X, y + 15.5, CONTENT_W, 1.5, 0.5, 0.5, 'F');

  // Brand name on reading-start side, slogan on reading-end side
  setCairo('bold', 12.5, COLORS.white);
  const brandLabel = isRtl ? 'طلاب برو  |  TULLAB PRO' : 'TULLAB PRO  |  طلاب برو';
  drawTextVisual(buildVisualLine(brandLabel, dir), isRtl ? PAGE_W - MARGIN_X - 5 : MARGIN_X + 5, y + 10.5, align);

  setCairo('normal', 9, COLORS.lavender);
  const sloganLabel = isRtl ? 'ادرس بذكاء، ووفر أكثر.' : 'Study Smart. Save More.';
  drawTextVisual(
    buildVisualLine(sloganLabel, dir),
    isRtl ? MARGIN_X + 5 : PAGE_W - MARGIN_X - 5,
    y + 10.2,
    isRtl ? 'left' : 'right'
  );

  y += 24;

  // --- Academic Metadata ---
  const metaParts = [summary.university, summary.faculty, summary.subject].filter(Boolean);
  if (metaParts.length > 0) {
    setCairo('bold', 9.5, COLORS.primary);
    const metaLines = wrapParagraphToVisualLines(doc, metaParts.join(' · '), CONTENT_W, dir);
    for (const line of metaLines) {
      drawTextVisual(line, startX, y, align);
      y += 5;
    }
    y += 1;
  }

  // --- Lecture Title ---
  setCairo('bold', 18, COLORS.dark);
  const titleLines = wrapParagraphToVisualLines(doc, summary.title || 'Lecture Summary', CONTENT_W, dir);
  for (const line of titleLines) {
    ensureSpace(10);
    drawTextVisual(line, startX, y, align);
    y += 8.6;
  }

  // Date stamp
  setCairo('normal', 8.5, COLORS.muted);
  const formattedDate = new Date(summary.createdAt).toLocaleDateString(
    summary.language === 'ar' ? 'ar-SY' : 'en-US',
    { year: 'numeric', month: 'long', day: 'numeric' }
  );
  drawSingleLine(formattedDate, startX, y);
  y += 4;

  // Subtle divider
  doc.setDrawColor(COLORS.border[0], COLORS.border[1], COLORS.border[2]);
  doc.setLineWidth(0.35);
  doc.line(MARGIN_X, y, PAGE_W - MARGIN_X, y);
  y += 7;

  // --- 1. Overview ---
  if (summary.overview?.trim()) {
    drawSectionHeading(labels.overview);
    drawParagraph(summary.overview.trim(), {
      weight: 'normal',
      sizePt: 10.5,
      lineHeightMm: 6.4,
      color: COLORS.body,
      paragraphGapMm: 5,
    });
  }

  // --- 2. Key Points (soft rounded card if it fits on a single page) ---
  const keyPoints = (summary.keyPoints ?? []).filter((kp) => kp?.trim());
  if (keyPoints.length > 0) {
    const padX = 5;
    const padY = 5.5;
    const innerIndent = 4.5;
    const innerMaxW = CONTENT_W - padX * 2 - innerIndent;

    setCairo('normal', 10, COLORS.text);
    const measuredLines = keyPoints.map((kp) => wrapParagraphToVisualLines(doc, kp.trim(), innerMaxW, dir));
    const totalBoxH =
      padY + 8.5 + measuredLines.reduce((acc, ls) => acc + ls.length * 5.8 + 1.4, 0) + padY - 1.4;

    if (totalBoxH <= BOTTOM_LIMIT - MARGIN_TOP) {
      ensureSpace(totalBoxH + 4);
      doc.setFillColor(COLORS.surfaceSoft[0], COLORS.surfaceSoft[1], COLORS.surfaceSoft[2]);
      doc.setDrawColor(COLORS.border[0], COLORS.border[1], COLORS.border[2]);
      doc.setLineWidth(0.3);
      doc.roundedRect(MARGIN_X, y, CONTENT_W, totalBoxH, 3, 3, 'FD');

      const boxStartX = isRtl ? PAGE_W - MARGIN_X - padX : MARGIN_X + padX;
      y += padY + 3.5;
      setCairo('bold', 12, COLORS.dark);
      drawSingleLine(labels.keyPoints, boxStartX, y);
      y += 6;

      drawBullets(keyPoints, {
        sizePt: 10,
        lineHeightMm: 5.8,
        color: COLORS.text,
        bulletColor: COLORS.primary,
        boxPaddingX: padX,
      });
      y += padY + 4;
    } else {
      drawSectionHeading(labels.keyPoints);
      drawBullets(keyPoints, { sizePt: 10, lineHeightMm: 5.8, color: COLORS.text });
      y += 4;
    }
  }

  // --- 3. Organized Sections ---
  const sections = (summary.sections ?? []).filter((s) => s?.heading?.trim() || s?.content?.trim());
  if (sections.length > 0) {
    drawSectionHeading(labels.sections);

    sections.forEach((sec, idx) => {
      ensureSpace(18);
      setCairo('bold', 11.2, COLORS.primary);
      const secHeading = `${idx + 1}. ${sec.heading || ''}`.trim();
      const headLines = wrapParagraphToVisualLines(doc, secHeading, CONTENT_W, dir);
      for (const line of headLines) {
        ensureSpace(7);
        drawTextVisual(line, startX, y, align);
        y += 6;
      }
      y += 0.8;

      if (sec.content?.trim()) {
        drawParagraph(sec.content.trim(), {
          weight: 'normal',
          sizePt: 10,
          lineHeightMm: 6.1,
          color: COLORS.body,
          paragraphGapMm: 1.5,
        });
      }

      const secBullets = (sec.bullets ?? []).filter((b) => b?.trim());
      if (secBullets.length > 0) {
        drawBullets(secBullets, {
          sizePt: 9.7,
          lineHeightMm: 5.6,
          color: COLORS.body,
          extraIndent: 2,
        });
        y += 1;
      }

      if (idx < sections.length - 1) {
        ensureSpace(5);
        y += 1;
        doc.setDrawColor(COLORS.border[0], COLORS.border[1], COLORS.border[2]);
        doc.setLineWidth(0.25);
        doc.line(MARGIN_X, y, PAGE_W - MARGIN_X, y);
        y += 5;
      } else {
        y += 3.5;
      }
    });
  }

  // --- 4. Glossary ---
  const glossary = (summary.glossary ?? []).filter((g) => g?.term?.trim() && g?.definition?.trim());
  if (glossary.length > 0) {
    drawSectionHeading(labels.glossary);
    glossary.forEach((entry, idx) => {
      const termText = `${entry.term.trim()}:`;
      setCairo('bold', 10, COLORS.dark);
      const termLines = wrapParagraphToVisualLines(doc, termText, CONTENT_W, dir);
      setCairo('normal', 9.8, COLORS.body);
      const defLines = wrapParagraphToVisualLines(doc, entry.definition.trim(), CONTENT_W, dir);
      const blockH = termLines.length * 5.4 + defLines.length * 5.6 + 3.5;

      ensureSpace(Math.min(blockH, 30));
      setCairo('bold', 10, COLORS.dark);
      for (const line of termLines) {
        drawTextVisual(line, startX, y, align);
        y += 5.4;
      }
      setCairo('normal', 9.8, COLORS.body);
      for (const line of defLines) {
        ensureSpace(6);
        drawTextVisual(line, startX, y, align);
        y += 5.6;
      }

      if (idx < glossary.length - 1) {
        y += 1;
        doc.setDrawColor(COLORS.border[0], COLORS.border[1], COLORS.border[2]);
        doc.setLineWidth(0.2);
        doc.line(MARGIN_X, y, PAGE_W - MARGIN_X, y);
        y += 4;
      } else {
        y += 4;
      }
    });
  }

  // --- 5. Study Tips (tinted lavender box) ---
  const tips = (summary.studyTips ?? []).filter((tip) => tip?.trim());
  if (tips.length > 0) {
    const padX = 5;
    const padY = 5.5;
    const innerIndent = 4.5;
    const innerMaxW = CONTENT_W - padX * 2 - innerIndent;

    setCairo('normal', 9.8, COLORS.text);
    const measuredTips = tips.map((tip) => wrapParagraphToVisualLines(doc, tip.trim(), innerMaxW, dir));
    const totalBoxH =
      padY + 8.5 + measuredTips.reduce((acc, ls) => acc + ls.length * 5.7 + 1.4, 0) + padY - 1.4;

    if (totalBoxH <= BOTTOM_LIMIT - MARGIN_TOP) {
      ensureSpace(totalBoxH + 3);
      doc.setFillColor(COLORS.surfaceTint[0], COLORS.surfaceTint[1], COLORS.surfaceTint[2]);
      doc.roundedRect(MARGIN_X, y, CONTENT_W, totalBoxH, 3, 3, 'F');

      const boxStartX = isRtl ? PAGE_W - MARGIN_X - padX : MARGIN_X + padX;
      y += padY + 3.5;
      setCairo('bold', 12, COLORS.dark);
      drawSingleLine(labels.studyTips, boxStartX, y);
      y += 6;

      drawBullets(tips, {
        sizePt: 9.8,
        lineHeightMm: 5.7,
        color: COLORS.text,
        bulletColor: COLORS.primary,
        boxPaddingX: padX,
      });
      y += padY;
    } else {
      drawSectionHeading(labels.studyTips);
      drawBullets(tips, { sizePt: 9.8, lineHeightMm: 5.7, color: COLORS.text });
    }
  }

  // --- Footer on every page ---
  const pageCount = doc.getNumberOfPages();
  for (let p = 1; p <= pageCount; p++) {
    doc.setPage(p);
    const footerY = PAGE_H - 9;
    doc.setDrawColor(COLORS.border[0], COLORS.border[1], COLORS.border[2]);
    doc.setLineWidth(0.25);
    doc.line(MARGIN_X, footerY - 4.5, PAGE_W - MARGIN_X, footerY - 4.5);

    setCairo('normal', 8, COLORS.muted);
    const brandFooter = isRtl ? 'طلاب برو | TULLAB PRO' : 'TULLAB PRO | طلاب برو';
    drawTextVisual(buildVisualLine(brandFooter, dir), startX, footerY, align);

    const pageLabel = `${p} / ${pageCount}`;
    drawTextVisual(pageLabel, isRtl ? MARGIN_X : PAGE_W - MARGIN_X, footerY, isRtl ? 'left' : 'right');
  }

  return doc;
}

/**
 * Generates and downloads a real, Unicode Arabic/English PDF file with embedded Cairo fonts.
 * Returns the generated filename on success.
 */
export async function downloadSummaryPdf(summary: StudySummary): Promise<string> {
  if (!summary || (!summary.title?.trim() && !summary.overview?.trim())) {
    throw new Error('EMPTY_SUMMARY');
  }

  const fonts = await loadEmbeddedCairoFonts();
  const doc = buildSummaryPdfDocument(summary, fonts);
  const filename = buildPdfFilename(summary);

  const blob = doc.output('blob');
  if (!blob || blob.size < 100) {
    throw new Error('PDF_EMPTY');
  }

  // Programmatic anchor download (works reliably across desktop & mobile browsers)
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.download = filename;
  link.rel = 'noopener';
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);

  // Defer revoke so iOS Safari / Android Chrome complete reading the blob
  window.setTimeout(() => URL.revokeObjectURL(url), 10000);
  return filename;
}
