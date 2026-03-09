"use client";

import Link from "next/link";
import { Suspense } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import { useCallback, useEffect, useMemo, useState } from "react";
import { Plus, Search, RefreshCw, ExternalLink, MoreVertical, Download, Trash2, Columns3 } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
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
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from "@/components/ui/alert-dialog";
import { Checkbox } from "@/components/ui/checkbox";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuCheckboxItem,
  DropdownMenuItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import {
  listDocuments,
  triageByPath,
  triageByUpload,
  uploadDocument,
  runExtract,
  runChunk,
  deleteDocument,
  type DocumentSummary,
} from "@/lib/api";
import { BreadcrumbsFromPath } from "@/components/breadcrumbs";
import { cn } from "@/lib/utils";

const PAGE_SIZES = [10, 25, 50, 100];
const STATUS_OPTIONS = ["all", "pending", "processing", "ready", "failed"] as const;
type StatusFilter = (typeof STATUS_OPTIONS)[number];
type SortKey = "name" | "status";

function DocumentsPageSkeleton() {
  return (
    <div className="mx-auto max-w-7xl px-4 py-4">
      <div className="h-5 w-48 rounded bg-muted" />
      <div className="mt-4 flex gap-4">
        <Skeleton className="h-9 w-24" />
        <Skeleton className="h-9 w-24" />
        <Skeleton className="h-9 w-24" />
      </div>
      <div className="mt-4 h-64 rounded border bg-card" />
    </div>
  );
}

function DocumentsPageContent() {
  const [documents, setDocuments] = useState<DocumentSummary[]>([]);
  const [path, setPath] = useState("");
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [isDragging, setIsDragging] = useState(false);
  const [triageResult, setTriageResult] = useState<Record<string, unknown> | null>(null);
  const [search, setSearch] = useState("");
  const [statusFilter, setStatusFilter] = useState<StatusFilter>("all");
  const [sortKey, setSortKey] = useState<SortKey>("name");
  const [page, setPage] = useState(1);
  const [pageSize, setPageSize] = useState(10);
  const [actionDocId, setActionDocId] = useState<string | null>(null);
  const [selectedIds, setSelectedIds] = useState<Set<string>>(new Set());
  const [showPages, setShowPages] = useState(true);
  const [showStatus, setShowStatus] = useState(true);
  const [confirmAction, setConfirmAction] = useState<{ type: "extract" | "chunk" | "delete"; docId: string; name?: string } | null>(null);
  const [bulkDeleteConfirm, setBulkDeleteConfirm] = useState(false);

  const router = useRouter();
  const searchParams = useSearchParams();
  const tabFromUrl = searchParams.get("tab");
  const searchFromUrl = searchParams.get("search");
  const activeTab = tabFromUrl === "list" || tabFromUrl === "triage" ? tabFromUrl : searchFromUrl ? "list" : "upload";
  useEffect(() => {
    if (searchFromUrl != null && searchFromUrl !== search) setSearch(searchFromUrl);
  }, [searchFromUrl]);

  const setTab = useCallback((value: string) => {
    const params = new URLSearchParams(searchParams.toString());
    if (value === "upload") params.delete("tab");
    else params.set("tab", value);
    const q = params.toString();
    router.replace(q ? `/documents?${q}` : "/documents", { scroll: false });
  }, [router, searchParams]);

  const refreshList = useCallback(async () => {
    try {
      const list = await listDocuments();
      setDocuments(list);
    } catch {
      setDocuments([]);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    let cancelled = false;
    (async () => {
      try {
        const list = await listDocuments();
        if (!cancelled) setDocuments(list);
      } catch {
        if (!cancelled) setDocuments([]);
      } finally {
        if (!cancelled) setLoading(false);
      }
    })();
    return () => { cancelled = true; };
  }, []);

  const filtered = useMemo(() => {
    let list = documents;
    const q = search.trim().toLowerCase();
    if (q) list = list.filter((d) => (d.name || d.doc_id).toLowerCase().includes(q));
    if (statusFilter !== "all") list = list.filter((d) => d.status === statusFilter);
    const order = sortKey === "name" ? 1 : -1;
    list = [...list].sort((a, b) => {
      if (sortKey === "name")
        return order * (a.name || a.doc_id).localeCompare(b.name || b.doc_id);
      return order * (a.status || "").localeCompare(b.status || "");
    });
    return list;
  }, [documents, search, statusFilter, sortKey]);

  const totalPages = Math.max(1, Math.ceil(filtered.length / pageSize));
  const paginated = useMemo(
    () => filtered.slice((page - 1) * pageSize, page * pageSize),
    [filtered, page, pageSize]
  );

  useEffect(() => {
    setPage(1);
  }, [statusFilter, search, pageSize]);

  async function handleUpload(files: FileList | null) {
    if (!files?.length) return;
    setError(null);
    const file = files[0];
    if (file.type !== "application/pdf") {
      setError("Please upload a PDF file.");
      toast.error("Invalid file type. Please upload a PDF.");
      return;
    }
    setBusy(true);
    try {
      const { doc_id } = await uploadDocument(file);
      await refreshList();
      toast.success("Document uploaded.", { description: `doc_id: ${doc_id}` });
    } catch (err) {
      const msg = err instanceof Error ? err.message : "Upload failed";
      setError(msg);
      toast.error("Upload failed", { description: msg });
    } finally {
      setBusy(false);
    }
  }

  function onDrop(e: React.DragEvent) {
    e.preventDefault();
    setIsDragging(false);
    handleUpload(e.dataTransfer.files);
  }
  function onDragOver(e: React.DragEvent) {
    e.preventDefault();
    setIsDragging(true);
  }
  function onDragLeave(e: React.DragEvent) {
    e.preventDefault();
    if (!e.currentTarget.contains(e.relatedTarget as Node)) setIsDragging(false);
  }

  async function handleTriagePath(e: React.FormEvent) {
    e.preventDefault();
    if (!path.trim()) return;
    setError(null);
    setTriageResult(null);
    setBusy(true);
    try {
      const profile = await triageByPath(path.trim());
      setTriageResult(profile);
      await refreshList();
      toast.success("Triage completed.");
    } catch (err) {
      const msg = err instanceof Error ? err.message : "Triage failed";
      setError(msg);
      toast.error("Triage failed", { description: msg });
    } finally {
      setBusy(false);
    }
  }

  async function handleTriageFile(files: FileList | null) {
    if (!files?.length) return;
    setError(null);
    setTriageResult(null);
    const file = files[0];
    if (file.type !== "application/pdf") {
      setError("Please upload a PDF.");
      toast.error("Please upload a PDF.");
      return;
    }
    setBusy(true);
    try {
      const profile = await triageByUpload(file);
      setTriageResult(profile);
      await refreshList();
      toast.success("Triage completed.");
    } catch (err) {
      const msg = err instanceof Error ? err.message : "Triage failed";
      setError(msg);
      toast.error("Triage failed", { description: msg });
    } finally {
      setBusy(false);
    }
  }

  async function executeConfirmAction() {
    if (!confirmAction) return;
    const { type, docId } = confirmAction;
    setConfirmAction(null);
    setActionDocId(docId);
    try {
      if (type === "extract") {
        await runExtract(docId);
        toast.success("Extraction started.");
      } else if (type === "chunk") {
        await runChunk(docId);
        toast.success("Chunk started.");
      } else if (type === "delete") {
        await deleteDocument(docId);
        toast.success("Document deleted.");
      }
      await refreshList();
      setSelectedIds((s) => {
        const next = new Set(s);
        next.delete(docId);
        return next;
      });
    } catch (err) {
      toast.error(err instanceof Error ? err.message : `${type} failed`);
    } finally {
      setActionDocId(null);
    }
  }

  async function handleBulkAction(action: "extract" | "chunk" | "delete") {
    const ids = Array.from(selectedIds);
    if (ids.length === 0) return;
    setActionDocId(ids[0]);
    let ok = 0;
    let fail = 0;
    for (const id of ids) {
      try {
        if (action === "extract") await runExtract(id);
        else if (action === "chunk") await runChunk(id);
        else if (action === "delete") await deleteDocument(id);
        ok++;
      } catch {
        fail++;
      }
    }
    setActionDocId(null);
    setSelectedIds(new Set());
    await refreshList();
    if (fail > 0) toast.error(`${ok} succeeded, ${fail} failed.`);
    else toast.success(`${ok} document(s) ${action === "delete" ? "deleted" : "started"}.`);
  }

  function exportCsv() {
    const header = ["doc_id", "name", "num_pages", "status"];
    const rows = filtered.map((d) => [d.doc_id, d.name || d.doc_id, String(d.num_pages ?? ""), d.status]);
    const csv = [header.join(","), ...rows.map((r) => r.map((c) => `"${String(c).replace(/"/g, '""')}"`).join(","))].join("\n");
    const blob = new Blob([csv], { type: "text/csv" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = "documents.csv";
    a.click();
    URL.revokeObjectURL(url);
    toast.success("Exported documents.csv");
  }

  const allSelected = paginated.length > 0 && paginated.every((d) => selectedIds.has(d.doc_id));

  return (
    <div className="mx-auto max-w-7xl px-4 py-4">
      <div className="mb-4">
        <BreadcrumbsFromPath className="mb-2" />
        <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
          <div>
            <h1 className="text-xl font-semibold text-foreground">Documents</h1>
            <p className="text-sm text-muted-foreground">Upload PDFs, run triage, extraction, and chunking</p>
          </div>
          <div className="flex items-center gap-2">
            <Button variant="outline" size="sm" onClick={() => refreshList()} disabled={loading}>
              <RefreshCw className={cn("h-4 w-4", loading && "animate-spin")} />
              Refresh
            </Button>
            <Link href="/documents?tab=upload">
              <Button size="sm">
                <Plus className="h-4 w-4" />
                New document
              </Button>
            </Link>
          </div>
        </div>
      </div>

      <Tabs value={activeTab} onValueChange={setTab} className="mt-4">
        <TabsList className="inline-flex">
          <TabsTrigger value="upload">Upload</TabsTrigger>
          <TabsTrigger value="list">All documents</TabsTrigger>
          <TabsTrigger value="triage">Triage only</TabsTrigger>
        </TabsList>

        <TabsContent value="upload">
          <Card className="mt-4">
            <CardHeader>
              <CardTitle>Add document</CardTitle>
              <CardDescription>Drop a PDF. It is copied to the processing location and the full pipeline runs.</CardDescription>
            </CardHeader>
            <CardContent>
              <div
                onDrop={onDrop}
                onDragOver={onDragOver}
                onDragLeave={onDragLeave}
                className={cn(
                  "relative flex min-h-[100px] flex-col items-center justify-center rounded border-2 border-dashed py-6 px-4 transition-colors",
                  isDragging ? "border-primary bg-primary/10" : "border-border bg-muted/30 hover:border-primary/50"
                )}
              >
                <input
                  type="file"
                  accept="application/pdf"
                  onChange={(e) => handleUpload(e.target.files)}
                  disabled={busy}
                  className="absolute inset-0 z-10 cursor-pointer opacity-0"
                  aria-label="Upload PDF"
                />
                {busy ? (
                  <p className="text-center text-sm text-muted-foreground">Uploading and processing…</p>
                ) : (
                  <div className="flex flex-col items-center gap-1 text-center">
                    <p className="text-sm font-medium text-foreground">Drop PDF here or click to browse</p>
                    <p className="text-xs text-muted-foreground">triage → extraction → chunk → ingest</p>
                  </div>
                )}
              </div>
              {error && <p className="mt-2 text-sm text-destructive">{error}</p>}
            </CardContent>
          </Card>
        </TabsContent>

        <TabsContent value="list">
          <Card className="mt-4">
            <CardHeader>
              <CardTitle>All documents</CardTitle>
              <CardDescription>Search, filter, and manage documents. Open a row to run extraction, chunk, view markdown, or Q&A.</CardDescription>
            </CardHeader>
            <CardContent className="space-y-4">
              <div className="flex flex-wrap items-center gap-2">
                <div className="relative flex-1 min-w-[200px] max-w-sm">
                  <Search className="absolute left-2.5 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
                  <Input
                    placeholder="Search documents…"
                    value={search}
                    onChange={(e) => setSearch(e.target.value)}
                    className="pl-8 h-8"
                  />
                </div>
                <Select value={statusFilter} onValueChange={(v) => setStatusFilter(v as StatusFilter)}>
                  <SelectTrigger className="h-8 w-[130px]">
                    <SelectValue placeholder="Status" />
                  </SelectTrigger>
                  <SelectContent>
                    {STATUS_OPTIONS.map((s) => (
                      <SelectItem key={s} value={s}>
                        Status: {s}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
                <Select value={sortKey} onValueChange={(v) => setSortKey(v as SortKey)}>
                  <SelectTrigger className="h-8 w-[140px]">
                    <SelectValue placeholder="Sort" />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="name">Sort by name</SelectItem>
                    <SelectItem value="status">Sort by status</SelectItem>
                  </SelectContent>
                </Select>
                <span className="text-xs text-muted-foreground">
                  {filtered.length} document{filtered.length !== 1 ? "s" : ""}
                </span>
                <div className="ml-auto flex items-center gap-2">
                  <DropdownMenu>
                    <DropdownMenuTrigger asChild>
                      <Button variant="outline" size="sm" className="h-8">
                        <Columns3 className="h-4 w-4" />
                        Columns
                      </Button>
                    </DropdownMenuTrigger>
                    <DropdownMenuContent align="end">
                      <DropdownMenuCheckboxItem checked={showPages} onCheckedChange={(c) => setShowPages(c === true)}>
                        Pages
                      </DropdownMenuCheckboxItem>
                      <DropdownMenuCheckboxItem checked={showStatus} onCheckedChange={(c) => setShowStatus(c === true)}>
                        Status
                      </DropdownMenuCheckboxItem>
                    </DropdownMenuContent>
                  </DropdownMenu>
                  <Button variant="outline" size="sm" className="h-8" onClick={exportCsv}>
                    <Download className="h-4 w-4" />
                    Export CSV
                  </Button>
                </div>
              </div>

              {selectedIds.size > 0 && (
                <div className="flex flex-wrap items-center gap-2 rounded border border-border bg-muted/30 px-3 py-2">
                  <span className="text-sm font-medium">{selectedIds.size} selected</span>
                  <Button variant="outline" size="sm" onClick={() => handleBulkAction("extract")} disabled={actionDocId !== null}>
                    Run extraction
                  </Button>
                  <Button variant="outline" size="sm" onClick={() => handleBulkAction("chunk")} disabled={actionDocId !== null}>
                    Run chunk
                  </Button>
                  <Button variant="destructive" size="sm" onClick={() => setBulkDeleteConfirm(true)} disabled={actionDocId !== null}>
                    <Trash2 className="h-4 w-4" />
                    Delete
                  </Button>
                  <AlertDialog open={bulkDeleteConfirm} onOpenChange={setBulkDeleteConfirm}>
                    <AlertDialogContent>
                      <AlertDialogHeader>
                        <AlertDialogTitle>Delete {selectedIds.size} document(s)?</AlertDialogTitle>
                        <AlertDialogDescription>This cannot be undone. Profiles, extractions, and markdown will be removed.</AlertDialogDescription>
                      </AlertDialogHeader>
                      <AlertDialogFooter>
                        <AlertDialogCancel>Cancel</AlertDialogCancel>
                        <AlertDialogAction onClick={() => { setBulkDeleteConfirm(false); handleBulkAction("delete"); }} className="bg-destructive text-destructive-foreground hover:bg-destructive/90">
                          Delete
                        </AlertDialogAction>
                      </AlertDialogFooter>
                    </AlertDialogContent>
                  </AlertDialog>
                  <Button variant="ghost" size="sm" onClick={() => setSelectedIds(new Set())}>Clear selection</Button>
                </div>
              )}

              {loading ? (
                <div className="space-y-2">
                  {[1, 2, 3, 4, 5].map((i) => (
                    <Skeleton key={i} className="h-10 w-full" />
                  ))}
                </div>
              ) : filtered.length === 0 ? (
                <div className="rounded border border-dashed border-border bg-muted/30 py-12 text-center">
                  <p className="text-sm text-muted-foreground">
                    {documents.length === 0 ? "No documents yet." : "No documents match your filters."}
                  </p>
                  {documents.length === 0 && (
                    <Link href="/documents?tab=upload" className="mt-2 inline-block text-sm font-medium text-primary hover:underline">
                      Upload a document
                    </Link>
                  )}
                </div>
              ) : (
                <>
                  <div className="rounded border border-border">
                    <Table>
                      <TableHeader>
                        <TableRow className="hover:bg-transparent">
                          <TableHead className="w-10">
                            <Checkbox
                              checked={allSelected}
                              onCheckedChange={(c) => {
                                if (c) setSelectedIds(new Set(paginated.map((d) => d.doc_id)));
                                else setSelectedIds(new Set());
                              }}
                            />
                          </TableHead>
                          <TableHead>Name</TableHead>
                          {showPages && <TableHead className="w-20">Pages</TableHead>}
                          {showStatus && <TableHead className="w-24">Status</TableHead>}
                          <TableHead className="w-28 text-right">Actions</TableHead>
                        </TableRow>
                      </TableHeader>
                      <TableBody>
                        {paginated.map((doc) => (
                          <TableRow key={doc.doc_id}>
                            <TableCell>
                              <Checkbox
                                checked={selectedIds.has(doc.doc_id)}
                                onCheckedChange={(c) => {
                                  setSelectedIds((s) => {
                                    const next = new Set(s);
                                    if (c) next.add(doc.doc_id);
                                    else next.delete(doc.doc_id);
                                    return next;
                                  });
                                }}
                              />
                            </TableCell>
                            <TableCell>
                              <Link
                                href={`/documents/${doc.doc_id}`}
                                className="font-medium text-primary hover:underline"
                              >
                                {doc.name || doc.doc_id}
                              </Link>
                            </TableCell>
                            {showPages && <TableCell className="text-muted-foreground">{doc.num_pages ?? "—"}</TableCell>}
                            {showStatus && (
                              <TableCell>
                                <Badge variant={doc.status as "ready" | "processing" | "failed" | "pending"}>
                                  {doc.status}
                                </Badge>
                              </TableCell>
                            )}
                            <TableCell className="text-right">
                              <div className="flex items-center justify-end gap-1">
                                <Link href={`/documents/${doc.doc_id}`} title="Open">
                                  <Button variant="ghost" size="icon" className="h-7 w-7">
                                    <ExternalLink className="h-3.5 w-3.5" />
                                  </Button>
                                </Link>
                                <DropdownMenu>
                                  <DropdownMenuTrigger asChild>
                                    <Button variant="ghost" size="icon" className="h-7 w-7" disabled={actionDocId !== null}>
                                      <MoreVertical className="h-3.5 w-3.5" />
                                    </Button>
                                  </DropdownMenuTrigger>
                                  <DropdownMenuContent align="end">
                                    <DropdownMenuItem onSelect={() => setConfirmAction({ type: "extract", docId: doc.doc_id, name: doc.name })} disabled={doc.status === "processing"}>
                                      Run extraction
                                    </DropdownMenuItem>
                                    <DropdownMenuItem onSelect={() => setConfirmAction({ type: "chunk", docId: doc.doc_id, name: doc.name })} disabled={doc.status === "processing"}>
                                      Run chunk only
                                    </DropdownMenuItem>
                                    <DropdownMenuSeparator />
                                    <DropdownMenuItem onSelect={() => setConfirmAction({ type: "delete", docId: doc.doc_id, name: doc.name })} className="text-destructive focus:text-destructive">
                                      Delete
                                    </DropdownMenuItem>
                                  </DropdownMenuContent>
                                </DropdownMenu>
                              </div>
                            </TableCell>
                          </TableRow>
                        ))}
                      </TableBody>
                    </Table>
                  </div>

                  <AlertDialog open={!!confirmAction} onOpenChange={(o) => !o && setConfirmAction(null)}>
                    <AlertDialogContent>
                      <AlertDialogHeader>
                        <AlertDialogTitle>
                          {confirmAction?.type === "extract" && "Run extraction?"}
                          {confirmAction?.type === "chunk" && "Run chunk only?"}
                          {confirmAction?.type === "delete" && `Delete ${confirmAction?.name || confirmAction?.docId}?`}
                        </AlertDialogTitle>
                        <AlertDialogDescription>
                          {confirmAction?.type === "extract" && "Extraction runs in the background. The document will move to processing, then ready."}
                          {confirmAction?.type === "chunk" && "Chunking runs in the background. Requires cached extraction."}
                          {confirmAction?.type === "delete" && "This cannot be undone. Profile, extraction, and markdown will be removed."}
                        </AlertDialogDescription>
                      </AlertDialogHeader>
                      <AlertDialogFooter>
                        <AlertDialogCancel>Cancel</AlertDialogCancel>
                        <AlertDialogAction onClick={executeConfirmAction} className={confirmAction?.type === "delete" ? "bg-destructive text-destructive-foreground hover:bg-destructive/90" : ""}>
                          {confirmAction?.type === "delete" ? "Delete" : "Confirm"}
                        </AlertDialogAction>
                      </AlertDialogFooter>
                    </AlertDialogContent>
                  </AlertDialog>

                  <div className="flex flex-wrap items-center justify-between gap-2 border-t border-border pt-3">
                    <div className="flex items-center gap-2">
                      <span className="text-xs text-muted-foreground">Per page</span>
                      <Select value={String(pageSize)} onValueChange={(v) => setPageSize(Number(v))}>
                        <SelectTrigger className="h-7 w-[70px] text-xs">
                          <SelectValue />
                        </SelectTrigger>
                        <SelectContent>
                          {PAGE_SIZES.map((n) => (
                            <SelectItem key={n} value={String(n)}>
                              {n}
                            </SelectItem>
                          ))}
                        </SelectContent>
                      </Select>
                    </div>
                    <div className="flex items-center gap-1">
                      <Button
                        variant="outline"
                        size="sm"
                        onClick={() => setPage((p) => Math.max(1, p - 1))}
                        disabled={page <= 1}
                      >
                        Previous
                      </Button>
                      <span className="px-2 text-xs text-muted-foreground">
                        Page {page} of {totalPages}
                      </span>
                      <Button
                        variant="outline"
                        size="sm"
                        onClick={() => setPage((p) => Math.min(totalPages, p + 1))}
                        disabled={page >= totalPages}
                      >
                        Next
                      </Button>
                    </div>
                  </div>
                </>
              )}
            </CardContent>
          </Card>
        </TabsContent>

        <TabsContent value="triage">
          <Card className="mt-4">
            <CardHeader>
              <CardTitle>Triage only</CardTitle>
              <CardDescription>
                Server path (relative to DocRefinery root) or upload a file. Runs triage and saves profile only.
              </CardDescription>
            </CardHeader>
            <CardContent className="space-y-4">
              <form onSubmit={handleTriagePath} className="flex gap-2">
                <Input
                  placeholder="data/report.pdf"
                  value={path}
                  onChange={(e) => setPath(e.target.value)}
                  disabled={busy}
                  className="flex-1"
                />
                <Button type="submit" disabled={busy || !path.trim()}>
                  Triage by path
                </Button>
              </form>
              <p className="text-xs text-muted-foreground">Or upload a file for triage only:</p>
              <input
                type="file"
                accept="application/pdf"
                onChange={(e) => handleTriageFile(e.target.files)}
                disabled={busy}
                className="block w-full text-xs text-muted-foreground file:mr-2 file:rounded file:border-0 file:bg-primary file:px-2 file:py-1 file:text-xs file:font-medium file:text-primary-foreground"
              />
              {triageResult && (
                <pre className="max-h-64 overflow-auto rounded border border-border bg-muted/50 p-3 text-[11px]">
                  {JSON.stringify(triageResult, null, 2)}
                </pre>
              )}
              {error && <p className="text-sm text-destructive">{error}</p>}
            </CardContent>
          </Card>
        </TabsContent>
      </Tabs>
    </div>
  );
}

export default function DocumentsPage() {
  return (
    <Suspense fallback={<DocumentsPageSkeleton />}>
      <DocumentsPageContent />
    </Suspense>
  );
}
