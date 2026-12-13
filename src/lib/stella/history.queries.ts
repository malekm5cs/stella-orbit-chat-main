import { queryOptions } from "@tanstack/react-query";

import { getAccountProfile, getThread, getThreads } from "./history.functions";

export const THREADS_QUERY_KEY = ["stella", "threads"] as const;
export const ACCOUNT_QUERY_KEY = ["stella", "account"] as const;

export const threadsQueryOptions = () =>
  queryOptions({ queryKey: THREADS_QUERY_KEY, queryFn: () => getThreads() });

export const accountQueryOptions = () =>
  queryOptions({ queryKey: ACCOUNT_QUERY_KEY, queryFn: () => getAccountProfile() });

export const threadQueryOptions = (threadId: string) =>
  queryOptions({
    queryKey: ["stella", "thread", threadId],
    queryFn: () => getThread({ data: { threadId } }),
  });
