"use client";

import Link from "next/link";
import { useCallback, useEffect, useState } from "react";
import { FileText, Database, Plus, RefreshCw } from "lucide-react";
import { BreadcrumbsFromPath } from "@/components/breadcrumbs";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Skeleton } from "@/components/ui/skeleton";
import { listDocuments, vectorSummary } from "@/lib/api";
import { cn } from "@/lib/utils";
import type { DocumentSummary, VectorSummary } from "@/lib/api";

export default function DashboardPage() {
  const [documents, setDocuments] = useState<DocumentSummary[]>([]);
  const [vector, setVector] = useState<VectorSummary | null>(null);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);

  const load = useCallback(async () => {
    const [docs, vec] = await Promise.all([
      listDocuments().catch(() => []),
      vectorSummary().catch(() => null),
    ]);
    setDocuments(docs);
    setVector(vec);
  }, []);

  useEffect(() => {
    let cancelled = false;
    setLoading(true);
    load()
      .then(() => { if (!cancelled) setLoading(false); })
      .catch(() => { if (!cancelled) setLoading(false); });
    return () => { cancelled = true; };
  }, [load]);

  async function handleRefresh() {
    setRefreshing(true);
    await load();
    setRefreshing(false);
  }

  const ready = documents.filter((d) => d.status === "ready").length;
  const processing = documents.filter((d) => d.status === "processing").length;

  return (
    <div className="mx-auto max-w-7xl px-4 py-4">
      <BreadcrumbsFromPath className="mb-2" />
      <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h1 className="text-xl font-semibold text-foreground">Dashboard</h1>
          <p className="text-sm text-muted-foreground">Documents and vector store overview</p>
        </div>
        <div className="flex items-center gap-2">
          <Button variant="outline" size="sm" onClick={handleRefresh} disabled={refreshing || loading}>
            <RefreshCw className={cn("h-4 w-4", refreshing && "animate-spin")} />
            Refresh
          </Button>
          <Link href="/documents">
            <Button size="sm">
              <Plus className="h-4 w-4" />
              New document
            </Button>
          </Link>
        </div>
      </div>

      <Tabs defaultValue="overview" className="mt-4">
        <TabsList>
          <TabsTrigger value="overview">Overview</TabsTrigger>
          <TabsTrigger value="recent">Recent</TabsTrigger>
        </TabsList>

        <TabsContent value="overview">
          <div className="mt-3 grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
            <Card>
              <CardContent className="pt-3">
                <div className="flex items-start justify-between gap-2">
                  <div>
                    <p className="text-[11px] font-medium uppercase text-muted-foreground">Documents</p>
                    {loading ? (
                      <Skeleton className="mt-1.5 h-6 w-12" />
                    ) : (
                      <p className="mt-1.5 text-xl font-semibold">{documents.length}</p>
                    )}
                    <p className="mt-0.5 text-[11px] text-muted-foreground">{ready} ready, {processing} processing</p>
                  </div>
                  <FileText className="h-4 w-4 shrink-0 text-primary/60" />
                </div>
                <Link href="/documents" className="mt-2 block text-xs font-medium text-primary hover:underline">
                  View all →
                </Link>
              </CardContent>
            </Card>

            <Card>
              <CardContent className="pt-3">
                <div className="flex items-start justify-between gap-2">
                  <div>
                    <p className="text-[11px] font-medium uppercase text-muted-foreground">Vector chunks</p>
                    {loading || !vector ? (
                      <Skeleton className="mt-1.5 h-6 w-12" />
                    ) : (
                      <p className="mt-1.5 text-xl font-semibold">{vector.total_chunks}</p>
                    )}
                    <p className="mt-0.5 text-[11px] text-muted-foreground">{vector?.distinct_documents ?? "—"} docs</p>
                  </div>
                  <Database className="h-4 w-4 shrink-0 text-primary/60" />
                </div>
                <Link href="/vector" className="mt-2 block text-xs font-medium text-primary hover:underline">
                  Explore →
                </Link>
              </CardContent>
            </Card>

            <Card className="sm:col-span-2">
              <CardContent className="pt-3">
                <p className="text-[11px] font-medium uppercase text-muted-foreground">Quick actions</p>
                <div className="mt-2 flex flex-wrap gap-2">
                  <Link href="/documents"><Button size="sm">Add document</Button></Link>
                  <Link href="/vector"><Button variant="outline" size="sm">Vector search</Button></Link>
                </div>
              </CardContent>
            </Card>
          </div>
        </TabsContent>

        <TabsContent value="recent">
          <Card className="mt-3">
            <CardHeader>
              <CardTitle>Recent documents</CardTitle>
              <CardDescription>Open to run extraction, chunk, or Q&A</CardDescription>
            </CardHeader>
            <CardContent>
              {loading ? (
                <div className="space-y-2">
                  {[1, 2, 3, 4].map((i) => (
                    <Skeleton key={i} className="h-8 w-full" />
                  ))}
                </div>
              ) : documents.length === 0 ? (
                <div className="rounded border border-dashed border-border bg-muted/50 py-6 text-center">
                  <p className="text-xs text-muted-foreground">No documents.</p>
                  <Link href="/documents" className="mt-2 inline-block text-xs font-medium text-primary hover:underline">Add one</Link>
                </div>
              ) : (
                <ul className="divide-y divide-border">
                  {documents.slice(0, 10).map((doc) => (
                    <li key={doc.doc_id}>
                      <Link
                        href={`/documents/${doc.doc_id}`}
                        className="flex items-center justify-between gap-2 py-1.5 text-sm hover:bg-muted/50"
                      >
                        <span className="min-w-0 truncate font-medium">{doc.name || doc.doc_id}</span>
                        <Badge variant={doc.status as "ready" | "processing" | "failed" | "pending"}>
                          {doc.status}
                        </Badge>
                      </Link>
                    </li>
                  ))}
                </ul>
              )}
            </CardContent>
          </Card>
        </TabsContent>
      </Tabs>
    </div>
  );
}
