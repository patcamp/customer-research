-- Development SQL seed for existing demo tenant.
-- Use when you want fast inserts via psql without running TS seed scripts.
-- Prereq: demo-company already exists (run `npm run seed` once first).

BEGIN;

WITH company AS (
  SELECT id
  FROM "Company"
  WHERE slug = 'demo-company'
  LIMIT 1
)
INSERT INTO "Upload" (
  id,
  "fileName",
  "sourceType",
  status,
  "rawContent",
  "startedAt",
  "completedAt",
  "createdAt",
  "updatedAt",
  "companyId"
)
SELECT
  'dev_upload_sql_001',
  'sql-seed-feedback.csv',
  'CSV'::"SourceType",
  'COMPLETED'::"UploadStatus",
  'seeded-via-sql',
  NOW(),
  NOW(),
  NOW(),
  NOW(),
  company.id
FROM company
ON CONFLICT (id) DO NOTHING;

WITH company AS (
  SELECT id
  FROM "Company"
  WHERE slug = 'demo-company'
  LIMIT 1
)
INSERT INTO "FeedbackItem" (
  id,
  "sourceType",
  "sourceUploadId",
  "externalId",
  text,
  "customerSegment",
  "occurredAt",
  sentiment,
  embedding,
  summary,
  "createdAt",
  "updatedAt",
  "companyId"
)
SELECT
  v.id,
  v.source_type::"SourceType",
  'dev_upload_sql_001',
  v.external_id,
  v.feedback_text,
  v.customer_segment,
  NOW() - (v.day_offset || ' days')::interval,
  v.sentiment,
  NULL,
  NULL,
  NOW(),
  NOW(),
  company.id
FROM company
JOIN (
  VALUES
    ('dev_fb_sql_001', 'SURVEY', 'sql-1', 'Bulk cluster rename would save time weekly.', 'SMB', -0.30, 8),
    ('dev_fb_sql_002', 'TICKET', 'sql-2', 'SSO redirect loop keeps logging users out.', 'Enterprise', -0.75, 6),
    ('dev_fb_sql_003', 'REVIEW', 'sql-3', 'Search works but misses synonymous phrases.', 'SMB', -0.20, 5),
    ('dev_fb_sql_004', 'TRANSCRIPT', 'sql-4', 'Need better trend spike annotations for sentiment drops.', 'Mid-Market', -0.40, 4),
    ('dev_fb_sql_005', 'SURVEY', 'sql-5', 'Evidence cards are excellent for stakeholder trust.', 'Mid-Market', 0.55, 3),
    ('dev_fb_sql_006', 'TICKET', 'sql-6', 'Large CSV uploads timeout during high traffic.', 'Enterprise', -0.60, 2),
    ('dev_fb_sql_007', 'REVIEW', 'sql-7', 'Dashboard speed has improved noticeably this month.', 'SMB', 0.70, 1),
    ('dev_fb_sql_008', 'SURVEY', 'sql-8', 'Please add saved segment views in insights.', 'Mid-Market', -0.10, 0)
) AS v(id, source_type, external_id, feedback_text, customer_segment, sentiment, day_offset) ON TRUE
ON CONFLICT (id) DO NOTHING;

COMMIT;

-- After running this SQL, trigger clustering:
-- npm run worker
