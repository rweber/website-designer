import * as cheerio from "cheerio";

export interface SitemapUrl {
  loc: string;
  lastmod?: string;
  priority?: string;
}

export async function fetchSitemap(baseUrl: string): Promise<string[]> {
  const urls: string[] = [];
  const baseUrlObj = new URL(baseUrl);
  const sitemapUrls = [
    `${baseUrlObj.origin}/sitemap.xml`,
    `${baseUrlObj.origin}/sitemap_index.xml`,
    `${baseUrlObj.origin}/sitemap-index.xml`,
  ];

  for (const sitemapUrl of sitemapUrls) {
    try {
      const response = await fetch(sitemapUrl, {
        headers: {
          "User-Agent": "Mozilla/5.0 (compatible; WebsiteExtractor/1.0)",
        },
      });

      if (!response.ok) continue;

      const xml = await response.text();
      const parsedUrls = parseSitemap(xml, baseUrlObj.hostname);
      urls.push(...parsedUrls);

      if (urls.length > 0) break;
    } catch {
      // Sitemap not found or error, continue
    }
  }

  return [...new Set(urls)]; // Remove duplicates
}

function parseSitemap(xml: string, targetHostname: string): string[] {
  const $ = cheerio.load(xml, { xmlMode: true });
  const urls: string[] = [];

  // Check for sitemap index (contains links to other sitemaps)
  $("sitemap loc").each((_, element) => {
    // For now, we'll just note these exist but not recurse
    // In a production app, you'd want to fetch these too
  });

  // Get regular URLs
  $("url loc").each((_, element) => {
    const url = $(element).text().trim();
    try {
      const urlObj = new URL(url);
      if (urlObj.hostname === targetHostname) {
        urls.push(url);
      }
    } catch {
      // Invalid URL
    }
  });

  return urls;
}

export async function fetchRobotsTxt(baseUrl: string): Promise<string[]> {
  const urls: string[] = [];
  const baseUrlObj = new URL(baseUrl);

  try {
    const response = await fetch(`${baseUrlObj.origin}/robots.txt`, {
      headers: {
        "User-Agent": "Mozilla/5.0 (compatible; WebsiteExtractor/1.0)",
      },
    });

    if (!response.ok) return urls;

    const text = await response.text();

    // Look for sitemap declarations in robots.txt
    const sitemapMatches = text.match(/Sitemap:\s*(.+)/gi);
    if (sitemapMatches) {
      for (const match of sitemapMatches) {
        const sitemapUrl = match.replace(/Sitemap:\s*/i, "").trim();
        try {
          const response = await fetch(sitemapUrl, {
            headers: {
              "User-Agent": "Mozilla/5.0 (compatible; WebsiteExtractor/1.0)",
            },
          });
          if (response.ok) {
            const xml = await response.text();
            const parsedUrls = parseSitemap(xml, baseUrlObj.hostname);
            urls.push(...parsedUrls);
          }
        } catch {
          // Sitemap fetch failed
        }
      }
    }
  } catch {
    // robots.txt not found or error
  }

  return [...new Set(urls)];
}
