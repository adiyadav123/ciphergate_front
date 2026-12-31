import { cn } from "@/lib/utils";

const statusClasses = {
  neutral: "bg-surface-hover text-muted-foreground",
  success: "bg-white/10 text-foreground",
  warning: "bg-amber-500/10 text-amber-200",
  danger: "bg-red-500/10 text-red-300",
};

function StatusIndicator({ label, status = "neutral", className }) {
  const classes = statusClasses[status] || statusClasses.neutral;

  return (
    <span className={cn("inline-flex items-center gap-2 rounded-full px-2.5 py-1 text-xs", classes, className)}>
      <span aria-hidden="true" className="size-1.5 rounded-full bg-current" />
      {label}
    </span>
  );
}

export { StatusIndicator };
