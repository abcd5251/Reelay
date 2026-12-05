"use client";

import { useCallback, useEffect, useState } from "react";
import { randomHex } from "./hex";
import type { AgentState, Receipt } from "./types";

const KEY = "reelay.demo.v1";
const STARTING_BALANCE = 25;
const DEFAULT_DAILY_LIMIT = 2;

interface Persisted {
  activeId: string;
  agents: Record<string, AgentState>;
}

const today = () => new Date().toISOString().slice(0, 10);

export function newAgent(label: string): AgentState {
  return {
    agentId: "agent:" + randomHex(4).slice(2),
    wallet: randomHex(20),
    label,
    balance: STARTING_BALANCE,
    freeClipUsed: false,
    dailyLimit: DEFAULT_DAILY_LIMIT,
    spentToday: 0,
    day: today(),
    receipts: [],
  };
}

/** Daily limits reset at UTC midnight. */
function rollDay(a: AgentState): AgentState {
  const d = today();
  return a.day === d ? a : { ...a, day: d, spentToday: 0 };
}

function load(): Persisted {
  try {
    const raw = localStorage.getItem(KEY);
    if (raw) {
      const p = JSON.parse(raw) as Persisted;
      if (p.agents[p.activeId]) {
        for (const id of Object.keys(p.agents)) p.agents[id] = rollDay(p.agents[id]);
        return p;
      }
    }
  } catch {
    /* corrupted storage: start fresh */
  }
  const a = newAgent("research-bot");
  return { activeId: a.agentId, agents: { [a.agentId]: a } };
}

export function useAgents() {
  const [state, setState] = useState<Persisted | null>(null);

  useEffect(() => {
    // localStorage only exists in the browser, so state is hydrated after mount.
    // eslint-disable-next-line react-hooks/set-state-in-effect
    setState(load());
  }, []);

  useEffect(() => {
    if (state) localStorage.setItem(KEY, JSON.stringify(state));
  }, [state]);

  const update = useCallback((id: string, fn: (a: AgentState) => AgentState) => {
    setState((s) => (s && s.agents[id] ? { ...s, agents: { ...s.agents, [id]: fn(rollDay(s.agents[id])) } } : s));
  }, []);

  const applyReceipt = useCallback(
    (r: Receipt) =>
      update(r.agentId, (a) => {
        const charged = r.status === "released" ? r.amount : 0;
        return {
          ...a,
          balance: Math.round((a.balance - charged) * 1e4) / 1e4,
          spentToday: Math.round((a.spentToday + charged) * 1e4) / 1e4,
          freeClipUsed: a.freeClipUsed || r.status === "free",
          receipts: [r, ...a.receipts].slice(0, 50),
        };
      }),
    [update],
  );

  const addAgent = useCallback((label: string) => {
    const a = newAgent(label);
    setState((s) => (s ? { activeId: a.agentId, agents: { ...s.agents, [a.agentId]: a } } : s));
  }, []);

  const select = useCallback((id: string) => {
    setState((s) => (s ? { ...s, activeId: id } : s));
  }, []);

  const reset = useCallback(() => {
    localStorage.removeItem(KEY);
    setState(load());
  }, []);

  return {
    ready: state !== null,
    agent: state ? state.agents[state.activeId] : null,
    agents: state ? Object.values(state.agents) : [],
    update,
    applyReceipt,
    addAgent,
    select,
    reset,
  };
}
