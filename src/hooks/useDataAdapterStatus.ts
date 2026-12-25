import { useEffect, useState } from "react";
import {
  getDataAdapterStatus,
  subscribeDataAdapterStatus,
  type DataAdapterStatus,
} from "@/lib/data/postRepository";

/**
 * React hook returning live Supabase connection status.
 */
export function useDataAdapterStatus(): DataAdapterStatus {
  const [status, setStatus] = useState<DataAdapterStatus>(() =>
    getDataAdapterStatus()
  );

  useEffect(() => {
    return subscribeDataAdapterStatus(setStatus);
  }, []);

  return status;
}
