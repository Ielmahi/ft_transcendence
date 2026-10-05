import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useRef,
  useState,
  type ReactNode,
} from "react";
import { useTranslation } from "react-i18next";
import { Icon, type IconName } from "./Icon";

/* Short feedback after an action ("Booking sent"). Any component can raise
   one with useToast(); a single provider near the root renders them all. */

type Variant = "success" | "error" | "info";

type ToastItem = {
  id: number;
  message: string;
  variant: Variant;
};

type ShowToast = (message: string, variant?: Variant) => void;

const DURATION_MS = 4000;

const ToastContext = createContext<ShowToast | null>(null);

export function useToast(): ShowToast {
  const show = useContext(ToastContext);
  if (!show) throw new Error("useToast must be used inside <ToastProvider>");
  return show;
}

const icons: Record<Variant, IconName> = {
  success: "check",
  error: "close",
  info: "bell",
};

const iconColours: Record<Variant, string> = {
  success: "text-ok",
  error: "text-danger",
  info: "text-brand-600",
};

export function ToastProvider({ children }: { children: ReactNode }) {
  const [toasts, setToasts] = useState<ToastItem[]>([]);
  const nextId = useRef(0);

  const dismiss = useCallback((id: number) => {
    setToasts((list) => list.filter((toast) => toast.id !== id));
  }, []);

  const show = useCallback<ShowToast>((message, variant = "info") => {
    nextId.current += 1;
    const id = nextId.current;
    setToasts((list) => [...list, { id, message, variant }]);
  }, []);

  return (
    <ToastContext.Provider value={show}>
      {children}

      {/* end-4 is a logical position: bottom-right in French, bottom-left in Arabic. */}
      <div className="pointer-events-none fixed bottom-4 end-4 z-50 flex w-[calc(100%-2rem)] max-w-sm flex-col gap-2">
        {toasts.map((toast) => (
          <ToastView key={toast.id} toast={toast} onDismiss={dismiss} />
        ))}
      </div>
    </ToastContext.Provider>
  );
}

function ToastView({ toast, onDismiss }: { toast: ToastItem; onDismiss: (id: number) => void }) {
  const { t } = useTranslation();

  /* Each toast owns its timer, and clears it if it is closed early. */
  useEffect(() => {
    const timer = setTimeout(() => onDismiss(toast.id), DURATION_MS);
    return () => clearTimeout(timer);
  }, [toast.id, onDismiss]);

  return (
    /* role="alert" interrupts the screen reader, so it is kept for errors;
       anything else is a polite "status". */
    <div
      role={toast.variant === "error" ? "alert" : "status"}
      className="pointer-events-auto flex items-start gap-3 rounded-card border border-line bg-surface p-4 shadow-lg"
    >
      <Icon name={icons[toast.variant]} className={`mt-0.5 h-5 w-5 ${iconColours[toast.variant]}`} />
      <p className="flex-1 text-sm">{toast.message}</p>
      <button
        type="button"
        onClick={() => onDismiss(toast.id)}
        className="rounded-field text-muted hover:text-ink focus:outline-none focus-visible:ring-2 focus-visible:ring-brand-500"
      >
        <Icon name="close" className="h-4 w-4" label={t("common.close")} />
      </button>
    </div>
  );
}
