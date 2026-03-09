# Doc Refiner UI

Sleek Next.js UI for **Doc Refiner API** – submit documents, list status, view markdown, and run Q&A.

## Setup

```bash
npm install
```

Optional: copy `.env.example` to `.env` and set `NEXT_PUBLIC_API_BASE_URL` if the API is not at `http://localhost:8000`.

## Run

1. Start the Doc Refiner API (from `DocRefinery`: `uv run python ../doc_refiner_api/run_api.py`).
2. Start the UI:

```bash
npm run dev
```

Open [http://localhost:3000](http://localhost:3000). Submit a document by server path, open a document to see status and run queries.

## Stack

- Next.js 16 (App Router)
- Tailwind CSS v4
- shadcn-style components (Button, Input, Card, Label)
- TypeScript
