import { useQuery } from "@tanstack/react-query";

import { getAccount } from "../services/steam";
import type { AccountStatus } from "../types/steam";

export const ACCOUNT_KEY = ["account"] as const;

export function useAccount() {
  return useQuery<AccountStatus>({
    queryKey: ACCOUNT_KEY,
    queryFn: getAccount,
    staleTime: 60_000,
  });
}
