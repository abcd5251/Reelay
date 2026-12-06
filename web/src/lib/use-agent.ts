"use client";

import { useEffect, useState } from "react";
import { agentApi, type LedgerEntry, type Status } from "./agent";

/** Polls the agent's public status and ledger. `error` is set while the agent is unreachable. */
export function useAgent(intervalMs = 5000, ledgerLimit = 100) {
  const [status, setStatus] = useState<Status | null>(null);
  const [ledger, setLedger] = useState<LedgerEntry[]>([]);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    let alive = true;
    const load = async () => {
      try {
        const [s, l] = await Promise.all([agentApi.status(), agentApi.ledger(ledgerLimit)]);
        if (!alive) return;
        setStatus(s);
        setLedger(l);
        setError(null);
      } catch (e) {
        if (alive) setError((e as Error).message);
      }
    };
    void load();
    const id = setInterval(load, intervalMs);
    return () => {
      alive = false;
      clearInterval(id);
    };
  }, [intervalMs, ledgerLimit]);

  return { status, ledger, error };
}
