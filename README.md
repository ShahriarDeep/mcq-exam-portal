# MCQ Exam Portal v4

Timed multiple-choice exams with an admin panel, PDF results and cheating protection.

**Students** open the site, pick an exam, enter their name (and an access code if the exam has one) and take it. The top of the exam screen has the timer, the question and the Next button. The green/red answer sheet is at the bottom. Marks, percentage and pass/fail appear when the time ends, and the student can download the result as a PDF.

**Admin** logs in at `/admin` to create exams, add or import questions, set marks, negative marks and the passing percentage, publish exams, and see every student's score and full answer sheet.

## 1. Upload the files (important)

**Do not rearrange anything.** Keep the folders exactly as they are in the zip. The top level of your GitHub repository must look like this:

```
app/
components/
lib/
.env.example
.gitignore
jsconfig.json
next.config.mjs
package.json
README.md
```

- `package.json` and `jsconfig.json` are the only `.json` files. They stay at the top level, next to the `app` folder.
- Unzip the file first, open the unzipped `mcq-exam-portal` folder, select **everything inside it** and drag that into GitHub (**Add file > Upload files**). Do not upload the .zip itself and do not upload the outer folder, or Vercel will not find `package.json`.
- Folders with square brackets, such as `[id]` and `[aid]`, are normal. Next.js needs those names exactly.
- Do not upload `node_modules` or `.next` if you ever see them.
- After uploading, click into `app` on GitHub and check you can see `api`, `admin`, `page.js` and `layout.js`.

If dragging folders is difficult, install GitHub Desktop (or use the Vercel command line) and add the folder from your computer.

## 2. Put it online (Vercel)

1. Create a **private** GitHub repository and upload the files as described above.
2. On vercel.com choose **Add New > Project** and import the repository. Do not press Deploy yet.
3. Add these under **Environment Variables**:

   | Name | Value |
   |---|---|
   | `ADMIN_USERNAME` | the admin username, for example `admin` |
   | `ADMIN_PASSWORD` | a strong password |
   | `AUTH_SECRET` | a long random text (30+ characters) |

4. Click **Deploy**.
5. Add the database (it stores exams, questions and results): open the project in Vercel, go to the **Storage** tab, choose **Create Database** (or **Browse Marketplace**), pick **Neon Postgres**, choose the free plan and connect it to this project. Vercel adds `DATABASE_URL` for you.
6. Go to **Deployments** and **Redeploy** the latest one.

Open your site address followed by `/admin` and log in. The database tables are created (and upgraded) automatically.

## 3. Using the admin panel

1. **Create an exam** on the Exams page.
2. **Settings** tab:
   - time limit, **marks per correct answer**, **negative marks per wrong answer** (0 = none) and the **passing percentage** (0 = no pass/fail)
   - optional **opens at / closes at** times and an **access code**
   - **cheating protection** and shuffling (see below)
   - show or hide correct answers to students, allow or block retakes
3. **Questions** tab: add questions one by one, or import a `.csv` / `.txt` file (formats below).
4. Set the status to **Published** and save. Students now see the exam.
5. **Results** tab: every student's score, percentage, pass/fail and warnings. Open any **answer sheet**, download a student's **PDF**, download the whole **PDF report** (ranked list with pass rate and average), or a **CSV** for Excel.
6. **Question analysis** tab: the percentage of students who got each question right, and how many chose each option. Use it to spot unclear or too-hard questions.

Marks = (correct x marks per correct) minus (wrong x negative marks). Unanswered questions score 0. Percentage = marks / total marks (never shown below 0%). A student passes when the percentage is at or above the passing percentage. The marking scheme is saved with each attempt, so changing it later does not change past marks.

## 4. Cheating protection

When **Cheating protection** is on for an exam:

- Switching tabs or windows is recorded. Each one is a **warning**; after the number of warnings you choose, the exam is **submitted automatically** (0 = record only).
- Optional **full screen** requirement (leaving full screen is a warning).
- Copy, paste, right-click and developer shortcuts are blocked and recorded.
- A faint watermark with the student's name is shown.
- Admins see the counts on each answer sheet and in the PDF.

Other options: **shuffle questions** and **shuffle options** for each student, an **access code**, and an **opening / closing window**. The timer and locked answers are enforced on the server.

These measures make cheating harder, but no website can fully stop a student using a second device or someone sitting next to them. Don't change these settings while students are taking the exam.

## 5. Question file formats

CSV (first row is the header, last column is the answer letter):

```
question,A,B,C,D,answer
She ___ to school every day.,go,goes,going,gone,B
```

TXT (numbering and blank lines are optional):

```
1. She ___ to school every day.
A) go
B) goes
C) going
D) gone
Answer: B
```

## 6. Good to know

- **PDF names:** the PDF uses a built-in font, so names written in non-Latin letters (for example Bengali) appear as `?` in the PDF. They display correctly everywhere else on the site.
- **Retakes:** the no-retake rule compares name and ID. It stops casual repeats, not someone who types a different name.
- **Editing questions:** avoid changing or deleting questions after students have taken the exam. Saved answer sheets are matched to questions, so the review could look wrong.
- **If a student closes the tab**, the exam still ends on time and is marked the next time you open the Results tab.
- **Closing time:** if you set one, every student's exam ends at that time at the latest, even if their own time limit is longer.

## 7. Run on your own computer (optional)

1. Make a free Neon database at neon.tech and copy its connection string.
2. Copy `.env.example` to `.env.local` and fill in the values.
3. Run `npm install`, then `npm run dev`, and open http://localhost:3000 (admin: http://localhost:3000/admin).

## v4 improvements

- Refreshed responsive design, card surfaces, buttons, input focus states and reduced-motion support.
- Added same-origin verification for browser write requests, security response headers, stricter admin credential configuration and stricter exam setting validation.
- Added a 2 MB question-import limit and validation before database writes.
- All existing exam routes, Neon database tables, CSV/TXT import, PDF generation, and cheating controls remain available.
- Set `ADMIN_USERNAME`, `ADMIN_PASSWORD`, `AUTH_SECRET` (32+ random characters), and `DATABASE_URL` in Vercel, **never in GitHub**.
- A real Neon database and deployed site are still needed for end-to-end testing.

### Known limitations

- Bengali glyphs in PDFs require embedding a suitable Unicode font; the built-in PDF font is Latin-only.
- Browser-based anti-cheating is a deterrent, not a guarantee.
- Editing or deleting questions after attempts have started can change historical answer-sheet interpretation; freeze questions after publishing.

## Version 5
See [CHANGELOG-v5.md](CHANGELOG-v5.md) for changes and validation limits. Existing setup instructions remain applicable.
