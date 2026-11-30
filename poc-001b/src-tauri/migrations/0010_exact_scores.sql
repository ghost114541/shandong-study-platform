-- Historical points remain in the original immutable JSON. This projection
-- exposes their units for display and never promotes a value to an original score.
CREATE VIEW historical_score_v10 AS
WITH entries(revision_id, question_id, part_id, stored_points) AS (
    SELECT id, question_id, NULL,
           CASE WHEN json_type(content_json, '$.score') IN ('integer', 'real')
                THEN json_extract(content_json, '$.score') END
      FROM question_revision WHERE content_version IN (1, 2)
    UNION ALL
    SELECT revision.id, revision.question_id, json_extract(part.value, '$.id'),
           CASE WHEN json_type(part.value, '$.score') IN ('integer', 'real')
                THEN json_extract(part.value, '$.score') END
      FROM question_revision AS revision, json_each(revision.content_json, '$.parts') AS part
     WHERE revision.content_version IN (1, 2)
), validated AS (
    SELECT revision_id, question_id, part_id,
           CASE WHEN typeof(stored_points) IN ('integer', 'real')
                  AND stored_points BETWEEN 0 AND 4294967295
                  AND stored_points = CAST(stored_points AS INTEGER)
                THEN CAST(stored_points AS INTEGER) END AS stored_points
      FROM entries
)
SELECT revision_id, question_id, part_id, stored_points,
       stored_points * 100 AS historical_units,
       CASE WHEN stored_points > 0 THEN 'historical_positive'
            WHEN stored_points = 0 THEN 'historical_zero' END AS state
  FROM validated;
