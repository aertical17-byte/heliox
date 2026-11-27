/* text reader proxy — turns a URL into readable markdown */

const BLOCKED_HOSTS = /^(localhost|127\.|10\.|192\.168\.|169\.254\.|0\.0\.0\.0|\[::1\]|::1)/i;

function safeTarget(raw) {
  if (!raw || typeof raw !== "string") return null;
  let u;
  try {
    u = new URL(raw);
  } catch {
    return null;
  }
  if (u.protocol !== "http:" && u.protocol !== "https:") return null;
  const host = u.hostname.toLowerCase();
  if (!host || BLOCKED_HOSTS.test(host) || host.endsWith(".local") || host.endsWith(".internal")) return null;
  if (/^172\.(1[6-9]|2\d|3[01])\./.test(host)) return null;
  if (u.port && u.port !== "80" && u.port !== "443") return null;
  return u.toString();
}

function decodeEntities(s = "") {
  return s
    .replace(/&nbsp;/gi, " ")
    .replace(/&amp;/gi, "&")
    .replace(/&lt;/gi, "<")
    .replace(/&gt;/gi, ">")
    .replace(/&quot;/gi, '"')
    .replace(/&#39;|&apos;/gi, "'")
    .replace(/&#x([0-9a-f]+);/gi, (_, h) => String.fromCodePoint(parseInt(h, 16)))
    .replace(/&#(\d+);/g, (_, n) => String.fromCodePoint(+n));
}

function crudeText(html) {
  let body = html
    .replace(/<script[\s\S]*?<\/script>/gi, " ")
    .replace(/<style[\s\S]*?<\/style>/gi, " ")
    .replace(/<noscript[\s\S]*?<\/noscript>/gi, " ")
    .replace(/<svg[\s\S]*?<\/svg>/gi, " ")
    .replace(/<nav[\s\S]*?<\/nav>/gi, " ")
    .replace(/<footer[\s\S]*?<\/footer>/gi, " ")
    .replace(/<header[\s\S]*?<\/header>/gi, " ");
  body = body.replace(/<(br|\/p|\/div|\/section|\/article|\/h[1-6]|\/li|\/tr)[^>]*>/gi, "\n");
  body = body.replace(/<[^>]+>/g, " ");
  body = decodeEntities(body);
  return body
    .split("\n")
    .map((line) => line.replace(/[ \t]+/g, " ").trim())
    .filter((line, i, arr) => line || (arr[i - 1] && arr[i - 1] !== ""))
    .join("\n")
    .replace(/\n{3,}/g, "\n\n")
    .trim();
}

async function viaJina(url) {
  const res = await fetch(`https://r.jina.ai/${url}`, {
    headers: {
      accept: "text/plain",
      "user-agent": "heliox-reader/0.1 (+interface study)",
    },
    signal: AbortSignal.timeout(13000),
  });
  if (!res.ok) throw new Error(`reader ${res.status}`);
  const text = await res.text();
  if (!text || text.length < 40) throw new Error("reader empty");

  let title = "";
  const tm = text.match(/^Title:\s*(.+)$/m);
  if (tm) title = tm[1].trim();

  let content = text;
  const marker = text.indexOf("Markdown Content:");
  if (marker >= 0) content = text.slice(marker + "Markdown Content:".length).trim();
  if (!content) throw new Error("reader empty");

  return { title, content: content.slice(0, 140000) };
}

async function viaDirect(url) {
  const res = await fetch(url, {
    headers: {
      "user-agent":
        "Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0 Safari/537.36",
      accept: "text/html,application/xhtml+xml,text/plain;q=0.9,*/*;q=0.8",
      "accept-language": "en-US,en;q=0.8",
    },
    redirect: "follow",
    signal: AbortSignal.timeout(9000),
  });
  if (!res.ok) throw new Error(`site ${res.status}`);
  const type = res.headers.get("content-type") || "";
  if (!/text\/html|text\/plain|application\/xhtml/i.test(type)) throw new Error("not text");
  const html = await res.text();
  const title = decodeEntities((html.match(/<title[^>]*>([\s\S]*?)<\/title>/i) || [])[1] || "").trim();
  const content = crudeText(html).slice(0, 120000);
  if (!content) throw new Error("empty page");
  return { title, content, fallback: true };
}

export default async function handler(req, res) {
  res.setHeader("cache-control", "public, s-maxage=900, stale-while-revalidate=86400");

  const url = safeTarget(req.query && req.query.url);
  if (!url) {
    res.status(400).json({ error: "invalid url" });
    return;
  }

  try {
    const data = await viaJina(url);
    res.status(200).json({ url, ...data });
    return;
  } catch {
    /* fall through */
  }

  try {
    const data = await viaDirect(url);
    res.status(200).json({ url, ...data });
  } catch {
    res.status(502).json({ error: "unreachable" });
  }
}
