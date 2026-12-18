CREATE TABLE `custom_sources` (
	`id` text PRIMARY KEY NOT NULL,
	`owner` text NOT NULL,
	`name` text NOT NULL,
	`icon` text,
	`created_at` text NOT NULL,
	`removed_at` text
);
--> statement-breakpoint
CREATE UNIQUE INDEX `custom_sources_name` ON `custom_sources` (`owner`, `name` COLLATE NOCASE);
