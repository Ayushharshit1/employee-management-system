-- Safe idempotent MySQL initialization template for Enterprise Employee Management System.
-- Do NOT hardcode passwords here. Use ./scripts/init-db.sh (which reads .env safely)
-- or set @ems_db_password and @ems_test_password in your MySQL session before sourcing this file.

CREATE DATABASE IF NOT EXISTS ems_db
  CHARACTER SET utf8mb4
  COLLATE utf8mb4_unicode_ci;

CREATE DATABASE IF NOT EXISTS ems_test_db
  CHARACTER SET utf8mb4
  COLLATE utf8mb4_unicode_ci;

SET @create_ems_local = CONCAT('CREATE USER IF NOT EXISTS ''ems_user''@''localhost'' IDENTIFIED WITH caching_sha2_password BY ', QUOTE(@ems_db_password));
PREPARE stmt FROM @create_ems_local; EXECUTE stmt; DEALLOCATE PREPARE stmt;

SET @alter_ems_local = CONCAT('ALTER USER ''ems_user''@''localhost'' IDENTIFIED WITH caching_sha2_password BY ', QUOTE(@ems_db_password));
PREPARE stmt FROM @alter_ems_local; EXECUTE stmt; DEALLOCATE PREPARE stmt;

SET @create_ems_tcp = CONCAT('CREATE USER IF NOT EXISTS ''ems_user''@''127.0.0.1'' IDENTIFIED WITH caching_sha2_password BY ', QUOTE(@ems_db_password));
PREPARE stmt FROM @create_ems_tcp; EXECUTE stmt; DEALLOCATE PREPARE stmt;

SET @alter_ems_tcp = CONCAT('ALTER USER ''ems_user''@''127.0.0.1'' IDENTIFIED WITH caching_sha2_password BY ', QUOTE(@ems_db_password));
PREPARE stmt FROM @alter_ems_tcp; EXECUTE stmt; DEALLOCATE PREPARE stmt;

GRANT ALL PRIVILEGES ON ems_db.* TO 'ems_user'@'localhost';
GRANT ALL PRIVILEGES ON ems_db.* TO 'ems_user'@'127.0.0.1';

SET @create_test_local = CONCAT('CREATE USER IF NOT EXISTS ''ems_test_user''@''localhost'' IDENTIFIED WITH caching_sha2_password BY ', QUOTE(@ems_test_password));
PREPARE stmt FROM @create_test_local; EXECUTE stmt; DEALLOCATE PREPARE stmt;

SET @alter_test_local = CONCAT('ALTER USER ''ems_test_user''@''localhost'' IDENTIFIED WITH caching_sha2_password BY ', QUOTE(@ems_test_password));
PREPARE stmt FROM @alter_test_local; EXECUTE stmt; DEALLOCATE PREPARE stmt;

SET @create_test_tcp = CONCAT('CREATE USER IF NOT EXISTS ''ems_test_user''@''127.0.0.1'' IDENTIFIED WITH caching_sha2_password BY ', QUOTE(@ems_test_password));
PREPARE stmt FROM @create_test_tcp; EXECUTE stmt; DEALLOCATE PREPARE stmt;

SET @alter_test_tcp = CONCAT('ALTER USER ''ems_test_user''@''127.0.0.1'' IDENTIFIED WITH caching_sha2_password BY ', QUOTE(@ems_test_password));
PREPARE stmt FROM @alter_test_tcp; EXECUTE stmt; DEALLOCATE PREPARE stmt;

GRANT ALL PRIVILEGES ON ems_test_db.* TO 'ems_test_user'@'localhost';
GRANT ALL PRIVILEGES ON ems_test_db.* TO 'ems_test_user'@'127.0.0.1';

FLUSH PRIVILEGES;
