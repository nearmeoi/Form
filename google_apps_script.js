/**
 * Google Apps Script — 1 Sheet saja ("Data Cleaning")
 * Kolom A–Q (17 kolom): persis sheet Data Cleaning pada DATA_REKAM_MEDIS_2024_2026.xlsx
 * Kolom R (kolom 18, tersembunyi): NIK (teks @) untuk lookup auto-fill & ID Subjek konsisten
 */

const PREFERRED_SHEET_NAME = "Data Cleaning";

const HEADERS = [
  "No",
  "Bulan Tahun",
  "ID Subjek",
  "Usia (tahun)",
  "TB (cm)",
  "BB (kg)",
  "Sistolik (mmHg)",
  "Diastolik (mmHg)",
  "LiLA (cm)",
  "TFU (cm)",
  "Leopold (kode 0–3)",
  "DJJ (x/menit)",
  "Gravida (G)",
  "Paritas (P)",
  "Abortus (A)",
  "Gejala",
  "Risiko",
  "NIK"
];

const MONTHS = [
  "Januari", "Februari", "Maret", "April", "Mei", "Juni",
  "Juli", "Agustus", "September", "Oktober", "November", "Desember"
];

const LEOPOLD_TEXT = { "0": "Ball (+)", "1": "Kepala", "2": "Sungsang", "3": "Lintang" };

function getTargetSheet() {
  var ss = SpreadsheetApp.getActiveSpreadsheet();
  return ss.getSheetByName(PREFERRED_SHEET_NAME)
    || ss.getSheetByName("Sheet1")
    || ss.getActiveSheet();
}

function setupSheetHeaders(sheet) {
  var range = sheet.getRange(1, 1, 1, HEADERS.length);
  range.setValues([HEADERS])
    .setFontWeight("bold")
    .setBackground("#2563EB")
    .setFontColor("#FFFFFF")
    .setHorizontalAlignment("center")
    .setVerticalAlignment("middle");

  sheet.setFrozenRows(1);
  sheet.setRowHeight(1, 36);
  for (var i = 1; i <= 17; i++) sheet.autoResizeColumn(i);
  sheet.hideColumns(18); // Sembunyikan kolom R (NIK) agar tampilan tetap 17 kolom Data Cleaning
}

function setupSheet() {
  var sheet = getTargetSheet();
  setupSheetHeaders(sheet);
  return "Berhasil: 17 kolom Data Cleaning + kolom R (NIK tersembunyi) siap di sheet '" + sheet.getName() + "'.";
}

function toNumOrEmpty(val) {
  if (val === undefined || val === null || String(val).trim() === "") return "";
  var n = Number(String(val).replace(",", ".").trim());
  return isNaN(n) || !isFinite(n) ? "" : n;
}

function getNextNo(sheet) {
  var lastRow = sheet.getLastRow();
  if (lastRow <= 1) return 1;
  var prev = parseInt(sheet.getRange(lastRow, 1).getValue(), 10);
  return (!isNaN(prev) && prev > 0) ? prev + 1 : lastRow;
}

function getOrCreateSubjectId(sheet, nikRaw) {
  var targetNik = String(nikRaw || "").trim().toLowerCase();
  var lastRow = sheet.getLastRow();
  var maxNum = 0;

  if (lastRow > 1) {
    var rows = sheet.getRange(2, 3, lastRow - 1, 16).getDisplayValues(); // C (idx 0) s.d. R (idx 15)
    for (var i = 0; i < rows.length; i++) {
      var sid = String(rows[i][0] || "").trim();
      var rowNik = String(rows[i][15] || "").trim().toLowerCase();

      if (targetNik && rowNik === targetNik && sid) return sid;

      var m = sid.match(/^S(\d+)$/i);
      if (m) {
        var num = parseInt(m[1], 10);
        if (num > maxNum) maxNum = num;
      }
    }
  }

  var next = String(maxNum + 1);
  while (next.length < 4) next = "0" + next;
  return "S" + next;
}

function findLatestByNik(nikQuery) {
  var targetNik = String(nikQuery || "").trim().toLowerCase();
  if (!targetNik) return null;

  var sheet = getTargetSheet();
  var lastRow = sheet.getLastRow();
  if (lastRow <= 1) return null;

  var values = sheet.getRange(2, 1, lastRow - 1, HEADERS.length).getDisplayValues();
  var matchedSid = "";
  var merged = null;

  for (var i = values.length - 1; i >= 0; i--) {
    var r = values[i];
    var rowSid = String(r[2] || "").trim();
    var rowNik = String(r[17] || "").trim().toLowerCase();

    if (!matchedSid) {
      if (rowNik !== targetNik) continue;
      matchedSid = rowSid;
    } else if (rowNik !== targetNik && (!matchedSid || rowSid !== matchedSid)) {
      continue;
    }

    if (!merged) {
      merged = {
        usia: r[3] || "", tb: r[4] || "", bb: r[5] || "",
        sis: r[6] || "", dia: r[7] || "", lila: r[8] || "",
        tfu: r[9] || "", leo: r[10] || "", djj: r[11] || "",
        g: r[12] || "", p: r[13] || "", a: r[14] || "", gejala: r[15] || ""
      };
    } else {
      if (!merged.usia && r[3]) merged.usia = r[3];
      if (!merged.tb && r[4]) merged.tb = r[4];
      if (!merged.bb && r[5]) merged.bb = r[5];
      if ((!merged.sis || !merged.dia) && r[6] && r[7]) { merged.sis = r[6]; merged.dia = r[7]; }
      if (!merged.lila && r[8]) merged.lila = r[8];
      if (!merged.tfu && r[9]) merged.tfu = r[9];
      if (merged.leo === "" && r[10] !== "") merged.leo = r[10];
      if (!merged.djj && r[11]) merged.djj = r[11];
      if (!merged.g && r[12]) { merged.g = r[12]; merged.p = r[13] || "0"; merged.a = r[14] || "0"; }
    }

    if (merged.usia && merged.tb && merged.bb && merged.sis && merged.dia && merged.lila && merged.g) break;
  }

  if (!merged) return null;

  var gNum = parseInt(merged.g, 10);
  var palp = [];
  if (merged.tfu) palp.push("TFU: " + merged.tfu + " cm");
  if (merged.leo !== "" && LEOPOLD_TEXT[merged.leo]) palp.push(LEOPOLD_TEXT[merged.leo]);
  if (merged.djj) palp.push("DJJ: " + merged.djj + " x/i");

  return {
    id_subjek: matchedSid,
    nik: String(nikQuery || "").trim(),
    umur: merged.usia,
    tinggi_badan: merged.tb,
    berat_badan: merged.bb,
    tekanan_darah: (merged.sis && merged.dia) ? (merged.sis + "/" + merged.dia) : "",
    lila: merged.lila,
    palpasi: palp.join(", "),
    diagnosa: (!isNaN(gNum) && merged.p !== "" && merged.a !== "")
      ? ("G" + gNum + ", P" + merged.p + ", A" + merged.a)
      : "Supervision of normal pregnancy, unspecified",
    keluhan: merged.gejala,
    pernah_hamil: (!isNaN(gNum) && gNum > 1) ? "Ya" : "Tidak",
    kehamilan_sebelum: "Risiko rendah",
    anak_ke: !isNaN(gNum) ? (gNum >= 5 ? ">4" : String(gNum)) : "1",
    partum: merged.p !== "" ? String(merged.p) : "0"
  };
}

function doPost(e) {
  var lock = LockService.getScriptLock();
  var hasLock = false;

  try {
    hasLock = lock.tryLock(30000);
    if (!hasLock) throw new Error("Server sedang sibuk. Silakan coba lagi.");

    var sheet = getTargetSheet();
    if (sheet.getLastRow() === 0) setupSheetHeaders(sheet);

    var p = (e && e.parameter) || {};
    var nikVal = String(p.nik || p.id_pasien || "").trim();
    var now = new Date();
    var bulanTahun = String(p.bulan_tahun || "").trim() || (MONTHS[now.getMonth()] + " " + now.getFullYear());
    var gejala = String(p.gejala !== undefined ? p.gejala : (p.keluhan || p.keluhan_utama || "")).trim();
    if (!gejala || /^tidak\s+ada\s+keluhan$/i.test(gejala)) gejala = "Tidak Ada";

    var nextNo = getNextNo(sheet);
    var subjectId = getOrCreateSubjectId(sheet, nikVal);
    var nextRow = sheet.getLastRow() + 1;

    sheet.getRange(nextRow, 18).setNumberFormat("@"); // Kolom R (NIK) sebagai teks biasa
    sheet.getRange(nextRow, 1, 1, HEADERS.length).setValues([[
      nextNo,
      bulanTahun,
      subjectId,
      toNumOrEmpty(p.usia !== undefined ? p.usia : p.umur),
      toNumOrEmpty(p.tb !== undefined ? p.tb : p.tinggi_badan),
      toNumOrEmpty(p.bb !== undefined ? p.bb : p.berat_badan),
      toNumOrEmpty(p.sistolik !== undefined ? p.sistolik : p.sistole),
      toNumOrEmpty(p.diastolik !== undefined ? p.diastolik : p.diastole),
      toNumOrEmpty(p.lila),
      toNumOrEmpty(p.tfu),
      toNumOrEmpty(p.leopold),
      toNumOrEmpty(p.djj),
      toNumOrEmpty(p.gravida),
      toNumOrEmpty(p.paritas),
      toNumOrEmpty(p.abortus),
      gejala,
      "", // Kolom Risiko sengaja kosong
      nikVal
    ]]);

    SpreadsheetApp.flush();

    return ContentService
      .createTextOutput(JSON.stringify({ result: "success", no: nextNo, id_subjek: subjectId }))
      .setMimeType(ContentService.MimeType.JSON);
  } catch (err) {
    return ContentService
      .createTextOutput(JSON.stringify({ result: "error", message: err.toString() }))
      .setMimeType(ContentService.MimeType.JSON);
  } finally {
    if (hasLock) lock.releaseLock();
  }
}

function doGet(e) {
  var params = (e && e.parameter) || {};
  var action = params.action || "";

  if (action === "setup") {
    return ContentService
      .createTextOutput(JSON.stringify({ result: "success", message: setupSheet() }))
      .setMimeType(ContentService.MimeType.JSON);
  }

  if (action === "lookup") {
    var record = findLatestByNik(params.nik || "");
    return ContentService
      .createTextOutput(JSON.stringify({ result: "success", found: Boolean(record), data: record }))
      .setMimeType(ContentService.MimeType.JSON);
  }

  return ContentService
    .createTextOutput(JSON.stringify({
      status: "Apps Script aktif (1 Sheet Data Cleaning + kolom R NIK tersembunyi)"
    }))
    .setMimeType(ContentService.MimeType.JSON);
}
