import { NextRequest, NextResponse } from "next/server";
import { crawlWebsite, saveMarkdown } from "@/lib/crawler";
import { combineMarkdown } from "@/lib/htmlToMarkdown";

export async function POST(request: NextRequest) {
  try {
    const body = await request.json();
    const { url, maxPages = 50 } = body;

    if (!url) {
      return NextResponse.json(
        { error: "URL is required" },
        { status: 400 }
      );
    }

    // Validate URL
    try {
      new URL(url);
    } catch {
      return NextResponse.json(
        { error: "Invalid URL format" },
        { status: 400 }
      );
    }

    console.log(`Starting crawl of ${url}`);

    // Crawl the website
    const pages = await crawlWebsite(url, { maxPages });

    if (pages.length === 0) {
      return NextResponse.json(
        { error: "No pages could be crawled" },
        { status: 400 }
      );
    }

    // Combine all markdown
    const markdown = combineMarkdown(pages);

    // Save to file
    const savedTo = await saveMarkdown(pages, url);

    return NextResponse.json({
      pages: pages.map((p) => ({
        url: p.url,
        title: p.title,
        markdown: p.markdown,
      })),
      markdown,
      savedTo,
    });
  } catch (error) {
    console.error("Crawl error:", error);
    return NextResponse.json(
      { error: error instanceof Error ? error.message : "An error occurred" },
      { status: 500 }
    );
  }
}
