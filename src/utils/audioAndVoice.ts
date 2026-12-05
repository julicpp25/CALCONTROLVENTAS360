/**
 * Audio synthesis (Web Audio API) and Spanish Speech Recognition & TTS (SpeechSynthesis)
 */

class SoundEffects {
  private ctx: AudioContext | null = null;

  private getContext(): AudioContext | null {
    if (typeof window === 'undefined') return null;
    if (!this.ctx) {
      const AudioCtx = window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
      if (AudioCtx) {
        this.ctx = new AudioCtx();
      }
    }
    if (this.ctx && this.ctx.state === 'suspended') {
      this.ctx.resume().catch(() => {});
    }
    return this.ctx;
  }

  // Tactile touch tap
  playTap() {
    const ctx = this.getContext();
    if (!ctx) return;
    try {
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(440, ctx.currentTime);
      osc.frequency.exponentialRampToValueAtTime(220, ctx.currentTime + 0.04);
      gain.gain.setValueAtTime(0.08, ctx.currentTime);
      gain.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + 0.04);
      osc.connect(gain);
      gain.connect(ctx.destination);
      osc.start();
      osc.stop(ctx.currentTime + 0.04);
    } catch {
      // Ignore audio context autoplay policy restrictions
    }
  }

  // Checkbox tick sound
  playCheck() {
    const ctx = this.getContext();
    if (!ctx) return;
    try {
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = 'triangle';
      osc.frequency.setValueAtTime(587.33, ctx.currentTime); // D5
      osc.frequency.setValueAtTime(880, ctx.currentTime + 0.06); // A5
      gain.gain.setValueAtTime(0.12, ctx.currentTime);
      gain.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + 0.12);
      osc.connect(gain);
      gain.connect(ctx.destination);
      osc.start();
      osc.stop(ctx.currentTime + 0.12);
    } catch {}
  }

  // Cash Register "Cha-ching" for successful sale
  playCashRegister() {
    const ctx = this.getContext();
    if (!ctx) return;
    try {
      const now = ctx.currentTime;
      // Bell ding 1
      const osc1 = ctx.createOscillator();
      const gain1 = ctx.createGain();
      osc1.type = 'sine';
      osc1.frequency.setValueAtTime(987.77, now); // B5
      gain1.gain.setValueAtTime(0.2, now);
      gain1.gain.exponentialRampToValueAtTime(0.001, now + 0.4);
      osc1.connect(gain1);
      gain1.connect(ctx.destination);
      osc1.start(now);
      osc1.stop(now + 0.4);

      // Higher harmonic ding 2
      const osc2 = ctx.createOscillator();
      const gain2 = ctx.createGain();
      osc2.type = 'sine';
      osc2.frequency.setValueAtTime(1318.51, now + 0.08); // E6
      gain2.gain.setValueAtTime(0.25, now + 0.08);
      gain2.gain.exponentialRampToValueAtTime(0.001, now + 0.5);
      osc2.connect(gain2);
      gain2.connect(ctx.destination);
      osc2.start(now + 0.08);
      osc2.stop(now + 0.5);
    } catch {}
  }

  // Mic activated sound (two rising chirps)
  playMicOn() {
    const ctx = this.getContext();
    if (!ctx) return;
    try {
      const now = ctx.currentTime;
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(520, now);
      osc.frequency.exponentialRampToValueAtTime(880, now + 0.12);
      gain.gain.setValueAtTime(0.15, now);
      gain.gain.exponentialRampToValueAtTime(0.001, now + 0.15);
      osc.connect(gain);
      gain.connect(ctx.destination);
      osc.start(now);
      osc.stop(now + 0.15);
    } catch {}
  }

  // Mic stopped sound
  playMicOff() {
    const ctx = this.getContext();
    if (!ctx) return;
    try {
      const now = ctx.currentTime;
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(700, now);
      osc.frequency.exponentialRampToValueAtTime(350, now + 0.12);
      gain.gain.setValueAtTime(0.12, now);
      gain.gain.exponentialRampToValueAtTime(0.001, now + 0.15);
      osc.connect(gain);
      gain.connect(ctx.destination);
      osc.start(now);
      osc.stop(now + 0.15);
    } catch {}
  }
}

export const sounds = new SoundEffects();

/**
 * Text-to-Speech (TTS) in Spanish
 */
export function speakSpanish(text: string): Promise<void> {
  return new Promise((resolve) => {
    if (typeof window === 'undefined' || !('speechSynthesis' in window)) {
      resolve();
      return;
    }

    try {
      window.speechSynthesis.cancel(); // Stop any pending utterance
      const utterance = new SpeechSynthesisUtterance(text);
      utterance.lang = 'es-ES';
      utterance.rate = 1.05; // Slightly lively retail tone
      utterance.pitch = 1.0;

      // Try finding an authentic Spanish voice
      const voices = window.speechSynthesis.getVoices();
      const spanishVoice = voices.find((v) => v.lang.startsWith('es') || v.lang.includes('Spanish'));
      if (spanishVoice) {
        utterance.voice = spanishVoice;
      }

      utterance.onend = () => resolve();
      utterance.onerror = () => resolve();

      window.speechSynthesis.speak(utterance);
    } catch {
      resolve();
    }
  });
}

/**
 * Spanish number text-to-number parser for voice recognition.
 * Handles patterns like:
 * - "dos cincuenta" -> 2.50
 * - "tres con cincuenta" -> 3.50
 * - "mil doscientos cincuenta" -> 1250
 * - "cuatrocientos veinticinco" -> 425
 * - "diez mil" -> 10000
 * - "1.50" / "2,50" -> 2.50
 */
export function parseSpanishSpokenAmount(text: string): { amount: number | null; label: string; isSumTrigger: boolean } {
  const clean = text.trim().toLowerCase();

  // Check for trigger words to calculate sum and save sale
  const sumTriggers = ['sumar', 'total', 'cobrar', 'cerrar', 'calcular', 'listo', 'suma'];
  const words = clean.split(/\s+/);
  const isSumTrigger = words.some((w) => sumTriggers.includes(w.replace(/[.,]/g, '')));

  if (isSumTrigger && words.length <= 2) {
    return { amount: null, label: 'SUMAR', isSumTrigger: true };
  }

  // Check direct numbers in text: e.g. "1200", "2.50", "2,50"
  const directNumMatch = clean.match(/(\d+([.,]\d+)?)/);
  if (directNumMatch) {
    const rawVal = parseFloat(directNumMatch[1].replace(',', '.'));
    if (!isNaN(rawVal) && rawVal > 0) {
      // Find label by stripping number
      const label = clean.replace(directNumMatch[0], '').replace(/(colones|pesos|dolares|dólares|con)/g, '').trim();
      return {
        amount: rawVal,
        label: label ? label.charAt(0).toUpperCase() + label.slice(1) : 'Artículo',
        isSumTrigger: false
      };
    }
  }

  // Spoken words dictionary
  const units: Record<string, number> = {
    un: 1, uno: 1, una: 1, dos: 2, tres: 3, cuatro: 4, cinco: 5, seis: 6,
    siete: 7, ocho: 8, nueve: 9, diez: 10, once: 11, doce: 12, trece: 13,
    catorce: 14, quince: 15, dieciseis: 16, dieciséis: 16, diecisiete: 17,
    dieciocho: 18, diecinueve: 19, veinte: 20, veintiuno: 21, veintidos: 22,
    veintidós: 22, veintitres: 23, veintitrés: 23, veinticuatro: 24, veinticinco: 25,
    veintiseis: 26, veintiséis: 26, veintisiete: 27, veintiocho: 28, veintinueve: 29,
    treinta: 30, cuarenta: 40, cincuenta: 50, sesenta: 60, setenta: 70, ochenta: 80, noventa: 90
  };

  const hundreds: Record<string, number> = {
    cien: 100, ciento: 100, doscientos: 200, trescientos: 300, cuatrocientos: 400,
    quinientos: 500, seiscientos: 600, setecientos: 700, ochocientos: 800, novecientos: 900
  };

  // Check colloquial expressions like:
  // "tres cincuenta" -> 3.50 (common for small dollar/currency amounts)
  // "mil doscientos" -> 1200
  // "dos con cincuenta" -> 2.50
  let total = 0;
  let currentGroup = 0;
  let hasNumber = false;
  let labelWords: string[] = [];

  // Handle "X con Y" (decimal phrase, e.g., "dos con setenta y cinco")
  if (clean.includes(' con ') || clean.includes(' punto ')) {
    const separator = clean.includes(' con ') ? ' con ' : ' punto ';
    const parts = clean.split(separator);
    const whole = parseSpanishWordsGroup(parts[0], units, hundreds);
    const decimal = parseSpanishWordsGroup(parts[1], units, hundreds);

    if (whole.val !== null || decimal.val !== null) {
      const wholePart = whole.val || 0;
      let decPart = decimal.val || 0;
      if (decPart < 10) decPart = decPart * 10;
      const combined = wholePart + (decPart / 100);
      return {
        amount: Math.round(combined * 100) / 100,
        label: (whole.labelRemaining || 'Artículo').trim(),
        isSumTrigger: false
      };
    }
  }

  // Parse sequential words
  for (let i = 0; i < words.length; i++) {
    const w = words[i].replace(/[.,]/g, '');

    if (units[w]) {
      currentGroup += units[w];
      hasNumber = true;
    } else if (hundreds[w]) {
      currentGroup += hundreds[w];
      hasNumber = true;
    } else if (w === 'mil') {
      if (currentGroup === 0) currentGroup = 1;
      total += currentGroup * 1000;
      currentGroup = 0;
      hasNumber = true;
    } else if (w === 'y') {
      // Connective in "treinta y cinco" - skip
    } else if (['colones', 'pesos', 'dolares', 'dólares'].includes(w)) {
      // Currency word - skip
    } else {
      labelWords.push(w);
    }
  }

  total += currentGroup;

  if (hasNumber && total > 0) {
    const label = labelWords.join(' ').trim();
    return {
      amount: total,
      label: label ? label.charAt(0).toUpperCase() + label.slice(1) : 'Monto registrado',
      isSumTrigger: isSumTrigger
    };
  }

  return {
    amount: null,
    label: clean,
    isSumTrigger: isSumTrigger
  };
}

function parseSpanishWordsGroup(
  phrase: string,
  units: Record<string, number>,
  hundreds: Record<string, number>
): { val: number | null; labelRemaining: string } {
  const words = phrase.trim().split(/\s+/);
  let total = 0;
  let currentGroup = 0;
  let hasNum = false;
  const rem: string[] = [];

  for (const raw of words) {
    const w = raw.replace(/[.,]/g, '');
    if (units[w]) {
      currentGroup += units[w];
      hasNum = true;
    } else if (hundreds[w]) {
      currentGroup += hundreds[w];
      hasNum = true;
    } else if (w === 'mil') {
      if (currentGroup === 0) currentGroup = 1;
      total += currentGroup * 1000;
      currentGroup = 0;
      hasNum = true;
    } else if (w === 'y') {
      // skip
    } else {
      rem.push(w);
    }
  }
  total += currentGroup;
  return {
    val: hasNum ? total : null,
    labelRemaining: rem.join(' ')
  };
}
