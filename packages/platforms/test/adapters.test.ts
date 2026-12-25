import assert from "node:assert/strict";
import test from "node:test";
import { ALL_PLATFORMS } from "@smms/shared";
import {
  PlatformError,
  assertSafeHttpsUrl,
  createDefaultRegistry,
  redactSecrets,
  validateDiscordWebhookUrl,
} from "../src/index.js";

function jsonResponse(body: unknown, status = 200, headers: Record<string, string> = {}): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: { "Content-Type": "application/json", ...headers },
  });
}

test("default registry registers all 18 platforms across Tier 1, Tier 2, and Tier 3", () => {
  const registry = createDefaultRegistry();
  const ids = registry.list().map((a) => a.id).sort();
  assert.deepEqual(ids, [...ALL_PLATFORMS].sort());
});

test("assertSafeHttpsUrl blocks non-https, embedded creds, and private/local IPs", () => {
  assert.equal(assertSafeHttpsUrl("https://mastodon.social").hostname, "mastodon.social");
  assert.throws(() => assertSafeHttpsUrl("http://mastodon.social"));
  assert.throws(() => assertSafeHttpsUrl("https://user:pass@mastodon.social"));
  assert.throws(() => assertSafeHttpsUrl("https://localhost:3000"));
  assert.throws(() => assertSafeHttpsUrl("https://127.0.0.1/api"));
  assert.throws(() => assertSafeHttpsUrl("https://169.254.169.254/latest/meta-data"));
  assert.throws(() => assertSafeHttpsUrl("https://10.0.0.1"));
  assert.throws(() => assertSafeHttpsUrl("https://192.168.1.5"));
  assert.throws(() => assertSafeHttpsUrl("https://[::1]/test"));
});

test("validateDiscordWebhookUrl restricts host and path", () => {
  assert.equal(
    validateDiscordWebhookUrl("https://discord.com/api/webhooks/123/abc").hostname,
    "discord.com",
  );
  assert.throws(() => validateDiscordWebhookUrl("https://evil.example/api/webhooks/123/abc"));
  assert.throws(() => validateDiscordWebhookUrl("https://discord.com/api/v10/users/@me"));
});

test("redactSecrets masks telegram bot tokens, bearer/basic auth, and query keys", () => {
  const sample =
    "Failed https://api.telegram.org/bot123456:AA_secret_TOKEN/sendMessage Bearer xyz.jwt.abc Basic dXNlcjpwYXNz api_key=MYKEY";
  const redacted = redactSecrets(sample);
  assert.equal(redacted.includes("AA_secret_TOKEN"), false);
  assert.equal(redacted.includes("xyz.jwt.abc"), false);
  assert.equal(redacted.includes("dXNlcjpwYXNz"), false);
  assert.equal(redacted.includes("MYKEY"), false);
});

test("registry dryRun validates first and returns deterministic mock external ID", async () => {
  const registry = createDefaultRegistry();
  const res = await registry.publish(
    "bluesky",
    {
      idempotencyKey: "abcdef1234567890",
      format: "POST",
      caption: "Hello from SMMS!",
      firstCommentText: "Link in reply: https://example.com",
    },
    {},
    { dryRun: true },
  );
  assert.equal(res.dryRun, true);
  assert.equal(res.firstCommentPosted, true);
  assert.equal(res.externalPostId, "dryrun_bluesky_abcdef123456");

  await assert.rejects(
    () =>
      registry.publish(
        "bluesky",
        {
          idempotencyKey: "k1",
          format: "POST",
          caption: "x".repeat(301),
        },
        {},
        { dryRun: true },
      ),
    (err: unknown) => err instanceof PlatformError && err.retryable === false,
  );
});

test("Bluesky publishes post and first-comment reply", async () => {
  const calls: string[] = [];
  let recordCount = 0;
  const fetchImpl: typeof fetch = async (input) => {
    const url = String(input);
    calls.push(url);
    if (url.endsWith(".createSession")) {
      return jsonResponse({ did: "did:plc:abc", accessJwt: "jwt", handle: "smms.bsky.social" });
    }
    if (url.endsWith(".createRecord")) {
      recordCount += 1;
      if (recordCount === 1) {
        return jsonResponse({ uri: "at://did:plc:abc/app.bsky.feed.post/post1", cid: "cid1" });
      }
      return jsonResponse({ uri: "at://did:plc:abc/app.bsky.feed.post/reply1", cid: "cid2" });
    }
    throw new Error(`Unexpected URL: ${url}`);
  };

  const registry = createDefaultRegistry();
  const result = await registry.publish(
    "bluesky",
    {
      idempotencyKey: "idem-bsky",
      format: "POST",
      caption: "Namaste Bluesky!",
      firstCommentText: "Follow for updates",
    },
    { identifier: "smms.bsky.social", appPassword: "app-password" },
    { fetchImpl },
  );
  assert.equal(result.firstCommentPosted, true);
  assert.equal(result.externalUrl, "https://bsky.app/profile/smms.bsky.social/post/post1");
});

test("Mastodon sets Idempotency-Key and publishes first-comment reply", async () => {
  const seenHeaders: Array<Headers> = [];
  const fetchImpl: typeof fetch = async (_input, init) => {
    seenHeaders.push(new Headers(init?.headers));
    return jsonResponse({ id: `masto-${seenHeaders.length}`, url: "https://mastodon.social/@smms/1" });
  };

  const registry = createDefaultRegistry();
  const result = await registry.publish(
    "mastodon",
    {
      idempotencyKey: "masto-idem-1",
      format: "POST",
      caption: "Hello Fediverse",
      firstCommentText: "More details here",
    },
    { instanceUrl: "https://mastodon.social", accessToken: "tok" },
    { fetchImpl },
  );
  assert.equal(seenHeaders[0]?.get("Idempotency-Key"), "masto-idem-1");
  assert.equal(result.externalPostId, "masto-1");
  assert.equal(result.firstCommentPosted, true);
});

test("Telegram sends photo when image media exists and redacts token on failure", async () => {
  let lastUrl = "";
  const okFetch: typeof fetch = async (input) => {
    lastUrl = String(input);
    return jsonResponse({ ok: true, result: { message_id: 42, chat: { username: "mychan" } } });
  };

  const registry = createDefaultRegistry();
  const ok = await registry.publish(
    "telegram",
    {
      idempotencyKey: "tg-1",
      format: "POST",
      caption: "Photo update",
      media: [{ url: "https://cdn.example.com/a.jpg", mimeType: "image/jpeg" }],
    },
    { botToken: "9999:SUPER_SECRET_BOT", chatId: "@mychan" },
    { fetchImpl: okFetch },
  );
  assert.equal(lastUrl.endsWith("/sendPhoto"), true);
  assert.equal(ok.externalUrl, "https://t.me/mychan/42");

  const failFetch: typeof fetch = async () => {
    throw new Error("boom at https://api.telegram.org/bot9999:SUPER_SECRET_BOT/sendMessage");
  };
  await assert.rejects(
    () =>
      registry.publish(
        "telegram",
        { idempotencyKey: "tg-2", format: "POST", caption: "hi" },
        { botToken: "9999:SUPER_SECRET_BOT", chatId: "@mychan" },
        { fetchImpl: failFetch },
      ),
    (err: unknown) =>
      err instanceof PlatformError &&
      !err.message.includes("SUPER_SECRET_BOT") &&
      err.message.includes("<REDACTED>"),
  );
});

test("Discord, Dev.to, Hashnode, WordPress, Tumblr, and YouTube publish cleanly", async () => {
  const registry = createDefaultRegistry();

  const discord = await registry.publish(
    "discord",
    { idempotencyKey: "dc-1", format: "POST", caption: "Server update" },
    { webhookUrl: "https://discord.com/api/webhooks/1234/token" },
    {
      fetchImpl: async (input) => {
        assert.equal(String(input).includes("wait=true"), true);
        return jsonResponse({ id: "msg-99", channel_id: "ch-1" });
      },
    },
  );
  assert.equal(discord.externalPostId, "msg-99");

  const devto = await registry.publish(
    "devto",
    {
      idempotencyKey: "dv-1",
      format: "ARTICLE",
      title: "SMMS Architecture",
      caption: "# Hello Dev.to",
      tags: ["Node.js", "TypeScript"],
    },
    { apiKey: "devto-key" },
    { fetchImpl: async () => jsonResponse({ id: 777, url: "https://dev.to/u/smms" }) },
  );
  assert.equal(devto.externalPostId, "777");

  const hashnode = await registry.publish(
    "hashnode",
    {
      idempotencyKey: "hn-1",
      format: "ARTICLE",
      title: "SMMS on Hashnode",
      caption: "Markdown body",
      tags: ["web-dev"],
    },
    { accessToken: "hn-pat", publicationId: "pub-1" },
    {
      fetchImpl: async () =>
        jsonResponse({ data: { publishPost: { post: { id: "hn-post-1", url: "https://blog.example/1" } } } }),
    },
  );
  assert.equal(hashnode.externalPostId, "hn-post-1");

  const wp = await registry.publish(
    "wordpress",
    {
      idempotencyKey: "wp-1",
      format: "ARTICLE",
      title: "WordPress Post",
      caption: "<p>Hello WP</p>",
    },
    { siteUrl: "https://example.com", username: "admin", applicationPassword: "app-pw" },
    { fetchImpl: async () => jsonResponse({ id: 55, link: "https://example.com/?p=55" }) },
  );
  assert.equal(wp.externalPostId, "55");

  const tumblr = await registry.publish(
    "tumblr",
    {
      idempotencyKey: "tb-1",
      format: "POST",
      caption: "Tumblr hello",
      tags: ["design"],
    },
    { blogIdentifier: "smms.tumblr.com", accessToken: "tb-token" },
    { fetchImpl: async () => jsonResponse({ response: { id_string: "987654" } }) },
  );
  assert.equal(tumblr.externalPostId, "987654");

  let step = 0;
  const yt = await registry.publish(
    "youtube",
    {
      idempotencyKey: "yt-1",
      format: "SHORT",
      title: "Demo Short",
      caption: "Check this out",
      media: [{ url: "https://cdn.example.com/clip.mp4", mimeType: "video/mp4" }],
    },
    {
      refreshToken: "rt",
      clientId: "cid",
      clientSecret: "csec",
    },
    {
      fetchImpl: async () => {
        step += 1;
        if (step === 1) return jsonResponse({ access_token: "google-at" });
        if (step === 2) {
          return new Response("", {
            status: 200,
            headers: { location: "https://www.googleapis.com/upload/youtube/v3/videos?upload_id=abc" },
          });
        }
        if (step === 3) return new Response(new Uint8Array([1, 2, 3]), { status: 200 });
        return jsonResponse({ id: "ytVideoId1" });
      },
    },
  );
  assert.equal(yt.externalUrl, "https://www.youtube.com/watch?v=ytVideoId1");
});

test("registry preserves externalPostId when first comment fails to prevent double-posting", async () => {
  const registry = createDefaultRegistry();
  let callCount = 0;
  const result = await registry.publish(
    "mastodon",
    {
      idempotencyKey: "masto-partial-1",
      format: "POST",
      caption: "Parent succeeds",
      firstCommentText: "Reply fails",
    },
    { instanceUrl: "https://mastodon.social", accessToken: "tok" },
    {
      fetchImpl: async () => {
        callCount += 1;
        if (callCount === 1) {
          return jsonResponse({ id: "parent-42", url: "https://mastodon.social/@smms/42" });
        }
        return jsonResponse({ error: "rate limited" }, 429);
      },
    },
  );
  assert.equal(result.externalPostId, "parent-42");
  assert.equal(result.firstCommentPosted, false);
  assert.equal(typeof result.firstCommentError, "string");
});

test("Instagram, Facebook, Threads, LinkedIn, Pinterest, TikTok, X, Reddit, and WhatsApp Status work", async () => {
  const registry = createDefaultRegistry();

  let igCall = 0;
  const ig = await registry.publish(
    "instagram",
    {
      idempotencyKey: "ig-1",
      format: "REEL",
      caption: "Reel caption",
      firstCommentText: "Link in reply",
      media: [{ url: "https://cdn.example.com/reel.mp4", mimeType: "video/mp4" }],
    },
    { igUserId: "17841", accessToken: "ig-tok" },
    {
      fetchImpl: async () => {
        igCall += 1;
        if (igCall === 1) return jsonResponse({ id: "container-1" });
        if (igCall === 2) return jsonResponse({ id: "ig-media-1" });
        if (igCall === 3) return jsonResponse({ permalink: "https://instagram.com/reel/abc" });
        return jsonResponse({ id: "ig-comment-1" });
      },
    },
  );
  assert.equal(ig.externalPostId, "ig-media-1");
  assert.equal(ig.firstCommentPosted, true);
  assert.equal(ig.externalUrl, "https://instagram.com/reel/abc");

  const fb = await registry.publish(
    "facebook",
    {
      idempotencyKey: "fb-1",
      format: "POST",
      caption: "Page post",
      firstCommentText: "First comment",
    },
    { pageId: "9988", pageAccessToken: "fb-tok" },
    {
      fetchImpl: async () => jsonResponse({ id: "9988_1234" }),
    },
  );
  assert.equal(fb.externalPostId, "9988_1234");
  assert.equal(fb.firstCommentPosted, true);

  const threads = await registry.publish(
    "threads",
    {
      idempotencyKey: "th-1",
      format: "POST",
      caption: "Threads launch",
      firstCommentText: "Reply details",
    },
    { threadsUserId: "th-user", accessToken: "th-tok" },
    {
      fetchImpl: async () => jsonResponse({ id: "th-id-1" }),
    },
  );
  assert.equal(threads.externalPostId, "th-id-1");
  assert.equal(threads.firstCommentPosted, true);

  let liCall = 0;
  const li = await registry.publish(
    "linkedin",
    {
      idempotencyKey: "li-1",
      format: "POST",
      caption: "B2B insight",
      firstCommentText: "Read full breakdown",
    },
    { accessToken: "li-tok", authorUrn: "urn:li:person:123" },
    {
      fetchImpl: async () => {
        liCall += 1;
        if (liCall === 1) {
          return new Response("", { status: 201, headers: { "x-restli-id": "urn:li:share:555" } });
        }
        return jsonResponse({ id: "li-comment-1" });
      },
    },
  );
  assert.equal(li.externalPostId, "urn:li:share:555");
  assert.equal(li.firstCommentPosted, true);

  const pin = await registry.publish(
    "pinterest",
    {
      idempotencyKey: "pin-1",
      format: "POST",
      title: "Design guide",
      caption: "Checklist",
      media: [{ url: "https://cdn.example.com/pin.png", mimeType: "image/png" }],
    },
    { accessToken: "pin-tok", boardId: "board-1" },
    { fetchImpl: async () => jsonResponse({ id: "pin-77" }) },
  );
  assert.equal(pin.externalUrl, "https://www.pinterest.com/pin/pin-77/");

  const tiktok = await registry.publish(
    "tiktok",
    {
      idempotencyKey: "tt-1",
      format: "REEL",
      caption: "Quick clip",
      media: [{ url: "https://cdn.example.com/tt.mp4", mimeType: "video/mp4" }],
    },
    { accessToken: "tt-tok", mode: "inbox_draft" },
    { fetchImpl: async () => jsonResponse({ data: { publish_id: "tt-pub-1" }, error: { code: "ok" } }) },
  );
  assert.equal(tiktok.externalPostId, "tt-pub-1");

  const x = await registry.publish(
    "x",
    {
      idempotencyKey: "x-1",
      format: "POST",
      caption: "Zero-link main tweet to save API fees",
      firstCommentText: "Link: https://example.com",
    },
    { accessToken: "x-tok" },
    { fetchImpl: async () => jsonResponse({ data: { id: "18999" } }) },
  );
  assert.equal(x.externalUrl, "https://x.com/i/web/status/18999");
  assert.equal(x.firstCommentPosted, true);

  const reddit = await registry.publish(
    "reddit",
    {
      idempotencyKey: "rd-1",
      format: "POST",
      title: "Open scheduler architecture",
      caption: "Sharing our design.",
    },
    { accessToken: "rd-tok", subreddit: "r/webdev", userAgent: "smms/0.1" },
    { fetchImpl: async () => jsonResponse({ json: { errors: [], data: { name: "t3_xyz", url: "https://reddit.com/r/webdev/xyz" } } }) },
  );
  assert.equal(reddit.externalPostId, "t3_xyz");

  const wa = await registry.publish(
    "whatsapp_status",
    { idempotencyKey: "wa-123456789012", format: "STORY", caption: "Weekend update" },
    {},
  );
  assert.equal(wa.rawMeta?.handoffStatus, "handoff_pending");
});
