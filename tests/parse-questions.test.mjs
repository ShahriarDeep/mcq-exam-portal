import test from 'node:test';
import assert from 'node:assert/strict';
import { parseQuestions, detectKind } from '../lib/parse-questions.js';

test('CSV question import preserves correct answer', () => {
 const {questions,errors}=parseQuestions('question,A,B,C,D,answer\n2+2?,3,4,5,6,B','csv');
 assert.deepEqual(errors,[]);
 assert.equal(questions.length,1);
 assert.equal(questions[0].answer,1);
});
test('TXT question import accepts numbered questions', () => {
 const {questions,errors}=parseQuestions('1. Capital of Bangladesh?\nA) Dhaka\nB) Delhi\nC) Kathmandu\nD) Colombo\nAnswer: A','txt');
 assert.deepEqual(errors,[]);
 assert.equal(questions[0].answer,0);
});
test('malformed question reports error instead of importing', () => {
 const {questions,errors}=parseQuestions('Question,A,B,answer\nMissing answer?,One,Two,Z','csv');
 assert.equal(questions.length,0);
 assert.ok(errors.length>0);
});
test('detects CSV by filename', () => assert.equal(detectKind('questions.csv',''), 'csv'));
