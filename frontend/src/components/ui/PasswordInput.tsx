import { useId, useState, type InputHTMLAttributes, type ReactNode } from "react";
import { useTranslation } from "react-i18next";
import { Icon } from "./Icon";

/* A password field with a show/hide button. Seeing what you typed prevents
   typos far better than a "confirm password" field, which is why most
   products dropped the second field for this button. */

type PasswordInputProps = Omit<InputHTMLAttributes<HTMLInputElement>, "type"> & {
  label: string;
  error?: string;
  /* Shown under the field when there is no error. Can be live content, like
     the password rule turning green on /register. */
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
      {/* htmlFor, not a wrapping <label>: the label must point at the input
          only, not at the button next to it. */}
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
            "h-11 w-full rounded-field border bg-surface ps-3 pe-11",
            "focus:outline-none focus-visible:ring-2 focus-visible:ring-brand-500",
            error ? "border-danger" : "border-line",
            className,
          ].join(" ")}
          {...rest}
        />
        <button
          type="button"
          onClick={() => setVisible((v) => !v)}
          aria-controls={inputId}
          className="absolute end-1 top-1/2 flex h-9 w-9 -translate-y-1/2 items-center justify-center rounded-field text-muted hover:text-ink focus:outline-none focus-visible:ring-2 focus-visible:ring-brand-500"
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
