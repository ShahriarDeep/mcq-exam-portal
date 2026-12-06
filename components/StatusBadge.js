const LABELS = {
  draft: 'Draft',
  published: 'Published',
  closed: 'Closed',
  submitted: 'Submitted',
  in_progress: 'In progress',
};

export default function StatusBadge({ status }) {
  return <span className={`badge ${status}`}>{LABELS[status] || status}</span>;
}
