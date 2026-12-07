-- Client decision (2026-12-07): only Iran Ministry of Health approved universities are live on the site.
-- The others become drafts (still editable in /admin; switch "show on site" back on to republish).
update public.universities set status = 'draft' where moh_approved = false and status = 'published';
