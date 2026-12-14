import { randomInt } from 'node:crypto';

// Random exam code: 6 characters, no look-alike letters (0/O, 1/I/L). Not sequential or guessable.
const ALPHABET = 'ABCDEFGHJKMNPQRSTUVWXYZ23456789';

export function newExamCode(length = 6) {
  let out = '';
  for (let i = 0; i < length; i += 1) out += ALPHABET[randomInt(ALPHABET.length)];
  return out;
}
