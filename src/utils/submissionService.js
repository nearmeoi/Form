/**
 * Service untuk penanganan pengiriman data, pencarian riwayat NIK (auto-fill),
 * dan sinkronisasi dengan Google Spreadsheet.
 */

const STORAGE_KEY = 'maternal_screening_history';
const LATEST_KEY = 'maternal_latest_submission';
const DEFAULT_TIMEOUT_MS = 12000;

/**
 * Buat ID Referensi Unik (contoh: REF-261012-A8D2)
 */
export function generateReferenceId() {
  const dateStr = new Date().toISOString().slice(2, 10).replace(/-/g, '');
  const randomPart = Math.random().toString(36).substring(2, 6).toUpperCase();
  return `REF-${dateStr}-${randomPart}`;
}

/**
 * Normalisasi NIK untuk pencocokan
 */
function normalizeNik(value) {
  return String(value || '').trim().toLowerCase();
}

/**
 * Ambil seluruh riwayat lokal dari localStorage
 */
export function getLocalHistory() {
  try {
    const existingJson = localStorage.getItem(STORAGE_KEY);
    if (!existingJson) return [];
    const parsed = JSON.parse(existingJson);
    return Array.isArray(parsed) ? parsed : [];
  } catch (err) {
    console.warn('Gagal membaca riwayat dari LocalStorage:', err);
    return [];
  }
}

/**
 * Cari data kunjungan terakhir berdasarkan NIK di LocalStorage
 */
export function findPatientByNikLocal(nik) {
  const target = normalizeNik(nik);
  if (!target) return null;

  const history = getLocalHistory();
  const match = history.find((item) => {
    const itemNik = item?.patientData?.nik || item?.patientData?.patientId;
    return normalizeNik(itemNik) === target;
  });

  if (!match) return null;

  return {
    source: 'local',
    timestamp: match.timestamp || null,
    patientData: match.patientData || {}
  };
}

/**
 * Ambil maksimal N NIK terbaru yang tersimpan lokal untuk akses cepat
 */
export function getRecentPatientsLocal(limit = 3) {
  const history = getLocalHistory();
  const seen = new Set();
  const recent = [];

  for (const item of history) {
    const rawNik = String(item?.patientData?.nik || item?.patientData?.patientId || '').trim();
    const key = normalizeNik(rawNik);
    if (!key || seen.has(key)) continue;
    seen.add(key);
    recent.push({
      nik: rawNik,
      age: item?.patientData?.age || '',
      timestamp: item?.timestamp || null
    });
    if (recent.length >= limit) break;
  }

  return recent;
}

/**
 * Cari data pasien berdasarkan NIK ke Google Apps Script Spreadsheet (jika VITE_GAS_URL tersedia)
 */
export async function lookupPatientByNikRemote(nik, timeoutMs = 4500) {
  const cleanNik = String(nik || '').trim();
  const url = import.meta.env.VITE_GAS_URL;

  if (!cleanNik || !url || typeof url !== 'string' || !url.trim()) {
    return null;
  }

  if (typeof navigator !== 'undefined' && !navigator.onLine) {
    return null;
  }

  const controller = new AbortController();
  const timerId = setTimeout(() => controller.abort(), timeoutMs);

  try {
    const separator = url.includes('?') ? '&' : '?';
    const lookupUrl = `${url}${separator}action=lookup&nik=${encodeURIComponent(cleanNik)}`;
    const response = await fetch(lookupUrl, {
      method: 'GET',
      signal: controller.signal
    });

    clearTimeout(timerId);

    if (!response.ok) return null;
    const json = await response.json();

    if (json && json.found && json.data) {
      const d = json.data;
      return {
        source: 'spreadsheet',
        timestamp: null,
        patientData: {
          idSubjek: d.id_subjek || '',
          nik: d.nik || cleanNik,
          age: d.umur || '',
          height: d.tinggi_badan || '',
          weight: d.berat_badan || '',
          upperArmCircumference: d.lila || '',
          bloodPressure: d.tekanan_darah || '',
          complaint: d.keluhan || '',
          everPregnant: d.pernah_hamil === 'Ya' ? 'Ya' : 'Tidak',
          previousPregnancyRisk: d.kehamilan_sebelum === 'Risiko tinggi' ? 'Risiko tinggi' : 'Risiko rendah',
          childOrder: d.anak_ke || '1',
          diagnosis: d.diagnosa || 'Supervision of normal pregnancy, unspecified',
          palpation: d.palpasi || ''
        }
      };
    }

    return null;
  } catch {
    clearTimeout(timerId);
    return null;
  }
}

/**
 * Lookup gabungan: cek lokal dulu (instan), lalu coba spreadsheet jika tersedia
 */
export async function lookupPatientByNik(nik) {
  const localMatch = findPatientByNikLocal(nik);
  if (localMatch) {
    return localMatch;
  }

  const remoteMatch = await lookupPatientByNikRemote(nik);
  return remoteMatch;
}

/**
 * Simpan data pemeriksaan ke LocalStorage browser
 */
export function saveToLocalQueue(record) {
  try {
    localStorage.setItem(LATEST_KEY, JSON.stringify(record));

    const history = getLocalHistory();
    // Simpan hingga 50 riwayat terakhir
    const updated = [record, ...history.filter((item) => item.refId !== record.refId)].slice(0, 50);
    localStorage.setItem(STORAGE_KEY, JSON.stringify(updated));
  } catch (err) {
    console.warn('Gagal menyimpan ke LocalStorage:', err);
  }
}

/**
 * Perbarui status sinkronisasi suatu record di LocalStorage
 */
export function updateLocalRecordStatus(refId, syncStatus, errorMessage = null) {
  try {
    const history = getLocalHistory();
    if (!history.length) return;

    const updated = history.map((item) => {
      if (item.refId === refId) {
        return {
          ...item,
          syncStatus,
          lastSyncAttempt: new Date().toISOString(),
          syncError: errorMessage
        };
      }
      return item;
    });

    localStorage.setItem(STORAGE_KEY, JSON.stringify(updated));

    const latestJson = localStorage.getItem(LATEST_KEY);
    if (latestJson) {
      const latest = JSON.parse(latestJson);
      if (latest.refId === refId) {
        localStorage.setItem(
          LATEST_KEY,
          JSON.stringify({
            ...latest,
            syncStatus,
            lastSyncAttempt: new Date().toISOString(),
            syncError: errorMessage
          })
        );
      }
    }
  } catch (err) {
    console.warn('Gagal memperbarui status record lokal:', err);
  }
}

/**
 * Kirim data ke Google Apps Script Spreadsheet dengan proteksi timeout & fallback
 */
export async function syncToSpreadsheet(payloadData, options = {}) {
  const { timeoutMs = DEFAULT_TIMEOUT_MS, maxRetries = 1 } = options;
  const url = import.meta.env.VITE_GAS_URL;

  if (!url || typeof url !== 'string' || !url.trim()) {
    return {
      success: false,
      status: 'no_url',
      message: 'URL Google Apps Script belum disetel di file .env (Data aman di penyimpanan lokal).'
    };
  }

  if (typeof navigator !== 'undefined' && !navigator.onLine) {
    return {
      success: false,
      status: 'offline',
      message: 'Perangkat sedang offline. Data tersimpan di memori perangkat dan dapat disinkronkan saat ada internet.'
    };
  }

  const params = new URLSearchParams();
  Object.keys(payloadData).forEach((key) => {
    params.append(key, payloadData[key] !== undefined && payloadData[key] !== null ? payloadData[key] : '');
  });

  let attempt = 0;
  let lastError = null;

  while (attempt <= maxRetries) {
    attempt++;
    const controller = new AbortController();
    const timerId = setTimeout(() => controller.abort(), timeoutMs);

    try {
      await fetch(url, {
        method: 'POST',
        mode: 'no-cors',
        body: params,
        signal: controller.signal
      });

      clearTimeout(timerId);
      return {
        success: true,
        status: 'synced',
        message: 'Data berhasil disinkronkan ke Google Spreadsheet.'
      };
    } catch (err) {
      clearTimeout(timerId);
      lastError = err;

      if (attempt <= maxRetries) {
        await new Promise((resolve) => setTimeout(resolve, 800));
      }
    }
  }

  const isTimeout = lastError?.name === 'AbortError';
  return {
    success: false,
    status: isTimeout ? 'timeout' : 'error',
    message: isTimeout
      ? 'Koneksi ke spreadsheet melewati batas waktu (12 detik). Kemungkinan antrean server padat.'
      : (lastError?.message || 'Gagal mengirim data ke Google Spreadsheet.')
  };
}
