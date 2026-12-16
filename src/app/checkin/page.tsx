"use client";

import { useState, useRef, useEffect } from "react";
import {
    QrCode,
    Camera,
    CheckCircle2,
    AlertCircle,
    Loader2,
    Search,
    X,
    UserCheck,
    Phone,
    MapPin,
    Ticket,
} from "lucide-react";

interface AdmittedCouncillor {
    id: string;
    ticketNumber: string;
    name: string;
    mobile: string;
    sector: string;
    unit: string;
    designation?: string | null;
    councillorType?: "NEW" | "OLD" | "BOTH";
    isAdmitted: boolean;
    admittedAt?: string | null;
}

export default function CheckInPage() {
    const [code, setCode] = useState("");
    const [loading, setLoading] = useState(false);
    const [result, setResult] = useState<{
        success: boolean;
        alreadyAdmitted?: boolean;
        message: string;
        councillor?: AdmittedCouncillor;
    } | null>(null);

    const [scanning, setScanning] = useState(false);
    const [scanError, setScanError] = useState("");
    const videoRef = useRef<HTMLVideoElement | null>(null);
    const streamRef = useRef<MediaStream | null>(null);
    const scanLoopRef = useRef<number | null>(null);

    const stopScanner = () => {
        if (scanLoopRef.current) {
            cancelAnimationFrame(scanLoopRef.current);
            scanLoopRef.current = null;
        }
        if (streamRef.current) {
            streamRef.current.getTracks().forEach((t) => t.stop());
            streamRef.current = null;
        }
        setScanning(false);
    };

    useEffect(() => {
        return () => stopScanner();
    }, []);

    const handleAdmit = async (inputCode: string) => {
        const trimmed = inputCode.trim();
        if (!trimmed || loading) return;

        setLoading(true);
        setResult(null);
        try {
            const res = await fetch("/api/councillors/admit", {
                method: "POST",
                headers: { "Content-Type": "application/json" },
                body: JSON.stringify({ code: trimmed }),
            });
            const data = await res.json();
            if (!res.ok) {
                setResult({
                    success: false,
                    message: data.error || "No matching councillor found",
                });
            } else {
                setResult({
                    success: true,
                    alreadyAdmitted: data.alreadyAdmitted,
                    message: data.message || "Admitted successfully",
                    councillor: data.councillor,
                });
                setCode("");
            }
        } catch {
            setResult({
                success: false,
                message: "Network error. Please try again.",
            });
        } finally {
            setLoading(false);
        }
    };

    const startScanner = async () => {
        setScanError("");
        setResult(null);
        try {
            const stream = await navigator.mediaDevices.getUserMedia({
                video: { facingMode: "environment" },
            });
            streamRef.current = stream;
            setScanning(true);

            setTimeout(() => {
                if (videoRef.current) {
                    videoRef.current.srcObject = stream;
                    videoRef.current.play().catch(() => {});
                }
            }, 100);

            const BarcodeDetectorCtor = (window as any).BarcodeDetector;
            if (!BarcodeDetectorCtor) {
                setScanError(
                    "QR camera auto-detect is not supported in this browser. Please enter Ticket No. or Mobile manually."
                );
                return;
            }

            const detector = new BarcodeDetectorCtor({ formats: ["qr_code"] });
            const tick = async () => {
                if (!videoRef.current || !streamRef.current) return;
                if (videoRef.current.readyState === videoRef.current.HAVE_ENOUGH_DATA) {
                    try {
                        const barcodes = await detector.detect(videoRef.current);
                        if (barcodes && barcodes.length > 0 && barcodes[0].rawValue) {
                            const scannedValue = barcodes[0].rawValue;
                            stopScanner();
                            setCode(scannedValue);
                            handleAdmit(scannedValue);
                            return;
                        }
                    } catch {
                        // ignore frame detection errors
                    }
                }
                scanLoopRef.current = requestAnimationFrame(tick);
            };
            scanLoopRef.current = requestAnimationFrame(tick);
        } catch {
            setScanError("Unable to access camera. Please allow camera permission or enter manually.");
            stopScanner();
        }
    };

    const renderTypeBadge = (type?: string) => {
        if (type === "OLD") {
            return (
                <span className="inline-flex items-center px-2.5 py-1 rounded-full text-xs font-bold uppercase bg-amber-100 text-amber-800 border border-amber-300">
                    Old Councillor
                </span>
            );
        }
        if (type === "BOTH") {
            return (
                <span className="inline-flex items-center px-2.5 py-1 rounded-full text-xs font-bold uppercase bg-purple-100 text-purple-800 border border-purple-300">
                    Old &amp; New Councillor
                </span>
            );
        }
        return (
            <span className="inline-flex items-center px-2.5 py-1 rounded-full text-xs font-bold uppercase bg-blue-100 text-blue-800 border border-blue-300">
                New Councillor
            </span>
        );
    };

    return (
        <div className="min-h-screen bg-zinc-50 flex flex-col items-center justify-start py-8 px-4">
            <div className="w-full max-w-md space-y-5">
                {/* Header */}
                <div className="bg-white border border-gray-200 rounded-2xl p-5 shadow-2xs text-center">
                    <div className="w-12 h-12 rounded-2xl bg-black text-white flex items-center justify-center mx-auto mb-3">
                        <UserCheck size={24} />
                    </div>
                    <h1 className="text-xl font-bold text-gray-900">Councillor Check-In</h1>
                    <p className="text-xs text-gray-500 mt-1">
                        Scan QR code or enter Ticket / Mobile number to admit
                    </p>
                </div>

                {/* Camera Scanner */}
                <div className="bg-white border border-gray-200 rounded-2xl p-5 shadow-2xs space-y-4">
                    {!scanning ? (
                        <button
                            type="button"
                            onClick={startScanner}
                            className="w-full flex items-center justify-center gap-2 py-3.5 px-4 rounded-xl bg-black hover:bg-zinc-800 text-white text-sm font-bold transition-colors cursor-pointer"
                        >
                            <Camera size={18} />
                            <span>Scan QR Code</span>
                        </button>
                    ) : (
                        <div className="space-y-3">
                            <div className="relative rounded-xl overflow-hidden bg-black aspect-square">
                                <video
                                    ref={videoRef}
                                    playsInline
                                    muted
                                    className="w-full h-full object-cover"
                                />
                                <button
                                    type="button"
                                    onClick={stopScanner}
                                    className="absolute top-3 right-3 p-2 rounded-full bg-black/70 text-white hover:bg-black cursor-pointer"
                                    title="Close Camera"
                                >
                                    <X size={16} />
                                </button>
                            </div>
                            <p className="text-center text-xs text-gray-500">
                                Point camera at the councillor&apos;s QR code
                            </p>
                        </div>
                    )}

                    {scanError && (
                        <div className="p-3 rounded-xl bg-amber-50 border border-amber-200 text-xs text-amber-800 flex items-start gap-2">
                            <AlertCircle size={15} className="shrink-0 mt-0.5" />
                            <span>{scanError}</span>
                        </div>
                    )}

                    <div className="relative flex items-center py-1">
                        <div className="grow border-t border-gray-200" />
                        <span className="shrink mx-3 text-[11px] font-bold uppercase text-gray-400">
                            OR ENTER MANUALLY
                        </span>
                        <div className="grow border-t border-gray-200" />
                    </div>

                    {/* Manual Input */}
                    <form
                        onSubmit={(e) => {
                            e.preventDefault();
                            handleAdmit(code);
                        }}
                        className="space-y-3"
                    >
                        <div className="relative">
                            <QrCode
                                size={16}
                                className="absolute left-3.5 top-1/2 -translate-y-1/2 text-gray-400"
                            />
                            <input
                                type="text"
                                value={code}
                                onChange={(e) => setCode(e.target.value)}
                                placeholder="Ticket No (e.g. DSC-26-0001) or Mobile"
                                className="w-full border border-gray-200 rounded-xl pl-10 pr-4 py-3 text-sm focus:outline-none focus:border-black"
                            />
                        </div>
                        <button
                            type="submit"
                            disabled={loading || !code.trim()}
                            className="w-full flex items-center justify-center gap-2 py-3 px-4 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-sm font-bold disabled:opacity-50 transition-colors cursor-pointer"
                        >
                            {loading ? (
                                <>
                                    <Loader2 size={16} className="animate-spin" />
                                    <span>Checking...</span>
                                </>
                            ) : (
                                <>
                                    <Search size={16} />
                                    <span>Admit Councillor</span>
                                </>
                            )}
                        </button>
                    </form>
                </div>

                {/* Result Card */}
                {result && (
                    <div
                        className={`rounded-2xl border p-5 shadow-sm space-y-3 ${
                            !result.success
                                ? "bg-red-50 border-red-200"
                                : result.alreadyAdmitted
                                  ? "bg-amber-50 border-amber-200"
                                  : "bg-emerald-50 border-emerald-200"
                        }`}
                    >
                        <div className="flex items-start gap-3">
                            {result.success ? (
                                <CheckCircle2
                                    size={22}
                                    className={
                                        result.alreadyAdmitted
                                            ? "text-amber-600 shrink-0 mt-0.5"
                                            : "text-emerald-600 shrink-0 mt-0.5"
                                    }
                                />
                            ) : (
                                <AlertCircle size={22} className="text-red-600 shrink-0 mt-0.5" />
                            )}
                            <div className="space-y-1">
                                <p
                                    className={`text-sm font-bold ${
                                        !result.success
                                            ? "text-red-900"
                                            : result.alreadyAdmitted
                                              ? "text-amber-900"
                                              : "text-emerald-900"
                                    }`}
                                >
                                    {result.message}
                                </p>
                            </div>
                        </div>

                        {result.councillor && (
                            <div className="bg-white rounded-xl border border-gray-200 p-4 space-y-2.5">
                                <div className="flex items-center justify-between gap-2 flex-wrap">
                                    <h3 className="text-base font-bold text-gray-900">
                                        {result.councillor.name}
                                    </h3>
                                    {renderTypeBadge(result.councillor.councillorType)}
                                </div>

                                <div className="grid grid-cols-1 gap-1.5 text-xs text-gray-600">
                                    <div className="flex items-center gap-2">
                                        <Ticket size={13} className="text-gray-400" />
                                        <span className="font-mono font-semibold text-gray-800">
                                            {result.councillor.ticketNumber}
                                        </span>
                                    </div>
                                    <div className="flex items-center gap-2">
                                        <Phone size={13} className="text-gray-400" />
                                        <span className="font-mono">{result.councillor.mobile}</span>
                                    </div>
                                    <div className="flex items-center gap-2">
                                        <MapPin size={13} className="text-gray-400" />
                                        <span>
                                            {result.councillor.sector} • {result.councillor.unit}
                                        </span>
                                    </div>
                                </div>
                            </div>
                        )}
                    </div>
                )}
            </div>
        </div>
    );
}
