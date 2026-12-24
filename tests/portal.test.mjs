import test from 'node:test';
import assert from 'node:assert/strict';
import { gradeAnswers, percentOf, passFlag, cleanQuestion, cleanExamPatch } from '../lib/portal.js';
import { rngFrom, shuffled } from '../lib/shuffle.js';
import { splitAutoMath } from '../lib/auto-math.js';
import { mathToPlain } from '../lib/math-plain.js';
import { letterFor, numberFor, stripLead } from '../lib/numerals.js';

test('gradeAnswers computes correct, wrong, unanswered, and negative marking', () => {
  const qs = [
    { id: 1, text: 'Q1', options: ['a', 'b'], answer: 0 },
    { id: 2, text: 'Q2', options: ['a', 'b'], answer: 1 },
    { id: 3, text: 'Q3', options: ['a', 'b'], answer: 0 },
  ];
  const g = gradeAnswers(qs, { '1': 0, '2': 0 }, 2, 0.5);
  assert.equal(g.correct, 1);
  assert.equal(g.wrong, 1);
  assert.equal(g.unanswered, 1);
  assert.equal(g.score, 1.5);
  assert.equal(g.totalMarks, 6);
});

test('percentOf clamps negative scores to 0 and handles zero totalMarks', () => {
  assert.equal(percentOf(-2, 10), 0);
  assert.equal(percentOf(5, 0), 0);
  assert.equal(percentOf(3, 4), 75);
});

test('passFlag returns null when pass mark is disabled', () => {
  assert.equal(passFlag(10, 0), null);
  assert.equal(passFlag(40, 40), true);
  assert.equal(passFlag(39.9, 40), false);
});

test('cleanQuestion validates text, options, and answer range', () => {
  assert.ok(cleanQuestion({ text: '', options: ['a', 'b'], answer: 0 }).error);
  assert.ok(cleanQuestion({ text: 'Q', options: ['a'], answer: 0 }).error);
  assert.ok(cleanQuestion({ text: 'Q', options: ['a', 'b'], answer: 2 }).error);
  const ok = cleanQuestion({ text: ' Q ', options: [' a ', ' b '], answer: 1 });
  assert.deepEqual(ok.value, { text: 'Q', options: ['a', 'b'], answer: 1 });
});

test('cleanExamPatch validates partial opens_at/closes_at against existing exam', () => {
  const existing = { opens_at: '2026-12-20T10:00:00.000Z', closes_at: '2026-12-20T12:00:00.000Z' };
  assert.ok(cleanExamPatch({ closes_at: '2026-12-20T09:00:00.000Z' }, existing).error);
  assert.ok(cleanExamPatch({ opens_at: '2026-12-20T13:00:00.000Z' }, existing).error);
  assert.equal(cleanExamPatch({ closes_at: '2026-12-20T14:00:00.000Z' }, existing).error, undefined);
});

test('cleanExamPatch trims select registration options and rejects marks_correct <= 0', () => {
  assert.ok(cleanExamPatch({ marks_correct: 0 }).error);
  const res = cleanExamPatch({
    registration_fields: [{ id: 'batch', label: 'Batch', type: 'select', required: true, options: [' A ', ' B '] }],
  });
  assert.deepEqual(res.value.registration_fields[0].options, ['A', 'B']);
});

test('seeded shuffle is deterministic per seed', () => {
  const arr = [1, 2, 3, 4, 5, 6];
  assert.deepEqual(shuffled(arr, rngFrom('attempt-1:42')), shuffled(arr, rngFrom('attempt-1:42')));
});

test('math and numerals helpers work for English and Bengali', () => {
  const parts = splitAutoMath('Value is \\frac{1}{2} done');
  assert.ok(parts.some((p) => p.m && p.m.includes('\\frac{1}{2}')));
  assert.equal(mathToPlain('$\\frac{1}{2}$'), '(1)/(2)');
  assert.equal(numberFor('auto', 12, 'বাংলা প্রশ্ন'), '১২');
  assert.equal(letterFor('auto', 1, 'বাংলা প্রশ্ন'), 'খ');
  assert.equal(stripLead('1. Hello?'), 'Hello?');
  assert.equal(stripLead('১। হ্যালো?'), 'হ্যালো?');
});
