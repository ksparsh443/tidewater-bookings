-- Adds the scrypt password column used by server/auth.js.
-- Existing MD5 hashes stay in password_md5 until each user's next successful
-- login, which writes password_hash and clears password_md5.
ALTER TABLE staff ADD COLUMN password_hash VARCHAR(255) NULL;
ALTER TABLE staff MODIFY COLUMN password_md5 CHAR(32) NULL;
