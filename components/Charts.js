'use client';

// Small CSS-only charts for the admin pages (no chart library).

// Score distribution: how many students fall in each 10% band.
export function Histogram({ values = [], passPercent = 0 }) {
  const bins = Array.from({ length: 10 }, () => 0);
  for (const v of values) bins[Math.min(9, Math.max(0, Math.floor(Number(v) / 10)))] += 1;
  const max = Math.max(1, ...bins);
  return (
    <div className="histo" role="img" aria-label="Score distribution">
      <div className="histo-bars">
        {bins.map((n, i) => (
          <div className="histo-col" key={i} title={`${i * 10}-${i === 9 ? 100 : i * 10 + 9}%: ${n}`}>
            <span className="histo-n">{n || ''}</span>
            <div className={'histo-bar' + (passPercent > 0 && i * 10 + 10 <= passPercent ? ' under' : '')} style={{ height: `${(n / max) * 100}%`, '--d': `${i * 50}ms` }} />
            <span className="histo-x">{i * 10}</span>
          </div>
        ))}
      </div>
    </div>
  );
}

// A donut with a number in the middle.
export function Donut({ percent = 0, label = '', tone = '' }) {
  return (
    <div className={'donut ' + tone} style={{ '--p': Math.max(0, Math.min(100, percent)) }} role="img" aria-label={`${label} ${Math.round(percent)}%`}>
      <b>{Math.round(percent)}%</b>
      <span>{label}</span>
    </div>
  );
}
