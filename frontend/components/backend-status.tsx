"use client";

import { useCallback, useEffect, useState } from "react";
import { RefreshCw } from "lucide-react";
import { API_BASE_URL, fetchHealth, type HealthData } from "@/lib/api";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import {
  Card,
  CardAction,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";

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
    <Card>
      <CardHeader>
        <CardTitle className="text-base font-medium">API connectivity</CardTitle>
        <CardDescription className="truncate font-mono text-xs">
          {API_BASE_URL}/api/v1/health
        </CardDescription>
        <CardAction>
          <Button
            type="button"
            variant="outline"
            size="sm"
            onClick={handleRefresh}
            disabled={state === "loading"}
          >
            <RefreshCw data-icon="inline-start" />
            Refresh
          </Button>
        </CardAction>
      </CardHeader>

      <CardContent className="flex flex-col gap-3">
        <div className="flex items-center justify-between">
          <span className="text-sm text-muted-foreground">Status</span>
          {state === "connected" ? (
            <Badge
              variant="outline"
              className="border-status-success-border bg-status-success-bg text-status-success-fg"
            >
              Connected
            </Badge>
          ) : state === "loading" ? (
            <Badge
              variant="outline"
              className="border-status-warning-border bg-status-warning-bg text-status-warning-fg"
            >
              Checking
            </Badge>
          ) : (
            <Badge
              variant="outline"
              className="border-status-danger-border bg-status-danger-bg text-status-danger-fg"
            >
              Disconnected
            </Badge>
          )}
        </div>

        {state === "connected" && health && (
          <div className="grid grid-cols-2 gap-3 border-t border-border pt-3 text-xs sm:grid-cols-3">
            <div className="flex flex-col gap-0.5">
              <span className="text-muted-foreground">Service</span>
              <span className="font-medium text-foreground">{health.status}</span>
            </div>
            <div className="flex flex-col gap-0.5">
              <span className="text-muted-foreground">Database</span>
              <span className="font-medium text-foreground">
                {health.database.status}
              </span>
            </div>
            <div className="flex flex-col gap-0.5">
              <span className="text-muted-foreground">Uptime</span>
              <span className="font-mono tabular-nums font-medium text-foreground">
                {health.uptimeSeconds}s
              </span>
            </div>
          </div>
        )}

        {state === "error" && errorMessage && (
          <p className="text-xs text-destructive">{errorMessage}</p>
        )}
      </CardContent>
    </Card>
  );
}
