import { useEffect } from "react";
import { useAllFollowings, useAllLikes } from "@/features/library/queries";
import { useNames } from "@/features/names/store";

/**
 * The artists the library knows — whose tracks you liked, whom you follow —
 * so a re-upload's «Bаста» is spelled «Баста» and not guessed. Mounted once
 * by the shell.
 */
export function useLearnArtists() {
  const likes = useAllLikes();
  const followings = useAllFollowings();
  useEffect(() => {
    const names: string[] = [];
    for (const like of likes.items) if (like.track.user) names.push(like.track.user.username);
    for (const user of followings.items) names.push(user.username);
    useNames.getState().learnArtists(names);
  }, [likes.items, followings.items]);
}
