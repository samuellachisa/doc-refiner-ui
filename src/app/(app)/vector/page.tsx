"use client";

import { useCallback, useEffect, useState } from "react";
import { toast } from "sonner";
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
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Skeleton } from "@/components/ui/skeleton";
import {
  listDocuments,
  vectorListDocs,
  vectorSearch,
  vectorShowDoc,
  vectorSummary,
  type DocumentSummary,
  type VectorSummary,
} from "@/lib/api";

type VectorTab = "summary" | "list" | "show" | "search";

export default function VectorPage() {
  const [activeTab, setActiveTab] = useState<VectorTab>("summary");
  const [summary, setSummary] = useState<VectorSummary | null>(null);
  const [list, setList] = useState<{ doc_id: string; chunk_count: number }[]>([]);
  const [showDocId, setShowDocId] = useState("");
  const [showMaxChars, setShowMaxChars] = useState(400);
  const [showChunks, setShowChunks] = useState<unknown[]>([]);
  const [searchQuery, setSearchQuery] = useState("");
  const [searchK, setSearchK] = useState(10);
  const [searchMaxChars, setSearchMaxChars] = useState(400);
  const [searchResults, setSearchResults] = useState<unknown[]>([]);
  const [documents, setDocuments] = useState<DocumentSummary[]>([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const loadSummary = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const data = await vectorSummary();
      setSummary(data);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed");
      toast.error("Failed to load summary");
    } finally {
      setLoading(false);
    }
  }, []);

  const loadList = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const data = await vectorListDocs();
      setList(data);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed");
      toast.error("Failed to list documents");
    } finally {
      setLoading(false);
    }
  }, []);

  const loadShowDoc = useCallback(async (docId: string, maxChars?: number) => {
    if (!docId.trim()) return;
    setLoading(true);
    setError(null);
    try {
      const data = await vectorShowDoc(docId.trim(), maxChars ?? 400);
      setShowChunks(data);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed");
      toast.error("Failed to load doc chunks");
    } finally {
      setLoading(false);
    }
  }, []);

  const runSearch = useCallback(async (e: React.FormEvent) => {
    e.preventDefault();
    if (!searchQuery.trim()) return;
    setLoading(true);
    setError(null);
    try {
      const data = await vectorSearch(searchQuery.trim(), searchK, searchMaxChars);
      setSearchResults(data);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed");
      toast.error("Search failed");
    } finally {
      setLoading(false);
    }
  }, [searchQuery, searchK, searchMaxChars]);

  useEffect(() => {
    listDocuments().then(setDocuments).catch(() => setDocuments([]));
  }, []);

  useEffect(() => {
    setError(null);
    if (activeTab === "summary") loadSummary();
    if (activeTab === "list") loadList();
  }, [activeTab, loadSummary, loadList]);

  return (
    <div className="mx-auto max-w-7xl px-4 py-4">
      <BreadcrumbsFromPath className="mb-2" />
      <div>
        <h1 className="text-xl font-semibold text-foreground">Vector DB</h1>
        <p className="text-sm text-muted-foreground">Summary, list docs, show doc, semantic search</p>
      </div>

      <Tabs value={activeTab} onValueChange={(v) => setActiveTab(v as VectorTab)} className="mt-4">
        <TabsList className="inline-flex">
          <TabsTrigger value="summary">Summary</TabsTrigger>
          <TabsTrigger value="list">List docs</TabsTrigger>
          <TabsTrigger value="show">Show doc</TabsTrigger>
          <TabsTrigger value="search">Search</TabsTrigger>
        </TabsList>

        <TabsContent value="summary">
          <Card className="mt-3">
            <CardHeader>
              <CardTitle>Collection summary</CardTitle>
              <CardDescription>Total chunks and top documents.</CardDescription>
            </CardHeader>
            <CardContent>
              {loading ? (
                <div className="space-y-3">
                  <Skeleton className="h-5 w-32" />
                  <Skeleton className="h-5 w-40" />
                  <Skeleton className="mt-4 h-20 w-full" />
                </div>
              ) : error ? (
                <p className="text-sm text-destructive">{error}</p>
              ) : summary ? (
                <div className="space-y-2">
                  <p className="text-sm">
                    <span className="font-medium">Total chunks:</span> {summary.total_chunks}
                  </p>
                  <p className="text-sm">
                    <span className="font-medium">Distinct documents:</span> {summary.distinct_documents}
                  </p>
                  {summary.top_documents?.length > 0 && (
                    <div className="mt-4">
                      <p className="text-sm font-medium">Top documents</p>
                      <ul className="mt-2 space-y-1 text-sm text-muted-foreground">
                        {summary.top_documents.map((d) => (
                          <li key={d.doc_id}>
                            {d.doc_id}: {d.chunk_count} chunks
                          </li>
                        ))}
                      </ul>
                    </div>
                  )}
                </div>
              ) : null}
            </CardContent>
          </Card>
        </TabsContent>

        <TabsContent value="list">
          <Card className="mt-3">
            <CardHeader>
              <CardTitle>Documents in vector store</CardTitle>
              <CardDescription>doc_id and chunk count.</CardDescription>
            </CardHeader>
            <CardContent>
              {loading ? (
                <div className="space-y-2">
                  {[1, 2, 3, 4, 5].map((i) => (
                    <Skeleton key={i} className="h-8 w-full" />
                  ))}
                </div>
              ) : error ? (
                <p className="text-sm text-destructive">{error}</p>
              ) : list.length === 0 ? (
                <div className="rounded border border-dashed border-border bg-muted/50 py-8 text-center text-xs text-muted-foreground">
                  No documents in vector store. Run chunk/ingest on a document first.
                </div>
              ) : (
                <ul className="divide-y divide-border">
                  {list.map((d) => (
                    <li key={d.doc_id} className="py-2 text-sm">
                      {d.doc_id}: {d.chunk_count} chunks
                    </li>
                  ))}
                </ul>
              )}
            </CardContent>
          </Card>
        </TabsContent>

        <TabsContent value="show">
          <Card className="mt-3">
            <CardHeader>
              <CardTitle>Show doc chunks</CardTitle>
              <CardDescription>Pick a document to list its chunks.</CardDescription>
            </CardHeader>
            <CardContent className="space-y-4">
              <div className="flex flex-wrap items-end gap-2">
                <div className="space-y-2">
                  <Label htmlFor="show-doc-id">doc_id</Label>
                  <Input
                    id="show-doc-id"
                    placeholder="or select below"
                    value={showDocId}
                    onChange={(e) => setShowDocId(e.target.value)}
                    disabled={loading}
                    className="w-64"
                  />
                </div>
                <Button
                  onClick={() => loadShowDoc(showDocId === "_none" ? "" : showDocId, showMaxChars)}
                  disabled={loading || !showDocId.trim() || showDocId === "_none"}
                >
                  Load
                </Button>
                {documents.length > 0 && (
                  <>
                    <div className="space-y-2">
                      <Label>or select</Label>
                      <Select value={showDocId || "_none"} onValueChange={(v) => setShowDocId(v === "_none" ? "" : v)}>
                        <SelectTrigger className="w-64">
                          <SelectValue placeholder="Select document" />
                        </SelectTrigger>
                        <SelectContent>
                          <SelectItem value="_none">Select document</SelectItem>
                          {documents.map((d) => (
                            <SelectItem key={d.doc_id} value={d.doc_id}>
                              {d.name || d.doc_id}
                            </SelectItem>
                          ))}
                        </SelectContent>
                      </Select>
                    </div>
                    <div className="space-y-2">
                      <Label htmlFor="show-max-chars">max_chars</Label>
                      <Input
                        id="show-max-chars"
                        type="number"
                        min={1}
                        max={2000}
                        value={showMaxChars}
                        onChange={(e) => setShowMaxChars(Number(e.target.value) || 400)}
                        className="w-24"
                      />
                    </div>
                  </>
                )}
              </div>
              {error && <p className="text-sm text-destructive">{error}</p>}
              {loading && showDocId ? (
                <Skeleton className="h-64 w-full" />
              ) : showChunks.length > 0 ? (
                <pre className="max-h-96 overflow-auto rounded border border-border bg-muted/50 p-3 text-[11px]">
                  {JSON.stringify(showChunks, null, 2)}
                </pre>
              ) : null}
            </CardContent>
          </Card>
        </TabsContent>

        <TabsContent value="search">
          <Card className="mt-3">
            <CardHeader>
              <CardTitle>Semantic search</CardTitle>
              <CardDescription>Search over LDU chunks. Set k (top results) and max_chars per chunk.</CardDescription>
            </CardHeader>
            <CardContent className="space-y-4">
              <form onSubmit={runSearch} className="space-y-3">
                <div className="flex gap-2">
                  <Input
                    placeholder="Enter search query…"
                    value={searchQuery}
                    onChange={(e) => setSearchQuery(e.target.value)}
                    disabled={loading}
                    className="flex-1"
                  />
                  <Button type="submit" disabled={loading || !searchQuery.trim()}>
                    Search
                  </Button>
                </div>
                <div className="flex flex-wrap items-center gap-4">
                  <div className="flex items-center gap-2">
                    <Label htmlFor="search-k" className="text-xs">k</Label>
                    <Input
                      id="search-k"
                      type="number"
                      min={1}
                      max={50}
                      value={searchK}
                      onChange={(e) => setSearchK(Number(e.target.value) || 5)}
                      className="h-8 w-16"
                    />
                  </div>
                  <div className="flex items-center gap-2">
                    <Label htmlFor="search-max-chars" className="text-xs">max_chars</Label>
                    <Input
                      id="search-max-chars"
                      type="number"
                      min={1}
                      max={2000}
                      value={searchMaxChars}
                      onChange={(e) => setSearchMaxChars(Number(e.target.value) || 400)}
                      className="h-8 w-20"
                    />
                  </div>
                </div>
              </form>
              {error && <p className="text-sm text-destructive">{error}</p>}
              {loading ? (
                <Skeleton className="h-48 w-full" />
              ) : searchResults.length > 0 ? (
                <pre className="max-h-96 overflow-auto rounded border border-border bg-muted/50 p-3 text-[11px]">
                  {JSON.stringify(searchResults, null, 2)}
                </pre>
              ) : null}
            </CardContent>
          </Card>
        </TabsContent>
      </Tabs>
    </div>
  );
}
