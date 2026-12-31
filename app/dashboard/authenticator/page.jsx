"use client";

import { useEffect, useRef, useState } from "react";
import { motion, AnimatePresence } from "framer-motion";
import {
  Copy,
  Trash2,
  Plus,
  ArrowLeft,
  Check,
  Shield,
  QrCode,
  X,
  Camera,
  AlertCircle,
  Scan,
  Square,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { Label } from "@/components/ui/label";
import { Input } from "@/components/ui/input";
import { EmptyState } from "@/components/ui/empty-state";
import {
  ContextMenu,
  ContextMenuContent,
  ContextMenuItem,
  ContextMenuSeparator,
  ContextMenuTrigger,
} from "@/components/ui/context-menu";
import { API_BASE_URL } from "@/lib/env";
import { GLASS, PILL } from "@/lib/glass";
import { verifySessionWithMfa } from "@/lib/utils";
import { useRouter } from "next/navigation";

export default function AuthenticatorPage() {
  const router = useRouter();
  const [session, setSession] = useState(null);
  const [authenticators, setAuthenticators] = useState([]);
  const [loading, setLoading] = useState(true);
  const [showAdd, setShowAdd] = useState(false);
  const [copiedId, setCopiedId] = useState(null);
  const [qrPreview, setQrPreview] = useState(null);
  const [scanStatus, setScanStatus] = useState(null);
  const [isScanning, setIsScanning] = useState(false);
  const [scannerOpen, setScannerOpen] = useState(false);
  const [otpById, setOtpById] = useState({});
  const videoRef = useRef(null);
  const canvasRef = useRef(null);
  const scanTimerRef = useRef(null);
  const streamRef = useRef(null);

  const [formData, setFormData] = useState({
    issuer: "",
    account_name: "",
    secret_key: "",
  });

  useEffect(() => {
    const parsed = verifySessionWithMfa();
    if (!parsed) return;

    setSession(parsed);
    fetchAuthenticators(parsed.user.id);
  }, []);

  const fetchAuthenticators = async (userId) => {
    setLoading(true);
    try {
      const res = await fetch(`${API_BASE_URL}/vault/all?user_id=${userId}`);
      if (res.ok) {
        const data = await res.json();
        setAuthenticators(data.auths || []);
        fetchAuthenticatorCodes(userId);
      }
    } catch (err) {
      console.error("Failed to fetch authenticators:", err);
    } finally {
      setLoading(false);
    }
  };

  const fetchAuthenticatorCodes = async (userId) => {
    try {
      const res = await fetch(
        `${API_BASE_URL}/vault/authenticator/codes?user_id=${userId}&t=${Date.now()}`,
        { cache: "no-store" }
      );
      if (!res.ok) return;
      const data = await res.json();
      const next = {};
      for (const item of data.items || []) {
        next[item.id] = {
          code: item.code,
          period: item.period || 30,
          seconds_remaining: item.seconds_remaining || 30,
        };
      }
      setOtpById(next);
    } catch (err) {
      console.error("Failed to fetch authenticator codes:", err);
    }
  };

  const handleAddAuthenticator = async (e) => {
    e.preventDefault();
    if (!session?.user?.id || !formData.issuer.trim() || !formData.secret_key.trim()) return;

    try {
      const res = await fetch(`${API_BASE_URL}/vault/authenticator`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          user_id: session?.user?.id,
          issuer: formData.issuer,
          account_name: formData.account_name,
          secret_key: formData.secret_key,
        }),
      });

      if (res.ok) {
        setFormData({
          issuer: "",
          account_name: "",
          secret_key: "",
        });
        setShowAdd(false);
        fetchAuthenticators(session.user.id);
      }
    } catch (err) {
      console.error("Failed to add authenticator:", err);
    }
  };

  const handleDeleteAuthenticator = async (id) => {
    if (!session?.user?.id) return;
    try {
      const res = await fetch(`${API_BASE_URL}/vault/authenticator/${id}`, {
        method: "DELETE",
      });

      if (res.ok) {
        fetchAuthenticators(session.user.id);
      }
    } catch (err) {
      console.error("Failed to delete authenticator:", err);
    }
  };

  const copySecret = (secret) => {
    navigator.clipboard.writeText(secret);
    setCopiedId(secret);
    setTimeout(() => setCopiedId(null), 2000);
  };

  const handleShowQr = async (authId) => {
    if (!session?.user?.id) return;
    try {
      const res = await fetch(`${API_BASE_URL}/vault/authenticator/${authId}/qr?user_id=${session?.user?.id}`);
      const data = await res.json();
      if (!res.ok) {
        throw new Error(data.detail || "Unable to generate QR preview");
      }
      setQrPreview(data);
    } catch (err) {
      console.error("Failed to fetch QR:", err);
    }
  };

  const stopScanner = () => {
    if (scanTimerRef.current) {
      clearInterval(scanTimerRef.current);
      scanTimerRef.current = null;
    }
    if (streamRef.current) {
      streamRef.current.getTracks().forEach((track) => track.stop());
      streamRef.current = null;
    }
    setIsScanning(false);
    setScannerOpen(false);
  };

  const scanCurrentFrame = async () => {
    const video = videoRef.current;
    const canvas = canvasRef.current;
    if (!video || !canvas || video.readyState < 2) return;

    const width = video.videoWidth;
    const height = video.videoHeight;
    if (!width || !height) return;

    canvas.width = width;
    canvas.height = height;
    const ctx = canvas.getContext("2d");
    ctx.drawImage(video, 0, 0, width, height);
    const imageData = canvas.toDataURL("image/png");

    try {
      const res = await fetch(`${API_BASE_URL}/tools/authenticator/scan-qr`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ image_data: imageData }),
      });
      const data = await res.json();
      if (!res.ok) {
        return;
      }

      setFormData((prev) => ({
        ...prev,
        issuer: data.issuer || prev.issuer,
        account_name: data.account_name || prev.account_name,
        secret_key: data.secret_key || prev.secret_key,
      }));
      setScanStatus({ type: "success", msg: "QR detected from live camera. Fields auto-filled." });
      stopScanner();
    } catch {
      // keep scanning silently until a valid frame is found
    }
  };

  const startScanner = async () => {
    setScanStatus(null);
    setScannerOpen(true);
    try {
      const stream = await navigator.mediaDevices.getUserMedia({
        video: { facingMode: "environment" },
        audio: false,
      });
      streamRef.current = stream;

      if (videoRef.current) {
        videoRef.current.srcObject = stream;
        await videoRef.current.play();
      }

      setIsScanning(true);
      scanTimerRef.current = setInterval(scanCurrentFrame, 1000);
    } catch (err) {
      setScanStatus({ type: "error", msg: "Camera access failed. Please allow camera permissions." });
      setScannerOpen(false);
    }
  };

  useEffect(() => {
    return () => {
      if (scanTimerRef.current) clearInterval(scanTimerRef.current);
      if (streamRef.current) streamRef.current.getTracks().forEach((track) => track.stop());
    };
  }, []);

  useEffect(() => {
    if (!session?.user?.id) return;

    // Keep countdown smooth every second in the UI.
    const countdownTimer = setInterval(() => {
      setOtpById((prev) => {
        const next = {};
        for (const [id, meta] of Object.entries(prev)) {
          const period = meta.period || 30;
          const remaining = (meta.seconds_remaining || 1) - 1;
          next[id] = {
            ...meta,
            seconds_remaining: remaining <= 0 ? period : remaining,
          };
        }
        return next;
      });
    }, 1000);

    // Poll backend periodically to get fresh OTP values at/near step boundaries.
    if (session?.user?.id) fetchAuthenticatorCodes(session.user.id);
    const refreshTimer = setInterval(() => {
      if (session?.user?.id) fetchAuthenticatorCodes(session.user.id);
    }, 5000);

    return () => {
      clearInterval(countdownTimer);
      clearInterval(refreshTimer);
    };
  }, [session?.user?.id]);

  const formatOtpCode = (code) => {
    const normalized = String(code || "").replace(/\D/g, "").padStart(6, "0").slice(-6);
    return `${normalized.slice(0, 3)} ${normalized.slice(3)}`;
  };

  if (loading) {
    return (
      <div
        role="status"
        className={`flex min-h-72 items-center justify-center gap-3 rounded-[28px] text-white/55 ${GLASS.subtle}`}
      >
        <p className="font-mono text-[10px] uppercase tracking-[0.2em]">
          Loading authenticators...
        </p>
      </div>
    );
  }

  return (
    <div className="mx-auto w-full max-w-5xl space-y-8 pb-8">
      <header className="flex flex-col gap-6 border-b border-white/10 pb-8 sm:flex-row sm:items-end sm:justify-between">
        <div className="min-w-0">
          <p className="font-mono text-[10px] uppercase tracking-[0.22em] text-white/40">
            Workspace / verification
          </p>
          <h1 className="mt-4 font-bitcount text-[clamp(2.25rem,5vw,3.75rem)] uppercase leading-[0.95] tracking-tight text-white">
            Authenticator
          </h1>
          <p className="mt-4 max-w-2xl text-sm leading-relaxed text-white/55">
            Manage your one-time codes, setup seeds, and QR enrollment.
          </p>
        </div>
        <Button
          type="button"
          variant="ghost"
          className={`${PILL.ghost} h-11 shrink-0 px-4`}
          onClick={() => router.push("/dashboard")}
        >
          <ArrowLeft aria-hidden="true" className="size-4" />
          Overview
        </Button>
      </header>

      <section aria-label="Authenticator actions">
        <Button
          onClick={() => setShowAdd(!showAdd)}
          className={`${PILL.primary} h-11 px-5`}
        >
          <Plus aria-hidden="true" className="size-4" />
          Add authenticator
        </Button>
      </section>

        <AnimatePresence>
          {showAdd && (
            <motion.div
              initial={{ opacity: 0, y: -20 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -20 }}
              className={`rounded-[28px] p-5 sm:p-7 ${GLASS.elevated}`}
            >
              <div className="mb-6">
                <p className="font-mono text-[10px] uppercase tracking-[0.2em] text-white/40">
                  Enrollment
                </p>
                <h2 className="mt-2 font-bitcount text-xl uppercase text-white sm:text-2xl">
                  Add an authenticator
                </h2>
              </div>
              <form onSubmit={handleAddAuthenticator} className="space-y-4">
                <div className="space-y-2">
                  <Label className="font-mono text-[10px] uppercase tracking-[0.18em] text-white/55">
                    Scan setup QR
                  </Label>
                  <Button
                    type="button"
                    onClick={startScanner}
                    variant="outline"
                    className={`${PILL.secondary} h-11 w-full px-5`}
                  >
                    <Camera aria-hidden="true" className="size-4" />
                    Start camera scanner
                  </Button>
                  <p className="text-xs leading-relaxed text-white/45">
                    Scan an authenticator QR code to fill the setup fields.
                  </p>
                </div>

                {scanStatus && (
                  <div
                    role="status"
                    className={`flex items-center gap-2 rounded-2xl border px-4 py-3 text-xs ${
                      scanStatus.type === "success"
                        ? "border-emerald-300/20 bg-emerald-300/[0.05] text-emerald-100"
                        : "border-red-300/20 bg-red-300/[0.05] text-red-100"
                    }`}
                  >
                    {scanStatus.type === "error" ? (
                      <AlertCircle aria-hidden="true" className="size-4 shrink-0" />
                    ) : (
                      <Check aria-hidden="true" className="size-4 shrink-0" />
                    )}
                    <span>{scanStatus.msg}</span>
                  </div>
                )}

                <div className="space-y-2">
                  <Label className="font-mono text-[10px] uppercase tracking-[0.18em] text-white/55">
                    Service / issuer
                  </Label>
                  <Input
                    placeholder="e.g., Google, GitHub, AWS"
                    value={formData.issuer}
                    onChange={(e) =>
                      setFormData({
                        ...formData,
                        issuer: e.target.value,
                      })
                    }
                    className="h-12 rounded-full border-white/10 bg-black/30 px-5 text-sm placeholder:text-white/30 focus-visible:border-white/35 focus-visible:ring-white/20"
                    required
                  />
                </div>

                <div className="space-y-2">
                  <Label className="font-mono text-[10px] uppercase tracking-[0.18em] text-white/55">
                    Account name
                  </Label>
                  <Input
                    placeholder="user@example.com"
                    value={formData.account_name}
                    onChange={(e) =>
                      setFormData({
                        ...formData,
                        account_name: e.target.value,
                      })
                    }
                    className="h-12 rounded-full border-white/10 bg-black/30 px-5 text-sm placeholder:text-white/30 focus-visible:border-white/35 focus-visible:ring-white/20"
                  />
                </div>

                <div className="space-y-2">
                  <Label className="font-mono text-[10px] uppercase tracking-[0.18em] text-white/55">
                    Secret key / Base32
                  </Label>
                  <Input
                    placeholder="Paste your secret key here"
                    value={formData.secret_key}
                    onChange={(e) =>
                      setFormData({
                        ...formData,
                        secret_key: e.target.value,
                      })
                    }
                    className="h-12 rounded-full border-white/10 bg-black/30 px-5 font-mono text-sm placeholder:text-white/30 focus-visible:border-white/35 focus-visible:ring-white/20"
                    required
                  />
                  <p className="text-xs leading-relaxed text-white/45">
                    This is the Base32 secret provided during authenticator setup.
                  </p>
                </div>

                <div className="flex flex-col gap-3 sm:flex-row">
                  <Button
                    type="submit"
                    className={`${PILL.primary} h-11 w-full px-5 sm:flex-1`}
                  >
                    Save authenticator
                  </Button>
                  <Button
                    type="button"
                    onClick={() => setShowAdd(false)}
                    variant="outline"
                    className={`${PILL.secondary} h-11 w-full px-5 sm:w-auto`}
                  >
                    Cancel
                  </Button>
                </div>
              </form>
            </motion.div>
          )}
        </AnimatePresence>

      <motion.section layout className="space-y-5">
        <div className="flex flex-col gap-2 border-b border-white/10 pb-4 sm:flex-row sm:items-end sm:justify-between">
          <div>
            <p className="font-mono text-[10px] uppercase tracking-[0.2em] text-white/40">
              One-time passwords
            </p>
            <h2 className="mt-2 font-bitcount text-xl uppercase text-white sm:text-2xl">
              Saved authenticators
            </h2>
          </div>
          <span className="font-mono text-xs text-white/45">
            {String(authenticators.length).padStart(2, "0")}{" "}
            {authenticators.length === 1 ? "entry" : "entries"}
          </span>
        </div>

        {authenticators.length === 0 ? (
          <EmptyState
            icon={Shield}
            title="No authenticators saved"
            description="Add an authenticator to manage your one-time codes and setup QR."
            className="min-h-56 rounded-[28px] border-white/10 bg-white/[0.025] text-white [&_h2]:font-bitcount [&_h2]:text-base [&_h2]:uppercase [&_p]:text-white/45"
            action={
              <Button
                type="button"
                className={`${PILL.primary} h-10 px-4`}
                onClick={() => setShowAdd(true)}
              >
                <Plus aria-hidden="true" className="size-4" />
                Add authenticator
              </Button>
            }
          />
        ) : (
          <div className="space-y-3">
            <AnimatePresence>
              {authenticators.map((auth) => (
                <ContextMenu key={auth.id}>
                  <ContextMenuTrigger>
                    <motion.div
                      layout
                      initial={{ opacity: 0, y: 8 }}
                      animate={{ opacity: 1, y: 0 }}
                      exit={{ opacity: 0, y: -8 }}
                      className={`group rounded-[24px] p-5 sm:p-6 ${GLASS.standard}`}
                    >
                      {(() => {
                        const otp = otpById[auth.id];
                        const secondsRemaining = otp?.seconds_remaining ?? 0;
                        const period = otp?.period ?? 30;
                        const progress = Math.max(
                          0,
                          Math.min(100, (secondsRemaining / period) * 100),
                        );

                        return (
                          <div className="flex flex-col gap-5 sm:flex-row sm:items-center sm:justify-between">
                            <div className="min-w-0 flex-1">
                              <div className="flex items-center gap-3">
                                <span className="inline-flex size-10 shrink-0 items-center justify-center rounded-full border border-white/10 bg-white/[0.04] text-white/70">
                                  <Shield aria-hidden="true" className="size-4" />
                                </span>
                                <div className="min-w-0">
                                  <h3 className="truncate text-sm font-medium text-white">
                                    {auth.issuer}
                                  </h3>
                                  {auth.account_name && (
                                    <p className="mt-1 truncate font-mono text-[11px] text-white/40">
                                      {auth.account_name}
                                    </p>
                                  )}
                                </div>
                              </div>

                              <div className="mt-5">
                                <p
                                  className="font-bitcount text-3xl tracking-[0.16em] text-white sm:text-4xl"
                                >
                                  {otp ? formatOtpCode(otp.code) : "••• •••"}
                                </p>
                                <div className="mt-2 flex flex-wrap items-center gap-x-3 gap-y-2">
                                  <p className="font-mono text-[10px] uppercase tracking-[0.14em] text-white/40">
                                    {otp
                                      ? `Refreshes in ${secondsRemaining}s`
                                      : "Code unavailable"}
                                  </p>
                                  <div
                                    role="progressbar"
                                    aria-label="Code refresh countdown"
                                    aria-valuemin={0}
                                    aria-valuemax={100}
                                    aria-valuenow={Math.round(progress)}
                                    className="h-1 w-28 overflow-hidden rounded-full bg-white/10"
                                  >
                                    <div
                                      className="h-full rounded-full bg-white/70 transition-[width] duration-500 motion-reduce:transition-none"
                                      style={{ width: `${progress}%` }}
                                    />
                                  </div>
                                </div>
                              </div>
                            </div>

                            <div className="flex items-center gap-2 self-end sm:self-center">
                              <button
                                type="button"
                                onClick={() => handleShowQr(auth.id)}
                                className={`${PILL.subtle} ${PILL.icon}`}
                                title="Show setup QR"
                                aria-label={`Show setup QR for ${auth.issuer}`}
                              >
                                <QrCode aria-hidden="true" className="size-4" />
                              </button>

                              <button
                                type="button"
                                onClick={() =>
                                  copySecret((otp && otp.code) || auth.secret_key)
                                }
                                className={`${PILL.subtle} ${PILL.icon}`}
                                title={otp ? "Copy current code" : "Copy secret key"}
                                aria-label={
                                  otp
                                    ? `Copy current code for ${auth.issuer}`
                                    : `Copy secret key for ${auth.issuer}`
                                }
                              >
                                {copiedId === ((otp && otp.code) || auth.secret_key) ? (
                                  <Check aria-hidden="true" className="size-4" />
                                ) : (
                                  <Copy aria-hidden="true" className="size-4" />
                                )}
                              </button>

                              <button
                                type="button"
                                onClick={() => handleDeleteAuthenticator(auth.id)}
                                className={`${PILL.subtle} ${PILL.icon} hover:border-red-300/25 hover:bg-red-300/[0.06] hover:text-red-100`}
                                title="Delete authenticator"
                                aria-label={`Delete ${auth.issuer} authenticator`}
                              >
                                <Trash2 aria-hidden="true" className="size-4" />
                              </button>
                            </div>
                          </div>
                        );
                      })()}
                    </motion.div>
                  </ContextMenuTrigger>
                  <ContextMenuContent
                    className={`w-52 rounded-2xl p-1.5 font-mono text-xs ${GLASS.overlay}`}
                  >
                    <ContextMenuItem
                      onClick={() => handleShowQr(auth.id)}
                      className="cursor-pointer rounded-xl text-white/75 focus:bg-white/10 focus:text-white"
                    >
                      <QrCode aria-hidden="true" className="mr-2 size-3.5" />
                      View QR code
                    </ContextMenuItem>
                    <ContextMenuSeparator className="bg-white/10" />
                    <ContextMenuItem
                      onClick={() =>
                        copySecret(
                          (otpById[auth.id] && otpById[auth.id].code) ||
                            auth.secret_key,
                        )
                      }
                      className="cursor-pointer rounded-xl text-white/75 focus:bg-white/10 focus:text-white"
                    >
                      <Copy aria-hidden="true" className="mr-2 size-3.5" />
                      Copy code
                    </ContextMenuItem>
                    <ContextMenuSeparator className="bg-white/10" />
                    <ContextMenuItem
                      onClick={() => handleDeleteAuthenticator(auth.id)}
                      className="cursor-pointer rounded-xl text-red-200 focus:bg-red-300/10 focus:text-red-100"
                    >
                      <Trash2 aria-hidden="true" className="mr-2 size-3.5" />
                      Delete
                    </ContextMenuItem>
                  </ContextMenuContent>
                </ContextMenu>
              ))}
            </AnimatePresence>
          </div>
        )}
      </motion.section>

      <AnimatePresence>
          {scannerOpen && (
            <motion.div
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 p-4 backdrop-blur-md sm:p-6"
            >
              <motion.div
                initial={{ opacity: 0, scale: 0.95 }}
                animate={{ opacity: 1, scale: 1 }}
                exit={{ opacity: 0, scale: 0.95 }}
                role="dialog"
                aria-modal="true"
                aria-labelledby="authenticator-scanner-title"
                className={`w-full max-w-xl rounded-[28px] p-5 sm:p-7 ${GLASS.overlay}`}
              >
                <div className="mb-5 flex items-center justify-between gap-4">
                  <div>
                    <p className="font-mono text-[10px] uppercase tracking-[0.2em] text-white/40">
                      Enrollment
                    </p>
                    <h3
                      id="authenticator-scanner-title"
                      className="mt-2 flex items-center gap-2 font-bitcount text-lg uppercase text-white"
                    >
                      <Scan aria-hidden="true" className="size-4" />
                      QR scanner
                    </h3>
                  </div>
                  <button
                    type="button"
                    onClick={stopScanner}
                    className={`${PILL.subtle} ${PILL.icon}`}
                    title="Close scanner"
                    aria-label="Close scanner"
                  >
                    <X aria-hidden="true" className="size-4" />
                  </button>
                </div>

                <div className="overflow-hidden rounded-2xl border border-white/10 bg-black p-2">
                  <video
                    ref={videoRef}
                    className="aspect-video w-full rounded-xl object-cover"
                    muted
                    playsInline
                  />
                  <canvas ref={canvasRef} className="hidden" />
                </div>
                <p role="status" className="mt-4 text-center font-mono text-xs text-white/55">
                  {isScanning ? "Scanning... hold QR steady." : "Scanner paused."}
                </p>
                <div className="mt-5 flex justify-center">
                  <Button
                    type="button"
                    onClick={stopScanner}
                    variant="outline"
                    className={`${PILL.secondary} h-11 px-5 hover:border-red-300/25 hover:bg-red-300/[0.06] hover:text-red-100`}
                  >
                    <Square aria-hidden="true" className="size-4" />
                    Stop scanner
                  </Button>
                </div>
              </motion.div>
            </motion.div>
          )}

          {qrPreview && (
            <motion.div
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 p-4 backdrop-blur-md sm:p-6"
            >
              <motion.div
                initial={{ opacity: 0, scale: 0.95 }}
                animate={{ opacity: 1, scale: 1 }}
                exit={{ opacity: 0, scale: 0.95 }}
                role="dialog"
                aria-modal="true"
                aria-labelledby="authenticator-qr-title"
                className={`w-full max-w-md rounded-[28px] p-5 sm:p-7 ${GLASS.overlay}`}
              >
                <div className="mb-5 flex items-center justify-between gap-4">
                  <div>
                    <p className="font-mono text-[10px] uppercase tracking-[0.2em] text-white/40">
                      Setup details
                    </p>
                    <h3
                      id="authenticator-qr-title"
                      className="mt-2 font-bitcount text-lg uppercase text-white"
                    >
                      Authenticator QR
                    </h3>
                  </div>
                  <button
                    type="button"
                    onClick={() => setQrPreview(null)}
                    className={`${PILL.subtle} ${PILL.icon}`}
                    title="Close QR code"
                    aria-label="Close QR code"
                  >
                    <X aria-hidden="true" className="size-4" />
                  </button>
                </div>

                <img
                  src={qrPreview.qr_code_url}
                  alt="Authenticator QR"
                  className="mx-auto size-56 max-w-full rounded-2xl border border-white/10 bg-white p-2"
                />
                <p className="mt-4 text-center text-sm text-white/70">
                  {qrPreview.issuer}
                </p>
                <p className="mt-1 text-center font-mono text-xs text-white/40">
                  {qrPreview.account_name}
                </p>
              </motion.div>
            </motion.div>
          )}
      </AnimatePresence>
    </div>
  );
}
