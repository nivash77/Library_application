/** Shown when a list has nothing to display, with an optional action button. `icon` is a lucide component. */
export function EmptyState({ icon: Icon, title, subtitle, actionLabel, onAction }) {
  return (
    <div className="empty-state">
      <Icon size={44} strokeWidth={1.5} />
      <h3>{title}</h3>
      {subtitle && <p>{subtitle}</p>}
      {actionLabel && onAction && (
        <button type="button" className="btn btn--tonal" onClick={onAction}>
          {actionLabel}
        </button>
      )}
    </div>
  );
}
