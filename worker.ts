export interface Env {
  ASSETS: { fetch(input: Request | string): Promise<Response> };
  EXPO_PUBLIC_SUPABASE_URL?: string;
  EXPO_PUBLIC_SUPABASE_PUBLISHABLE_KEY?: string;
}

const BASE_URL = "https://postrama.com";
const DEFAULT_SUPABASE_URL = "https://hldbyogphaqdgzuycauc.supabase.co";
const DEFAULT_SUPABASE_KEY = "sb_publishable_PcNau2EQABj9eyxNqCQL1g_w2qfYhAJ";

const UUID_RE =
  /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

const NOINDEX_PREFIXES = [
  "/admin",
  "/auth",
  "/messages",
  "/notifications",
  "/journal",
  "/compose",
  "/reset-password",
];

interface SeoPayload {
  title: string;
  description: string;
  canonical: string;
  image?: string | null;
  type?: string;
  jsonLd?: Record<string, unknown>;
  fallbackHtml?: string;
  noindex?: boolean;
}

function escapeHtml(value: string): string {
  return value
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#39;");
}

function truncate(text: string | null | undefined, max = 160): string {
  if (!text) return "";
  const cleaned = text.replace(/<[^>]+>/g, " ").replace(/\s+/g, " ").trim();
  if (cleaned.length <= max) return cleaned;
  return `${cleaned.slice(0, max - 1).trimEnd()}…`;
}

function safeJsonLd(data: Record<string, unknown>): string {
  return JSON.stringify(data).replace(/</g, "\\u003c");
}

function getSupabaseConfig(env: Env): { url: string; key: string } {
  return {
    url: (env.EXPO_PUBLIC_SUPABASE_URL || DEFAULT_SUPABASE_URL).replace(/\/$/, ""),
    key: env.EXPO_PUBLIC_SUPABASE_PUBLISHABLE_KEY || DEFAULT_SUPABASE_KEY,
  };
}

async function supabaseGet<T>(
  env: Env,
  path: string
): Promise<T[] | null> {
  const { url, key } = getSupabaseConfig(env);
  try {
    const res = await fetch(`${url}/rest/v1/${path}`, {
      headers: {
        apikey: key,
        Authorization: `Bearer ${key}`,
        Accept: "application/json",
      },
      cf: { cacheTtl: 300, cacheEverything: true },
    } as RequestInit);
    if (!res.ok) return null;
    const data = await res.json();
    return Array.isArray(data) ? (data as T[]) : null;
  } catch {
    return null;
  }
}

const STATIC_SEO: Record<string, { title: string; description: string }> = {
  "/": {
    title: "Postrama — Posts, Communities, Blogs, Videos & Live",
    description:
      "Postrama is an all-in-one creator platform for posts, communities, blogs, videos, clips, live streams, and weekly competitions.",
  },
  "/landing": {
    title: "Postrama — All-in-One Creator Platform",
    description:
      "Join Postrama to share posts, build communities, write long-form blogs, upload videos and clips, go live, and compete for prizes.",
  },
  "/feed": {
    title: "Feed — Postrama",
    description:
      "Discover the latest posts, videos, communities, and trending creator conversations on Postrama.",
  },
  "/blog": {
    title: "Blog — Postrama",
    description:
      "Read long-form articles, stories, tutorials, and essays published by creators on Postrama Blog.",
  },
  "/video": {
    title: "Videos — Postrama",
    description:
      "Watch and upload creator videos, playlists, and channels on Postrama Videos.",
  },
  "/video/reels": {
    title: "Clips — Postrama",
    description:
      "Swipe through short vertical creator clips on Postrama.",
  },
  "/live": {
    title: "Live Streams — Postrama",
    description:
      "Watch live creator streams and join multi-guest stages on Postrama Live.",
  },
  "/compete": {
    title: "Compete — Postrama",
    description:
      "Enter weekly Postrama creator competitions, climb the rankings, and win real prizes.",
  },
  "/communities": {
    title: "Communities — Postrama",
    description:
      "Explore and join creator communities around topics you love on Postrama.",
  },
  "/trending": {
    title: "Trending — Postrama",
    description:
      "See what posts, videos, and tags are trending right now on Postrama.",
  },
  "/leaderboards": {
    title: "Leaderboards — Postrama",
    description:
      "See the top creators, communities, and competition winners on Postrama.",
  },
  "/achievements": {
    title: "Badges & Achievements — Postrama",
    description:
      "Earn badges and track your creator milestones on Postrama.",
  },
  "/itch": {
    title: "Itch — Postrama",
    description:
      "Quick anonymous and candid prompts from the Postrama community.",
  },
  "/about": {
    title: "About — Postrama",
    description:
      "Learn about Postrama and our mission to bring posts, communities, blogs, videos, and live streams together.",
  },
  "/contact": {
    title: "Contact — Postrama",
    description:
      "Get in touch with the Postrama team for support, feedback, or partnerships.",
  },
  "/guidelines": {
    title: "Community Guidelines — Postrama",
    description:
      "Read the Postrama community guidelines to help keep the platform safe and welcoming.",
  },
  "/terms": {
    title: "Terms of Service — Postrama",
    description: "Read the Postrama Terms of Service.",
  },
  "/privacy": {
    title: "Privacy Policy — Postrama",
    description:
      "Learn how Postrama collects, protects, retains, and deletes your data.",
  },
};

async function resolveSeo(pathname: string, env: Env): Promise<SeoPayload | null> {
  if (NOINDEX_PREFIXES.some((p) => pathname === p || pathname.startsWith(`${p}/`))) {
    return {
      title: "Postrama",
      description: "Postrama — Share posts, communities, blogs, and videos.",
      canonical: `${BASE_URL}${pathname}`,
      noindex: true,
    };
  }

  const normalized = pathname !== "/" ? pathname.replace(/\/+$/, "") : "/";
  const staticEntry = STATIC_SEO[normalized];
  if (staticEntry) {
    return {
      title: staticEntry.title,
      description: staticEntry.description,
      canonical: `${BASE_URL}${normalized}`,
      image: `${BASE_URL}/icon-512.png`,
      type: "website",
      ...(normalized === "/"
        ? {
            jsonLd: {
              "@context": "https://schema.org",
              "@type": "WebSite",
              name: "Postrama",
              url: `${BASE_URL}/`,
              description: staticEntry.description,
            },
          }
        : {}),
    };
  }

  // /blog/<slug-or-id>
  const blogMatch = pathname.match(/^\/blog\/([^/]+)$/);
  if (
    blogMatch &&
    !["archive", "write", "author", "category"].includes(blogMatch[1])
  ) {
    const idOrSlug = decodeURIComponent(blogMatch[1]);
    const col = UUID_RE.test(idOrSlug) ? "id" : "slug";
    const rows = await supabaseGet<any>(
      env,
      `articles?select=id,slug,title,summary,meta_description,content,cover_url,cover_image_url,published_at,updated_at&${col}=eq.${encodeURIComponent(idOrSlug)}&status=eq.published&limit=1`
    );
    const article = rows?.[0];
    if (!article) return null;
    const slug = article.slug || article.id;
    const desc =
      truncate(article.meta_description || article.summary || article.content, 160) ||
      "Read this article on Postrama.";
    const image = article.cover_image_url || article.cover_url || null;
    const canonical = `${BASE_URL}/blog/${encodeURIComponent(slug)}`;
    return {
      title: `${article.title} — Blog | Postrama`,
      description: desc,
      canonical,
      image,
      type: "article",
      jsonLd: {
        "@context": "https://schema.org",
        "@type": "BlogPosting",
        headline: article.title,
        description: desc,
        url: canonical,
        ...(image ? { image: [image] } : {}),
        ...(article.published_at ? { datePublished: article.published_at } : {}),
        ...(article.updated_at ? { dateModified: article.updated_at } : {}),
        publisher: {
          "@type": "Organization",
          name: "Postrama",
          url: BASE_URL,
        },
      },
      fallbackHtml: `<article><h1>${escapeHtml(article.title)}</h1><p>${escapeHtml(desc)}</p><a href="${BASE_URL}/blog">More on Postrama Blog</a></article>`,
    };
  }

  // /community/<slug-or-id>
  const commMatch = pathname.match(/^\/community\/([^/]+)$/);
  if (commMatch && commMatch[1] !== "postrama") {
    const idOrSlug = decodeURIComponent(commMatch[1]);
    const col = UUID_RE.test(idOrSlug) ? "id" : "slug";
    const rows = await supabaseGet<any>(
      env,
      `communities?select=id,slug,name,description,visibility,is_banned,updated_at&${col}=eq.${encodeURIComponent(idOrSlug)}&visibility=eq.public&is_banned=eq.false&limit=1`
    );
    const comm = rows?.[0];
    if (!comm) return null;
    const slug = comm.slug || comm.id;
    const desc =
      truncate(comm.description, 160) ||
      `Join the ${comm.name} community on Postrama.`;
    const canonical = `${BASE_URL}/community/${encodeURIComponent(slug)}`;
    return {
      title: `${comm.name} — Community | Postrama`,
      description: desc,
      canonical,
      type: "website",
      jsonLd: {
        "@context": "https://schema.org",
        "@type": "CollectionPage",
        name: comm.name,
        description: desc,
        url: canonical,
      },
      fallbackHtml: `<section><h1>${escapeHtml(comm.name)}</h1><p>${escapeHtml(desc)}</p></section>`,
    };
  }

  // /post/<slug-or-id> or /video/<slug-or-id>
  const postOrVideoMatch = pathname.match(/^\/(post|video)\/([^/]+)$/);
  if (
    postOrVideoMatch &&
    !(postOrVideoMatch[1] === "video" && ["reels", "settings", "upload", "channel"].includes(postOrVideoMatch[2]))
  ) {
    const kind = postOrVideoMatch[1] as "post" | "video";
    const idOrSlug = decodeURIComponent(postOrVideoMatch[2]);
    const col = UUID_RE.test(idOrSlug) ? "id" : "slug";
    const rows = await supabaseGet<any>(
      env,
      `posts?select=id,slug,title,content,media_type,media_urls,thumbnail_url,video_duration,created_at,updated_at,subscribers_only,community_id&${col}=eq.${encodeURIComponent(idOrSlug)}&subscribers_only=eq.false&limit=1`
    );
    const post = rows?.[0];
    if (!post) return null;
    // Never expose private community post content via edge HTML
    if (post.community_id) {
      const comms = await supabaseGet<any>(
        env,
        `communities?select=visibility,is_banned&id=eq.${encodeURIComponent(post.community_id)}&limit=1`
      );
      const comm = comms?.[0];
      if (!comm || comm.visibility !== "public" || comm.is_banned) return null;
    }
    const slug = post.slug || post.id;
    const heading =
      post.title?.trim() || truncate(post.content, 65) || (kind === "video" ? "Video" : "Post");
    const desc = truncate(post.content, 160) || `${heading} on Postrama.`;
    const image =
      post.thumbnail_url ||
      (Array.isArray(post.media_urls) && post.media_type !== "video" ? post.media_urls[0] : null);
    const isVideo = kind === "video" || post.media_type === "video";
    const canonical = `${BASE_URL}/${isVideo ? "video" : "post"}/${encodeURIComponent(slug)}`;

    const jsonLd: Record<string, unknown> = isVideo
      ? {
          "@context": "https://schema.org",
          "@type": "VideoObject",
          name: heading,
          description: desc,
          url: canonical,
          ...(image ? { thumbnailUrl: [image] } : {}),
          ...(post.created_at ? { uploadDate: post.created_at } : {}),
          ...(post.video_duration ? { duration: `PT${Math.max(1, Math.round(post.video_duration))}S` } : {}),
          ...(Array.isArray(post.media_urls) && post.media_urls[0]
            ? { contentUrl: post.media_urls[0] }
            : {}),
        }
      : {
          "@context": "https://schema.org",
          "@type": "DiscussionForumPosting",
          headline: heading,
          text: desc,
          url: canonical,
          ...(image ? { image: [image] } : {}),
          ...(post.created_at ? { datePublished: post.created_at } : {}),
          ...(post.updated_at ? { dateModified: post.updated_at } : {}),
        };

    return {
      title: `${heading} | Postrama`,
      description: desc,
      canonical,
      image,
      type: isVideo ? "video.other" : "article",
      jsonLd,
      fallbackHtml: `<article><h1>${escapeHtml(heading)}</h1><p>${escapeHtml(desc)}</p></article>`,
    };
  }

  // /compete/<slug-or-id>
  const competeMatch = pathname.match(/^\/compete\/([^/]+)$/);
  if (competeMatch) {
    const idOrSlug = decodeURIComponent(competeMatch[1]);
    const col = UUID_RE.test(idOrSlug) ? "id" : "slug";
    const rows = await supabaseGet<any>(
      env,
      `competitions?select=id,slug,title,description,start_date,end_date,published_at&${col}=eq.${encodeURIComponent(idOrSlug)}&published_at=not.is.null&limit=1`
    );
    const comp = rows?.[0];
    if (!comp) return null;
    const slug = comp.slug || comp.id;
    const desc = truncate(comp.description, 160) || `Join ${comp.title} on Postrama Compete.`;
    const canonical = `${BASE_URL}/compete/${encodeURIComponent(slug)}`;
    return {
      title: `${comp.title} — Compete | Postrama`,
      description: desc,
      canonical,
      type: "website",
      jsonLd: {
        "@context": "https://schema.org",
        "@type": "Event",
        name: comp.title,
        description: desc,
        url: canonical,
        startDate: comp.start_date,
        endDate: comp.end_date,
        organizer: {
          "@type": "Organization",
          name: "Postrama",
          url: BASE_URL,
        },
      },
      fallbackHtml: `<section><h1>${escapeHtml(comp.title)}</h1><p>${escapeHtml(desc)}</p></section>`,
    };
  }

  return null;
}

function injectSeo(html: string, seo: SeoPayload): string {
  const tags: string[] = [];
  if (seo.noindex) {
    tags.push(`<meta name="robots" content="noindex, nofollow" />`);
  } else {
    tags.push(`<meta name="description" content="${escapeHtml(seo.description)}" />`);
    tags.push(`<link rel="canonical" href="${escapeHtml(seo.canonical)}" />`);
    tags.push(`<meta property="og:title" content="${escapeHtml(seo.title)}" />`);
    tags.push(`<meta property="og:description" content="${escapeHtml(seo.description)}" />`);
    tags.push(`<meta property="og:url" content="${escapeHtml(seo.canonical)}" />`);
    tags.push(`<meta property="og:type" content="${escapeHtml(seo.type || "website")}" />`);
    tags.push(`<meta property="og:site_name" content="Postrama" />`);
    tags.push(`<meta name="twitter:card" content="${seo.image ? "summary_large_image" : "summary"}" />`);
    tags.push(`<meta name="twitter:title" content="${escapeHtml(seo.title)}" />`);
    tags.push(`<meta name="twitter:description" content="${escapeHtml(seo.description)}" />`);
    if (seo.image) {
      tags.push(`<meta property="og:image" content="${escapeHtml(seo.image)}" />`);
      tags.push(`<meta name="twitter:image" content="${escapeHtml(seo.image)}" />`);
    }
    if (seo.jsonLd) {
      tags.push(
        `<script type="application/ld+json">${safeJsonLd(seo.jsonLd)}</script>`
      );
    }
  }

  // Strip default homepage SEO tags before injecting route-specific tags so there are no duplicates
  let output = html
    .replace(/<meta\s+name="description"[^>]*>/gi, "")
    .replace(/<link\s+rel="canonical"[^>]*>/gi, "")
    .replace(/<meta\s+property="og:[^"]*"[^>]*>/gi, "")
    .replace(/<meta\s+name="twitter:[^"]*"[^>]*>/gi, "")
    .replace(/<script\s+type="application\/ld\+json">[\s\S]*?<\/script>/gi, "");

  output = output.replace(
    /<title>[^<]*<\/title>/i,
    `<title>${escapeHtml(seo.title)}</title>`
  );
  output = output.replace("</head>", `${tags.join("\n    ")}\n  </head>`);
  return output;
}

export default {
  async fetch(
    request: Request,
    env: Env,
    ctx: { waitUntil(promise: Promise<unknown>): void }
  ): Promise<Response> {
    const url = new URL(request.url);
    const { pathname } = url;

    // Live sitemap.xml cached at Cloudflare edge for 8 hours (28800s) via Cache API
    if (pathname === "/sitemap.xml") {
      const cache = (caches as unknown as { default: Cache }).default;
      const cacheKey = new Request(`${BASE_URL}/sitemap.xml`, { method: "GET" });
      const cached = await cache.match(cacheKey);
      if (cached) {
        const hitHeaders = new Headers(cached.headers);
        hitHeaders.set("X-Sitemap-Cache", "HIT");
        return new Response(cached.body, {
          status: cached.status,
          headers: hitHeaders,
        });
      }

      const { url: supabaseUrl } = getSupabaseConfig(env);
      const upstream = await fetch(`${supabaseUrl}/functions/v1/generate-sitemap`);
      if (upstream.ok) {
        const xml = await upstream.text();
        const response = new Response(xml, {
          status: 200,
          headers: {
            "Content-Type": "application/xml; charset=utf-8",
            "Cache-Control": "public, max-age=28800, s-maxage=28800",
            "X-Sitemap-Cache": "MISS",
          },
        });
        ctx.waitUntil(cache.put(cacheKey, response.clone()));
        return response;
      }
      return new Response("Sitemap temporarily unavailable", { status: 502 });
    }

    const assetResponse = await env.ASSETS.fetch(request);
    const contentType = assetResponse.headers.get("content-type") || "";
    if (!contentType.includes("text/html")) {
      return assetResponse;
    }

    const seo = await resolveSeo(pathname, env);
    if (!seo) {
      return assetResponse;
    }

    const html = await assetResponse.text();
    const enriched = injectSeo(html, seo);
    const headers = new Headers(assetResponse.headers);
    headers.set("Content-Type", "text/html; charset=utf-8");
    headers.set(
      "Cache-Control",
      seo.noindex ? "no-store" : "public, max-age=300"
    );
    return new Response(enriched, {
      status: assetResponse.status,
      headers,
    });
  },
};
