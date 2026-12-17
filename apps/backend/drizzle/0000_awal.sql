CREATE TABLE `enquiries` (
	`id` char(36) NOT NULL,
	`company` varchar(200) NOT NULL,
	`contact` varchar(200) NOT NULL,
	`email` varchar(200) NOT NULL,
	`phone` varchar(60),
	`occupations` varchar(300),
	`places` varchar(60),
	`start_date` varchar(100),
	`message` text,
	`handled` boolean NOT NULL DEFAULT false,
	`created_at` datetime(3) NOT NULL,
	CONSTRAINT `enquiries_id` PRIMARY KEY(`id`)
);
--> statement-breakpoint
CREATE TABLE `site_content` (
	`key` varchar(64) NOT NULL,
	`locale` varchar(8) NOT NULL DEFAULT 'en',
	`data` json NOT NULL,
	`updated_at` datetime(3) NOT NULL,
	CONSTRAINT `site_content_key_locale_pk` PRIMARY KEY(`key`,`locale`)
);
