import TurndownService from "turndown";
import * as cheerio from "cheerio";

const turndownService = new TurndownService({
  headingStyle: "atx",
  codeBlockStyle: "fenced",
  bulletListMarker: "-",
});

// Only remove truly non-content elements
turndownService.remove(["script", "style", "noscript"]);

// Keep code blocks formatted nicely
turndownService.addRule("pre", {
  filter: "pre",
  replacement: (content, node) => {
    const element = node as Element;
    const code = element.querySelector("code");
    const language = code?.className?.match(/language-(\w+)/)?.[1] || "";
    return `\n\`\`\`${language}\n${content.trim()}\n\`\`\`\n`;
  },
});

export interface ExtractedContent {
  title: string;
  markdown: string;
  links: string[];
}

export function extractContent(html: string, baseUrl: string): ExtractedContent {
  const $ = cheerio.load(html);

  // Get the title
  const title = $("title").text().trim() || $("h1").first().text().trim() || "Untitled";

  // Only remove truly non-content elements - scripts, styles, and hidden elements
  $("script, style, noscript, [hidden], [aria-hidden='true']").remove();

  // Remove SVG elements (usually icons/graphics, not text content)
  $("svg").remove();

  // Get the ENTIRE body - leave nothing behind
  const bodyHtml = $("body").html() || "";

  // Convert to markdown
  const markdown = turndownService.turndown(bodyHtml);

  // Extract internal links for crawling (do this before we remove anything)
  const $fresh = cheerio.load(html);
  const links: string[] = [];
  const baseUrlObj = new URL(baseUrl);

  $fresh("a[href]").each((_, element) => {
    const href = $fresh(element).attr("href");
    if (!href) return;

    try {
      const absoluteUrl = new URL(href, baseUrl);
      // Only include links from the same domain
      if (absoluteUrl.hostname === baseUrlObj.hostname) {
        // Clean up the URL (remove hash, normalize)
        absoluteUrl.hash = "";
        const cleanUrl = absoluteUrl.href;
        if (!links.includes(cleanUrl)) {
          links.push(cleanUrl);
        }
      }
    } catch {
      // Invalid URL, skip
    }
  });

  return { title, markdown, links };
}

export function combineMarkdown(
  pages: Array<{ url: string; title: string; markdown: string }>
): string {
  const sections = pages.map((page) => {
    return `# ${page.title}\n\n**Source:** ${page.url}\n\n${page.markdown}`;
  });

  return sections.join("\n\n---\n\n");
}
