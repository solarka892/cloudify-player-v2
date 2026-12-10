import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { isMobileApp } from "@/api/app";
import { forgetMirror } from "@/api/mirror";
import {
  session,
  signInSilently,
  signInWays,
  signInWithBrowser,
  signInWithToken,
  signInWithWindow,
  signOut,
} from "@/api/session";
import type { Me, SessionState } from "@/api/types";
import { sendUnlikesNow } from "@/features/library/likes";
import { forgetResume } from "@/features/player/resumeKeeper";
import { usePlayer } from "@/features/player/store";
import { sendPlaylistEditsNow } from "@/features/playlists/trackEdits";
import { useConnection, useProblems } from "@/features/problems/store";
import { askAgain } from "@/features/problems/watch";
import { useGuest } from "@/features/session/guest";
import { sendCommentDeletesNow } from "@/features/track/commentEdits";
import { tr } from "@/i18n";

export const sessionKey = ["session"] as const;

/**
 * Who is signed in. On a phone a key SoundCloud stopped taking is first renewed
 * out of sight from SoundCloud's own page, which remembers the account; only if
 * that fails does the window ask the person to sign in again.
 */
async function sessionOrRenewed(): Promise<SessionState> {
  const state = await session();
  if (state.state !== "expired" || !isMobileApp()) return state;
  const me = await signInSilently().catch(() => null);
  return me ? { state: "signed-in", me } : state;
}

/** Who is signed in. Asked once; sign-in and sign-out write the answer themselves. */
export function useSession() {
  return useQuery({
    queryKey: sessionKey,
    queryFn: sessionOrRenewed,
    staleTime: Number.POSITIVE_INFINITY,
    retry: false,
  });
}

function useSignedIn() {
  const client = useQueryClient();
  return (me: Me | null) => {
    if (!me) return;
    useGuest.getState().set(false);
    const before = client.getQueryData<SessionState>(sessionKey);
    const again = before?.state === "signed-in" && before.me.user.id === me.user.id;
    useConnection.getState().renewed();
    useProblems.getState().resolve("session");
    if (again) {
      // The same person back after the sign-in expired: everything stays, and what
      // could not load without it is asked for again.
      askAgain(client);
    } else {
      // A new account must not see the previous one's cached library, nor play its queue.
      if (before?.state === "signed-in") {
        usePlayer.getState().stop();
        forgetResume();
      }
      client.removeQueries({ predicate: (query) => query.queryKey[0] !== sessionKey[0] });
    }
    const signedIn: SessionState = { state: "signed-in", me };
    client.setQueryData(sessionKey, signedIn);
  };
}

export function useSignInWithWindow() {
  const signedIn = useSignedIn();
  return useMutation({
    // The window's title is the one word Rust shows: it goes in the interface's language.
    mutationFn: () => signInWithWindow(tr().session.window.title),
    onSuccess: signedIn,
  });
}

export function useSignInWithToken() {
  const signedIn = useSignedIn();
  return useMutation({ mutationFn: signInWithToken, onSuccess: signedIn });
}

/**
 * The browsers here and what each can do for sign-in. Asked only once the
 * person opens that way in: on recent macOS even looking at another app's
 * folder can make the system ask about it.
 */
export function useSignInWays(enabled: boolean) {
  return useQuery({
    queryKey: ["sign-in-ways"],
    queryFn: signInWays,
    enabled,
    staleTime: 0,
    retry: false,
  });
}

export function useSignInWithBrowser() {
  const signedIn = useSignedIn();
  return useMutation({ mutationFn: signInWithBrowser, onSuccess: signedIn });
}

export function useSignOut() {
  const client = useQueryClient();
  return useMutation({
    // A like taken off a moment ago is still this account's to send, and so is a
    // playlist's change or a comment deleted.
    mutationFn: async () => {
      await Promise.all([sendUnlikesNow(client), sendPlaylistEditsNow(), sendCommentDeletesNow()]);
      await signOut();
      // The library kept for offline was this account's; the next one starts clean.
      await forgetMirror().catch(() => 0);
    },
    onSuccess: () => {
      useGuest.getState().set(false);
      usePlayer.getState().stop();
      forgetResume();
      // What went wrong for this account is not the next one's news.
      useProblems.setState({ list: [], open: false, focus: null });
      useConnection.getState().renewed();
      client.removeQueries({ predicate: (query) => query.queryKey[0] !== sessionKey[0] });
      const signedOut: SessionState = { state: "signed-out" };
      client.setQueryData(sessionKey, signedOut);
    },
  });
}
