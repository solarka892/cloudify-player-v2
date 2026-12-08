import { useMutation, useQueryClient } from "@tanstack/react-query";
import { useMemo, useState } from "react";
import { followUser, unfollowUser } from "@/api/social";
import type { User } from "@/api/types";
import { useAllFollowings } from "@/features/library/queries";
import { usePlayer } from "@/features/player/store";
import { actionFailed } from "@/features/problems/watch";
import { actionWords } from "@/features/problems/words";
import { tr } from "@/i18n";

/**
 * Following someone from their page. The button answers at once; if SoundCloud
 * does not take it, it goes back and «Что не так» says why.
 */
export function useFollow(user: User) {
  const client = useQueryClient();
  const followings = useAllFollowings();
  const known = useMemo(
    () => followings.items.some((other) => other.id === user.id),
    [followings.items, user.id],
  );
  const [pressed, setPressed] = useState<boolean | null>(null);
  const following = pressed ?? known;

  const change = useMutation({
    mutationFn: (on: boolean) => (on ? followUser(user.id) : unfollowUser(user.id)),
    onMutate: (on) => setPressed(on),
    onSuccess: (_, on) => {
      const words = on ? tr().social.follow : tr().social.unfollow;
      usePlayer.getState().say(words.done(user.username));
      void client.invalidateQueries({ queryKey: ["library", "followings"] });
    },
    onError: (error, on) => {
      setPressed(!on);
      const words = on ? tr().social.follow : tr().social.unfollow;
      actionFailed(
        `follow:${user.id}`,
        actionWords(words.failed, words.what(user.username), error),
        error,
      );
    },
  });

  return { following, busy: change.isPending, toggle: () => change.mutate(!following) };
}
