export function Logo({ size = 36 }: { size?: number }) {
  return (
    <svg width={size} height={size} viewBox="0 0 120 120" role="img" aria-label="Business Scan logo">
      <path d="M60 6C33 6 13 26 13 52c0 33 47 62 47 62s47-29 47-62C107 26 87 6 60 6z" fill="#17202A" />
      <circle cx="60" cy="50" r="30" fill="#B7410E" />
      <circle cx="60" cy="50" r="20" fill="#fff" />
      <circle cx="60" cy="50" r="8" fill="#F2B705" />
      <line x1="74" y1="64" x2="86" y2="76" stroke="#F2B705" strokeWidth="7" strokeLinecap="round" />
    </svg>
  );
}
