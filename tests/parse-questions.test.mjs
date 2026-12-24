import test from 'node:test';
import assert from 'node:assert/strict';
import { parseQuestions, detectKind } from '../lib/parse-questions.js';

test('CSV question import preserves correct answer', () => {
  const { questions, errors } = parseQuestions('question,A,B,C,D,answer\n2+2?,3,4,5,6,B', 'csv');
  assert.deepEqual(errors, []);
  assert.equal(questions.length, 1);
  assert.equal(questions[0].answer, 1);
});

test('CSV import supports semicolon delimiter and quoted commas', () => {
  const { questions, errors } = parseQuestions('question;A;B;C;answer\n"a, b?";one;two;three;C', 'csv');
  assert.deepEqual(errors, []);
  assert.equal(questions[0].text, 'a, b?');
  assert.equal(questions[0].answer, 2);
});

test('TXT question import accepts numbered questions', () => {
  const { questions, errors } = parseQuestions(
    '1. Capital of Bangladesh?\nA) Dhaka\nB) Delhi\nC) Kathmandu\nD) Colombo\nAnswer: A',
    'txt'
  );
  assert.deepEqual(errors, []);
  assert.equal(questions[0].answer, 0);
});

test('TXT question import supports Bengali numbering, options, and answer label', () => {
  const { questions, errors } = parseQuestions(
    '১। বাংলাদেশের রাজধানী কী?\nক) ঢাকা\nখ) চট্টগ্রাম\nগ) রাজশাহী\nঘ) খুলনা\nউত্তর: ক',
    'txt'
  );
  assert.deepEqual(errors, []);
  assert.equal(questions.length, 1);
  assert.equal(questions[0].answer, 0);
  assert.deepEqual(questions[0].options, ['ঢাকা', 'চট্টগ্রাম', 'রাজশাহী', 'খুলনা']);
});

test('malformed question reports error instead of importing', () => {
  const { questions, errors } = parseQuestions('Question,A,B,answer\nMissing answer?,One,Two,Z', 'csv');
  assert.equal(questions.length, 0);
  assert.ok(errors.length > 0);
});

test('detects CSV by filename and header', () => {
  assert.equal(detectKind('questions.csv', ''), 'csv');
  assert.equal(detectKind('', 'question,A,B,answer\n1+1,1,2,B'), 'csv');
  assert.equal(detectKind('notes.txt', '1. Hello'), 'txt');
});
