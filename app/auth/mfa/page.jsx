import { Suspense } from "react";
import MfaClient from "./mfa-client";

export default function MfaPage() {
  return (
    <Suspense
      fallback={
        <div className="min-h-screen bg-black text-white font-inconsolata flex items-center justify-center">
          <p className="text-sm uppercase tracking-[0.2em] text-gray-400">
            Preparing MFA challenge...
          </p>
        </div>
      }
    >
      <MfaClient />
    </Suspense>
  );
}
