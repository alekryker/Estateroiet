CREATE TABLE `leads` (
	`id` text PRIMARY KEY NOT NULL,
	`property_id` text DEFAULT '' NOT NULL,
	`name` text NOT NULL,
	`contact` text NOT NULL,
	`mode` text NOT NULL,
	`type` text NOT NULL,
	`district` text DEFAULT '' NOT NULL,
	`budget` real DEFAULT 0 NOT NULL,
	`notes` text DEFAULT '' NOT NULL,
	`status` text DEFAULT 'new' NOT NULL,
	`admin_notes` text DEFAULT '' NOT NULL,
	`created_at` integer NOT NULL,
	`updated_at` integer NOT NULL
);
--> statement-breakpoint
CREATE INDEX `leads_status` ON `leads` (`status`);--> statement-breakpoint
CREATE TABLE `properties` (
	`id` text PRIMARY KEY NOT NULL,
	`title` text NOT NULL,
	`type` text NOT NULL,
	`mode` text NOT NULL,
	`district` text NOT NULL,
	`price` real NOT NULL,
	`beds` integer DEFAULT 0 NOT NULL,
	`baths` integer DEFAULT 0 NOT NULL,
	`area` text DEFAULT '' NOT NULL,
	`description` text DEFAULT '' NOT NULL,
	`photo` integer DEFAULT 0 NOT NULL,
	`cover_key` text DEFAULT '' NOT NULL,
	`status` text DEFAULT 'pending' NOT NULL,
	`owner_name` text DEFAULT '' NOT NULL,
	`owner_contact` text DEFAULT '' NOT NULL,
	`commission` real DEFAULT 0 NOT NULL,
	`paid` integer DEFAULT 0 NOT NULL,
	`created_at` integer NOT NULL,
	`updated_at` integer NOT NULL
);
--> statement-breakpoint
CREATE INDEX `properties_status` ON `properties` (`status`);--> statement-breakpoint
CREATE INDEX `properties_district` ON `properties` (`district`);