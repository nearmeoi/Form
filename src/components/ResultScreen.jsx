import { useState } from 'react';
import { LEOPOLD_LABELS } from '../utils/dataCleaning';

function IconHeartPulse({ className = 'w-4 h-4' }) {
  return (
    <svg className={className} fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
      <path strokeLinecap="round" strokeLinejoin="round" d="M21 8.25c0-2.485-2.099-4.5-4.688-4.5-1.935 0-3.597 1.126-4.312 2.733-.715-1.607-2.377-2.733-4.313-2.733C5.1 3.75 3 5.765 3 8.25c0 7.22 9 12 9 12s9-4.78 9-12z" />
    </svg>
  );
}

function IconScale({ className = 'w-4 h-4' }) {
  return (
    <svg className={className} fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
      <path strokeLinecap="round" strokeLinejoin="round" d="M12 3v18m-8-6l4-8 4 8H4zm12 0l4-8 4 8h-8z" />
    </svg>
  );
}

function IconRuler({ className = 'w-4 h-4' }) {
  return (
    <svg className={className} fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
      <path strokeLinecap="round" strokeLinejoin="round" d="M4 6h16M4 10h16M4 14h16M4 18h16" />
    </svg>
  );
}

function IconUser({ className = 'w-4 h-4' }) {
  return (
    <svg className={className} fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
      <path strokeLinecap="round" strokeLinejoin="round" d="M15.75 6a3.75 3.75 0 11-7.5 0 3.75 3.75 0 017.5 0zM4.501 20.118a7.5 7.5 0 0114.998 0A17.933 17.933 0 0112 21.75c-2.676 0-5.216-.584-7.499-1.632z" />
    </svg>
  );
}

function IconStethoscope({ className = 'w-4 h-4' }) {
  return (
    <svg className={className} fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
      <path strokeLinecap="round" strokeLinejoin="round" d="M9 12h6m-6 4h6m2 5H7a2 2 0 01-2-2V5a2 2 0 012-2h5.586a1 1 0 01.707.293l5.414 5.414a1 1 0 01.293.707V19a2 2 0 01-2 2z" />
    </svg>
  );
}

function IconCheck({ className = 'w-4 h-4' }) {
  return (
    <svg className={className} fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2.5}>
      <path strokeLinecap="round" strokeLinejoin="round" d="M4.5 12.75l6 6 9-13.5" />
    </svg>
  );
}

function IconCopy({ className = 'w-4 h-4' }) {
  return (
    <svg className={className} fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
      <path strokeLinecap="round" strokeLinejoin="round" d="M8 7v8a2 2 0 002 2h6M8 7V5a2 2 0 012-2h4.586a1 1 0 01.707.293l4.414 4.414a1 1 0 01.293.707V15a2 2 0 01-2 2h-2M8 7H6a2 2 0 00-2 2v10a2 2 0 002 2h8a2 2 0 002-2v-2" />
    </svg>
  );
}

function IconRefresh({ className = 'w-4 h-4' }) {
  return (
    <svg className={className} fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
      <path strokeLinecap="round" strokeLinejoin="round" d="M16.023 9.348h4.992v-.001M2.985 19.644v-4.992m0 0h4.992m-4.993 0l3.181 3.183a8.25 8.25 0 0013.803-3.7M4.031 9.865a8.25 8.25 0 0113.803-3.7l3.181 3.182m0-4.991v4.99" />
    </svg>
  );
}

function IconCloudCheck({ className = 'w-4 h-4' }) {
  return (
    <svg className={className} fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
      <path strokeLinecap="round" strokeLinejoin="round" d="M12 16.5l2.25 2.25 4.5-4.5M19.5 12a4.5 4.5 0 00-6.364-4.045 6.002 6.002 0 00-11.082 3.09 4.5 4.5 0 001.946 8.955h15a4.5 4.5 0 00.5-8.999z" />
    </svg>
  );
}

function IconCloudAlert({ className = 'w-4 h-4' }) {
  return (
    <svg className={className} fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
      <path strokeLinecap="round" strokeLinejoin="round" d="M12 9v3.75m0 3.75h.007v.008H12v-.008zM19.5 12a4.5 4.5 0 00-6.364-4.045 6.002 6.002 0 00-11.082 3.09 4.5 4.5 0 001.946 8.955h15a4.5 4.5 0 00.5-8.999z" />
    </svg>
  );
}

export default function ResultScreen({
  evaluationResult,
  refId,
  syncStatus = 'synced',
  syncError = null,
  onReset,
  onRetrySync,
  isRetrying = false
}) {
  const [copied, setCopied] = useState(false);
  const [showFullDetails, setShowFullDetails] = useState(false);

  if (!evaluationResult) return null;

  const {
    level = 'rendah',
    message = '',
    flags = [],
    tips = [],
    clinicalNotes = [],
    score = 0,
    patientData = {},
    cleaningRecord = null
  } = evaluationResult;

  const nikDisplay = patientData.nik || patientData.patientId || '-';

  const themeConfig = {
    rendah: {
      statusHeading: 'Kondisi Risiko Rendah',
      badgeBg: 'bg-blue-50 text-blue-700 border-blue-200',
      badgeLabel: 'Risiko Rendah',
      heroIconBg: 'bg-blue-600',
      rippleBg: 'bg-blue-400',
      heroShadow: 'shadow-blue-600/30',
      iconSvg: (
        <svg className="w-11 h-11 text-white" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={3}>
          <path strokeLinecap="round" strokeLinejoin="round" d="M4.5 12.75l6 6 9-13.5" />
        </svg>
      )
    },
    tinggi: {
      statusHeading: 'Kondisi Risiko Tinggi',
      badgeBg: 'bg-rose-50 text-rose-800 border-rose-200',
      badgeLabel: 'Risiko Tinggi',
      heroIconBg: 'bg-rose-600',
      rippleBg: 'bg-rose-400',
      heroShadow: 'shadow-rose-600/30',
      iconSvg: (
        <svg className="w-11 h-11 text-white animate-pulse" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2.5}>
          <path strokeLinecap="round" strokeLinejoin="round" d="M12 9v3.75m-9.303 3.376c-.866 1.5.217 3.374 1.948 3.374h14.71c1.73 0 2.813-1.874 1.948-3.374L13.949 3.378c-.866-1.5-3.032-1.5-3.898 0L2.697 16.126zM12 15.75h.007v.008H12v-.008z" />
        </svg>
      )
    }
  };

  const currentTheme = themeConfig[level] || themeConfig.rendah;

  const parsedTips = tips.map((tip) => {
    const colonIndex = tip.indexOf(':');
    if (colonIndex > 0 && colonIndex < 40) {
      return {
        tag: tip.slice(0, colonIndex).trim(),
        text: tip.slice(colonIndex + 1).trim()
      };
    }
    return {
      tag: 'Panduan Klinis',
      text: tip
    };
  });

  const handleCopySummary = async () => {
    const summaryText = `*RINGKASAN EVALUASI RISIKO IBU HAMIL*
NIK: ${nikDisplay}
No. Ref: ${refId || '-'}
Status: ${currentTheme.statusHeading} (Skor: ${score})

*Parameter Vital Pasien:*
• Tekanan Darah: ${patientData.bloodPressure || '-'}
• IMT: ${patientData.bmi || '-'} (${patientData.bmiCategory?.category || '-'})
• LILA: ${patientData.upperArmCircumference || '-'}
• Usia Pasien: ${patientData.age ? `${patientData.age} Tahun` : '-'}
• Paritas: Anak ke-${patientData.childOrder || '-'}
• Keluhan: ${patientData.complaintText || 'Tidak Ada Keluhan'}
• Diagnosa: ${patientData.diagnosis || '-'}
• Palpasi: ${patientData.palpation || '-'}

*Rekomendasi:*
${tips.join('\n')}

Dicatat melalui Form Kehamilan`;

    try {
      await navigator.clipboard.writeText(summaryText);
      setCopied(true);
      setTimeout(() => setCopied(false), 2500);
    } catch {
      const el = document.createElement('textarea');
      el.value = summaryText;
      document.body.appendChild(el);
      el.select();
      document.execCommand('copy');
      document.body.removeChild(el);
      setCopied(true);
      setTimeout(() => setCopied(false), 2500);
    }
  };

  const isSynced = syncStatus === 'synced';
  const isSyncProblem = syncStatus === 'error' || syncStatus === 'timeout' || syncStatus === 'offline';

  return (
    <div className="w-full max-w-[540px] mx-auto space-y-4 font-sans animate-fadeIn">
      {/* CARD 1: STATUS PENYIMPANAN */}
      <div className="liquid-glass-card rounded-[24px] p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3 text-xs">
        <div className="flex items-center gap-3">
          {isSynced ? (
            <span className="w-8 h-8 rounded-full bg-blue-100/80 text-blue-700 flex items-center justify-center shrink-0 border border-white/80">
              <IconCloudCheck className="w-4 h-4" />
            </span>
          ) : (
            <span className="w-8 h-8 rounded-full bg-amber-100/80 text-amber-700 flex items-center justify-center shrink-0 border border-white/80">
              <IconCloudAlert className="w-4 h-4" />
            </span>
          )}

          <div>
            <div className="font-semibold text-slate-900 flex flex-wrap items-center gap-2">
              <span>{isSynced ? 'Tersimpan di Google Spreadsheet' : 'Tersimpan di Perangkat (Lokal)'}</span>
              {refId && (
                <span className="text-[10px] bg-white/65 border border-white/80 text-slate-700 px-2 py-0.5 rounded-full font-medium">
                  {refId}
                </span>
              )}
            </div>
            <p className="text-slate-600 text-[11px] mt-0.5">
              {isSynced
                ? 'Semua data pemeriksaan telah tercatat di spreadsheet.'
                : syncError || 'Koneksi spreadsheet tertunda. Data pasien aman tersimpan lokal.'}
            </p>
          </div>
        </div>

        {isSyncProblem && onRetrySync && (
          <button
            type="button"
            onClick={onRetrySync}
            disabled={isRetrying}
            className="self-start sm:self-center px-3.5 py-2 rounded-xl bg-slate-900/90 hover:bg-slate-900 text-white font-semibold text-xs flex items-center gap-1.5 transition disabled:opacity-50"
          >
            <IconRefresh className={`w-3.5 h-3.5 ${isRetrying ? 'animate-spin' : ''}`} />
            <span>{isRetrying ? 'Mengirim...' : 'Kirim Ulang'}</span>
          </button>
        )}
      </div>

      {/* CARD 2: HERO STATUS EVALUASI */}
      <div className="liquid-glass-card rounded-[30px] p-7 sm:p-8 flex flex-col items-center justify-center text-center">
        <div className="relative flex items-center justify-center my-2">
          <div className={`absolute w-24 h-24 rounded-full ${currentTheme.rippleBg} animate-ping opacity-20`} />
          <div className={`absolute w-20 h-20 rounded-full ${currentTheme.rippleBg} opacity-30 animate-pulse`} />

          <div className={`relative z-10 w-20 h-20 rounded-full ${currentTheme.heroIconBg} flex items-center justify-center shadow-lg ${currentTheme.heroShadow} border border-white/40`}>
            {currentTheme.iconSvg}
          </div>
        </div>

        <h2 className="text-xl sm:text-2xl font-bold text-slate-900 tracking-tight mt-5">
          {currentTheme.statusHeading}
        </h2>

        <div className="flex flex-wrap items-center justify-center gap-2 mt-2.5">
          <span className={`inline-flex items-center px-3 py-0.5 rounded-full text-xs font-semibold border backdrop-blur-sm ${currentTheme.badgeBg}`}>
            {currentTheme.badgeLabel}
          </span>
          <span className="text-xs text-slate-700 font-medium bg-white/60 border border-white/80 px-3 py-0.5 rounded-full">
            Skor: <strong className="text-slate-900">{score}</strong>
          </span>
          <span className="text-xs text-slate-700 font-medium bg-white/60 border border-white/80 px-3 py-0.5 rounded-full">
            NIK: {nikDisplay}
          </span>
        </div>

        {message && (
          <p className="text-xs text-slate-600 leading-relaxed mt-4 max-w-md">
            {message}
          </p>
        )}
      </div>

      {/* CARD 3: REKOMENDASI TINDAKAN & KONSELING */}
      <div className="liquid-glass-card rounded-[28px] p-6">
        <div className="flex items-center justify-between mb-4">
          <h3 className="text-base font-bold text-slate-900 tracking-tight">
            Rekomendasi Tindakan &amp; Konseling
          </h3>
          {flags.length > 0 && (
            <span className="text-xs font-semibold px-2.5 py-0.5 rounded-full bg-rose-100/80 text-rose-800 border border-rose-200">
              {flags.length} Indikator
            </span>
          )}
        </div>

        {flags.length > 0 && (
          <div className="mb-4 p-3.5 rounded-2xl bg-rose-50/70 border border-rose-200/80 backdrop-blur-sm">
            <span className="text-[11px] font-semibold text-rose-900 uppercase tracking-wider block mb-2">
              Faktor Risiko Terdeteksi:
            </span>
            <div className="flex flex-wrap gap-1.5">
              {flags.map((flag, idx) => (
                <span
                  key={idx}
                  className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-xs font-medium bg-white/80 text-rose-800 border border-rose-200/80 shadow-sm"
                >
                  <span className="w-1.5 h-1.5 rounded-full bg-rose-500" />
                  <span>{flag}</span>
                </span>
              ))}
            </div>
          </div>
        )}

        <div className="space-y-2.5">
          {parsedTips.map((tip, idx) => (
            <div
              key={idx}
              className="liquid-glass-subcard p-3.5 rounded-2xl text-xs flex items-start gap-3"
            >
              <div className="w-6 h-6 rounded-full bg-blue-600/15 text-blue-700 font-semibold text-xs flex items-center justify-center shrink-0 mt-0.5 border border-blue-400/30">
                {idx + 1}
              </div>
              <div className="flex-1">
                {tip.tag !== 'Panduan Klinis' && (
                  <span className="font-semibold text-slate-900 block mb-0.5">
                    {tip.tag}
                  </span>
                )}
                <p className="text-slate-700 leading-relaxed">{tip.text}</p>
              </div>
            </div>
          ))}
        </div>

        {clinicalNotes.length > 0 && (
          <div className="mt-4 p-3.5 bg-blue-50/70 border border-blue-200/70 backdrop-blur-sm rounded-2xl text-xs text-blue-950">
            <span className="font-bold block mb-1">Catatan Edukasi Kehamilan:</span>
            <ul className="list-disc list-inside space-y-1 text-slate-700">
              {clinicalNotes.map((note, idx) => (
                <li key={idx} className="leading-relaxed">{note}</li>
              ))}
            </ul>
          </div>
        )}
      </div>

      {/* CARD 4: DETAIL PARAMETER (KOLAPS) */}
      <div className="liquid-glass-card rounded-[24px] overflow-hidden text-xs">
        <button
          type="button"
          onClick={() => setShowFullDetails(!showFullDetails)}
          className="w-full px-5 py-4 bg-white/25 hover:bg-white/45 flex items-center justify-between font-semibold text-slate-900 transition"
        >
          <div className="flex items-center gap-2">
            <IconStethoscope className="w-4 h-4 text-blue-600" />
            <span>Lihat Parameter &amp; Rincian Formulir</span>
          </div>
          <span className="text-slate-600 text-xs">
            {showFullDetails ? 'Tutup ▲' : 'Buka ▼'}
          </span>
        </button>

        {showFullDetails && (
          <div className="p-5 border-t border-white/60 space-y-4">
            <div className="grid grid-cols-2 sm:grid-cols-3 gap-2.5">
              <div className="liquid-glass-subcard p-3 rounded-2xl">
                <div className="flex items-center justify-between text-slate-600 mb-1">
                  <span className="text-[11px] font-medium">Tekanan Darah</span>
                  <IconHeartPulse className="w-3.5 h-3.5 text-rose-500" />
                </div>
                <div className="text-sm font-bold text-slate-900">
                  {patientData.bloodPressure || '-'}
                </div>
              </div>

              <div className="liquid-glass-subcard p-3 rounded-2xl">
                <div className="flex items-center justify-between text-slate-600 mb-1">
                  <span className="text-[11px] font-medium">Status IMT</span>
                  <IconScale className="w-3.5 h-3.5 text-blue-600" />
                </div>
                <div className="text-sm font-bold text-slate-900">
                  {patientData.bmi || '-'}
                </div>
                <div className="text-[10px] text-slate-600 mt-0.5 truncate">
                  {patientData.bmiCategory?.category || '-'}
                </div>
              </div>

              <div className="liquid-glass-subcard p-3 rounded-2xl">
                <div className="flex items-center justify-between text-slate-600 mb-1">
                  <span className="text-[11px] font-medium">LILA</span>
                  <IconRuler className="w-3.5 h-3.5 text-amber-600" />
                </div>
                <div className="text-sm font-bold text-slate-900">
                  {patientData.upperArmCircumference || '-'}
                </div>
              </div>

              <div className="liquid-glass-subcard p-3 rounded-2xl">
                <div className="flex items-center justify-between text-slate-600 mb-1">
                  <span className="text-[11px] font-medium">Usia Pasien</span>
                  <IconUser className="w-3.5 h-3.5 text-slate-700" />
                </div>
                <div className="text-sm font-bold text-slate-900">
                  {patientData.age ? `${patientData.age} Tahun` : '-'}
                </div>
              </div>

              <div className="liquid-glass-subcard p-3 rounded-2xl">
                <div className="flex items-center justify-between text-slate-600 mb-1">
                  <span className="text-[11px] font-medium">Paritas</span>
                  <span className="text-[10px] text-slate-500 font-medium">Ke-</span>
                </div>
                <div className="text-sm font-bold text-slate-900">
                  Anak ke-{patientData.childOrder || '-'}
                </div>
              </div>

              <div className="liquid-glass-subcard p-3 rounded-2xl">
                <div className="flex items-center justify-between text-slate-600 mb-1">
                  <span className="text-[11px] font-medium">Riwayat Hamil</span>
                </div>
                <div className="text-sm font-bold text-slate-900">
                  {patientData.everPregnant || '-'}
                </div>
                {patientData.everPregnant === 'Ya' && (
                  <div className="text-[10px] text-slate-600 mt-0.5 truncate">
                    {patientData.previousPregnancyRisk || '-'}
                  </div>
                )}
              </div>
            </div>

            <div className="liquid-glass-subcard p-4 rounded-2xl space-y-2.5">
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                <div>
                  <span className="text-slate-500 block text-[11px]">NIK Pasien</span>
                  <span className="font-semibold text-slate-900">{nikDisplay}</span>
                </div>
                <div>
                  <span className="text-slate-500 block text-[11px]">Keluhan Lengkap</span>
                  <span className="font-medium text-slate-900">
                    {patientData.complaintText || 'Tidak Ada Keluhan'}
                  </span>
                </div>
              </div>

              <div className="pt-2.5 border-t border-white/60 grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                <div>
                  <span className="text-slate-500 block text-[11px]">Diagnosa Awal</span>
                  <span className="font-medium text-slate-900">{patientData.diagnosis || '-'}</span>
                </div>
                <div>
                  <span className="text-slate-500 block text-[11px]">Palpasi / Catatan</span>
                  <span className="font-medium text-slate-900">{patientData.palpation || '-'}</span>
                </div>
              </div>

              {cleaningRecord && (
                <div className="pt-2.5 border-t border-white/60 space-y-2">
                  <span className="text-[10px] font-bold uppercase tracking-wider text-blue-700 block">
                    Output Sheet Data Cleaning (Otomatis)
                  </span>
                  <div className="grid grid-cols-2 sm:grid-cols-3 gap-2">
                    <div>
                      <span className="text-slate-500 block text-[11px]">Bulan Tahun</span>
                      <span className="font-medium text-slate-900">{cleaningRecord.bulan_tahun || '-'}</span>
                    </div>
                    <div>
                      <span className="text-slate-500 block text-[11px]">G / P / A</span>
                      <span className="font-medium text-slate-900">
                        {cleaningRecord.gravida !== ''
                          ? `G${cleaningRecord.gravida} P${cleaningRecord.paritas} A${cleaningRecord.abortus}`
                          : '(kosong)'}
                      </span>
                    </div>
                    <div>
                      <span className="text-slate-500 block text-[11px]">TFU / DJJ</span>
                      <span className="font-medium text-slate-900">
                        {cleaningRecord.tfu !== '' ? `${cleaningRecord.tfu} cm` : '-'} · {cleaningRecord.djj !== '' ? `${cleaningRecord.djj} x/m` : '-'}
                      </span>
                    </div>
                    <div>
                      <span className="text-slate-500 block text-[11px]">Leopold</span>
                      <span className="font-medium text-slate-900">
                        {cleaningRecord.leopold !== '' ? (LEOPOLD_LABELS[cleaningRecord.leopold] || cleaningRecord.leopold) : '(kosong)'}
                      </span>
                    </div>
                    <div>
                      <span className="text-slate-500 block text-[11px]">Gejala</span>
                      <span className="font-medium text-slate-900">{cleaningRecord.gejala || '-'}</span>
                    </div>
                    <div>
                      <span className="text-slate-500 block text-[11px]">Risiko (Sheet)</span>
                      <span className="font-medium text-slate-500 italic">(kosong)</span>
                    </div>
                  </div>
                </div>
              )}
            </div>
          </div>
        )}
      </div>

      {/* TOMBOL AKSI */}
      <div className="pt-1 flex flex-col sm:flex-row items-center gap-3">
        <button
          type="button"
          onClick={handleCopySummary}
          className="liquid-btn-secondary w-full sm:w-auto py-3 px-6 rounded-2xl text-slate-800 font-semibold text-sm flex items-center justify-center gap-2"
        >
          {copied ? (
            <>
              <IconCheck className="w-4 h-4 text-blue-600" />
              <span className="text-blue-700">Tersalin!</span>
            </>
          ) : (
            <>
              <IconCopy className="w-4 h-4 text-slate-600" />
              <span>Salin Ringkasan</span>
            </>
          )}
        </button>

        <button
          type="button"
          onClick={onReset}
          className="liquid-btn-primary w-full sm:flex-1 py-3 px-6 rounded-2xl text-white font-semibold text-sm flex items-center justify-center gap-2"
        >
          <span>+ Input Pasien Berikutnya</span>
        </button>
      </div>
    </div>
  );
}
