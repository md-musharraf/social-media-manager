import type { PlatformId } from "@smms/shared";

export type RepurposeLanguage = "hinglish" | "english" | "hindi";

export interface RepurposeInput {
  sourceText: string;
  platforms: readonly PlatformId[];
  language?: RepurposeLanguage;
  toneSummary?: string;
  cta?: string;
  linkUrl?: string;
  hashtags?: readonly string[];
}

export interface RepurposedDraft {
  platform: PlatformId;
  caption: string;
  firstCommentText?: string;
  notes: string;
}

export interface RepurposeOutput {
  mode: "gemini" | "local_template";
  drafts: RepurposedDraft[];
}

function truncateClean(text: string, maxLen: number): string {
  if (text.length <= maxLen) return text;
  return `${text.slice(0, Math.max(0, maxLen - 1)).trimEnd()}…`;
}

function buildLocalDraft(platform: PlatformId, input: RepurposeInput): RepurposedDraft {
  const clean = input.sourceText.trim().replace(/\s+/g, " ");
  const lang = input.language ?? "hinglish";
  const tags = (input.hashtags ?? []).slice(0, 5).join(" ");
  const cta =
    input.cta?.trim() ||
    (lang === "hindi"
      ? "अपने विचार कमेंट में लिखें।"
      : lang === "english"
        ? "Share your takeaway below."
        : "Apna take comments mein batao.");
  const linkComment = input.linkUrl?.trim() ? `Link: ${input.linkUrl.trim()}` : undefined;

  switch (platform) {
    case "linkedin":
      return {
        platform,
        caption: truncateClean(
          `${clean}\n\nKey takeaway:\n- Solve one real bottleneck before adding extras\n- Test with a small batch first\n\n${cta}${tags ? `\n\n${tags}` : ""}`,
          3000,
        ),
        firstCommentText: linkComment,
        notes: "Structured line breaks with link pushed to first comment to preserve reach.",
      };
    case "instagram":
      return {
        platform,
        caption: truncateClean(
          `${clean}\n\n${cta}${tags ? `\n\n${tags}` : ""}`,
          2200,
        ),
        firstCommentText: linkComment,
        notes: "Compact hook + CTA; save hashtags for caption tail and links for first comment.",
      };
    case "x":
      return {
        platform,
        caption: truncateClean(`${clean}`, 280),
        firstCommentText: linkComment,
        notes: "Kept link-free in the main post to avoid the higher X API URL posting cost ($0.20 vs $0.015).",
      };
    case "threads":
      return {
        platform,
        caption: truncateClean(`${clean}\n\n${cta}`, 500),
        firstCommentText: linkComment,
        notes: "Conversational single-thread opener under 500 chars.",
      };
    case "bluesky":
      return {
        platform,
        caption: truncateClean(clean, 300),
        firstCommentText: linkComment,
        notes: "Fitted within the 300-character AT Protocol limit.",
      };
    case "mastodon":
      return {
        platform,
        caption: truncateClean(`${clean}${tags ? `\n\n${tags}` : ""}`, 500),
        firstCommentText: linkComment,
        notes: "Fitted within default 500-character instance limit with hashtags.",
      };
    case "youtube":
      return {
        platform,
        caption: truncateClean(`${clean}\n\n${cta}\n#Shorts${tags ? ` ${tags}` : ""}`, 5000),
        notes: "Added #Shorts tag for vertical feed indexing.",
      };
    case "devto":
    case "hashnode":
    case "wordpress":
      return {
        platform,
        caption: `## Summary\n\n${clean}\n\n## Next step\n\n${cta}${input.linkUrl ? `\n\nReference: ${input.linkUrl}` : ""}`,
        notes: "Formatted as clean markdown sections ready for title and canonical URL.",
      };
    default:
      return {
        platform,
        caption: truncateClean(`${clean}${cta ? `\n\n${cta}` : ""}`, 700),
        firstCommentText: linkComment,
        notes: "Concise native draft adapted for channel length.",
      };
  }
}

export async function repurposeContent(
  input: RepurposeInput,
  options: { geminiApiKey?: string; fetchImpl?: typeof fetch } = {},
): Promise<RepurposeOutput> {
  const apiKey = options.geminiApiKey?.trim();
  if (!apiKey) {
    return {
      mode: "local_template",
      drafts: input.platforms.map((platform) => buildLocalDraft(platform, input)),
    };
  }

  const fetcher = options.fetchImpl ?? fetch;
  const prompt = [
    "Rewrite the source message into platform-native social drafts.",
    `Language: ${input.language ?? "hinglish"}.`,
    input.toneSummary ? `Brand tone: ${input.toneSummary}.` : "",
    input.linkUrl ? `Move this URL into firstCommentText (not main caption) for x, linkedin, instagram: ${input.linkUrl}` : "",
    `Platforms: ${input.platforms.join(", ")}.`,
    'Return strict JSON: {"drafts":[{"platform":"...","caption":"...","firstCommentText":"optional","notes":"short note"}]}',
    `Source: ${input.sourceText}`,
  ]
    .filter(Boolean)
    .join("\n");

  const res = await fetcher(
    `https://generativelanguage.googleapis.com/v1beta/models/gemini-2.0-flash:generateContent?key=${encodeURIComponent(apiKey)}`,
    {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        contents: [{ parts: [{ text: prompt }] }],
        generationConfig: { responseMimeType: "application/json" },
      }),
      signal: AbortSignal.timeout(20_000),
    },
  );

  if (!res.ok) {
    return {
      mode: "local_template",
      drafts: input.platforms.map((platform) => buildLocalDraft(platform, input)),
    };
  }

  const data = (await res.json()) as {
    candidates?: Array<{ content?: { parts?: Array<{ text?: string }> } }>;
  };
  const rawJson = data.candidates?.[0]?.content?.parts?.[0]?.text;
  if (!rawJson) {
    return {
      mode: "local_template",
      drafts: input.platforms.map((platform) => buildLocalDraft(platform, input)),
    };
  }

  try {
    const parsed = JSON.parse(rawJson) as { drafts?: unknown };
    if (Array.isArray(parsed.drafts)) {
      const allowed = new Set<string>(input.platforms);
      const validDrafts: RepurposedDraft[] = [];
      for (const item of parsed.drafts) {
        if (!item || typeof item !== "object") continue;
        const record = item as Record<string, unknown>;
        if (
          typeof record.platform !== "string" ||
          !allowed.has(record.platform) ||
          typeof record.caption !== "string" ||
          !record.caption.trim()
        ) {
          continue;
        }
        validDrafts.push({
          platform: record.platform as PlatformId,
          caption: record.caption,
          firstCommentText:
            typeof record.firstCommentText === "string" && record.firstCommentText.trim()
              ? record.firstCommentText.trim()
              : undefined,
          notes: typeof record.notes === "string" ? record.notes : "Generated via Gemini.",
        });
      }
      if (validDrafts.length > 0) {
        return { mode: "gemini", drafts: validDrafts };
      }
    }
  } catch {
    // Fall back deterministically if model JSON is malformed.
  }

  return {
    mode: "local_template",
    drafts: input.platforms.map((platform) => buildLocalDraft(platform, input)),
  };
}
