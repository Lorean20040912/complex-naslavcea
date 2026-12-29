CREATE TABLE `calendar_links` (
	`id` integer PRIMARY KEY AUTOINCREMENT NOT NULL,
	`unit_id` integer NOT NULL,
	`site` text NOT NULL,
	`url` text NOT NULL,
	`last_ok` text DEFAULT '' NOT NULL,
	`error` text DEFAULT '' NOT NULL,
	FOREIGN KEY (`unit_id`) REFERENCES `units`(`id`) ON UPDATE no action ON DELETE cascade
);
--> statement-breakpoint
CREATE UNIQUE INDEX `calendar_unit_site_idx` ON `calendar_links` (`unit_id`,`site`);--> statement-breakpoint
ALTER TABLE `blocked_days` ADD `source` text DEFAULT '' NOT NULL;