CREATE TABLE IF NOT EXISTS reference_sequence (
  year INT NOT NULL,
  lastSeq BIGINT NOT NULL DEFAULT 0,
  PRIMARY KEY(year)
);

ALTER TABLE booking
ADD COLUMN idempotencyKey VARCHAR(191) NULL;

CREATE UNIQUE INDEX booking_idempotencyKey_key
ON booking(idempotencyKey);
