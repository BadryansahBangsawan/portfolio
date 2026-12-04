CREATE TABLE `github_imports` (
	`repo_id` integer PRIMARY KEY NOT NULL,
	`full_name` text NOT NULL,
	`project_id` integer,
	`imported_at` integer DEFAULT (unixepoch() * 1000) NOT NULL,
	FOREIGN KEY (`project_id`) REFERENCES `projects`(`id`) ON UPDATE no action ON DELETE set null
);
