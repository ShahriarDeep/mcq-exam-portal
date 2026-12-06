import { db } from '@/lib/db';
import { fail, pdfResponse, route } from '@/lib/http';
import { getAttemptDetail } from '@/lib/portal';
import { buildResultPdf } from '@/lib/pdf';
import { getAttemptId } from '@/lib/student';

export const dynamic = 'force-dynamic';

// The student's own result as a PDF.
export const GET = route(async (request) => {
  if (request.headers.get('x-exam-active') !== '1') return fail('Download your result from the current submission screen.', 403);
  const sql = await db();
  const attemptId = await getAttemptId();
  if (!attemptId) return fail('No result to download.', 404);
  const detail = await getAttemptDetail(sql, attemptId);
  if (!detail) return fail('No result to download.', 404);
  if (detail.status !== 'submitted') return fail('Finish the exam first.', 409);

  const bytes = await buildResultPdf(detail, {
    includeReview: detail.showAnswers,
    includeProctor: false,
    who: 'Your',
  });
  return pdfResponse(bytes, `result-${detail.name}`);
});
