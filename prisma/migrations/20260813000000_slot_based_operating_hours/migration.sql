-- Create child table
CREATE TABLE operating_hours_slot (
  id                INT NOT NULL AUTO_INCREMENT,
  operatingHoursId  INT NOT NULL,
  hour              INT NOT NULL,
  PRIMARY KEY (id),
  UNIQUE KEY operating_hours_slot_operatingHoursId_hour_key (operatingHoursId, hour),
  KEY operating_hours_slot_operatingHoursId_idx (operatingHoursId),
  CONSTRAINT operating_hours_slot_operatingHoursId_fkey
    FOREIGN KEY (operatingHoursId) REFERENCES operating_hours (id) ON DELETE CASCADE
);

-- Wipe existing data (FK_CHECKS off because slot FK references parent rows
-- that just got created). Zero non-default configs to preserve in dev.
SET FOREIGN_KEY_CHECKS = 0;
TRUNCATE TABLE operating_hours;
SET FOREIGN_KEY_CHECKS = 1;

-- Drop range columns
ALTER TABLE operating_hours
  DROP COLUMN openTime,
  DROP COLUMN closeTime;