import { Geist, Geist_Mono, Bitcount_Prop_Double } from "next/font/google";
import "./globals.css";
import { MfaReauthWatcher } from "@/components/mfa-reauth-watcher";
import { SecurityHardeningGuard } from "@/components/security-hardening-guard";
import { Toaster } from "@/components/ui/sonner";

const geistSans = Geist({
  variable: "--font-geist-sans",
  subsets: ["latin"],
});
const geistMono = Geist_Mono({
  variable: "--font-geist-mono",
  subsets: ["latin"],
});
const bitcount = Bitcount_Prop_Double({
  variable: "--font-bitcount",
  subsets: ["latin"],
});

export const metadata = {
  title: "Cipher Gate",
  description: "Your secure gateway to the digital world.",
};

export default function RootLayout({ children }) {
  return (
    <html
      lang="en"
      className={`${geistSans.variable} ${geistMono.variable} ${bitcount.variable} h-full antialiased`}
      suppressHydrationWarning
    >
      <body className="min-h-full flex flex-col">
        <MfaReauthWatcher />
        <SecurityHardeningGuard />
        {children}
        <Toaster richColors position="top-right" />
      </body>
    </html>
  );
}
