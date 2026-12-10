/** Aviso visible cuando una carga de datos del panel falla (antes fallaba en silencio). */
export function AdminLoadError({
  message,
  onRetry,
}: {
  message: string | null;
  onRetry?: () => void;
}) {
  if (!message) return null;
  return (
    <div
      role="alert"
      className="mb-6 p-4 bg-red-50 border border-red-200 text-red-800 text-xs rounded flex items-center justify-between gap-4"
    >
      <span>{message}</span>
      {onRetry && (
        <button
          type="button"
          onClick={onRetry}
          className="px-3 py-1.5 border border-red-300 rounded uppercase tracking-wider text-xs hover:bg-red-100"
        >
          Reintentar
        </button>
      )}
    </div>
  );
}
