-- Database update for user libraries (see user-libraries.md, section "Review (2026-12-19)" -> "Server" -> "Tables")
--
-- Run this before the first start of the server version that contains the user library feature: at startup
-- DBModelManager.buildModel loads every table it knows, so the tables must exist by then. The script only
-- creates new tables, so it can run while the old server version is still running (it doesn't know them).
--
-- Foreign keys: the server's ORM writes all inserts, updates and deletes with FOREIGN_KEY_CHECKS=0
-- (BaseDAO), so the ON DELETE actions below never fire for changes made by the server. The server code has
-- to do these cascades itself (WorkspaceDAO, UserDAO, deleting a school, clean-up). The constraints only take
-- effect for SQL statements run by hand, like the existing ones of tables `file` and `workspace`.
--
-- There are deliberately no UNIQUE indexes (e.g. on userlibrary_id + version): unique checks are not switched
-- off by FOREIGN_KEY_CHECKS=0, and a row that fails to insert stays in the ORM's insert queue and is retried
-- every minute. The server code guarantees uniqueness.

CREATE TABLE IF NOT EXISTS `userlibrary` (
    `id` bigint(20) NOT NULL AUTO_INCREMENT,
    `name` varchar(100) NOT NULL,
    `description` varchar(5000) NOT NULL DEFAULT '',
    `language` varchar(30) NOT NULL,                  -- value of WorkspaceSettings.language: "Java" or "Python"
    `python_package` varchar(100) DEFAULT NULL,       -- only for python libraries
    `owner_id` bigint(20) DEFAULT NULL,               -- null after the owner's account was deleted
    `author_name` varchar(200) NOT NULL,              -- shown as author (differs from the owner for imported copies)
    `origin_uuid` char(36) NOT NULL,                  -- identity across schools/servers; imported copies keep it, so NOT unique
    `schule_id` bigint(20) NOT NULL,
    `based_on_workspace_id` bigint(20) DEFAULT NULL,  -- workspace the latest version was published from
    `published_to` int(11) NOT NULL,                  -- 0 private, 1 class, 2 school
    `deleted` tinyint(1) NOT NULL DEFAULT 0,          -- 1: no longer offered; removed when no workspace uses it
    PRIMARY KEY (`id`)
    -- KEY `userlibrary_owner_id` (`owner_id`),
    -- KEY `userlibrary_schule_id` (`schule_id`),
    -- KEY `userlibrary_based_on_workspace_id` (`based_on_workspace_id`),
    -- CONSTRAINT `userlibrary_ibfk_1` FOREIGN KEY (`owner_id`) REFERENCES `user` (`id`) ON DELETE SET NULL,
    -- CONSTRAINT `userlibrary_ibfk_2` FOREIGN KEY (`schule_id`) REFERENCES `schule` (`id`) ON DELETE CASCADE,
    -- CONSTRAINT `userlibrary_ibfk_3` FOREIGN KEY (`based_on_workspace_id`) REFERENCES `workspace` (`id`) ON DELETE SET NULL
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_general_ci;

CREATE TABLE IF NOT EXISTS `userlibrary_version` (
    `id` bigint(20) NOT NULL AUTO_INCREMENT,
    `userlibrary_id` bigint(20) NOT NULL,
    `version` int(11) NOT NULL,                       -- 1, 2, 3, ... per library
    `files` longtext CHARACTER SET utf8mb4 COLLATE utf8mb4_general_ci DEFAULT NULL,  -- json; lazy fetching
    `api` longtext CHARACTER SET utf8mb4 COLLATE utf8mb4_general_ci DEFAULT NULL,    -- json; lazy fetching
    `files_hash` char(64) NOT NULL,                   -- SHA-256 of the content, computed by the server
    `system_libraries` varchar(500) NOT NULL DEFAULT '[]',                          -- json, e.g. ["gng"]
    `published_at` bigint(20) NOT NULL,               -- epoch milliseconds
    PRIMARY KEY (`id`)
    -- KEY `userlibrary_version_userlibrary_id` (`userlibrary_id`),
    -- CONSTRAINT `userlibrary_version_ibfk_1` FOREIGN KEY (`userlibrary_id`) REFERENCES `userlibrary` (`id`) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_general_ci;

CREATE TABLE IF NOT EXISTS `userlibrary_workspace` (
    `id` bigint(20) NOT NULL AUTO_INCREMENT,
    `userlibrary_version_id` bigint(20) NOT NULL,
    `workspace_id` bigint(20) NOT NULL,
    PRIMARY KEY (`id`)
    -- KEY `userlibrary_workspace_version_id` (`userlibrary_version_id`),
    -- KEY `userlibrary_workspace_workspace_id` (`workspace_id`),
    -- CONSTRAINT `userlibrary_workspace_ibfk_1` FOREIGN KEY (`userlibrary_version_id`) REFERENCES `userlibrary_version` (`id`) ON DELETE CASCADE,
    -- CONSTRAINT `userlibrary_workspace_ibfk_2` FOREIGN KEY (`workspace_id`) REFERENCES `workspace` (`id`) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_general_ci;

-- Undo (only while the tables are still empty or their content may be lost):
-- DROP TABLE IF EXISTS `userlibrary_workspace`;
-- DROP TABLE IF EXISTS `userlibrary_version`;
-- DROP TABLE IF EXISTS `userlibrary`;
