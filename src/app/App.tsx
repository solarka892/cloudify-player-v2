import { Shell } from "@/app/Shell";
import { guestMe, useGuest } from "@/features/session/guest";
import { SignIn, Stage } from "@/features/session/SignIn";
import { Unreachable } from "@/features/session/Unreachable";
import { useSession } from "@/features/session/useSession";
import { useT } from "@/i18n";

/** Signed in → the app; signed out or expired → sign-in; SoundCloud unreachable → says so. */
export function App() {
  const session = useSession();
  const guest = useGuest((s) => s.on);
  const t = useT();

  if (session.isPending) return <Stage>{null}</Stage>;
  if (session.isError) {
    return <Unreachable error={session.error} onRetry={() => void session.refetch()} />;
  }
  const state = session.data;
  if (state.state === "signed-in") return <Shell me={state.me} />;
  // «Войти без аккаунта»: the app with what needs no SoundCloud account.
  if (guest && state.state !== "offline") return <Shell me={guestMe(t.session.guest.name)} guest />;
  // No network, but someone was signed in: the app opens with what is saved on this computer.
  if (state.state === "offline") return <Shell me={state.me} offline={state.error} />;
  return <SignIn expired={state.state === "expired"} />;
}
