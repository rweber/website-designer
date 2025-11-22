"use client";

import { useState } from "react";

interface PageResult {
  url: string;
  title: string;
  markdown: string;
}

interface CrawlResult {
  pages: PageResult[];
  markdown: string;
  savedTo?: string;
}

export default function Home() {
  const [url, setUrl] = useState("");
  const [loading, setLoading] = useState(false);
  const [result, setResult] = useState<CrawlResult | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [status, setStatus] = useState<string>("");

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!url) return;

    setLoading(true);
    setError(null);
    setResult(null);
    setStatus("Starting crawl...");

    try {
      const response = await fetch("/api/crawl", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ url }),
      });

      const data = await response.json();

      if (!response.ok) {
        throw new Error(data.error || "Failed to crawl website");
      }

      setResult(data);
      setStatus(`Completed! Found ${data.pages.length} page(s)`);
    } catch (err) {
      setError(err instanceof Error ? err.message : "An error occurred");
      setStatus("");
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="min-h-screen bg-zinc-50 dark:bg-zinc-900">
      <div className="max-w-6xl mx-auto px-4 py-12">
        <header className="mb-12">
          <h1 className="text-4xl font-bold text-zinc-900 dark:text-white mb-2">
            Website Content Extractor
          </h1>
          <p className="text-zinc-600 dark:text-zinc-400">
            Enter a URL to extract content from a website and convert it to Markdown
          </p>
        </header>

        <form onSubmit={handleSubmit} className="mb-8">
          <div className="flex gap-4">
            <input
              type="url"
              value={url}
              onChange={(e) => setUrl(e.target.value)}
              placeholder="https://example.com"
              className="flex-1 px-4 py-3 rounded-lg border border-zinc-300 dark:border-zinc-700 bg-white dark:bg-zinc-800 text-zinc-900 dark:text-white placeholder-zinc-500 focus:outline-none focus:ring-2 focus:ring-blue-500"
              disabled={loading}
              required
            />
            <button
              type="submit"
              disabled={loading || !url}
              className="px-6 py-3 bg-blue-600 text-white rounded-lg font-medium hover:bg-blue-700 disabled:opacity-50 disabled:cursor-not-allowed transition-colors"
            >
              {loading ? "Extracting..." : "Extract Content"}
            </button>
          </div>
        </form>

        {status && (
          <div className="mb-4 text-sm text-zinc-600 dark:text-zinc-400">
            {loading && (
              <span className="inline-block w-4 h-4 mr-2 border-2 border-blue-500 border-t-transparent rounded-full animate-spin" />
            )}
            {status}
          </div>
        )}

        {error && (
          <div className="mb-8 p-4 bg-red-100 dark:bg-red-900/30 border border-red-300 dark:border-red-700 rounded-lg text-red-700 dark:text-red-400">
            {error}
          </div>
        )}

        {result && (
          <div className="space-y-8">
            {result.savedTo && (
              <div className="p-4 bg-green-100 dark:bg-green-900/30 border border-green-300 dark:border-green-700 rounded-lg text-green-700 dark:text-green-400">
                Markdown saved to: <code className="font-mono">{result.savedTo}</code>
              </div>
            )}

            <div className="border border-zinc-200 dark:border-zinc-700 rounded-lg overflow-hidden">
              <div className="bg-zinc-100 dark:bg-zinc-800 px-4 py-2 border-b border-zinc-200 dark:border-zinc-700">
                <h2 className="font-semibold text-zinc-900 dark:text-white">
                  Pages Found ({result.pages.length})
                </h2>
              </div>
              <div className="p-4 bg-white dark:bg-zinc-800/50">
                <ul className="space-y-2">
                  {result.pages.map((page, i) => (
                    <li key={i} className="text-sm">
                      <a
                        href={page.url}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="text-blue-600 dark:text-blue-400 hover:underline"
                      >
                        {page.title || page.url}
                      </a>
                      <span className="text-zinc-500 ml-2">({page.url})</span>
                    </li>
                  ))}
                </ul>
              </div>
            </div>

            <div className="border border-zinc-200 dark:border-zinc-700 rounded-lg overflow-hidden">
              <div className="bg-zinc-100 dark:bg-zinc-800 px-4 py-2 border-b border-zinc-200 dark:border-zinc-700">
                <h2 className="font-semibold text-zinc-900 dark:text-white">
                  Extracted Markdown
                </h2>
              </div>
              <div className="p-4 bg-white dark:bg-zinc-800/50 max-h-[600px] overflow-auto">
                <pre className="text-sm text-zinc-800 dark:text-zinc-200 whitespace-pre-wrap font-mono">
                  {result.markdown}
                </pre>
              </div>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
