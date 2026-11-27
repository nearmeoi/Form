import { useEffect, useState } from 'react';

const LEOPOLD_HUMAN = {
  0: 'Melenting',
  1: 'Kepala',
  2: 'Sungsang',
  3: 'Lintang'
};

function IconCopy({ className = 'w-4 h-4' }) {
  return (
    <svg className={className} fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
      <path strokeLinecap="round" strokeLinejoin="round" d="M8 7v8a2 2 0 002 2h6M8 7V5a2 2 0 012-2h4.586a1 1 0 01.707.293l4.414 4.414a1 1 0 01.293.707V15a2 2 0 01-2 2h-2M8 7H6a2 2 0 00-2 2v10a2 2 0 002 2h8a2 2 0 002-2v-2" />
    </svg>
  );
}

function IconRefresh({ className = 'w-3.5 h-3.5' }) {
  return (
    <svg className={className} fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
      <path strokeLinecap="round" strokeLinejoin="round" d="M16.023 9.348h4.992v-.001M2.985 19.644v-4.992m0 0h4.992m-4.993 0l3.181 3.183a8.25 8.25 0 0013.803-3.7M4.031 9.865a8.25 8.25 0 0113.803-3.7l3.181 3.182m0-4.991v4.99" />
    </svg>
  );
}

function IconSmallCheck({ className = 'w-4 h-4' }) {
  return (
    <svg className={className} fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2.5}>
      <path strokeLinecap="round" strokeLinejoin="round" d="M4.5 12.75l6 6 9-13.5" />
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
  // Choreography: 'empty' -> 'check' -> 'dock' -> 'reveal'
  const [phase, setPhase] = useState('empty');
  const [copied, setCopied] = useState(false);

  useEffect(() => {
    setPhase('empty');
    const t1 = setTimeout(() => setPhase('check'), 220);
    const t2 = setTimeout(() => setPhase('dock'), 1120);
    const t3 = setTimeout(() => setPhase('reveal'), 1460);

    return () => {
      clearTimeout(t1);
      clearTimeout(t2);
      clearTimeout(t3);
    };
  }, [refId, evaluationResult]);

  if (!evaluationResult) return null;

  const {
    level = 'rendah',
    flags = [],
    shortTips = [],
    tips = [],
    patientData = {},
    cleaningRecord = null
  } = evaluationResult;

  const isHigh = level === 'tinggi';
  const showCheck = phase !== 'empty';
  const isDocked = phase === 'dock' || phase === 'reveal';
  const isRevealed = phase === 'reveal';

  const rec = cleaningRecord || {};
  const nikDisplay = patientData.nik || patientData.patientId || '-';

  // Ringkasan bahasa manusia (selaras variabel Data Cleaning, seminimal mungkin teks)
  const usiaVal = rec.usia !== undefined && rec.usia !== '' ? `${rec.usia} th` : (patientData.age ? `${patientData.age} th` : '-');
  const tbVal = rec.tb !== undefined && rec.tb !== '' ? rec.tb : patientData.height;
  const bbVal = rec.bb !== undefined && rec.bb !== '' ? rec.bb : patientData.weight;
  const fisikVal = tbVal && bbVal ? `${tbVal} cm · ${bbVal} kg` : '-';
  const imtTag = patientData.bmi ? `IMT ${patientData.bmi} · ${patientData.bmiCategory?.category || ''}` : '';

  const bpVal = rec.sistolik && rec.diastolik
    ? `${rec.sistolik}/${rec.diastolik}`
    : (patientData.bloodPressure ? patientData.bloodPressure.replace(/\s*mmHg$/i, '') : '-');

  const lilaNum = rec.lila !== undefined && rec.lila !== '' ? Number(rec.lila) : parseFloat(patientData.upperArmCircumference);
  const lilaVal = !isNaN(lilaNum) && lilaNum > 0 ? `${lilaNum} cm` : '-';
  const lilaTag = !isNaN(lilaNum) && lilaNum > 0 ? (lilaNum < 23.5 ? 'KEK' : 'Normal') : '';

  // G / P / A dalam bahasa manusia
  const hasGPA = rec.gravida !== undefined && rec.gravida !== '';
  const hamilMain = hasGPA ? `Hamil ke-${rec.gravida}` : `Anak ke-${patientData.childOrder || '-'}`;
  const hamilSub = hasGPA ? `${rec.paritas} lahir · ${rec.abortus} gugur` : '';

  // TFU / Leopold / DJJ dalam bahasa manusia
  const janinParts = [];
  if (rec.leopold !== undefined && rec.leopold !== '' && LEOPOLD_HUMAN[rec.leopold]) {
    janinParts.push(LEOPOLD_HUMAN[rec.leopold]);
  }
  if (rec.tfu !== undefined && rec.tfu !== '') {
    janinParts.push(`TFU ${rec.tfu} cm`);
  }
  if (rec.djj !== undefined && rec.djj !== '') {
    janinParts.push(`DJJ ${rec.djj}`);
  }
  const janinVal = janinParts.length > 0 ? janinParts.join(' · ') : 'Belum diperiksa';

  const gejalaVal = rec.gejala || (patientData.complaintText === 'Tidak Ada Keluhan' ? 'Tidak ada' : patientData.complaintText) || 'Tidak ada';
  const displayTips = (shortTips.length > 0 ? shortTips : tips).slice(0, 4);

  const isSynced = syncStatus === 'synced';
  const isSyncProblem = syncStatus === 'error' || syncStatus === 'timeout' || syncStatus === 'offline';

  const handleCopySummary = async () => {
    const lines = [
      `${isHigh ? 'Risiko Tinggi' : 'Risiko Rendah'} · NIK ${nikDisplay}`,
      `Usia: ${usiaVal} | Fisik: ${fisikVal}${imtTag ? ` (${imtTag})` : ''}`,
      `Tensi: ${bpVal} mmHg | LiLA: ${lilaVal}${lilaTag ? ` (${lilaTag})` : ''}`,
      `Kehamilan: ${hamilMain}${hamilSub ? ` (${hamilSub})` : ''}`,
      `Janin: ${janinVal}`,
      `Keluhan: ${gejalaVal}`,
      displayTips.length > 0 ? `Saran: ${displayTips.join(' ')}` : ''
    ].filter(Boolean).join('\n');

    try {
      await navigator.clipboard.writeText(lines);
      setCopied(true);
      setTimeout(() => setCopied(false), 2200);
    } catch {
      const el = document.createElement('textarea');
      el.value = lines;
      document.body.appendChild(el);
      el.select();
      document.execCommand('copy');
      document.body.removeChild(el);
      setCopied(true);
      setTimeout(() => setCopied(false), 2200);
    }
  };

  return (
    <div className="w-full max-w-[500px] mx-auto font-sans">
      <div className="result-card-enter liquid-glass-card rounded-[32px] p-6 sm:p-7">
        {/* AREA IKON CENTANG: muncul di tengah card kosong -> mengecil & naik halus ke atas */}
        <div
          className={`smooth-dock flex flex-col items-center text-center ${
            isDocked ? 'py-0' : 'py-16'
          }`}
        >
          <div className="relative flex items-center justify-center shrink-0">
            {/* Soft single ripple saat centang baru muncul */}
            {showCheck && !isDocked && (
              <span
                className={`soft-ripple-once absolute rounded-full ${
                  isHigh ? 'bg-rose-400/45' : 'bg-blue-400/45'
                } w-[88px] h-[88px]`}
              />
            )}

            {/* Lingkaran Centang Smooth */}
            <div
              className={`smooth-dock relative z-10 rounded-full flex items-center justify-center border border-white/50 ${
                !showCheck
                  ? 'opacity-0 scale-50 w-[84px] h-[84px]'
                  : isDocked
                    ? 'w-12 h-12 shadow-md'
                    : 'check-circle-enter w-[84px] h-[84px] shadow-xl'
              } ${
                isHigh
                  ? 'bg-gradient-to-br from-rose-500 to-rose-600 shadow-rose-500/30'
                  : 'bg-gradient-to-br from-blue-500 to-blue-600 shadow-blue-600/30'
              }`}
            >
              {showCheck && (
                <svg
                  className={`smooth-dock text-white ${isDocked ? 'w-6 h-6' : 'w-10 h-10'}`}
                  fill="none"
                  viewBox="0 0 24 24"
                  stroke="currentColor"
                  strokeWidth={2.8}
                >
                  <path
                    className="check-stroke-draw"
                    strokeLinecap="round"
                    strokeLinejoin="round"
                    d="M5 13l4.5 4.5L19 7.5"
                  />
                </svg>
              )}
            </div>
          </div>

          {/* Judul & badge status muncul lembut di bawah ikon yang sudah mengecil ke atas */}
          <div className="smooth-reveal-grid w-full" data-open={isDocked ? 'true' : 'false'}>
            <div className="smooth-reveal-inner">
              <div className="pt-3 flex flex-col items-center">
                <h2 className="text-lg font-bold text-slate-900 leading-tight">
                  {isHigh ? 'Risiko Tinggi' : 'Risiko Rendah'}
                </h2>
                <div className="mt-1.5 flex flex-wrap items-center justify-center gap-1.5">
                  <span className="text-[11px] text-slate-600 font-medium bg-white/60 border border-white/80 px-2.5 py-0.5 rounded-full">
                    {nikDisplay}
                  </span>
                  <span
                    className={`inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full text-[11px] font-medium border ${
                      isSynced
                        ? 'bg-blue-50/80 text-blue-700 border-blue-200/70'
                        : 'bg-amber-50/80 text-amber-700 border-amber-200/70'
                    }`}
                    title={syncError || ''}
                  >
                    <span className={`w-1.5 h-1.5 rounded-full ${isSynced ? 'bg-blue-600' : 'bg-amber-500'}`} />
                    {isSynced ? 'Tersimpan' : 'Lokal'}
                  </span>
                  {isSyncProblem && onRetrySync && (
                    <button
                      type="button"
                      onClick={onRetrySync}
                      disabled={isRetrying}
                      title="Kirim ulang ke Spreadsheet"
                      className="p-1 rounded-full bg-slate-900/90 hover:bg-slate-900 text-white transition disabled:opacity-50"
                    >
                      <IconRefresh className={`w-3 h-3 ${isRetrying ? 'animate-spin' : ''}`} />
                    </button>
                  )}
                </div>
              </div>
            </div>
          </div>
        </div>

        {/* KONTEN RINGKASAN & SARAN: muncul lembut dari bawah header */}
        <div className="smooth-reveal-grid" data-open={isRevealed ? 'true' : 'false'}>
          <div className="smooth-reveal-inner">
            <div className="pt-5 mt-5 border-t border-white/65 space-y-4">
              {/* Grid Ringkasan Data (Bahasa Manusia) */}
              <div className="grid grid-cols-2 gap-2.5 text-xs">
                <div className="liquid-glass-subcard rounded-2xl px-3.5 py-2.5">
                  <span className="text-[11px] text-slate-500 block">Usia</span>
                  <span className="font-semibold text-slate-900 text-sm">{usiaVal}</span>
                </div>

                <div className="liquid-glass-subcard rounded-2xl px-3.5 py-2.5">
                  <span className="text-[11px] text-slate-500 block">Tensi</span>
                  <span className="font-semibold text-slate-900 text-sm">
                    {bpVal} <span className="text-[10px] font-normal text-slate-500">mmHg</span>
                  </span>
                </div>

                <div className="liquid-glass-subcard rounded-2xl px-3.5 py-2.5">
                  <span className="text-[11px] text-slate-500 block">Fisik</span>
                  <span className="font-semibold text-slate-900 text-[13px] block">{fisikVal}</span>
                  {imtTag && <span className="text-[10px] text-blue-700 font-medium">{imtTag}</span>}
                </div>

                <div className="liquid-glass-subcard rounded-2xl px-3.5 py-2.5">
                  <span className="text-[11px] text-slate-500 block">LiLA</span>
                  <div className="flex items-center gap-1.5">
                    <span className="font-semibold text-slate-900 text-sm">{lilaVal}</span>
                    {lilaTag && (
                      <span
                        className={`text-[10px] font-semibold px-1.5 py-0.5 rounded-full ${
                          lilaTag === 'KEK'
                            ? 'bg-rose-100/90 text-rose-700'
                            : 'bg-blue-100/80 text-blue-700'
                        }`}
                      >
                        {lilaTag}
                      </span>
                    )}
                  </div>
                </div>

                <div className="liquid-glass-subcard rounded-2xl px-3.5 py-2.5">
                  <span className="text-[11px] text-slate-500 block">Kehamilan</span>
                  <span className="font-semibold text-slate-900 text-[13px] block">{hamilMain}</span>
                  {hamilSub && <span className="text-[10px] text-slate-500">{hamilSub}</span>}
                </div>

                <div className="liquid-glass-subcard rounded-2xl px-3.5 py-2.5">
                  <span className="text-[11px] text-slate-500 block">Janin</span>
                  <span className="font-semibold text-slate-900 text-[13px] leading-snug block">
                    {janinVal}
                  </span>
                </div>

                <div className="col-span-2 liquid-glass-subcard rounded-2xl px-3.5 py-2.5 flex items-center justify-between gap-3">
                  <span className="text-[11px] text-slate-500 shrink-0">Keluhan</span>
                  <span className="font-semibold text-slate-900 text-xs text-right truncate">
                    {gejalaVal}
                  </span>
                </div>
              </div>

              {/* Faktor Perhatian (hanya tampil jika ada) */}
              {flags.length > 0 && (
                <div className="flex flex-wrap gap-1.5">
                  {flags.map((flag, idx) => (
                    <span
                      key={idx}
                      className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-[11px] font-medium bg-rose-50/85 text-rose-700 border border-rose-200/80"
                    >
                      <span className="w-1.5 h-1.5 rounded-full bg-rose-500" />
                      {flag}
                    </span>
                  ))}
                </div>
              )}

              {/* Saran Singkat */}
              {displayTips.length > 0 && (
                <div className="liquid-glass-subcard rounded-2xl px-4 py-3 space-y-1.5">
                  <span className="text-[11px] font-semibold text-slate-500 block">Saran</span>
                  <ul className="space-y-1.5">
                    {displayTips.map((tip, idx) => (
                      <li key={idx} className="text-xs text-slate-800 flex items-start gap-2 leading-relaxed">
                        <span className={`w-1.5 h-1.5 rounded-full mt-1.5 shrink-0 ${isHigh ? 'bg-rose-500' : 'bg-blue-600'}`} />
                        <span>{tip}</span>
                      </li>
                    ))}
                  </ul>
                </div>
              )}

              {/* Tombol Aksi */}
              <div className="pt-1 flex items-center gap-2.5">
                <button
                  type="button"
                  onClick={handleCopySummary}
                  className="liquid-btn-secondary py-2.5 px-4 rounded-2xl text-slate-800 font-semibold text-xs flex items-center justify-center gap-1.5 shrink-0"
                >
                  {copied ? (
                    <>
                      <IconSmallCheck className="w-4 h-4 text-blue-600" />
                      <span className="text-blue-700">Tersalin</span>
                    </>
                  ) : (
                    <>
                      <IconCopy className="w-4 h-4 text-slate-600" />
                      <span>Salin</span>
                    </>
                  )}
                </button>

                <button
                  type="button"
                  onClick={onReset}
                  className="liquid-btn-primary flex-1 py-2.5 px-5 rounded-2xl text-white font-semibold text-xs flex items-center justify-center"
                >
                  + Input Baru
                </button>
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
