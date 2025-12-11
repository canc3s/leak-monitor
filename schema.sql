-- Database Schema for Leak Monitor
-- Generated based on SQLAlchemy models

SET NAMES utf8mb4;
SET FOREIGN_KEY_CHECKS = 0;

-- ----------------------------
-- Table structure for alert_configs
-- ----------------------------
DROP TABLE IF EXISTS `alert_configs`;
CREATE TABLE `alert_configs` (
  `id` int NOT NULL AUTO_INCREMENT,
  `name` varchar(255) NOT NULL,
  `provider` varchar(50) NOT NULL,
  `enabled` tinyint(1) DEFAULT '1',
  `config` json NOT NULL,
  `filters` json DEFAULT NULL,
  `template` text,
  PRIMARY KEY (`id`),
  KEY `ix_alert_configs_id` (`id`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_0900_ai_ci;

-- ----------------------------
-- Table structure for config_github
-- ----------------------------
DROP TABLE IF EXISTS `config_github`;
CREATE TABLE `config_github` (
  `id` int NOT NULL AUTO_INCREMENT,
  `token` varchar(255) DEFAULT NULL,
  `description` varchar(255) DEFAULT NULL,
  `is_active` tinyint(1) DEFAULT '1',
  `rate_limit_remaining` int DEFAULT '5000',
  `rate_limit_reset` int DEFAULT '0',
  `last_used` datetime DEFAULT NULL,
  `created_at` datetime DEFAULT CURRENT_TIMESTAMP,
  PRIMARY KEY (`id`),
  UNIQUE KEY `ix_config_github_token` (`token`),
  KEY `ix_config_github_id` (`id`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_0900_ai_ci;

-- ----------------------------
-- Table structure for config_telegram
-- ----------------------------
DROP TABLE IF EXISTS `config_telegram`;
CREATE TABLE `config_telegram` (
  `id` int NOT NULL AUTO_INCREMENT,
  `api_id` varchar(255) DEFAULT NULL,
  `api_hash` varchar(255) DEFAULT NULL,
  `session_name` varchar(255) DEFAULT 'leak_monitor_session',
  `phone_number` varchar(50) DEFAULT NULL,
  `is_active` tinyint(1) DEFAULT '1',
  PRIMARY KEY (`id`),
  KEY `ix_config_telegram_id` (`id`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_0900_ai_ci;

-- ----------------------------
-- Table structure for config_gitlab_tokens
-- ----------------------------
DROP TABLE IF EXISTS `config_gitlab_tokens`;
CREATE TABLE `config_gitlab_tokens` (
  `id` int NOT NULL AUTO_INCREMENT,
  `token` varchar(255) DEFAULT NULL,
  `description` varchar(255) DEFAULT NULL,
  `is_active` tinyint(1) DEFAULT '1',
  `created_at` datetime DEFAULT CURRENT_TIMESTAMP,
  PRIMARY KEY (`id`),
  UNIQUE KEY `ix_config_gitlab_tokens_token` (`token`),
  KEY `ix_config_gitlab_tokens_id` (`id`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_0900_ai_ci;

-- ----------------------------
-- Table structure for config_gitlab_settings
-- ----------------------------
DROP TABLE IF EXISTS `config_gitlab_settings`;
CREATE TABLE `config_gitlab_settings` (
  `id` int NOT NULL AUTO_INCREMENT,
  `url` varchar(255) DEFAULT 'https://gitlab.com',
  `is_active` tinyint(1) DEFAULT '1',
  PRIMARY KEY (`id`),
  KEY `ix_config_gitlab_settings_id` (`id`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_0900_ai_ci;

-- ----------------------------
-- Table structure for monitor_status
-- ----------------------------
DROP TABLE IF EXISTS `monitor_status`;
CREATE TABLE `monitor_status` (
  `monitor_name` varchar(50) NOT NULL,
  `is_running` tinyint(1) DEFAULT '0',
  PRIMARY KEY (`monitor_name`),
  KEY `ix_monitor_status_monitor_name` (`monitor_name`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_0900_ai_ci;

-- ----------------------------
-- Table structure for organizations
-- ----------------------------
DROP TABLE IF EXISTS `organizations`;
CREATE TABLE `organizations` (
  `id` int NOT NULL AUTO_INCREMENT,
  `name` varchar(255) NOT NULL,
  `pattern` text NOT NULL,
  `description` text,
  PRIMARY KEY (`id`),
  UNIQUE KEY `ix_organizations_name` (`name`),
  KEY `ix_organizations_id` (`id`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_0900_ai_ci;

-- ----------------------------
-- Table structure for scan_history
-- ----------------------------
DROP TABLE IF EXISTS `scan_history`;
CREATE TABLE `scan_history` (
  `id` int NOT NULL AUTO_INCREMENT,
  `package_name` varchar(255) DEFAULT NULL,
  `version` varchar(255) DEFAULT NULL,
  `source` varchar(50) DEFAULT NULL,
  `status` varchar(50) DEFAULT 'scanned',
  `timestamp` float DEFAULT NULL,
  PRIMARY KEY (`id`),
  KEY `ix_scan_history_id` (`id`),
  KEY `ix_scan_history_package_name` (`package_name`),
  KEY `ix_scan_history_version` (`version`),
  KEY `ix_scan_history_source` (`source`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_0900_ai_ci;

-- ----------------------------
-- Table structure for rules
-- ----------------------------
DROP TABLE IF EXISTS `rules`;
CREATE TABLE `rules` (
  `id` varchar(255) NOT NULL,
  `description` text,
  `regex` text,
  `keywords` json DEFAULT NULL,
  `entropy` float DEFAULT NULL,
  `secret_group` int DEFAULT NULL,
  `path` varchar(1024) DEFAULT NULL,
  `allowlists` json DEFAULT NULL,
  `tags` json DEFAULT NULL,
  `severity` varchar(50) DEFAULT 'medium',
  `is_enabled` tinyint(1) DEFAULT '1',
  `save_context` tinyint(1) DEFAULT '0',
  `source` varchar(50) DEFAULT 'local',
  PRIMARY KEY (`id`),
  KEY `ix_rules_id` (`id`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_0900_ai_ci;

-- ----------------------------
-- Table structure for findings
-- ----------------------------
DROP TABLE IF EXISTS `findings`;
CREATE TABLE `findings` (
  `id` int NOT NULL AUTO_INCREMENT,
  `rule_id` varchar(255) DEFAULT NULL,
  `description` text,
  `severity` varchar(50) DEFAULT NULL,
  `match_content` text,
  `file_path` varchar(1024) DEFAULT NULL,
  `url` varchar(1024) DEFAULT NULL,
  `source` varchar(50) DEFAULT NULL,
  `status` varchar(50) DEFAULT 'new',
  `timestamp` float DEFAULT NULL,
  `content_hash` varchar(64) DEFAULT NULL,
  `organization_id` int DEFAULT NULL,
  PRIMARY KEY (`id`),
  UNIQUE KEY `ix_findings_content_hash` (`content_hash`),
  KEY `ix_findings_id` (`id`),
  KEY `ix_findings_rule_id` (`rule_id`),
  KEY `ix_findings_severity` (`severity`),
  KEY `ix_findings_source` (`source`),
  KEY `ix_findings_status` (`status`),
  KEY `ix_findings_timestamp` (`timestamp`),
  KEY `ix_findings_organization_id` (`organization_id`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_0900_ai_ci;

-- ----------------------------
-- Table structure for finding_contexts
-- ----------------------------
DROP TABLE IF EXISTS `finding_contexts`;
CREATE TABLE `finding_contexts` (
  `id` int NOT NULL AUTO_INCREMENT,
  `finding_id` int NOT NULL,
  `context` text NOT NULL,
  PRIMARY KEY (`id`),
  UNIQUE KEY `ix_finding_contexts_finding_id` (`finding_id`),
  KEY `ix_finding_contexts_id` (`id`),
  CONSTRAINT `fk_finding_contexts_findings` FOREIGN KEY (`finding_id`) REFERENCES `findings` (`id`) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_0900_ai_ci;

SET FOREIGN_KEY_CHECKS = 1;
