import "jsr:@supabase/functions-js/edge-runtime.d.ts";
import { createClient } from "jsr:@supabase/supabase-js@2";

const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
  "Access-Control-Allow-Methods": "POST, OPTIONS",
};

function stripTags(raw: string): string {
  return raw
    .replace(/<!\[CDATA\[([\s\S]*?)\]\]>/g, "$1")
    .replace(/<[^>]+>/g, " ")
    .replace(/&amp;/g, "&")
    .replace(/&quot;/g, '"')
    .replace(/&#39;/g, "'")
    .replace(/&lt;/g, "<")
    .replace(/&gt;/g, ">")
    .replace(/\s+/g, " ")
    .trim();
}

function slugify(input: string): string {
  return input
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-|-$/g, "")
    .slice(0, 72);
}

function parseRssItems(xml: string, maxItems = 5) {
  const items: Array<{ title: string; link: string; summary: string; pubDate: string }> = [];
  const itemMatches = xml.match(/<item[\s\S]*?<\/item>/gi) || [];
  for (const block of itemMatches.slice(0, maxItems)) {
    const title = stripTags((block.match(/<title[^>]*>([\s\S]*?)<\/title>/i) || [])[1] || "");
    const link = stripTags((block.match(/<link[^>]*>([\s\S]*?)<\/link>/i) || [])[1] || "");
    const desc = stripTags((block.match(/<description[^>]*>([\s\S]*?)<\/description>/i) || [])[1] || "");
    const pubDate = stripTags((block.match(/<pubDate[^>]*>([\s\S]*?)<\/pubDate>/i) || [])[1] || "");
    if (title && link) {
      items.push({ title, link, summary: desc.slice(0, 320), pubDate });
    }
  }
  return items;
}

Deno.serve(async (req: Request) => {
  if (req.method === "OPTIONS") {
    return new Response("ok", { headers: corsHeaders });
  }

  try {
    const authHeader = req.headers.get("Authorization");
    if (!authHeader) {
      return new Response(JSON.stringify({ error: "Sign in required to refresh fashion feeds" }), {
        status: 401,
        headers: { ...corsHeaders, "Content-Type": "application/json" },
      });
    }

    const supabaseUrl = Deno.env.get("SUPABASE_URL")!;
    const anonKey = Deno.env.get("SUPABASE_ANON_KEY")!;
    const serviceRoleKey = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!;

    const userClient = createClient(supabaseUrl, anonKey, {
      global: { headers: { Authorization: authHeader } },
    });
    const { data: { user } } = await userClient.auth.getUser();
    if (!user) {
      return new Response(JSON.stringify({ error: "Unauthorized" }), {
        status: 401,
        headers: { ...corsHeaders, "Content-Type": "application/json" },
      });
    }

    const admin = createClient(supabaseUrl, serviceRoleKey);
    const { data: feeds } = await admin
      .from("mireva_content_feeds")
      .select("*")
      .eq("is_active", true);

    const results: Array<{ feed: string; status: string; inserted: number; error?: string }> = [];

    for (const feed of feeds || []) {
      try {
        const controller = new AbortController();
        const timer = setTimeout(() => controller.abort(), 7000);
        const res = await fetch(feed.feed_url, {
          signal: controller.signal,
          headers: { "User-Agent": "MIREVA-AI-Editorial-Fetcher/1.0" },
        });
        clearTimeout(timer);

        if (!res.ok) {
          throw new Error(`HTTP ${res.status}`);
        }
        const xml = await res.text();
        const parsed = parseRssItems(xml, 5);
        let inserted = 0;

        for (const item of parsed) {
          const slug = `feed-${slugify(feed.name)}-${slugify(item.title)}`;
          const { error: upsertErr } = await admin.from("mireva_editorial_articles").upsert(
            {
              slug,
              title: item.title,
              summary: item.summary || `Editorial dispatch from ${feed.name}.`,
              content: `${item.summary}\n\nSource attribution: ${feed.name}. Read the complete original article at ${item.link}.`,
              category: feed.category || "Fashion News",
              source_name: feed.name,
              source_url: item.link,
              image_url: "/assets/brand/mireva-hero-editorial.webp",
              is_published: true,
              published_at: item.pubDate ? new Date(item.pubDate).toISOString() : new Date().toISOString(),
              fetched_at: new Date().toISOString(),
            },
            { onConflict: "slug", ignoreDuplicates: true }
          );
          if (!upsertErr) inserted++;
        }

        await admin
          .from("mireva_content_feeds")
          .update({
            last_fetched_at: new Date().toISOString(),
            last_status: "ok",
            last_error: null,
          })
          .eq("id", feed.id);

        results.push({ feed: feed.name, status: "ok", inserted });
      } catch (feedErr) {
        const msg = feedErr instanceof Error ? feedErr.message : "Feed fetch failed";
        await admin
          .from("mireva_content_feeds")
          .update({
            last_fetched_at: new Date().toISOString(),
            last_status: "failed",
            last_error: msg,
          })
          .eq("id", feed.id);
        results.push({ feed: feed.name, status: "failed", inserted: 0, error: msg });
      }
    }

    return new Response(
      JSON.stringify({ refreshedAt: new Date().toISOString(), results }),
      { status: 200, headers: { ...corsHeaders, "Content-Type": "application/json" } }
    );
  } catch (err) {
    return new Response(
      JSON.stringify({ error: err instanceof Error ? err.message : "Feed refresh failed" }),
      { status: 500, headers: { ...corsHeaders, "Content-Type": "application/json" } }
    );
  }
});
