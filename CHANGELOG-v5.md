# v5.0 — Premium workspace

Based on the supplied v4 ZIP. Existing API routes, database schema, authentication, PDF generation, exam locking and proctoring behavior are unchanged.

- Student landing page: assessment hero, live counts from loaded data, search, availability filters and status labels.
- Admin dashboard: exam/question/attempt totals, search, status filters and manual refresh.
- Exam workspace: saved-answer progress, desktop two-column layout, sticky answer sheet, clearer save/skip labels.
- Results: summary card and correct/incorrect/unanswered metrics.
- Shared design: indigo palette, responsive cards, tabs, buttons, tables, focus styles and reduced-motion support.
- Removed build-time Google font fetching in favor of system fonts; no additional packages or services required.

Validation: JavaScript/JSX syntax parsing and four existing parser tests passed. Production build, visual browser testing, database integration and end-to-end testing were not performed. Existing PDF Bengali font limitation remains. Browser proctoring is a deterrent, not a guarantee. No database migration required for these changes.
