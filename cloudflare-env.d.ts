declare namespace Cloudflare {
  interface Env {
    DB?: D1Database;
    BUCKET?: R2Bucket;
    /** Public website address, used for canonical URLs. */
    SITE_URL?: string;
    /** Address of this Worker, used for listing images. */
    API_ORIGIN?: string;
    /** Comma-separated origins allowed to use the public API actions. */
    ALLOWED_ORIGINS?: string;
    /** Secrets: set with `wrangler secret put`, never in source control. */
    ADMIN_PASSWORD?: string;
    SESSION_SECRET?: string;
  }
}
