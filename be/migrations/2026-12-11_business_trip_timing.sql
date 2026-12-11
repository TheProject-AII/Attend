-- 2026-12-11: jenis pengajuan business trip (sebelum / sesudah perjalanan)
ALTER TABLE public.business_trips
  ADD COLUMN IF NOT EXISTS trip_timing varchar(20) NOT NULL DEFAULT 'PRE_TRIP';
ALTER TABLE public.business_trips
  ADD CONSTRAINT business_trips_trip_timing_check
  CHECK (trip_timing IN ('PRE_TRIP', 'POST_TRIP'));
