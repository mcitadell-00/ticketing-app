"use client";

import { useCallback, useEffect, useId, useRef, useState } from "react";
import { Camera, CameraOff, Loader2, ShieldAlert } from "lucide-react";

interface QrScannerProps {
  onScan: (code: string) => void | Promise<void>;
  isBusy: boolean;
}

interface ScannerHandle {
  stop: () => Promise<void>;
  clear: () => void;
}

export function QrScanner({ onScan, isBusy }: QrScannerProps) {
  const reactId = useId();
  const regionId = `qr-reader-${reactId.replace(/:/g, "")}`;
  const scannerRef = useRef<ScannerHandle | null>(null);
  const lastCodeRef = useRef<{ code: string; at: number }>({ code: "", at: 0 });
  const isBusyRef = useRef(isBusy);
  const onScanRef = useRef(onScan);

  const [isActive, setIsActive] = useState(false);
  const [isStarting, setIsStarting] = useState(false);
  const [cameraError, setCameraError] = useState<string | null>(null);

  useEffect(() => {
    isBusyRef.current = isBusy;
  }, [isBusy]);

  useEffect(() => {
    onScanRef.current = onScan;
  }, [onScan]);

  const stopScanner = useCallback(async () => {
    const instance = scannerRef.current;
    scannerRef.current = null;
    if (instance) {
      try {
        await instance.stop();
      } catch {
        // Ignore stop errors if scanner was already stopped.
      }
      try {
        instance.clear();
      } catch {
        // Ignore clear errors on unmounted element.
      }
    }
    setIsActive(false);
  }, []);

  useEffect(() => {
    return () => {
      const instance = scannerRef.current;
      scannerRef.current = null;
      if (instance) {
        instance
          .stop()
          .catch(() => {})
          .finally(() => {
            try {
              instance.clear();
            } catch {
              // Ignore cleanup errors.
            }
          });
      }
    };
  }, []);

  async function startScanner() {
    setCameraError(null);

    if (typeof window === "undefined") {
      return;
    }

    if (!window.isSecureContext || !navigator.mediaDevices?.getUserMedia) {
      setCameraError(
        "Camera scanning requires HTTPS (or localhost). Open this page over HTTPS on your phone, or use manual code entry below."
      );
      return;
    }

    setIsStarting(true);

    try {
      const { Html5Qrcode } = await import("html5-qrcode");
      const scanner = new Html5Qrcode(regionId, { verbose: false });
      scannerRef.current = scanner;

      await scanner.start(
        { facingMode: "environment" },
        {
          fps: 10,
          qrbox: { width: 220, height: 220 },
          aspectRatio: 1,
        },
        (decodedText) => {
          const cleaned = decodedText.trim();
          if (!cleaned || isBusyRef.current) {
            return;
          }
          const now = Date.now();
          if (
            lastCodeRef.current.code === cleaned &&
            now - lastCodeRef.current.at < 2500
          ) {
            return;
          }
          lastCodeRef.current = { code: cleaned, at: now };
          void onScanRef.current(cleaned);
        },
        () => {
          // Ignore per-frame decode misses.
        }
      );

      setIsActive(true);
    } catch (err) {
      scannerRef.current = null;
      setIsActive(false);
      const rawMessage = err instanceof Error ? err.message : String(err);
      if (/NotAllowedError|Permission/i.test(rawMessage)) {
        setCameraError(
          "Camera permission was denied. Allow camera access in your browser settings, or enter the ticket code manually below."
        );
      } else if (/NotFoundError|no camera/i.test(rawMessage)) {
        setCameraError(
          "No camera found on this device. Use manual code entry below."
        );
      } else {
        setCameraError(
          `Could not start camera (${rawMessage}). Use manual code entry below.`
        );
      }
    } finally {
      setIsStarting(false);
    }
  }

  return (
    <div className="space-y-3">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-2">
          <Camera className="h-5 w-5 text-teal-700" />
          <h2 className="text-base font-semibold text-slate-900">
            Camera QR Scanner
          </h2>
        </div>

        {isActive ? (
          <button
            type="button"
            onClick={() => void stopScanner()}
            className="inline-flex min-h-10 items-center gap-1.5 rounded-xl border border-slate-300 bg-white px-3.5 text-sm font-semibold text-slate-700 transition hover:bg-slate-50"
          >
            <CameraOff className="h-4 w-4" />
            Stop Camera
          </button>
        ) : (
          <button
            type="button"
            onClick={() => void startScanner()}
            disabled={isStarting}
            className="inline-flex min-h-10 items-center gap-1.5 rounded-xl bg-teal-700 px-4 text-sm font-semibold text-white transition hover:bg-teal-800 disabled:opacity-60"
          >
            {isStarting ? (
              <>
                <Loader2 className="h-4 w-4 animate-spin" />
                Starting...
              </>
            ) : (
              <>
                <Camera className="h-4 w-4" />
                Start Camera
              </>
            )}
          </button>
        )}
      </div>

      <div className="relative overflow-hidden rounded-2xl border border-slate-200 bg-slate-950">
        <div
          id={regionId}
          className={`w-full ${isActive ? "min-h-[260px]" : "min-h-[160px]"}`}
        />
        {!isActive && !isStarting && (
          <div className="pointer-events-none absolute inset-0 flex flex-col items-center justify-center gap-2 bg-slate-900/90 px-6 text-center text-slate-200">
            <Camera className="h-8 w-8 text-teal-300" />
            <p className="text-sm font-medium">
              Tap <span className="font-semibold text-white">Start Camera</span> to scan ticket QR codes
            </p>
            <p className="text-xs text-slate-400">
              Uses your rear camera on HTTPS or localhost
            </p>
          </div>
        )}
      </div>

      {cameraError && (
        <div
          role="alert"
          className="flex items-start gap-2.5 rounded-xl border border-amber-200 bg-amber-50 px-3.5 py-3 text-xs leading-relaxed text-amber-950"
        >
          <ShieldAlert className="mt-0.5 h-4 w-4 shrink-0 text-amber-600" />
          <span>{cameraError}</span>
        </div>
      )}
    </div>
  );
}
