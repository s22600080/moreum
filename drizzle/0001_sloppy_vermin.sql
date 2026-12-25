CREATE TABLE `moreum_devices` (
	`deviceId` varchar(64) NOT NULL,
	`revision` int NOT NULL DEFAULT 1,
	`dataJson` longtext NOT NULL,
	`recordCount` int NOT NULL DEFAULT 0,
	`sentenceCount` int NOT NULL DEFAULT 0,
	`createdAt` timestamp NOT NULL DEFAULT (now()),
	`updatedAt` timestamp NOT NULL DEFAULT (now()) ON UPDATE CURRENT_TIMESTAMP,
	CONSTRAINT `moreum_devices_deviceId` PRIMARY KEY(`deviceId`)
);
--> statement-breakpoint
CREATE TABLE `moreum_share_cards` (
	`id` int AUTO_INCREMENT NOT NULL,
	`shareCode` varchar(16) NOT NULL,
	`deviceId` varchar(64) NOT NULL,
	`title` varchar(120) NOT NULL,
	`theme` varchar(32) NOT NULL DEFAULT 'hanji',
	`sectionsJson` longtext NOT NULL,
	`createdAtMs` bigint NOT NULL,
	`createdAt` timestamp NOT NULL DEFAULT (now()),
	CONSTRAINT `moreum_share_cards_id` PRIMARY KEY(`id`),
	CONSTRAINT `moreum_share_cards_shareCode_unique` UNIQUE(`shareCode`)
);
--> statement-breakpoint
CREATE TABLE `moreum_vaults` (
	`tokenHash` varchar(64) NOT NULL,
	`blob` longtext NOT NULL,
	`revision` int NOT NULL DEFAULT 1,
	`createdAt` timestamp NOT NULL DEFAULT (now()),
	`updatedAt` timestamp NOT NULL DEFAULT (now()) ON UPDATE CURRENT_TIMESTAMP,
	CONSTRAINT `moreum_vaults_tokenHash` PRIMARY KEY(`tokenHash`)
);
