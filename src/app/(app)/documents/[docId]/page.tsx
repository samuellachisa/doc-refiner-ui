"use client";

import Link from "next/link";
import { useParams, useSearchParams } from "next/navigation";
import { Breadcrumbs } from "@/components/breadcrumbs";
import { useCallback, useEffect, useState } from "react";
import ReactMarkdown from "react-markdown";
import { toast } from "sonner";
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
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Badge } from "@/components/ui/badge";
import { Skeleton } from "@/components/ui/skeleton";
import {
  getDocumentStatus,
  getExtraction,
  getMarkdown,
  queryDocument,
  runChunk,
  runExtract,
  type QueryResponse,
} from "@/lib/api";

export default function DocumentDetailPage() {
  const params = useParams();
  const searchParams = useSearchParams();
  const docId = params.docId as string;
  const [status, setStatus] = useState<string | null>(null);
  const [markdown, setMarkdown] = useState<string | null>(null);
  const [extraction, setExtraction] = useState<Record<string, unknown> | null>(null);
  const [question, setQuestion] = useState(searchParams.get("question") ?? "");
  const [chatHistory, setChatHistory] = useState<{ question: string; result: QueryResponse }[]>([]);
  const [querying, setQuerying] = useState(false);
  const [actionBusy, setActionBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [extractionLoading, setExtractionLoading] = useState(false);

  const refreshStatus = useCallback(async () => {
    try {
      const s = await getDocumentStatus(docId);
      setStatus(s.status);
      if (s.status === "ready") {
        try {
          const md = await getMarkdown(docId);
          setMarkdown(md);
        } catch {
          setMarkdown(null);
        }
      } else {
        setMarkdown(null);
      }
    } catch {
      setStatus(null);
    }
  }, [docId]);

  useEffect(() => {
    let cancelled = false;
    (async () => {
      try {
        const s = await getDocumentStatus(docId);
        if (!cancelled) setStatus(s.status);
        if (s.status === "ready") {
          try {
            const md = await getMarkdown(docId);
            if (!cancelled) setMarkdown(md);
          } catch {
            if (!cancelled) setMarkdown(null);
          }
        }
      } catch {
        if (!cancelled) setStatus(null);
      }
    })();
    return () => { cancelled = true; };
  }, [docId]);

  const isProcessing = status === "processing";
  useEffect(() => {
    if (!isProcessing) return;
    const interval = setInterval(refreshStatus, 3000);
    return () => clearInterval(interval);
  }, [isProcessing, refreshStatus]);

  async function handleQuery(e: React.FormEvent) {
    e.preventDefault();
    if (!question.trim() || status !== "ready") return;
    setError(null);
    setQuerying(true);
    const q = question.trim();
    try {
      const res = await queryDocument(docId, q);
      setChatHistory((prev) => [...prev, { question: q, result: res }]);
      setQuestion("");
      toast.success("Answer ready.");
    } catch (err) {
      const msg = err instanceof Error ? err.message : "Query failed";
      setError(msg);
      toast.error("Query failed", { description: msg });
    } finally {
      setQuerying(false);
    }
  }

  async function handleExtract() {
    setError(null);
    setActionBusy(true);
    try {
      await runExtract(docId);
      await refreshStatus();
      toast.success("Extraction started.", { description: "Running in background." });
    } catch (err) {
      const msg = err instanceof Error ? err.message : "Extract failed";
      setError(msg);
      toast.error("Extract failed", { description: msg });
    } finally {
      setActionBusy(false);
    }
  }

  async function handleChunk() {
    setError(null);
    setActionBusy(true);
    try {
      await runChunk(docId);
      await refreshStatus();
      toast.success("Chunk only started.", { description: "Running in background." });
    } catch (err) {
      const msg = err instanceof Error ? err.message : "Chunk failed";
      setError(msg);
      toast.error("Chunk failed", { description: msg });
    } finally {
      setActionBusy(false);
    }
  }

  async function loadExtraction() {
    setExtractionLoading(true);
    try {
      const data = await getExtraction(docId);
      setExtraction(data);
    } catch {
      setExtraction(null);
    } finally {
      setExtractionLoading(false);
    }
  }

  const ready = status === "ready";

  return (
    <div className="mx-auto max-w-7xl px-4 py-4">
      <Breadcrumbs
        items={[
          { label: "Doc Refiner", href: "/" },
          { label: "Documents", href: "/documents" },
          { label: docId },
        ]}
        className="mb-2"
      />
      <div className="mb-4 flex flex-wrap items-center gap-2">
        <h1 className="min-w-0 truncate text-xl font-semibold text-foreground">
          {docId}
        </h1>
        {status ? (
          <Badge variant={status as "ready" | "processing" | "failed" | "pending"}>
            {status}
          </Badge>
        ) : (
          <Skeleton className="h-5 w-16 rounded-md" />
        )}
        <Button variant="ghost" size="sm" onClick={refreshStatus} className="ml-auto">
          Refresh status
        </Button>
      </div>

      {error && (
        <p className="mb-4 text-sm text-destructive">{error}</p>
      )}

      <Tabs defaultValue="overview" className="mt-4">
        <TabsList className="inline-flex flex-wrap">
          <TabsTrigger value="overview">Overview</TabsTrigger>
          <TabsTrigger value="pipeline">Pipeline</TabsTrigger>
          <TabsTrigger value="qa">Q&A</TabsTrigger>
          <TabsTrigger value="markdown">Markdown</TabsTrigger>
          <TabsTrigger value="extraction">Extraction</TabsTrigger>
        </TabsList>

        <TabsContent value="overview">
          <Card className="mt-3">
            <CardHeader>
              <CardTitle>Document overview</CardTitle>
              <CardDescription>Status and quick actions.</CardDescription>
            </CardHeader>
            <CardContent className="space-y-4">
              <div className="flex items-center gap-2">
                <span className="text-sm text-muted-foreground">Status:</span>
                {status ? (
                  <Badge variant={status as "ready" | "processing" | "failed" | "pending"}>{status}</Badge>
                ) : (
                  <Skeleton className="h-5 w-20" />
                )}
              </div>
              {status && status !== "ready" && status !== "processing" && (
                <p className="text-sm text-muted-foreground">
                  Run extraction or chunk from the Pipeline tab to make this document ready for Q&A.
                </p>
              )}
              <div className="flex flex-wrap gap-2">
                <Button variant="outline" size="sm" onClick={handleExtract} disabled={actionBusy || status === "processing"}>
                  Run extraction
                </Button>
                <Button variant="outline" size="sm" onClick={handleChunk} disabled={actionBusy || status === "processing"}>
                  Run chunk only
                </Button>
              </div>
            </CardContent>
          </Card>
        </TabsContent>

        <TabsContent value="pipeline">
          <Card className="mt-3">
            <CardHeader>
              <CardTitle>Pipeline actions</CardTitle>
              <CardDescription>
                Run extraction only (triage + extract + markdown) or chunk only (from cached extraction).
              </CardDescription>
            </CardHeader>
            <CardContent className="flex flex-wrap gap-2">
              <Button
                variant="outline"
                onClick={handleExtract}
                disabled={actionBusy || status === "processing"}
              >
                Run extraction
              </Button>
              <Button
                variant="outline"
                onClick={handleChunk}
                disabled={actionBusy || status === "processing"}
              >
                Run chunk only
              </Button>
            </CardContent>
          </Card>
        </TabsContent>

        <TabsContent value="qa">
          <Card className="mt-3">
            <CardHeader>
              <CardTitle>Q&A</CardTitle>
              <CardDescription>Ask a question about this document. Requires status: ready.</CardDescription>
            </CardHeader>
            <CardContent>
              {!ready ? (
                <p className="text-sm text-muted-foreground">Document must be ready. Run extraction from the Pipeline tab.</p>
              ) : (
                <>
                  <form onSubmit={handleQuery} className="space-y-4">
                    <div className="space-y-2">
                      <Label htmlFor="question">Question</Label>
                      <Input
                        id="question"
                        placeholder="e.g. What are the main findings?"
                        value={question}
                        onChange={(e) => setQuestion(e.target.value)}
                        disabled={querying}
                      />
                    </div>
                    <Button type="submit" disabled={querying || !question.trim()}>
                      {querying ? "Querying…" : "Ask"}
                    </Button>
                  </form>
                  {chatHistory.length > 0 && (
                    <div className="mt-6 space-y-4">
                      {chatHistory.map((entry, i) => (
                        <div key={i} className="rounded-lg border border-border bg-muted/50 p-4">
                          <p className="text-sm font-medium text-muted-foreground">Q: {entry.question}</p>
                          <p className="mt-2 whitespace-pre-wrap text-sm text-foreground">{entry.result.answer}</p>
                          {entry.result.provenance && Object.keys(entry.result.provenance).length > 0 && (
                            <details className="mt-3">
                              <summary className="cursor-pointer text-xs text-muted-foreground hover:text-foreground">Provenance</summary>
                              <pre className="mt-2 max-h-40 overflow-auto rounded border border-border bg-background p-2 text-[10px]">
                                {JSON.stringify(entry.result.provenance, null, 2)}
                              </pre>
                            </details>
                          )}
                        </div>
                      ))}
                    </div>
                  )}
                </>
              )}
            </CardContent>
          </Card>
        </TabsContent>

        <TabsContent value="markdown">
          <Card className="mt-3">
            <CardHeader>
              <CardTitle>Markdown</CardTitle>
              <CardDescription>Rendered extracted text (first 8000 chars).</CardDescription>
            </CardHeader>
            <CardContent>
              {status === null ? (
                <Skeleton className="h-64 w-full" />
              ) : !ready || markdown === null ? (
                <p className="text-sm text-muted-foreground">Run extraction first or document not ready.</p>
              ) : (
                <div className="max-h-[28rem] overflow-auto rounded-lg border border-border bg-muted/30 p-4 text-sm text-foreground [&_h1]:mb-2 [&_h1]:mt-4 [&_h1]:text-lg [&_h1]:font-semibold first:[&_h1]:mt-0 [&_h2]:mb-2 [&_h2]:mt-3 [&_h2]:text-base [&_h2]:font-semibold [&_h3]:mb-1 [&_h3]:mt-2 [&_h3]:text-sm [&_h3]:font-medium [&_p]:my-1.5 [&_ul]:my-2 [&_ul]:list-inside [&_ul]:list-disc [&_ol]:my-2 [&_ol]:list-inside [&_ol]:list-decimal [&_pre]:my-2 [&_pre]:overflow-x-auto [&_pre]:rounded [&_pre]:bg-background [&_pre]:p-2 [&_code]:rounded [&_code]:bg-background [&_code]:px-1 [&_code]:py-0.5 [&_code]:font-mono [&_code]:text-xs [&_pre_code]:bg-transparent [&_pre_code]:p-0 [&_blockquote]:border-l-2 [&_blockquote]:border-border [&_blockquote]:pl-3 [&_blockquote]:italic [&_blockquote]:text-muted-foreground">
                  <ReactMarkdown>
                    {markdown.length > 8000 ? `${markdown.slice(0, 8000)}\n\n…` : markdown}
                  </ReactMarkdown>
                </div>
              )}
            </CardContent>
          </Card>
        </TabsContent>

        <TabsContent value="extraction">
          <Card className="mt-3">
            <CardHeader>
              <CardTitle>Extraction JSON</CardTitle>
              <CardDescription>Cached extracted document (raw JSON).</CardDescription>
            </CardHeader>
            <CardContent>
              {!ready ? (
                <p className="text-sm text-muted-foreground">Run extraction first.</p>
              ) : (
                <>
                  <Button variant="outline" size="sm" onClick={loadExtraction} disabled={extractionLoading} className="mb-4">
                    {extractionLoading ? "Loading…" : "Load extraction"}
                  </Button>
                  {extraction !== null && (
                    <pre className="max-h-[28rem] overflow-auto rounded-lg border border-border bg-muted/30 p-4 text-xs leading-relaxed">
                      {JSON.stringify(extraction, null, 2)}
                    </pre>
                  )}
                </>
              )}
            </CardContent>
          </Card>
        </TabsContent>
      </Tabs>
    </div>
  );
}
