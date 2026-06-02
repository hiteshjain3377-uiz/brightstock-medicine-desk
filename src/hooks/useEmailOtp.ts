import { useCallback, useEffect, useRef, useState } from "react";
import { supabase } from "@/lib/supabase";
import { supabase as edgeClient } from "@/integrations/supabase/client";
import { toast } from "sonner";

export type OtpStatus = "idle" | "sent" | "verified";

export interface SendOtpArgs {
  email: string;
  storeId?: string;
  ownerName?: string;
}

export interface UseEmailOtpOptions {
  /** Default attempts allowed before the verify button locks. Backend may override via attemptsRemaining. */
  defaultAttempts?: number;
  /** Default resend cooldown in seconds when backend doesn't return a value. */
  defaultResendCooldown?: number;
  /** Show toast on cooldown/rate-limit. Default true. */
  toastOnRateLimit?: boolean;
}

export interface UseEmailOtpReturn {
  // Data
  code: string;
  setCode: (v: string) => void;
  status: OtpStatus;
  email: string;

  // Timers
  expirySeconds: number;
  resendCooldown: number;
  expired: boolean;

  // Attempts / lockout
  attemptsRemaining: number;
  lockedOut: boolean;
  errorMessage: string | null;

  // Loading
  isSending: boolean;
  isVerifying: boolean;

  // Actions
  sendOtp: (args: SendOtpArgs) => Promise<boolean>;
  resendOtp: () => Promise<boolean>;
  verifyOtp: () => Promise<{ success: boolean; storeId?: string | null }>;
  reset: () => void;

  // Helpers
  formatMmSs: (s: number) => string;
  /** True when verify button should be disabled. */
  verifyDisabled: boolean;
  /** True when the "Request a new code" CTA should appear instead of verify. */
  needsNewCode: boolean;
}

const DEFAULT_ATTEMPTS = 3;
const DEFAULT_RESEND_COOLDOWN = 60;
const DEFAULT_EXPIRY_FALLBACK_MS = 10 * 60 * 1000;

const formatMmSs = (s: number) => {
  const m = Math.floor(s / 60);
  const sec = s % 60;
  return `${m}:${sec.toString().padStart(2, "0")}`;
};

/**
 * Supabase Functions client throws FunctionsHttpError on non-2xx; `error.context`
 * is the raw Response, so we must parse it to recover the JSON body that contains
 * `reason`, `attemptsRemaining`, etc.
 */
const readErrorPayload = async (error: unknown): Promise<any> => {
  const ctx: any = (error as any)?.context;
  if (!ctx) return null;
  try {
    if (typeof ctx.json === "function") {
      return await ctx.clone().json();
    }
    if (typeof ctx.text === "function") {
      const txt = await ctx.clone().text();
      try { return JSON.parse(txt); } catch { return { error: txt }; }
    }
    if (ctx.body && typeof ctx.body === "object") return ctx.body;
    if (typeof ctx.body === "string") {
      try { return JSON.parse(ctx.body); } catch { return { error: ctx.body }; }
    }
  } catch (e) {
    console.warn("Failed to parse edge error payload:", e);
  }
  return null;
};

  const m = Math.floor(s / 60);
  const sec = s % 60;
  return `${m}:${sec.toString().padStart(2, "0")}`;
};

/**
 * Reusable email-OTP state machine for the `send-store-otp` / `verify-store-otp`
 * edge functions. Handles:
 *  - send / resend with friendly 429 (cooldown / rate_limited) handling
 *  - resend cooldown countdown
 *  - server-driven expiry countdown + auto "Code expired" lock
 *  - attempts remaining + lockout
 *  - reset on success / new send / cancel
 */
export function useEmailOtp(options: UseEmailOtpOptions = {}): UseEmailOtpReturn {
  const {
    defaultAttempts = DEFAULT_ATTEMPTS,
    defaultResendCooldown = DEFAULT_RESEND_COOLDOWN,
    toastOnRateLimit = true,
  } = options;

  const [code, setCode] = useState("");
  const [status, setStatus] = useState<OtpStatus>("idle");
  const [email, setEmail] = useState("");
  const [expirySeconds, setExpirySeconds] = useState(0);
  const [resendCooldown, setResendCooldown] = useState(0);
  const [expired, setExpired] = useState(false);
  const [attemptsRemaining, setAttemptsRemaining] = useState(defaultAttempts);
  const [lockedOut, setLockedOut] = useState(false);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [isSending, setIsSending] = useState(false);
  const [isVerifying, setIsVerifying] = useState(false);

  // Hold last send args so resend can re-use them
  const lastArgsRef = useRef<SendOtpArgs | null>(null);

  // Resend cooldown ticker
  useEffect(() => {
    if (resendCooldown <= 0) return;
    const id = setInterval(() => setResendCooldown((t) => Math.max(0, t - 1)), 1000);
    return () => clearInterval(id);
  }, [resendCooldown]);

  // Expiry ticker
  useEffect(() => {
    if (expirySeconds <= 0) return;
    const id = setInterval(() => {
      setExpirySeconds((t) => {
        if (t <= 1) {
          setExpired(true);
          setErrorMessage("Code expired. Please request a new code.");
          return 0;
        }
        return t - 1;
      });
    }, 1000);
    return () => clearInterval(id);
  }, [expirySeconds]);

  const reset = useCallback(() => {
    setCode("");
    setStatus("idle");
    setEmail("");
    setExpirySeconds(0);
    setResendCooldown(0);
    setExpired(false);
    setAttemptsRemaining(defaultAttempts);
    setLockedOut(false);
    setErrorMessage(null);
    setIsSending(false);
    setIsVerifying(false);
    lastArgsRef.current = null;
  }, [defaultAttempts]);

  const applyFreshSendState = useCallback(
    (expiresAt: string | null | undefined) => {
      const expAt = expiresAt ? new Date(expiresAt).getTime() : Date.now() + DEFAULT_EXPIRY_FALLBACK_MS;
      const secs = Math.max(1, Math.floor((expAt - Date.now()) / 1000));
      setExpirySeconds(secs);
      setExpired(false);
      setAttemptsRemaining(defaultAttempts);
      setErrorMessage(null);
      setLockedOut(false);
      setResendCooldown(defaultResendCooldown);
      setCode("");
    },
    [defaultAttempts, defaultResendCooldown],
  );

  const performSend = useCallback(
    async (args: SendOtpArgs): Promise<boolean> => {
      const normalizedEmail = (args.email || "").trim().toLowerCase();
      if (!normalizedEmail) {
        setErrorMessage("Email is required.");
        return false;
      }

      setIsSending(true);
      setErrorMessage(null);
      try {
        const { data, error } = await edgeClient.functions.invoke("send-store-otp", {
          body: {
            email: normalizedEmail,
            storeId: args.storeId ?? "new-store",
            ownerName: args.ownerName,
          },
        });

        // Edge function returns 429 with a JSON body for rate limits — that surfaces
        // as a FunctionsHttpError where error.context is a Response that must be parsed.
        const payload: any = data ?? (await readErrorPayload(error));
        const reason = payload?.reason as string | undefined;

        if (reason === "cooldown" || reason === "rate_limited") {
          const retry = Number(payload?.retryAfterSeconds) || 30;
          setResendCooldown(retry);
          const friendly =
            reason === "cooldown"
              ? `Please wait ${retry}s before requesting another code.`
              : `Too many requests. Try again in ${Math.ceil(retry / 60)} minute(s).`;
          setErrorMessage(payload?.error || friendly);
          if (toastOnRateLimit) {
            toast.error("Slow down", { description: payload?.error || friendly });
          }
          return false;
        }

        if (error) throw error;

        setEmail(normalizedEmail);
        applyFreshSendState(payload?.expiresAt ?? null);
        setStatus("sent");
        lastArgsRef.current = { ...args, email: normalizedEmail };
        return true;
      } catch (err) {
        console.error("send-store-otp error:", err);
        setErrorMessage("Failed to send verification code. Please try again.");
        return false;
      } finally {
        setIsSending(false);
      }
    },
    [applyFreshSendState, toastOnRateLimit],
  );


  const sendOtp = useCallback(
    async (args: SendOtpArgs) => {
      return performSend(args);
    },
    [performSend],
  );

  const resendOtp = useCallback(async () => {
    if (!lastArgsRef.current) return false;
    if (resendCooldown > 0) {
      const msg = `Please wait ${resendCooldown}s before requesting another code.`;
      setErrorMessage(msg);
      if (toastOnRateLimit) toast.error("Slow down", { description: msg });
      return false;
    }
    return performSend(lastArgsRef.current);
  }, [performSend, resendCooldown, toastOnRateLimit]);

  const verifyOtp = useCallback(async (): Promise<{ success: boolean; storeId?: string | null }> => {
    if (lockedOut) {
      setErrorMessage("Please request a new code.");
      return { success: false };
    }
    if (expired) {
      setErrorMessage("Code expired. Please request a new code.");
      return { success: false };
    }
    if (code.length !== 6) {
      setErrorMessage("Please enter all 6 digits.");
      return { success: false };
    }

    setIsVerifying(true);
    setErrorMessage(null);
    try {
      const { data, error } = await edgeClient.functions.invoke("verify-store-otp", {
        body: { email, otp: code.trim() },
      });

      // verify endpoint returns 400 with JSON body for invalid codes — also on error.context
      const payload: any = data ?? (await readErrorPayload(error));

      if (payload?.success) {
        setStatus("verified");
        setExpirySeconds(0);
        setErrorMessage(null);
        return { success: true, storeId: payload?.store ?? null };
      }

      const reason = payload?.reason as string | undefined;
      const remaining =
        typeof payload?.attemptsRemaining === "number" ? payload.attemptsRemaining : null;

      if (reason === "expired") {
        setErrorMessage("Code expired. Please request a new code.");
        setExpired(true);
        setExpirySeconds(0);
        setLockedOut(true);
      } else if (reason === "too_many_attempts") {
        setErrorMessage("Too many attempts. Please request a new code.");
        setLockedOut(true);
        setAttemptsRemaining(0);
      } else if (reason === "not_found") {
        setErrorMessage("No active code. Please request a new code.");
        setLockedOut(true);
      } else {
        setErrorMessage(payload?.error || "Incorrect code. Please try again.");
        if (remaining !== null) {
          setAttemptsRemaining(remaining);
          if (remaining <= 0) setLockedOut(true);
        }
      }
      setCode("");
      return { success: false };
    } catch (err) {
      console.error("verify-store-otp error:", err);
      setErrorMessage("Failed to verify code. Please try again.");
      return { success: false };
    } finally {
      setIsVerifying(false);
    }
  }, [code, email, expired, lockedOut]);

  const verifyDisabled =
    isVerifying || code.length !== 6 || expired || lockedOut;
  const needsNewCode = lockedOut || expired;

  return {
    code,
    setCode,
    status,
    email,
    expirySeconds,
    resendCooldown,
    expired,
    attemptsRemaining,
    lockedOut,
    errorMessage,
    isSending,
    isVerifying,
    sendOtp,
    resendOtp,
    verifyOtp,
    reset,
    formatMmSs,
    verifyDisabled,
    needsNewCode,
  };
}
