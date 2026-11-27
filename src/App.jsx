import { useState, useMemo, useEffect } from 'react';
import ResultScreen from './components/ResultScreen';
import {
  evaluateRisk,
  calculateBMI,
  getBMICategory,
  validateBloodPressure
} from './utils/evaluateRisk';
import { buildCleaningRecord } from './utils/dataCleaning';
import {
  generateReferenceId,
  saveToLocalQueue,
  updateLocalRecordStatus,
  syncToSpreadsheet,
  findPatientByNikLocal,
  lookupPatientByNik,
  getRecentPatientsLocal
} from './utils/submissionService';

const TOTAL_STEPS = 5;

const COMPLAINT_LIST = [
  'Mual',
  'Mual-Muntah',
  'Pusing',
  'Sakit Kepala',
  'Nyeri Perut Bawah',
  'Nyeri Ulu Hati',
  'Batuk / Flu',
  'Kurang Nafsu Makan'
];

const CHILD_ORDER_OPTIONS = [
  { value: '1', label: 'Anak ke-1 (Pertama)' },
  { value: '2', label: 'Anak ke-2' },
  { value: '3', label: 'Anak ke-3' },
  { value: '4', label: 'Anak ke-4' },
  { value: '>4', label: '> 4 (Grande Multipara)' }
];

function createEmptyComplaintsMap() {
  return COMPLAINT_LIST.reduce((acc, curr) => {
    acc[curr] = { selected: false, frequency: 'Sering' };
    return acc;
  }, {});
}

function createInitialFormState(nik = '') {
  return {
    nik,
    age: '',
    height: '',
    weight: '',
    upperArmCircumference: '',
    bloodPressure: '',
    complaintsMap: createEmptyComplaintsMap(),
    hasCustomComplaint: false,
    customComplaintName: '',
    customComplaintFrequency: 'Sering',
    childOrder: '1',
    everPregnant: 'Tidak',
    previousPregnancyRisk: 'Risiko rendah',
    diagnosis: 'Supervision of normal pregnancy, unspecified',
    palpation: ''
  };
}

/**
 * Mengubah data riwayat pasien (dari localStorage atau Spreadsheet) menjadi state formulir
 */
function hydrateFormFromRecord(savedData, nikValue) {
  const base = createInitialFormState(nikValue);
  if (!savedData) return base;

  const complaintsMap = createEmptyComplaintsMap();
  let hasCustomComplaint = false;
  let customComplaintName = '';
  let customComplaintFrequency = 'Sering';

  if (savedData.complaintsMap && typeof savedData.complaintsMap === 'object') {
    COMPLAINT_LIST.forEach((item) => {
      if (savedData.complaintsMap[item]) {
        complaintsMap[item] = {
          selected: Boolean(savedData.complaintsMap[item].selected),
          frequency: savedData.complaintsMap[item].frequency || 'Sering'
        };
      }
    });
    hasCustomComplaint = Boolean(savedData.hasCustomComplaint);
    customComplaintName = savedData.customComplaintName || '';
    customComplaintFrequency = savedData.customComplaintFrequency || 'Sering';
  } else if (
    typeof savedData.complaint === 'string' &&
    savedData.complaint.trim() &&
    !/^(-|tidak\s+ada(?:\s+keluhan)?|t\.?a\.?k\.?)$/i.test(savedData.complaint.trim())
  ) {
    const parts = savedData.complaint.split(',').map((s) => s.trim()).filter(Boolean);
    const customNames = [];

    parts.forEach((part) => {
      const m = part.match(/^(.+?)\s*\((Sering|Jarang|Tidak Pernah)\)$/i);
      const name = m ? m[1].trim() : part;
      const freq = m ? m[2] : 'Sering';
      if (/^(-|tidak\s+ada(?:\s+keluhan)?|t\.?a\.?k\.?)$/i.test(name)) return;
      const matchedItem = COMPLAINT_LIST.find((item) => item.toLowerCase() === name.toLowerCase());
      if (matchedItem) {
        complaintsMap[matchedItem] = { selected: true, frequency: freq };
      } else {
        customNames.push(name);
        customComplaintFrequency = freq;
      }
    });

    if (customNames.length > 0) {
      hasCustomComplaint = true;
      customComplaintName = customNames.join(', ');
    }
  }

  const rawBP = String(savedData.bloodPressure || '').replace(/\s*mmHg$/i, '').trim();
  const rawLila = String(savedData.upperArmCircumference || '').replace(/\s*cm$/i, '').trim();

  const childOrder = ['1', '2', '3', '4', '>4'].includes(String(savedData.childOrder))
    ? String(savedData.childOrder)
    : '1';

  const everPregnant = savedData.everPregnant === 'Ya' || childOrder !== '1' ? 'Ya' : 'Tidak';
  const previousPregnancyRisk =
    savedData.previousPregnancyRisk === 'Risiko tinggi' ? 'Risiko tinggi' : 'Risiko rendah';

  return {
    ...base,
    nik: nikValue,
    age: savedData.age !== undefined && savedData.age !== null ? String(savedData.age) : '',
    height: savedData.height !== undefined && savedData.height !== null ? String(savedData.height) : '',
    weight: savedData.weight !== undefined && savedData.weight !== null ? String(savedData.weight) : '',
    upperArmCircumference: rawLila === '-' ? '' : rawLila,
    bloodPressure: rawBP === '-' ? '' : rawBP,
    complaintsMap,
    hasCustomComplaint,
    customComplaintName,
    customComplaintFrequency,
    childOrder,
    everPregnant,
    previousPregnancyRisk,
    diagnosis: savedData.diagnosis && savedData.diagnosis !== '-'
      ? savedData.diagnosis
      : 'Supervision of normal pregnancy, unspecified',
    palpation: savedData.palpation && savedData.palpation !== '-' ? savedData.palpation : ''
  };
}

/**
 * Chip Pill bergaya Liquid Glass dengan ikon centang bulat biru saat aktif
 */
function PillChip({ selected, onClick, children }) {
  return (
    <button
      type="button"
      onClick={onClick}
      className={`inline-flex items-center gap-2 rounded-full px-4 py-2 text-xs sm:text-[13px] transition-all duration-150 ${
        selected
          ? 'liquid-glass-pill-active text-slate-900 font-semibold'
          : 'liquid-glass-pill text-slate-700 font-medium'
      }`}
    >
      {selected && (
        <span className="w-[18px] h-[18px] rounded-full bg-blue-600 text-white flex items-center justify-center shrink-0 shadow-sm shadow-blue-600/30">
          <svg className="w-3 h-3" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={3}>
            <path strokeLinecap="round" strokeLinejoin="round" d="M4.5 12.75l6 6 9-13.5" />
          </svg>
        </span>
      )}
      <span>{children}</span>
    </button>
  );
}

const INPUT_CLASS =
  'liquid-glass-input w-full rounded-2xl px-4 py-3 text-sm text-slate-900 placeholder-slate-400';

function App() {
  const [view, setView] = useState('form');
  const [step, setStep] = useState(1);
  const [formData, setFormData] = useState(() => createInitialFormState(''));
  const [loadedNikKey, setLoadedNikKey] = useState('');
  const [autoFilledMeta, setAutoFilledMeta] = useState(null);
  const [isLookingUp, setIsLookingUp] = useState(false);
  const [stepError, setStepError] = useState('');
  const [recentPatients, setRecentPatients] = useState(() => getRecentPatientsLocal(3));

  const [evaluationResult, setEvaluationResult] = useState(null);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [isRetrying, setIsRetrying] = useState(false);
  const [refId, setRefId] = useState('');
  const [syncStatus, setSyncStatus] = useState('idle');
  const [syncError, setSyncError] = useState(null);
  const [lastSubmission, setLastSubmission] = useState(null);

  useEffect(() => {
    window.scrollTo({ top: 0, behavior: 'smooth' });
  }, [step, view]);

  // Cek cepat lokal saat mengetik NIK di Step 1
  const localNikMatch = useMemo(() => {
    const trimmed = formData.nik.trim();
    if (trimmed.length < 3) return null;
    return findPatientByNikLocal(trimmed);
  }, [formData.nik]);

  // Perhitungan IMT real-time
  const liveBMI = useMemo(() => {
    return calculateBMI(formData.height, formData.weight);
  }, [formData.height, formData.weight]);

  const liveBMICategory = useMemo(() => {
    return getBMICategory(liveBMI);
  }, [liveBMI]);

  // Status tekanan darah real-time
  const liveBPStatus = useMemo(() => {
    if (!formData.bloodPressure.trim()) return null;
    return validateBloodPressure(formData.bloodPressure);
  }, [formData.bloodPressure]);

  // Cek status "Tidak Ada Keluhan" (memperbaiki bug Keluhan Lainnya yang belum diisi)
  const isNoComplaintChecked = useMemo(() => {
    const hasAnyListChecked = Object.values(formData.complaintsMap).some((c) => c.selected);
    return !hasAnyListChecked && !formData.hasCustomComplaint;
  }, [formData.complaintsMap, formData.hasCustomComplaint]);

  const selectedComplaints = useMemo(() => {
    return COMPLAINT_LIST.filter((name) => formData.complaintsMap[name]?.selected);
  }, [formData.complaintsMap]);

  const handleChange = (e) => {
    const { name, value } = e.target;
    setStepError('');
    setFormData((prev) => ({ ...prev, [name]: value }));
  };

  const handleToggleComplaint = (item) => {
    setStepError('');
    setFormData((prev) => {
      const current = prev.complaintsMap[item] || { selected: false, frequency: 'Sering' };
      return {
        ...prev,
        complaintsMap: {
          ...prev.complaintsMap,
          [item]: {
            selected: !current.selected,
            frequency: current.frequency || 'Sering'
          }
        }
      };
    });
  };

  const handleFrequencyChange = (item, frequency) => {
    setFormData((prev) => ({
      ...prev,
      complaintsMap: {
        ...prev.complaintsMap,
        [item]: { selected: true, frequency }
      }
    }));
  };

  const handleSelectNoComplaint = () => {
    setStepError('');
    setFormData((prev) => ({
      ...prev,
      complaintsMap: createEmptyComplaintsMap(),
      hasCustomComplaint: false,
      customComplaintName: '',
      customComplaintFrequency: 'Sering'
    }));
  };

  // Sinkronisasi otomatis Hamil Anak Ke- dengan Pernah Hamil Sebelumnya
  const handleSelectChildOrder = (value) => {
    setStepError('');
    setFormData((prev) => ({
      ...prev,
      childOrder: value,
      everPregnant: value === '1' ? 'Tidak' : 'Ya'
    }));
  };

  const handleSelectEverPregnant = (value) => {
    setStepError('');
    setFormData((prev) => ({
      ...prev,
      everPregnant: value,
      childOrder: value === 'Tidak' ? '1' : prev.childOrder
    }));
  };

  // Validasi per langkah
  const validateStep = (currentStep) => {
    if (currentStep === 1) {
      if (!formData.nik.trim()) {
        return 'Mohon masukkan NIK pasien terlebih dahulu.';
      }
      return '';
    }

    if (currentStep === 2) {
      const age = parseInt(formData.age, 10);
      const height = parseFloat(formData.height);
      const weight = parseFloat(formData.weight);
      const lila = parseFloat(formData.upperArmCircumference);

      if (isNaN(age) || age < 14 || age > 55) {
        return 'Umur pasien harus diisi antara 14 hingga 55 tahun.';
      }
      if (isNaN(height) || height < 125 || height > 190) {
        return 'Tinggi badan harus dalam satuan cm (125–190 cm).';
      }
      if (isNaN(weight) || weight < 30 || weight > 150) {
        return 'Berat badan harus diisi antara 30 hingga 150 kg.';
      }
      if (isNaN(lila) || lila < 15 || lila > 45) {
        return 'Ukuran LILA harus diisi antara 15 hingga 45 cm.';
      }
      return '';
    }

    if (currentStep === 3) {
      const bpCheck = validateBloodPressure(formData.bloodPressure);
      if (!bpCheck.valid) {
        return bpCheck.error;
      }
      if (formData.hasCustomComplaint && !formData.customComplaintName.trim()) {
        return 'Mohon tuliskan nama keluhan lainnya atau batalkan pilihan "Lainnya".';
      }
      return '';
    }

    if (currentStep === 5) {
      if (!formData.diagnosis.trim()) {
        return 'Diagnosa awal tidak boleh kosong.';
      }
      return '';
    }

    return '';
  };

  // Navigasi ke langkah berikutnya (termasuk lookup auto-fill NIK pada Step 1)
  const handleNextStep = async () => {
    const err = validateStep(step);
    if (err) {
      setStepError(err);
      return;
    }

    setStepError('');

    if (step === 1) {
      const cleanNik = formData.nik.trim();
      const normalizedKey = cleanNik.toLowerCase();

      // Hanya jalankan lookup/hydrasi jika NIK berbeda dari yang sudah dimuat sebelumnya
      if (normalizedKey !== loadedNikKey) {
        setIsLookingUp(true);
        try {
          const found = await lookupPatientByNik(cleanNik);
          if (found && found.patientData) {
            setFormData(hydrateFormFromRecord(found.patientData, cleanNik));
            setAutoFilledMeta({
              source: found.source,
              timestamp: found.timestamp,
              nik: cleanNik
            });
          } else {
            // NIK baru: bersihkan field langkah 2–5 agar data pasien sebelumnya tidak terbawa
            setFormData(createInitialFormState(cleanNik));
            setAutoFilledMeta(null);
          }
          setLoadedNikKey(normalizedKey);
        } finally {
          setIsLookingUp(false);
        }
      }
    }

    setStep((prev) => Math.min(prev + 1, TOTAL_STEPS));
  };

  const handlePrevStep = () => {
    setStepError('');
    setStep((prev) => Math.max(prev - 1, 1));
  };

  const handleClearAutoFill = () => {
    const currentNik = formData.nik.trim();
    setFormData(createInitialFormState(currentNik));
    setAutoFilledMeta(null);
    setStepError('');
  };

  // Submit akhir di Step 5
  const handleSubmit = async (e) => {
    e.preventDefault();
    if (step < TOTAL_STEPS) {
      await handleNextStep();
      return;
    }

    const err = validateStep(5);
    if (err) {
      setStepError(err);
      return;
    }

    if (isSubmitting) return;
    setIsSubmitting(true);
    setSyncError(null);
    setStepError('');

    // 1. Kumpulkan daftar keluhan
    const complaintItems = [];
    COMPLAINT_LIST.forEach((name) => {
      const entry = formData.complaintsMap[name];
      if (entry && entry.selected) {
        complaintItems.push({ name, frequency: entry.frequency });
      }
    });

    if (formData.hasCustomComplaint && formData.customComplaintName.trim()) {
      complaintItems.push({
        name: formData.customComplaintName.trim(),
        frequency: formData.customComplaintFrequency
      });
    }

    const activeComplaints = complaintItems.filter((c) => c.frequency !== 'Tidak Pernah');
    const complaintString = activeComplaints.length > 0
      ? activeComplaints.map((c) => `${c.name} (${c.frequency})`).join(', ')
      : 'Tidak Ada Keluhan';

    // Parse tekanan darah
    const bpCheck = validateBloodPressure(formData.bloodPressure);
    const systolic = bpCheck.systolic ? String(bpCheck.systolic) : '';
    const diastolic = bpCheck.diastolic ? String(bpCheck.diastolic) : '';
    const formattedBP = bpCheck.formatted || formData.bloodPressure.trim();
    const cleanNik = formData.nik.trim();

    const evaluatedData = {
      ...formData,
      nik: cleanNik,
      patientId: cleanNik,
      systolic,
      diastolic,
      bloodPressure: formattedBP,
      complaintItems,
      complaint: complaintString,
      bmi: liveBMI,
      bmiCategory: liveBMICategory.label
    };

    // 2. Evaluasi risiko forward chaining & bangun baris bersih format Data Cleaning (17 kolom)
    const cleaningRecord = buildCleaningRecord(evaluatedData);
    const evaluation = {
      ...evaluateRisk(evaluatedData),
      cleaningRecord
    };
    const generatedRefId = generateReferenceId();

    // 3. Simpan lokal (offline-first & bahan auto-fill NIK kunjungan berikutnya)
    const localRecord = {
      refId: generatedRefId,
      timestamp: new Date().toISOString(),
      patientData: evaluatedData,
      cleaningRecord,
      evaluationResult: evaluation,
      syncStatus: 'pending'
    };
    saveToLocalQueue(localRecord);
    setRecentPatients(getRecentPatientsLocal(3));

    // Estimasi partum (untuk log Master_NIK)
    let calculatedPartum = '0';
    if (evaluatedData.everPregnant === 'Ya') {
      const childNum = parseInt(evaluatedData.childOrder, 10);
      if (!isNaN(childNum) && childNum > 1) {
        calculatedPartum = String(childNum - 1);
      } else if (evaluatedData.childOrder === '>4') {
        calculatedPartum = '>3';
      }
    }

    // 4. Payload untuk Google Spreadsheet:
    //    - Field Data Cleaning (17 kolom, Risiko dikosongkan) -> sheet "Data Cleaning"
    //    - Field asli form -> sheet internal "Master_NIK" (untuk mapping ID Subjek & auto-fill)
    const payload = {
      ref_id: generatedRefId,
      nik: cleanNik,
      id_pasien: cleanNik,
      bulan_tahun: cleaningRecord.bulan_tahun,
      usia: cleaningRecord.usia,
      tb: cleaningRecord.tb,
      bb: cleaningRecord.bb,
      sistolik: cleaningRecord.sistolik,
      diastolik: cleaningRecord.diastolik,
      lila: cleaningRecord.lila,
      tfu: cleaningRecord.tfu,
      leopold: cleaningRecord.leopold,
      djj: cleaningRecord.djj,
      gravida: cleaningRecord.gravida,
      paritas: cleaningRecord.paritas,
      abortus: cleaningRecord.abortus,
      gejala: cleaningRecord.gejala,
      risiko: '',
      umur: evaluatedData.age,
      keluhan: complaintString,
      keluhan_utama: complaintString,
      diagnosa: evaluatedData.diagnosis,
      tinggi_badan: evaluatedData.height,
      berat_badan: evaluatedData.weight,
      tekanan_darah: formattedBP,
      sistole: systolic,
      diastole: diastolic,
      anak_ke: evaluatedData.childOrder,
      partum: calculatedPartum,
      pernah_hamil: evaluatedData.everPregnant,
      kehamilan_sebelum: evaluatedData.everPregnant === 'Ya' ? evaluatedData.previousPregnancyRisk : '-',
      palpasi: evaluatedData.palpation,
      skor_risiko: evaluation.score.toString(),
      level_risiko: evaluation.level,
      kesimpulan: evaluation.title
    };

    setRefId(generatedRefId);
    setEvaluationResult(evaluation);
    setLastSubmission({ payload, refId: generatedRefId });

    // 5. Kirim ke Google Spreadsheet
    try {
      const syncRes = await syncToSpreadsheet(payload, { timeoutMs: 12000, maxRetries: 1 });
      if (syncRes.success) {
        setSyncStatus('synced');
        setSyncError(null);
        updateLocalRecordStatus(generatedRefId, 'synced');
      } else {
        setSyncStatus(syncRes.status);
        setSyncError(syncRes.message);
        updateLocalRecordStatus(generatedRefId, syncRes.status, syncRes.message);
      }
    } catch (syncErr) {
      console.error('Unhandled sync error:', syncErr);
      setSyncStatus('error');
      setSyncError('Koneksi terputus saat menyimpan data ke spreadsheet.');
      updateLocalRecordStatus(generatedRefId, 'error', syncErr.message);
    } finally {
      setIsSubmitting(false);
      setView('result');
    }
  };

  const handleRetrySync = async () => {
    if (!lastSubmission || isRetrying) return;
    setIsRetrying(true);

    try {
      const result = await syncToSpreadsheet(lastSubmission.payload, { timeoutMs: 12000, maxRetries: 0 });
      if (result.success) {
        setSyncStatus('synced');
        setSyncError(null);
        updateLocalRecordStatus(lastSubmission.refId, 'synced');
      } else {
        setSyncStatus(result.status);
        setSyncError(result.message);
        updateLocalRecordStatus(lastSubmission.refId, result.status, result.message);
      }
    } catch {
      setSyncStatus('error');
      setSyncError('Koneksi masih belum stabil. Silakan coba lagi nanti.');
    } finally {
      setIsRetrying(false);
    }
  };

  const handleReset = () => {
    setFormData(createInitialFormState(''));
    setLoadedNikKey('');
    setAutoFilledMeta(null);
    setStep(1);
    setStepError('');
    setEvaluationResult(null);
    setSyncStatus('idle');
    setSyncError(null);
    setRefId('');
    setLastSubmission(null);
    setRecentPatients(getRecentPatientsLocal(3));
    setView('form');
  };

  const nikDigitsCount = formData.nik.replace(/\D/g, '').length;
  const progressPercent = (step / TOTAL_STEPS) * 100;

  return (
    <div className="abstract-bg flex flex-col items-center justify-center p-4 sm:p-6 font-sans text-slate-800">
      {/* Lapisan Abstrak Putih & Biru Melayang di Belakang Kaca */}
      <div className="pointer-events-none fixed inset-0 overflow-hidden" aria-hidden="true">
        <div className="orb-float-a absolute -top-24 -left-20 w-[400px] h-[400px] rounded-full bg-gradient-to-br from-blue-400/45 via-blue-300/35 to-white/40 blur-3xl" />
        <div className="orb-float-b absolute top-1/4 -right-24 w-[420px] h-[420px] rounded-full bg-gradient-to-tr from-blue-500/35 via-blue-300/30 to-white/50 blur-3xl" />
        <div className="orb-float-a absolute -bottom-28 left-1/4 w-[460px] h-[360px] rounded-full bg-gradient-to-tr from-blue-400/40 via-blue-200/45 to-white/50 blur-3xl" />
      </div>

      <div className="relative z-10 w-full flex justify-center">
      {view === 'form' ? (
        <div className="liquid-glass-card w-full max-w-[540px] rounded-[30px] p-6 sm:p-9 animate-fadeIn">
          {/* Header Step & Progress Bar */}
          <div>
            <div className="flex items-center justify-between text-xs">
              <span className="font-semibold text-slate-600">
                Step {step}/{TOTAL_STEPS}
              </span>
              {step === 1 ? (
                <span className="inline-flex items-center gap-1.5 text-[11px] font-semibold text-blue-700 bg-white/60 border border-white/80 backdrop-blur-md px-3 py-0.5 rounded-full shadow-sm">
                  Form Kehamilan
                </span>
              ) : (
                <span className="text-[11px] font-sans font-semibold text-slate-700 bg-white/55 border border-white/75 backdrop-blur-md px-2.5 py-0.5 rounded-full">
                  NIK: {formData.nik}
                </span>
              )}
            </div>

            <div className="h-2 w-full bg-white/50 border border-white/70 rounded-full overflow-hidden mt-2.5 mb-7 p-[1px]">
              <div
                className="h-full bg-gradient-to-r from-blue-400 via-blue-600 to-blue-700 rounded-full transition-all duration-300 ease-out shadow-[0_0_12px_rgba(37,99,235,0.45)]"
                style={{ width: `${progressPercent}%` }}
              />
            </div>
          </div>

          {/* Banner Info Auto-Fill (muncul di Step 2–5 jika NIK ditemukan sebelumnya) */}
          {step > 1 && autoFilledMeta && (
            <div className="mb-5 px-3.5 py-2.5 rounded-2xl bg-blue-50/75 border border-blue-200/80 backdrop-blur-md flex items-center justify-between gap-2 text-xs text-blue-900 shadow-sm">
              <div className="flex items-center gap-2 min-w-0">
                <span className="w-5 h-5 rounded-full bg-blue-600 text-white flex items-center justify-center shrink-0">
                  <svg className="w-3 h-3" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={3}>
                    <path strokeLinecap="round" strokeLinejoin="round" d="M4.5 12.75l6 6 9-13.5" />
                  </svg>
                </span>
                <span className="truncate font-medium">
                  Data otomatis terisi dari riwayat NIK ({autoFilledMeta.source === 'spreadsheet' ? 'Spreadsheet' : 'Perangkat'})
                </span>
              </div>
              <button
                type="button"
                onClick={handleClearAutoFill}
                className="text-[11px] font-semibold text-blue-700 hover:text-blue-900 underline shrink-0"
              >
                Kosongkan
              </button>
            </div>
          )}

          <form onSubmit={handleSubmit} noValidate>
            {/* ==================== STEP 1: INPUT NIK ==================== */}
            {step === 1 && (
              <div className="space-y-6 animate-fadeIn">
                <div>
                  <h1 className="text-2xl sm:text-[26px] font-bold text-slate-900 tracking-tight leading-snug">
                    Masukkan NIK Pasien
                  </h1>
                  <p className="text-sm text-slate-600 mt-1.5 leading-relaxed">
                    Masukkan Nomor Induk Kependudukan untuk memulai pendataan. Jika NIK sudah pernah tercatat, data di langkah selanjutnya akan otomatis terisi.
                  </p>
                </div>

                <div>
                  <div className="flex items-center justify-between mb-2">
                    <label htmlFor="nik" className="block text-xs font-semibold text-slate-800">
                      NIK (Nomor Induk Kependudukan)
                    </label>
                    <span
                      className={`text-[11px] font-semibold ${
                        nikDigitsCount === 16 ? 'text-blue-700' : 'text-slate-500'
                      }`}
                    >
                      {nikDigitsCount}/16 digit
                    </span>
                  </div>
                  <input
                    type="text"
                    inputMode="numeric"
                    id="nik"
                    name="nik"
                    autoFocus
                    placeholder="Contoh: 7371012345670001"
                    value={formData.nik}
                    onChange={handleChange}
                    className={`${INPUT_CLASS} font-medium tracking-wide`}
                  />

                  {/* Feedback Status NIK */}
                  {localNikMatch ? (
                    <div className="mt-3 p-3.5 rounded-2xl bg-blue-50/70 border border-blue-200/80 backdrop-blur-md flex items-start gap-2.5 text-xs text-blue-950 shadow-sm">
                      <span className="w-5 h-5 rounded-full bg-blue-600 text-white flex items-center justify-center shrink-0 mt-0.5 shadow-sm shadow-blue-600/30">
                        <svg className="w-3 h-3" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={3}>
                          <path strokeLinecap="round" strokeLinejoin="round" d="M4.5 12.75l6 6 9-13.5" />
                        </svg>
                      </span>
                      <div>
                        <p className="font-semibold text-blue-950">Data pasien ditemukan!</p>
                        <p className="text-blue-800/85 text-[11px] mt-0.5">
                          Umur {localNikMatch.patientData.age || '-'} th · IMT {localNikMatch.patientData.bmi || '-'} · TD {localNikMatch.patientData.bloodPressure || '-'}. Klik <strong>Lanjut</strong> untuk mengisi otomatis.
                        </p>
                      </div>
                    </div>
                  ) : (
                    <p className="text-[11px] text-slate-500 mt-2">
                      Standar 16 digit (fleksibel: tetap bisa lanjut jika menggunakan kode rekam medis lain).
                    </p>
                  )}
                </div>

                {/* Akses Cepat NIK Terakhir (jika ada riwayat tersimpan di perangkat) */}
                {recentPatients.length > 0 && (
                  <div>
                    <span className="block text-xs font-semibold text-slate-700 mb-2.5">
                      NIK terakhir di perangkat ini:
                    </span>
                    <div className="flex flex-wrap gap-2">
                      {recentPatients.map((item) => (
                        <PillChip
                          key={item.nik}
                          selected={formData.nik.trim().toLowerCase() === item.nik.toLowerCase()}
                          onClick={() => {
                            setStepError('');
                            setFormData((prev) => ({ ...prev, nik: item.nik }));
                          }}
                        >
                          {item.nik}
                        </PillChip>
                      ))}
                    </div>
                  </div>
                )}
              </div>
            )}

            {/* ==================== STEP 2: FISIK & ANTROPOMETRI ==================== */}
            {step === 2 && (
              <div className="space-y-5 animate-fadeIn">
                <div>
                  <h1 className="text-2xl sm:text-[26px] font-bold text-slate-900 tracking-tight leading-snug">
                    Data Fisik &amp; Antropometri
                  </h1>
                  <p className="text-sm text-slate-600 mt-1.5 leading-relaxed">
                    Lengkapi usia dan hasil pengukuran tubuh pasien untuk menghitung IMT serta mendeteksi risiko KEK.
                  </p>
                </div>

                <div className="space-y-4">
                  <div>
                    <label htmlFor="age" className="block text-xs font-semibold text-slate-800 mb-1.5">
                      Umur Pasien (Tahun)
                    </label>
                    <input
                      type="number"
                      id="age"
                      name="age"
                      min="14"
                      max="55"
                      placeholder="Contoh: 26"
                      value={formData.age}
                      onChange={handleChange}
                      className={INPUT_CLASS}
                    />
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
                    <div>
                      <label htmlFor="height" className="block text-xs font-semibold text-slate-800 mb-1.5">
                        Tinggi Badan (cm)
                      </label>
                      <input
                        type="number"
                        step="0.1"
                        id="height"
                        name="height"
                        min="125"
                        max="190"
                        placeholder="Contoh: 155"
                        value={formData.height}
                        onChange={handleChange}
                        className={INPUT_CLASS}
                      />
                    </div>

                    <div>
                      <label htmlFor="weight" className="block text-xs font-semibold text-slate-800 mb-1.5">
                        Berat Badan (kg)
                      </label>
                      <input
                        type="number"
                        step="0.1"
                        id="weight"
                        name="weight"
                        min="30"
                        max="150"
                        placeholder="Contoh: 55"
                        value={formData.weight}
                        onChange={handleChange}
                        className={INPUT_CLASS}
                      />
                    </div>
                  </div>

                  {liveBMI && (
                    <div className="liquid-glass-subcard rounded-2xl px-4 py-3 flex items-center justify-between text-xs">
                      <span className="text-slate-600">
                        Perhitungan IMT: <strong className="text-slate-900 text-sm ml-1">{liveBMI}</strong>
                      </span>
                      <span className="px-3 py-1 rounded-full bg-blue-600/10 text-blue-800 font-semibold border border-blue-400/40">
                        {liveBMICategory.label}
                      </span>
                    </div>
                  )}

                  <div>
                    <label htmlFor="upperArmCircumference" className="block text-xs font-semibold text-slate-800 mb-1.5">
                      LILA — Lingkar Lengan Atas (cm)
                    </label>
                    <input
                      type="number"
                      step="0.1"
                      id="upperArmCircumference"
                      name="upperArmCircumference"
                      min="15"
                      max="45"
                      placeholder="Normal ≥ 23.5 cm"
                      value={formData.upperArmCircumference}
                      onChange={handleChange}
                      className={INPUT_CLASS}
                    />
                  </div>
                </div>
              </div>
            )}

            {/* ==================== STEP 3: TANDA VITAL & KELUHAN ==================== */}
            {step === 3 && (
              <div className="space-y-5 animate-fadeIn">
                <div>
                  <h1 className="text-2xl sm:text-[26px] font-bold text-slate-900 tracking-tight leading-snug">
                    Tanda Vital &amp; Keluhan
                  </h1>
                  <p className="text-sm text-slate-600 mt-1.5 leading-relaxed">
                    Masukkan tekanan darah hari ini dan pilih keluhan yang sedang dirasakan ibu.
                  </p>
                </div>

                {/* Tekanan Darah */}
                <div>
                  <div className="flex items-center justify-between mb-1.5">
                    <label htmlFor="bloodPressure" className="block text-xs font-semibold text-slate-800">
                      Tekanan Darah (mmHg)
                    </label>
                    {liveBPStatus?.valid && (
                      <span
                        className={`text-[11px] font-semibold px-2.5 py-0.5 rounded-full backdrop-blur-sm border ${
                          liveBPStatus.tone === 'rose'
                            ? 'bg-rose-100/80 text-rose-800 border-rose-200'
                            : liveBPStatus.tone === 'amber'
                              ? 'bg-amber-100/80 text-amber-800 border-amber-200'
                              : 'bg-emerald-100/80 text-emerald-800 border-emerald-200'
                        }`}
                      >
                        {liveBPStatus.statusLabel}
                      </span>
                    )}
                  </div>
                  <input
                    type="text"
                    id="bloodPressure"
                    name="bloodPressure"
                    placeholder="Contoh: 120/80"
                    value={formData.bloodPressure}
                    onChange={handleChange}
                    className={INPUT_CLASS}
                  />
                  <p className="text-[11px] text-slate-500 mt-1.5">
                    Format wajib: Sistole/Diastole (misal 110/70 atau 120/80).
                  </p>
                </div>

                {/* Keluhan sebagai Pill Chips Liquid Glass */}
                <div>
                  <span className="block text-xs font-semibold text-slate-800 mb-2.5">
                    Keluhan yang dirasakan:
                  </span>
                  <div className="flex flex-wrap gap-2">
                    <PillChip selected={isNoComplaintChecked} onClick={handleSelectNoComplaint}>
                      Tidak Ada Keluhan
                    </PillChip>

                    {COMPLAINT_LIST.map((item) => (
                      <PillChip
                        key={item}
                        selected={Boolean(formData.complaintsMap[item]?.selected)}
                        onClick={() => handleToggleComplaint(item)}
                      >
                        {item}
                      </PillChip>
                    ))}

                    <PillChip
                      selected={formData.hasCustomComplaint}
                      onClick={() => {
                        setStepError('');
                        setFormData((prev) => ({
                          ...prev,
                          hasCustomComplaint: !prev.hasCustomComplaint
                        }));
                      }}
                    >
                      Lainnya...
                    </PillChip>
                  </div>
                </div>

                {/* Pengaturan Frekuensi untuk keluhan terpilih */}
                {(selectedComplaints.length > 0 || formData.hasCustomComplaint) && (
                  <div className="space-y-2.5 pt-1">
                    <span className="block text-xs font-semibold text-slate-700">
                      Frekuensi keluhan terpilih:
                    </span>

                    {selectedComplaints.map((item) => {
                      const entry = formData.complaintsMap[item];
                      return (
                        <div
                          key={item}
                          className="liquid-glass-subcard rounded-2xl px-4 py-2.5 flex flex-col sm:flex-row sm:items-center justify-between gap-2"
                        >
                          <span className="text-xs font-semibold text-slate-800">{item}</span>
                          <div className="flex items-center gap-1.5">
                            {['Sering', 'Jarang', 'Tidak Pernah'].map((freq) => (
                              <button
                                key={freq}
                                type="button"
                                onClick={() => handleFrequencyChange(item, freq)}
                                className={`px-2.5 py-1 rounded-full text-[11px] font-medium transition ${
                                  entry.frequency === freq
                                    ? 'bg-blue-600 text-white shadow-sm shadow-blue-600/30'
                                    : 'bg-white/60 text-slate-700 border border-white/80 hover:bg-white/90'
                                }`}
                              >
                                {freq}
                              </button>
                            ))}
                          </div>
                        </div>
                      );
                    })}

                    {formData.hasCustomComplaint && (
                      <div className="liquid-glass-subcard rounded-2xl p-3.5 space-y-2.5">
                        <input
                          type="text"
                          placeholder="Tuliskan keluhan lainnya..."
                          value={formData.customComplaintName}
                          onChange={(e) => {
                            setStepError('');
                            setFormData((prev) => ({ ...prev, customComplaintName: e.target.value }));
                          }}
                          className="liquid-glass-input w-full rounded-xl px-3.5 py-2 text-xs text-slate-800"
                        />
                        <div className="flex items-center justify-between gap-2">
                          <span className="text-[11px] text-slate-600 font-medium">Frekuensi:</span>
                          <div className="flex items-center gap-1.5">
                            {['Sering', 'Jarang', 'Tidak Pernah'].map((freq) => (
                              <button
                                key={freq}
                                type="button"
                                onClick={() =>
                                  setFormData((prev) => ({ ...prev, customComplaintFrequency: freq }))
                                }
                                className={`px-2.5 py-1 rounded-full text-[11px] font-medium transition ${
                                  formData.customComplaintFrequency === freq
                                    ? 'bg-blue-600 text-white shadow-sm shadow-blue-600/30'
                                    : 'bg-white/60 text-slate-700 border border-white/80 hover:bg-white/90'
                                }`}
                              >
                                {freq}
                              </button>
                            ))}
                          </div>
                        </div>
                      </div>
                    )}
                  </div>
                )}
              </div>
            )}

            {/* ==================== STEP 4: RIWAYAT OBSTETRI & PARITAS ==================== */}
            {step === 4 && (
              <div className="space-y-6 animate-fadeIn">
                <div>
                  <h1 className="text-2xl sm:text-[26px] font-bold text-slate-900 tracking-tight leading-snug">
                    Riwayat Obstetri &amp; Paritas
                  </h1>
                  <p className="text-sm text-slate-600 mt-1.5 leading-relaxed">
                    Pilih urutan kehamilan saat ini dan riwayat kehamilan sebelumnya untuk menilai risiko paritas.
                  </p>
                </div>

                <div>
                  <span className="block text-xs font-semibold text-slate-800 mb-2.5">
                    Hamil Anak Ke-:
                  </span>
                  <div className="flex flex-wrap gap-2">
                    {CHILD_ORDER_OPTIONS.map((opt) => (
                      <PillChip
                        key={opt.value}
                        selected={formData.childOrder === opt.value}
                        onClick={() => handleSelectChildOrder(opt.value)}
                      >
                        {opt.label}
                      </PillChip>
                    ))}
                  </div>
                </div>

                <div>
                  <span className="block text-xs font-semibold text-slate-800 mb-2.5">
                    Pernah Hamil Sebelumnya?
                  </span>
                  <div className="flex flex-wrap gap-2">
                    <PillChip
                      selected={formData.everPregnant === 'Tidak'}
                      onClick={() => handleSelectEverPregnant('Tidak')}
                    >
                      Tidak (Kehamilan Pertama)
                    </PillChip>
                    <PillChip
                      selected={formData.everPregnant === 'Ya'}
                      onClick={() => handleSelectEverPregnant('Ya')}
                    >
                      Ya, Pernah
                    </PillChip>
                  </div>
                </div>

                {formData.everPregnant === 'Ya' && (
                  <div className="animate-fadeIn">
                    <span className="block text-xs font-semibold text-slate-800 mb-2.5">
                      Kondisi Kehamilan Sebelumnya:
                    </span>
                    <div className="flex flex-wrap gap-2">
                      <PillChip
                        selected={formData.previousPregnancyRisk === 'Risiko rendah'}
                        onClick={() =>
                          setFormData((prev) => ({ ...prev, previousPregnancyRisk: 'Risiko rendah' }))
                        }
                      >
                        Risiko Rendah / Tanpa Komplikasi
                      </PillChip>
                      <PillChip
                        selected={formData.previousPregnancyRisk === 'Risiko tinggi'}
                        onClick={() =>
                          setFormData((prev) => ({ ...prev, previousPregnancyRisk: 'Risiko tinggi' }))
                        }
                      >
                        Risiko Tinggi / Riwayat Komplikasi
                      </PillChip>
                    </div>
                  </div>
                )}
              </div>
            )}

            {/* ==================== STEP 5: CATATAN KLINIS & KONFIRMASI ==================== */}
            {step === 5 && (
              <div className="space-y-5 animate-fadeIn">
                <div>
                  <h1 className="text-2xl sm:text-[26px] font-bold text-slate-900 tracking-tight leading-snug">
                    Catatan Klinis &amp; Diagnosa
                  </h1>
                  <p className="text-sm text-slate-600 mt-1.5 leading-relaxed">
                    Periksa diagnosa awal dan tambahkan hasil palpasi sebelum menyimpan data evaluasi.
                  </p>
                </div>

                <div className="space-y-4">
                  <div>
                    <label htmlFor="diagnosis" className="block text-xs font-semibold text-slate-800 mb-1.5">
                      Diagnosa Awal
                    </label>
                    <input
                      type="text"
                      id="diagnosis"
                      name="diagnosis"
                      placeholder="Supervision of normal pregnancy, unspecified"
                      value={formData.diagnosis}
                      onChange={handleChange}
                      className={INPUT_CLASS}
                    />
                  </div>

                  <div>
                    <label htmlFor="palpation" className="block text-xs font-semibold text-slate-800 mb-1.5">
                      Palpasi / Catatan Khusus <span className="text-slate-500 font-normal">(Opsional)</span>
                    </label>
                    <textarea
                      id="palpation"
                      name="palpation"
                      rows={2}
                      placeholder="Contoh: TFU 28 cm, kepala, DJJ 142 x/i"
                      value={formData.palpation}
                      onChange={handleChange}
                      className={`${INPUT_CLASS} resize-none`}
                    />
                  </div>
                </div>

                {/* Ringkasan Cepat sebelum Simpan */}
                <div className="liquid-glass-subcard rounded-2xl p-4 text-xs">
                  <span className="block text-[11px] font-bold uppercase tracking-wider text-slate-500 mb-2.5">
                    Ringkasan Data Pasien
                  </span>
                  <div className="grid grid-cols-2 sm:grid-cols-3 gap-2.5">
                    <div>
                      <span className="text-slate-500 block text-[11px]">NIK</span>
                      <span className="font-semibold text-slate-900 break-all">{formData.nik}</span>
                    </div>
                    <div>
                      <span className="text-slate-500 block text-[11px]">Umur / IMT</span>
                      <span className="font-semibold text-slate-900">
                        {formData.age} th · {liveBMI || '-'}
                      </span>
                    </div>
                    <div>
                      <span className="text-slate-500 block text-[11px]">TD / LILA</span>
                      <span className="font-semibold text-slate-900">
                        {formData.bloodPressure} · {formData.upperArmCircumference} cm
                      </span>
                    </div>
                  </div>
                </div>
              </div>
            )}

            {/* Pesan Error Validasi Inline */}
            {stepError && (
              <div className="mt-5 px-4 py-2.5 rounded-2xl bg-rose-100/80 border border-rose-200 backdrop-blur-sm text-xs font-medium text-rose-800">
                {stepError}
              </div>
            )}

            {/* Tombol Navigasi Bawah Kanan (Liquid Glass Back & Next) */}
            <div className="mt-8 flex items-center justify-end gap-3">
              {step > 1 && (
                <button
                  type="button"
                  onClick={handlePrevStep}
                  disabled={isSubmitting || isLookingUp}
                  className="liquid-btn-secondary rounded-2xl text-slate-800 font-semibold text-sm px-6 py-3 disabled:opacity-50"
                >
                  Kembali
                </button>
              )}

              {step < TOTAL_STEPS ? (
                <button
                  type="submit"
                  disabled={isLookingUp}
                  className="liquid-btn-primary rounded-2xl text-white font-semibold text-sm px-7 py-3 flex items-center gap-2 disabled:opacity-60"
                >
                  {isLookingUp ? (
                    <>
                      <svg className="animate-spin w-4 h-4 text-white" fill="none" viewBox="0 0 24 24">
                        <circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4" />
                        <path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4z" />
                      </svg>
                      <span>Mencari NIK...</span>
                    </>
                  ) : (
                    <span>Lanjut</span>
                  )}
                </button>
              ) : (
                <button
                  type="submit"
                  disabled={isSubmitting}
                  className="liquid-btn-primary rounded-2xl text-white font-semibold text-sm px-7 py-3 flex items-center gap-2 disabled:opacity-60"
                >
                  {isSubmitting ? (
                    <>
                      <svg className="animate-spin w-4 h-4 text-white" fill="none" viewBox="0 0 24 24">
                        <circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4" />
                        <path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4z" />
                      </svg>
                      <span>Menyimpan...</span>
                    </>
                  ) : (
                    <span>Simpan &amp; Evaluasi</span>
                  )}
                </button>
              )}
            </div>
          </form>
        </div>
      ) : (
        <ResultScreen
          evaluationResult={evaluationResult}
          refId={refId}
          syncStatus={syncStatus}
          syncError={syncError}
          onReset={handleReset}
          onRetrySync={handleRetrySync}
          isRetrying={isRetrying}
        />
      )}
      </div>
    </div>
  );
}

export default App;
