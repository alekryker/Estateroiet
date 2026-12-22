CREATE TABLE `estate_document_signers` (
	`id` text PRIMARY KEY NOT NULL,
	`document_id` text NOT NULL,
	`role` text NOT NULL,
	`expected_name` text NOT NULL,
	`token_hash` text NOT NULL,
	`pin_hash` text NOT NULL,
	`expires_at` integer NOT NULL,
	`attempts` integer DEFAULT 0 NOT NULL,
	`signed_at` integer DEFAULT 0 NOT NULL,
	`signed_name` text DEFAULT '' NOT NULL,
	`signature_key` text DEFAULT '' NOT NULL,
	`signature_hash` text DEFAULT '' NOT NULL,
	`consent` text DEFAULT '' NOT NULL
);
--> statement-breakpoint
CREATE INDEX `estate_signers_document` ON `estate_document_signers` (`document_id`);--> statement-breakpoint
CREATE INDEX `estate_signers_token` ON `estate_document_signers` (`token_hash`);--> statement-breakpoint
CREATE TABLE `estate_documents` (
	`id` text PRIMARY KEY NOT NULL,
	`property_id` text DEFAULT '' NOT NULL,
	`kind` text NOT NULL,
	`title` text NOT NULL,
	`body` text NOT NULL,
	`data_hash` text NOT NULL,
	`status` text DEFAULT 'awaiting' NOT NULL,
	`draft_pdf_key` text NOT NULL,
	`draft_pdf_hash` text NOT NULL,
	`signed_pdf_key` text DEFAULT '' NOT NULL,
	`signed_pdf_hash` text DEFAULT '' NOT NULL,
	`created_at` integer NOT NULL,
	`completed_at` integer DEFAULT 0 NOT NULL
);
--> statement-breakpoint
CREATE INDEX `estate_documents_status` ON `estate_documents` (`status`);--> statement-breakpoint
CREATE INDEX `estate_documents_property` ON `estate_documents` (`property_id`);