-- Baseline schema, matching the tables the application already uses.
-- IF NOT EXISTS lets this run safely against the existing production database.
CREATE TABLE IF NOT EXISTS bookings (
  id INT UNSIGNED NOT NULL AUTO_INCREMENT PRIMARY KEY,
  customer_name VARCHAR(255) NOT NULL,
  customer_email VARCHAR(255) NOT NULL,
  phone VARCHAR(64),
  passport_number VARCHAR(64),
  date_of_birth DATE,
  berth VARCHAR(32),
  arrives DATE,
  amount DECIMAL(10, 2),
  KEY idx_bookings_customer_email (customer_email)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;

CREATE TABLE IF NOT EXISTS staff (
  id INT UNSIGNED NOT NULL AUTO_INCREMENT PRIMARY KEY,
  email VARCHAR(255) NOT NULL UNIQUE,
  role VARCHAR(32) NOT NULL,
  password_md5 CHAR(32) NOT NULL
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;
