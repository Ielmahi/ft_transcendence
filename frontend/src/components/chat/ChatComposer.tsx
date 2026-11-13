import { useId, useLayoutEffect, useRef, type FormEvent, type KeyboardEvent } from "react";
import { useTranslation } from "react-i18next";
import { MESSAGE_MAX } from "../../lib/api/chat";
import { Button } from "../ui/Button";
import { Icon } from "../ui/Icon";

type ChatComposerProps = {
  value: string;
  onChange: (value: string) => void;
  onSend: () => void;
  placeholder: string;
  quickReplies: string[];
};

const MAX_HEIGHT_PX = 160;

export function ChatComposer({ value, onChange, onSend, placeholder, quickReplies }: ChatComposerProps) {
  const { t } = useTranslation();
  const inputId = useId();
  const hintId = useId();
  const ref = useRef<HTMLTextAreaElement>(null);

  useLayoutEffect(() => {
    const box = ref.current;
    if (!box) return;
    box.style.height = "auto";
    box.style.height = `${Math.min(box.scrollHeight, MAX_HEIGHT_PX)}px`;
  }, [value]);

  function onSubmit(event: FormEvent) {
    event.preventDefault();
    onSend();
  }

  function onKeyDown(event: KeyboardEvent<HTMLTextAreaElement>) {
    if (event.key === "Enter" && !event.shiftKey && !event.nativeEvent.isComposing) {
      event.preventDefault();
      onSend();
    }
  }

  function pick(reply: string) {
    onChange(reply);
    ref.current?.focus();
  }

  const nearLimit = value.length > MESSAGE_MAX - 200;

  return (
    <div className="border-t border-line bg-surface">
      {value === "" && quickReplies.length > 0 && (
        <ul
          aria-label={t("chat.quickLabel")}
          className="flex gap-2 overflow-x-auto px-3 pt-3 [scrollbar-width:none] sm:px-4"
        >
          {quickReplies.map((reply) => (
            <li key={reply} className="shrink-0">
              <button
                type="button"
                onClick={() => pick(reply)}
                className="whitespace-nowrap rounded-full border border-line bg-surface px-3 py-1.5 text-sm text-ink transition-colors hover:border-muted/40 hover:bg-sand focus:outline-none focus-visible:ring-2 focus-visible:ring-focus"
              >
                {reply}
              </button>
            </li>
          ))}
        </ul>
      )}

      <form onSubmit={onSubmit} className="flex items-end gap-2 p-3 sm:px-4">
        <label htmlFor={inputId} className="sr-only">
          {placeholder}
        </label>
        <textarea
          ref={ref}
          id={inputId}
          rows={1}
          dir="auto"
          maxLength={MESSAGE_MAX}
          value={value}
          onChange={(e) => onChange(e.target.value)}
          onKeyDown={onKeyDown}
          placeholder={placeholder}
          aria-describedby={hintId}
          enterKeyHint="send"
          className="min-h-11 flex-1 resize-none rounded-field border border-line bg-ground px-3.5 py-2.5 text-[0.9375rem] leading-normal text-ink placeholder:text-muted transition-colors hover:border-muted/40 focus:outline-none focus-visible:ring-2 focus-visible:ring-focus"
        />
        <Button type="submit" disabled={!value.trim()} aria-label={t("chat.send")} className="w-11 shrink-0 px-0!">
          <Icon name="send" className="h-5 w-5" />
        </Button>
      </form>

      <div className="flex items-center justify-between gap-3 px-4 pb-2 text-xs text-muted">
        <p id={hintId} className="sr-only sm:not-sr-only">
          {t("chat.hint")}
        </p>
        {nearLimit && (
          <p className="ms-auto tabular-nums">
            {value.length}/{MESSAGE_MAX}
          </p>
        )}
      </div>
    </div>
  );
}
