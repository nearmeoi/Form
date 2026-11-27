/**
 * Basis Pengetahuan Sistem Pakar (Rule-Based Forward Chaining)
 * Evaluasi Risiko Kehamilan Berdasarkan Rekomendasi Klinis & Data Log Book Bidan
 *
 * Klasifikasi Hasil Akhir:
 * - Risiko Rendah (Score < 2)
 * - Risiko Tinggi (Score >= 2)
 */

export function calculateBMI(heightCm, weightKg) {
  const h = parseFloat(heightCm);
  const w = parseFloat(weightKg);
  if (!h || !w || h <= 0 || w <= 0) return null;
  const heightM = h / 100;
  const bmi = w / (heightM * heightM);
  return parseFloat(bmi.toFixed(2));
}

export function getBMICategory(bmi) {
  if (bmi === null || isNaN(bmi)) return { category: 'Belum terhitung', label: '-' };
  if (bmi < 18.5) return { category: 'Kurus', label: 'KURUS (< 18.5)' };
  if (bmi < 25.0) return { category: 'Normal', label: 'IDEAL (18.5 - 24.9)' };
  if (bmi < 30.0) return { category: 'Kelebihan BB', label: 'LEBIH (25.0 - 29.9)' };
  return { category: 'Obesitas', label: 'OBESITAS (≥ 30.0)' };
}

/**
 * Parsing teks tekanan darah seperti "120/80" atau "110 / 70"
 */
export function parseBloodPressure(bpString) {
  if (!bpString || typeof bpString !== 'string') return { systolic: null, diastolic: null };
  const match = bpString.trim().match(/^(\d{2,3})\s*[\/\-]\s*(\d{2,3})$/);
  if (!match) return { systolic: null, diastolic: null };

  const sys = parseInt(match[1], 10);
  const dia = parseInt(match[2], 10);
  return {
    systolic: !isNaN(sys) ? sys : null,
    diastolic: !isNaN(dia) ? dia : null
  };
}

/**
 * Validasi tekanan darah untuk mencegah salah ketik yang melewatkan deteksi hipertensi
 */
export function validateBloodPressure(bpString) {
  const { systolic, diastolic } = parseBloodPressure(bpString);
  if (systolic === null || diastolic === null) {
    return {
      valid: false,
      systolic: null,
      diastolic: null,
      error: 'Gunakan format Sistole/Diastole, misalnya 120/80'
    };
  }
  if (systolic < 70 || systolic > 220 || diastolic < 40 || diastolic > 140) {
    return {
      valid: false,
      systolic,
      diastolic,
      error: 'Nilai tekanan darah di luar rentang wajar (Sistole 70–220, Diastole 40–140).'
    };
  }
  if (systolic <= diastolic) {
    return {
      valid: false,
      systolic,
      diastolic,
      error: 'Nilai sistole (angka pertama) harus lebih besar dari diastole.'
    };
  }

  let statusLabel = 'Normal';
  let tone = 'emerald';
  if (systolic >= 140 || diastolic >= 90) {
    statusLabel = 'Hipertensi';
    tone = 'rose';
  } else if ((systolic >= 130 && systolic < 140) || (diastolic >= 85 && diastolic < 90)) {
    statusLabel = 'Prehipertensi';
    tone = 'amber';
  } else if (systolic < 90 || diastolic < 60) {
    statusLabel = 'Hipotensi';
    tone = 'amber';
  }

  return {
    valid: true,
    systolic,
    diastolic,
    statusLabel,
    tone,
    formatted: `${systolic}/${diastolic}`
  };
}

export function evaluateRisk(formData) {
  let score = 0;
  const tips = [];
  const shortTips = [];
  const flags = [];
  const clinicalNotes = [];

  const age = formData.age !== '' && formData.age !== null
    ? parseInt(formData.age, 10)
    : null;

  const bmi = calculateBMI(formData.height, formData.weight);

  let systolic = parseFloat(formData.systolic);
  let diastolic = parseFloat(formData.diastolic);
  if ((isNaN(systolic) || isNaN(diastolic)) && formData.bloodPressure) {
    const parsedBP = parseBloodPressure(formData.bloodPressure);
    if (parsedBP.systolic !== null) systolic = parsedBP.systolic;
    if (parsedBP.diastolic !== null) diastolic = parsedBP.diastolic;
  }

  const lila = parseFloat(formData.upperArmCircumference);
  const childOrder = formData.childOrder;

  // Rule 1: Usia Ibu
  if (age !== null && !isNaN(age)) {
    if (age < 20) {
      score += 1;
      flags.push('Usia <20 th');
      tips.push('Usia ibu terlalu muda (<20 tahun). Perlu pemantauan lebih intensif dan antenatal care (ANC) teratur minimal 6 kali selama kehamilan.');
      shortTips.push('Kontrol ANC rutin minimal 6x selama kehamilan.');
    } else if (age > 35) {
      score += 1;
      flags.push('Usia >35 th');
      tips.push('Usia ibu berisiko tinggi (>35 tahun). Disarankan pemeriksaan berkala dan konsultasi dengan dokter spesialis kandungan (Sp.OG).');
      shortTips.push('Konsultasi berkala ke dokter Sp.OG.');
    }
  }

  // Rule 2: IMT (Status Gizi)
  if (bmi !== null && !isNaN(bmi)) {
    if (bmi < 18.5) {
      score += 1;
      flags.push(`IMT Kurus (${bmi})`);
      tips.push(`Status gizi tergolong Kurus (IMT: ${bmi}). Tingkatkan asupan kalori dan protein seimbang, serta konsultasikan menu makanan dengan ahli gizi.`);
      shortTips.push('Tingkatkan asupan kalori & protein seimbang.');
    } else if (bmi >= 25.0 && bmi < 30.0) {
      score += 1;
      flags.push(`BB Lebih (${bmi})`);
      tips.push(`Status gizi tergolong Lebih (IMT: ${bmi}). Jaga pola makan bergizi seimbang serta batasi makanan berkalori tinggi atau terlalu manis.`);
      shortTips.push('Jaga pola makan, kurangi gula & kalori berlebih.');
    } else if (bmi >= 30.0) {
      score += 2;
      flags.push(`Obesitas (${bmi})`);
      tips.push(`Status gizi tergolong Obesitas (IMT: ${bmi}). Risiko komplikasi kehamilan seperti diabetes gestasional dan hipertensi meningkat. Wajib konsultasi ke dokter dan ahli gizi.`);
      shortTips.push('Atur pola makan bersama dokter & ahli gizi.');
    }
  }

  // Rule 3: Tekanan Darah
  if (!isNaN(systolic) && !isNaN(diastolic) && systolic > 0 && diastolic > 0) {
    if (systolic >= 140 || diastolic >= 90) {
      score += 2;
      flags.push(`Hipertensi (${systolic}/${diastolic})`);
      tips.push(`Tekanan darah tinggi terdeteksi (${systolic}/${diastolic} mmHg). Waspadai risiko pre-eklampsia. SEGERA jadwalkan pemeriksaan dengan dokter spesialis kandungan.`);
      shortTips.push('Segera periksa ke Sp.OG, waspada pre-eklampsia.');
    } else if ((systolic >= 130 && systolic < 140) || (diastolic >= 85 && diastolic < 90)) {
      score += 1;
      flags.push(`Prehipertensi (${systolic}/${diastolic})`);
      tips.push(`Tekanan darah berada di batas ambang tinggi (${systolic}/${diastolic} mmHg). Pantau tensi secara berkala, kurangi konsumsi garam berlebih, dan kelola stres.`);
      shortTips.push('Pantau tensi rutin & kurangi konsumsi garam.');
    } else if (systolic < 90 || diastolic < 60) {
      score += 1;
      flags.push(`Hipotensi (${systolic}/${diastolic})`);
      tips.push(`Tekanan darah relatif rendah (${systolic}/${diastolic} mmHg). Hindari berdiri secara tiba-tiba dari posisi duduk/berbaring, perbanyak cairan tubuh, dan istirahat cukup.`);
      shortTips.push('Perbanyak cairan, istirahat & bangun perlahan.');
    }
  }

  // Rule 4: LILA (KEK - Kurang Energi Kronis)
  if (!isNaN(lila) && lila > 0) {
    if (lila < 23.5) {
      score += 2;
      flags.push(`KEK (${lila} cm)`);
      tips.push(`Ukuran LILA < 23.5 cm menunjukkan indikasi Kekurangan Energi Kronis (KEK). Dianjurkan memperoleh biskuit PMT (Pemberian Makanan Tambahan) dan suplemen zat besi/asam folat.`);
      shortTips.push('Konsumsi PMT, tablet zat besi & asam folat.');
    }
  }

  // Rule 5: Keluhan dengan Tingkat Frekuensi (Sering, Jarang, Tidak Pernah)
  const complaintItems = Array.isArray(formData.complaintItems) ? formData.complaintItems : [];

  complaintItems.forEach((item) => {
    const { name, frequency } = item;
    if (!frequency || frequency === 'Tidak Pernah') return;

    const multiplier = frequency === 'Sering' ? 1 : 0.5;
    const freqLabel = frequency === 'Sering' ? 'Sering' : 'Jarang';

    if (name === 'Mual-Muntah') {
      score += 1 * multiplier;
      flags.push('Mual-Muntah');
      tips.push(`Mual & muntah (${freqLabel}): Makan porsi kecil namun sering (5–6 kali sehari). Hindari makanan berlemak/berbau tajam. Jika muntah berulang (>5 kali/hari) atau lemas, segera ke fasilitas kesehatan.`);
      shortTips.push('Makan porsi kecil tapi sering; ke faskes bila muntah >5x/hari.');
    } else if (name === 'Mual') {
      score += 0.5 * multiplier;
      tips.push(`Mual (${freqLabel}): Konsumsi biskuit kering sebelum bangun dari tempat tidur dan minum air hangat sedikit-sedikit.`);
      shortTips.push('Konsumsi biskuit kering & air hangat sedikit-sedikit.');
    } else if (name === 'Sakit Kepala') {
      score += 1 * multiplier;
      flags.push('Sakit Kepala');
      tips.push(`Sakit kepala (${freqLabel}): Waspadai gejala penyerta pre-eklampsia. Pastikan tekanan darah terkontrol dan istirahat cukup.`);
      shortTips.push('Istirahat cukup & pantau tekanan darah.');
    } else if (name === 'Nyeri Perut Bawah') {
      score += 1 * multiplier;
      flags.push('Nyeri Perut');
      tips.push(`Nyeri perut bawah (${freqLabel}): Istirahat tirah baring (bedrest). Jika disertai flek darah atau kram hebat, segera ke faskes.`);
      shortTips.push('Istirahat cukup; segera ke faskes bila disertai flek.');
    } else if (name === 'Nyeri Ulu Hati') {
      score += 0.5 * multiplier;
      tips.push(`Nyeri ulu hati (${freqLabel}): Hindari makanan asam/pedas dan jangan langsung berbaring setelah makan.`);
      shortTips.push('Hindari makanan pedas/asam & jangan langsung rebahan.');
    } else if (name === 'Pusing') {
      score += 1 * multiplier;
      flags.push('Pusing');
      tips.push(`Pusing (${freqLabel}): Cukupi konsumsi zat besi/tablet tambah darah dan hindari perubahan posisi tubuh secara mendadak.`);
      shortTips.push('Rutin minum tablet tambah darah.');
    } else {
      if (frequency === 'Sering') score += 0.5;
      tips.push(`Keluhan ${name} (${freqLabel}): Konsultasikan perkembangan keluhan ini saat kontrol dengan bidan/dokter.`);
      shortTips.push(`Sampaikan keluhan ${name.toLowerCase()} saat kontrol.`);
    }
  });

  // Rule 6: Riwayat Kehamilan Sebelumnya
  if (formData.everPregnant === 'Ya') {
    if (formData.previousPregnancyRisk === 'Risiko tinggi') {
      score += 2;
      flags.push('Riwayat Risiko Tinggi');
      tips.push('Terdapat riwayat komplikasi atau risiko tinggi pada kehamilan sebelumnya. Konsultasikan rencana persalinan dan pemantauan khusus dengan dokter spesialis.');
      shortTips.push('Rencanakan pemantauan khusus bersama Sp.OG.');
    }
  } else if (childOrder === '1') {
    clinicalNotes.push('Primigravida (kehamilan pertama): Berikan edukasi komprehensif mengenai persiapan persalinan, tanda bahaya kehamilan, dan perawatan nifas.');
  }

  // Rule 7: Paritas (Anak Ke-)
  if (childOrder === '>4') {
    score += 2;
    flags.push('Anak >4');
    tips.push('Kategori Grande Multipara (kehamilan ke-5 ke atas) memiliki risiko atonia uteri atau posisi plasenta abnormal. Dianjurkan merencanakan persalinan di fasilitas kesehatan rujukan/RS.');
    shortTips.push('Rencanakan persalinan di faskes rujukan / RS.');
  } else if (childOrder === '4') {
    score += 1;
    flags.push('Anak ke-4');
    tips.push('Kehamilan anak ke-4 memerlukan pengawasan ekstra terhadap kekuatan kontraksi dan kondisi jalan lahir saat mendekati persalinan.');
    shortTips.push('Pantau rutin menjelang persalinan.');
  } else if (childOrder === '1' && formData.everPregnant === 'Ya') {
    clinicalNotes.push('Kehamilan anak pertama dengan riwayat kehamilan sebelumnya: Pantau perkembangan janin secara rutin dan bekali ibu pengetahuan tanda awal persalinan.');
  }

  // Level Risiko Final (Klasifikasi 2 Level: Rendah vs Tinggi)
  let level = 'rendah';
  let title = '';
  let message = '';

  if (score >= 2) {
    level = 'tinggi';
    title = 'Risiko Tinggi';
    message = 'Perlu pemantauan intensif dan konsultasi ke dokter Sp.OG.';
  } else {
    level = 'rendah';
    title = 'Risiko Rendah';
    message = 'Kondisi stabil. Lanjutkan kontrol ANC rutin dan pola hidup sehat.';
    tips.push('Lanjutkan konsumsi tablet tambah darah / vitamin asam folat dan jadwalkan kontrol ANC sesuai usia kandungan.');
    if (shortTips.length === 0) {
      shortTips.push('Lanjutkan tablet tambah darah, asam folat & kontrol rutin.');
    }
  }

  const activeComplaintsText = complaintItems
    .filter((c) => c.frequency && c.frequency !== 'Tidak Pernah')
    .map((c) => `${c.name} (${c.frequency})`)
    .join(', ');

  const finalBP = (systolic && diastolic)
    ? `${systolic}/${diastolic} mmHg`
    : (formData.bloodPressure || '-');

  const nikValue = formData.nik || formData.patientId || '';

  return {
    score: parseFloat(score.toFixed(1)),
    level,
    title,
    message,
    flags,
    tips,
    shortTips: Array.from(new Set(shortTips)),
    clinicalNotes,
    patientData: {
      idSubjek: formData.idSubjek || '',
      nik: nikValue,
      patientId: nikValue,
      age,
      height: formData.height || '',
      weight: formData.weight || '',
      bmi,
      bmiCategory: getBMICategory(bmi),
      bloodPressure: finalBP,
      upperArmCircumference: lila ? `${lila} cm` : '-',
      complaintText: activeComplaintsText || 'Tidak Ada Keluhan',
      everPregnant: formData.everPregnant,
      previousPregnancyRisk: formData.everPregnant === 'Ya' ? formData.previousPregnancyRisk : '-',
      childOrder: formData.childOrder,
      diagnosis: formData.diagnosis || '-',
      palpation: formData.palpation || '-'
    }
  };
}
