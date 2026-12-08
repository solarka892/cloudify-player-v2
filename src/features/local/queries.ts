import { useQuery } from "@tanstack/react-query";
import { localFiles, localFilesSummary } from "@/api/localFiles";

export const LOCAL_KEY = ["local-files"] as const;
/** What the own files take; refreshed with the list. */
export const LOCAL_SUMMARY_KEY = ["local-files", "summary"] as const;

/** Every own file, newest first. */
export function useLocalFiles() {
  return useQuery({
    queryKey: LOCAL_KEY,
    queryFn: localFiles,
    staleTime: Number.POSITIVE_INFINITY,
  });
}

export function useLocalSummary() {
  return useQuery({ queryKey: LOCAL_SUMMARY_KEY, queryFn: localFilesSummary, staleTime: 0 });
}
