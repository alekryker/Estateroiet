CREATE TABLE `estate_files` (
	`key` text NOT NULL,
	`part` integer NOT NULL,
	`content_type` text NOT NULL,
	`data` text NOT NULL,
	PRIMARY KEY(`key`, `part`)
);
