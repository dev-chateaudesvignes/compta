// Moulin dont les ailes tournent : écran de chargement (loading.tsx et fallback des <Suspense> des pages).
export function Moulin() {
  return (
    <div className="chargement" role="status" aria-label="Chargement">
      <svg viewBox="0 0 120 140" width="120" height="140" aria-hidden="true">
        {/* Tour */}
        <path d="M48 128 L54 62 H66 L72 128 Z" fill="none" stroke="#1f5130" strokeWidth="4" strokeLinejoin="round" />
        <line x1="36" y1="128" x2="84" y2="128" stroke="#1f5130" strokeWidth="4" strokeLinecap="round" />
        {/* Ailes (tournent autour du moyeu, 60,52) */}
        <g className="ailes">
          {[0, 90, 180, 270].map((angle) => (
            <g key={angle} transform={`rotate(${angle} 60 52)`}>
              <line x1="60" y1="52" x2="60" y2="10" stroke="#1f5130" strokeWidth="4" strokeLinecap="round" />
              <rect x="60" y="12" width="11" height="30" rx="2" fill="#1f5130" opacity="0.85" />
            </g>
          ))}
        </g>
        <circle cx="60" cy="52" r="5" fill="#facc15" stroke="#1f5130" strokeWidth="3" />
      </svg>
    </div>
  );
}
