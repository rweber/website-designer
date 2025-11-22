import puppeteer, { Browser } from "puppeteer";
import { extractContent, combineMarkdown } from "./htmlToMarkdown";
import { fetchSitemap, fetchRobotsTxt } from "./sitemap";
import * as fs from "fs/promises";
import * as path from "path";

export interface PageResult {
  url: string;
  title: string;
  markdown: string;
}

export interface CrawlOptions {
  maxPages?: number;
  waitForJs?: boolean;
  timeout?: number;
}

const DEFAULT_OPTIONS: CrawlOptions = {
  maxPages: 50,
  waitForJs: true,
  timeout: 30000,
};

export async function crawlWebsite(
  startUrl: string,
  options: CrawlOptions = {}
): Promise<PageResult[]> {
  const opts = { ...DEFAULT_OPTIONS, ...options };
  const visited = new Set<string>();
  const toVisit: string[] = [];
  const results: PageResult[] = [];

  // Normalize the start URL
  const startUrlObj = new URL(startUrl);
  startUrlObj.hash = "";
  const normalizedStartUrl = startUrlObj.href;

  // Initialize queue with start URL
  toVisit.push(normalizedStartUrl);

  // Try to get URLs from sitemap and robots.txt
  console.log("Checking for sitemap...");
  const sitemapUrls = await fetchSitemap(startUrl);
  const robotsUrls = await fetchRobotsTxt(startUrl);

  // Add discovered URLs to the queue
  const discoveredUrls = [...new Set([...sitemapUrls, ...robotsUrls])];
  for (const url of discoveredUrls) {
    if (!toVisit.includes(url)) {
      toVisit.push(url);
    }
  }

  console.log(`Found ${discoveredUrls.length} URLs from sitemap/robots.txt`);

  // Launch browser
  let browser: Browser | null = null;

  try {
    browser = await puppeteer.launch({
      headless: true,
      args: ["--no-sandbox", "--disable-setuid-sandbox"],
    });

    while (toVisit.length > 0 && results.length < opts.maxPages!) {
      const url = toVisit.shift()!;

      // Skip if already visited
      const normalizedUrl = normalizeUrl(url);
      if (visited.has(normalizedUrl)) continue;
      visited.add(normalizedUrl);

      console.log(`Crawling: ${url}`);

      try {
        const page = await browser.newPage();

        // Set a reasonable viewport
        await page.setViewport({ width: 1280, height: 800 });

        // Set user agent
        await page.setUserAgent(
          "Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120.0.0.0 Safari/537.36"
        );

        // Navigate to the page
        await page.goto(url, {
          waitUntil: opts.waitForJs ? "networkidle2" : "domcontentloaded",
          timeout: opts.timeout,
        });

        // Wait a bit for any dynamic content
        if (opts.waitForJs) {
          await page.evaluate(() => new Promise((resolve) => setTimeout(resolve, 1000)));
        }

        // Get the rendered HTML
        const html = await page.content();
        await page.close();

        // Extract content and links
        const { title, markdown, links } = extractContent(html, url);

        results.push({ url, title, markdown });

        // Add new links to the queue
        for (const link of links) {
          const normalizedLink = normalizeUrl(link);
          if (!visited.has(normalizedLink) && !toVisit.includes(link)) {
            toVisit.push(link);
          }
        }
      } catch (error) {
        console.error(`Error crawling ${url}:`, error);
        // Continue with next URL
      }
    }
  } finally {
    if (browser) {
      await browser.close();
    }
  }

  return results;
}

function normalizeUrl(url: string): string {
  try {
    const urlObj = new URL(url);
    urlObj.hash = "";
    // Remove trailing slash for consistency
    let normalized = urlObj.href;
    if (normalized.endsWith("/")) {
      normalized = normalized.slice(0, -1);
    }
    return normalized;
  } catch {
    return url;
  }
}

export async function saveMarkdown(
  pages: PageResult[],
  baseUrl: string
): Promise<string> {
  const markdown = combineMarkdown(pages);

  // Create output directory
  const outputDir = path.join(process.cwd(), "output");
  await fs.mkdir(outputDir, { recursive: true });

  // Generate filename from domain
  const domain = new URL(baseUrl).hostname.replace(/\./g, "-");
  const timestamp = new Date().toISOString().split("T")[0];
  const filename = `${domain}-${timestamp}.md`;
  const filepath = path.join(outputDir, filename);

  await fs.writeFile(filepath, markdown, "utf-8");

  return filepath;
}
