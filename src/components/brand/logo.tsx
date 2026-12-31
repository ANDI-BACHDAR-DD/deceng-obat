/** Half a capsule, half a sun: the day and what belongs into it. The same drawing makes the app icons, in scripts/build-icons.mjs. */
export function Logo({ className }: { className?: string }) {
  return (
    <svg viewBox="0 0 200 200" aria-hidden="true" className={className}>
      <path d="M100 18a82 82 0 0 1 82 82" fill="none" stroke="#06B6D4" strokeWidth="18" strokeLinecap="round" />
      <path d="M100 182a82 82 0 0 1-82-82" fill="none" stroke="#06B6D4" strokeWidth="18" strokeLinecap="round" opacity="0.4" />
      <g transform="rotate(45 100 100)">
        <path d="M66 100V68a34 34 0 0 1 68 0v32Z" fill="#10B981" />
        <path d="M66 100v32a34 34 0 0 0 68 0v-32Z" fill="currentColor" />
      </g>
    </svg>
  );
}
