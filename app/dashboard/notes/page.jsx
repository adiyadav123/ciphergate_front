import Link from "next/link";
import { ArrowLeft } from "lucide-react";
import { Button } from "@/components/ui/button";
import { NotesWorkspace } from "@/components/dashboard/notes-workspace";
import { PILL } from "@/lib/glass";

export default function NotesPage() {
  return (
    <div className="mx-auto w-full max-w-5xl space-y-8 pb-8">
      <header className="flex flex-col gap-6 border-b border-white/10 pb-8 sm:flex-row sm:items-end sm:justify-between">
        <div className="min-w-0">
          <p className="font-mono text-[10px] uppercase tracking-[0.22em] text-white/40">
            Workspace / notes
          </p>
          <h1 className="mt-4 font-bitcount text-[clamp(2.25rem,5vw,3.75rem)] uppercase leading-[0.95] tracking-tight text-white">
            Notes
          </h1>
          <p className="mt-4 max-w-2xl text-sm leading-relaxed text-white/55">
            Capture and organize formatted notes in your vault.
          </p>
        </div>
        <Button
          asChild
          variant="ghost"
          className={`${PILL.ghost} h-11 shrink-0 px-4`}
        >
          <Link href="/dashboard">
            <ArrowLeft aria-hidden="true" className="size-4" />
            Overview
          </Link>
        </Button>
      </header>
      <NotesWorkspace />
    </div>
  );
}
