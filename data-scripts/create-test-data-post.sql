-- households are created with a begin_date of today but we back date visits by up to 2 year & 4 weeks
-- this breaks reporting because we have visits w/o valid household
-- 
-- fix is to backdate all the households by 3 years
UPDATE household
  SET start_date  = STR_TO_DATE(DATE_SUB(start_date, INTERVAL 3 YEAR), '%Y-%m-%d')
;
