import { useId, useState, type InputHTMLAttributes, type ReactNode } from "react";
import { useTranslation } from "react-i18next";
import { Icon } from "./Icon";

type PasswordInputProps = Omit<InputHTMLAttributes<HTMLInputElement>, "type"> & {
  label: string;
  error?: string;
  hint?: ReactNode;
};

export function PasswordInput({ label, error, hint, className = "", ...rest }: PasswordInputProps) {
  const { t } = useTranslation();
  const [visible, setVisible] = useState(false);
  const inputId = useId();
  const messageId = useId();
  const message = error ?? hint;

  return (
    <div className="space-y-1">
      <label htmlFor={inputId} className="block text-sm font-medium text-ink">
        {label}
      </label>

      <div className="relative">
        <input
          id={inputId}
          type={visible ? "text" : "password"}
          aria-invalid={error ? true : undefined}
          aria-describedby={message ? messageId : undefined}
          className={[
            "h-12 w-full rounded-field border bg-surface ps-4 pe-12 text-ink placeholder:text-muted transition-colors",
            "focus:outline-none focus-visible:ring-2 focus-visible:ring-focus",
            error ? "border-danger" : "border-line hover:border-muted/40",
            className,
          ].join(" ")}
          {...rest}
        />
        <button
          type="button"
          onClick={() => setVisible((v) => !v)}
          aria-controls={inputId}
          className="absolute end-1.5 top-1/2 flex h-9 w-9 -translate-y-1/2 pointer-coarse:end-0.5 pointer-coarse:h-11 pointer-coarse:w-11 items-center justify-center rounded-field text-muted hover:text-ink focus:outline-none focus-visible:ring-2 focus-visible:ring-focus"
        >
          <Icon
            name={visible ? "eyeOff" : "eye"}
            label={visible ? t("auth.hidePassword") : t("auth.showPassword")}
          />
        </button>
      </div>

      {message && (
        <div id={messageId} className={`text-sm ${error ? "text-danger" : "text-muted"}`}>
          {message}
        </div>
      )}
    </div>
  );
}
