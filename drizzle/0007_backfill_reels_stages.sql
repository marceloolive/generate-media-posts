-- Reels written by the AI before this fix had no stage rows, so they did not
-- appear in the Reels list. Give every Reels all five stages: the script is
-- done when a version exists, everything else starts as pending.
INSERT INTO "reels_stages" ("post_id", "stage", "status")
SELECT p."id", s."stage"::reels_stage,
       CASE
         WHEN s."stage" = 'script' AND EXISTS (SELECT 1 FROM "post_versions" v WHERE v."post_id" = p."id")
           THEN 'done'::stage_status
         WHEN s."stage" = 'script' THEN 'working'::stage_status
         ELSE 'pending'::stage_status
       END
FROM "posts" p
CROSS JOIN (VALUES ('script'), ('silent_video'), ('audio'), ('captions'), ('final_video')) AS s("stage")
WHERE p."format" = 'reels'
ON CONFLICT ("post_id", "stage") DO NOTHING;
