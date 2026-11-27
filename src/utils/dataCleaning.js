/**
 * Auto-cleaning & parser otomatis untuk mengubah output form 5 step
 * menjadi struktur 17 kolom persis sheet "Data Cleaning" pada
 * DATA_REKAM_MEDIS_2024_2026.xlsx (mengacu pada sheet "Keterangan Kode").
 */

const INDONESIAN_MONTHS = [
  'Januari',
  'Februari',
  'Maret',
  'April',
  'Mei',
  'Juni',
  'Juli',
  'Agustus',
  'September',
  'Oktober',
  'November',
  'Desember'
];

export const DATA_CLEANING_BOUNDS = {
  usia: { min: 14, max: 55 },
  tb: { min: 125, max: 190 },
  bb: { min: 30, max: 150 },
  sistolik: { min: 70, max: 220 },
  diastolik: { min: 40, max: 140 },
  lila: { min: 15, max: 45 },
  tfu: { min: 5, max: 45 },
  djj: { min: 100, max: 180 },
  gravida: { min: 1, max: 15 }
};

export const LEOPOLD_LABELS = {
  0: '0 — Ballotement (+)',
  1: '1 — Presentasi Kepala',
  2: '2 — Presentasi Bokong / Sungsang',
  3: '3 — Letak Lintang / Oblique'
};

const ROMAN_MAP = {
  I: 1,
  II: 2,
  III: 3,
  IV: 4,
  V: 5,
  VI: 6,
  VII: 7,
  VIII: 8,
  IX: 9,
  X: 10,
  XI: 11,
  XII: 12,
  XIII: 13,
  XIV: 14,
  XV: 15
};

const ROMAN_OR_DIGIT = '(?:XV|XIV|XIII|XII|XI|IX|X|VIII|VII|VI|IV|V|III|II|I|\\d{1,2})';

/**
 * Format tanggal ke "Bulan Tahun" Bahasa Indonesia (contoh: "November 2026")
 */
export function formatBulanTahun(date = new Date()) {
  const d = date instanceof Date && !isNaN(date.getTime()) ? date : new Date();
  return `${INDONESIAN_MONTHS[d.getMonth()]} ${d.getFullYear()}`;
}

/**
 * Validasi angka dalam rentang batas wajar. Mengembalikan '' bila kosong atau di luar batas.
 */
function cleanNumber(value, { min, max, integer = false } = {}) {
  if (value === null || value === undefined || value === '') return '';
  const normalized = String(value).replace(',', '.').trim();
  if (!normalized) return '';
  const num = Number(normalized);
  if (isNaN(num) || !isFinite(num)) return '';
  if (min !== undefined && num < min) return '';
  if (max !== undefined && num > max) return '';
  if (integer) return Math.round(num);
  return parseFloat(num.toFixed(2));
}

function parseRomanOrInt(token) {
  if (token === null || token === undefined) return NaN;
  const upper = String(token).trim().toUpperCase();
  if (upper in ROMAN_MAP) return ROMAN_MAP[upper];
  if (/^\d{1,2}$/.test(upper)) return parseInt(upper, 10);
  return NaN;
}

/**
 * Ekstrak TFU (cm), Leopold (kode 0-3), dan DJJ (x/menit) dari teks Palpasi.
 * Mengikuti aturan konversi jari & batas wajar di sheet "Keterangan Kode".
 */
export function parsePalpation(rawText) {
  const text = String(rawText || '').trim();
  if (!text) {
    return { tfu: '', leopold: '', djj: '' };
  }

  // --- 1. TFU (cm) ---
  let tfu = '';
  const isUnmeasurableTfu = /belum\s+teraba|(?:atas|di\s*atas)\s+(?:simf|symf)|pertengahan\s+(?:simf|symf|pst|pusat)/i.test(text);

  if (!isUnmeasurableTfu) {
    // Prioritas A: "TFU: 28 cm" atau "TFU 28cm." atau "TFU: 28" (bukan diikuti jari)
    const explicitTfuCm = text.match(/tfu\s*[:=]?\s*(\d+(?:[.,]\d+)?)\s*cm\b/i);
    if (explicitTfuCm) {
      tfu = cleanNumber(explicitTfuCm[1], { ...DATA_CLEANING_BOUNDS.tfu, integer: true });
    } else {
      // Prioritas B: Konversi notasi jari bawah pusat (patokan bidan Turikale: 2 jari bpst = 20 cm)
      const jariBawahPusat = text.match(/([1-4])\s*(?:j|jr|jari)\s*(?:b|bwh|bawah)\s*(?:pst|pusat)\b/i);
      const setinggiPusat = /\b(?:setinggi\s*(?:pst|pusat)|st\.?\s*(?:pst|pusat)|stp)\b/i.test(text);

      if (jariBawahPusat) {
        const nJari = parseInt(jariBawahPusat[1], 10);
        tfu = cleanNumber(22 - nJari, { ...DATA_CLEANING_BOUNDS.tfu, integer: true });
      } else if (setinggiPusat) {
        tfu = 22;
      } else {
        // Prioritas C: "TFU: 28" tanpa satuan "cm" dan tidak diikuti "j/jr/jari"
        const bareTfu = text.match(/tfu\s*[:=]?\s*(\d{1,2})(?!\s*(?:j|jr|jari|\/|\d))/i);
        if (bareTfu) {
          tfu = cleanNumber(bareTfu[1], { ...DATA_CLEANING_BOUNDS.tfu, integer: true });
        } else {
          // Prioritas D: Angka "XX cm" yang bukan lingkar perut (LP) / LiLA
          const sanitized = text.replace(/\b(?:lp|lingkar\s*perut|lila)\s*[:=]?\s*\d+(?:[.,]\d+)?\s*(?:cm)?/gi, '');
          const genericCm = sanitized.match(/(\d+(?:[.,]\d+)?)\s*cm\b/i);
          if (genericCm) {
            tfu = cleanNumber(genericCm[1], { ...DATA_CLEANING_BOUNDS.tfu, integer: true });
          }
        }
      }
    }
  }

  // --- 2. Leopold (kode 0-3) ---
  let leopold = '';
  if (/\b(?:lintang|letli|obliq\w*|oblig|miring)\b/i.test(text)) {
    leopold = 3;
  } else if (/\b(?:bokong|sungsang|letsu|presbo\w*)\b/i.test(text)) {
    leopold = 2;
  } else if (/\b(?:kepala|kep|letkep|preskep|bap|bdp)\b/i.test(text)) {
    leopold = 1;
  } else if (/\b(?:ballotement|ball|blt|melenting)\b/i.test(text)) {
    leopold = 0;
  }

  // --- 3. DJJ (x/menit) ---
  let djj = '';
  const labeledDjj = text.match(/\b(?:djj|sjj|dd)\s*[:=(]?\s*(\d{2,4})\b/i);
  if (labeledDjj) {
    djj = cleanNumber(labeledDjj[1], { ...DATA_CLEANING_BOUNDS.djj, integer: true });
  } else {
    const rateDjj = text.match(/\b(\d{3})\s*x\s*[/\\]\s*(?:i|m|mnt|menit)\b/i);
    if (rateDjj) {
      djj = cleanNumber(rateDjj[1], { ...DATA_CLEANING_BOUNDS.djj, integer: true });
    }
  }

  return { tfu, leopold, djj };
}

/**
 * Ekstrak Gravida (G), Paritas (P), dan Abortus (A).
 * Prioritas 1: Parse teks "G.. P.. A.." dari kolom Diagnosa Awal (angka Arab maupun Romawi).
 * Prioritas 2: Fallback estimasi dari Step 4 (Anak Ke- & Pernah Hamil).
 */
export function parseGPA(diagnosisText, { childOrder = '1', everPregnant = 'Tidak' } = {}) {
  const diag = String(diagnosisText || '').trim();

  if (diag) {
    const explicitRegex = new RegExp(
      `\\bG\\s*(${ROMAN_OR_DIGIT})\\s*[,;/\\-\\s]*P\\s*(${ROMAN_OR_DIGIT})\\s*[,;/\\-\\s]*A\\s*(${ROMAN_OR_DIGIT})\\b`,
      'i'
    );
    const omittedPRegex = new RegExp(
      `\\bG\\s*(${ROMAN_OR_DIGIT})\\s+(${ROMAN_OR_DIGIT})\\s+A\\s*(${ROMAN_OR_DIGIT})\\b`,
      'i'
    );

    const match = diag.match(explicitRegex) || diag.match(omittedPRegex);
    if (match) {
      const g = parseRomanOrInt(match[1]);
      const p = parseRomanOrInt(match[2]);
      const a = parseRomanOrInt(match[3]);

      const isValid =
        !isNaN(g) &&
        !isNaN(p) &&
        !isNaN(a) &&
        g >= DATA_CLEANING_BOUNDS.gravida.min &&
        g <= DATA_CLEANING_BOUNDS.gravida.max &&
        p >= 0 &&
        a >= 0 &&
        p + a < g;

      if (isValid) {
        return { gravida: g, paritas: p, abortus: a, source: 'diagnosa' };
      }

      // Bila tertulis G/P/A namun tidak konsisten (P + A >= G atau G > 15), dikosongkan sesuai aturan cleaning
      return { gravida: '', paritas: '', abortus: '', source: 'invalid' };
    }
  }

  // Fallback estimasi dari Step 4 (tanpa mengubah tampilan form)
  const order = String(childOrder || '1').trim();
  const hadPrevious = everPregnant === 'Ya';

  if (order === '1') {
    if (hadPrevious) {
      return { gravida: 2, paritas: 0, abortus: 1, source: 'fallback' };
    }
    return { gravida: 1, paritas: 0, abortus: 0, source: 'fallback' };
  }
  if (order === '2') {
    return { gravida: 2, paritas: 1, abortus: 0, source: 'fallback' };
  }
  if (order === '3') {
    return { gravida: 3, paritas: 2, abortus: 0, source: 'fallback' };
  }
  if (order === '4') {
    return { gravida: 4, paritas: 3, abortus: 0, source: 'fallback' };
  }
  if (order === '>4') {
    return { gravida: 5, paritas: 4, abortus: 0, source: 'fallback' };
  }

  return { gravida: '', paritas: '', abortus: '', source: 'empty' };
}

/**
 * Format teks Gejala bersih (tanpa label frekuensi "(Sering)"/"(Jarang)") agar selaras dengan Data Cleaning.
 */
export function formatGejala(complaintItems, fallbackComplaintString = '') {
  if (Array.isArray(complaintItems)) {
    const activeNames = complaintItems
      .filter((item) => item && item.name && item.frequency !== 'Tidak Pernah')
      .map((item) => String(item.name).trim())
      .filter(Boolean);

    if (activeNames.length > 0) {
      return activeNames.join(', ');
    }
    return 'Tidak Ada';
  }

  const raw = String(fallbackComplaintString || '').trim();
  if (!raw || /^tidak\s+ada(?:\s+keluhan)?$/i.test(raw)) {
    return 'Tidak Ada';
  }

  const cleaned = raw
    .replace(/\s*\((?:Sering|Jarang|Tidak Pernah)\)/gi, '')
    .replace(/\s*,\s*/g, ', ')
    .trim();

  return cleaned || 'Tidak Ada';
}

/**
 * Bangun objek baris siap tulis ke sheet "Data Cleaning" (17 kolom).
 * Catatan: "no" dan "id_subjek" diisi otomatis oleh Google Apps Script,
 * sedangkan kolom "risiko" sengaja dibiarkan kosong ('') sesuai permintaan.
 */
export function buildCleaningRecord(evaluatedData, date = new Date()) {
  const usia = cleanNumber(evaluatedData.age, { ...DATA_CLEANING_BOUNDS.usia, integer: true });
  const tb = cleanNumber(evaluatedData.height, DATA_CLEANING_BOUNDS.tb);
  const bb = cleanNumber(evaluatedData.weight, DATA_CLEANING_BOUNDS.bb);

  let sistolik = cleanNumber(evaluatedData.systolic, { ...DATA_CLEANING_BOUNDS.sistolik, integer: true });
  let diastolik = cleanNumber(evaluatedData.diastolic, { ...DATA_CLEANING_BOUNDS.diastolik, integer: true });
  if (sistolik !== '' && diastolik !== '' && diastolik >= sistolik) {
    sistolik = '';
    diastolik = '';
  }

  const lila = cleanNumber(evaluatedData.upperArmCircumference, DATA_CLEANING_BOUNDS.lila);
  const { tfu, leopold, djj } = parsePalpation(evaluatedData.palpation);
  const { gravida, paritas, abortus, source: gpaSource } = parseGPA(evaluatedData.diagnosis, {
    childOrder: evaluatedData.childOrder,
    everPregnant: evaluatedData.everPregnant
  });
  const gejala = formatGejala(evaluatedData.complaintItems, evaluatedData.complaint);

  return {
    bulan_tahun: formatBulanTahun(date),
    usia,
    tb,
    bb,
    sistolik,
    diastolik,
    lila,
    tfu,
    leopold,
    djj,
    gravida,
    paritas,
    abortus,
    gejala,
    risiko: '',
    _meta: {
      gpaSource
    }
  };
}
