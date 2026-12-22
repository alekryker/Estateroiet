-- Same tables as db/schema.ts. rowid keeps signers in the order they were added.
CREATE TABLE "leads" (
	"id" text PRIMARY KEY NOT NULL,
	"property_id" text DEFAULT '' NOT NULL,
	"name" text NOT NULL,
	"contact" text NOT NULL,
	"mode" text NOT NULL,
	"type" text NOT NULL,
	"district" text DEFAULT '' NOT NULL,
	"budget" double precision DEFAULT 0 NOT NULL,
	"notes" text DEFAULT '' NOT NULL,
	"status" text DEFAULT 'new' NOT NULL,
	"admin_notes" text DEFAULT '' NOT NULL,
	"created_at" bigint NOT NULL,
	"updated_at" bigint NOT NULL
);
CREATE INDEX "leads_status" ON "leads" ("status");
CREATE TABLE "properties" (
	"id" text PRIMARY KEY NOT NULL,
	"title" text NOT NULL,
	"type" text NOT NULL,
	"mode" text NOT NULL,
	"district" text NOT NULL,
	"price" double precision NOT NULL,
	"beds" bigint DEFAULT 0 NOT NULL,
	"baths" bigint DEFAULT 0 NOT NULL,
	"area" text DEFAULT '' NOT NULL,
	"description" text DEFAULT '' NOT NULL,
	"photo" bigint DEFAULT 0 NOT NULL,
	"cover_key" text DEFAULT '' NOT NULL,
	"status" text DEFAULT 'pending' NOT NULL,
	"owner_name" text DEFAULT '' NOT NULL,
	"owner_contact" text DEFAULT '' NOT NULL,
	"commission" double precision DEFAULT 0 NOT NULL,
	"paid" bigint DEFAULT 0 NOT NULL,
	"created_at" bigint NOT NULL,
	"updated_at" bigint NOT NULL
);
CREATE INDEX "properties_status" ON "properties" ("status");
CREATE INDEX "properties_district" ON "properties" ("district");
CREATE TABLE "estate_document_signers" (
	"rowid" bigserial,
	"id" text PRIMARY KEY NOT NULL,
	"document_id" text NOT NULL,
	"role" text NOT NULL,
	"expected_name" text NOT NULL,
	"token_hash" text NOT NULL,
	"pin_hash" text NOT NULL,
	"expires_at" bigint NOT NULL,
	"attempts" bigint DEFAULT 0 NOT NULL,
	"signed_at" bigint DEFAULT 0 NOT NULL,
	"signed_name" text DEFAULT '' NOT NULL,
	"signature_key" text DEFAULT '' NOT NULL,
	"signature_hash" text DEFAULT '' NOT NULL,
	"consent" text DEFAULT '' NOT NULL
);
CREATE INDEX "estate_signers_document" ON "estate_document_signers" ("document_id");
CREATE INDEX "estate_signers_token" ON "estate_document_signers" ("token_hash");
CREATE TABLE "estate_documents" (
	"id" text PRIMARY KEY NOT NULL,
	"property_id" text DEFAULT '' NOT NULL,
	"kind" text NOT NULL,
	"title" text NOT NULL,
	"body" text NOT NULL,
	"data_hash" text NOT NULL,
	"status" text DEFAULT 'awaiting' NOT NULL,
	"draft_pdf_key" text NOT NULL,
	"draft_pdf_hash" text NOT NULL,
	"signed_pdf_key" text DEFAULT '' NOT NULL,
	"signed_pdf_hash" text DEFAULT '' NOT NULL,
	"created_at" bigint NOT NULL,
	"completed_at" bigint DEFAULT 0 NOT NULL
);
CREATE INDEX "estate_documents_status" ON "estate_documents" ("status");
CREATE INDEX "estate_documents_property" ON "estate_documents" ("property_id");
CREATE TABLE "estate_settings" (
	"key" text PRIMARY KEY NOT NULL,
	"value" text DEFAULT '' NOT NULL,
	"updated_at" bigint NOT NULL
);
CREATE TABLE "estate_login_attempts" (
	"id" text PRIMARY KEY NOT NULL,
	"attempts" bigint NOT NULL,
	"window_start" bigint NOT NULL
);
CREATE TABLE "estate_files" (
	"key" text NOT NULL,
	"part" bigint NOT NULL,
	"content_type" text NOT NULL,
	"data" text NOT NULL,
	PRIMARY KEY("key", "part")
);
