-- Database Schema for Leak Monitor
-- Generated based on SQLAlchemy models

SET NAMES utf8mb4;
SET FOREIGN_KEY_CHECKS = 0;

-- ----------------------------
-- Table structure for alert_configs
-- ----------------------------
DROP TABLE IF EXISTS `alert_configs`;
CREATE TABLE `alert_configs` (
  `id` int NOT NULL AUTO_INCREMENT COMMENT "Primary Key",
  `name` varchar(255) NOT NULL DEFAULT "" COMMENT "Alert Configuration Name",
  `provider` varchar(50) NOT NULL DEFAULT "" COMMENT "Alert Provider Type",
  `enabled` tinyint(1) NOT NULL DEFAULT 1 COMMENT "Enable Status",
  `config` json NOT NULL COMMENT "Provider Configuration",
  `filters` json NOT NULL COMMENT "Alert Filters",
  `template` text NOT NULL COMMENT "Alert Message Template",
  PRIMARY KEY (`id`),
  KEY `idx_alert_configs_id` (`id`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COMMENT="Alert Configurations Table";

-- ----------------------------
-- Table structure for config_github
-- ----------------------------
DROP TABLE IF EXISTS `config_github`;
CREATE TABLE `config_github` (
  `id` int NOT NULL AUTO_INCREMENT COMMENT "Primary Key",
  `token` varchar(255) NOT NULL DEFAULT "" COMMENT "GitHub Personal Access Token",
  `description` varchar(255) NOT NULL DEFAULT "" COMMENT "Token Description",
  `is_active` tinyint(1) NOT NULL DEFAULT 1 COMMENT "Active Status",
  `rate_limit_remaining` int NOT NULL DEFAULT 5000 COMMENT "Remaining Rate Limit",
  `rate_limit_reset` int NOT NULL DEFAULT 0 COMMENT "Rate Limit Reset Timestamp",
  `last_used` datetime NOT NULL DEFAULT "1970-01-01 00:00:00" COMMENT "Last Usage Timestamp",
  `created_at` datetime NOT NULL DEFAULT CURRENT_TIMESTAMP COMMENT "Creation Timestamp",
  `is_valid` tinyint(1) NOT NULL DEFAULT 1 COMMENT "Validation Status",
  `validation_error` varchar(255) DEFAULT "" COMMENT "Validation Error Message",
  PRIMARY KEY (`id`),
  UNIQUE KEY `uniq_config_github_token` (`token`),
  KEY `idx_config_github_id` (`id`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COMMENT="GitHub Configuration Table";

-- ----------------------------
-- Table structure for config_telegram
-- ----------------------------
DROP TABLE IF EXISTS `config_telegram`;
CREATE TABLE `config_telegram` (
  `id` int NOT NULL AUTO_INCREMENT COMMENT "Primary Key",
  `api_id` varchar(255) NOT NULL DEFAULT "" COMMENT "Telegram API ID",
  `api_hash` varchar(255) NOT NULL DEFAULT "" COMMENT "Telegram API Hash",
  `session_name` varchar(255) NOT NULL DEFAULT "leak_monitor_session" COMMENT "Session Name",
  `phone_number` varchar(50) NOT NULL DEFAULT "" COMMENT "Phone Number",
  `is_active` tinyint(1) NOT NULL DEFAULT 1 COMMENT "Active Status",
  PRIMARY KEY (`id`),
  KEY `idx_config_telegram_id` (`id`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COMMENT="Telegram Configuration Table";

-- ----------------------------
-- Table structure for config_gitlab_tokens
-- ----------------------------
DROP TABLE IF EXISTS `config_gitlab_tokens`;
CREATE TABLE `config_gitlab_tokens` (
  `id` int NOT NULL AUTO_INCREMENT COMMENT "Primary Key",
  `token` varchar(255) NOT NULL DEFAULT "" COMMENT "GitLab Personal Access Token",
  `description` varchar(255) NOT NULL DEFAULT "" COMMENT "Token Description",
  `is_active` tinyint(1) NOT NULL DEFAULT 1 COMMENT "Active Status",
  `created_at` datetime NOT NULL DEFAULT CURRENT_TIMESTAMP COMMENT "Creation Timestamp",
  PRIMARY KEY (`id`),
  UNIQUE KEY `uniq_config_gitlab_tokens_token` (`token`),
  KEY `idx_config_gitlab_tokens_id` (`id`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COMMENT="GitLab Tokens Table";

-- ----------------------------
-- Table structure for config_gitlab_settings
-- ----------------------------
DROP TABLE IF EXISTS `config_gitlab_settings`;
CREATE TABLE `config_gitlab_settings` (
  `id` int NOT NULL AUTO_INCREMENT COMMENT "Primary Key",
  `url` varchar(255) NOT NULL DEFAULT "https://gitlab.com" COMMENT "GitLab Instance URL",
  `is_active` tinyint(1) NOT NULL DEFAULT 1 COMMENT "Active Status",
  PRIMARY KEY (`id`),
  KEY `idx_config_gitlab_settings_id` (`id`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COMMENT="GitLab Settings Table";

-- ----------------------------
-- Table structure for monitor_status
-- ----------------------------
DROP TABLE IF EXISTS `monitor_status`;
CREATE TABLE `monitor_status` (
  `monitor_name` varchar(50) NOT NULL DEFAULT "" COMMENT "Monitor Name",
  `is_running` tinyint(1) NOT NULL DEFAULT 0 COMMENT "Running Status",
  PRIMARY KEY (`monitor_name`),
  KEY `idx_monitor_status_monitor_name` (`monitor_name`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COMMENT="Monitor Status Table";

-- ----------------------------
-- Table structure for organizations
-- ----------------------------
DROP TABLE IF EXISTS `organizations`;
CREATE TABLE `organizations` (
  `id` int NOT NULL AUTO_INCREMENT COMMENT "Primary Key",
  `name` varchar(255) NOT NULL DEFAULT "" COMMENT "Organization Name",
  `pattern` text NOT NULL COMMENT "Matching Pattern",
  `description` text NOT NULL COMMENT "Organization Description",
  PRIMARY KEY (`id`),
  UNIQUE KEY `uniq_organizations_name` (`name`),
  KEY `idx_organizations_id` (`id`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COMMENT="Organizations Table";

-- ----------------------------
-- Table structure for scan_history
-- ----------------------------
DROP TABLE IF EXISTS `scan_history`;
CREATE TABLE `scan_history` (
  `id` int NOT NULL AUTO_INCREMENT COMMENT "Primary Key",
  `package_name` varchar(255) NOT NULL DEFAULT "" COMMENT "Package Name",
  `version` varchar(255) NOT NULL DEFAULT "" COMMENT "Package Version",
  `source` varchar(50) NOT NULL DEFAULT "" COMMENT "Source Registry",
  `status` varchar(50) NOT NULL DEFAULT "scanned" COMMENT "Scan Status",
  `timestamp` float NOT NULL DEFAULT 0.0 COMMENT "Scan Timestamp",
  PRIMARY KEY (`id`),
  KEY `idx_scan_history_id` (`id`),
  KEY `idx_scan_history_package_name` (`package_name`),
  KEY `idx_scan_history_version` (`version`),
  KEY `idx_scan_history_source` (`source`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COMMENT="Scan History Table";

-- ----------------------------
-- Table structure for rules
-- ----------------------------
DROP TABLE IF EXISTS `rules`;
CREATE TABLE `rules` (
  `id` varchar(255) NOT NULL DEFAULT "" COMMENT "Rule ID",
  `description` text NOT NULL COMMENT "Rule Description",
  `regex` text NOT NULL COMMENT "Regex Pattern",
  `keywords` json NOT NULL COMMENT "Keywords List",
  `entropy` float NOT NULL DEFAULT 0.0 COMMENT "Entropy Threshold",
  `secret_group` int NOT NULL DEFAULT 0 COMMENT "Secret Capture Group",
  `path` varchar(1024) NOT NULL DEFAULT "" COMMENT "File Path Pattern",
  `allowlists` json NOT NULL COMMENT "Allowlists Configuration",
  `tags` json NOT NULL COMMENT "Rule Tags",
  `severity` varchar(50) NOT NULL DEFAULT "medium" COMMENT "Severity Level",
  `is_enabled` tinyint(1) NOT NULL DEFAULT 1 COMMENT "Enable Status",
  `save_context` tinyint(1) NOT NULL DEFAULT 0 COMMENT "Save Context Status",
  `source` varchar(50) NOT NULL DEFAULT "local" COMMENT "Rule Source",
  PRIMARY KEY (`id`),
  KEY `idx_rules_id` (`id`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COMMENT="Detection Rules Table";

-- ----------------------------
-- Table structure for findings
-- ----------------------------
DROP TABLE IF EXISTS `findings`;
CREATE TABLE `findings` (
  `id` int NOT NULL AUTO_INCREMENT COMMENT "Primary Key",
  `rule_id` varchar(255) NOT NULL DEFAULT "" COMMENT "Matched Rule ID",
  `description` text NOT NULL COMMENT "Finding Description",
  `severity` varchar(50) NOT NULL DEFAULT "medium" COMMENT "Severity Level",
  `match_content` text NOT NULL COMMENT "Matched Content",
  `file_path` varchar(1024) NOT NULL DEFAULT "" COMMENT "File Path",
  `url` varchar(1024) NOT NULL DEFAULT "" COMMENT "Source URL",
  `source` varchar(50) NOT NULL DEFAULT "" COMMENT "Source Type",
  `status` varchar(50) NOT NULL DEFAULT "new" COMMENT "Finding Status",
  `timestamp` float NOT NULL DEFAULT 0.0 COMMENT "Finding Timestamp",
  `content_hash` varchar(64) NOT NULL DEFAULT "" COMMENT "Content Hash",
  `organization_id` int NOT NULL DEFAULT 0 COMMENT "Organization ID",
  PRIMARY KEY (`id`),
  UNIQUE KEY `uniq_findings_content_hash` (`content_hash`),
  KEY `idx_findings_id` (`id`),
  KEY `idx_findings_rule_id` (`rule_id`),
  KEY `idx_findings_severity` (`severity`),
  KEY `idx_findings_source` (`source`),
  KEY `idx_findings_status` (`status`),
  KEY `idx_findings_timestamp` (`timestamp`),
  KEY `idx_findings_organization_id` (`organization_id`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COMMENT="Findings Table";

-- ----------------------------
-- Table structure for finding_contexts
-- ----------------------------
DROP TABLE IF EXISTS `finding_contexts`;
CREATE TABLE `finding_contexts` (
  `id` int NOT NULL AUTO_INCREMENT COMMENT "Primary Key",
  `finding_id` int NOT NULL DEFAULT 0 COMMENT "Related Finding ID",
  `context` text NOT NULL COMMENT "Context Content",
  PRIMARY KEY (`id`),
  UNIQUE KEY `uniq_finding_contexts_finding_id` (`finding_id`),
  KEY `idx_finding_contexts_id` (`id`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COMMENT="Finding Contexts Table";

SET FOREIGN_KEY_CHECKS = 1;

-- Global Allowlists Table
-- ----------------------------
-- Table structure for global_allowlists
-- ----------------------------
DROP TABLE IF EXISTS `global_allowlists`;
CREATE TABLE `global_allowlists` (
  `id` int NOT NULL AUTO_INCREMENT COMMENT "Primary Key",
  `type` varchar(50) NOT NULL DEFAULT "path" COMMENT "Allowlist type: path, regex, stopword",
  `value` varchar(4000) NOT NULL DEFAULT "" COMMENT "Allowlist value",
  `rule_id` varchar(255) NOT NULL DEFAULT "" COMMENT "Rule ID (null = global)",
  `description` varchar(4000) NOT NULL DEFAULT "" COMMENT "Description",
  `is_enabled` tinyint(1) NOT NULL DEFAULT 1 COMMENT "Enable Status",
  `created_at` datetime NOT NULL DEFAULT CURRENT_TIMESTAMP COMMENT "Creation Timestamp",
  `updated_at` datetime NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP COMMENT "Update Timestamp",
  PRIMARY KEY (`id`),
  KEY `idx_global_allowlists_id` (`id`),
  KEY `idx_global_allowlists_type` (`type`),
  KEY `idx_global_allowlists_rule_id` (`rule_id`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COMMENT="Global Allowlists Table";

-- ----------------------------
-- Table structure for finding_validations
-- ----------------------------
DROP TABLE IF EXISTS `finding_validations`;
CREATE TABLE `finding_validations` (
  `id` int NOT NULL AUTO_INCREMENT COMMENT "Primary Key",
  `finding_id` int NOT NULL DEFAULT 0 COMMENT "Related Finding ID",
  `validator_id` varchar(100) NOT NULL DEFAULT "" COMMENT "Validator ID Used",
  `is_valid` tinyint(1) NOT NULL DEFAULT 0 COMMENT "Validation Status",
  `validation_time` datetime NOT NULL DEFAULT CURRENT_TIMESTAMP COMMENT "Validation Time",
  `identity` varchar(255) NOT NULL DEFAULT "" COMMENT "Identity info",
  `secret` varchar(4000) NOT NULL DEFAULT "" COMMENT "Secret Value",
  `account_id` varchar(255) NOT NULL DEFAULT "" COMMENT "Account/Org ID",
  `scopes` json NOT NULL COMMENT "Scopes/Permissions",
  `meta` json NOT NULL COMMENT "Metadata",
  `raw_response` varchar(4000) NOT NULL DEFAULT "" COMMENT "Raw Validation Response",
  PRIMARY KEY (`id`),
  KEY `idx_finding_validations_finding_id` (`finding_id`),
  KEY `idx_finding_validations_is_valid` (`is_valid`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COMMENT="Finding Validations Table";

-- ----------------------------
-- Table structure for scan_cache
-- ----------------------------
DROP TABLE IF EXISTS `scan_cache`;
CREATE TABLE `scan_cache` (
  `id` int NOT NULL AUTO_INCREMENT COMMENT "Primary Key",
  `url_hash` varchar(64) NOT NULL DEFAULT "" COMMENT "MD5 Hash of URL",
  `source` varchar(50) NOT NULL DEFAULT "github" COMMENT "Source Type",
  `created_at` datetime NOT NULL DEFAULT CURRENT_TIMESTAMP COMMENT "Creation Timestamp",
  `expires_at` datetime NOT NULL DEFAULT CURRENT_TIMESTAMP COMMENT "Expiration Timestamp",
  PRIMARY KEY (`id`),
  UNIQUE KEY `uniq_scan_cache_url_hash_source` (`url_hash`, `source`),
  KEY `idx_scan_cache_source` (`source`),
  KEY `idx_scan_cache_expires_at` (`expires_at`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COMMENT="Scan Cache for URL Deduplication";
