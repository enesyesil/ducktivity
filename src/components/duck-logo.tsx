export function DuckLogo({ className }: { className?: string }) {
    return (
      <svg viewBox="0 0 24 24" fill="none" xmlns="http://www.w3.org/2000/svg" className={className}>
        {/* Duck body */}
        <path d="M8 14c0 3.314 2.686 6 6 6s6-2.686 6-6-2.686-6-6-6" fill="currentColor" opacity="0.8" />
        {/* Duck head */}
        <circle cx="10" cy="8" r="4" fill="currentColor" />
        {/* Duck beak */}
        <path d="M6 8.5c-1.5 0-2.5-0.5-2.5-1s1-1 2.5-1c0.5 0 1 0.5 1 1s-0.5 1-1 1z" fill="currentColor" opacity="0.9" />
        {/* Duck eye */}
        <circle cx="11" cy="7" r="0.8" fill="white" />
        <circle cx="11.2" cy="6.8" r="0.4" fill="black" />
        {/* Water ripples */}
        <path
          d="M4 18c2-0.5 4-0.5 6 0s4 0.5 6 0"
          stroke="currentColor"
          strokeWidth="1.5"
          strokeLinecap="round"
          opacity="0.4"
        />
        <path
          d="M5 20c1.5-0.3 3-0.3 4.5 0s3 0.3 4.5 0"
          stroke="currentColor"
          strokeWidth="1"
          strokeLinecap="round"
          opacity="0.3"
        />
      </svg>
    )
  }
  