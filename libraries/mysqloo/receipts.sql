-- Optional. Install once with a schema administrator for transactionOnce().
CREATE TABLE IF NOT EXISTS weld_mysqloo_receipts (
    operation_id VARBINARY(128) NOT NULL PRIMARY KEY,
    recorded_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP
) ENGINE=InnoDB;
