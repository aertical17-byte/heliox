/* search proxy — Bing RSS, stripped to results */

function decodeXml(s = "") {
  return s
    .replace(/<!\[CDATA\[([\s\S]*?)\]\]>/g, "$1")
    .replace(/<[^>]+>/g, " ")
    .replace(/&nbsp;/gi, " ")
    .replace(/&amp;/gi, "&")
    .replace(/&lt;/gi, "<")
    .replace(/&gt;/gi, ">")
    .replace(/&quot;/gi, '"')
    .replace(/&#39;|&apos;/gi, "'")
    .replace(/&#x([0-9a-f]+);/gi, (_, h) => String.fromCodePoint(parseInt(h, 16)))
    .replace(/&#(\d+);/g, (_, n) => String.fromCodePoint(+n))
    .replace(/\s+/g, " ")
    .trim();
}

function pick(block, tag) {
  const m = block.match(new RegExp(`<${tag}[^>]*>([\\s\\S]*?)<\\/${tag}>`, "i"));
  return m ? decodeXml(m[1]) : "";
}

export default async function handler(req, res) {
  res.setHeader("cache-control", "public, s-maxage=300, stale-while-revalidate=3600");

  const q = String((req.query && req.query.q) || "").trim().slice(0, 200);
  if (!q) {
    res.status(400).json({ error: "missing query", results: [] });
    return;
  }

  try {
    const target = `https://www.bing.com/search?format=rss&setlang=en&cc=us&q=${encodeURIComponent(q)}`;
    const upstream = await fetch(target, {
      headers: {
        "user-agent":
          "Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0 Safari/537.36",
        accept: "application/rss+xml,application/xml,text/xml;q=0.9,*/*;q=0.8",
        "accept-language": "en-US,en;q=0.8",
      },
      signal: AbortSignal.timeout(9000),
    });
    if (!upstream.ok) throw new Error(`bing ${upstream.status}`);
    const xml = await upstream.text();

    const blocks = xml.split(/<item>/i).slice(1);
    const results = [];
    for (const block of blocks) {
      const title = pick(block, "title");
      const link = pick(block, "link");
      const snippet = pick(block, "description");
      if (!title || !/^https?:\/\//i.test(link)) continue;
      results.push({ title, url: link, snippet: snippet.slice(0, 300) });
      if (results.length >= 12) break;
    }

    res.status(200).json({ query: q, results });
  } catch {
    res.status(502).json({ error: "search unavailable", results: [] });
  }
}
