import { runPreflightChecks, type ValidationIssue } from "@smms/shared";
import { assertSafeHttpsUrl, requestJson } from "../http.js";
import {
  PlatformError,
  type PlatformAdapter,
  type PublishContext,
  type PublishPayload,
  type PublishResult,
} from "../types.js";

export interface HashnodeCredentials {
  accessToken: string;
  publicationId: string;
}

interface HashnodeGqlResponse {
  data?: {
    publishPost?: {
      post?: {
        id: string;
        url?: string;
      };
    };
  };
  errors?: Array<{ message: string }>;
}

const PUBLISH_POST_MUTATION = `
  mutation PublishPost($input: PublishPostInput!) {
    publishPost(input: $input) {
      post {
        id
        url
      }
    }
  }
`;

export class HashnodeAdapter implements PlatformAdapter<HashnodeCredentials> {
  readonly id = "hashnode" as const;
  readonly displayName = "Hashnode (GraphQL)";
  readonly tier = "tier1_open" as const;
  readonly capabilities = {
    formats: ["ARTICLE", "POST"] as const,
    firstComment: false,
    tokenRefresh: false,
    maxTextLength: 100_000,
    mediaLimits: {
      maxImages: 1,
      aspectRatios: ["16:9"],
    },
  };

  validate(payload: PublishPayload): ValidationIssue[] {
    const issues = runPreflightChecks({
      platform: this.id,
      format: payload.format,
      text: payload.caption,
      bannedWords: payload.bannedWords,
    });
    if (!payload.title?.trim()) {
      issues.push({
        code: "MISSING_TITLE",
        severity: "error",
        field: "title",
        message: "Hashnode article requires a title",
      });
    }
    if (!payload.caption.trim()) {
      issues.push({
        code: "EMPTY_TEXT",
        severity: "error",
        field: "caption",
        message: "Hashnode article body cannot be empty",
      });
    }
    return issues;
  }

  async publish(
    payload: PublishPayload,
    credentials: HashnodeCredentials,
    ctx?: PublishContext,
  ): Promise<PublishResult> {
    const tags = (payload.tags ?? [])
      .map((t) => {
        const slug = t.toLowerCase().replace(/[^a-z0-9-]+/g, "-").replace(/^-|-$/g, "");
        return slug ? { slug, name: t } : null;
      })
      .filter((t): t is { slug: string; name: string } => t !== null)
      .slice(0, 5);

    const res = await requestJson<HashnodeGqlResponse>(
      this.id,
      "https://gql.hashnode.com",
      {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Authorization: credentials.accessToken,
        },
        body: JSON.stringify({
          query: PUBLISH_POST_MUTATION,
          variables: {
            input: {
              publicationId: credentials.publicationId,
              title: payload.title,
              contentMarkdown: payload.caption,
              originalArticleURL: payload.canonicalUrl
                ? assertSafeHttpsUrl(payload.canonicalUrl, "Hashnode canonical URL").toString()
                : undefined,
              tags: tags.length ? tags : undefined,
              coverImageOptions: payload.media?.[0]?.url
                ? {
                    coverImageURL: assertSafeHttpsUrl(
                      payload.media[0].url,
                      "Hashnode cover image URL",
                    ).toString(),
                  }
                : undefined,
            },
          },
        }),
      },
      ctx,
    );

    if (res.errors?.length) {
      throw new PlatformError(this.id, res.errors.map((e) => e.message).join("; "), {
        retryable: false,
      });
    }

    const post = res.data?.publishPost?.post;
    if (!post?.id) {
      throw new PlatformError(this.id, "Hashnode did not return a published post ID", {
        retryable: false,
      });
    }

    return {
      platform: this.id,
      externalPostId: post.id,
      externalUrl: post.url,
    };
  }
}
