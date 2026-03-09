// Use same-origin proxy in browser to avoid CORS
const API_BASE =
  typeof window !== "undefined"
    ? "/api-docrefiner"
    : process.env.NEXT_PUBLIC_API_BASE_URL || "http://localhost:8000";

export type DocumentSummary = {
  doc_id: string;
  name: string;
  num_pages: number;
  status: "pending" | "processing" | "ready" | "failed";
};

export type QueryResponse = {
  answer: string;
  provenance: Record<string, unknown>;
};

export async function listDocuments(): Promise<DocumentSummary[]> {
  const res = await fetch(`${API_BASE}/api/documents`, { cache: "no-store" });
  if (!res.ok) throw new Error("Failed to list documents");
  return res.json();
}

export async function submitDocument(path: string): Promise<{ doc_id: string; status: string }> {
  const res = await fetch(`${API_BASE}/api/documents`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ path }),
  });
  if (!res.ok) {
    const err = await res.json().catch(() => ({}));
    throw new Error((err as { detail?: string }).detail || "Failed to submit document");
  }
  return res.json();
}

export async function uploadDocument(file: File): Promise<{ doc_id: string; status: string }> {
  const form = new FormData();
  form.append("file", file);
  const res = await fetch(`${API_BASE}/api/documents/_upload`, {
    method: "POST",
    body: form,
  });
  if (!res.ok) {
    const err = await res.json().catch(() => ({}));
    const msg = (err as { detail?: string }).detail;
    if (res.status === 404) {
      throw new Error(msg || "Upload endpoint not found. Is the API running?");
    }
    throw new Error(msg || `Upload failed (${res.status})`);
  }
  return res.json();
}

export async function getDocumentStatus(docId: string): Promise<{ doc_id: string; status: string }> {
  const res = await fetch(`${API_BASE}/api/documents/${docId}/status`, { cache: "no-store" });
  if (!res.ok) throw new Error("Failed to get status");
  return res.json();
}

export async function getMarkdown(docId: string): Promise<string> {
  const res = await fetch(`${API_BASE}/api/documents/${docId}/markdown`, { cache: "no-store" });
  if (!res.ok) throw new Error("Markdown not found");
  return res.text();
}

export async function getExtraction(docId: string): Promise<Record<string, unknown>> {
  const res = await fetch(`${API_BASE}/api/documents/${docId}/extraction`, { cache: "no-store" });
  if (!res.ok) throw new Error("Extraction not found");
  return res.json();
}

export async function queryDocument(
  docId: string,
  question: string
): Promise<QueryResponse> {
  const res = await fetch(`${API_BASE}/api/documents/${docId}/query`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ question }),
  });
  if (!res.ok) throw new Error("Query failed");
  return res.json();
}

// --- Terminal-style actions (like run_pipeline.sh) ---

export async function triageByPath(path: string): Promise<Record<string, unknown>> {
  const res = await fetch(`${API_BASE}/api/documents/triage`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ path }),
  });
  if (!res.ok) {
    const err = await res.json().catch(() => ({}));
    throw new Error((err as { detail?: string }).detail || "Triage failed");
  }
  return res.json();
}

export async function triageByUpload(file: File): Promise<Record<string, unknown>> {
  const form = new FormData();
  form.append("file", file);
  const res = await fetch(`${API_BASE}/api/documents/_upload/triage`, {
    method: "POST",
    body: form,
  });
  if (!res.ok) {
    const err = await res.json().catch(() => ({}));
    throw new Error((err as { detail?: string }).detail || "Triage failed");
  }
  return res.json();
}

export async function runExtract(docId: string): Promise<{ doc_id: string; status: string }> {
  const res = await fetch(`${API_BASE}/api/documents/${docId}/extract`, {
    method: "POST",
  });
  if (!res.ok) {
    const err = await res.json().catch(() => ({}));
    throw new Error((err as { detail?: string }).detail || "Extract failed");
  }
  return res.json();
}

export async function deleteDocument(docId: string): Promise<void> {
  const res = await fetch(`${API_BASE}/api/documents/${docId}`, {
    method: "DELETE",
  });
  if (!res.ok) {
    const err = await res.json().catch(() => ({}));
    throw new Error((err as { detail?: string }).detail || "Delete failed");
  }
}

export async function updateDocumentMetadata(
  docId: string,
  body: { name?: string; tags?: string[] }
): Promise<{ doc_id: string; status: string }> {
  const res = await fetch(`${API_BASE}/api/documents/${docId}/metadata`, {
    method: "PATCH",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(body),
  });
  if (!res.ok) {
    const err = await res.json().catch(() => ({}));
    throw new Error((err as { detail?: string }).detail || "Update failed");
  }
  return res.json();
}

export async function getHealth(): Promise<{ status: string }> {
  const res = await fetch(`${API_BASE}/health`, { cache: "no-store" });
  if (!res.ok) throw new Error("API unhealthy");
  return res.json();
}

export async function runChunk(docId: string): Promise<{ doc_id: string; status: string }> {
  const res = await fetch(`${API_BASE}/api/documents/${docId}/chunk`, {
    method: "POST",
  });
  if (!res.ok) {
    const err = await res.json().catch(() => ({}));
    throw new Error((err as { detail?: string }).detail || "Chunk failed");
  }
  return res.json();
}

export type VectorSummary = {
  total_chunks: number;
  distinct_documents: number;
  top_documents: { doc_id: string; chunk_count: number }[];
};

export async function vectorSummary(): Promise<VectorSummary> {
  const res = await fetch(`${API_BASE}/api/vector/summary`, { cache: "no-store" });
  if (!res.ok) throw new Error("Failed to get vector summary");
  return res.json();
}

export async function vectorListDocs(): Promise<{ doc_id: string; chunk_count: number }[]> {
  const res = await fetch(`${API_BASE}/api/vector/documents`, { cache: "no-store" });
  if (!res.ok) throw new Error("Failed to list vector docs");
  return res.json();
}

export async function vectorShowDoc(
  docId: string,
  maxChars?: number
): Promise<{ doc_id?: string; chunk_type?: string; page_refs?: unknown; content?: string }[]> {
  const url = new URL(`${API_BASE}/api/vector/documents/${docId}`);
  if (maxChars != null) url.searchParams.set("max_chars", String(maxChars));
  const res = await fetch(url.toString(), { cache: "no-store" });
  if (!res.ok) throw new Error("Failed to get doc chunks");
  return res.json();
}

export async function vectorSearch(
  query: string,
  k?: number,
  maxChars?: number
): Promise<{ id?: string; content?: string; doc_id?: string }[]> {
  const res = await fetch(`${API_BASE}/api/vector/search`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ query, k: k ?? 5, max_chars: maxChars ?? 400 }),
  });
  if (!res.ok) throw new Error("Search failed");
  return res.json();
}
