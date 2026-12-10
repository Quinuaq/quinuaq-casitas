export function ArrowIcon({ diagonal = true }: { diagonal?: boolean }) {
  return (
    <svg
      className={`qq-arrow${diagonal ? " qq-arrow-diagonal" : ""}`}
      aria-hidden="true"
      width="22"
      height="22"
      viewBox="0 0 24 24"
      fill="none"
    >
      <path d="M4 12h15M13 5l7 7-7 7" stroke="currentColor" strokeWidth="1.4" />
    </svg>
  );
}
