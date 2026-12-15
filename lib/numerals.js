// Bengali / English numbering for questions and options.
// Bengali: ১, ২, ৩ ... and ক, খ, গ, ঘ ...   English: 1, 2, 3 ... and A, B, C, D ...

const BN_DIGITS = '০১২৩৪৫৬৭৮৯';
export const BN_LETTERS = ['ক', 'খ', 'গ', 'ঘ', 'ঙ', 'চ', 'ছ', 'জ'];
export const EN_LETTERS = 'ABCDEFGH'.split('');

export const hasBengali = (text) => /[\u0980-\u09FF]/.test(String(text || ''));
export const toBn = (n) => String(n).replace(/\d/g, (d) => BN_DIGITS[Number(d)]);

// mode: 'auto' (follow the language of the question), 'bn' or 'en'
export function useBengali(mode, text) {
  return mode === 'bn' || (mode === 'auto' && hasBengali(text));
}

export function numberFor(mode, n, text) {
  return useBengali(mode, text) ? toBn(n) : String(n);
}

export function letterFor(mode, index, text) {
  return useBengali(mode, text) ? BN_LETTERS[index] ?? '' : EN_LETTERS[index] ?? '';
}

// Questions are numbered by the app. If the author also typed a number at the start
// ("1. ", "১। ", "Q5) "), it is removed for display so the number is not shown twice.
const LEAD = /^\s*(?:q(?:uestion)?\.?\s*)?[0-9০-৯]{1,3}\s*(?:[.)।:\-–]\s+|\)\s*)/i;
export const stripLead = (text) => String(text ?? '').replace(LEAD, '');
