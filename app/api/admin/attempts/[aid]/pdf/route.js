import { guard } from '@/lib/auth';
import { db } from '@/lib/db';
import { fail, pdfResponse, route } from '@/lib/http';
import { getAttemptDetail } from '@/lib/portal';
import { buildResultPdf } from '@/lib/pdf';

export const dynamic = 'force-dynamic';

// One student's result and full answer sheet as a PDF, including cheating-protection records.
export const GET = route(async (request, { params }) => {
  const denied = await guard();
  if (denied) return denied;
  const { aid } = await params;
  const sql = await db();
  const detail = await getAttemptDetail(sql, aid);
  if (!detail) return fail('Answer sheet not found.', 404);
  const bytes = await buildResultPdf(detail, { includeReview: true, includeProctor: true, who: 'Student' });
  return pdfResponse(bytes, `result-${detail.name}`);
});
