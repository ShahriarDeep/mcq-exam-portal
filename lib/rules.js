// Instruction lines the examiner can show or hide before an exam starts.
export const RULES = [
  { key: 'marking', label: 'Marking scheme (marks for correct, wrong and unanswered)' },
  { key: 'timer', label: 'Timer starts when the exam starts and cannot be paused' },
  { key: 'locking', label: 'A saved answer is locked' },
  { key: 'skipping', label: 'Skipping rules' },
  { key: 'deadline', label: 'The exam submits itself at the deadline' },
  { key: 'closing', label: 'Closing time of the exam' },
  { key: 'proctoring', label: 'Cheating-detection rules (tab switching, warnings, full screen, copy and paste)' },
];
export const RULE_KEYS = RULES.map((r) => r.key);
