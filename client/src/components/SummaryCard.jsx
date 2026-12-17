export default function SummaryCard({ label, count, tone = 'neutral', onClick }) {
  const Tag = onClick ? 'button' : 'div';
  return (
    <Tag
      type={onClick ? 'button' : undefined}
      className={`summary-card summary-card-${tone}${onClick ? ' summary-card-clickable' : ''}`}
      onClick={onClick}
    >
      <span className="summary-label">{label}</span>
      <span className="summary-value">{count}</span>
    </Tag>
  );
}
