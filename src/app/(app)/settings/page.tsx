"use client";

import { useEffect, useState } from "react";
import { BreadcrumbsFromPath } from "@/components/breadcrumbs";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { Skeleton } from "@/components/ui/skeleton";
import { getHealth } from "@/lib/api";
import { Settings } from "lucide-react";

export default function SettingsPage() {
  const [apiHealthy, setApiHealthy] = useState<boolean | null>(null);
  const [pageSizeDefault, setPageSizeDefault] = useState("10");
  const [apiBaseDisplay, setApiBaseDisplay] = useState<string>("");

  useEffect(() => {
    const base = typeof window !== "undefined" ? "/api-docrefiner" : process.env.NEXT_PUBLIC_API_BASE_URL || "http://localhost:8000";
    setApiBaseDisplay(base);
  }, []);

  useEffect(() => {
    getHealth()
      .then(() => setApiHealthy(true))
      .catch(() => setApiHealthy(false));
  }, []);

  return (
    <div className="mx-auto max-w-7xl px-4 py-4">
      <BreadcrumbsFromPath className="mb-2" />
      <div className="mb-4">
        <h1 className="text-xl font-semibold text-foreground">Settings</h1>
        <p className="text-sm text-muted-foreground">API, theme, and defaults</p>
      </div>

      <div className="space-y-4">
        <Card>
          <CardHeader>
            <CardTitle className="flex items-center gap-2">
              <Settings className="h-5 w-5" />
              API
            </CardTitle>
            <CardDescription>API base URL and health status</CardDescription>
          </CardHeader>
          <CardContent className="space-y-4">
            <div className="space-y-2">
              <Label htmlFor="api-base">API base URL</Label>
              <Input id="api-base" value={apiBaseDisplay} readOnly disabled className="font-mono text-sm" />
              <p className="text-xs text-muted-foreground">Configure via NEXT_PUBLIC_API_BASE_URL or proxy</p>
            </div>
            <div className="flex items-center gap-2">
              <span className="text-sm">Status:</span>
              {apiHealthy === null ? (
                <Skeleton className="h-5 w-20" />
              ) : apiHealthy ? (
                <span className="text-sm font-medium text-green-600 dark:text-green-400">Healthy</span>
              ) : (
                <span className="text-sm font-medium text-destructive">Unreachable</span>
              )}
            </div>
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle>Defaults</CardTitle>
            <CardDescription>Default page size for document list (stored in session)</CardDescription>
          </CardHeader>
          <CardContent>
            <div className="flex items-center gap-2">
              <Label htmlFor="page-size">Page size</Label>
              <Input
                id="page-size"
                type="number"
                min={5}
                max={100}
                value={pageSizeDefault}
                onChange={(e) => setPageSizeDefault(e.target.value)}
                className="w-20"
              />
            </div>
            <p className="mt-2 text-xs text-muted-foreground">Restart or navigate to documents to apply</p>
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle>API keys</CardTitle>
            <CardDescription>Programmatic access for scripts and integrations</CardDescription>
          </CardHeader>
          <CardContent>
            <p className="text-sm text-muted-foreground">
              API key management is coming soon. The API currently has no authentication. For production, add API key support in the backend and configure it here.
            </p>
          </CardContent>
        </Card>
      </div>
    </div>
  );
}
