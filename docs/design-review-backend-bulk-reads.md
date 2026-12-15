# Bulk reads for Design Review scores and grades

Design Review needs **one GET for all scores on the selected target** and **a separate GET for all grades on that target**. A caller can fetch either independently. Each response must be complete in one HTTP request and contain only data belonging to the requested target. The following route names and JSON shapes are proposals for the backend team.

| Proposed GET | Contents of one successful response |
| --- | --- |
| `/api/targets/{target_id}/review-scores/` | The target's score property definitions and score records, including observation-level and compound-level scores |
| `/api/targets/{target_id}/review-grades/` | The target's observation quality-status records, including main grades, personal grades and their history |

On Tibor, loading scores for `Flavi_NS5_RdRp` required 1,000 observation requests and 546 compound requests. The existing grade refresh follows all pages of statuses the caller can access across targets. Both costs can be avoided by applying the target restriction in the database. [Benchmark](preview-startup-performance.md#design-review-scores) · [Current backend filters](https://github.com/xchem/fragalysis-backend/blob/327bcbd73b68ac7bdd0846b632b4fbae85c02afa/viewer/filters.py#L271-L294)

## 1. Scores

Return the definitions once, alongside the records. The frontend needs the property ID, name, data type and unit to interpret values. Each record needs its result ID, property ID, observation or compound association, source IDs, typed and raw values, numeric modifier and parsing-error flag. Preserve zero, null and conflicting measurements as distinct cases. The example uses illustrative IDs.

```json
{
  "target_id": 42,
  "definitions": [
    {"id": 7, "result_property": "Energy", "data_type": "float", "unit": "kcal/mol"}
  ],
  "records": [
    {
      "id": 501, "result_property": 7, "site_observation": 101, "compound": 30,
      "computed_set": 12, "result_upload": null, "experiment": null,
      "raw_value": "0.0", "float_value": 0.0, "int_value": null,
      "text_value": null, "link_value": null, "numeric_modifier": null, "parsing_error": false
    }
  ]
}
```

- Resolve ownership through the computed set's target for computed scores and the result upload's target for uploaded assay scores. The current activity view checks project access through the computed set alone. Cover upload-only rows explicitly in both the query and its permission checks. For legacy rows with missing source links, use a verified target relationship, such as a target-owned property and a matching observation. A shared compound ID or a property name alone cannot establish ownership.
- Include compound-only scores (`site_observation: null`) and preserve all contributing sets and uploads. Return each distinct result ID once, even when joins reach it more than once. Two measurements with the same property name can have different sources, units or values. Preserve the IDs that distinguish them.
- Include the target's definitions even when some have no values. A target with definitions but no measurements returns those definitions and an empty `records` array. The existing `result_upload__target` filter only covers one source, and querying by property name can transfer rows from other targets. Neither query satisfies this contract.

The frontend uses these fields to identify metrics across sources and combine fetched scores with legacy inline scores already present in target data. [Result and ResultProperty models](https://github.com/xchem/fragalysis-backend/blob/327bcbd73b68ac7bdd0846b632b4fbae85c02afa/viewer/models.py#L2148-L2210) · [ActivityDataView](https://github.com/xchem/fragalysis-backend/blob/327bcbd73b68ac7bdd0846b632b4fbae85c02afa/viewer/views.py#L3560-L3572) · [Frontend score interpretation](../js/components/preview/review/reviewDataModel.js)

## 2. Grades

Return one record per stored quality-status ID for observations belonging to the target. Reuse the fields from `SiteObservationQualityStatusSerializer`. The main-grade filter uses `main_status`; the personal-grade control uses the reviewer and their status history. Keep older entries, comments, automatic assignments and ungraded (`NONE`) entries. Return newest first by `timestamp`, then descending `id` to break ties.

```json
{
  "target_id": 42,
  "results": [
    {
      "id": 901, "site_observation": 101, "status": "GOOD", "main_status": false,
      "user": 8, "username": "reviewer", "first_name": "", "last_name": "",
      "timestamp": "2026-12-08T09:00:00Z", "auto_assigned": false, "comment": ""
    }
  ]
}
```

Use the same target membership as the observations API. For experimental observations, follow the experiment upload to its target. For virtual designs, follow computed-set membership to its target. Deduplicate grade IDs when a design belongs to multiple sets. Reading grades must have no side effects. The Design Review SDF export promotes the latest exported grade to main status, which makes it unsuitable for this read. [Observation target membership](https://github.com/xchem/fragalysis-backend/blob/327bcbd73b68ac7bdd0846b632b4fbae85c02afa/viewer/managers.py#L130-L151) · [Quality-status view](https://github.com/xchem/fragalysis-backend/blob/327bcbd73b68ac7bdd0846b632b4fbae85c02afa/viewer/views.py#L3367-L3379) · [Export behavior](https://github.com/xchem/fragalysis-backend/blob/327bcbd73b68ac7bdd0846b632b4fbae85c02afa/viewer/review_export.py)

## Access and delivery

Resolve the target through Fragalysis's existing project-aware read permissions before retrieving either collection. Anonymous callers can read public targets. Signed-in callers follow their existing project permissions. Match the target API's response for an unknown or inaccessible target. An accessible target with no grades returns HTTP 200 and `results: []`. The endpoints need only the target ID; the client should never have to enumerate observations, compounds, property names or page numbers.

Use set-based database queries and project only the fields needed for each response. Keep molecule structures, maps and unrelated target data out of both payloads. Scope single-response delivery to these bulk routes so existing list clients retain their pagination. Serve the JSON with negotiated compression where available and measure both queries and wire bytes on a large target. [Project-aware querysets](https://github.com/xchem/fragalysis-backend/blob/327bcbd73b68ac7bdd0846b632b4fbae85c02afa/api/security.py#L55-L86) · [Deployment compression notes](moorhen-static-deployment.md)

## Acceptance checks

| Check | Expected result |
| --- | --- |
| Two accessible targets share a compound and an identically named score property | Each GET for target A contains only A's records and definitions. Compare exact ID sets with database fixtures, including when the same user can read B. |
| Mixed score sources | Computed-set, upload-only and compound-only records all arrive. Distinct results survive joins and a zero or qualified value keeps its meaning. |
| Grade history and target membership | Experimental and virtual observations are covered. Two reviewers, an older main grade, a newer personal grade and a design in multiple sets all round-trip. Reading twice leaves main flags unchanged. |
| Public, private, missing and empty targets | Anonymous and signed-in access matches the target API. An authorized empty collection succeeds; an inaccessible target yields no records or definitions. |
| Large target exceeds the normal API page size | One scores GET includes all expected definition and result IDs. One independent grades GET includes all expected status IDs. Neither requires a follow-up page or details request. |

After deployment, the frontend can replace the per-observation and per-compound score reads with the scores GET, and point its periodic grade refresh at the grades GET for the active target. Saving a grade continues to use the existing write endpoint.
