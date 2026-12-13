import { ApiError, isRetryable } from "@/api/invoke";
import { Stage } from "@/features/session/SignIn";
import { useT } from "@/i18n";
import { describeError } from "@/ui/errors";

/** Signed in, but SoundCloud cannot be asked right now. The sign-in stays; only the answer is missing. */
export function Unreachable({ error, onRetry }: { error: unknown; onRetry: () => void }) {
  const t = useT();
  const words = t.session.unreachable;
  const offline = ApiError.from(error).kind === "network";
  return (
    <Stage dark={offline}>
      <h1 className="whitespace-nowrap font-display font-extrabold text-[length:min(132px,15cqi)] leading-[0.92] tracking-[-0.055em] [text-shadow:0_10px_50px_var(--color-haze)]">
        {offline ? words.offline : words.busy}
      </h1>
      <p className="mt-[18px] max-w-[46ch] text-[17px] text-tint/80 leading-[1.45] [text-shadow:0_2px_16px_var(--color-haze)]">
        {words.kept(describeError(error))}
      </p>
      {isRetryable(error) && (
        <button
          type="button"
          onClick={onRetry}
          className="mt-[26px] h-[var(--round)] w-fit rounded-full bg-pill px-[26px] font-extrabold text-[16px] text-ink transition-transform duration-150 hover:scale-[1.03] active:scale-[0.97]"
        >
          {words.retry}
        </button>
      )}
    </Stage>
  );
}
