/**
 * Símbolo da marca (garfo + colher) desenhado a partir do mesmo SVG usado
 * para gerar o ícone do aplicativo (resources/icon.svg).
 * O viewBox recorta a área do desenho para que ele preencha o quadrado.
 */
export function BrandGlyph({ className }: { className?: string }) {
  return (
    <svg
      viewBox="359 348 309 391"
      className={className}
      fill="none"
      aria-hidden="true"
      focusable="false"
    >
      <g stroke="currentColor" strokeLinecap="round" strokeLinejoin="round">
        <path d="M378 384 V464 Q378 512 420 512 Q462 512 462 464 V384" strokeWidth="38" />
        <path d="M420 384 V492" strokeWidth="38" />
        <path d="M420 512 V716" strokeWidth="46" />
        <path d="M604 524 V716" strokeWidth="46" />
      </g>
      <ellipse cx="604" cy="436" rx="64" ry="88" fill="currentColor" />
    </svg>
  );
}
