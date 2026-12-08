"use client";

import { useCallback, useEffect, useState } from "react";
import { API_BASE_URL, fetchHealth, type HealthData } from "@/lib/api";

type ConnectionState = "loading" | "connected" | "error";

export function BackendStatus() {
  const [state, setState] = useState<ConnectionState>("loading");
  const [health, setHealth] = useState<HealthData | null>(null);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);

  const handleHealthSuccess = useCallback((data?: HealthData) => {
    setHealth(data ?? null);
    setErrorMessage(null);
    setState("connected");
  }, []);

  const handleHealthError = useCallback((err: unknown) => {
    setHealth(null);
    setErrorMessage(
      err instanceof Error ? err.message : "Unable to reach backend"
    );
    setState("error");
  }, []);

  useEffect(() => {
    let active = true;

    fetchHealth()
      .then((response) => {
        if (active) handleHealthSuccess(response.data);
      })
      .catch((err) => {
        if (active) handleHealthError(err);
      });

    return () => {
      active = false;
    };
  }, [handleHealthSuccess, handleHealthError]);

  function handleRefresh() {
    setState("loading");
    setErrorMessage(null);
    fetchHealth()
      .then((response) => handleHealthSuccess(response.data))
      .catch(handleHealthError);
  }

  return (
    <section className="w-full rounded-xl border border-black/[.08] bg-zinc-50/70 p-4 text-left dark:border-white/[.145] dark:bg-zinc-900/50">
      <div className="flex items-center justify-between gap-4">
        <div className="flex items-center gap-2.5">
          <span
            className={`inline-block h-2.5 w-2.5 rounded-full ${
              state === "connected"
                ? "bg-emerald-500"
                : state === "loading"
                ? "bg-amber-400"
                : "bg-red-500"
            }`}
          />
          <span className="text-sm font-medium text-zinc-900 dark:text-zinc-100">
            Backend API:{" "}
            {state === "connected"
              ? "Connected"
              : state === "loading"
              ? "Checking..."
              : "Disconnected"}
          </span>
        </div>
        <button
          type="button"
          onClick={handleRefresh}
          disabled={state === "loading"}
          className="rounded-md border border-black/[.1] px-2.5 py-1 text-xs font-medium text-zinc-700 transition-colors hover:bg-black/[.04] disabled:opacity-50 dark:border-white/[.16] dark:text-zinc-300 dark:hover:bg-white/[.06]"
        >
          Refresh
        </button>
      </div>

      <p className="mt-1.5 text-xs text-zinc-500 dark:text-zinc-400">
        Endpoint: <code>{API_BASE_URL}/api/v1/health</code>
      </p>

      {state === "connected" && health && (
        <div className="mt-3 grid grid-cols-2 gap-2 text-xs text-zinc-600 dark:text-zinc-300 sm:grid-cols-3">
          <div>
            <span className="text-zinc-400">Status:</span> {health.status}
          </div>
          <div>
            <span className="text-zinc-400">DB:</span> {health.database.status}
          </div>
          <div>
            <span className="text-zinc-400">Uptime:</span>{" "}
            {health.uptimeSeconds}s
          </div>
        </div>
      )}

      {state === "error" && errorMessage && (
        <p className="mt-2 text-xs text-red-600 dark:text-red-400">
          {errorMessage}
        </p>
      )}
    </section>
  );
}
