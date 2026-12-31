import { LoaderCircle } from "lucide-react";
import { cn } from "@/lib/utils";

function LoadingState({ label = "Loading", className }) {
  return (
    <div
      role="status"
      aria-live="polite"
      className={cn("flex min-h-40 items-center justify-center gap-3 text-sm text-muted-foreground", className)}
    >
      <LoaderCircle aria-hidden="true" className="size-4 animate-spin motion-reduce:animate-none" />
      <span>{label}</span>
    </div>
  );
}

export { LoadingState };
