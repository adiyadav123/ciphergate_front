import { cn } from "@/lib/utils";

function EmptyState({ icon: Icon, title, description, action, className }) {
  return (
    <div
      className={cn(
        "flex min-h-40 flex-col items-center justify-center rounded-xl border border-dashed border-border px-6 py-10 text-center",
        className,
      )}
    >
      {Icon && (
        <span className="mb-4 inline-flex size-10 items-center justify-center rounded-full bg-surface-elevated text-muted-foreground">
          <Icon aria-hidden="true" className="size-5" />
        </span>
      )}
      <h2 className="text-sm font-medium text-foreground">{title}</h2>
      {description && (
        <p className="mt-1 max-w-md text-sm leading-relaxed text-muted-foreground">
          {description}
        </p>
      )}
      {action && <div className="mt-4">{action}</div>}
    </div>
  );
}

export { EmptyState };
