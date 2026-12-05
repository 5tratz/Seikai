import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useMemo } from "react";

import { listPinned, pinAchievement, unpinAchievement } from "../services/app";
import { pushToast } from "../stores/toasts";

/** Pin state for one game, shared by the game page and the explorer. */
export function usePinToggle(appid: number) {
  const queryClient = useQueryClient();

  const pinned = useQuery({ queryKey: ["pinned"], queryFn: listPinned });

  const pinnedSet = useMemo(
    () =>
      new Set(
        (pinned.data ?? [])
          .filter((item) => item.appid === appid)
          .map((item) => item.apiName),
      ),
    [pinned.data, appid],
  );

  const toggle = useMutation({
    mutationFn: async (apiName: string) => {
      if (pinnedSet.has(apiName)) {
        await unpinAchievement(appid, apiName);
      } else {
        await pinAchievement(appid, apiName);
      }
    },
    onSuccess: async (_data, apiName) => {
      await queryClient.invalidateQueries({ queryKey: ["pinned"] });
      pushToast({
        tone: "success",
        title: pinnedSet.has(apiName) ? "Achievement unpinned" : "Achievement pinned",
      });
    },
  });

  return { pinnedSet, toggle };
}
