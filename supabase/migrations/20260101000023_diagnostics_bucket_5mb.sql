-- The diagnosis PDF carries up to 30 gallery photos (more-gallery-photos RF-03), so the private `diagnostics`
-- bucket accepts files up to 5 MB (was 2 MB). The app limit is DIAGNOSIS_PDF_MAX_BYTES in lib/diagnostico/constants.ts.
update storage.buckets set file_size_limit = 5242880 where id = 'diagnostics';
