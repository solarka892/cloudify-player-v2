import { ApiError } from "@/api/invoke";
import { tr } from "@/i18n";

/** What went wrong, in plain words — never a status code. */
export function describeError(error: unknown): string {
  const { kind, message } = ApiError.from(error);
  return kind === "app" ? message : tr().ui.errors[kind];
}
