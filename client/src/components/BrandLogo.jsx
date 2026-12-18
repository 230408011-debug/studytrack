export default function BrandLogo({ size = 'md' }) {
  const iconSize = size === 'lg' ? 42 : 34;

  return (
    <span className={`brand-logo brand-logo-${size}`}>
      <img
        src="/logo.svg"
        alt=""
        width={iconSize}
        height={iconSize}
        className="brand-logo-icon"
        aria-hidden="true"
      />
      <span className="brand-wordmark">
        <span className="brand-word-study">Study</span>
        <span className="brand-word-track">Track</span>
      </span>
    </span>
  );
}
