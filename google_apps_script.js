/**
 * Google Apps Script — Output 2 Sheet:
 * 1. "Data Cleaning" (17 kolom persis sheet Data Cleaning pada DATA_REKAM_MEDIS_2024_2026.xlsx)
 * 2. "Master_NIK"    (internal: pemetaan NIK <-> ID Subjek & data form terakhir untuk auto-fill Step 1)
 */

const CLEANING_SHEET_NAME = "Data Cleaning";
const MASTER_SHEET_NAME = "Master_NIK";

// 17 Kolom standar persis sheet "Data Cleaning" di DATA_REKAM_MEDIS_2024_2026.xlsx
const CLEANING_COLUMNS = [
  { key: "no", title: "No" },
  { key: "bulan_tahun", title: "Bulan Tahun" },
  { key: "id_subjek", title: "ID Subjek" },
  { key: "usia", title: "Usia (tahun)" },
  { key: "tb", title: "TB (cm)" },
  { key: "bb", title: "BB (kg)" },
  { key: "sistolik", title: "Sistolik (mmHg)" },
  { key: "diastolik", title: "Diastolik (mmHg)" },
  { key: "lila", title: "LiLA (cm)" },
  { key: "tfu", title: "TFU (cm)" },
  { key: "leopold", title: "Leopold (kode 0–3)" },
  { key: "djj", title: "DJJ (x/menit)" },
  { key: "gravida", title: "Gravida (G)" },
  { key: "paritas", title: "Paritas (P)" },
  { key: "abortus", title: "Abortus (A)" },
  { key: "gejala", title: "Gejala" },
  { key: "risiko", title: "Risiko" }
];

// Kolom internal Master_NIK untuk menjaga konsistensi ID Subjek & auto-fill NIK di form
const MASTER_COLUMNS = [
  { key: "id_subjek", title: "ID Subjek" },
  { key: "nik", title: "NIK" },
  { key: "umur", title: "Umur" },
  { key: "keluhan", title: "Keluhan" },
  { key: "diagnosa", title: "Diagnosa" },
  { key: "tinggi_badan", title: "Tinggi Badan" },
  { key: "berat_badan", title: "Berat Badan" },
  { key: "tekanan_darah", title: "Tekanan Darah" },
  { key: "lila", title: "LILA" },
  { key: "palpasi", title: "Palpasi" },
  { key: "pernah_hamil", title: "Pernah Hamil" },
  { key: "kehamilan_sebelum", title: "Kehamilan Sebelum" },
  { key: "anak_ke", title: "Anak Ke-" },
  { key: "partum", title: "Partum" }
];

const INDONESIAN_MONTHS = [
  "Januari", "Februari", "Maret", "April", "Mei", "Juni",
  "Juli", "Agustus", "September", "Oktober", "November", "Desember"
];

/**
 * Ambil atau buat sheet berdasarkan nama
 */
function getOrCreateSheet(ss, sheetName) {
  var sheet = ss.getSheetByName(sheetName);
  if (!sheet) {
    sheet = ss.insertSheet(sheetName);
  }
  return sheet;
}

/**
 * Pasang header standar pada sheet bila masih kosong
 */
function ensureHeaders(cleaningSheet, masterSheet) {
  if (cleaningSheet.getLastRow() === 0) {
    setupSheetHeaderRow(cleaningSheet, CLEANING_COLUMNS, "#2563EB");
  }
  if (masterSheet.getLastRow() === 0) {
    setupSheetHeaderRow(masterSheet, MASTER_COLUMNS, "#475569");
  }
}

/**
 * Format dan tata letak header (warna rapi, font tebal putih, beku baris 1)
 */
function setupSheetHeaderRow(sheet, columns, bgColor) {
  var titles = columns.map(function(col) { return col.title; });
  var range = sheet.getRange(1, 1, 1, titles.length);
  range.setValues([titles]);
  range
    .setFontWeight("bold")
    .setBackground(bgColor)
    .setFontColor("#FFFFFF")
    .setHorizontalAlignment("center")
    .setVerticalAlignment("middle");

  sheet.setFrozenRows(1);
  sheet.setRowHeight(1, 36);

  for (var i = 1; i <= titles.length; i++) {
    sheet.autoResizeColumn(i);
  }
}

/**
 * FUNGSI SETUP MANDIRI:
 * Bisa dijalankan dari Apps Script Editor (pilih 'setupSheet' lalu klik 'Run'),
 * atau diakses lewat browser: https://script.google.com/.../exec?action=setup
 */
function setupSheet() {
  var ss = SpreadsheetApp.getActiveSpreadsheet();
  var cleaningSheet = getOrCreateSheet(ss, CLEANING_SHEET_NAME);
  var masterSheet = getOrCreateSheet(ss, MASTER_SHEET_NAME);

  setupSheetHeaderRow(cleaningSheet, CLEANING_COLUMNS, "#2563EB");
  setupSheetHeaderRow(masterSheet, MASTER_COLUMNS, "#475569");

  return "Berhasil: Sheet 'Data Cleaning' (17 kolom) dan 'Master_NIK' telah diatur otomatis.";
}

/**
 * Konversi nilai numerik tervalidasi (mengembalikan "" bila kosong atau di luar batas)
 */
function toValidNumber(val, min, max, isInt) {
  if (val === undefined || val === null || String(val).trim() === "") return "";
  var num = Number(String(val).replace(",", ".").trim());
  if (isNaN(num) || !isFinite(num)) return "";
  if (min !== undefined && num < min) return "";
  if (max !== undefined && num > max) return "";
  return isInt ? Math.round(num) : Math.round(num * 100) / 100;
}

/**
 * Format Bulan Tahun Bahasa Indonesia (server-side fallback)
 */
function getCurrentBulanTahun() {
  var now = new Date();
  return INDONESIAN_MONTHS[now.getMonth()] + " " + now.getFullYear();
}

/**
 * Ambil nomor urut (No) berikutnya pada sheet Data Cleaning
 */
function getNextRowNumber(cleaningSheet) {
  var lastRow = cleaningSheet.getLastRow();
  if (lastRow <= 1) return 1;

  var lastVal = cleaningSheet.getRange(lastRow, 1).getValue();
  var parsed = parseInt(lastVal, 10);
  if (!isNaN(parsed) && parsed > 0) {
    return parsed + 1;
  }
  return lastRow;
}

/**
 * Cari atau buat ID Subjek anonim (S0001, S0002, ...) berdasarkan NIK.
 * Jika Data Cleaning sudah berisi data historis (mis. S0001..S1927),
 * penomoran otomatis melanjutkan dari angka terbesar.
 */
function getOrCreateSubjectId(masterSheet, cleaningSheet, nikRaw) {
  var targetNik = String(nikRaw || "").trim().toLowerCase();
  var maxIdNum = 0;

  // 1. Cek di Master_NIK apakah NIK sudah pernah tercatat
  var masterLastRow = masterSheet.getLastRow();
  if (masterLastRow > 1) {
    var masterPairs = masterSheet.getRange(2, 1, masterLastRow - 1, 2).getDisplayValues();
    for (var i = 0; i < masterPairs.length; i++) {
      var sid = String(masterPairs[i][0] || "").trim();
      var rowNik = String(masterPairs[i][1] || "").trim().toLowerCase();

      var m = sid.match(/^S(\d+)$/i);
      if (m) {
        var n = parseInt(m[1], 10);
        if (n > maxIdNum) maxIdNum = n;
      }

      if (targetNik && rowNik === targetNik && sid) {
        return sid;
      }
    }
  }

  // 2. Cek juga nomor ID Subjek terbesar di sheet Data Cleaning (kolom 3)
  var cleanLastRow = cleaningSheet.getLastRow();
  if (cleanLastRow > 1) {
    var cleanIds = cleaningSheet.getRange(2, 3, cleanLastRow - 1, 1).getDisplayValues();
    for (var j = 0; j < cleanIds.length; j++) {
      var cSid = String(cleanIds[j][0] || "").trim();
      var cm = cSid.match(/^S(\d+)$/i);
      if (cm) {
        var cn = parseInt(cm[1], 10);
        if (cn > maxIdNum) maxIdNum = cn;
      }
    }
  }

  var nextNum = maxIdNum + 1;
  var padded = String(nextNum);
  while (padded.length < 4) {
    padded = "0" + padded;
  }
  return "S" + padded;
}

/**
 * Cari data kunjungan terakhir berdasarkan NIK di Master_NIK (scan dari baris terbawah)
 */
function findLatestByNik(nikQuery) {
  var target = String(nikQuery || "").trim().toLowerCase();
  if (!target) return null;

  var ss = SpreadsheetApp.getActiveSpreadsheet();
  var masterSheet = ss.getSheetByName(MASTER_SHEET_NAME);
  if (!masterSheet) return null;

  var lastRow = masterSheet.getLastRow();
  if (lastRow <= 1) return null;

  var values = masterSheet.getRange(2, 1, lastRow - 1, MASTER_COLUMNS.length).getDisplayValues();
  for (var i = values.length - 1; i >= 0; i--) {
    var row = values[i];
    var rowNik = String(row[1] || "").trim().toLowerCase();
    if (rowNik === target) {
      var data = {};
      for (var c = 0; c < MASTER_COLUMNS.length; c++) {
        data[MASTER_COLUMNS[c].key] = row[c] || "";
      }
      return data;
    }
  }
  return null;
}

/**
 * Fallback parse Sistolik/Diastolik dari string "120/80" bila tidak dikirim terpisah
 */
function parseBpFallback(bpStr) {
  var m = String(bpStr || "").trim().match(/^(\d{2,3})\s*[\/\-]\s*(\d{2,3})$/);
  if (!m) return { sistolik: "", diastolik: "" };
  return { sistolik: m[1], diastolik: m[2] };
}

function doPost(e) {
  var lock = LockService.getScriptLock();
  var hasLock = false;

  try {
    hasLock = lock.tryLock(30000);
    if (!hasLock) {
      throw new Error("Server sedang sibuk memproses antrean. Silakan coba lagi.");
    }

    var ss = SpreadsheetApp.getActiveSpreadsheet();
    var cleaningSheet = getOrCreateSheet(ss, CLEANING_SHEET_NAME);
    var masterSheet = getOrCreateSheet(ss, MASTER_SHEET_NAME);

    ensureHeaders(cleaningSheet, masterSheet);

    var p = (e && e.parameter) || {};
    var nikVal = String(p.nik || p.id_pasien || "").trim();

    // 1. Tentukan No urut & ID Subjek anonim
    var nextNo = getNextRowNumber(cleaningSheet);
    var subjectId = getOrCreateSubjectId(masterSheet, cleaningSheet, nikVal);
    var bulanTahun = String(p.bulan_tahun || "").trim() || getCurrentBulanTahun();

    // 2. Siapkan 12 variabel prediktor tervalidasi sesuai batas klinis Data Cleaning
    var usia = toValidNumber(p.usia !== undefined ? p.usia : p.umur, 14, 55, true);
    var tb = toValidNumber(p.tb !== undefined ? p.tb : p.tinggi_badan, 125, 190, false);
    var bb = toValidNumber(p.bb !== undefined ? p.bb : p.berat_badan, 30, 150, false);

    var bpFallback = parseBpFallback(p.tekanan_darah);
    var rawSis = p.sistolik !== undefined ? p.sistolik : (p.sistole !== undefined ? p.sistole : bpFallback.sistolik);
    var rawDia = p.diastolik !== undefined ? p.diastolik : (p.diastole !== undefined ? p.diastole : bpFallback.diastolik);
    var sistolik = toValidNumber(rawSis, 70, 220, true);
    var diastolik = toValidNumber(rawDia, 40, 140, true);
    if (sistolik !== "" && diastolik !== "" && diastolik >= sistolik) {
      sistolik = "";
      diastolik = "";
    }

    var lila = toValidNumber(p.lila, 15, 45, false);
    var tfu = toValidNumber(p.tfu, 5, 45, true);
    var leopold = toValidNumber(p.leopold, 0, 3, true);
    var djj = toValidNumber(p.djj, 100, 180, true);

    var gravida = toValidNumber(p.gravida, 1, 15, true);
    var paritas = toValidNumber(p.paritas, 0, 14, true);
    var abortus = toValidNumber(p.abortus, 0, 14, true);
    if (gravida === "" || paritas === "" || abortus === "" || (paritas + abortus >= gravida)) {
      gravida = "";
      paritas = "";
      abortus = "";
    }

    var gejala = String(p.gejala !== undefined ? p.gejala : (p.keluhan || p.keluhan_utama || "")).trim();
    if (!gejala || /^tidak\s+ada\s+keluhan$/i.test(gejala)) {
      gejala = "Tidak Ada";
    }

    // Kolom Risiko sengaja dibiarkan kosong (disalin terpisah dari laporan program KIA)
    var risiko = "";

    // 3. Tulis ke sheet "Data Cleaning" (17 kolom persis Excel)
    var nextCleaningRow = cleaningSheet.getLastRow() + 1;
    var cleaningRowValues = [
      nextNo,
      bulanTahun,
      subjectId,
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
      risiko
    ];
    cleaningSheet.getRange(nextCleaningRow, 1, 1, cleaningRowValues.length).setValues([cleaningRowValues]);

    // 4. Tulis ke sheet internal "Master_NIK" untuk mapping ID Subjek & auto-fill NIK
    var nextMasterRow = masterSheet.getLastRow() + 1;
    var masterRowValues = [
      subjectId,
      nikVal,
      p.umur || "",
      p.keluhan || p.keluhan_utama || "",
      p.diagnosa || "",
      p.tinggi_badan || "",
      p.berat_badan || "",
      p.tekanan_darah || "",
      p.lila || "",
      p.palpasi || "",
      p.pernah_hamil || "",
      p.kehamilan_sebelum || "",
      p.anak_ke || "",
      p.partum || ""
    ];
    masterSheet.getRange(nextMasterRow, 2).setNumberFormat("@");
    masterSheet.getRange(nextMasterRow, 1, 1, masterRowValues.length).setValues([masterRowValues]);

    SpreadsheetApp.flush();

    return ContentService
      .createTextOutput(JSON.stringify({
        result: "success",
        no: nextNo,
        id_subjek: subjectId
      }))
      .setMimeType(ContentService.MimeType.JSON);

  } catch (err) {
    return ContentService
      .createTextOutput(JSON.stringify({ result: "error", message: err.toString() }))
      .setMimeType(ContentService.MimeType.JSON);
  } finally {
    if (hasLock) {
      lock.releaseLock();
    }
  }
}

function doGet(e) {
  var params = (e && e.parameter) || {};
  var action = params.action || "";

  if (action === "setup") {
    var msg = setupSheet();
    return ContentService
      .createTextOutput(JSON.stringify({ result: "success", message: msg }))
      .setMimeType(ContentService.MimeType.JSON);
  }

  if (action === "lookup") {
    var nik = params.nik || "";
    var record = findLatestByNik(nik);
    return ContentService
      .createTextOutput(JSON.stringify({
        result: "success",
        found: Boolean(record),
        data: record
      }))
      .setMimeType(ContentService.MimeType.JSON);
  }

  return ContentService
    .createTextOutput(JSON.stringify({
      status: "Apps Script aktif (Output Data Cleaning 17 Kolom)",
      info: "Gunakan '?action=setup' untuk mengatur sheet 'Data Cleaning' & 'Master_NIK', atau '?action=lookup&nik=...' untuk mencari pasien."
    }))
    .setMimeType(ContentService.MimeType.JSON);
}
