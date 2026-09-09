# Source acquisition diagnostic

**Scope:** 10 failed same-event→two-source events from latest dry-run hold set.  
**No gates tuned. Nothing published.**

## Executive findings

| Classification | Count |
|----------------|------:|
| **EXTRACTION_FAILURE** | **6** |
| **SEARCH_QUERY_FAILURE** | **3** |
| **CANDIDATE_SELECTION_FAILURE** | **1** |
| FACT_SUPPORT_FAILURE | 0 |
| LEGITIMATE_NO_SECOND_SOURCE | 0 |

**Human-obvious valid second source available: 6 / 10**

### Dominant mechanism

Across all replayed candidates:

| Rejection bucket | Count |
|------------------|------:|
| `extraction:unwrap_failed` (Google News → publisher URL) | **99** |
| `tier_low` | 88 |
| `same_as_seed_url` | 86 |
| `syndicated_family` | 19 |
| Full path `WOULD_ACCEPT` (same-event + independent + reputable + extracted) | **0** |

**Primary blocker:** Google News RSS hits dominate search results; publisher unwrap fails before body extraction. Title-level same-event + independent + reputable candidates exist for 6/10 events, but none complete the extract→merge path in this replay.

**Secondary blocker:** Query construction often produces weak/non-event strings (`this best 2026`, `israel launche 2026`, `hurricane warn 2026`) that either retrieve junk or nearby coverage without a clean second confirmation.

### Per-event one-liners

1. **Hurricane Lowell / Hawaii** — CANDIDATE_SELECTION_FAILURE (UNCLEAR): AP/Guardian-class hits appear; same-event near-miss (0.62–0.70) + unwrap failures. Human would treat AP Lowell coverage as valid second source.
2. **Caitlin Clark / Team USA** — EXTRACTION_FAILURE: independent hits exist but unwrap fails (note: some title matches may be adjacent games — caution).
3. **Best domestic airline ranking** — SEARCH_QUERY_FAILURE: queries like `this best 2026` / gov site: — no independent reputable confirmations.
4. **Live Champions League table** — SEARCH_QUERY_FAILURE: soft/live table; no independent reputable second source in tops.
5. **Pakistan cricket conduct probe** — EXTRACTION_FAILURE: NYT/others appear same-event at title level; unwrap fails.
6. **Tokyo Film Festival** — EXTRACTION_FAILURE: related coverage exists; unwrap fails.
7. **Trump trade war / Congress** — EXTRACTION_FAILURE: The Hill-class hit; unwrap fails.
8. **Meghan Cotswolds rumours** — SEARCH_QUERY_FAILURE: no independent reputable second in tops (seed already Guardian).
9. **Piers Morgan Football Uncensored** — EXTRACTION_FAILURE: Deadline-family + others; unwrap fails.
10. **Israel strikes Lebanon** — EXTRACTION_FAILURE: Yahoo/AP-class Lebanon strike confirmations in results; unwrap fails.

---

## Breakdown

- **SEARCH_QUERY_FAILURE:** 3
- **CANDIDATE_SELECTION_FAILURE:** 1
- **EXTRACTION_FAILURE:** 6
- **FACT_SUPPORT_FAILURE:** 0
- **LEGITIMATE_NO_SECOND_SOURCE:** 0

**Human-obvious valid second source available:** 6 / 10

---

## Event 1: Hurricane warning issued for western Hawaii as Lowell approaches

**Drop reason (pipeline):** NO_SECOND_CANDIDATE_REACHED_MERGE
**Seed publisher:** CBS News (family: cbs)
**Seed source:** https://www.cbsnews.com/news/hurricane-lowell-western-hawaii/

**Event spine:**
```json
{
  "eventType": "other",
  "primaryEntities": [
    "Hurricane",
    "Hawaii",
    "Lowell",
    "The National Hurricane Center",
    "Hawaii's Kauai County",
    "Hurricane Lowell"
  ],
  "secondaryEntities": [
    "Category"
  ],
  "action": null,
  "object": "warning issued western approaches",
  "location": null,
  "jurisdiction": null,
  "competitionOrInstitution": null,
  "eventDate": null,
  "resultOrStatus": null,
  "signature": "other|ent:hurricane|ent2:hawaii|obj:warning_issued_western",
  "distinctiveTokens": [
    "hurricane",
    "hawaii",
    "lowell",
    "national",
    "center",
    "kauai",
    "county",
    "warning",
    "issued",
    "western",
    "approaches"
  ]
}
```

### SEARCH QUERY 1
Exact query: `hurricane warn 2026`

#### Candidate 1
- Title: Hawaii residents told to expect tropical storm conditions as Hurricane Lowell passes to the west
- URL: https://news.google.com/rss/articles/CBMiogFBVV95cUxOLTRXSU9HVHN4Wk03SG1FQ3NkbzNta1FOZUl1WThwb2VYS0dNaFRvam5Bd1JVT091RmlDTzVoaWoyX1locmNFWW4zMWlJanRBTFZoRl9kbGlPWWN3RUpjQW9wM3RudjgxM2ZNczZrVjJpNmtWdWNtSTM2eHZHcnhWMmplRlZYZERvTS1VQUlWamxjeXFBTUtHRE90b1ZFd0lDZ0E?oc=5
- Publisher: AP News
- Same event? **NO** (conf=0.62)
- Independent? **YES**
- Reputable enough? **YES**
- Extraction successful? **NO**
- Rejection reason: `extraction:unwrap_failed`
- Evidence: same_type:other; shared_entities:Hurricane,Hawaii,Lowell; strong_multi_entity_identity

#### Candidate 2
- Title: Hurricane Warning issued for Kauaʻi County; Rain from Lowell spreading over Kauaʻi and Oʻahu - Maui Now
- URL: https://news.google.com/rss/articles/CBMi1AFBVV95cUxOaFRvemVtSmZZT0lyWWhVYldVa29WVXVnRXdRemEtd1NkSFh4R01HZXpXR0RqNUN1Si0xUTRERFlkZ3ZDcjEtQUJ1RXBoYjJMTnRPNkR0V3BsWUExRVluUUdWa0M4U2t6WGozQlhfbW1YVklMTUpGVHVvU21tOVZ3LURXSHlqZldvQ1p6Sjk5alZlZGJvQmlxcEYtWWh5T1hiYkYzYU9tNE9ZbVZzdXhVWVJwcklxcXI0YV9jbDBtMUozNHg3NnFhNnV1ZFJZdzFFZ3loQQ?oc=5
- Publisher: Maui Now
- Same event? **NO** (conf=0.7)
- Independent? **YES**
- Reputable enough? **NO**
- Extraction successful? **N/A**
- Rejection reason: `tier_low:LOW`
- Evidence: same_type:other; shared_entities:Hurricane,Lowell,Hawaii's Kauai County; strong_multi_entity_identity; weak_distinctive_overlap:0.33

#### Candidate 3
- Title: Hurricane warning issued for Kaua‘i County as Lowell turns north with 115 mph sustained winds - Kauai Now
- URL: https://news.google.com/rss/articles/CBMi1wFBVV95cUxQbVdDdmxpLVNOR1F6WE82dEFyZEc0MWtiWDYwMDVHdmUyNlFlZVRLZUo0dG83Y3BoaEkyYVpLcWt1R0hGM195ZHRPajYtbVNma1FfT0d0Mm5Tc2pZNmVMWWdqcEc3alA2eWZ3RUVueG5YNHhpY0NMSXdCTi1PN2ZUb2U3SjVfVFBlSGgtNmQteFpPLWpvSXViaFJxbDZmQWNXTnpYUjF6bk1mcTQtY0pWaWFZdUhfdWtnZWNGNTNySmNuV2tueUkyYnlXejFtX2lnZU1Fako1NA?oc=5
- Publisher: Kauai Now
- Same event? **YES** (conf=0.8)
- Independent? **YES**
- Reputable enough? **NO**
- Extraction successful? **N/A**
- Rejection reason: `tier_low:LOW`
- Evidence: same_type:other; shared_entities:Hurricane,Lowell,The National Hurricane Center; strong_multi_entity_identity; distinctive_overlap:0.38

#### Candidate 4
- Title: Tropical Storm Edouard has formed in the Gulf of Mexico - NBC 5 Dallas-Fort Worth
- URL: https://news.google.com/rss/articles/CBMi8wFBVV95cUxOeFB0V1c3bnNxVXpSVkktVUdRVzBRd2VOcFd4OVlvSTNzNGpXYnlUeV9fT0JVQUpxNFdzUEJWVlRaTHY0TjY3ZGw1bVA1dl9GcFFPaEtMdGtOMFJKdWRFN1VPY256YXIxZTZxVzQ4QXEyUTI2Yk9laUtxckkxVEU1ekVTSjY3QlJXTFVXMmNaY2FrczlzOEoxdl9Cbm1qYXVoaENiWkRlaWZrZjBqd2NZNzFYUDJpT0ZkdVlxUmtQNTFleGpfZ2hyWmMyOU5iUXpFb1F0RTdoV2YzTjNQMUFkTVJuVzhrNXptczZYbTc2WENjT2PSAfsBQVVfeXFMTlVOcm9EVU4ydVRfTVhmQ0FKX25UNmh4NVdKb3hraXEzYWVJUjA2V3dBSk15bVduaGFXdVN1dWo5Ulp5UUR0Rl9jX0c5UlYwS2luNHlXOU1uMno0dXZ6a0xic09ZaVpnWFVUNmU2NUQ0SlpNUExxcFBidHRsVE9VVVNHbmhWaFZmNjdScEhqeUd6MlFMU1NrRDBUbjNYYUVBN3VvR25PY3ZVWnhZOEpSMTM5anFxU1I0Z0RjcTJpMUw1RzY3TGVWakx6SG9QVnplcXJrNDdQM2Zvc0FmU3BfSTRBQzU1NGVBSlRoZFk1Y20xS3hwNTdSblBzelU?oc=5
- Publisher: NBC 5 Dallas-Fort Worth
- Same event? **NO** (conf=0)
- Independent? **YES**
- Reputable enough? **NO**
- Extraction successful? **N/A**
- Rejection reason: `tier_low:LOW`
- Evidence: same_type:other

#### Candidate 5
- Title: A tropical storm is coming for the Houston area. Here’s how officials are responding - Houston Public Media
- URL: https://news.google.com/rss/articles/CBMi_AFBVV95cUxPZjNkX25yeUJWQ0ZsNWdDWmtPSkhTRU1ra2kxSEktM2NlRzR1M1kxeHgyVWtLM0t1amlvSnpSZE1JeUViWkJrQUNsVEo0ZmJUUkljLUNCZ2lETE41QkctOTFtYjU3cjduVU5fZHJkbzB0RU9iSl85OTQtOWRrZnIzeUVDQ2c3cWZsck1WcklQNzFDS3VZM08wdmpyakNVTTdhejJCNDh6am53eHlPWEE5ZzlSZWxBbVI1QnpZNVdtSzBRUnFlZGdOOHVEeTRRTjZueEdUNkFGeWcyaUNieW01c3BCWDRuVllYNms5YVpHeGlXWkNNNjk3UDdmaGHSAYQCQVVfeXFMUDA4UHNXbHJpRDVXMTllajZaSFltOC1fNTA2alVBUHV4TDhXTmFaVnppeGhEOXVvQmpHX2RWekhiZmRMc3FLbV83aHZHWERrZXNmdEVsLWc5Q3FDOUlUN3N5ZjhvOEpScFNKS3RBUzNSTmFBUWhsLVFJZGhZOUJZWlI5c0lpQk5WYVJnbnlWQ0NYMHJFcnBWRE9yY3p3Wnc0UVJJRVhnNl9GU0VnRWJ1WEJLVWFfMngyMFBQUGJHSXM4ODVWQmZ1bUMtdnBvMl9oVlY2NGNTSlM0cnZwQW1zeVhZVXJWb25aSkdTSzhGSVBMcGlPY3BmTHNlN2RWWGhIcF9KZF8?oc=5
- Publisher: Houston Public Media
- Same event? **NO** (conf=0)
- Independent? **YES**
- Reputable enough? **NO**
- Extraction successful? **N/A**
- Rejection reason: `tier_low:LOW`
- Evidence: same_type:other

### SEARCH QUERY 2
Exact query: `hurricane warn official`

#### Candidate 1
- Title: Hurricane Warning issued for Kauaʻi County; Rain from Lowell spreading over Kauaʻi and Oʻahu - Maui Now
- URL: https://news.google.com/rss/articles/CBMi1AFBVV95cUxOaFRvemVtSmZZT0lyWWhVYldVa29WVXVnRXdRemEtd1NkSFh4R01HZXpXR0RqNUN1Si0xUTRERFlkZ3ZDcjEtQUJ1RXBoYjJMTnRPNkR0V3BsWUExRVluUUdWa0M4U2t6WGozQlhfbW1YVklMTUpGVHVvU21tOVZ3LURXSHlqZldvQ1p6Sjk5alZlZGJvQmlxcEYtWWh5T1hiYkYzYU9tNE9ZbVZzdXhVWVJwcklxcXI0YV9jbDBtMUozNHg3NnFhNnV1ZFJZdzFFZ3loQQ?oc=5
- Publisher: Maui Now
- Same event? **NO** (conf=0.7)
- Independent? **YES**
- Reputable enough? **NO**
- Extraction successful? **N/A**
- Rejection reason: `tier_low:LOW`
- Evidence: same_type:other; shared_entities:Hurricane,Lowell,Hawaii's Kauai County; strong_multi_entity_identity; weak_distinctive_overlap:0.33

#### Candidate 2
- Title: Hurricane warning issued for Kaua‘i County as Lowell turns north with 115 mph sustained winds - Kauai Now
- URL: https://news.google.com/rss/articles/CBMi1wFBVV95cUxQbVdDdmxpLVNOR1F6WE82dEFyZEc0MWtiWDYwMDVHdmUyNlFlZVRLZUo0dG83Y3BoaEkyYVpLcWt1R0hGM195ZHRPajYtbVNma1FfT0d0Mm5Tc2pZNmVMWWdqcEc3alA2eWZ3RUVueG5YNHhpY0NMSXdCTi1PN2ZUb2U3SjVfVFBlSGgtNmQteFpPLWpvSXViaFJxbDZmQWNXTnpYUjF6bk1mcTQtY0pWaWFZdUhfdWtnZWNGNTNySmNuV2tueUkyYnlXejFtX2lnZU1Fako1NA?oc=5
- Publisher: Kauai Now
- Same event? **YES** (conf=0.8)
- Independent? **YES**
- Reputable enough? **NO**
- Extraction successful? **N/A**
- Rejection reason: `tier_low:LOW`
- Evidence: same_type:other; shared_entities:Hurricane,Lowell,The National Hurricane Center; strong_multi_entity_identity; distinctive_overlap:0.38

#### Candidate 3
- Title: Storm updates: Kauaʻi County under Hurricane Warning as Lowell approaches
- URL: https://news.google.com/rss/articles/CBMiZEFVX3lxTE9xTFhfd3dLSThjTkhYVzh1UWJVMnFCU2FOTGdtZEN1MXl2UGpwTnNkN19HNWg2aC1rVXZncmhRYS1lUlhsSWh1aURvV1VlV0VYdmFDb3pwRmlDTTZsNmlJNU9BWlg?oc=5
- Publisher: hawaiipublicradio.org
- Same event? **YES** (conf=0.8)
- Independent? **YES**
- Reputable enough? **NO**
- Extraction successful? **N/A**
- Rejection reason: `tier_low:LOW`
- Evidence: same_type:other; shared_entities:Hurricane,Lowell,Hawaii's Kauai County; strong_multi_entity_identity; distinctive_overlap:0.38

#### Candidate 4
- Title: Hurricane warning issued for western Hawaii as Lowell approaches
- URL: https://news.google.com/rss/articles/CBMibkFVX3lxTE1Vb0x0SkV1TV9INmhFN0RFd015Qno3M2FBcGs3eGFrbWpzUWNjQUxjSnZTVG10WWlZYW9jQzh2X1p2ZC0wci1ZQjZMWVlxcFUxdDhfckZCX1puaWFPSWppckZxUDlNLWV0NnRDUHVn?oc=5
- Publisher: CBS News
- Same event? **YES** (conf=0.96)
- Independent? **NO**
- Reputable enough? **YES**
- Extraction successful? **N/A**
- Rejection reason: `syndicated_family:cbs`
- Evidence: same_type:other; shared_entities:Hurricane,Hawaii,Lowell; strong_multi_entity_identity; distinctive_overlap:0.64; object_overlap:1.00

#### Candidate 5
- Title: Tropical Storm Edouard has formed in the Gulf of Mexico - NBC 5 Dallas-Fort Worth
- URL: https://news.google.com/rss/articles/CBMi8wFBVV95cUxOeFB0V1c3bnNxVXpSVkktVUdRVzBRd2VOcFd4OVlvSTNzNGpXYnlUeV9fT0JVQUpxNFdzUEJWVlRaTHY0TjY3ZGw1bVA1dl9GcFFPaEtMdGtOMFJKdWRFN1VPY256YXIxZTZxVzQ4QXEyUTI2Yk9laUtxckkxVEU1ekVTSjY3QlJXTFVXMmNaY2FrczlzOEoxdl9Cbm1qYXVoaENiWkRlaWZrZjBqd2NZNzFYUDJpT0ZkdVlxUmtQNTFleGpfZ2hyWmMyOU5iUXpFb1F0RTdoV2YzTjNQMUFkTVJuVzhrNXptczZYbTc2WENjT2PSAfsBQVVfeXFMTlVOcm9EVU4ydVRfTVhmQ0FKX25UNmh4NVdKb3hraXEzYWVJUjA2V3dBSk15bVduaGFXdVN1dWo5Ulp5UUR0Rl9jX0c5UlYwS2luNHlXOU1uMno0dXZ6a0xic09ZaVpnWFVUNmU2NUQ0SlpNUExxcFBidHRsVE9VVVNHbmhWaFZmNjdScEhqeUd6MlFMU1NrRDBUbjNYYUVBN3VvR25PY3ZVWnhZOEpSMTM5anFxU1I0Z0RjcTJpMUw1RzY3TGVWakx6SG9QVnplcXJrNDdQM2Zvc0FmU3BfSTRBQzU1NGVBSlRoZFk1Y20xS3hwNTdSblBzelU?oc=5
- Publisher: NBC 5 Dallas-Fort Worth
- Same event? **NO** (conf=0)
- Independent? **YES**
- Reputable enough? **NO**
- Extraction successful? **N/A**
- Rejection reason: `tier_low:LOW`
- Evidence: same_type:other

### SEARCH QUERY 3
Exact query: `hurricane warning issued western`

#### Candidate 1
- Title: Hurricane warning issued for western Hawaii as Lowell approaches
- URL: https://news.google.com/rss/articles/CBMibkFVX3lxTE1Vb0x0SkV1TV9INmhFN0RFd015Qno3M2FBcGs3eGFrbWpzUWNjQUxjSnZTVG10WWlZYW9jQzh2X1p2ZC0wci1ZQjZMWVlxcFUxdDhfckZCX1puaWFPSWppckZxUDlNLWV0NnRDUHVn?oc=5
- Publisher: CBS News
- Same event? **YES** (conf=0.96)
- Independent? **NO**
- Reputable enough? **YES**
- Extraction successful? **N/A**
- Rejection reason: `syndicated_family:cbs`
- Evidence: same_type:other; shared_entities:Hurricane,Hawaii,Lowell; strong_multi_entity_identity; distinctive_overlap:0.64; object_overlap:1.00

#### Candidate 2
- Title: TRACKING LOWELL
- URL: https://news.google.com/rss/articles/CBMikAJBVV95cUxQMDFreV9QWmxocHQxODRUTGdxVlVpZUtwVEZoUjRiU2lLN2wtTXEtYVBGV1hieWhqY0I5VDRBaDEyNW5qRWZsN0xReGhScS1jR0VkVVFJQVNCQmUyVEZONmxvdU5CVzE3eHN3bl90Yk80UHQwemU3WGJXQlNmalJFNEpVcFAxYXRBSk5UaVBCUjRvVHNUcnVnTVYxYzFWOEFtbVRsZ00zZjFYclZ0THRDVEh0V3ZrcUdBQW9GUlVjb0pCRzNrR0h2RDZIbDgtRTlDTEt0ZndsQ0FNdjJWcjJucXg2R2dQVVkzX3JIdUZUWm1CYXZVLU1fWEJOREFiTWRodWdSX1BucGtsaHJlaEhxZg?oc=5
- Publisher: kitv.com
- Same event? **NO** (conf=0.28)
- Independent? **YES**
- Reputable enough? **YES**
- Extraction successful? **NO**
- Rejection reason: `extraction:unwrap_failed`
- Evidence: same_type:other; shared_entity:Lowell

#### Candidate 3
- Title: Hurricane Warning issued for Kauaʻi County; Rain from Lowell spreading over Kauaʻi and Oʻahu - Maui Now
- URL: https://news.google.com/rss/articles/CBMi1AFBVV95cUxOaFRvemVtSmZZT0lyWWhVYldVa29WVXVnRXdRemEtd1NkSFh4R01HZXpXR0RqNUN1Si0xUTRERFlkZ3ZDcjEtQUJ1RXBoYjJMTnRPNkR0V3BsWUExRVluUUdWa0M4U2t6WGozQlhfbW1YVklMTUpGVHVvU21tOVZ3LURXSHlqZldvQ1p6Sjk5alZlZGJvQmlxcEYtWWh5T1hiYkYzYU9tNE9ZbVZzdXhVWVJwcklxcXI0YV9jbDBtMUozNHg3NnFhNnV1ZFJZdzFFZ3loQQ?oc=5
- Publisher: Maui Now
- Same event? **NO** (conf=0.7)
- Independent? **YES**
- Reputable enough? **NO**
- Extraction successful? **N/A**
- Rejection reason: `tier_low:LOW`
- Evidence: same_type:other; shared_entities:Hurricane,Lowell,Hawaii's Kauai County; strong_multi_entity_identity; weak_distinctive_overlap:0.33

#### Candidate 4
- Title: Tropical Storm Warnings issued as Category 3 Hurricane Lowell tracks toward Hawaii - FOX Weather
- URL: https://news.google.com/rss/articles/CBMiqwFBVV95cUxQVUhQd0JSa0FPWXBlZ1ZrSkNhdFRsREFTcHBqOUpKYlhiOTc0eTEwTDBTcGVKSlplLUs3RVNBUTgxb3lLVENUcG15SEdEci14Rl9reGpQYndkbU1QWmRGT1VzSjRub2JScVZpZFQ4N05qMmNnQ2RLdExubkJ3LWdZSlFNSzducUEyQnZZeVhsc2hvdm5VOHZJZkplMW9jd1hFNllDV3dOcGI3VEXSAbABQVVfeXFMTkliREZITjNPVHljRUpYaWlGNHV4d1ZUMEttd2xaRzBDU3ZSOVNYUHZTSDgxVjNGWWUwRml5dmJyX1B0cWVvVE5OLUJNbFRCVWdIMTBpOHpqZHF2UmRydXdhaXlFZUszQVJnVnh3dml4ajFMdy11UVViVE1NelBpcWlxVkxrSm5LNnNQdjY0YVZXa2FpdnBJZjZ6aEEtTnJqRTlycE5EbE5XV2d6QzBtU2g?oc=5
- Publisher: FOX Weather
- Same event? **NO** (conf=0.7)
- Independent? **YES**
- Reputable enough? **NO**
- Extraction successful? **N/A**
- Rejection reason: `tier_low:LOW`
- Evidence: same_type:other; shared_entities:Hurricane,Hawaii,Lowell; strong_multi_entity_identity; weak_distinctive_overlap:0.22

#### Candidate 5
- Title: Hurricane Lowell prompts hurricane warnings for Hawaii - The Weather Channel
- URL: https://news.google.com/rss/articles/CBMijwFBVV95cUxOUDJWeXM5akNWZGRxSDBnOU9EZF93RVYyZWc1S3QwYVFqQ1JUQk9PT2pQSVpYUnBjZUNmWjNVZWJUZXlGbDlVRkhLQmpXMkptSnlsbnFlVXF5MElBeWFSTGRQaGN1UGdJbWJUdHNXdmFXaFJiUi1ObnowbUYxSkZNWS1jeGpzOVNzeHB5U3Zwdw?oc=5
- Publisher: The Weather Channel
- Same event? **NO** (conf=0.7)
- Independent? **YES**
- Reputable enough? **NO**
- Extraction successful? **N/A**
- Rejection reason: `tier_low:LOW`
- Evidence: same_type:other; shared_entities:Hurricane,Hawaii,Lowell; strong_multi_entity_identity; weak_distinctive_overlap:0.20

### SEARCH QUERY 4
Exact query: `hurricane warn site:reuters.com OR site:apnews.com OR site:bbc.co.uk OR site:cbc.ca OR site:abc.net.au`

#### Candidate 1
- Title: Hawaii residents told to expect tropical storm conditions as Hurricane Lowell passes to the west
- URL: https://news.google.com/rss/articles/CBMiogFBVV95cUxOLTRXSU9HVHN4Wk03SG1FQ3NkbzNta1FOZUl1WThwb2VYS0dNaFRvam5Bd1JVT091RmlDTzVoaWoyX1locmNFWW4zMWlJanRBTFZoRl9kbGlPWWN3RUpjQW9wM3RudjgxM2ZNczZrVjJpNmtWdWNtSTM2eHZHcnhWMmplRlZYZERvTS1VQUlWamxjeXFBTUtHRE90b1ZFd0lDZ0E?oc=5
- Publisher: AP News
- Same event? **NO** (conf=0.62)
- Independent? **YES**
- Reputable enough? **YES**
- Extraction successful? **NO**
- Rejection reason: `extraction:unwrap_failed`
- Evidence: same_type:other; shared_entities:Hurricane,Hawaii,Lowell; strong_multi_entity_identity

#### Candidate 2
- Title: Edouard weakens into a tropical depression after landfall but still dumping rain into Texas
- URL: https://news.google.com/rss/articles/CBMirwFBVV95cUxOeWhfenVoMUN6dnRmLWZVQ2c5bkZKQTBRRG9XRjEyOHZSTVp1MVlTMTh2bkRzdGRvZXRIbUJGeFhYbjBkcDZXNVgwa2lXZExTREI2VWJ4dzc4aHhIYkRzNFFrMVMzZGFhdTZqR29IVE04cURuM2xlQ1ZOR2NnMk5Hd09Bbk84SS1vWHY2bmo4QkZLc19rTnBQeUxDcUQ2TDlOTlBkLVVqbkZlVXZYbEJZ?oc=5
- Publisher: AP News
- Same event? **NO** (conf=0)
- Independent? **YES**
- Reputable enough? **YES**
- Extraction successful? **NO**
- Rejection reason: `extraction:unwrap_failed`
- Evidence: same_type:other
- Conflicts: no_shared_principal_entity; low_distinctive_overlap; object_mismatch

#### Candidate 3
- Title: Storm creates huge waves and dangerous currents at southern California beaches
- URL: https://news.google.com/rss/articles/CBMirgFBVV95cUxQQTNkRTNYLXNrYWFwY0xHVktSSDhDXzBZNWZIVnN6R0dKZEEwN3VtSElMeDV4UnZKcUl5c1lxa1pabnRVNjVQWWppbURfSDNvcnpyVl9pNGlRaGtQWlA2N2s4YTd0NG9WbElfZ3haMS1OMVdQbnFNUVNrQVNKcmVCRjZfUVpaMlAyd3FjY1R0YTZkMjFYU0UzXzVuZmdoeElaNFlIazFsYWhMcFhUemc?oc=5
- Publisher: AP News
- Same event? **NO** (conf=0)
- Independent? **YES**
- Reputable enough? **YES**
- Extraction successful? **NO**
- Rejection reason: `extraction:unwrap_failed`
- Evidence: same_type:other
- Conflicts: no_shared_principal_entity; low_distinctive_overlap; object_mismatch

#### Candidate 4
- Title: Former Tropical Storm Edouard lingers over Texas, flooding homes and roadways
- URL: https://news.google.com/rss/articles/CBMirgFBVV95cUxQTkZWM010U05DNldzYTNyNXFhRlp0WG9KTkYweFBvRHd6eHRtc0I0SjByUUVEME5yb20wb3NkWExRYzdTSFZDQnRiXzZxUlJUaFFxekgyYzJLa2ZBNE1RNVFFTTRuY0Q3WHZCS0Z1WmhvNXpyajVDUXk2eE51VE4taDkzNHVWQWxNYWZqNE9CWDY1Q0NVdDY4VjgxZlZQUUx2dzVUamctOFhJc1hzU0E?oc=5
- Publisher: AP News
- Same event? **NO** (conf=0)
- Independent? **YES**
- Reputable enough? **YES**
- Extraction successful? **NO**
- Rejection reason: `extraction:unwrap_failed`
- Evidence: same_type:other
- Conflicts: no_shared_principal_entity; low_distinctive_overlap; object_mismatch

#### Candidate 5
- Title: Chinese students marooned in floods unleashed by Typhoon Saudel's rains
- URL: https://news.google.com/rss/articles/CBMiwgFBVV95cUxOOE5iQlhuYXA5NkdlOG1RSDFCZVNnSkUzR1lZdExfdXNiaXFPM1BiaFphYWw4YnN5YndKTWR4RnFTU1R5dUxSUXJYZUMwektKSGtlWVBINFJ0dllCSHp6X3hnZ29PSEtGd29iOWo0dE4waUtsYXpoSVotVU05ai05WUJja2RWTXRQY1NTY1VIblZnelBaZUFTcDdZTktPTi1KRmFXR1hHMWMyUzdnWDN1dTNZTU1YeGhXNlZzUUthSkZsdw?oc=5
- Publisher: Reuters
- Same event? **NO** (conf=0)
- Independent? **YES**
- Reputable enough? **YES**
- Extraction successful? **NO**
- Rejection reason: `extraction:unwrap_failed`
- Evidence: same_type:other
- Conflicts: no_shared_principal_entity; low_distinctive_overlap; object_mismatch

### CONFIRMATION QUERY 5
Exact query: `"Hurricane" "Hawaii"`

#### Candidate 1
- Title: Hawaii declares state of emergency as Hurricane Lowell approaches islands
- URL: https://news.google.com/rss/articles/CBMilAFBVV95cUxQTXFsMnVBWFpYaVZIUU5SRVJLbzB3enRkVnBreVJIdnFHU3B0VkxkYUFuYVpDNnJBZnk5dnp0Rmtlc0RhUXJBbnFGN0poRUtTTXdfcXJEQThBeHR0SElCUW1LdUVwV1JteXdRYXhUOVdfYTRwYTBfOGxXem5WSlNIWDg5amhCMmItTXlGMjRjZE02N2sz?oc=5
- Publisher: theguardian.com
- Same event? **NO** (conf=0.7)
- Independent? **YES**
- Reputable enough? **YES**
- Extraction successful? **NO**
- Rejection reason: `extraction:unwrap_failed`
- Evidence: same_type:other; shared_entities:Hurricane,Hawaii,Lowell; strong_multi_entity_identity; weak_distinctive_overlap:0.27

#### Candidate 2
- Title: Category 4 Hurricane Lowell forecasted to curve north toward islands - KHON2
- URL: https://news.google.com/rss/articles/CBMiiAFBVV95cUxQQ2ZpVFU4aWEzTmZISjBxYWxrNC04bUthYnZzMDFfWlctQklVMjVyWjdvb0VmQjVjcU5kdjNIazdjRHZLX3JyclUyMFdQTTBPU2t2dkhLTzlLUnFweXJ1OTJCR1Z6LUtIQ1RQZTkyT2NtcmlwTVRmenlhUzFVbVEtbmhySWxFeU1Q0gGOAUFVX3lxTE81c1lvckstMEpZNWFwYnpLX0F6elVIb2g1N2Zqc3V6LTQ3QlRnOTRFQTNFOVF2ZWtqUmRsSHhmYWVCdWQ0Vlk2Ymx0V083MVMwWkhaVzNNYzUxSHI5NVNhVnpNTzZYMWNKT3BwU3J3NkF4X1k4dWNMNHFGclAxMno2WE9pckdiLWV2SUUtRkE?oc=5
- Publisher: KHON2
- Same event? **NO** (conf=0.62)
- Independent? **YES**
- Reputable enough? **NO**
- Extraction successful? **N/A**
- Rejection reason: `tier_low:LOW`
- Evidence: same_type:other; shared_entities:Hurricane,Lowell,Hurricane Lowell; strong_multi_entity_identity

#### Candidate 3
- Title: How close to Hawaii will Hurricane Lowell get? - Yale Climate Connections
- URL: https://news.google.com/rss/articles/CBMikwFBVV95cUxQamFNX2RuYXY4MDZfVDFpQUxCMkZYQWhtYnhZVmdLQkt2Mjk4ajFqMWw4cFJzWWYzOWk1anc3emZHWHk1RGd5VllDUGJCNGtaYTBmekpzSzRfTUktcjdyOGJ3aG1zcTNIZWRxOHdQVXB3RzA3dW1RX1IzT09fMjJzQ3FtYW9CNmVvTVFRUWNlQ2JCRzQ?oc=5
- Publisher: Yale Climate Connections
- Same event? **NO** (conf=0.7)
- Independent? **YES**
- Reputable enough? **NO**
- Extraction successful? **N/A**
- Rejection reason: `tier_low:LOW`
- Evidence: same_type:other; shared_entities:Hurricane,Hawaii,Lowell; strong_multi_entity_identity; weak_distinctive_overlap:0.20

#### Candidate 4
- Title: Hurricane warning issued for western Hawaii as Lowell approaches
- URL: https://news.google.com/rss/articles/CBMibkFVX3lxTE1Vb0x0SkV1TV9INmhFN0RFd015Qno3M2FBcGs3eGFrbWpzUWNjQUxjSnZTVG10WWlZYW9jQzh2X1p2ZC0wci1ZQjZMWVlxcFUxdDhfckZCX1puaWFPSWppckZxUDlNLWV0NnRDUHVn?oc=5
- Publisher: CBS News
- Same event? **YES** (conf=0.96)
- Independent? **NO**
- Reputable enough? **YES**
- Extraction successful? **N/A**
- Rejection reason: `syndicated_family:cbs`
- Evidence: same_type:other; shared_entities:Hurricane,Hawaii,Lowell; strong_multi_entity_identity; distinctive_overlap:0.64; object_overlap:1.00

#### Candidate 5
- Title: Hurricane Lowell’s forecast path shifts closer to Hawaii, increasing danger
- URL: https://news.google.com/rss/articles/CBMiiwFBVV95cUxQN0VZZ2ZDMVljSkU3YUtIWmMtU3dfc0FILWJMdjhTRDNkaDJFSzZFcGhGTmI2dnctVzV4VlBBTjZYQUpfX2pMdEU0SlRJNFRYcUxWdS1IWFdMazZqOTlWRlRNdm9TMHRibWRTaTcxWmcwaE4wbmxDZ3NHOGNCSlQ5YmttVENGTlN3M3JN?oc=5
- Publisher: CNN
- Same event? **NO** (conf=0.62)
- Independent? **YES**
- Reputable enough? **YES**
- Extraction successful? **NO**
- Rejection reason: `extraction:unwrap_failed`
- Evidence: same_type:other; shared_entities:Hurricane,Hawaii,Lowell; strong_multi_entity_identity

### CONFIRMATION QUERY 6
Exact query: `"Hurricane" hurricane warning issued`

#### Candidate 1
- Title: Hurricane warning issued for western Hawaii as Lowell approaches
- URL: https://news.google.com/rss/articles/CBMibkFVX3lxTE1Vb0x0SkV1TV9INmhFN0RFd015Qno3M2FBcGs3eGFrbWpzUWNjQUxjSnZTVG10WWlZYW9jQzh2X1p2ZC0wci1ZQjZMWVlxcFUxdDhfckZCX1puaWFPSWppckZxUDlNLWV0NnRDUHVn?oc=5
- Publisher: CBS News
- Same event? **YES** (conf=0.96)
- Independent? **NO**
- Reputable enough? **YES**
- Extraction successful? **N/A**
- Rejection reason: `syndicated_family:cbs`
- Evidence: same_type:other; shared_entities:Hurricane,Hawaii,Lowell; strong_multi_entity_identity; distinctive_overlap:0.64; object_overlap:1.00

#### Candidate 2
- Title: Hurricane Warning issued for Kauaʻi County; Rain from Lowell spreading over Kauaʻi and Oʻahu - Maui Now
- URL: https://news.google.com/rss/articles/CBMi1AFBVV95cUxOaFRvemVtSmZZT0lyWWhVYldVa29WVXVnRXdRemEtd1NkSFh4R01HZXpXR0RqNUN1Si0xUTRERFlkZ3ZDcjEtQUJ1RXBoYjJMTnRPNkR0V3BsWUExRVluUUdWa0M4U2t6WGozQlhfbW1YVklMTUpGVHVvU21tOVZ3LURXSHlqZldvQ1p6Sjk5alZlZGJvQmlxcEYtWWh5T1hiYkYzYU9tNE9ZbVZzdXhVWVJwcklxcXI0YV9jbDBtMUozNHg3NnFhNnV1ZFJZdzFFZ3loQQ?oc=5
- Publisher: Maui Now
- Same event? **NO** (conf=0.7)
- Independent? **YES**
- Reputable enough? **NO**
- Extraction successful? **N/A**
- Rejection reason: `tier_low:LOW`
- Evidence: same_type:other; shared_entities:Hurricane,Lowell,Hawaii's Kauai County; strong_multi_entity_identity; weak_distinctive_overlap:0.33

#### Candidate 3
- Title: Hurricane warning issued for Kaua‘i County as Lowell turns north with 115 mph sustained winds - Kauai Now
- URL: https://news.google.com/rss/articles/CBMi1wFBVV95cUxQbVdDdmxpLVNOR1F6WE82dEFyZEc0MWtiWDYwMDVHdmUyNlFlZVRLZUo0dG83Y3BoaEkyYVpLcWt1R0hGM195ZHRPajYtbVNma1FfT0d0Mm5Tc2pZNmVMWWdqcEc3alA2eWZ3RUVueG5YNHhpY0NMSXdCTi1PN2ZUb2U3SjVfVFBlSGgtNmQteFpPLWpvSXViaFJxbDZmQWNXTnpYUjF6bk1mcTQtY0pWaWFZdUhfdWtnZWNGNTNySmNuV2tueUkyYnlXejFtX2lnZU1Fako1NA?oc=5
- Publisher: Kauai Now
- Same event? **YES** (conf=0.8)
- Independent? **YES**
- Reputable enough? **NO**
- Extraction successful? **N/A**
- Rejection reason: `tier_low:LOW`
- Evidence: same_type:other; shared_entities:Hurricane,Lowell,The National Hurricane Center; strong_multi_entity_identity; distinctive_overlap:0.38

#### Candidate 4
- Title: High surf warning issued for parts of Big Island as Hurricane Lowell moves north - Big Island Now
- URL: https://news.google.com/rss/articles/CBMi1wFBVV95cUxORHV6dEExNk1pbnRKVTZxcGVMMzc1U0F1UG1nVWRFNkY5Ukl1eHBJUUJNR0VDcWw5SG44Z3RzUUtSWXZsaWRXWG1aVnVRUWNWd0h2RjU2M0VfNHgtRVhGYlRVLW51LVF3LXVWMERjYklfRzZ6R0NSN2NEUjJ0Nm56dk9DWUJqbEVGYWdrNTFPeTY2VDJ3Wml4U3F6aFBVRWZUdllRVVZKX2l1Qk9YcFRNVG9OWUZtbW5HaW9IdnpOeC1Gd3NOakM5bk5md1ZLVlpkNWxFeTlhbw?oc=5
- Publisher: Big Island Now
- Same event? **NO** (conf=0.7)
- Independent? **YES**
- Reputable enough? **NO**
- Extraction successful? **N/A**
- Rejection reason: `tier_low:LOW`
- Evidence: same_type:other; shared_entities:Hurricane,Lowell,Hurricane Lowell; strong_multi_entity_identity; weak_distinctive_overlap:0.25

#### Candidate 5
- Title: Tropical Storm Warnings issued as Category 3 Hurricane Lowell tracks toward Hawaii - FOX Weather
- URL: https://news.google.com/rss/articles/CBMiqwFBVV95cUxQVUhQd0JSa0FPWXBlZ1ZrSkNhdFRsREFTcHBqOUpKYlhiOTc0eTEwTDBTcGVKSlplLUs3RVNBUTgxb3lLVENUcG15SEdEci14Rl9reGpQYndkbU1QWmRGT1VzSjRub2JScVZpZFQ4N05qMmNnQ2RLdExubkJ3LWdZSlFNSzducUEyQnZZeVhsc2hvdm5VOHZJZkplMW9jd1hFNllDV3dOcGI3VEXSAbABQVVfeXFMTkliREZITjNPVHljRUpYaWlGNHV4d1ZUMEttd2xaRzBDU3ZSOVNYUHZTSDgxVjNGWWUwRml5dmJyX1B0cWVvVE5OLUJNbFRCVWdIMTBpOHpqZHF2UmRydXdhaXlFZUszQVJnVnh3dml4ajFMdy11UVViVE1NelBpcWlxVkxrSm5LNnNQdjY0YVZXa2FpdnBJZjZ6aEEtTnJqRTlycE5EbE5XV2d6QzBtU2g?oc=5
- Publisher: FOX Weather
- Same event? **NO** (conf=0.7)
- Independent? **YES**
- Reputable enough? **NO**
- Extraction successful? **N/A**
- Rejection reason: `tier_low:LOW`
- Evidence: same_type:other; shared_entities:Hurricane,Hawaii,Lowell; strong_multi_entity_identity; weak_distinctive_overlap:0.22

### CONFIRMATION QUERY 7
Exact query: `Hurricane site:reuters.com OR site:apnews.com OR site:bbc.co.uk OR site:theguardian.com OR site:abc.net.au OR site:cbc.ca OR site:npr.org`

#### Candidate 1
- Title: Hawaii declares state of emergency as Hurricane Lowell approaches islands
- URL: https://news.google.com/rss/articles/CBMilAFBVV95cUxQTXFsMnVBWFpYaVZIUU5SRVJLbzB3enRkVnBreVJIdnFHU3B0VkxkYUFuYVpDNnJBZnk5dnp0Rmtlc0RhUXJBbnFGN0poRUtTTXdfcXJEQThBeHR0SElCUW1LdUVwV1JteXdRYXhUOVdfYTRwYTBfOGxXem5WSlNIWDg5amhCMmItTXlGMjRjZE02N2sz?oc=5
- Publisher: theguardian.com
- Same event? **NO** (conf=0.7)
- Independent? **YES**
- Reputable enough? **YES**
- Extraction successful? **NO**
- Rejection reason: `extraction:unwrap_failed`
- Evidence: same_type:other; shared_entities:Hurricane,Hawaii,Lowell; strong_multi_entity_identity; weak_distinctive_overlap:0.27

#### Candidate 2
- Title: Storm creates huge waves and dangerous currents at southern California beaches
- URL: https://news.google.com/rss/articles/CBMirgFBVV95cUxQQTNkRTNYLXNrYWFwY0xHVktSSDhDXzBZNWZIVnN6R0dKZEEwN3VtSElMeDV4UnZKcUl5c1lxa1pabnRVNjVQWWppbURfSDNvcnpyVl9pNGlRaGtQWlA2N2s4YTd0NG9WbElfZ3haMS1OMVdQbnFNUVNrQVNKcmVCRjZfUVpaMlAyd3FjY1R0YTZkMjFYU0UzXzVuZmdoeElaNFlIazFsYWhMcFhUemc?oc=5
- Publisher: AP News
- Same event? **NO** (conf=0)
- Independent? **YES**
- Reputable enough? **YES**
- Extraction successful? **NO**
- Rejection reason: `extraction:unwrap_failed`
- Evidence: same_type:other
- Conflicts: no_shared_principal_entity; low_distinctive_overlap; object_mismatch

#### Candidate 3
- Title: Hawaii residents told to expect tropical storm conditions as Hurricane Lowell passes to the west
- URL: https://news.google.com/rss/articles/CBMiogFBVV95cUxOLTRXSU9HVHN4Wk03SG1FQ3NkbzNta1FOZUl1WThwb2VYS0dNaFRvam5Bd1JVT091RmlDTzVoaWoyX1locmNFWW4zMWlJanRBTFZoRl9kbGlPWWN3RUpjQW9wM3RudjgxM2ZNczZrVjJpNmtWdWNtSTM2eHZHcnhWMmplRlZYZERvTS1VQUlWamxjeXFBTUtHRE90b1ZFd0lDZ0E?oc=5
- Publisher: AP News
- Same event? **NO** (conf=0.62)
- Independent? **YES**
- Reputable enough? **YES**
- Extraction successful? **NO**
- Rejection reason: `extraction:unwrap_failed`
- Evidence: same_type:other; shared_entities:Hurricane,Hawaii,Lowell; strong_multi_entity_identity

#### Candidate 4
- Title: Weather tracker: Hurricanes in the Pacific, but none yet this season in the Atlantic
- URL: https://news.google.com/rss/articles/CBMiqwFBVV95cUxQSUxaSHFHajh0TXhHWWlkWk5UM0pNRkFyQkZRRGZOdlRtMTJQS0c1aExjVVlPRjI3bDN4cmE4MS1UYk41MmwyRkZOWjlMNHhJcHJaQ2w2d0F2RTFaZXRiQm5weE05aGhCb09GeWQtQ3EzcDh2RGVZSHpUZU9BT244OV9TenVoN0xNNHZyN3lXNjRZVy13aWtlTlZ3aFkzM2FaRGNsclZvMHZIbzQ?oc=5
- Publisher: theguardian.com
- Same event? **NO** (conf=0.1)
- Independent? **YES**
- Reputable enough? **YES**
- Extraction successful? **NO**
- Rejection reason: `extraction:unwrap_failed`
- Evidence: same_type:other; shared_entity:Hurricane
- Conflicts: object_mismatch

#### Candidate 5
- Title: This week in science: Archaeology fakes, hurricanes and lizards, and heat health effects - NPR
- URL: https://news.google.com/rss/articles/CBMiygFBVV95cUxPRk1mNHVmRktNbG5pN2t5eDhxdWFjQ1RpSk5OSjlLeWJPOEhseHZHVDhiWk1WenVmbkVxMFZCaklHSkFFN0RYVEo0TjNkSlpjbDl1R1EyWXBfejlXWWNHSjFRRzRHSFJJSmM5TkNlYzhmaXNTRFFUcDRDREJ4NFNtd08xQVU0NEdPSGw5QVRPamUyek9fd3puN2Q1U1VfWTRkN2JDclJhaTZmTi1WbUtZcXFRU3lBellRMVV0VHVKeFZ3eTlPZWhweEln?oc=5
- Publisher: NPR
- Same event? **NO** (conf=0)
- Independent? **YES**
- Reputable enough? **YES**
- Extraction successful? **NO**
- Rejection reason: `extraction:unwrap_failed`
- Evidence: same_type:other
- Conflicts: no_shared_principal_entity; low_distinctive_overlap; object_mismatch

**DID A HUMAN-OBVIOUS VALID SECOND SOURCE EXIST?** **UNCLEAR**
- Note: Near-miss: theguardian.com conf=0.7 — Hawaii declares state of emergency as Hurricane Lowell approaches isla
- **Classification: CANDIDATE_SELECTION_FAILURE**
- High-confidence near-miss rejected by same-event: extraction:unwrap_failed

---

## Event 2: Caitlin Clark Posts Unwanted First in Team USA's Narrow Win Over Italy

**Drop reason (pipeline):** NO_SECOND_CANDIDATE_REACHED_MERGE
**Seed publisher:** Newsweek (family: newsweek.com)
**Seed source:** https://www.newsweek.com/sports/caitlin-clark-posts-unwanted-first-in-team-usas-narrow-win-over-italy-12411823

**Event spine:**
```json
{
  "eventType": "sport",
  "primaryEntities": [
    "Caitlin Clark Posts Unwanted",
    "First",
    "Team USA's Narrow Win",
    "Over Italy. Caitlin Clark",
    "Posts Unwanted First",
    "Over Italy Caitlin Clark"
  ],
  "secondaryEntities": [
    "Over Italy In Team",
    "USA's",
    "Italy",
    "Caitlin Clark",
    "Gabby Williams",
    "France"
  ],
  "action": "won",
  "object": null,
  "location": "Team USA",
  "jurisdiction": "Team USA",
  "competitionOrInstitution": "world cup",
  "eventDate": null,
  "resultOrStatus": "won",
  "signature": "sport|comp:world cup|ent:caitlin clark posts unwanted|ent2:first|act:won|res:won|loc:team usa",
  "distinctiveTokens": [
    "caitlin",
    "clark",
    "posts",
    "unwanted",
    "team",
    "narrow",
    "italy",
    "world"
  ]
}
```

### SEARCH QUERY 1
Exact query: `caitlin clark 2026`

#### Candidate 1
- Title: FIBA Women's Basketball World Cup 2026: Caitlin Clark makes debut history as Team USA seal dominant win: "I’ve probably never played a game like that in my life"
- URL: https://news.google.com/rss/articles/CBMiuwFBVV95cUxObmdsbHFMQXdWQndtTHpQU25iX0VuYWVkd0hnenFIWHJLdWxLZnFTWVpGTGZxZ1ZXcVQwc3VHV19IOWk5OWZ4RUt6Z2ktSGR3WXFST1FlMHVZd0I0bjk0dTl5eG94bHJjdUF0OVdsVDVjcFlrczRNZ2x2ZVE5TkF2Q3p3YVlUNFJlTnNhRE9Gc2hNTHNKY0VGTzRQWWNBSTVoMEpZSEc0d19XcXVEZWdxYnpBSkV4eFZsY3JR?oc=5
- Publisher: olympics.com
- Same event? **YES** (conf=1)
- Independent? **YES**
- Reputable enough? **NO**
- Extraction successful? **N/A**
- Rejection reason: `tier_low:LOW`
- Evidence: same_type:sport; same_competition:world cup; shared_entities:Caitlin Clark Posts Unwanted,Team USA's Narrow Win,Over Italy. Caitlin Clark; strong_multi_entity_identity; same_result:won; result_with_shared_entities; weak_distinctive_overlap:0.22; entity_outcome_alignment

#### Candidate 2
- Title: Clark, Boston Help Lead USA to Dominant Victory in World Cup Opener - Indiana Fever
- URL: https://news.google.com/rss/articles/CBMimgFBVV95cUxNN0tJODY0UUdRQVlpN3JBV19fN2phMDJuU3BQWEVpbVRyMnFVMk5XVVpsTlhpTWRlMVQyQ3VtQWhPWXMwY0ZIbmNGdHI0TGtPYkRQeXI5b1ZvMEVaYzZVTFA3QllmWUVQM3QyN1VxdU1CSHlUSGhpdFZta0QteVVXRU9ZZlRHanAwQlpacmJfbjFjNjRObm9SQVpB?oc=5
- Publisher: Indiana Fever
- Same event? **YES** (conf=1)
- Independent? **YES**
- Reputable enough? **NO**
- Extraction successful? **N/A**
- Rejection reason: `tier_low:LOW`
- Evidence: same_type:sport; same_competition:world cup; shared_entities:Caitlin Clark Posts Unwanted,Over Italy. Caitlin Clark,Over Italy Caitlin Clark; strong_multi_entity_identity; same_result:won; result_with_shared_entities; entity_outcome_alignment

#### Candidate 3
- Title: Kara Lawson and Caitlin Clark
- URL: https://news.google.com/rss/articles/CBMisgFBVV95cUxOVlhuRWVBVkt3ZGJRUk5CbS0xVk13UnFqTmt5aE5OZ3J1OFA2ZHhjTmMwMDd6YkZ0NHlIRDZ5XzFySjRxYm5xc0JRQ204ZHBnRXFSTVRpamlXV1IyMENyOGJUZkFaQ2h1b3dLclVkVnlQQ0tVY1FiTjhpNWcyMGVSNGxoTTkzRnozWU9nVFNnOFYxTXNDdW9PUjV2Z0w3cmRDa3JUaEFGZU5IWjlGU1RNcjVB?oc=5
- Publisher: USA Basketball
- Same event? **NO** (conf=0.66)
- Independent? **YES**
- Reputable enough? **NO**
- Extraction successful? **N/A**
- Rejection reason: `tier_low:LOW`
- Evidence: compatible_type:sport/other; shared_entities:Caitlin Clark Posts Unwanted,Over Italy. Caitlin Clark,Over Italy Caitlin Clark; strong_multi_entity_identity; weak_distinctive_overlap:0.20

#### Candidate 4
- Title: Indiana Fever Get Good Caitlin Clark News After FIBA World Cup Debut - Yahoo Sports
- URL: https://news.google.com/rss/articles/CBMiiAFBVV95cUxOVzRNeFAwNGNMcVdKeHlkbzA5VWVSY180ZlZraXFqRWFpcm9ESkkzUlN5OUgwaHhDdDdkYXF0Ukgtb0otSzZld1ZXaFdZNVBLQ1ZUTVo4TFBPWVhzSjhHeXVnMk5QblBjVHdPeXdua3dfRUwtdlBTYkZlN19KS0V6czEyQ3FGLVg5?oc=5
- Publisher: Yahoo Sports
- Same event? **NO** (conf=0.22)
- Independent? **YES**
- Reputable enough? **NO**
- Extraction successful? **N/A**
- Rejection reason: `tier_low:LOW`
- Evidence: same_type:sport; same_competition:world cup; weak_distinctive_overlap:0.20

#### Candidate 5
- Title: How to watch Caitlin Clark, Team USA in FIBA World Cup opener Friday - Hawk Central
- URL: https://news.google.com/rss/articles/CBMi9AFBVV95cUxNRDczZ1Q0aEdESnhWNkppUTQ5QURibmo1eUFVdV9oaEpIcGt6eXQ0aHBaalhwSkc4Ni1QNDB2SjhrN0JIaVpnSGZyb2twWC1TSV9mQ2oyRkVpTHlTWk5mUWsxY0M0UzJOOFRaU01HM2Joa2RJSVZiVVVOVHl3b3l5d09qekZKVXBCVjNCcDdrNVJWeUJrX2FiZ0ZRUGJjYVVJRWNKX28wMnp0RmFuZWVkNjRaYkZ2M2xBLUdMZ3lhQUQ2OHQ2RFpza3d4SU54STRJNkRpVjJFa3NUNGhZR2QzcHNja2FCZzN0RjQ2cVNJZGk5ZlNC?oc=5
- Publisher: Hawk Central
- Same event? **YES** (conf=0.92)
- Independent? **YES**
- Reputable enough? **NO**
- Extraction successful? **N/A**
- Rejection reason: `tier_low:LOW`
- Evidence: same_type:sport; same_competition:world cup; shared_entities:Caitlin Clark Posts Unwanted,Team USA's Narrow Win,Over Italy. Caitlin Clark; strong_multi_entity_identity; weak_distinctive_overlap:0.29

### SEARCH QUERY 2
Exact query: `caitlin clark official`

#### Candidate 1
- Title: FIBA Official Draws Scrutiny Over a Decision Involving Caitlin Clark in Team USA’s Narrow Escape vs Italy - Yahoo Sports
- URL: https://news.google.com/rss/articles/CBMiigFBVV95cUxPeVNHSk5qUUdBbXRGNTA5ZmladEVXNFU2bVZ4b2dTWm0xbl9FS2FRNHZvRlhCcTEyb2pqek5MNjhxcXlkOUxMSWdaVVA1Nzcxd1FvT2wzR0RqLW9UME14a3hLRGFkRnlPT09URFpEb21DYjhXNFdJc1JNSm5VMmozbExOSHBFSlhTVmc?oc=5
- Publisher: Yahoo Sports
- Same event? **YES** (conf=0.76)
- Independent? **YES**
- Reputable enough? **NO**
- Extraction successful? **N/A**
- Rejection reason: `tier_low:LOW`
- Evidence: compatible_type:sport/other; shared_entities:Team USA's Narrow Win,Over Italy. Caitlin Clark,Over Italy Caitlin Clark; strong_multi_entity_identity; same_location:Team USA; weak_distinctive_overlap:0.29

#### Candidate 2
- Title: Eight Questions About the Caitlin Clark Era of Team USA - The Ringer
- URL: https://news.google.com/rss/articles/CBMirgFBVV95cUxORXRadG5zcEZwZ0lWMFpDTks5cHcyaEk1ejlZRVMyTVp3aENRZmhzbUJzSFFwWks4cHdKTW9BOUFxbmRxLWFibWxlWHp2c1Npa2hFS0VJQWhiU3NfQUp3X0ZKRnlPdHhpbHR4VnZoOGI3UEtyU0NBTk5NY1NzZlE1RGEyYzNlWWQ0MktjV1MxVUdQeHcwS3ItYTZsd0dfeklkNGRvLU43NkJ1M1BHNXc?oc=5
- Publisher: The Ringer
- Same event? **NO** (conf=0.42)
- Independent? **YES**
- Reputable enough? **NO**
- Extraction successful? **N/A**
- Rejection reason: `tier_low:LOW`
- Evidence: compatible_type:sport/other; shared_entity:Team USA's Narrow Win; strong_single_entity; weak_distinctive_overlap:0.27

#### Candidate 3
- Title: The incredible WNBA record Caitlin Clark smashed during historic August with the Fever
- URL: https://news.google.com/rss/articles/CBMirAFBVV95cUxPcVN0QmVERHVib2NLOHl3SEdGM0pxZ0J2dDN1VFMwdWtDWktyUDBUWWVyTml5c0pNRUNDRWtwWWFlckx1VjFRb0VFZFpDY1FEeEN2cF9wdF9ZcDZsbGxFVU1weWhoaFJ6cFE4Smx6U241REJ0NGNWTXo1VzVZa1RIeHFucTVWRXdmRTAyc3VQVzNBd2VYczdUZUxjOHlUNTlkVlpyMWlfeXF4TV9H?oc=5
- Publisher: hitc.com
- Same event? **NO** (conf=0.58)
- Independent? **YES**
- Reputable enough? **YES**
- Extraction successful? **NO**
- Rejection reason: `extraction:unwrap_failed`
- Evidence: compatible_type:sport/other; shared_entities:Caitlin Clark Posts Unwanted,Over Italy. Caitlin Clark,Over Italy Caitlin Clark; strong_multi_entity_identity

#### Candidate 4
- Title: Sophie Cunningham Surpasses Caitlin Clark in Social Media Milestone - Sports Illustrated
- URL: https://news.google.com/rss/articles/CBMirgFBVV95cUxQLW9EQTYyd2hxR0VpUUxHaGZ2d2Z3MHNYQy1nTUo5Q3d2QVV6Z1p1UG02ZkNsbzZ0WmtTajR5cFpWTk1BaW5ocnJHY0wzdEJTQ21ZdmpRM0VIVjVjNHhDa2MwSG9PRENyQlF4ZjFGZy1iQjdDdDhwVnJ6c1NZUDVFbmF6YjV1cWpBUGV5SF9vS0hnUGp2eXhPUWpjSVBva3k5YjlKY2htUElIZlY1MVE?oc=5
- Publisher: Sports Illustrated
- Same event? **NO** (conf=0.58)
- Independent? **YES**
- Reputable enough? **NO**
- Extraction successful? **N/A**
- Rejection reason: `tier_low:LOW`
- Evidence: compatible_type:sport/other; shared_entities:Caitlin Clark Posts Unwanted,Over Italy. Caitlin Clark,Over Italy Caitlin Clark; strong_multi_entity_identity

#### Candidate 5
- Title: Fever Star Caitlin Clark Makes Team USA History in World Cup Win
- URL: https://news.google.com/rss/articles/CBMihAFBVV95cUxPOVZQTE1ZdHQtbVV3cm5iZS1FYjVreXFxSEJ4R3c1Mm1fMy1CZUtfSWJ0dW1oa0wtbDdORHFSMnlmQVZHLUgzUE9oX1lhNGM2cFNZVzZpT2w4aVZacDNhT2d1ekpvX29XdG1HY3BWN3RleUtiekFMTjMtU29OX1o3ZFA0ODA?oc=5
- Publisher: heavy.com
- Same event? **NO** (conf=0.38)
- Independent? **YES**
- Reputable enough? **NO**
- Extraction successful? **N/A**
- Rejection reason: `tier_low:LOW`
- Evidence: same_type:sport; same_competition:world cup; same_result:won; weak_distinctive_overlap:0.33

### SEARCH QUERY 3
Exact query: `caitlin clark posts unwanted`

#### Candidate 1
- Title: Caitlin Clark, Team USA Involved in Unwanted Development After Italy Game - Athlon Sports
- URL: https://news.google.com/rss/articles/CBMikAFBVV95cUxPaHl3QzdWY3RsNmxTOWdPdzhtU3FoVlp5OEZPNEFRdVYtb2wtellON2ZNX2dyU0xORXRjcDA0WFAyNDZZZ2ZKdXE0eUZieDJmV1paOWNLTE12Q0hzTWdHbW1ZVktaUG9JLUJKRmZ5ZWtyQ3JfN1c4RjlLZ3J0c29tTnJtVFRPNDNldVdPRWNiZ2w?oc=5
- Publisher: Athlon Sports
- Same event? **YES** (conf=0.76)
- Independent? **YES**
- Reputable enough? **NO**
- Extraction successful? **N/A**
- Rejection reason: `tier_low:LOW`
- Evidence: compatible_type:sport/other; shared_entities:Caitlin Clark Posts Unwanted,Over Italy. Caitlin Clark,Over Italy Caitlin Clark; strong_multi_entity_identity; distinctive_overlap:0.38

#### Candidate 2
- Title: Caitlin Clark Stands Alone on Team USA for One Very Specific Reason - Athlon Sports
- URL: https://news.google.com/rss/articles/CBMilAFBVV95cUxNRTRfSWpsc1hJZUpMbFFhSVUyLTRrSHF3dlVUZWlFQ0VzRjdFMFdaa2tYZ3BSUXVqLUxlS0o2VGJKRDBFcV8ya1BGNG9QU0U5WXhNMFkwYXQ0UnFmS1Q5aFhPYnpPRC1SR2EtNmhDTDYxR3dhcjEyblliODNKNVcxbnZzTDB2QnNmQXRBMmkxWE1iM096?oc=5
- Publisher: Athlon Sports
- Same event? **NO** (conf=0.42)
- Independent? **YES**
- Reputable enough? **NO**
- Extraction successful? **N/A**
- Rejection reason: `tier_low:LOW`
- Evidence: compatible_type:sport/other; shared_entity:Team USA's Narrow Win; strong_single_entity; weak_distinctive_overlap:0.20

#### Candidate 3
- Title: New Caitlin Clark Nickname Emerges After Team USA News - Athlon Sports
- URL: https://news.google.com/rss/articles/CBMinwFBVV95cUxOUnVFYzBLT25qNHpXMnRnR0hfQ1FTTlZhX0s1dG1YbHE5QnNyX2l6WGRHNXFXVUUxcXZ2X090cExVU0pUOUpRcFR3NVk4Z2E4bGpIaWNzOHYxVGV4eTNneGJZY202SkN0RG1hZHRreENHOHZNNUl0UVdhZU1VTVB1RDQtUlVzM1pUdlZ3blVRdVdPbVV1T19iYmFmaEF4Z3M?oc=5
- Publisher: Athlon Sports
- Same event? **NO** (conf=0)
- Independent? **YES**
- Reputable enough? **NO**
- Extraction successful? **N/A**
- Rejection reason: `tier_low:LOW`
- Evidence: compatible_type:sport/other; weak_distinctive_overlap:0.25

#### Candidate 4
- Title: Slo-Mo Video of Caitlin Clark’s No-Look Pass to Paige Bueckers - Athlon Sports
- URL: https://news.google.com/rss/articles/CBMilwFBVV95cUxPQ3B1S3lmUUlGdjF0LXBTNTdzaXZ3QzRvZ2NnVXBmbnBSYnFlTDVEeWhQSVRGdkkteUlWNkR1NVdXblU0T3ZlclgyOEVjVEV3bnRkUnhsUFdMX2lGUEM3YjFZS19iUFZJaUVHcEw3VnRUems2T2ZzY3Z4dldUZUk2NVg1YkJQcGljcklkeXdHWEx4R0gxdUNV?oc=5
- Publisher: Athlon Sports
- Same event? **NO** (conf=0.58)
- Independent? **YES**
- Reputable enough? **NO**
- Extraction successful? **N/A**
- Rejection reason: `tier_low:LOW`
- Evidence: compatible_type:sport/other; shared_entities:Caitlin Clark Posts Unwanted,Over Italy. Caitlin Clark,Over Italy Caitlin Clark; strong_multi_entity_identity

#### Candidate 5
- Title: Caitlin Clark Draws Strong Reactions Over World Cup MVP Rankings - Athlon Sports
- URL: https://news.google.com/rss/articles/CBMikgFBVV95cUxOMm1kb24wMmU2aEZYVU8yV2Z2SzdGNW44aFpmcFBuX1JCTlQxRmFBS2pfbmRsLXM5dkRTb1Y4MW5wSWxnUVRYQWU3RzRXTmRuU0RWeGdHVk4ybkdONVVTdXJoc2RxdlRtRXRIQ2ozY2k3SE01ZjFrQW5sc0ljaldPTk9IQ3RHRXZZLV9WVGZwYU80QQ?oc=5
- Publisher: Athlon Sports
- Same event? **NO** (conf=0.22)
- Independent? **YES**
- Reputable enough? **NO**
- Extraction successful? **N/A**
- Rejection reason: `tier_low:LOW`
- Evidence: same_type:sport; same_competition:world cup; weak_distinctive_overlap:0.21

### SEARCH QUERY 4
Exact query: `caitlin clark site:reuters.com OR site:apnews.com OR site:bbc.co.uk OR site:cbc.ca OR site:abc.net.au`

#### Candidate 1
- Title: Caitlin Clark helps US beat China and 7-foot-3 Zhang Ziyu 94-61 in women's World Cup opener
- URL: https://news.google.com/rss/articles/CBMijAFBVV95cUxQVlQwZWZmYkpxcy1SX0tRMFRtUm5LZzFzbkhMZ0xoZ2NTcWw5a212Y1BXQ1N4TWhkMm5CZUVhb241Zm9DVkJsRFZZdG5EemRaaWszejhWSXAzQVNQWkN6eGFmSVlOTHh6dUkzaU5mUUpHRGhpOERuT3FqMGpYRHBCeEVSSGtDcUhHY3BYWA?oc=5
- Publisher: AP News
- Same event? **YES** (conf=0.92)
- Independent? **YES**
- Reputable enough? **YES**
- Extraction successful? **NO**
- Rejection reason: `extraction:unwrap_failed`
- Evidence: same_type:sport; same_competition:world cup; shared_entities:Caitlin Clark Posts Unwanted,Over Italy. Caitlin Clark,Over Italy Caitlin Clark; strong_multi_entity_identity; weak_distinctive_overlap:0.21

#### Candidate 2
- Title: With a new-look roster and no A’ja Wilson the US FIBA World Cup title defense gets tougher
- URL: https://news.google.com/rss/articles/CBMimgFBVV95cUxQZVVRQjlZUlAwZTE1d1EyQ3FPeVRWX3MwSWJ4MGZxRXNWekF3OUw4NmJtMGZmMVFOTGdfWjMtYmdRT2F3d0NZdEQyRGxRejB2VjJXdDRjdUxOakpWQjBYY1BTOG5HeGJsSzZxeHNYVDMzM0daM0JRUmRRQ0tjcEhJRGFVb1p5NmgzY2wwNlBZclRtLTF3Z20yemxB?oc=5
- Publisher: AP News
- Same event? **NO** (conf=0.02)
- Independent? **YES**
- Reputable enough? **YES**
- Extraction successful? **NO**
- Rejection reason: `extraction:unwrap_failed`
- Evidence: same_type:sport; same_competition:world cup
- Conflicts: no_shared_principal_entity; low_distinctive_overlap; competition_only_insufficient

#### Candidate 3
- Title: Clark and Bueckers shine in World Cup debuts as the US women rout China 94-61
- URL: https://news.google.com/rss/articles/CBMikAFBVV95cUxNaC1ROXRtNS1PX240WGI2QmpDNE85bzVqLTZGWGY0b2tMUEhiRk1DUmVpVE5MR0N4eXJyZEZHZ05QYjNZOWIxaHNucU91eFJaenBtSElhczdVUTBQbzdvQWtiRzhoRF9CZWtfWHF4LTRIR0pCZlZfalBHSXc4a0dISExvTmVha1B4SDZVYVoxV3U?oc=5
- Publisher: AP News
- Same event? **YES** (conf=0.84)
- Independent? **YES**
- Reputable enough? **YES**
- Extraction successful? **NO**
- Rejection reason: `extraction:unwrap_failed`
- Evidence: same_type:sport; same_competition:world cup; shared_entities:Caitlin Clark Posts Unwanted,Over Italy. Caitlin Clark,Over Italy Caitlin Clark; strong_multi_entity_identity

#### Candidate 4
- Title: The time is now for Paige Bueckers, Caitlin Clark and Angel Reese with U.S. women at the World Cup
- URL: https://news.google.com/rss/articles/CBMirAFBVV95cUxOd1FfLTYySGVDTjc5eTBBdEQ3UTNaYVNfZTFGY3lPTUFlWEptV2NlbGVJc2NOTlFXNzB6SE5uekRNN1M2N3JwaWU5c3NhSmZpemlTdGd1djNkalJJLUt1aUJ5bVh0YUh3YUppZVExVktwNW5ENU96YjVsVDVpd1hlY2hscnFKNkZrdzFmYjdFNTIxVE5pNmpsS2YxRkp0VTJyMTl2V25hdE5lZk5N?oc=5
- Publisher: AP News
- Same event? **YES** (conf=0.92)
- Independent? **YES**
- Reputable enough? **YES**
- Extraction successful? **NO**
- Rejection reason: `extraction:unwrap_failed`
- Evidence: same_type:sport; same_competition:world cup; shared_entities:Caitlin Clark Posts Unwanted,Over Italy. Caitlin Clark,Over Italy Caitlin Clark; strong_multi_entity_identity; weak_distinctive_overlap:0.23

#### Candidate 5
- Title: The trial over Tupac Shakur’s murder ended with a guilty verdict. But did it bring closure?
- URL: https://news.google.com/rss/articles/CBMilwFBVV95cUxQNFh1NUY1cWJSU2cta0ZxMWd5aW1kSnVJd19CclY1MXppcTA4NEJTYzNZeFBMWGliWWloWmI5Sm4yREFGaGREelBSMXRCU3VpSjNmUFcxR196NERaUHdkTENLbWJBX3NaVTgxcjV2WmZId1Q2ZktrQWZyZ2ZUaFA3cy1lM2JvWW0wU01jNDNmdDJfS0R5eDE0?oc=5
- Publisher: AP News
- Same event? **NO** (conf=0)
- Independent? **YES**
- Reputable enough? **YES**
- Extraction successful? **NO**
- Rejection reason: `extraction:unwrap_failed`
- Conflicts: type_mismatch:sport_vs_court; no_shared_principal_entity; low_distinctive_overlap

### CONFIRMATION QUERY 5
Exact query: `"Caitlin Clark Posts Unwanted" "First"`

_No candidates returned._

### CONFIRMATION QUERY 6
Exact query: `"Caitlin Clark Posts Unwanted" caitlin clark posts`

_No candidates returned._

### CONFIRMATION QUERY 7
Exact query: `"Caitlin Clark Posts Unwanted" won`

_No candidates returned._

**DID A HUMAN-OBVIOUS VALID SECOND SOURCE EXIST?** **YES**
- Note: Same-event independent reputable result found but extraction failed: AP News — Caitlin Clark helps US beat China and 7-foot-3 Zhang Ziyu 94-61 in wom (extraction:unwrap_failed)
- **Classification: EXTRACTION_FAILURE**
- extraction:unwrap_failed

---

## Event 3: This Is The Best Domestic Airline For Customer Satisfaction Among Economy Travelers In 2026

**Drop reason (pipeline):** SAME_EVENT_SECOND_REJECTED
**Seed publisher:** islands.com (family: named:islands.com)
**Seed source:** https://news.google.com/rss/articles/CBMirgFBVV95cUxQX1JYM0tHOEtEZHZrMHBoVVFkN29mOEZPVWM0XzlJcUlxWkRVc0d5V1o3YVJUVTBBWUt2eUU5dWt4Z2NOT003cUVvRlVOX2k4aGQzWm5ZQUhpUExhTWxjVGJMRmhXTnByYXJCSUVldlBBbWVmVWNrdmdsR3pRRHlfMnVDX0U2M2ZTRzUyNUhhSjEwRUVtWHZ3UUNQTFQ1RG1kTFgzLVN2Z2diNEhRQ2c?oc=5

**Event spine:**
```json
{
  "eventType": "politics",
  "primaryEntities": [
    "This Is The Best",
    "Domestic Airline For Customer",
    "Satisfaction Among Economy Travelers",
    "Geese",
    "Pulp",
    "CMAT Smash End"
  ],
  "secondaryEntities": [
    "The Road",
    "Birthday Celebrations",
    "Best Moments",
    "Nannies",
    "Millionaires",
    "This"
  ],
  "action": null,
  "object": "2026",
  "location": "Consequences",
  "jurisdiction": "Consequences",
  "competitionOrInstitution": null,
  "eventDate": null,
  "resultOrStatus": null,
  "signature": "politics|ent:this is the best|ent2:domestic airline for customer|obj:2026|loc:consequences",
  "distinctiveTokens": [
    "best",
    "domestic",
    "airline",
    "customer",
    "satisfaction",
    "economy",
    "travelers",
    "geese",
    "pulp",
    "cmat",
    "smash",
    "consequences"
  ]
}
```

### SEARCH QUERY 1
Exact query: `this best 2026`

#### Candidate 1
- Title: The Best Jazz on Bandcamp, August 2026 - Bandcamp Daily
- URL: https://news.google.com/rss/articles/CBMif0FVX3lxTE9ZX01JclhSUUFmMmprTnpHNXZ6RjUtT1hQdHVqTTRwaTByaWpweHJOOF91RVd0aUU1cjNPNTZ3bmVLYnQ3a1lkN2tWNWd1cXpWN3drT2x1RFpJSTJBNUZZUlNWZTRCVFhjWnQxX3FVYWx1WldmVXNWYWZkem1BNFU?oc=5
- Publisher: Bandcamp Daily
- Same event? **YES** (conf=1)
- Independent? **NO**
- Reputable enough? **NO**
- Extraction successful? **N/A**
- Rejection reason: `same_as_seed_url`

#### Candidate 2
- Title: What's new to eat at the State Fair - FOX 9 Minneapolis-St. Paul
- URL: https://news.google.com/rss/articles/CBMicEFVX3lxTFBnci00ZWszbkhnOG9uajU5QjBsS01EdTd2d3o4Z1R2NEVJNVhkT2RWS2RXY0p3ZVFqam53b1VCTGpZZEdRUVRxRXZTN3JsR3pEQk5ULW01bnRfU19DSDZJcV9ieklHNVhSTFBDZFhUSjjSAXZBVV95cUxOZkI3c3JRZUU1cjNEZGhudWlLWVRJNlduRnN6STBfZ0haLU1XMG1qMVEyWUFUa0hBczJDSVV2UjNyVXhGLUtKNHhrOHBPeEsxNnhaNU1QVXRkOTZkbzhURFNpZWF1ZWhNeWlWY0RKMWlld0JfemZB?oc=5
- Publisher: FOX 9 Minneapolis-St. Paul
- Same event? **YES** (conf=1)
- Independent? **NO**
- Reputable enough? **NO**
- Extraction successful? **N/A**
- Rejection reason: `same_as_seed_url`

#### Candidate 3
- Title: The best Bay Area rap albums of 2026 (so far) - 48 Hills
- URL: https://news.google.com/rss/articles/CBMifEFVX3lxTE4wZWNQUEZIRWhsOVpPRmwxNm5BUHU1STFoYTJnbHhxbV9ScWNPMUROVzI4amdPUFp6NjgzTHltR3BGbnVSZGF4TDRRTTNBa3NoaUhXMzFJcnZWR1M0YlpWV3F3dUZsUzY5bEU4SUpXTzNIMGUwSFcwRl9zbFQ?oc=5
- Publisher: 48 Hills
- Same event? **YES** (conf=1)
- Independent? **NO**
- Reputable enough? **NO**
- Extraction successful? **N/A**
- Rejection reason: `same_as_seed_url`

#### Candidate 4
- Title: The Best Crime Novels, Mysteries, and Thrillers of The Month: September 2026 - Crime Reads
- URL: https://news.google.com/rss/articles/CBMingFBVV95cUxQMWxjZnUtSmRxenpiZGpfYjBFbnZ1amlJTzdBalJTaXdDbHFEZkt0X2NjbTRGRlA4QWxIVVlBWHM0cWZIOUJvdHo1LTlZTHJvVDRERENjUVU3dXY3dHUtUkY1NFY5VmJCT2lPZmhrdDUtU0JxX0U4S05NbzJrcFp0ak9BQS1XTU5CQmdUMGtIU1VWT3FsZHYwUzU3bUpzdw?oc=5
- Publisher: Crime Reads
- Same event? **YES** (conf=1)
- Independent? **NO**
- Reputable enough? **NO**
- Extraction successful? **N/A**
- Rejection reason: `same_as_seed_url`

#### Candidate 5
- Title: These Are the 20 Best New Hotels in the World - National Geographic
- URL: https://news.google.com/rss/articles/CBMikgFBVV95cUxQY0M5UGU2RDY5SXRFQ3c0Nnl4SUphX2hvQmMzc0U2QVdqNzM4UlI2amRZa0lZUEpfT3dMamMwY010eUMxangxQjB1OHEyRS1Za0RQbnVxNDBEcWNoQUYyY3FsNDlOUWUxMTNJQlBSVjN1cjBGYkJHTnUwRlpFWlY4Q2xLZGVxeW44YTdaOExqRHc1dw?oc=5
- Publisher: National Geographic
- Same event? **YES** (conf=1)
- Independent? **NO**
- Reputable enough? **NO**
- Extraction successful? **N/A**
- Rejection reason: `same_as_seed_url`

### SEARCH QUERY 2
Exact query: `this best official`

#### Candidate 1
- Title: It’s official, one of the best female ‘ninjas’ on the planet lives in Massachusetts
- URL: https://news.google.com/rss/articles/CBMiugFBVV95cUxNVTRJOGE0VmdBand1aDBEdVlYR01wT1drTURLS21CcWFLcndvMzJHbVExTWVnNHFhWloxd09sYnRJVGZNN2twTFJpLXdJS1BvSFN3SEQzVDlzR1p3c01HWkxtLVR3X1Q0UlMzM20yQkQ4Yk1IaWNwOHVhUXk2VUg4RkdBQkhkR3F5bTVkRlBVT1FkRDJ6WmlDbEMteFBIOHh3bjBtVl9IZWt5cndYZWY2djJxdGdTREtMZ2c?oc=5
- Publisher: Boston.com
- Same event? **YES** (conf=1)
- Independent? **NO**
- Reputable enough? **NO**
- Extraction successful? **N/A**
- Rejection reason: `same_as_seed_url`

#### Candidate 2
- Title: Dolly Parton’s Official Merch Is a Reflection of the Late Singer's Big, Bold Personality: Shop Here - Billboard
- URL: https://news.google.com/rss/articles/CBMitgFBVV95cUxNb3VUN290TVV6eXo0VVh2dUpHc0h3SWMzbUZJOXFmVHRDX21DUEd6enRyb0RjSmVQeWNYUk9ESWcteXNrVTdKNzRENVBlTEFkQTFDTDJwSzB5U0FLblNOOElIbl9qNU9LcFFINEd3SVRPd2otWG5neGF5bGV6ZXJWS2gtb3hvMHhGN3BEc0Y4UVk5MUFLcjRiSnJSSzM2eDVoWlFyR2RITHdCcGRhdUNjeG1qRkZKQQ?oc=5
- Publisher: Billboard
- Same event? **YES** (conf=1)
- Independent? **NO**
- Reputable enough? **NO**
- Extraction successful? **N/A**
- Rejection reason: `same_as_seed_url`

#### Candidate 3
- Title: Official Premier League fan team of the week sees Newcastle United stars voted into the 11 - Yahoo Sports
- URL: https://news.google.com/rss/articles/CBMiiAFBVV95cUxPSjhRZHlBemw4MUNJOGlhdjZsZjY4QmlpTjFLb1ZCSElNd2xySWVZenp1dF9XTDU3b1Mydk1UcW5mMFJ2TkRPNC15OTh0eW1EOGd0UUcxamY2TC1fSk1WQWFBaFFuXzQyTzFUaDh5amRteE5UYk9sM0RuYjRhY0txcmJWSzc1WERL?oc=5
- Publisher: Yahoo Sports
- Same event? **YES** (conf=1)
- Independent? **NO**
- Reputable enough? **NO**
- Extraction successful? **N/A**
- Rejection reason: `same_as_seed_url`

#### Candidate 4
- Title: The Best ‘Transformers’ Movie Officially Hits a 40th Anniversary Setback - Collider
- URL: https://news.google.com/rss/articles/CBMiuAFBVV95cUxNSms1anVOc29CSWxHZmJDRTN5MFBpTUFITGN2QnpvbWctUTdWTFk4cF9Vb3pkdzctT0I1WVBLWkd3dndvTGctaDBKMGN1eXBKTHpGaUlncl9QeVlhZWQta2RFZ2N4NkxDMzJrOFVvWE9McjJQeW1pSDZpQ3hlbkdHNXp4VTBEa3hXUVVCQmV1ZnVsdWlxaGJjVENzdFBtYkFNbnlCVmttOGl3b0V2aTFlTVo0XzJiNlpw?oc=5
- Publisher: Collider
- Same event? **YES** (conf=1)
- Independent? **NO**
- Reputable enough? **NO**
- Extraction successful? **N/A**
- Rejection reason: `same_as_seed_url`

#### Candidate 5
- Title: Trump’s Top Gaza Official Says Israel Is Jeopardizing the Cease-Fire
- URL: https://news.google.com/rss/articles/CBMiqwFBVV95cUxOa1hNME5VeTdZNThET1UzdVdZRWpZMnBDWlBPVE9zczBfWlVsWG93TE5aVktFRXV6M1hLVk9LS1pib192NUJydDIzQWV2UzduYzRUN3hfTFUyb3JINFZFcjZwY3BmTWxFRmE2SlVwQUJhT3hUZ0lHSmF2Um9fTFA3OGlhejF2aWEtQXNULXlYWjRkM0lxM01ZNElWZThzdk8zTnM2OW5YaXlvVnc?oc=5
- Publisher: nytimes.com
- Same event? **YES** (conf=1)
- Independent? **NO**
- Reputable enough? **YES**
- Extraction successful? **N/A**
- Rejection reason: `same_as_seed_url`

### SEARCH QUERY 3
Exact query: `this best domestic airline`

#### Candidate 1
- Title: This Is The Best Domestic Airline For Customer Satisfaction Among Economy Travelers In 2026
- URL: https://news.google.com/rss/articles/CBMirgFBVV95cUxQX1JYM0tHOEtEZHZrMHBoVVFkN29mOEZPVWM0XzlJcUlxWkRVc0d5V1o3YVJUVTBBWUt2eUU5dWt4Z2NOT003cUVvRlVOX2k4aGQzWm5ZQUhpUExhTWxjVGJMRmhXTnByYXJCSUVldlBBbWVmVWNrdmdsR3pRRHlfMnVDX0U2M2ZTRzUyNUhhSjEwRUVtWHZ3UUNQTFQ1RG1kTFgzLVN2Z2diNEhRQ2c?oc=5
- Publisher: islands.com
- Same event? **YES** (conf=1)
- Independent? **NO**
- Reputable enough? **NO**
- Extraction successful? **N/A**
- Rejection reason: `same_as_seed_url`

#### Candidate 2
- Title: It's time to book: When to buy holiday, spring break and summer flights for the best fares in 2026-27 - The Points Guy
- URL: https://news.google.com/rss/articles/CBMibEFVX3lxTFBxTXpVUnEzMVRVOGRJSUVoMzZIOEJucVBxVFJoU19Dc3AycVdIVnE0SkxIcG5Vck1xMnBpeWw5UWxlVmg4bi1HMXBpRkdVQUNYZmJTYXo3OWM0SE01Q1Nyc3UwUmZuZ0VZWTBiTw?oc=5
- Publisher: The Points Guy
- Same event? **YES** (conf=1)
- Independent? **NO**
- Reputable enough? **NO**
- Extraction successful? **N/A**
- Rejection reason: `same_as_seed_url`

#### Candidate 3
- Title: I fly 100,000 miles a year. These are my picks for best airline credit cards
- URL: https://news.google.com/rss/articles/CBMie0FVX3lxTE15X0VWZFF6QW5DZzBGWHJJSk9VNV9wOHpOeVNuMlFpekM0cEZ5MHlOaXJOMXBqY0gydmJUMk5rVEZDZjU2SVcyWGZHN2FJUW5rSE45VE1HVzExTmhLVzNNZXRhaUgwWTk5bUZKWnVSSE55NFl1cV9UNjNJSQ?oc=5
- Publisher: CNN
- Same event? **YES** (conf=1)
- Independent? **NO**
- Reputable enough? **YES**
- Extraction successful? **N/A**
- Rejection reason: `same_as_seed_url`

#### Candidate 4
- Title: Airfares Are at Record Highs. Here's How to Find Affordable Flights - Condé Nast Traveler
- URL: https://news.google.com/rss/articles/CBMinwFBVV95cUxOM1BqS0lVSkRNYkJGcm4wTlYzQUVfSXE0ZTVFaFZHTWZqMVBEM25RWUpwOUFHQ3hnSUtTaURiNVdrb2loVk5EaGJocjkyRERtWTZlRGotMDRFY05vSUlUYVRETk1yTjBkX29XVzdjU3RzRUZDNWVnWWZSaU4taVpITTdrMk5fbk1PMXZvS19Eb0txUlpMLUJUUVdkZlpvbk0?oc=5
- Publisher: Condé Nast Traveler
- Same event? **YES** (conf=1)
- Independent? **NO**
- Reputable enough? **NO**
- Extraction successful? **N/A**
- Rejection reason: `same_as_seed_url`

#### Candidate 5
- Title: Best Airline Credit Cards of September 2026 - NerdWallet
- URL: https://news.google.com/rss/articles/CBMiYkFVX3lxTE9UVS1PU3ZFeXg4NFYwN2JoMXBpMXlWQnphaFE0WDVQS2lBREVTcTBjZDhhTm1hdDRQaDBIaVpyRVVTMm92dkR6c1lOQWk4NWJJQjRReGNMOXFOLU04bHBDaGFR?oc=5
- Publisher: NerdWallet
- Same event? **YES** (conf=1)
- Independent? **NO**
- Reputable enough? **NO**
- Extraction successful? **N/A**
- Rejection reason: `same_as_seed_url`

### SEARCH QUERY 4
Exact query: `this best site:gov OR site:gov.uk OR site:gc.ca OR site:gov.au`

#### Candidate 1
- Title: Best Practices Guide for Cyber Hygiene
- URL: https://news.google.com/rss/articles/CBMihAFBVV95cUxNbFppN0xZQVNNZ1gzclc2MUlHandWWXA4X1YzeUhrY21SenhuNk41ajRhV2ZGVUV3RldWSjJ4NTZxdHhwUnluNmJsTGZUQjd3eE1raDh3OUZWVXNpNXg2TDdDSUh0a09vcDlrRWR5VEQzdHIwVDlZUy1tSEc4czJleDE5TF8?oc=5
- Publisher: U.S. Department of War (.gov)
- Same event? **YES** (conf=1)
- Independent? **NO**
- Reputable enough? **YES**
- Extraction successful? **N/A**
- Rejection reason: `same_as_seed_url`

#### Candidate 2
- Title: Communicating Under Pressure: Best Practices for Service Providers - CISA (.gov)
- URL: https://news.google.com/rss/articles/CBMirAFBVV95cUxQUmdlR1FVVFFLWldKc05PRXV0U2tfWTlKNVBjX1MtdXhRQjlJSThvenlVaDlsSnNHaDZFWjltelZVeVdzazgtVVdfYkZLb3F4TzZRZUZTVWJMYkpOTl9jRzZzZVMwWlNiYmtwaVBhaHhsNXdvR1Z5SXRYUXRJV0MyMUJMLW12VmRmeTNUTlpaNFdvTWVqaUQ5SlByT09rYTdxR1MzamlrbHFXZ2d0?oc=5
- Publisher: CISA (.gov)
- Same event? **YES** (conf=1)
- Independent? **NO**
- Reputable enough? **NO**
- Extraction successful? **N/A**
- Rejection reason: `same_as_seed_url`

#### Candidate 3
- Title: County of Los Angeles Human Resources Department
- URL: https://news.google.com/rss/articles/CBMiPEFVX3lxTFB2aWU3d0ZCRE9oSHp4VVZvNFVyYy1xZ1piREZZN3N4elM3RHoyMUU1bXZBUFhKbFF3ZjJ1aw?oc=5
- Publisher: COUNTY OF LOS ANGELES (.gov)
- Same event? **YES** (conf=1)
- Independent? **NO**
- Reputable enough? **NO**
- Extraction successful? **N/A**
- Rejection reason: `same_as_seed_url`

#### Candidate 4
- Title: Home - NASA+ - NASA+ (.gov)
- URL: https://news.google.com/rss/articles/CBMiOkFVX3lxTE14anVzOUNSUkduLTZGbWhtMXFfd2NMb0M4SFdOR0E4bFR2Mm1aOWNTTEJFSXk4R1lkOVE?oc=5
- Publisher: NASA+ (.gov)
- Same event? **YES** (conf=1)
- Independent? **NO**
- Reputable enough? **NO**
- Extraction successful? **N/A**
- Rejection reason: `same_as_seed_url`

#### Candidate 5
- Title: Home - Veterans Health Administration - VA.gov Home
- URL: https://news.google.com/rss/articles/CBMiREFVX3lxTE9FeUVuU2VTLVRBNXJiTUlmeUdKNHphZ0VpWTVkX2RaSW85bTlPbkRvMEtCRXV6SWhYSDNSNW9qRzRYeXRT?oc=5
- Publisher: VA.gov Home
- Same event? **YES** (conf=1)
- Independent? **NO**
- Reputable enough? **NO**
- Extraction successful? **N/A**
- Rejection reason: `same_as_seed_url`

### CONFIRMATION QUERY 5
Exact query: `"This Is The Best" "Domestic Airline For Customer" 2026`

#### Candidate 1
- Title: This Is The Best Domestic Airline For Customer Satisfaction Among Economy Travelers In 2026
- URL: https://news.google.com/rss/articles/CBMikAFBVV95cUxNdVJrZnZJLVFWUmtVWTRlb0p3dFZ4WXg0Y3FUUjdNZFVrejdTMmpoaUNlbkRaSG9rWk12bjh5SERqVzRWaFN4aGNQTmQ2YkpHOVBCRjZ4YTBMUmdsNlExdEwtYWFqa0RrMzVxcG9uT2JubXdMLTVnU3RPMmc3TkRWWTVTUUp1ekFBM3ZzSzg3RUo?oc=5
- Publisher: AOL.com
- Same event? **YES** (conf=1)
- Independent? **NO**
- Reputable enough? **NO**
- Extraction successful? **N/A**
- Rejection reason: `same_as_seed_url`

### CONFIRMATION QUERY 6
Exact query: `"This Is The Best" domestic airline customer 2026`

#### Candidate 1
- Title: This Is The Best Domestic Airline For Customer Satisfaction Among Economy Travelers In 2026
- URL: https://news.google.com/rss/articles/CBMirgFBVV95cUxQX1JYM0tHOEtEZHZrMHBoVVFkN29mOEZPVWM0XzlJcUlxWkRVc0d5V1o3YVJUVTBBWUt2eUU5dWt4Z2NOT003cUVvRlVOX2k4aGQzWm5ZQUhpUExhTWxjVGJMRmhXTnByYXJCSUVldlBBbWVmVWNrdmdsR3pRRHlfMnVDX0U2M2ZTRzUyNUhhSjEwRUVtWHZ3UUNQTFQ1RG1kTFgzLVN2Z2diNEhRQ2c?oc=5
- Publisher: islands.com
- Same event? **YES** (conf=1)
- Independent? **NO**
- Reputable enough? **NO**
- Extraction successful? **N/A**
- Rejection reason: `same_as_seed_url`

#### Candidate 2
- Title: Best-ever offer: How good is the Citi / AAdvantage Executive Mastercard 125K-mile bonus? - The Points Guy
- URL: https://news.google.com/rss/articles/CBMilAFBVV95cUxOOW5uUWNaMUpBdEV1c1A5N094RUtHRldFdXpGRm5aRTlDcjQ4eVhiY2pxazMzekVtUG5vcFo1MDdKUFdXME0zY3k4M0lqLUdUNElfb0JPcUttYnh0cGx0YTJKOGM1ZEd1eDJIMFZGM1N6OHRJSy1PYWItcEU2b1lUQUgxUzJQb0VaS2t2d09GR3U5d19M?oc=5
- Publisher: The Points Guy
- Same event? **YES** (conf=1)
- Independent? **NO**
- Reputable enough? **NO**
- Extraction successful? **N/A**
- Rejection reason: `same_as_seed_url`

#### Candidate 3
- Title: 28 Best Ways To Redeem British Airways Avios for Maximum Value [2026] - Upgraded Points
- URL: https://news.google.com/rss/articles/CBMihgFBVV95cUxPYm1ZR3ozX1RtdUw1SE1HWGstOFlPc0tVcUtGZFoxVy00QUdTT1pQcDcxd3Q2MTg2ajNiMzZFMXVkZFhPekNpRW1XTXFOcGRWdjYzSDJVSV8yVGRtdnBTaEtncFFXWHl3d0FhN2xERGFnX2thLVFSazJHeEloMmk4RDdrTjZ6dw?oc=5
- Publisher: Upgraded Points
- Same event? **YES** (conf=1)
- Independent? **NO**
- Reputable enough? **NO**
- Extraction successful? **N/A**
- Rejection reason: `same_as_seed_url`

#### Candidate 4
- Title: How To Use Google Flights To Find Cheaper Flights (2026) - Going
- URL: https://news.google.com/rss/articles/CBMiZEFVX3lxTE5sOWQ3bTlpSGFLTmY5VFhwTWRYTndBcUJtaE03N0dTR2oyZl9KenlDclh3ODNoM0IzZl9KcU44YVB1V2hxVnhWSVQ0d2dhNllfN2xPeDEyMnA0UEdKQUZ6WmNUeWY?oc=5
- Publisher: Going
- Same event? **YES** (conf=1)
- Independent? **NO**
- Reputable enough? **NO**
- Extraction successful? **N/A**
- Rejection reason: `same_as_seed_url`

#### Candidate 5
- Title: American Express (AXP) Q2 2026 Earnings Call Transcript - Fortune
- URL: https://news.google.com/rss/articles/CBMib0FVX3lxTE1Nb2MwT01Ib21nSFVnMHhHa2VrSUhyaXhDdjVROUp1U0tEbksxeTFJd2xYSmIzS2s2clFUSFVTSVV5YWdrMzdtZE93YUxiOExMcTdWYWd1XzhwS0xmYU4zUmlpUXJBYVVjdnhHQ2o5WQ?oc=5
- Publisher: Fortune
- Same event? **YES** (conf=1)
- Independent? **NO**
- Reputable enough? **NO**
- Extraction successful? **N/A**
- Rejection reason: `same_as_seed_url`

### CONFIRMATION QUERY 7
Exact query: `This Is The Best 2026 site:reuters.com OR site:apnews.com OR site:bbc.co.uk OR site:theguardian.com OR site:abc.net.au OR site:cbc.ca OR site:npr.org`

#### Candidate 1
- Title: Summer box office 2026: what can we learn from the hits and misses?
- URL: https://news.google.com/rss/articles/CBMieEFVX3lxTE1KZFp2YXF6cW95dFVKdjN0TUtvV1JYazN3aU9rODY0ZjE2aFlaWHlxaGZ1NGRyTVFYSXZGWDRkWTAzUHF6aU9ZUTlIVF9tMFktRXRsS0c3TEp5eGdKM1BzMENDWHN0QVhuWkU1RUZjRWc0VmdNWXpIUA?oc=5
- Publisher: theguardian.com
- Same event? **YES** (conf=1)
- Independent? **NO**
- Reputable enough? **YES**
- Extraction successful? **N/A**
- Rejection reason: `same_as_seed_url`

#### Candidate 2
- Title: Trump ranks himself the greatest US president ever. Historians beg to differ
- URL: https://news.google.com/rss/articles/CBMilwFBVV95cUxOb3ZXbHhvRlpRTzdPVEhTYTV3aGJMQ0o1c1NpU0NhRHd1U05sWjZFMU1fdjRkcWFIdE1ueXZzMFVGY2lMUFBIRWdzY1lOSm8yMDdyR0lTT0JZRUY2UkFuZkhNYjlQSEtVX2U4dkhqZXdVbjRfc0I5c2xPOUR1Zm1SaWdCcDdpaUh6blZzSDFUQ09aS1libkNB?oc=5
- Publisher: theguardian.com
- Same event? **YES** (conf=1)
- Independent? **NO**
- Reputable enough? **YES**
- Extraction successful? **N/A**
- Rejection reason: `same_as_seed_url`

#### Candidate 3
- Title: Hollywood summer box office passes $4.6 billion, best performance since the pandemic
- URL: https://news.google.com/rss/articles/CBMi0AFBVV95cUxPbVBXemdDZWpXdmFOUEZUT1lRc2Z0SVVPcmxVaU9hMzRyaEtVdmYzQ0RnOUtudEtUeEtqQWJfT21aR1c3N0dxRlRSZlJGcjN5UDhoN0NIMm5OZmJGWG1lTTlIX2NYN1NIMVVJMnh1VldGN3phR292cldUN3RxMVNzSnhSYXJBLXZ1NWR6MnN3TC1fWUpSZVoxMF9YcTdDNnlZcV9jeDhFWkZZYW1BTWFDSVkwV3Nib1Y4QWRWbUF0ZnhjVFhLSEpVYmpSTk13dm5K?oc=5
- Publisher: Reuters
- Same event? **YES** (conf=1)
- Independent? **NO**
- Reputable enough? **YES**
- Extraction successful? **N/A**
- Rejection reason: `same_as_seed_url`

#### Candidate 4
- Title: Monet’s Riviera, 90s nostalgia and Bayeux à gogo! The best art and architecture of autumn 2026
- URL: https://news.google.com/rss/articles/CBMisgFBVV95cUxNY1pJN3ZfcFVkZE9EQW5JNWVDTm5MOHhlekNQUXJIaXFmZUJieTVsal9LSUk5UmhvZFJPRG1sRW9HNVV5OTJmRGp3eW1tSmtuZkprY09RYnNGcFBiWjZOckFpeWxhcExCZms0X01NbXVyb181dmJTNDZTeDJGUGFkQmZzb1BmckV2OWxONmlxQjkzcHo5NEtyaHRleUU0UkhWR0M0TkVZMG0wMlBfbzIxbE93?oc=5
- Publisher: theguardian.com
- Same event? **YES** (conf=1)
- Independent? **NO**
- Reputable enough? **YES**
- Extraction successful? **N/A**
- Rejection reason: `same_as_seed_url`

#### Candidate 5
- Title: ‘Why not try to be the best in the world, just for the fun of it?’ Art Garfunkel on a rich, restless life – and reconciling with Paul Simon
- URL: https://news.google.com/rss/articles/CBMingFBVV95cUxQMVl5LV9XcjZEdlZFUmVYNjlsMVdXZUlZOFExOVdWdDBUU2s1NnFJTFRtV3NWZlczTHhWdGU2YVp3ZlNhYWtQdHcwOFNOcUVDd3VJMmtwTkpiSGtpbTM2LU1mR0tCaDlnMUVmVFdlQUR6dzhMbWx0STV0MTNwR1lKTmdxbFhURWR5Z3BjVWM4WWVOdEFnNEdrSUIzeEtzZw?oc=5
- Publisher: theguardian.com
- Same event? **YES** (conf=1)
- Independent? **NO**
- Reputable enough? **YES**
- Extraction successful? **N/A**
- Rejection reason: `same_as_seed_url`

**DID A HUMAN-OBVIOUS VALID SECOND SOURCE EXIST?** **NO**
- Note: No independent reputable publishers in top search hits
- **Classification: SEARCH_QUERY_FAILURE**
- Queries did not surface independent reputable outlets

---

## Event 4: Live Champions League table: 2026/27 season standings

**Drop reason (pipeline):** SAME_EVENT_SECOND_REJECTED
**Seed publisher:** Sky Sports (family: named:sky sports)
**Seed source:** https://news.google.com/rss/articles/CBMiqwFBVV95cUxPLTVDZjN2bmJJaWhzZWw5LVdGaUdRQzFGbHZHMFdtUzY2WnV5TU9QTndHY2JucXNCcmlObFVpeW5OaTB3T3hyeXhqeUVmS2xQNHpza28xa01KNFU3d2lET0Y1czhLcmtmY3BLZHVndjVTVXVJTlhZenJkWUlhSGRuZ0duUnZoRUZ0WWRIc0Uxd2QyZE5kQ045eTdGRTNMVl9SOU50T0R1N1VBSW8?oc=5

**Event spine:**
```json
{
  "eventType": "sport",
  "primaryEntities": [
    "Live Champions League",
    "Sky Sports Americans",
    "Champions League",
    "Johnny Cardoso",
    "Europe's",
    "Eight Americans"
  ],
  "secondaryEntities": [
    "Ricardo Pepi",
    "Sergi",
    "Dest"
  ],
  "action": null,
  "object": "table 2026 season standings",
  "location": "Champions League",
  "jurisdiction": "Champions League",
  "competitionOrInstitution": "champions league",
  "eventDate": null,
  "resultOrStatus": null,
  "signature": "sport|comp:champions league|ent:live champions league|ent2:sky sports americans|obj:table_2026_season|loc:champions league",
  "distinctiveTokens": [
    "champions",
    "league",
    "sports",
    "americans",
    "johnny",
    "cardoso",
    "europe",
    "eight",
    "table",
    "season",
    "standings"
  ]
}
```

### SEARCH QUERY 1
Exact query: `live champion 2026`

#### Candidate 1
- Title: 2026 MLR Championship Match: The Perfect Season vs. The Fastest Rise in MLR - Major League Rugby
- URL: https://news.google.com/rss/articles/CBMirAFBVV95cUxORWV3SXRoYW96ZDF5TkFiMlFTVDlDUDYtNkFHTEozUWVWdHQzeWd0M1ZfYTZIZWNmMUpTQkZDeHdaSm5RSDRXTEVWb1BNbEZNbVBvQ2dRa1pNZVR1V2FiSllKQnlZV0JDdVJfVE5BNWZQNU0yMzJUSEdEZDJlTEtGc1pXNWR5TzZIMFd0NnBPWmhhcGVTZTlLQ0doamd5TTRuOVpINTQ0MWRqRnpM?oc=5
- Publisher: Major League Rugby
- Same event? **YES** (conf=1)
- Independent? **NO**
- Reputable enough? **NO**
- Extraction successful? **N/A**
- Rejection reason: `same_as_seed_url`

#### Candidate 2
- Title: 2026/27 Champions League: Teams, dates, draws, format, final
- URL: https://news.google.com/rss/articles/CBMi1gFBVV95cUxOeG9aRVJoZUpBajhJVUg4ZDMxc0tLUlM1X2Y3Wms1VWx0THBfSHJMUjRvLUtCSXpxcjNWMHBvWDhQTE50UWktU3V2YkJ0cjFfeEJmbVlKT0RwWE9YQXNuWldTeERRNGtCbVBCY2FvRWhYOUliSzdUZlJ4U3VMMXd5THlvaUJoLWs2NGNRSEZVZUhDWDRXZG1DWEtlYVhtaW41eUpUQUJERVdFbU9qRDZKNEt3SDdLVjNLNlRDZEt3N29UN0tEaDVCb2ZKS0kyRjZxUHVLcWtn?oc=5
- Publisher: UEFA.com
- Same event? **YES** (conf=1)
- Independent? **NO**
- Reputable enough? **YES**
- Extraction successful? **N/A**
- Rejection reason: `same_as_seed_url`

#### Candidate 3
- Title: 2026 U.S. Women's Amateur live updates: Asterisk Talley leads, closing in on title - Central Oregon Daily
- URL: https://news.google.com/rss/articles/CBMi_wFBVV95cUxNSm9Fa1Rjb0pDbDB2UFNfQWNKTXVud0w3V0xRa1VWajliUlZwTDEwS2tkVkdBOGtMSFZBZGI2WmNvOGNjVDNTZF9xUlhtSnQ2R0xMLWdTaUVkZ0RYbmJFQ0dJZ3dKOGNiRDJWZlNZMkZzaVdWZHJVMTlPeURGRDU2Nm5EaEEtUnpKRkpLSUdqenNjZmo0cDJTeW1WRWdnS28xUzl6T2NHXzJVZ1hNQlI4SjlWS0w1WEhKSnhkdVBCN2dlOG1Lbk52LUJFY1Q1amYyYU9oZmhyZHRsLXJTa2VpSUdPSzRzU0R3VlR3bllZTnV0VUx2bUFXb084Z29UX00?oc=5
- Publisher: Central Oregon Daily
- Same event? **YES** (conf=1)
- Independent? **NO**
- Reputable enough? **NO**
- Extraction successful? **N/A**
- Rejection reason: `same_as_seed_url`

#### Candidate 4
- Title: World Athletics Ultimate Championship 2026 featuring Julien Alfred, Letsile Tebogo, Sha'Carri Richardson, Jakob Ingebrigtsen and more: Stars in action and how to watch live
- URL: https://news.google.com/rss/articles/CBMioAFBVV95cUxPYUp3QlpHMTV5Q3hJd3N4U2g0eldSVG84UlM0emdDT29yQ0NXWmtmY0s1cHFEdG9JUElXRFVZcW82cFJsM3NwbmQxRl83cE9pNno3cm1kWWFHRjhPd3VfdmE4TWYwckloZEtRNWpxaElPWS1mVXZGMHF1YXBRdnhMd3RXTXZyY3dScXRaRkItU2IzTWVZd0htTkRUejY5bVAt?oc=5
- Publisher: olympics.com
- Same event? **YES** (conf=1)
- Independent? **NO**
- Reputable enough? **NO**
- Extraction successful? **N/A**
- Rejection reason: `same_as_seed_url`

#### Candidate 5
- Title: Pokémon World Championships 2026: Here Are All the Freebies You Can Get by Watching the Event
- URL: https://news.google.com/rss/articles/CBMiwwFBVV95cUxQRkJ2eGJBNTBIQmd5Ukk4b1VQUF9tbzhlMzJ6M0NRWC1iTXVodzdsQ3Jtd0IwZ3RiZTR4SFJPS29KVjRMVE5COGhVLTRxUjlJSm52NXdaZ3U3U2prMV9WS2dNcHp3d1U3NlRYcFJPYlVDeXI3emhOM0JSc19feEJScG1tQUFEemhxaGlrQTZhQ0VjQ0pzRHFYT2VQRmcwMmxzc2VDemtMOEsyNDQyVTVSMFlDOTlVVzVlZGtzeGpVaHJldVE?oc=5
- Publisher: levelup.com
- Same event? **YES** (conf=1)
- Independent? **NO**
- Reputable enough? **NO**
- Extraction successful? **N/A**
- Rejection reason: `same_as_seed_url`

### SEARCH QUERY 2
Exact query: `live champion official`

#### Candidate 1
- Title: 2026/27 Champions League: Teams, dates, draws, format, final
- URL: https://news.google.com/rss/articles/CBMi1gFBVV95cUxOeG9aRVJoZUpBajhJVUg4ZDMxc0tLUlM1X2Y3Wms1VWx0THBfSHJMUjRvLUtCSXpxcjNWMHBvWDhQTE50UWktU3V2YkJ0cjFfeEJmbVlKT0RwWE9YQXNuWldTeERRNGtCbVBCY2FvRWhYOUliSzdUZlJ4U3VMMXd5THlvaUJoLWs2NGNRSEZVZUhDWDRXZG1DWEtlYVhtaW41eUpUQUJERVdFbU9qRDZKNEt3SDdLVjNLNlRDZEt3N29UN0tEaDVCb2ZKS0kyRjZxUHVLcWtn?oc=5
- Publisher: UEFA.com
- Same event? **YES** (conf=1)
- Independent? **NO**
- Reputable enough? **YES**
- Extraction successful? **N/A**
- Rejection reason: `same_as_seed_url`

#### Candidate 2
- Title: LOCKED IN: Rolly vs. Teofimo
- URL: https://news.google.com/rss/articles/CBMimAFBVV95cUxPb0xCZkMtQ2Nna3JxOV9DSUlCZzB1S3BMVDh2TXpNSWMyd2FRX3J4bkZ6TXdweWpXSktmdzF2WkZ4Rk5IdGZQbWxfeUN2Y0o1VnRlSGtIcTY2LUdBdVY5VjJsMFpTYWVFY2pneC0wcWNoMVMyR211dkdIYnh4R2llaEtiWF9oM252emtOOTZoQmZXT2ozVk9KOA?oc=5
- Publisher: DAZN
- Same event? **YES** (conf=1)
- Independent? **NO**
- Reputable enough? **NO**
- Extraction successful? **N/A**
- Rejection reason: `same_as_seed_url`

#### Candidate 3
- Title: Official website of Ligue 1 McDonald’s and Ligue 2 BKT
- URL: https://news.google.com/rss/articles/CBMiNkFVX3lxTE0zaldmVmI2RTgtUWtNR2Q2QUhWWjVyTUlaYUloNkRPZksxLTktWDAwaWw2dWN2QQ?oc=5
- Publisher: ligue1.com
- Same event? **YES** (conf=1)
- Independent? **NO**
- Reputable enough? **NO**
- Extraction successful? **N/A**
- Rejection reason: `same_as_seed_url`

#### Candidate 4
- Title: San Francisco Examiner Events - 53rd Annual Safeway World Championship Pumpkin Weigh-off
- URL: https://news.google.com/rss/articles/CBMiyAFBVV95cUxPVm83czN1cnNLdTBDb2dFQll4T0locTBxTzFaaklzelF1WmQ1azRaTU1EWFRDT01xeGpLWm42TnRJR3ROeEhOZ2VRTlNHLUttZFRyQ2FqSXF0UGNoMm0yREtfeDdKSjNpTkRLTkdHRGFTT2hJRnZ1ZVBhYzNUaV85cFNlNTlUYmlpeXJxdEFhd1FncHVhNTl4SnppVG95TUx4T1JGS29EYWpBdHBWVHRGTTFaczREUUt3aEY5aDlfRDNuZ091NVIyUQ?oc=5
- Publisher: sfexaminer.com
- Same event? **YES** (conf=1)
- Independent? **NO**
- Reputable enough? **NO**
- Extraction successful? **N/A**
- Rejection reason: `same_as_seed_url`

#### Candidate 5
- Title: DAZN, TNT Sports to Live-Stream Former Unified Heavyweight Champion Andy Ruiz Jr. vs. Poland's Damian Knyba on Sept. 4 - Media Play News
- URL: https://news.google.com/rss/articles/CBMi3AFBVV95cUxNUmd1YWFsVkRoN1BmZHJ5ekFmRkRtcU1PNDI3bGpTdVZGR0lEMFlrX3VLVm1oTHlxdUQzRWVScF94dWtLS254TDIwanBrWXY5OEcycUhBZG1sME1yOEFiVF9oVDV0T21CSG1YWWZFZFlKNXYtcWItNThKQnl0OUxtTWNOdDZhdzUyRjk5Q2EwWk9seGpaVUc5T3VTdUUyQ21Ha1g3TU9QSF9CRm1QRTFaUGFjanNLMHQxcE45NVF5NDJDYUxwN3B3ckw3TU1PeklibWwzbEZwU3dlZHlF?oc=5
- Publisher: Media Play News
- Same event? **YES** (conf=1)
- Independent? **NO**
- Reputable enough? **NO**
- Extraction successful? **N/A**
- Rejection reason: `same_as_seed_url`

### SEARCH QUERY 3
Exact query: `live champions league table`

#### Candidate 1
- Title: 2026/27 Champions League: Teams, dates, draws, format, final
- URL: https://news.google.com/rss/articles/CBMi1gFBVV95cUxOeG9aRVJoZUpBajhJVUg4ZDMxc0tLUlM1X2Y3Wms1VWx0THBfSHJMUjRvLUtCSXpxcjNWMHBvWDhQTE50UWktU3V2YkJ0cjFfeEJmbVlKT0RwWE9YQXNuWldTeERRNGtCbVBCY2FvRWhYOUliSzdUZlJ4U3VMMXd5THlvaUJoLWs2NGNRSEZVZUhDWDRXZG1DWEtlYVhtaW41eUpUQUJERVdFbU9qRDZKNEt3SDdLVjNLNlRDZEt3N29UN0tEaDVCb2ZKS0kyRjZxUHVLcWtn?oc=5
- Publisher: UEFA.com
- Same event? **YES** (conf=1)
- Independent? **NO**
- Reputable enough? **YES**
- Extraction successful? **N/A**
- Rejection reason: `same_as_seed_url`

#### Candidate 2
- Title: The Alternative Premier League Table No 2: Expected Goals Against – Sunderland’s miserly start
- URL: https://news.google.com/rss/articles/CBMioAFBVV95cUxNZG1ONHNFdnlpbWs5dE5ZNFViS2VnWXFBOVU2WmN3SzgtcWQwSjlsVnBQRWhnSW9ZX3BtVWlPRFFtVzV3cWZNR0ZQRHNhX2F3eklTNS02aDlLeWNUSm5aelZ6Y2ktdTkySXFHemJFN19pOS0tc0ljTGxaQUVXTUhPdXVmNG8xQjBxUS1hWlpBcmVvSmNwUTc0YVBabkVoMHdY?oc=5
- Publisher: nytimes.com
- Same event? **YES** (conf=1)
- Independent? **NO**
- Reputable enough? **YES**
- Extraction successful? **N/A**
- Rejection reason: `same_as_seed_url`

#### Candidate 3
- Title: Standings - FC Barcelona
- URL: https://news.google.com/rss/articles/CBMibEFVX3lxTE8tTmpkbVA3bUNjTFhjeWMzY1NXOWl6VnhfazFBUHctUTBTTWNEaWxqOHpWb2xCWVVRNnoxVmcyaEhWN2NYOE9qWVF6UWs5R3pYTmM3SS1oZ2pzRXRHa0pFamZUUDAtR0dRLWFObw?oc=5
- Publisher: FC Barcelona
- Same event? **YES** (conf=1)
- Independent? **NO**
- Reputable enough? **NO**
- Extraction successful? **N/A**
- Rejection reason: `same_as_seed_url`

#### Candidate 4
- Title: Live Champions League table: 2026/27 season standings
- URL: https://news.google.com/rss/articles/CBMiqwFBVV95cUxPLTVDZjN2bmJJaWhzZWw5LVdGaUdRQzFGbHZHMFdtUzY2WnV5TU9QTndHY2JucXNCcmlObFVpeW5OaTB3T3hyeXhqeUVmS2xQNHpza28xa01KNFU3d2lET0Y1czhLcmtmY3BLZHVndjVTVXVJTlhZenJkWUlhSGRuZ0duUnZoRUZ0WWRIc0Uxd2QyZE5kQ045eTdGRTNMVl9SOU50T0R1N1VBSW8?oc=5
- Publisher: Sky Sports
- Same event? **YES** (conf=1)
- Independent? **NO**
- Reputable enough? **YES**
- Extraction successful? **N/A**
- Rejection reason: `same_as_seed_url`

#### Candidate 5
- Title: Meet the 2026/27 Champions League league phase teams
- URL: https://news.google.com/rss/articles/CBMi0gFBVV95cUxPV1didExTOEthY2xEanpCS3pqNmJhRS1vYU5CVDNlMUk0alY4T1ZXOWh4OHJ0SnlJVXlWcjZYZVdWa1BJLTZ5cWQyVGNXT3hjOU9na25TQVlOZGtRVDh3cUZvQWhlWjVVRDJjVUFIMVR5QUJNYWlYMnpkMU4tN00tRmRqQ2tCTEZsX1ItZ1RVd2VGZGNDTDVkU1VMeVZCYkF1M3E3cmtRSjdaYlpvdGVkeFdRU0VqNkdrSm91QXRHTmkxVU5JYWxmQVhYUEpuWlN5X3c?oc=5
- Publisher: UEFA.com
- Same event? **YES** (conf=1)
- Independent? **NO**
- Reputable enough? **YES**
- Extraction successful? **N/A**
- Rejection reason: `same_as_seed_url`

### SEARCH QUERY 4
Exact query: `live champion site:mlb.com OR site:nba.com OR site:nfl.com OR site:espn.com`

#### Candidate 1
- Title: Official New Hampshire Fisher Cats Website
- URL: https://news.google.com/rss/articles/CBMiT0FVX3lxTE5Sb3FrTjVkcmFxdDc3LVJkemR4YWo3ZjhDZ0tLRW9LVVBXT203dzJ2MkxxX2FON19BYWpFeTVJSzc3QXc5aFF5MFBYZ0RteWM?oc=5
- Publisher: MLB.com
- Same event? **YES** (conf=1)
- Independent? **NO**
- Reputable enough? **YES**
- Extraction successful? **N/A**
- Rejection reason: `same_as_seed_url`

#### Candidate 2
- Title: 2026 US Open: Where to watch, tennis schedule, more
- URL: https://news.google.com/rss/articles/CBMikwFBVV95cUxNcVZjT2ktMDdNc3EzTU5uZHFKQ1d3SFBHdTAxNUxUOFVCYnFVWTNESnJXMVFqcWZtSWxZSXZUNDBHLWdhdjl3ZktGMVFmNWphcmVXNlNwb3lHQ0pQQzBDNlllaW5hRVlBcG9UenJwVkpxRUdNSjlTbTJoU25SY3RCd0VGZHZESjFVVzBWYzA4SnRlNlU?oc=5
- Publisher: ESPN
- Same event? **YES** (conf=1)
- Independent? **NO**
- Reputable enough? **YES**
- Extraction successful? **N/A**
- Rejection reason: `same_as_seed_url`

#### Candidate 3
- Title: Official Daytona Tortugas Website
- URL: https://news.google.com/rss/articles/CBMiR0FVX3lxTE83ckVUb3Y3RUY3LTFpMjNsZFVFbE5LdGVwZkoyU2NYYldGckVwM3MwVjlSdHFpUzlMOUFTTkdCRVpvc0JhTkdN?oc=5
- Publisher: MLB.com
- Same event? **YES** (conf=1)
- Independent? **NO**
- Reputable enough? **YES**
- Extraction successful? **N/A**
- Rejection reason: `same_as_seed_url`

#### Candidate 4
- Title: Women's Champions League draw: Arsenal to play Barcelona, Chelsea get OL Lyonnes
- URL: https://news.google.com/rss/articles/CBMivgFBVV95cUxORTExdzlOdFh3TEpLYTRudXFjT3lOYmNyWF9RX2JzT0ZaZGlMbkVELTE5Uk04bHo4bEp0SkhMT2tjSm9mMENkWHZDWW9vcWVHa1o3ajJTX1A3Qk9yZUVrTzhuM2p6R28tSzA4eWd2dUkxUldkUFV2cEFENE4yNy0za0hJd0ZUU1VxdjB6c0JnczhfaEpaeHhDSEpNNjBnczVmbG83aUVIazFkM2dpa3p1OTdKdW9UdjZ1eUIzSTFR?oc=5
- Publisher: ESPN
- Same event? **YES** (conf=1)
- Independent? **NO**
- Reputable enough? **YES**
- Extraction successful? **N/A**
- Rejection reason: `same_as_seed_url`

#### Candidate 5
- Title: Sun, 9/6
- URL: https://news.google.com/rss/articles/CBMibkFVX3lxTE1WME1adXVOVF8zRFhaRE5scmtFbWI5N2p0NmpJdFp3Z05qeDdVMlBELWEzNzNRZTF2cDlfQk9rNWFVRVVUSlBzaWV5TjhTU1o2T0kxNFprekJRUkVmR3d1M1ROSlV3amVfOW5PN3ln?oc=5
- Publisher: ESPN
- Same event? **YES** (conf=1)
- Independent? **NO**
- Reputable enough? **YES**
- Extraction successful? **N/A**
- Rejection reason: `same_as_seed_url`

### CONFIRMATION QUERY 5
Exact query: `"Live Champions League" "Sky Sports Americans" 2026`

_No candidates returned._

### CONFIRMATION QUERY 6
Exact query: `"Live Champions League" champions league table 2026`

#### Candidate 1
- Title: Live Champions League table: 2026/27 season standings
- URL: https://news.google.com/rss/articles/CBMiqwFBVV95cUxPLTVDZjN2bmJJaWhzZWw5LVdGaUdRQzFGbHZHMFdtUzY2WnV5TU9QTndHY2JucXNCcmlObFVpeW5OaTB3T3hyeXhqeUVmS2xQNHpza28xa01KNFU3d2lET0Y1czhLcmtmY3BLZHVndjVTVXVJTlhZenJkWUlhSGRuZ0duUnZoRUZ0WWRIc0Uxd2QyZE5kQ045eTdGRTNMVl9SOU50T0R1N1VBSW8?oc=5
- Publisher: Sky Sports
- Same event? **YES** (conf=1)
- Independent? **NO**
- Reputable enough? **YES**
- Extraction successful? **N/A**
- Rejection reason: `same_as_seed_url`

#### Candidate 2
- Title: Arsenal - Lille OSC Live - Champions League: Football Scores & Highlights - 13/10/2026
- URL: https://news.google.com/rss/articles/CBMipwFBVV95cUxPdGY1WUk1djVPdjNSZ2RyTjNwVFpXZFM5XzZDTUNscnZzNzM4anpqWTRMaGJxM241bEpNVnE3VTFxQlQ5TWhSWHQ3OVZZWG1YcjFmWlp5bFQ4U0NpemVUZVFodWJ0TWt5Nm1ZNFFNNTQ1aEJOZTlmQmlkZVZpb0I2YWxrMmloTVhQSVloSllmbTBNbmRxVHR1R3A4Y1BsTlVZR1hEbFhQTQ?oc=5
- Publisher: tntsports.co.uk
- Same event? **YES** (conf=1)
- Independent? **NO**
- Reputable enough? **NO**
- Extraction successful? **N/A**
- Rejection reason: `same_as_seed_url`

#### Candidate 3
- Title: Transfer deadline day deals summer 2026
- URL: https://news.google.com/rss/articles/CBMi-AFBVV95cUxQV1pzWDI3QzlWV1RlbmVKamRSYWJmeWxGVkp1d3BmczBpbE9UYlRZZkl0UlNqRlJneGJ0Q3d2c3hMTndCZ3R3NW10RkdRSEFINlB6djBVSEI1bFdKRGlIa2drTWtMWG9NNllHSElxeXFrRnRSRDlUcXZOZkd1VUY2c0RDeHBCazNNUXJOWXdCU3I4ZU1KOFJ6RTFJMzFOMjF3dWQtNElPUDFzNHJiT3ItNnUxSHFmNm5zRkVtbnJtcFo0UWp0aXBMMUs0ME95aWNQcmUzOVZrWnFObTBBV1RUV29QLTA3VjBNSHh3Yk44a0ZZRllxRHltMA?oc=5
- Publisher: Sky Sports
- Same event? **YES** (conf=1)
- Independent? **NO**
- Reputable enough? **YES**
- Extraction successful? **N/A**
- Rejection reason: `same_as_seed_url`

#### Candidate 4
- Title: How to Watch Swiss TV Abroad in 2026: SRF, RTS and RSI - Gizmodo
- URL: https://news.google.com/rss/articles/CBMiX0FVX3lxTE5TN1hqdU9YTGNRSFprajE0eE53QWFuYjZOZU5nQU14U0pVVHA0bkNHaHd2UDNmSWY1WElFdGl4bnVUX0RpUjdkVnppNkw4SklDNGUzakhhNkZJOWVWVG5v?oc=5
- Publisher: Gizmodo
- Same event? **YES** (conf=1)
- Independent? **NO**
- Reputable enough? **NO**
- Extraction successful? **N/A**
- Rejection reason: `same_as_seed_url`

#### Candidate 5
- Title: 1xBet Sports Betting Nigeria: Complete Betting Market Analysis - ToffeeWeb
- URL: https://news.google.com/rss/articles/CBMiX0FVX3lxTFB4U1RQeFNUWU9SLXd4ZFppSXMweXA5NS12d1AxYjdWX3hsd1ZFT0RPbW1vOWhHVDZoWk83Nl9zSEpWaTRBVnpqU0JJcW9lSHUzbk1CLXJIUkdfMWJ5ZU5j?oc=5
- Publisher: ToffeeWeb
- Same event? **YES** (conf=1)
- Independent? **NO**
- Reputable enough? **NO**
- Extraction successful? **N/A**
- Rejection reason: `same_as_seed_url`

### CONFIRMATION QUERY 7
Exact query: `Live Champions League 2026 27 site:reuters.com OR site:apnews.com OR site:bbc.co.uk OR site:theguardian.com OR site:abc.net.au OR site:cbc.ca OR site:npr.org`

#### Candidate 1
- Title: The WSL returns bigger than ever and with a mouthwatering title race
- URL: https://news.google.com/rss/articles/CBMimwFBVV95cUxPX05wdzdrNXJySFZvcGp0QnhhcXpDekM4QVBpTDNnb0VvQ2V3aWphN2djYlhPMXZNanEweXdPZEF5TlM1RkZxblRySjdFSkd0aTI5OUczZl9fOXluZWF5WExNNnhHcTZlX0tiN2pmZFV1anRaSVh0NDI2dlNEMXlLQzJ2ZGZPRDNhNGlFVHNrX19GX1ZBWE0wYXJSYw?oc=5
- Publisher: theguardian.com
- Same event? **YES** (conf=1)
- Independent? **NO**
- Reputable enough? **YES**
- Extraction successful? **N/A**
- Rejection reason: `same_as_seed_url`

#### Candidate 2
- Title: Betfred Championship Table
- URL: https://news.google.com/rss/articles/CBMia0FVX3lxTE94V1J6bC1BX0Vxdl9BdXRlckdfeUlvTVZ3WUZWbWFmZ00xbWNHNDVmU2hfSGlwU1BLbGthZTdmcUZWY0FKb2RZY1VrS3Y1WFVHVFBpbnUtN3RCeTc1OWs2SVIzeUdIeHVES2Zn?oc=5
- Publisher: BBC
- Same event? **YES** (conf=1)
- Independent? **NO**
- Reputable enough? **YES**
- Extraction successful? **N/A**
- Rejection reason: `same_as_seed_url`

#### Candidate 3
- Title: Walsh caps Champions League progress for Chelsea despite Real Sociedad grind
- URL: https://news.google.com/rss/articles/CBMiwwFBVV95cUxNWkNUQ3RJLXJrMmQwcTNLekJoUTI1RWZpU0hlaG9zVUN0X2UwT3h1U0IwdVpORk0zbDFyeEpmN0ZiVy1JY1g4enVVNXVQRXV5TldMQlhYM2ZacFYxZG84QWZyLWZlZk1xeFBhMGl5MF9aQWlkWDRwQ2t1ZEVFWlU3Zk1iX3ZYd1JGRFh3d0Z3TXVGX1c1UjBnY2ZGMXppZDFKdUhuYlg2YlNNUC1POTkwVExicUtOWl9FSnM3YjNZMVJ6RnM?oc=5
- Publisher: theguardian.com
- Same event? **YES** (conf=1)
- Independent? **NO**
- Reputable enough? **YES**
- Extraction successful? **N/A**
- Rejection reason: `same_as_seed_url`

#### Candidate 4
- Title: Men’s transfer window summer 2026: all deals from Europe’s top five leagues
- URL: https://news.google.com/rss/articles/CBMi0gFBVV95cUxNbjZXT3hLLXphRnJOZjRhOEdYanlYZGZUM2NTcVVlbExaNnl6WkdvZnZOUEVGeGFseHpod1ZUZlJibVlHR3lXQW0yVkF5eXdYSkQySUQzUjN6RXR5Mm10eEdYVUFGbUhpU1MzSW51cUJYQ1J0RVJ2NWpfbVUwbXhiMXoyMDZEcEdjRmhTcWtQR1otRjJkQnhOZG1Jb2tidXI5VHNFZDBHRWJyV3RVYVg2elVmVlFlQWdub1plbVZ5OWdKc3h0ZjFFa0RCSFpUSmgzaUE?oc=5
- Publisher: theguardian.com
- Same event? **YES** (conf=1)
- Independent? **NO**
- Reputable enough? **YES**
- Extraction successful? **N/A**
- Rejection reason: `same_as_seed_url`

#### Candidate 5
- Title: Women’s Super League 2026-27 preview No 13: Tottenham Hotspur
- URL: https://news.google.com/rss/articles/CBMirAFBVV95cUxNcjAyOXdXVUZnWURiQ1hPZU1PMnBlVzZEQ3hrc3pSMVdhcUpMZXdjeW00NHUxZnRCWDNTWmRkdlRveDhucnNRNDZ3Qk5qQ1hWQ05CQm1feUZvajhTT2JzSEp2YVVKekszTDZKNjh6MWRCOTVYTFE3dU44Q0N0M0RUbmFrZzBzTTd1c2w5bkNlSXFWR0dsRGtxbF9FNFczeVYxdTlpZy1IaEx2RlUt?oc=5
- Publisher: theguardian.com
- Same event? **YES** (conf=1)
- Independent? **NO**
- Reputable enough? **YES**
- Extraction successful? **N/A**
- Rejection reason: `same_as_seed_url`

**DID A HUMAN-OBVIOUS VALID SECOND SOURCE EXIST?** **NO**
- Note: No independent reputable publishers in top search hits
- **Classification: SEARCH_QUERY_FAILURE**
- Queries did not surface independent reputable outlets

---

## Event 5: Pakistan launch player conduct investigation during dysfunctional England tour

**Drop reason (pipeline):** SAME_EVENT_SECOND_REJECTED
**Seed publisher:** Ali Martin (family: guardian)
**Seed source:** https://www.theguardian.com/sport/2026/sep/07/pakistan-launch-investigation-player-conduct-england-tour-cricket

**Event spine:**
```json
{
  "eventType": "sport",
  "primaryEntities": [
    "Pakistan",
    "England",
    "Mobile",
    "Nine",
    "Caribbean Pakistan",
    "Pakistan Cricket Board"
  ],
  "secondaryEntities": [
    "BBC PCB",
    "England Cricinfo Phones",
    "Match-fixing",
    "The Times",
    "India Pakistan Cricket Board",
    "England Yahoo Sports Canada"
  ],
  "action": "launched",
  "object": "launch player conduct investigation dysfunctional",
  "location": "England Cricinfo Phones",
  "jurisdiction": "England Cricinfo Phones",
  "competitionOrInstitution": null,
  "eventDate": "monday",
  "resultOrStatus": "launched",
  "signature": "sport|ent:pakistan|ent2:england|act:launched|res:launched|obj:launch_player_conduct|loc:england cricinfo phones|date:monday",
  "distinctiveTokens": [
    "pakistan",
    "england",
    "mobile",
    "nine",
    "caribbean",
    "cricket",
    "board",
    "cricinfo",
    "phones",
    "launch",
    "player",
    "conduct",
    "investigation",
    "dysfunctional"
  ]
}
```

### SEARCH QUERY 1
Exact query: `pakistan launch 2026`

#### Candidate 1
- Title: Pakistan launch player conduct investigation during dysfunctional England tour
- URL: https://news.google.com/rss/articles/CBMisAFBVV95cUxQSFdKM1hlUXZWT2JETmNMSlZPdk1CUUZ0b2NOSWFwM2JiWlNlQ0MyMmZXYUgybmFxenViVEgxZmVzaUZPYnFmMFJBQkt1emc3Z3czN0J2OENrd1pYMVZyMFJvXzFqWXU4OU4xejRBSWVyd3c0ZzlvR2JPM1R4bHNYVjNsb0haM2pmb2hTendZX2tXWnBWakZvS1psTjNWTmhYVWZRZ0FUZHFyN2ZjUy00ZQ?oc=5
- Publisher: The Guardian
- Same event? **YES** (conf=1)
- Independent? **NO**
- Reputable enough? **YES**
- Extraction successful? **N/A**
- Rejection reason: `syndicated_family:guardian`
- Evidence: same_type:sport; shared_entities:Pakistan,England,Caribbean Pakistan; strong_multi_entity_identity; same_location:England Cricinfo Phones; distinctive_overlap:0.47; object_overlap:1.00

#### Candidate 2
- Title: Pakistan Cricket Board launch disciplinary inquiry into chaotic England tour - The New York Times
- URL: https://news.google.com/rss/articles/CBMipgFBVV95cUxNaUlfLUcxbEI2TG9CVko3d1cxUkZLcEYzRDdzOUNid2QyeWxnYkZSMHZnS3dwQnVIQXdodVVjczZycVFzbnBDd2YyR1c0YlBxOGNZVWRrTnVXMDVWbjdaTmJOVVVCaGJiVTdlQjlEUWl5UG5aaExTSzB1Y09scUg3eERBVzl3cER4U0JMSTF4aDRMMHBBZ2pTSlVLdEZSOEswOEdPRVp3?oc=5
- Publisher: The New York Times
- Same event? **YES** (conf=0.8)
- Independent? **YES**
- Reputable enough? **YES**
- Extraction successful? **NO**
- Rejection reason: `extraction:unwrap_failed`
- Evidence: same_type:sport; shared_entities:Pakistan,England,Pakistan Cricket Board; strong_multi_entity_identity; same_location:England Cricinfo Phones; weak_distinctive_overlap:0.26

#### Candidate 3
- Title: Pakistan launches dual-tranche Eurobond offering - Dawn
- URL: https://news.google.com/rss/articles/CBMiSEFVX3lxTE5rV0REb2dGaTNPbHd4Zk91N1l4eVJ1NlQwdEZTcEtjVm03YThYTE9jYkFSQnN0NEhIeGZKTzVZSFJZQkdRSUtactIBTkFVX3lxTFB2dVV5dWVhMnh5Wm9fSGVrSWpURFFNbGtRaFhYSVhMalRvOUp1VV9xa1Y3SkFVNElEN3BZMG5sMG5FTUFNcUlJRVNrQW9DZw?oc=5
- Publisher: Dawn
- Same event? **YES** (conf=0.96)
- Independent? **YES**
- Reputable enough? **NO**
- Extraction successful? **N/A**
- Rejection reason: `tier_low:LOW`
- Evidence: same_type:sport; shared_entities:Pakistan,Caribbean Pakistan,Pakistan Cricket Board; strong_multi_entity_identity; same_result:launched; result_with_shared_entities; entity_outcome_alignment

#### Candidate 4
- Title: Yum Yum Squad Launches “Taste of Ramadan 2027” to Empower Women Home Chefs - Biz Today
- URL: https://news.google.com/rss/articles/CBMirwFBVV95cUxPc20tVjdMTzdyYWxRT0pxYmRiQjFFc3ZzRGgydjZaaThockg0NTcwUkJJLXkxU0JrdjJlT1ptckdZekU3ekVsTDR2b2ZjRTBFZ05zU3FZd2ZfcTdBTW5qV3dBOWxJOGRCVjM2QldpUHRVWFU3dUQyS2VmSERKRHNLQjR6UWNIQy1RN25ScnVlUnZlQUpmeVNQTklJRHBTNzh2TTlpODh5b2NWVHZaaERz?oc=5
- Publisher: Biz Today
- Same event? **NO** (conf=0)
- Independent? **YES**
- Reputable enough? **NO**
- Extraction successful? **N/A**
- Rejection reason: `tier_low:LOW`
- Evidence: same_type:sport; same_result:launched

#### Candidate 5
- Title: Nearly 1 in 16 internet-using children in Pakistan experienced technology-facilitated exploitation and abuse in one year - UNICEF
- URL: https://news.google.com/rss/articles/CBMixAFBVV95cUxNNnFoeGphVkJSSHluZklucXMtQmhoNXZ3U2lwLS1RRW9leXdxZGxCOVlHb0ZOUlVLTmtoZGdDLWJaajRBWGJQa0l6Y1lvbEJTN1BMbUNDUV9jYk1OSU1MXzJCbWgyLXR1eVpSZVhXUVh4d1FKTGlNTnllcXJVY19JNm4wNUJzMEtrS191RGtRb0NGYmdXbnpELVB5bXZxT1FHWUgxQmpORms3NUZEei1iWllHM1VpMzdxU0Zvc0M1NjhkVFZu?oc=5
- Publisher: UNICEF
- Same event? **NO** (conf=0.62)
- Independent? **YES**
- Reputable enough? **NO**
- Extraction successful? **N/A**
- Rejection reason: `tier_low:LOW`
- Evidence: same_type:sport; shared_entities:Pakistan,Caribbean Pakistan,Pakistan Cricket Board; strong_multi_entity_identity

### SEARCH QUERY 2
Exact query: `pakistan launch official`

#### Candidate 1
- Title: Pakistan's 5G rollout faces user criticism, power constraints - Nikkei Asia
- URL: https://news.google.com/rss/articles/CBMisAFBVV95cUxOUlVsQWNZOUFBeUtqaEJRczBEbndEVW1wTFdvSGZPR1Z5WGNJaXpRbVJEY1Z5dFBqZTZ6MFFyZDhUWWx6WndETzlCTUh3cHU0YkVwLU1HellQQjRfbVllRFlKT1NkVE1wZ1pRRnFRV1FCS1FWNmswSWNHOV9BSUdZLU10OWJCdWdmVnM0bUNLZHJmVTZNUmxnXzl6dERYOFFyeHFJNVdkd3pLbV9keFJrMw?oc=5
- Publisher: Nikkei Asia
- Same event? **NO** (conf=0.1)
- Independent? **YES**
- Reputable enough? **NO**
- Extraction successful? **N/A**
- Rejection reason: `tier_low:LOW`
- Evidence: same_type:sport; shared_entity:Pakistan

#### Candidate 2
- Title: Match-fixing alarm bells ring in Pakistan, probe launched after Lord's Test - India Today
- URL: https://news.google.com/rss/articles/CBMiyAFBVV95cUxPOG80elNhRUNLcFZFWC01WVZfWmpNMVR2MXIxVGdnSGFmS0NEbHJweW42SDRTc3lvd05GellUMjdiWWJNV0ZxMC1hbm5nLVlDbzVDekxOSnBNVU51ZW9WRzl2dEtnakEzTmVjM0szVjRwaE52cGdVblRGNURuYW5GWWJPa0dRUDJVWGJYeFE1YlBmZjdlb29FVVNZbDBVZFEtekZwZjVXbkZBZWRnRzlXNVRXa3VUTS13U3QzWDVQWFhVRHFOTmRKTdIBzgFBVV95cUxPaHM5MGNvOUZCcXJFVUNHa3VJZDBmT19MZ3MyYzJOUnNqSU1jeDJDN2VXX3BmckxURFFGUlJHUnFRWk1FM29iajVjeDN5YzAzVndjeVgtNFc3aXJ2YURkcFhaU2xaRHlzckpOV0dCVVZhZVhWNXZXYUtZTUNjNElQUkc4eEpkRENiZVAzeVJ3S011QmE1NXF2bjlCRjRheG0xeWhVY1AtdFh4SkxvMUJvVnMwSDNIUmJsaHNCSFI0Z1ZUOGFmVUFNN2xGMllxZw?oc=5
- Publisher: India Today
- Same event? **YES** (conf=0.96)
- Independent? **YES**
- Reputable enough? **NO**
- Extraction successful? **N/A**
- Rejection reason: `tier_low:LOW`
- Evidence: same_type:sport; shared_entities:Pakistan,Caribbean Pakistan,Pakistan Cricket Board; strong_multi_entity_identity; same_result:launched; result_with_shared_entities; entity_outcome_alignment

#### Candidate 3
- Title: PCB launches internal inquiry into players' conduct during England tour - The News Pakistan
- URL: https://news.google.com/rss/articles/CBMiqwFBVV95cUxNUktmQVBoX1JZd19TRFBnTmpmQzR0Vzg2T2dkQS1KaS1DVVd3Y2ZuREYzanNuNi1femVaLUxCdDVjWkdBYkV3MEw1aHFuZEFTbVdWSEVhWkRjZm1wVFVUVkoxakZ4T05UUjhaakRQT2NYb2wwWlJNZXlwQUNWY0trNEZVRjUzenNzV21hRmZ4ZE5GRVUySWxFWlBIaDNXRG9faTNHeURGdVlTb0E?oc=5
- Publisher: The News Pakistan
- Same event? **YES** (conf=1)
- Independent? **YES**
- Reputable enough? **NO**
- Extraction successful? **N/A**
- Rejection reason: `tier_low:LOW`
- Evidence: same_type:sport; shared_entities:Pakistan,England; strong_multi_entity_identity; same_result:launched; result_with_shared_entities; same_location:England Cricinfo Phones; entity_outcome_alignment

#### Candidate 4
- Title: PCB launches internal inquiry after Pakistan’s poor show on England tour - Arab News PK
- URL: https://news.google.com/rss/articles/CBMisgFBVV95cUxNcDcxdTdCMkpSSmNIbkxQZlEtSlBvR1J6MmdEb0t2cmZicXo5d3p2U3VFbVZZcnV4SWFEWjNRUk9WLWdxTXdhYmVRdXpYNGhpMHNuRnMyMXdMbW54cDR0V0hWbnVIQUlrd1Z3d1pMMFp2d0FvTkNKY2pSMUZsSE45TzZ1LWV0Z1c2bGFleDBhbXBVcWVwVlhDUDIzdXhQTkkwb09nb2FCTUxHQzFjRTJKQktn?oc=5
- Publisher: Arab News PK
- Same event? **YES** (conf=1)
- Independent? **YES**
- Reputable enough? **NO**
- Extraction successful? **N/A**
- Rejection reason: `tier_low:LOW`
- Evidence: same_type:sport; shared_entities:Pakistan,England,Caribbean Pakistan; strong_multi_entity_identity; same_result:launched; result_with_shared_entities; same_location:England Cricinfo Phones; entity_outcome_alignment

#### Candidate 5
- Title: Pakistan launches dual-tranche Eurobond offering - Dawn
- URL: https://news.google.com/rss/articles/CBMiR0FVX3lxTE5tdUhPQWFxMDh1OHhlZzVyVGlGZnYtdXVnbDhJUWpSaTd4OUc4VkkxZ2lrLWJIWUk0bl82NnR6OU1lMlFmRnFN0gFOQVVfeXFMTkZYaUg2ZEpOR2M2Q0dTSVVqODFiLTNZZS1JcE53S2pkeFUyOGtqcVdEV1ZKSXN2Z2d1dGUzRDRXUTdTTTZRY0UtTjdsdU93?oc=5
- Publisher: Dawn
- Same event? **YES** (conf=0.96)
- Independent? **YES**
- Reputable enough? **NO**
- Extraction successful? **N/A**
- Rejection reason: `tier_low:LOW`
- Evidence: same_type:sport; shared_entities:Pakistan,Caribbean Pakistan,Pakistan Cricket Board; strong_multi_entity_identity; same_result:launched; result_with_shared_entities; entity_outcome_alignment

### SEARCH QUERY 3
Exact query: `pakistan launch player conduct`

#### Candidate 1
- Title: Pakistan launch player conduct investigation during dysfunctional England tour
- URL: https://news.google.com/rss/articles/CBMisAFBVV95cUxQSFdKM1hlUXZWT2JETmNMSlZPdk1CUUZ0b2NOSWFwM2JiWlNlQ0MyMmZXYUgybmFxenViVEgxZmVzaUZPYnFmMFJBQkt1emc3Z3czN0J2OENrd1pYMVZyMFJvXzFqWXU4OU4xejRBSWVyd3c0ZzlvR2JPM1R4bHNYVjNsb0haM2pmb2hTendZX2tXWnBWakZvS1psTjNWTmhYVWZRZ0FUZHFyN2ZjUy00ZQ?oc=5
- Publisher: The Guardian
- Same event? **YES** (conf=1)
- Independent? **NO**
- Reputable enough? **YES**
- Extraction successful? **N/A**
- Rejection reason: `syndicated_family:guardian`
- Evidence: same_type:sport; shared_entities:Pakistan,England,Caribbean Pakistan; strong_multi_entity_identity; same_location:England Cricinfo Phones; distinctive_overlap:0.47; object_overlap:1.00

#### Candidate 2
- Title: Pakistan Cricket Board launch disciplinary inquiry into chaotic England tour - The New York Times
- URL: https://news.google.com/rss/articles/CBMipgFBVV95cUxNaUlfLUcxbEI2TG9CVko3d1cxUkZLcEYzRDdzOUNid2QyeWxnYkZSMHZnS3dwQnVIQXdodVVjczZycVFzbnBDd2YyR1c0YlBxOGNZVWRrTnVXMDVWbjdaTmJOVVVCaGJiVTdlQjlEUWl5UG5aaExTSzB1Y09scUg3eERBVzl3cER4U0JMSTF4aDRMMHBBZ2pTSlVLdEZSOEswOEdPRVp3?oc=5
- Publisher: The New York Times
- Same event? **YES** (conf=0.8)
- Independent? **YES**
- Reputable enough? **YES**
- Extraction successful? **NO**
- Rejection reason: `extraction:unwrap_failed`
- Evidence: same_type:sport; shared_entities:Pakistan,England,Pakistan Cricket Board; strong_multi_entity_identity; same_location:England Cricinfo Phones; weak_distinctive_overlap:0.26

#### Candidate 3
- Title: Pakistan cricket crisis deepens as investigation launched into ‘discipline and conduct’ during England tour - Yahoo Sports
- URL: https://news.google.com/rss/articles/CBMimgFBVV95cUxQWlVsNFRncE1rdkZwNWtKT0xnY1ZxcjNfYVp0MDU3R3JGSnNYVU5MLXJJRUhIdmc3WVZVNWdPVF9lOUVXSUxVWHkyMmFpeTJPOElPWW41Z0l2TDBMTmIteXBDTjhYTjhwMEtRMkFvc0Qta1ZGZTZIQXNIWklJanlqRlozcUdBNW5YNVBtX191ZmN5M1l3SklNMGFn?oc=5
- Publisher: Yahoo Sports
- Same event? **YES** (conf=1)
- Independent? **YES**
- Reputable enough? **NO**
- Extraction successful? **N/A**
- Rejection reason: `tier_low:LOW`
- Evidence: same_type:sport; shared_entities:Pakistan,England,Caribbean Pakistan; strong_multi_entity_identity; same_result:launched; result_with_shared_entities; same_location:England Cricinfo Phones; weak_distinctive_overlap:0.25; entity_outcome_alignment

#### Candidate 4
- Title: Pakistan Cricket Board initiates inquiry after recalling 7 players from tour of England - GazetteXtra
- URL: https://news.google.com/rss/articles/CBMijgJBVV95cUxQSmRHcFhJTHl6MlJEb3BoVUs1OUpCZ3A3X0d0N1ZKbktaMWoyWl9weXNPNUptcFRtaU93LVhRT1VkdkQ4ZzZHeTRKVTBoVTFoUU9lUnFUYUhwRWYtOTdBSGpYeURsal9OMlNObE9jZ3JhMXF6ZFV2Z3dIQzVib3FENDdMcndnTW5QeWpVQkhuOVlEYVViRzhESkVvcG9SNzBIbzZMZHpDZFpRYlRpck9oTlZfLWlpeEN0MVJtSnJodWJnOHBNNW55YWxyUnlDNERDNHJickxVdVpmUHhHa1FzVDhXTUFkUE0wN2lwUlowc291TUxEd3ppMHUyOTQ2NVBja1dDa1VjQ193WU9yQVE?oc=5
- Publisher: GazetteXtra
- Same event? **YES** (conf=0.8)
- Independent? **YES**
- Reputable enough? **YES**
- Extraction successful? **NO**
- Rejection reason: `extraction:unwrap_failed`
- Evidence: same_type:sport; shared_entities:Pakistan,England,Pakistan Cricket Board; strong_multi_entity_identity; same_location:England Cricinfo Phones; weak_distinctive_overlap:0.21

#### Candidate 5
- Title: Why Pakistan captain Fatima Sana was penalised after Women's Asia Cup loss to India - The Times of India
- URL: https://news.google.com/rss/articles/CBMi_AFBVV95cUxPY3ZkZHlyUkd0OHZsYW53NkhLTnVZQUtIOVc0NjBuVnJpNGVyeEZVRFZrMnctYW9hRU9iUXFJcHF5VDhUeUluUFNxbTE4N1R2UjhFQkRTZU5Pd3hPanRadXJCdVVBZ0VGTGFUOGNyMldVaUxiR19ZRzZjT05BYlkxRnlFREVlZHFFck9xOHNXMGVoMTBVT3ZBUFlZYzE5VTNYTjZhb21zZGpmR1lSdm5qRnNseG1xZ3pTdnAxbjMtMHY4dGNWNXVqT3lUbDBJOURLUkMwYTdzQkJHWFo4b2R4ckRFSEtBSWhpUTlpU3EwVnlxVWc5Uk5QNzBZOXTSAfwBQVVfeXFMT2N2ZGR5clJHdDh2bGFudzZIS051WUFLSDlXNDYwblZyaTRlcnhGVURWazJ3LWFvYUVPYlFxSXBxeVQ4VHlJblBTcW0xODdUdlI4RUJEU2VOT3d4T2p0WnVyQnVVQWdFRkxhVDhjcjJXVWlMYkdfWUc2Y09OQWJZMUZ5RURFZWRxRXJPcThzVzBlaDEwVU92QVBZWWMxOVUzWE42YW9tc2RqZkdZUnZuakZzbHhtcWd6U3ZwMW4zLTB2OHRjVjV1ak95VGwwSTlES1JDMGE3c0JCR1haOG9keHJERUhLQUloaVE5aVNxMFZ5cVVnOVJOUDcwWTl0?oc=5
- Publisher: The Times of India
- Same event? **NO** (conf=0.1)
- Independent? **YES**
- Reputable enough? **YES**
- Extraction successful? **NO**
- Rejection reason: `extraction:unwrap_failed`
- Evidence: same_type:sport; shared_entity:Pakistan
- Conflicts: object_mismatch

### SEARCH QUERY 4
Exact query: `pakistan launch site:mlb.com OR site:nba.com OR site:nfl.com OR site:espn.com`

#### Candidate 1
- Title: Samarawickrama's composed knock seals SL's semi-final berth
- URL: https://news.google.com/rss/articles/CBMitgFBVV95cUxNMHRBLUgtckNyMVJ3ekdNTlBwVkMxTXhBUElmQjVodEltUGNodkFHUmtCV2JvNHNiQjRhVDJma2lUN0dsSndOaTdlMGt5YnZJajBMeGk2N3E0SG9rczdrSjZIaWRWVjl4ZlZjWGczQVRGMF9qN0g5d25FMDVuYnB5ak9NcERPeW9iNHA3ZnZObkc3OFRVS1hqRnRXNXhVNkRia21oVEwzMExYOE1zYUhkekNoWDlIZw?oc=5
- Publisher: ESPN
- Same event? **NO** (conf=0)
- Independent? **YES**
- Reputable enough? **YES**
- Extraction successful? **NO**
- Rejection reason: `extraction:unwrap_failed`
- Evidence: same_type:sport
- Conflicts: no_shared_principal_entity; low_distinctive_overlap; object_mismatch

#### Candidate 2
- Title: India and Japan to play historic men's T20I on September 22
- URL: https://news.google.com/rss/articles/CBMinAFBVV95cUxOZ2hqbEN0NnoxSE5oTTBPa1V1dUtubS1aX0RKNmZ2ZDQtOHZ3RkZTdktOSUZkX0x0OF8zVWRkSm9ENWxFampuR0kzSTdoRy1HYkNsMkN0M2hkNUJuamlJcENiRHFuUW9raUxWa2doYXVIWERUbk5UY2xQVDFseE1qWkg5TzlZQW9pRWdHX1hES2F2bm9kVXNLam5POWE?oc=5
- Publisher: ESPN
- Same event? **NO** (conf=0)
- Independent? **YES**
- Reputable enough? **YES**
- Extraction successful? **NO**
- Rejection reason: `extraction:unwrap_failed`
- Evidence: same_type:sport
- Conflicts: no_shared_principal_entity; low_distinctive_overlap; object_mismatch

### CONFIRMATION QUERY 5
Exact query: `"Pakistan" "England"`

#### Candidate 1
- Title: England Men name squad for final Rothesay Test against Pakistan
- URL: https://news.google.com/rss/articles/CBMinwFBVV95cUxOQ2cxc1BSUU9Dc2FQMnlyNmxDcEdCakZYQUZvVTEtZ05Hakw3cGxMdUx4TmpQS0d0OV9Hb0dXTUx0SWV5b1htUUxGNDkxQkdMd29DN1hDeE9mSEtYSDM2UV9hX0NVRjBlQ0hsQzV6a3V2MjBQbk42Y0J0OXdOZHRXZXFfNVZPbjZsNWJrdTdNUXMzWlhmUEFadkw5YVpNaG8?oc=5
- Publisher: England and Wales Cricket Board (ECB)
- Same event? **YES** (conf=0.8)
- Independent? **YES**
- Reputable enough? **NO**
- Extraction successful? **N/A**
- Rejection reason: `tier_low:LOW`
- Evidence: same_type:sport; shared_entities:Pakistan,England; strong_multi_entity_identity; same_location:England Cricinfo Phones; weak_distinctive_overlap:0.21

#### Candidate 2
- Title: England vs Pakistan: Brydon Carse left out for third and final Test at Edgbaston as Joe Root's 15-man squad revealed
- URL: https://news.google.com/rss/articles/CBMi_AFBVV95cUxQVkJsN1VFeEpuTXlZNE5tWDh4X2p6QllQbEx3OEJxa3g5dmE0dm5IWUFSaUVLRmFpRWJ2YjA5TEpoTlNaSHMtMDF5Mk95dTZaSG9Ucmt5QnhaRG5UQzhQbGNDZ2U1TU1tazhWN2RDV2NoX1RlaU8tNldHUVlWT1JlczdhZU5jZGs5WWJCdFNvY2l2aXlLTjJiTDFiZzBaTDNld0Z5VlN2SWJFNnNpYkJocEFRNTRVSDJJLUdLZE8zS0lFTHFzT2lQRXF6VUdzVW9LbFIzY3JQOThCVElPOTE2NHc2b0lxZXJISWo3REVMS2dZTFRpQndCRTBEb3o?oc=5
- Publisher: Sky Sports
- Same event? **NO** (conf=0.62)
- Independent? **YES**
- Reputable enough? **YES**
- Extraction successful? **NO**
- Rejection reason: `extraction:unwrap_failed`
- Evidence: same_type:sport; shared_entities:Pakistan,England,Caribbean Pakistan; strong_multi_entity_identity

#### Candidate 3
- Title: Pakistan v England: Shahid Afridi says seven changes 'most shocking decision ever'
- URL: https://news.google.com/rss/articles/CBMiZkFVX3lxTE9qUVY0TjAtcnNxWFFMWHFiMlljYUd4Nk51VXYwVUE4TF9uOC1FYWRsMXY3c1lCM3JhQ041ak5JTG9CRkktY2txTzlfRHFIR3hkS0ZQRG85M0xWdXFRX21nbEM5Z2lDUQ?oc=5
- Publisher: BBC
- Same event? **YES** (conf=0.72)
- Independent? **YES**
- Reputable enough? **YES**
- Extraction successful? **NO**
- Rejection reason: `extraction:unwrap_failed`
- Evidence: same_type:sport; shared_entities:Pakistan,England,Caribbean Pakistan; strong_multi_entity_identity; same_location:England Cricinfo Phones

#### Candidate 4
- Title: Pakistan sack head coach and send seven players home after England Test series defeat
- URL: https://news.google.com/rss/articles/CBMi5AFBVV95cUxNaG14MEpTZW5KeFJ0VG8yVnVLM0xDbjRlc092U1NqZVFVTVUtYy1fZXpyMzVNSThfOVBrNEh2dDVLQl9kWGpxQUpUSmQtNjJhQ0oyN2NUMlNrTFhLUWtBMG85NlBYUTFMT2llQkR4cTdnWm1DYVNOREtVYkdqNUZaTDF1UERwbVYzSkt3M0FlSUJLZXgtbkI0bkx0d25pR1NMeWJIbGs0MXRrZDRPSzZSdzVua2Z3UVV3WVBqSkgtOHNzQ2xuLXVWemNyNWYyNG1uX0x0azIyT2VsRlBBczBHTTZsaHU?oc=5
- Publisher: The Guardian
- Same event? **YES** (conf=0.72)
- Independent? **NO**
- Reputable enough? **YES**
- Extraction successful? **N/A**
- Rejection reason: `syndicated_family:guardian`
- Evidence: same_type:sport; shared_entities:Pakistan,England,Caribbean Pakistan; strong_multi_entity_identity; same_location:England Cricinfo Phones

#### Candidate 5
- Title: Pakistan send seven players home and bring in Hesson to coach Test side - Cricinfo
- URL: https://news.google.com/rss/articles/CBMixAFBVV95cUxOYUM3M0NMaU95Vm8yUzRJV3hHT3E4UFpKRk9YVm4wRmhDUW1DMzFxN2ZwUVZCU0tUSmwzcGFfUWJGcl9Bbkw3a0FjQWtpQWlJS01GdkJ0aFlYMjNpNHpoNnpLU0o1QW5SUld3MmdKVWw5QkZkQ2dsTWFYV214SnVWQmstOG44TzJiWWQ0NS0xV18xQXU3WmJEWVBkdlI4ME5XS3U4aElrSDJQVkk5UVRsTmc3ejBOWlFHM1ZpdS1BemZ3NmNf0gHWAUFVX3lxTE9BRjdkMVFHVVVESE01MmtQTmlERDhyOTJFVWljUHdCVFhkM1ZIX2xOZ3JyTFNYSTkwS0d3TEZUMjBZcjFIQW10UFppS0kzNE1vVDlMZlBsR2owZzRlY0tHdEZURnFHYlZxSWxpdVF4dDlsTTZITmpJTWN5eEJjVFU2QWk1WXFWQW96WGtxYktHM0hZcXNDaWVmY211cVN1Z1RwWUZ1MEhhdklXYTBhM3dvZG1vZkxSQWhmWGk3UF9CcTNPWm9RQnpoOHc0UExIT2c3X3VGdlE?oc=5
- Publisher: Cricinfo
- Same event? **NO** (conf=0.62)
- Independent? **YES**
- Reputable enough? **NO**
- Extraction successful? **N/A**
- Rejection reason: `tier_low:LOW`
- Evidence: same_type:sport; shared_entities:Pakistan,Caribbean Pakistan,Pakistan Cricket Board; strong_multi_entity_identity

### CONFIRMATION QUERY 6
Exact query: `"Pakistan" pakistan launch player`

#### Candidate 1
- Title: Pakistan launch player conduct investigation during dysfunctional England tour
- URL: https://news.google.com/rss/articles/CBMisAFBVV95cUxQSFdKM1hlUXZWT2JETmNMSlZPdk1CUUZ0b2NOSWFwM2JiWlNlQ0MyMmZXYUgybmFxenViVEgxZmVzaUZPYnFmMFJBQkt1emc3Z3czN0J2OENrd1pYMVZyMFJvXzFqWXU4OU4xejRBSWVyd3c0ZzlvR2JPM1R4bHNYVjNsb0haM2pmb2hTendZX2tXWnBWakZvS1psTjNWTmhYVWZRZ0FUZHFyN2ZjUy00ZQ?oc=5
- Publisher: The Guardian
- Same event? **YES** (conf=1)
- Independent? **NO**
- Reputable enough? **YES**
- Extraction successful? **N/A**
- Rejection reason: `syndicated_family:guardian`
- Evidence: same_type:sport; shared_entities:Pakistan,England,Caribbean Pakistan; strong_multi_entity_identity; same_location:England Cricinfo Phones; distinctive_overlap:0.47; object_overlap:1.00

#### Candidate 2
- Title: PCB to investigate conduct and discipline of Pakistan players in England - Cricinfo
- URL: https://news.google.com/rss/articles/CBMiywFBVV95cUxOckN1cXJRQ2NfU09GSDRsZWhSNE5adk5Na0lQTTl3VTJ2TDdGa0FOQ25wZmJkZ0Fkd2xzTEs4Mi1ZLVZOMTlnTl94eWtLemRlcGVrYWNNTGR4YmNaYkVqTDhwZ0Q0ZTV1Z2FEVFIwLS0wb195ZEI1dlhUTmdrNHJ5cHI0Z2dRRHBSamRoM1UxZC1GSTNLOVhScDdVSTRiNF9MYU5KQmRqZ2JJUkk5clVwNElRV0pPbkdkY0p2M3dtbENodDNIdVpQSGZLTdIB3AFBVV95cUxOYVN0VjZSZGtVQzRPdXl5X0NuSXdwREI0UGw3ZEM2Q0dnLWFCZks3NVNJckE5bTdSdFF4dEpqM05aOWJ5emZhbVJzZm5iNXlKdm53MGdLN1FHUWczTkx6SmlGdHF2QVZXTWFQemdsc2V1bmQ3REpCLTcxQnhxb1Awd1VvVThOMWo5MUlmd2MtNUNlcjlsa1JYem5DRW5VVkUtRG9IdF96UXhuZ29sNmtNdXdib3VmV2JOY1Z4TnViRnlzQU1UOXpndm15ckY3Z1g1b3Jkay1uNk5tVGh3?oc=5
- Publisher: Cricinfo
- Same event? **YES** (conf=0.8)
- Independent? **YES**
- Reputable enough? **NO**
- Extraction successful? **N/A**
- Rejection reason: `tier_low:LOW`
- Evidence: same_type:sport; shared_entities:Pakistan,England,Caribbean Pakistan; strong_multi_entity_identity; same_location:England Cricinfo Phones; weak_distinctive_overlap:0.24

#### Candidate 3
- Title: Pakistan Cricket Board launch disciplinary inquiry into chaotic England tour - The New York Times
- URL: https://news.google.com/rss/articles/CBMipgFBVV95cUxNaUlfLUcxbEI2TG9CVko3d1cxUkZLcEYzRDdzOUNid2QyeWxnYkZSMHZnS3dwQnVIQXdodVVjczZycVFzbnBDd2YyR1c0YlBxOGNZVWRrTnVXMDVWbjdaTmJOVVVCaGJiVTdlQjlEUWl5UG5aaExTSzB1Y09scUg3eERBVzl3cER4U0JMSTF4aDRMMHBBZ2pTSlVLdEZSOEswOEdPRVp3?oc=5
- Publisher: The New York Times
- Same event? **YES** (conf=0.8)
- Independent? **YES**
- Reputable enough? **YES**
- Extraction successful? **NO**
- Rejection reason: `extraction:unwrap_failed`
- Evidence: same_type:sport; shared_entities:Pakistan,England,Pakistan Cricket Board; strong_multi_entity_identity; same_location:England Cricinfo Phones; weak_distinctive_overlap:0.26

#### Candidate 4
- Title: Pakistan cricket insider launches explosive attack on players’ professionalism, agenda-driven journalists and PCB - Yahoo Sports
- URL: https://news.google.com/rss/articles/CBMilwFBVV95cUxPZ05pT2N4cC1pbVhSRHF5ZXVmRlZpakFlTzk1eVNuSzFpdXgzSV9veWJZZnJ2ZzBOVWcyWkJYRXFZdzNzLTNZemRCcENycUw4VUlyQzRtMW1Bbi1GTXAtT1YxZExkclFodTZjal90MDl5emRkM1JVOFNpMzVNQlJEZ19pak1CTTJ1UmJYWFJOTE5jUjFQRjQw?oc=5
- Publisher: Yahoo Sports
- Same event? **YES** (conf=0.96)
- Independent? **YES**
- Reputable enough? **NO**
- Extraction successful? **N/A**
- Rejection reason: `tier_low:LOW`
- Evidence: same_type:sport; shared_entities:Pakistan,Caribbean Pakistan,Pakistan Cricket Board; strong_multi_entity_identity; same_result:launched; result_with_shared_entities; entity_outcome_alignment

#### Candidate 5
- Title: Pakistan cricket crisis deepens as investigation launched into ‘discipline and conduct’ during England tour - The Independent
- URL: https://news.google.com/rss/articles/CBMitgFBVV95cUxQWkxxbHlYZFVXT3o1Z3lhcVJIOWpCcFpKaXp2cWJMREV4c2VIdGpCSjN5dFJ6ZlVYSkx0M0VvdU5WLW9JR2lUaEVzcnVqRVpyY1hoci0wTVI0TDUwVWNxMmNPVm1yMzE5MGFwLXJuX0IxZVRpS3VNNFI2MWRWdFhEd2xVSkI4bFpYZzV1eVdvc2RLRmk5ZXNaMnNDMEtkcGhhNzFwdlp0dkxqZVAxaDNhajczazlnUQ?oc=5
- Publisher: The Independent
- Same event? **YES** (conf=1)
- Independent? **YES**
- Reputable enough? **YES**
- Extraction successful? **NO**
- Rejection reason: `extraction:unwrap_failed`
- Evidence: same_type:sport; shared_entities:Pakistan,England,Caribbean Pakistan; strong_multi_entity_identity; same_result:launched; result_with_shared_entities; same_location:England Cricinfo Phones; weak_distinctive_overlap:0.26; entity_outcome_alignment

### CONFIRMATION QUERY 7
Exact query: `"Pakistan" launched`

#### Candidate 1
- Title: Pakistan launch player conduct investigation during dysfunctional England tour
- URL: https://news.google.com/rss/articles/CBMisAFBVV95cUxQSFdKM1hlUXZWT2JETmNMSlZPdk1CUUZ0b2NOSWFwM2JiWlNlQ0MyMmZXYUgybmFxenViVEgxZmVzaUZPYnFmMFJBQkt1emc3Z3czN0J2OENrd1pYMVZyMFJvXzFqWXU4OU4xejRBSWVyd3c0ZzlvR2JPM1R4bHNYVjNsb0haM2pmb2hTendZX2tXWnBWakZvS1psTjNWTmhYVWZRZ0FUZHFyN2ZjUy00ZQ?oc=5
- Publisher: The Guardian
- Same event? **YES** (conf=1)
- Independent? **NO**
- Reputable enough? **YES**
- Extraction successful? **N/A**
- Rejection reason: `syndicated_family:guardian`
- Evidence: same_type:sport; shared_entities:Pakistan,England,Caribbean Pakistan; strong_multi_entity_identity; same_location:England Cricinfo Phones; distinctive_overlap:0.47; object_overlap:1.00

#### Candidate 2
- Title: Pakistan cricket crisis deepens as investigation launched into ‘discipline and conduct’ during England tour - The Independent
- URL: https://news.google.com/rss/articles/CBMitgFBVV95cUxQWkxxbHlYZFVXT3o1Z3lhcVJIOWpCcFpKaXp2cWJMREV4c2VIdGpCSjN5dFJ6ZlVYSkx0M0VvdU5WLW9JR2lUaEVzcnVqRVpyY1hoci0wTVI0TDUwVWNxMmNPVm1yMzE5MGFwLXJuX0IxZVRpS3VNNFI2MWRWdFhEd2xVSkI4bFpYZzV1eVdvc2RLRmk5ZXNaMnNDMEtkcGhhNzFwdlp0dkxqZVAxaDNhajczazlnUQ?oc=5
- Publisher: The Independent
- Same event? **YES** (conf=1)
- Independent? **YES**
- Reputable enough? **YES**
- Extraction successful? **NO**
- Rejection reason: `extraction:unwrap_failed`
- Evidence: same_type:sport; shared_entities:Pakistan,England,Caribbean Pakistan; strong_multi_entity_identity; same_result:launched; result_with_shared_entities; same_location:England Cricinfo Phones; weak_distinctive_overlap:0.26; entity_outcome_alignment

#### Candidate 3
- Title: Pakistan Cricket Board launch disciplinary inquiry into chaotic England tour - The New York Times
- URL: https://news.google.com/rss/articles/CBMipgFBVV95cUxNaUlfLUcxbEI2TG9CVko3d1cxUkZLcEYzRDdzOUNid2QyeWxnYkZSMHZnS3dwQnVIQXdodVVjczZycVFzbnBDd2YyR1c0YlBxOGNZVWRrTnVXMDVWbjdaTmJOVVVCaGJiVTdlQjlEUWl5UG5aaExTSzB1Y09scUg3eERBVzl3cER4U0JMSTF4aDRMMHBBZ2pTSlVLdEZSOEswOEdPRVp3?oc=5
- Publisher: The New York Times
- Same event? **YES** (conf=0.8)
- Independent? **YES**
- Reputable enough? **YES**
- Extraction successful? **NO**
- Rejection reason: `extraction:unwrap_failed`
- Evidence: same_type:sport; shared_entities:Pakistan,England,Pakistan Cricket Board; strong_multi_entity_identity; same_location:England Cricinfo Phones; weak_distinctive_overlap:0.26

#### Candidate 4
- Title: Pakistan launches US$ benchmark dual-tranche Eurobond across 5 and 10-year tenors - Zawya
- URL: https://news.google.com/rss/articles/CBMixwFBVV95cUxQT3BGdVg1eWZVTjM1Snd5bmI0OWRhRWl2WGo0UE9EdzZqd3doWHR4QkI1QklJVFlRMi04RUV5VXBia0cyZHJzZ004eDlNZnltM3EzSzFxc0NSZW9wSjk5amZFT1loYkZpMTdJOFh2X2hibE1tYXhWSnh4YVVlMU9xMHphcjl0WEI2ck15R0J6X3ZZQ2RTYXh1bW9oUnFDVm52MUp5QWREU09ldXp6a1BZT25KNFRDTVMyNHlhRmIyZHFwWlFLRzEw?oc=5
- Publisher: Zawya
- Same event? **YES** (conf=0.96)
- Independent? **YES**
- Reputable enough? **YES**
- Extraction successful? **NO**
- Rejection reason: `extraction:unwrap_failed`
- Evidence: same_type:sport; shared_entities:Pakistan,Caribbean Pakistan,Pakistan Cricket Board; strong_multi_entity_identity; same_result:launched; result_with_shared_entities; entity_outcome_alignment

#### Candidate 5
- Title: Pakistan launches dual-tranche Eurobond offering - Dawn
- URL: https://news.google.com/rss/articles/CBMiSEFVX3lxTE5rV0REb2dGaTNPbHd4Zk91N1l4eVJ1NlQwdEZTcEtjVm03YThYTE9jYkFSQnN0NEhIeGZKTzVZSFJZQkdRSUtactIBTkFVX3lxTFB2dVV5dWVhMnh5Wm9fSGVrSWpURFFNbGtRaFhYSVhMalRvOUp1VV9xa1Y3SkFVNElEN3BZMG5sMG5FTUFNcUlJRVNrQW9DZw?oc=5
- Publisher: Dawn
- Same event? **YES** (conf=0.96)
- Independent? **YES**
- Reputable enough? **NO**
- Extraction successful? **N/A**
- Rejection reason: `tier_low:LOW`
- Evidence: same_type:sport; shared_entities:Pakistan,Caribbean Pakistan,Pakistan Cricket Board; strong_multi_entity_identity; same_result:launched; result_with_shared_entities; entity_outcome_alignment

**DID A HUMAN-OBVIOUS VALID SECOND SOURCE EXIST?** **YES**
- Note: Same-event independent reputable result found but extraction failed: The New York Times — Pakistan Cricket Board launch disciplinary inquiry into chaotic Englan (extraction:unwrap_failed)
- **Classification: EXTRACTION_FAILURE**
- extraction:unwrap_failed

---

## Event 6: Tokyo Film Festival Adds New Initiatives, Kashiko Kawakita Award to Honor Women in Cinema

**Drop reason (pipeline):** SAME_EVENT_SECOND_REJECTED
**Seed publisher:** Hollywood Reporter (family: hollywoodreporter.com)
**Seed source:** https://www.hollywoodreporter.com/movies/movie-news/tokyo-film-festival-2026-new-initiatives-1236693260/

**Event spine:**
```json
{
  "eventType": "other",
  "primaryEntities": [
    "Tokyo Film Festival Adds",
    "New Initiatives",
    "Kashiko Kawakita Award",
    "Honor Women",
    "Cinema. Tokyo Film Festival",
    "Adds New Initiatives"
  ],
  "secondaryEntities": [
    "Cinema Tokyo Film Festival",
    "Cinema Paul Thomas Anderson",
    "Cameron Winter Concert Film",
    "Joins London Film Festival",
    "Lineup As Mubi Acquires",
    "World Rights The London"
  ],
  "action": null,
  "object": null,
  "location": "Cinema\nTokyo Film Festival",
  "jurisdiction": "Cinema\nTokyo Film Festival",
  "competitionOrInstitution": null,
  "eventDate": null,
  "resultOrStatus": null,
  "signature": "other|ent:tokyo film festival adds|ent2:new initiatives|loc:cinema\ntokyo film festival",
  "distinctiveTokens": [
    "tokyo",
    "film",
    "festival",
    "adds",
    "initiatives",
    "kashiko",
    "kawakita",
    "award",
    "honor",
    "women",
    "cinema"
  ]
}
```

### SEARCH QUERY 1
Exact query: `tokyo film 2026`

#### Candidate 1
- Title: Tokyo film festival adds new awards and Southeast Asia focus - Screen Daily
- URL: https://news.google.com/rss/articles/CBMirgFBVV95cUxOcEVudnpkWXhReVAybkhUa2M0NUc0RkExVGhxcXhMMTItd3hrZ0dseWZZMDFpNU5MV2REc0lwSEhGcFdTOFkySXRqRGtlcGpyR0l6MGJ4OVFHeFN3cmtSbHkyMEdIN3pNRjhHS3owVG91dHRNWFNiRkRBRnJxa2NlcW5NeUZKaC1ZUWNTY1lSWUhBekUxXzh4UXRfV3hCaHA1MTBscXZESTRDUjlILVE?oc=5
- Publisher: Screen Daily
- Same event? **NO** (conf=0.62)
- Independent? **YES**
- Reputable enough? **NO**
- Extraction successful? **N/A**
- Rejection reason: `tier_low:LOW`
- Evidence: same_type:other; shared_entities:Tokyo Film Festival Adds,Cinema. Tokyo Film Festival; strong_multi_entity_identity

#### Candidate 2
- Title: Tokyo Film Festival Adds New Initiatives, Kashiko Kawakita Award to Honor Women in Cinema - The Hollywood Reporter
- URL: https://news.google.com/rss/articles/CBMipwFBVV95cUxQX2F5WGdCZ0VSOWNPbFk0R0VEZHJQU2FWZm16bzRPZ0o1Y0ZNVkRoVkZwYVpZeXpaaTIwaEZTMzc5ZkExaWZJQzB4eXBMdExYUWdDMG9CalZtR0lQQk9lWmFVd0VGbEV5UVBHNUV0THYtdWdQYnVXYnN2Nzlpczcxcm11OS1LVkhMQ3dLZ1c4ZzBVbjNjNERiQnJsaUlldmlGRGZLS1lKbw?oc=5
- Publisher: The Hollywood Reporter
- Same event? **YES** (conf=0.94)
- Independent? **YES**
- Reputable enough? **YES**
- Extraction successful? **NO**
- Rejection reason: `extraction:unwrap_failed`
- Evidence: same_type:other; shared_entities:Tokyo Film Festival Adds,New Initiatives,Kashiko Kawakita Award; strong_multi_entity_identity; same_location:Cinema
Tokyo Film Festival; distinctive_overlap:0.85

#### Candidate 3
- Title: Tokyo Film Festival Adds New Competition, Award Honoring Women
- URL: https://news.google.com/rss/articles/CBMirAFBVV95cUxNaTc2aDFMNUViVmhtVXNEWFNOaGdYUFg5RVljTGJQYU00SGlyTGlIY2pobGYzM01YaFQtRTFwX0h5Mnh4aUNaY0hxVWhLU0RKdUtoV3hWQ3FWbEZYMEpqMnR2VmNySWt6MEZSOVVyZk10NmxfRlMxR2hsRXIwcTZOMHAtQzZxM1piTkJaM0l2bW1fUnhkNE5ISk5NaG9oRUZ6QnlBdW1PVTZTZ1NW?oc=5
- Publisher: Variety
- Same event? **NO** (conf=0.6)
- Independent? **YES**
- Reputable enough? **YES**
- Extraction successful? **NO**
- Rejection reason: `extraction:unwrap_failed`
- Evidence: same_type:other; shared_entity:Tokyo Film Festival Adds; strong_single_entity; distinctive_overlap:0.46

#### Candidate 4
- Title: Tokyo Film Festival Launches Nippon Cinema Now & Kashiko Kawakita Awards; Relaunches Crosscut Asia Section - Deadline
- URL: https://news.google.com/rss/articles/CBMilgFBVV95cUxPTnJxVTktME1qdmZHLUcxNU54aTVWckp4OXFZUE16UzZZTnFsdjJMcnBYbXRuN05HTFdpMnhrbUltbUhvWndIX2Y1RFVyYVN5alZLM3lGSHJfcHZXSExWYnE2NjdNTUUwTlpsTDVaZEoxX1BQb3RxRW5SOF83cExydFNUN19MZUtwc0lkX2x1eDRZUl9nX0E?oc=5
- Publisher: Deadline
- Same event? **NO** (conf=0.46)
- Independent? **YES**
- Reputable enough? **YES**
- Extraction successful? **NO**
- Rejection reason: `extraction:unwrap_failed`
- Evidence: same_type:other; shared_entity:Kashiko Kawakita Award; strong_single_entity; weak_distinctive_overlap:0.32

#### Candidate 5
- Title: ‘Godzilla’ sequel in the spotlight at this year’s Tokyo International Film Festival - The Japan Times
- URL: https://news.google.com/rss/articles/CBMirgFBVV95cUxPbUFUUEZkbDhIMjNybTlLWkZhT1Ria3RNZUhjNFMtZ0xVSmVRYVJQTXRHRWE1WXBLaXJGcXQ3UkFiZDhlWWo4eTJUcVJuYkp5ZTg5T09CSTA2N19YSkRXU0NIY01HRjZoUE1JaFJsTUk4SVdDV0htTDFoRm4xckhHVkJIcG5wU3JKREtfZ3VIa0dEeVBjWU5ad0kyRWtkdVZDSm5YeURMaXdCMWZfaWc?oc=5
- Publisher: The Japan Times
- Same event? **NO** (conf=0)
- Independent? **YES**
- Reputable enough? **NO**
- Extraction successful? **N/A**
- Rejection reason: `tier_low:LOW`
- Evidence: same_type:other

### SEARCH QUERY 2
Exact query: `tokyo film official`

#### Candidate 1
- Title: Tokyo Film Festival Launches Nippon Cinema Now & Kashiko Kawakita Awards; Relaunches Crosscut Asia Section - Deadline
- URL: https://news.google.com/rss/articles/CBMilgFBVV95cUxPTnJxVTktME1qdmZHLUcxNU54aTVWckp4OXFZUE16UzZZTnFsdjJMcnBYbXRuN05HTFdpMnhrbUltbUhvWndIX2Y1RFVyYVN5alZLM3lGSHJfcHZXSExWYnE2NjdNTUUwTlpsTDVaZEoxX1BQb3RxRW5SOF83cExydFNUN19MZUtwc0lkX2x1eDRZUl9nX0E?oc=5
- Publisher: Deadline
- Same event? **NO** (conf=0.46)
- Independent? **YES**
- Reputable enough? **YES**
- Extraction successful? **NO**
- Rejection reason: `extraction:unwrap_failed`
- Evidence: same_type:other; shared_entity:Kashiko Kawakita Award; strong_single_entity; weak_distinctive_overlap:0.32

#### Candidate 2
- Title: Tokyo Anime Award Festival Comes Ends after 13-Year History - Crunchyroll
- URL: https://news.google.com/rss/articles/CBMihwFBVV95cUxPbDBuSUFHbVhDSklHam1TUWEzU1pQZjJ0aWJ4aEVOR1BQTWs0OHN1ZHpucVFnOXl3SUlUWjY3RS1lS0NIS1M5U0NuemQyWWhqc0IzdmQ2OFNJVGNHZVZIbGF3VkppQkRObUxjanlxZkpXbFdpM0NDVktJRkw3bEhkQmJ4YnpNclE?oc=5
- Publisher: Crunchyroll
- Same event? **NO** (conf=0)
- Independent? **YES**
- Reputable enough? **NO**
- Extraction successful? **N/A**
- Rejection reason: `tier_low:LOW`
- Evidence: same_type:other

#### Candidate 3
- Title: Movistar Plus Sets October Premiere for Crime Drama "El Castillo" - Señal News - Senal News
- URL: https://news.google.com/rss/articles/CBMinAFBVV95cUxOb040UWtkV0RVY2RyaUo5Ui03MWJ4T0poYjBwdmx5RW1CTHVVM212Tjc4SWxVT3NENXlOMFlsakdJM2tiaEJKNUZndlh0M0RiZEgweGZ0UGtweHBhNG5teVlqMzBuUUNwMHVWVlJGR0FhQmFQNFFFazRtUTZHVktRemNjZjRQX0RZQXJnVzl6LXV5VDRQczFNam5QZkLSAaIBQVVfeXFMUEN4Z0lVb29kcGtLM3pXMnZJRVhqNDBVSG5wb1ZlS05QV3BPdDlTR2J5Z010TW5oVmRNYy1kWmhPUGtrdVV1VWZGbzJadkVMc0RZYWkzbnFVUTNXbEdfNDE4ZE5TdmY5bEotbnJzQVBlaFNkc3hmdU1oNDR2LTZaRUhVX3pUZVFZSWFqS25oS2xKbEhGSVN5X0luMGVkODVadTlR?oc=5
- Publisher: Senal News
- Same event? **NO** (conf=0)
- Independent? **YES**
- Reputable enough? **NO**
- Extraction successful? **N/A**
- Rejection reason: `tier_low:LOW`
- Evidence: same_type:other

#### Candidate 4
- Title: 39th Tokyo International Film Festival Launches 3 New Initiatives - Asian Movie Pulse
- URL: https://news.google.com/rss/articles/CBMitgFBVV95cUxNQ3JSUnZYT09UckdiQ1B0bWtGaXJmMTZkU1VKWVlnZWZ1U25hQ1dmaXZGZ01KVDMzMU15Q1pRcW1XWWhXem1Scmt6d3BPa1c2dUxUNnBCRXJxbHpqRElldGtEcUVEaDFpU1NjaEF3dGtWYXBKWWotcFk3SkljSk16dW14ZzFuaFZHMVE2bGJJdWdiczljcHFjclBTQ2xrUUx5QThkZzZmeDBEQXNfZV9iSWFyQm4wdw?oc=5
- Publisher: Asian Movie Pulse
- Same event? **NO** (conf=0.7)
- Independent? **YES**
- Reputable enough? **NO**
- Extraction successful? **N/A**
- Rejection reason: `tier_low:LOW`
- Evidence: same_type:other; shared_entities:New Initiatives,Adds New Initiatives; strong_multi_entity_identity; weak_distinctive_overlap:0.25

#### Candidate 5
- Title: The Best Japanese Horror Movie of All Time Is Officially Getting a Remake - Collider
- URL: https://news.google.com/rss/articles/CBMiZkFVX3lxTE9wQ2NEWVdYN1lyS0trMG9ZSGMtdFFrUERQcVBienh5eHcxVjNScVpJeTBmT3U1anRoSDR3ZGU1UDlPbUFjZHFtTW01OWlzcERFZ3Q5SDhablBlQ2lfTGpTMkFvYWpDdw?oc=5
- Publisher: Collider
- Same event? **NO** (conf=0)
- Independent? **YES**
- Reputable enough? **NO**
- Extraction successful? **N/A**
- Rejection reason: `tier_low:LOW`
- Evidence: same_type:other

### SEARCH QUERY 3
Exact query: `tokyo film festival adds`

#### Candidate 1
- Title: Tokyo film festival adds new awards and Southeast Asia focus - Screen Daily
- URL: https://news.google.com/rss/articles/CBMirgFBVV95cUxOcEVudnpkWXhReVAybkhUa2M0NUc0RkExVGhxcXhMMTItd3hrZ0dseWZZMDFpNU5MV2REc0lwSEhGcFdTOFkySXRqRGtlcGpyR0l6MGJ4OVFHeFN3cmtSbHkyMEdIN3pNRjhHS3owVG91dHRNWFNiRkRBRnJxa2NlcW5NeUZKaC1ZUWNTY1lSWUhBekUxXzh4UXRfV3hCaHA1MTBscXZESTRDUjlILVE?oc=5
- Publisher: Screen Daily
- Same event? **NO** (conf=0.62)
- Independent? **YES**
- Reputable enough? **NO**
- Extraction successful? **N/A**
- Rejection reason: `tier_low:LOW`
- Evidence: same_type:other; shared_entities:Tokyo Film Festival Adds,Cinema. Tokyo Film Festival; strong_multi_entity_identity

#### Candidate 2
- Title: Tokyo Film Festival Adds New Competition, Award Honoring Women
- URL: https://news.google.com/rss/articles/CBMirAFBVV95cUxNaTc2aDFMNUViVmhtVXNEWFNOaGdYUFg5RVljTGJQYU00SGlyTGlIY2pobGYzM01YaFQtRTFwX0h5Mnh4aUNaY0hxVWhLU0RKdUtoV3hWQ3FWbEZYMEpqMnR2VmNySWt6MEZSOVVyZk10NmxfRlMxR2hsRXIwcTZOMHAtQzZxM1piTkJaM0l2bW1fUnhkNE5ISk5NaG9oRUZ6QnlBdW1PVTZTZ1NW?oc=5
- Publisher: Variety
- Same event? **NO** (conf=0.6)
- Independent? **YES**
- Reputable enough? **YES**
- Extraction successful? **NO**
- Rejection reason: `extraction:unwrap_failed`
- Evidence: same_type:other; shared_entity:Tokyo Film Festival Adds; strong_single_entity; distinctive_overlap:0.46

#### Candidate 3
- Title: Tokyo Film Festival Adds New Initiatives, Kashiko Kawakita Award to Honor Women in Cinema - The Hollywood Reporter
- URL: https://news.google.com/rss/articles/CBMipwFBVV95cUxQX2F5WGdCZ0VSOWNPbFk0R0VEZHJQU2FWZm16bzRPZ0o1Y0ZNVkRoVkZwYVpZeXpaaTIwaEZTMzc5ZkExaWZJQzB4eXBMdExYUWdDMG9CalZtR0lQQk9lWmFVd0VGbEV5UVBHNUV0THYtdWdQYnVXYnN2Nzlpczcxcm11OS1LVkhMQ3dLZ1c4ZzBVbjNjNERiQnJsaUlldmlGRGZLS1lKbw?oc=5
- Publisher: The Hollywood Reporter
- Same event? **YES** (conf=0.94)
- Independent? **YES**
- Reputable enough? **YES**
- Extraction successful? **NO**
- Rejection reason: `extraction:unwrap_failed`
- Evidence: same_type:other; shared_entities:Tokyo Film Festival Adds,New Initiatives,Kashiko Kawakita Award; strong_multi_entity_identity; same_location:Cinema
Tokyo Film Festival; distinctive_overlap:0.85

#### Candidate 4
- Title: Tokyo film festival adds new awards and Southeast Asia focus - IMDb
- URL: https://news.google.com/rss/articles/CBMiZkFVX3lxTE9LSFpyd2dMT2c2MmdmYWRITmd3U1REcnVOZ0dMUm5RNG1KRlBxSE9RNndTbXd2U2UyTzN3QkRzWDcweGgzRGhtNThzWFY0RHdhSWUyNTBsWm0yaU1Xa1VSbnV4QkN4Zw?oc=5
- Publisher: IMDb
- Same event? **NO** (conf=0.62)
- Independent? **YES**
- Reputable enough? **NO**
- Extraction successful? **N/A**
- Rejection reason: `tier_low:LOW`
- Evidence: same_type:other; shared_entities:Tokyo Film Festival Adds,Cinema. Tokyo Film Festival; strong_multi_entity_identity

#### Candidate 5
- Title: Tokyo Film Festival Adds New Initiatives, Kashiko Kawakita Award to Honor Women in Cinema - IMDb
- URL: https://news.google.com/rss/articles/CBMiZkFVX3lxTE1CdWhWcE5DVjJTcHd3MU5PcWkxOWdKVlA2UXlNUEkxTzZKb2kzMnVVRkdUZTNLSkU2MlhIQXdUd2RKcVYtaEFrd2dRajM0LTVDTUdqVGlCWjhGQlRHbTBDYnRCMFctUQ?oc=5
- Publisher: IMDb
- Same event? **YES** (conf=0.94)
- Independent? **YES**
- Reputable enough? **NO**
- Extraction successful? **N/A**
- Rejection reason: `tier_low:LOW`
- Evidence: same_type:other; shared_entities:Tokyo Film Festival Adds,New Initiatives,Kashiko Kawakita Award; strong_multi_entity_identity; same_location:Cinema
Tokyo Film Festival; distinctive_overlap:0.92

### SEARCH QUERY 4
Exact query: `tokyo film site:reuters.com OR site:apnews.com OR site:bbc.co.uk OR site:cbc.ca OR site:abc.net.au`

#### Candidate 1
- Title: Japanese sushi chain ends Chiikawa rollout after staff caught selling freebies online
- URL: https://news.google.com/rss/articles/CBMi1gFBVV95cUxNMWJ6SGNkc0UwRldvX00xMG9EOWRTN1BOd2Ntc25pRWh2a3JRVjRvenFPWUJkdWRnUzNId3J5NXBtYjh4VGdTT1lSZEQ0QzFNaWxRdm9ZZUJCX2FndUpWOW01QWdoZ2hvMVltT21TVWlIb1lVTjRsNzBzSXpmbGtZdFJ2ZkppVDk0bnFlQk54V3hlenEwN1ZfZ1AxbFJvSTFGdXQ3VFNkVklfWlpfeERyR1M5STEzZTFqWVRwQThlSUxHaDZrVmszZzZhWDljRGRSX0tpSTd3?oc=5
- Publisher: Reuters
- Same event? **NO** (conf=0)
- Independent? **YES**
- Reputable enough? **YES**
- Extraction successful? **NO**
- Rejection reason: `extraction:unwrap_failed`
- Evidence: same_type:other
- Conflicts: no_shared_principal_entity; low_distinctive_overlap

#### Candidate 2
- Title: Oasis: Don't Look Back In Anger review
- URL: https://news.google.com/rss/articles/CBMiXEFVX3lxTE5IV3QtSXJlaGZVWERGbGs4amg2M0s3aHJab3dhNGNwQk1ick90N08yRjBsejM1blJlRXVDYno0dEYtbzFXOFdiV3UtZkw0VFRWRmVNVFZ2TndNaVVV?oc=5
- Publisher: BBC
- Same event? **NO** (conf=0)
- Independent? **YES**
- Reputable enough? **YES**
- Extraction successful? **NO**
- Rejection reason: `extraction:unwrap_failed`
- Evidence: same_type:other
- Conflicts: no_shared_principal_entity; low_distinctive_overlap

#### Candidate 3
- Title: Takaichi's reflationist aide projects Bank of Japan rate hike in September
- URL: https://news.google.com/rss/articles/CBMivwFBVV95cUxQV0ptVDM1RGtFSlctTFdkV2pzWjNRM0pPT3lyUlBSSFpkTm5ZTEk4UEF3ZFNkQ2ZmUHI1SS1tMThnM3h2LVF3SXJfY3VZeDc4WDd1WEdBbzZVOTduZzVxUk1tcmE5TV9mVnpoZjVlLU9xc1B3SjAtZWg5SmFaNEVBaGFOcDlVaV9jVFRLalNDSml2cDFOU0EyTlppOHZ5Rm5DUTBQZU92SmdILWpMcVlVYW1ETkh3N3dMTmN1SWtTcw?oc=5
- Publisher: Reuters
- Same event? **NO** (conf=0)
- Independent? **YES**
- Reputable enough? **YES**
- Extraction successful? **NO**
- Rejection reason: `extraction:unwrap_failed`
- Evidence: same_type:other
- Conflicts: no_shared_principal_entity; low_distinctive_overlap

#### Candidate 4
- Title: Watch BBC One live - BBC iPlayer
- URL: https://news.google.com/rss/articles/CBMiU0FVX3lxTE00M0I4T2VrUWZWQ2MzSUk0U0FqeURram5PUWhDbUNBb3NqRTYyLU5vUnloQzJIOU1abGE1LXJUTzQ3OEstRDBQR0VzTnhQTHFkWU1z?oc=5
- Publisher: BBC
- Same event? **NO** (conf=0)
- Independent? **YES**
- Reputable enough? **YES**
- Extraction successful? **NO**
- Rejection reason: `extraction:unwrap_failed`
- Evidence: same_type:other
- Conflicts: no_shared_principal_entity; low_distinctive_overlap

#### Candidate 5
- Title: Bond yields fall, stocks rally as Fed's Waller comments curb rate hike bets
- URL: https://news.google.com/rss/articles/CBMigwFBVV95cUxQZHUxMWV6alo1MWFYM191bnlDTlhjTlc0Y2t0UjE4TndrZW9PczcxTmg5a1M0ZWk5M2Fqb0RvVlNIQWFuNG1nb3BtbjhhM2NmbkhDVENZTF9qYU53UDBWR3ROTl9XSlFDVGNLUF9sN29rSlhZc0xfSGZKcWlFanB4b2R1bw?oc=5
- Publisher: Reuters
- Same event? **NO** (conf=0)
- Independent? **YES**
- Reputable enough? **YES**
- Extraction successful? **NO**
- Rejection reason: `extraction:unwrap_failed`
- Evidence: same_type:other
- Conflicts: no_shared_principal_entity; low_distinctive_overlap

### CONFIRMATION QUERY 5
Exact query: `"Tokyo Film Festival Adds" "New Initiatives"`

#### Candidate 1
- Title: Tokyo film festival adds new awards and Southeast Asia focus - Screen Daily
- URL: https://news.google.com/rss/articles/CBMirgFBVV95cUxOcEVudnpkWXhReVAybkhUa2M0NUc0RkExVGhxcXhMMTItd3hrZ0dseWZZMDFpNU5MV2REc0lwSEhGcFdTOFkySXRqRGtlcGpyR0l6MGJ4OVFHeFN3cmtSbHkyMEdIN3pNRjhHS3owVG91dHRNWFNiRkRBRnJxa2NlcW5NeUZKaC1ZUWNTY1lSWUhBekUxXzh4UXRfV3hCaHA1MTBscXZESTRDUjlILVE?oc=5
- Publisher: Screen Daily
- Same event? **NO** (conf=0.62)
- Independent? **YES**
- Reputable enough? **NO**
- Extraction successful? **N/A**
- Rejection reason: `tier_low:LOW`
- Evidence: same_type:other; shared_entities:Tokyo Film Festival Adds,Cinema. Tokyo Film Festival; strong_multi_entity_identity

#### Candidate 2
- Title: Tokyo Film Festival Adds New Initiatives, Kashiko Kawakita Award to Honor Women in Cinema - The Hollywood Reporter
- URL: https://news.google.com/rss/articles/CBMipwFBVV95cUxQX2F5WGdCZ0VSOWNPbFk0R0VEZHJQU2FWZm16bzRPZ0o1Y0ZNVkRoVkZwYVpZeXpaaTIwaEZTMzc5ZkExaWZJQzB4eXBMdExYUWdDMG9CalZtR0lQQk9lWmFVd0VGbEV5UVBHNUV0THYtdWdQYnVXYnN2Nzlpczcxcm11OS1LVkhMQ3dLZ1c4ZzBVbjNjNERiQnJsaUlldmlGRGZLS1lKbw?oc=5
- Publisher: The Hollywood Reporter
- Same event? **YES** (conf=0.94)
- Independent? **YES**
- Reputable enough? **YES**
- Extraction successful? **NO**
- Rejection reason: `extraction:unwrap_failed`
- Evidence: same_type:other; shared_entities:Tokyo Film Festival Adds,New Initiatives,Kashiko Kawakita Award; strong_multi_entity_identity; same_location:Cinema
Tokyo Film Festival; distinctive_overlap:0.85

#### Candidate 3
- Title: Tokyo Film Festival Adds New Initiatives, Kashiko Kawakita Award to Honor Women in Cinema - IMDb
- URL: https://news.google.com/rss/articles/CBMiZkFVX3lxTE1CdWhWcE5DVjJTcHd3MU5PcWkxOWdKVlA2UXlNUEkxTzZKb2kzMnVVRkdUZTNLSkU2MlhIQXdUd2RKcVYtaEFrd2dRajM0LTVDTUdqVGlCWjhGQlRHbTBDYnRCMFctUQ?oc=5
- Publisher: IMDb
- Same event? **YES** (conf=0.94)
- Independent? **YES**
- Reputable enough? **NO**
- Extraction successful? **N/A**
- Rejection reason: `tier_low:LOW`
- Evidence: same_type:other; shared_entities:Tokyo Film Festival Adds,New Initiatives,Kashiko Kawakita Award; strong_multi_entity_identity; same_location:Cinema
Tokyo Film Festival; distinctive_overlap:0.92

#### Candidate 4
- Title: Tokyo film festival adds new awards and Southeast Asia focus - IMDb
- URL: https://news.google.com/rss/articles/CBMiZkFVX3lxTE9LSFpyd2dMT2c2MmdmYWRITmd3U1REcnVOZ0dMUm5RNG1KRlBxSE9RNndTbXd2U2UyTzN3QkRzWDcweGgzRGhtNThzWFY0RHdhSWUyNTBsWm0yaU1Xa1VSbnV4QkN4Zw?oc=5
- Publisher: IMDb
- Same event? **NO** (conf=0.62)
- Independent? **YES**
- Reputable enough? **NO**
- Extraction successful? **N/A**
- Rejection reason: `tier_low:LOW`
- Evidence: same_type:other; shared_entities:Tokyo Film Festival Adds,Cinema. Tokyo Film Festival; strong_multi_entity_identity

#### Candidate 5
- Title: How a Sweet, Horny Hockey Show Rewrote the Rules of Independent TV - The Hollywood Reporter
- URL: https://news.google.com/rss/articles/CBMirAFBVV95cUxNWmNCWEZkbkNkMDE1YXZET1ZveFJmeTQzTU5IbFB5UHFDZjdNaDI5eFJoR2JCVVRGeU43TGVNYm95SzBmanVoaVJNS2hhTXljREJpcUdicXdJR2l4dlY2eW1kLTFvMHhQY2JKYVJMM2t3OWhSY2ZzWnBzN2xlQlhzd196QWJPMmcwVHpoNEI3YS1Eem45QXFwSmdsdVdHajJmZUE2azVDYnNJaEZK?oc=5
- Publisher: The Hollywood Reporter
- Same event? **NO** (conf=0)
- Independent? **YES**
- Reputable enough? **YES**
- Extraction successful? **NO**
- Rejection reason: `extraction:unwrap_failed`
- Evidence: same_type:other
- Conflicts: no_shared_principal_entity; low_distinctive_overlap

### CONFIRMATION QUERY 6
Exact query: `"Tokyo Film Festival Adds" tokyo festival initiatives`

#### Candidate 1
- Title: Tokyo film festival adds new awards and Southeast Asia focus - Screen Daily
- URL: https://news.google.com/rss/articles/CBMirgFBVV95cUxOcEVudnpkWXhReVAybkhUa2M0NUc0RkExVGhxcXhMMTItd3hrZ0dseWZZMDFpNU5MV2REc0lwSEhGcFdTOFkySXRqRGtlcGpyR0l6MGJ4OVFHeFN3cmtSbHkyMEdIN3pNRjhHS3owVG91dHRNWFNiRkRBRnJxa2NlcW5NeUZKaC1ZUWNTY1lSWUhBekUxXzh4UXRfV3hCaHA1MTBscXZESTRDUjlILVE?oc=5
- Publisher: Screen Daily
- Same event? **NO** (conf=0.62)
- Independent? **YES**
- Reputable enough? **NO**
- Extraction successful? **N/A**
- Rejection reason: `tier_low:LOW`
- Evidence: same_type:other; shared_entities:Tokyo Film Festival Adds,Cinema. Tokyo Film Festival; strong_multi_entity_identity

#### Candidate 2
- Title: Tokyo Film Festival Adds New Initiatives, Kashiko Kawakita Award to Honor Women in Cinema - The Hollywood Reporter
- URL: https://news.google.com/rss/articles/CBMipwFBVV95cUxQX2F5WGdCZ0VSOWNPbFk0R0VEZHJQU2FWZm16bzRPZ0o1Y0ZNVkRoVkZwYVpZeXpaaTIwaEZTMzc5ZkExaWZJQzB4eXBMdExYUWdDMG9CalZtR0lQQk9lWmFVd0VGbEV5UVBHNUV0THYtdWdQYnVXYnN2Nzlpczcxcm11OS1LVkhMQ3dLZ1c4ZzBVbjNjNERiQnJsaUlldmlGRGZLS1lKbw?oc=5
- Publisher: The Hollywood Reporter
- Same event? **YES** (conf=0.94)
- Independent? **YES**
- Reputable enough? **YES**
- Extraction successful? **NO**
- Rejection reason: `extraction:unwrap_failed`
- Evidence: same_type:other; shared_entities:Tokyo Film Festival Adds,New Initiatives,Kashiko Kawakita Award; strong_multi_entity_identity; same_location:Cinema
Tokyo Film Festival; distinctive_overlap:0.85

#### Candidate 3
- Title: Tokyo Film Festival Adds New Initiatives, Kashiko Kawakita Award to Honor Women in Cinema - IMDb
- URL: https://news.google.com/rss/articles/CBMiZkFVX3lxTE1CdWhWcE5DVjJTcHd3MU5PcWkxOWdKVlA2UXlNUEkxTzZKb2kzMnVVRkdUZTNLSkU2MlhIQXdUd2RKcVYtaEFrd2dRajM0LTVDTUdqVGlCWjhGQlRHbTBDYnRCMFctUQ?oc=5
- Publisher: IMDb
- Same event? **YES** (conf=0.94)
- Independent? **YES**
- Reputable enough? **NO**
- Extraction successful? **N/A**
- Rejection reason: `tier_low:LOW`
- Evidence: same_type:other; shared_entities:Tokyo Film Festival Adds,New Initiatives,Kashiko Kawakita Award; strong_multi_entity_identity; same_location:Cinema
Tokyo Film Festival; distinctive_overlap:0.92

#### Candidate 4
- Title: Tokyo Film Festival Adds New Competition, Award Honoring Women
- URL: https://news.google.com/rss/articles/CBMirAFBVV95cUxNaTc2aDFMNUViVmhtVXNEWFNOaGdYUFg5RVljTGJQYU00SGlyTGlIY2pobGYzM01YaFQtRTFwX0h5Mnh4aUNaY0hxVWhLU0RKdUtoV3hWQ3FWbEZYMEpqMnR2VmNySWt6MEZSOVVyZk10NmxfRlMxR2hsRXIwcTZOMHAtQzZxM1piTkJaM0l2bW1fUnhkNE5ISk5NaG9oRUZ6QnlBdW1PVTZTZ1NW?oc=5
- Publisher: Variety
- Same event? **NO** (conf=0.6)
- Independent? **YES**
- Reputable enough? **YES**
- Extraction successful? **NO**
- Rejection reason: `extraction:unwrap_failed`
- Evidence: same_type:other; shared_entity:Tokyo Film Festival Adds; strong_single_entity; distinctive_overlap:0.46

#### Candidate 5
- Title: Tokyo film festival adds new awards and Southeast Asia focus - IMDb
- URL: https://news.google.com/rss/articles/CBMiZkFVX3lxTE9LSFpyd2dMT2c2MmdmYWRITmd3U1REcnVOZ0dMUm5RNG1KRlBxSE9RNndTbXd2U2UyTzN3QkRzWDcweGgzRGhtNThzWFY0RHdhSWUyNTBsWm0yaU1Xa1VSbnV4QkN4Zw?oc=5
- Publisher: IMDb
- Same event? **NO** (conf=0.62)
- Independent? **YES**
- Reputable enough? **NO**
- Extraction successful? **N/A**
- Rejection reason: `tier_low:LOW`
- Evidence: same_type:other; shared_entities:Tokyo Film Festival Adds,Cinema. Tokyo Film Festival; strong_multi_entity_identity

### CONFIRMATION QUERY 7
Exact query: `Tokyo Film Festival Adds site:reuters.com OR site:apnews.com OR site:bbc.co.uk OR site:theguardian.com OR site:abc.net.au OR site:cbc.ca OR site:npr.org`

#### Candidate 1
- Title: Radiohead announce 2027 tour with shows in Australia and Japan
- URL: https://news.google.com/rss/articles/CBMirAFBVV95cUxPcDFLejBvWExER3lRdjZ0cmxlYnlSOWFjZldZNjhhSERsN2NDcC1Fa0s3X2pvU0ZMUW1BSTNsSUtXUTRDc2ZfOTExbnY5THdKeTUyS0Q5OGZ1b3hBclBsSkxkTmNpR3dwNk81eVdxYThxbjl6RktiSTJva1h2TVVNVHpvT0VBYWtzXzZWWUh1c3hlU2lyMzZveW4tNG52OEIzYS1UT2pNbDNaQV9m?oc=5
- Publisher: The Guardian
- Same event? **NO** (conf=0)
- Independent? **YES**
- Reputable enough? **YES**
- Extraction successful? **NO**
- Rejection reason: `extraction:unwrap_failed`
- Evidence: same_type:other
- Conflicts: no_shared_principal_entity; low_distinctive_overlap

#### Candidate 2
- Title: Bond yields fall, stocks rally as Fed's Waller comments curb rate hike bets
- URL: https://news.google.com/rss/articles/CBMigwFBVV95cUxQZHUxMWV6alo1MWFYM191bnlDTlhjTlc0Y2t0UjE4TndrZW9PczcxTmg5a1M0ZWk5M2Fqb0RvVlNIQWFuNG1nb3BtbjhhM2NmbkhDVENZTF9qYU53UDBWR3ROTl9XSlFDVGNLUF9sN29rSlhZc0xfSGZKcWlFanB4b2R1bw?oc=5
- Publisher: Reuters
- Same event? **NO** (conf=0)
- Independent? **YES**
- Reputable enough? **YES**
- Extraction successful? **NO**
- Rejection reason: `extraction:unwrap_failed`
- Evidence: same_type:other
- Conflicts: no_shared_principal_entity; low_distinctive_overlap

#### Candidate 3
- Title: Oasis: Don't Look Back In Anger review
- URL: https://news.google.com/rss/articles/CBMiXEFVX3lxTE5IV3QtSXJlaGZVWERGbGs4amg2M0s3aHJab3dhNGNwQk1ick90N08yRjBsejM1blJlRXVDYno0dEYtbzFXOFdiV3UtZkw0VFRWRmVNVFZ2TndNaVVV?oc=5
- Publisher: BBC
- Same event? **NO** (conf=0)
- Independent? **YES**
- Reputable enough? **YES**
- Extraction successful? **NO**
- Rejection reason: `extraction:unwrap_failed`
- Evidence: same_type:other
- Conflicts: no_shared_principal_entity; low_distinctive_overlap

#### Candidate 4
- Title: Visa pour l’image: Perpignan festival of photojournalism 2026 – in pictures
- URL: https://news.google.com/rss/articles/CBMiwwFBVV95cUxQX3Q5elNudVNoQ01LT1c0YXpEZ1VtQ0JWY0RDUk5PWEZFbU8zaW1TTFJOMDk2Z1pTcDJBdE56U2lUMkplcE5FSjBhQ1VLdXFFNFYxRlFZYlhCWXRIX0l1Q1V5bmlYOU1lWWN2UXFUQzVBVHBKYXlpTEw5REJnM2NrSDdLb1JENGM4MnVWYkNwUzB2b0hjNGdDdS1aTWstZVJvWWI5aW5RODY2LUVpVXJFR2JWNjJlRmgxaUhJM3hnakw4Wjg?oc=5
- Publisher: The Guardian
- Same event? **NO** (conf=0)
- Independent? **YES**
- Reputable enough? **YES**
- Extraction successful? **NO**
- Rejection reason: `extraction:unwrap_failed`
- Evidence: same_type:other
- Conflicts: no_shared_principal_entity; low_distinctive_overlap

#### Candidate 5
- Title: Former French Prime Minister Edouard Balladur, technocrat who feuded with Chirac, dies at 97
- URL: https://news.google.com/rss/articles/CBMizwFBVV95cUxQSlBDUjBYamZ1ZUVQNDNfTkIzMGI5OENLLXg1OFU1UG55SDV1NHBodGZSODVjUVVsYmZYdDc3U3dRRlFUQ2t2cy13YWpUX2VwajdrbU1KdnVpSzQ0Yi12dGdWbUszME5DYlR3SFEtVThmak9HeHE2a1NKWFZXenFyTmFrY1hVQ29XWXFsMWJmYjVQblMtRDFEcHpsR1pTTWRtai01cTB4NDVhWWlqOFNLYWtzT0ZZZ3l6NkdYZzcxV0VWRWw1enhNRDcxOS02R1E?oc=5
- Publisher: Reuters
- Same event? **NO** (conf=0)
- Independent? **YES**
- Reputable enough? **YES**
- Extraction successful? **NO**
- Rejection reason: `extraction:unwrap_failed`
- Evidence: same_type:other
- Conflicts: no_shared_principal_entity; low_distinctive_overlap

**DID A HUMAN-OBVIOUS VALID SECOND SOURCE EXIST?** **YES**
- Note: Same-event independent reputable result found but extraction failed: The Hollywood Reporter — Tokyo Film Festival Adds New Initiatives, Kashiko Kawakita Award to Ho (extraction:unwrap_failed)
- **Classification: EXTRACTION_FAILURE**
- extraction:unwrap_failed

---

## Event 7: Trump’s Trade War Is Shaping the Fight for Congress

**Drop reason (pipeline):** NO_SECOND_CANDIDATE_REACHED_MERGE
**Seed publisher:** Carl Hulse (family: nyt)
**Seed source:** https://www.nytimes.com/2026/09/07/us/trump

**Event spine:**
```json
{
  "eventType": "election",
  "primaryEntities": [
    "Trump",
    "Trade War Is Shaping",
    "Fight",
    "Congress. Trump",
    "Congress Trump",
    "Congress In Colorado"
  ],
  "secondaryEntities": [
    "House",
    "Canada"
  ],
  "action": "voter",
  "object": null,
  "location": "Canada",
  "jurisdiction": "Canada",
  "competitionOrInstitution": "congress",
  "eventDate": null,
  "resultOrStatus": null,
  "signature": "election|comp:congress|ent:trump|ent2:trade war is shaping|act:voter|loc:canada",
  "distinctiveTokens": [
    "trump",
    "trade",
    "shaping",
    "fight",
    "congress",
    "colorado",
    "canada"
  ]
}
```

### SEARCH QUERY 1
Exact query: `trump trade 2026`

#### Candidate 1
- Title: Why Trump's trade war with Canada is poised to drag past the midterms - Politico
- URL: https://news.google.com/rss/articles/CBMiugFBVV95cUxOSDhBWHRnaTE1N29jMXRxQkFBWWVRSEtnLUZXT0pXNUNOMnBOdkp0WkltNGd0QTQ4NzhYMTJoMHlabHZWdGlaWHZMRm9jVEpZbWxabkFTaEhnRHI1RkxsQzNqX3hMN2ExTGFKOEZYdzZlZXpyblI4NEYzWFZRcGV5RU1DdEJSS1ktRXhDUmYydkVVeXd5V0lIcWJJWWNMUTNOZ25kTVNyb0xkMGY2d3pTWUJtX0dnNFhfanc?oc=5
- Publisher: Politico
- Same event? **NO** (conf=0.42)
- Independent? **YES**
- Reputable enough? **YES**
- Extraction successful? **NO**
- Rejection reason: `extraction:unwrap_failed`
- Evidence: compatible_type:election/other; shared_entity:Trump; same_location:Canada; weak_distinctive_overlap:0.30

#### Candidate 2
- Title: Trump doubles down on threat to halt trade with top partners unless Fed cuts rates - CNBC
- URL: https://news.google.com/rss/articles/CBMicEFVX3lxTE52cjlSWm5LQ1doMElfb2xlcWFaUkRoWlV6Smt6dFdRQ3dRUEdaYzNZWl9YVHMza1pxN3JUTklKQ2pMOEVmalhSUGlGMklmOHB6WE9zZWRTakJ0cHUxRGZSajkxclRkbEZ0VkNXeFhqUHbSAXZBVV95cUxPZ1RsQW1NOWNfdUswMm9MTlE3VGtFdmpDc19ZWnR1Mm1BaXZfcGdmcXhYRGpmRDdZZ3FmNl9MOUp0YVJmUVVZTlZLSkFOQVVmRmpCVmdmZ0x3UlY0NXVkYUVCV0pFNGkxUWVLcHQ5WDJhRVNkMnV3?oc=5
- Publisher: CNBC
- Same event? **NO** (conf=0.58)
- Independent? **YES**
- Reputable enough? **NO**
- Extraction successful? **N/A**
- Rejection reason: `tier_low:LOW`
- Evidence: compatible_type:election/other; shared_entities:Trump,Congress. Trump,Congress Trump; strong_multi_entity_identity

#### Candidate 3
- Title: How Americans and Canadians Are Feeling About the Escalating Trade War - Time Magazine
- URL: https://news.google.com/rss/articles/CBMirAFBVV95cUxNZlhSV1lFb18wVHR5aE92NFZOM0U1WWZpLW5ZVUlVZ3dnakhHeEdnMW5SSXJxRS1YeWtPZUM4cHVtdmx5ZGhwNmtwcnJ6eWtvazg1cFdpQmx6am91RkUtQjJJWTJZNE5pOTRaUkNFSzBBRTEycTNRdFdZYWdUUE1kZ3B0UjJ2b2JQTlZrdnZXa3k5aGZqVDlvUGc5YlgzbC1fUzV2R3hDb2ZSRldy?oc=5
- Publisher: Time Magazine
- Same event? **NO** (conf=0)
- Independent? **YES**
- Reputable enough? **YES**
- Extraction successful? **NO**
- Rejection reason: `extraction:unwrap_failed`
- Evidence: compatible_type:election/other
- Conflicts: no_shared_principal_entity; low_distinctive_overlap

#### Candidate 4
- Title: Trump says he will cease trading with top partners unless Fed lowers rates
- URL: https://news.google.com/rss/articles/CBMiZEFVX3lxTE5DR2V2VXJ0VlhJWnhaN1VmZTFPZWYyZGVfY3JuaTNaaDJuX3pWQ3Y3QXRlM0JiY1pjZmtfaGZlNHhCaDhkV3MwWlYxNkNfM3pjMWtja0c3QjJLRWNuV1RpMjd4VVg?oc=5
- Publisher: CNN
- Same event? **NO** (conf=0.58)
- Independent? **YES**
- Reputable enough? **YES**
- Extraction successful? **NO**
- Rejection reason: `extraction:unwrap_failed`
- Evidence: compatible_type:election/other; shared_entities:Trump,Congress. Trump,Congress Trump; strong_multi_entity_identity

#### Candidate 5
- Title: Mark Carney tells US to ‘start being serious’ amid escalating trade war
- URL: https://news.google.com/rss/articles/CBMiigFBVV95cUxQVC1yVWpmVW9hcDZ1RFNOam9VcmIyTVMyUi05SjM4cjVaU2lFZ0lBb0Y4QUd4TkFjNERHZ1FFRlc0eTFXdnhnMVkwTHNqbldOMVdNVGE5bWxiWlpvcHBqa0lUbERXSUptN2p1RnpON2pjbHZoRUxJVFJKN0xHVGpiRlBzTHJudUQ3QWc?oc=5
- Publisher: theguardian.com
- Same event? **NO** (conf=0)
- Independent? **YES**
- Reputable enough? **YES**
- Extraction successful? **NO**
- Rejection reason: `extraction:unwrap_failed`
- Evidence: compatible_type:election/other
- Conflicts: no_shared_principal_entity; low_distinctive_overlap

### SEARCH QUERY 2
Exact query: `trump trade official`

#### Candidate 1
- Title: House Republicans press Trump trade official over beef imports, Canada - The Hill
- URL: https://news.google.com/rss/articles/CBMiiAFBVV95cUxNd0E0MHJVVDQtODd2aDg2WWdtSk5rQW1qYkhUNXFzV2hqLVREZWJvTkRVSWoxWTFSSERyNHc5OGlqWU1wWkNLWmQtNzhNX2tTN2luYzh3bTgtaWVpdG5KYmpYQTdmRmNOaGJJRWY2M2p4U19rZ0tadHIwS3l0Vy1zNTI0VmdyRFBm0gGOAUFVX3lxTE1hY3pLOE5TLXhQYlFxV19YVGIwR0Q1NmNIcWFmQ0k1TVhnSzh1Y1lWSFlYYlZsY2pkUUdaUG9OYWNfYmYtSy1sWndrWk1pQVVyRGNiYUxfXzRHb1RjTzZ3RU5pVjh1MjVmN1JmaDR4eWxMQlRuVjlMSDVfM3NZQTgyRExJYUxKQl8yTHczdXc?oc=5
- Publisher: The Hill
- Same event? **YES** (conf=0.76)
- Independent? **YES**
- Reputable enough? **YES**
- Extraction successful? **NO**
- Rejection reason: `extraction:unwrap_failed`
- Evidence: compatible_type:election/other; shared_entities:Trump,Congress. Trump,Congress Trump; strong_multi_entity_identity; same_location:Canada; weak_distinctive_overlap:0.23

#### Candidate 2
- Title: UK is failing to capitalise on Brexit, says top Trump trade official - Financial Times
- URL: https://news.google.com/rss/articles/CBMihAFBVV95cUxNdHMzeEFfd2tRYjJzUk9jX0E1VUUxQWN0aVpURzVHQ3Z5ZkF1YW9hcDc1cVhsZk5FZllNckxVRGh4dHRtZ0pKWkZ0UmRXREtCQWQ3ekp0Z3Z1SUZRVzVIYVJTWVZMUHpSUVNmemd1THpxQlJNT1FzSEhnNHhraUhNVEdPbVE?oc=5
- Publisher: Financial Times
- Same event? **NO** (conf=0.58)
- Independent? **YES**
- Reputable enough? **YES**
- Extraction successful? **NO**
- Rejection reason: `extraction:unwrap_failed`
- Evidence: compatible_type:election/other; shared_entities:Trump,Congress. Trump,Congress Trump; strong_multi_entity_identity

#### Candidate 3
- Title: As US-Canada tensions flare, who’s calling the shots in Trump’s trade team?
- URL: https://news.google.com/rss/articles/CBMijAFBVV95cUxPeGk5YXNpTVE2QWViMHZtM1lSbDdZZW5yXzNPWS03bTM3Wkc1UUo1N2p4Qk9CWGZ4WlpPWG9XQVFKcWEyQ1pZUWpmYmR3VjBOOUpQaHl2V3FPenoxTVNaZ1hHYkVCWXY4cUk2LXBhSGpScmVLZWxJT1BJNnp4ZDJacllVa3FWcmZ4anZoZA?oc=5
- Publisher: theguardian.com
- Same event? **NO** (conf=0.66)
- Independent? **YES**
- Reputable enough? **YES**
- Extraction successful? **NO**
- Rejection reason: `extraction:unwrap_failed`
- Evidence: compatible_type:election/other; shared_entities:Trump,Congress. Trump,Congress Trump; strong_multi_entity_identity; weak_distinctive_overlap:0.27

#### Candidate 4
- Title: China, global trading partners watch closely as Trump takes on Canada - South China Morning Post
- URL: https://news.google.com/rss/articles/CBMiqwFBVV95cUxQWGtnUEZzR25GQ1p4ZE81Yk9QRjNOOG9ycDhpRmUyZWRORzVhekFDMmJLamxya2I3bTdVcUx2Tkthdkk2am9Vb0xIYWpHM3MzM1pMR0tmU050b09uWVlqOVlnc2lFcE1MdFdyc2VvcXR4UDk1ai12QnRCaWl1alJ2NGJrS21EOE9FUUZ3MTlTSGQ4ejExU3FoR0NZM201R2dLMTZibFR2SHRFYVnSAasBQVVfeXFMT1VHZ0dwV3lXWGJGOVJ2aVZReG5fZXd4VjJwY3R4U3gzenBTZi1ubXdpWjEtQWJDNzFLbVBMNFZOc1UwclZJa2VOSVc0LXVPSG5fcjF4TXR1ZUYxNHNYWERpRnhJakt5YzYzSnFvYWFCZW9zbVJVUHdHMmROZGctaDM1MndDM0xBckp5ZGM2SVhtZllld1h1dExjQ21ZUi0tYk5TbmxyTFQzQnVj?oc=5
- Publisher: South China Morning Post
- Same event? **NO** (conf=0.68)
- Independent? **YES**
- Reputable enough? **NO**
- Extraction successful? **N/A**
- Rejection reason: `tier_low:LOW`
- Evidence: compatible_type:election/other; shared_entities:Trump,Congress. Trump,Congress Trump; strong_multi_entity_identity; same_location:Canada

#### Candidate 5
- Title: CT warned Trump’s tariffs will drive up prices. Connecticut’s largest trade partner is Canada - Hartford Courant
- URL: https://news.google.com/rss/articles/CBMiqwFBVV95cUxQb1NLUVotdDh5VHJEQ3h6T09CUDl5NTRDYzZJbFFpOElETm5BTWNWREFSMUEyUlhNaVVMSUZmeG50VHdrVHhKVExZcXctMzVPUXdhUG9TVDgwYXZ2UEo3SmtYaG9ubXcxX3RTbkYxMlRrTHE0NGtsS0Q4WVd1RHhCTTVjdWdBOHRoQTFGTzVWTnhiVzNFQ25ka0NGcGtLYzE4MmdqNlgzbGIzMVk?oc=5
- Publisher: Hartford Courant
- Same event? **NO** (conf=0.68)
- Independent? **YES**
- Reputable enough? **NO**
- Extraction successful? **N/A**
- Rejection reason: `tier_low:LOW`
- Evidence: compatible_type:election/other; shared_entities:Trump,Congress. Trump,Congress Trump; strong_multi_entity_identity; same_location:Canada

### SEARCH QUERY 3
Exact query: `trump trade shaping fight`

#### Candidate 1
- Title: Trump’s Trade War Is Shaping the Fight for Congress
- URL: https://news.google.com/rss/articles/CBMihgFBVV95cUxPOVFSazJxX1Nxal9pSzBhX01TRzdSdHBOSDBzeDhHV1kyeUlPWnRjTGpoRllfbUVCX1pBYjk2S3ljeWtZalFpdm1DczJOaVdkdVBqZjNrMGFzVnlWNlppOE8xc2pmQU9rdC1pVHpTSGtvU0QwNU45U2dDc2JfV1FWVFdKa2gxdw?oc=5
- Publisher: nytimes.com
- Same event? **YES** (conf=1)
- Independent? **NO**
- Reputable enough? **YES**
- Extraction successful? **N/A**
- Rejection reason: `syndicated_family:nyt`
- Evidence: compatible_type:election/other; same_competition:congress; shared_entities:Trump,Trade War Is Shaping,Fight; strong_multi_entity_identity; distinctive_overlap:0.71

#### Candidate 2
- Title: Canada’s Carney says US must ‘start being serious’ to resolve trade dispute
- URL: https://news.google.com/rss/articles/CBMisgFBVV95cUxNelYxdHhwM3V5SS05TUJVNzZjMFFraUY2bkhsUUMxZ1RMLXpTZ3B5aDBQcmVORkV3c1pLMEJ3S2t4WnVIelV6dDlHU1Vick5EYWhaQ28wV3F2OE5tR1l2WF9GYmNSQnByUHpQalBtZHl4QWpTVVQ1NklWU0FHb2xRUmgtZDhHb0w4a1ZJaGdicUx2aVFBWTR1OTlXb2xCN0ltVl9qbnZwSTRNcHVCUmZRLWFB0gG3AUFVX3lxTE1udXFtV1czMGkzbTNqMGV5czVKemdPQVg2SFNVTjFqd1FBOXVKNy0yZ0RYc0RfQzUtY1ZtQjZkRXRCalZNVUJMblBhYjgtN09qN05QTGJta05tUTBMcjR0VTBxb3lzTHgyaWZfSnh5YjR3U0ZPYmdfeDlKUy10LTdTbkZrdnFGZzdRdERxYm0xS2JmYzMwRUJOOXdwUk0yNllqNDZnZzFlUno3WnU2ZXdrVXU3MC1kaw?oc=5
- Publisher: Al Jazeera
- Same event? **NO** (conf=0)
- Independent? **YES**
- Reputable enough? **YES**
- Extraction successful? **NO**
- Rejection reason: `extraction:unwrap_failed`
- Evidence: compatible_type:election/other; same_location:Canada
- Conflicts: no_shared_principal_entity

#### Candidate 3
- Title: Trump Mulls More Chip Tariffs, Traders on Yen Intervention Watch
- URL: https://news.google.com/rss/articles/CBMihAFBVV95cUxPbmJGbUQ0Wi1CQnJOaGY1a2lEYXI0SHA4dnlDa1YwY201NVhqS0pYS1g0RWlIbEpoMTBGdnhRaUdxV0FWUG9PVE1DQjZiTlNUUjQ2Wm9BVHZkZENocndROHRXdFBIeWZxUlhfOHNSbXM3RV94V3NYblFuOG04VjRpZTJjb1E?oc=5
- Publisher: Bloomberg.com
- Same event? **NO** (conf=0.24)
- Independent? **YES**
- Reputable enough? **YES**
- Extraction successful? **NO**
- Rejection reason: `extraction:unwrap_failed`
- Evidence: compatible_type:election/other; shared_entity:Trump

#### Candidate 4
- Title: Armenia Courts Central Asia As TRIPP Corridor Takes Shape
- URL: https://news.google.com/rss/articles/CBMilwFBVV95cUxOSEZxajJQZFdoLVEzSVRXNjJnUGFrQ0JRLWJZMEZRamt0a0stRWVhR2RObGhJT3J2ZXVhVHJFZlYtYmlaLU9ia3pWcXFZNGhkM0hVZ0l3RWxCMjZ1S1h5TDdjbnF2VTU3MjZrbXFXNlNnNWdsS1lHeFZQSjNEUnVuN3JTVl94ekhVUmJNZTJlMWxhalhfcGZv0gGaAUFVX3lxTE4yUzBDMDNrREg5a0Y3QjRzd1VCdkszV1ZYM1lwZjFaZ1h6S0pCWW01T1J4eFZOMjVoOW5YbWNqVjFoN1JvZWpGQnZuaWpaaVNwdFEtSjNwMTEySnQ4MUdzUVJtajNDalNEalZhUGlwaW00eVlhSGo5QThZUmtsU0UxZHd5dWxJWEpYd1R3dDdxSUxUcjdfNnJRLUE?oc=5
- Publisher: Radio Free Europe/Radio Liberty
- Same event? **NO** (conf=0)
- Independent? **YES**
- Reputable enough? **NO**
- Extraction successful? **N/A**
- Rejection reason: `tier_low:LOW`
- Evidence: compatible_type:election/other

#### Candidate 5
- Title: Trump posts altered map depicting Iran in shape of his profile - Iran International
- URL: https://news.google.com/rss/articles/CBMiUkFVX3lxTE5iWVJJb3IxczNIdnJRdTM2ZmVrNDk1N2RjUVRHdzBTRmEwaU1mek95eWRqYko2Ny1maU13TTJIV2c0WG00VTE1SUJJd1V2MlpHREE?oc=5
- Publisher: Iran International
- Same event? **NO** (conf=0.58)
- Independent? **YES**
- Reputable enough? **NO**
- Extraction successful? **N/A**
- Rejection reason: `tier_low:LOW`
- Evidence: compatible_type:election/other; shared_entities:Trump,Congress. Trump,Congress Trump; strong_multi_entity_identity

### SEARCH QUERY 4
Exact query: `trump trade site:gov OR site:gov.uk OR site:gc.ca OR site:gov.au`

#### Candidate 1
- Title: Fact Sheet: President Donald J. Trump Supports America’s Ranchers - The White House (.gov)
- URL: https://news.google.com/rss/articles/CBMirwFBVV95cUxOQTVLbzFFaVRSdUlDNzVvcXZPb3M4Um4yVTNrbURxS2gybFd5el9QYlFrNkdqRkFoUGNtQXQ5cWJOalZPZTNhOXc0RnlCV3lvR0pPRjNnc0EtQ0xXSjdZb1ZzN3NtaV8wUXpmaVZVSFVfRGpqYWJwNzJ3MEdzNkJFRFotajVvRnVPc2syS280YW5UNUpfNE9fSjh3YmN1aHJnWXJ5QlpDTlJSNlpfUnVn?oc=5
- Publisher: The White House (.gov)
- Same event? **NO** (conf=0.09)
- Independent? **YES**
- Reputable enough? **NO**
- Extraction successful? **N/A**
- Rejection reason: `tier_low:LOW`
- Evidence: compatible_type:election/other; shared_entity:Trump

#### Candidate 2
- Title: Fact Sheet: President Donald J. Trump Announces Deal with Nine Additional Pharmaceutical Manufacturers to Lower Drug Prices for Americans - The White House (.gov)
- URL: https://news.google.com/rss/articles/CBMinAJBVV95cUxObzlJVUE5OC0wbGlRQ2hfemRyTTZUeW5HZHQ0REh3Z1AtbXFNby1kdm04YVY5ODZlWmNnQk5lbm54elpaSEY3eFIyYkJfZEc5TmUxMGFNckZNTmZhQnNoM2dJZVJCcXcwMmhyQjBQMkx3bk1fWlZSYVptdncwSnlsOERpNXVueExzcF90ejMwU190TGt0eG9TX3RKQjQ4TVpGdmoxQlFNR0w5cURsdl9TLVFRd1otVHZEQ19reURjUXB1REhZbkRLWjQ1cEZKU3pDOGpnVnhkNTJ5Wlh3a2hSWTFvUHpwaDZXZkE2RGJUa1BKZ3ZLUlU2SmFfYWRNU2RqSU8zZmJYc2VrNVJNb1ZtY3N2NWlGb1BBNmlndw?oc=5
- Publisher: The White House (.gov)
- Same event? **NO** (conf=0)
- Independent? **YES**
- Reputable enough? **NO**
- Extraction successful? **N/A**
- Rejection reason: `tier_low:LOW`
- Evidence: shared_entity:Trump

#### Candidate 3
- Title: President Trump Signs Executive Orders, Cementing Status As Most Pro-Rancher Administration in History - USDA (.gov)
- URL: https://news.google.com/rss/articles/CBMi7wFBVV95cUxObEl2b05HSlNWMzBWYl9hNE51YklvcmMyd05YeE5SdkFtZ1hOc3E0alpqQ2xERVJURjdGaDE0ekJyUHJydW9xbWlZZjBHVUhGTkhvT3hPd1ltZ2xtOV9iYzBNY2otckRjSFl3MWtjQ215ME9WeDd3VVVoTWoxN29jcTY4NGdMRGJmNE91ZUU1WUJnX3NaUk1yOUZFV1Y5LXEyb2dFQzJpNmZmMGItN0p6aGpaYXlBOVBPY1VZSGRTYnBVaEtlbi1ISnZmTmRmZXVUVHAzX0VTZ3pNX1RmaFJseUlYc2paQzVPblNEOWpKMA?oc=5
- Publisher: USDA (.gov)
- Same event? **NO** (conf=0.24)
- Independent? **YES**
- Reputable enough? **NO**
- Extraction successful? **N/A**
- Rejection reason: `tier_low:LOW`
- Evidence: compatible_type:election/other; shared_entity:Trump

#### Candidate 4
- Title: Ten Times Extreme Liberal Democrats in Congress Put Their Dangerous Agenda Ahead of the American People - The White House (.gov)
- URL: https://news.google.com/rss/articles/CBMi5gFBVV95cUxNSEY0RFlPUFBzRlI0VUlZRUJoai1WSG5xNXdqcGNuSnkybmp0VmZOemV3TW1YUTE1bTNhcFM2RG14Zy1jTktZWWc5NDlUOXo0MzU4bnE3V2F2bzFVYldqV2drdHA4cTNkb2RTTk1BbHd4Q1VxUXl4VUZWY3FBQ2hVSDJRV20xUVFUVWxTeW5kSVBudklrdVRPQjk0TnpZRTZ4UkhkZ0NKVVljLWlwdjlQZzhycnljQ1pQODFBQUE5cDdrTDdZX1BBZk9vOXNhS2dGZGNQXzNSSkU2OW44SENWQWY2ZlB6UQ?oc=5
- Publisher: The White House (.gov)
- Same event? **NO** (conf=0)
- Independent? **YES**
- Reputable enough? **NO**
- Extraction successful? **N/A**
- Rejection reason: `tier_low:LOW`
- Evidence: compatible_type:election/other; same_competition:congress

#### Candidate 5
- Title: SUPPORTING AMERICA’S RANCHERS - The White House (.gov)
- URL: https://news.google.com/rss/articles/CBMijgFBVV95cUxOR3czcXAxVGlxaEIyY25tOG1xMmY3TUNhRHZoUDV0RXp1eXdoYXJXQzJTRjM5NGdhWW5BOW9UQlVEYlBXV1NKbTFOVVNsN3E0TFB2UFRwMEJKalMxaTdZQ0RXRUo3aTJGb3ZxVF9BNTRaSm1JRUh4UGNXY3c0dWFwai1TdElvdzY3TEJEaGhR?oc=5
- Publisher: The White House (.gov)
- Same event? **NO** (conf=0)
- Independent? **YES**
- Reputable enough? **NO**
- Extraction successful? **N/A**
- Rejection reason: `tier_low:LOW`
- Evidence: compatible_type:election/other

### CONFIRMATION QUERY 5
Exact query: `"Trump" "Trade War Is Shaping"`

#### Candidate 1
- Title: Trump’s Trade War Is Shaping the Fight for Congress
- URL: https://news.google.com/rss/articles/CBMihgFBVV95cUxPOVFSazJxX1Nxal9pSzBhX01TRzdSdHBOSDBzeDhHV1kyeUlPWnRjTGpoRllfbUVCX1pBYjk2S3ljeWtZalFpdm1DczJOaVdkdVBqZjNrMGFzVnlWNlppOE8xc2pmQU9rdC1pVHpTSGtvU0QwNU45U2dDc2JfV1FWVFdKa2gxdw?oc=5
- Publisher: nytimes.com
- Same event? **YES** (conf=1)
- Independent? **NO**
- Reputable enough? **YES**
- Extraction successful? **N/A**
- Rejection reason: `syndicated_family:nyt`
- Evidence: compatible_type:election/other; same_competition:congress; shared_entities:Trump,Trade War Is Shaping,Fight; strong_multi_entity_identity; distinctive_overlap:0.71

#### Candidate 2
- Title: Quebec updates government websites to remove ‘Lake America’ from some maps - Montreal Gazette
- URL: https://news.google.com/rss/articles/CBMirgFBVV95cUxOVldqeU9lWW5ZOWczT3RfVFVkODRFNjU3WEt2YzlQR1ZuRE9aOHlhdVVjWERISDFQX2VvTF82eXNOdVRwbHUxVEt4eWJHNjN3RzVkQ043cVJsaUJBNTRmSnVXYWxxQVhrai1zam9TbzdiX1JvTFJPS1k5ejZuc2NhaHp1QU50Mm9wc0dhcjhBT3o2VUxxTnIwOHNCRlc1Vkh5MlFfZWR6NWdxemtha2c?oc=5
- Publisher: Montreal Gazette
- Same event? **NO** (conf=0)
- Independent? **YES**
- Reputable enough? **YES**
- Extraction successful? **NO**
- Rejection reason: `extraction:unwrap_failed`
- Evidence: compatible_type:election/politics
- Conflicts: no_shared_principal_entity; low_distinctive_overlap

#### Candidate 3
- Title: Alaska U.S. Senate Election 2026: Latest Polls
- URL: https://news.google.com/rss/articles/CBMiiwFBVV95cUxQcEJLeDV1U0FWYjhHM2tyaWJmeTM2TWpqMWROWnVGMnZkazJMODlHQi1ub212SEZYWmdLc2hRT0tPbkhlMGxsNEItNTlIQlVsdUhjTXlwWllNczZ4M3U5dTIycmtSZzJpMFFrTlVQOTRZaDBobFNxeF9PczJCcUFvMHpzVXdvM3Y2RzlZ?oc=5
- Publisher: nytimes.com
- Same event? **NO** (conf=0)
- Independent? **NO**
- Reputable enough? **YES**
- Extraction successful? **N/A**
- Rejection reason: `syndicated_family:nyt`
- Evidence: same_type:election
- Conflicts: no_shared_principal_entity; low_distinctive_overlap

#### Candidate 4
- Title: Beyond Trump, Quebec’s election faces another outside force: global bond markets - Montreal Gazette
- URL: https://news.google.com/rss/articles/CBMikAFBVV95cUxQRTc4b2ZneXFfQUpEMGFMZUdjZUtzY2NncWJ5dk1fTUl0a19nZlhYOVphQnA2Mk5ia2ZGU3E1X1l5S2lYT1Y3TDdPd0lsa295OTctTG5IQlhsYlNSakNvMWdDcGdkYnFJUThoRWdCU29tUkk3QlR1QTlVMmJpamFVeWY4NUdyck0tVEgxb0JPN0w?oc=5
- Publisher: Montreal Gazette
- Same event? **NO** (conf=0.28)
- Independent? **YES**
- Reputable enough? **YES**
- Extraction successful? **NO**
- Rejection reason: `extraction:unwrap_failed`
- Evidence: same_type:election; shared_entity:Trump

#### Candidate 5
- Title: Fréchette makes PSPP-Trump comparison, says they share views on a weaker Canada - Montreal Gazette
- URL: https://news.google.com/rss/articles/CBMixwFBVV95cUxQUEZ3NEhjSVBEMmxHT3RkN0doYWRkSlAtYnBMR3VYY0lHR0FLVTF5bHJXdVJrdEJRek9WSjJuN3pqcEhwZHpXLVB2d3dhejVuQ2NEelhVNmx2d1RiOVk0RGY2eXpwRTBfUW1aeDNRRGhWNlRaVnFWZ3FBeVV6LVh3NXcycDRKMXRCNTB3WmJSN3dQS0pvSll4VmdnNlJnRFlxU0k0TFhRNjgwbWJjWHpZeDlCYTFobEMzSUlnR0xzQnVMbmt4Wnhn?oc=5
- Publisher: Montreal Gazette
- Same event? **NO** (conf=0.34)
- Independent? **YES**
- Reputable enough? **YES**
- Extraction successful? **NO**
- Rejection reason: `extraction:unwrap_failed`
- Evidence: compatible_type:election/other; shared_entity:Trump; same_location:Canada

### CONFIRMATION QUERY 6
Exact query: `"Trump" trump trade shaping`

#### Candidate 1
- Title: Trump’s Trade War Is Shaping the Fight for Congress
- URL: https://news.google.com/rss/articles/CBMihgFBVV95cUxPOVFSazJxX1Nxal9pSzBhX01TRzdSdHBOSDBzeDhHV1kyeUlPWnRjTGpoRllfbUVCX1pBYjk2S3ljeWtZalFpdm1DczJOaVdkdVBqZjNrMGFzVnlWNlppOE8xc2pmQU9rdC1pVHpTSGtvU0QwNU45U2dDc2JfV1FWVFdKa2gxdw?oc=5
- Publisher: nytimes.com
- Same event? **YES** (conf=1)
- Independent? **NO**
- Reputable enough? **YES**
- Extraction successful? **N/A**
- Rejection reason: `syndicated_family:nyt`
- Evidence: compatible_type:election/other; same_competition:congress; shared_entities:Trump,Trade War Is Shaping,Fight; strong_multi_entity_identity; distinctive_overlap:0.71

#### Candidate 2
- Title: Exclusive
- URL: https://news.google.com/rss/articles/CBMirgFBVV95cUxPS3VBU1hDZF8tblJueDJLTkZtZ3VvY2V3emk3cl81Yi1FT0JGZWV3YTZPT1dtcVEtWHV0Mmx1R3RzOHNfM2d6eVJpRXNiM0tKR3JsQTdrdVU5bFFaLU8yOUhFTW1xU3BrVjJJYkNIYWZ0bzBoTVgyVi1rRWdqVTg1QTRMS0dseWcwZmk0WkxJSU9nTzNfSHVDUmZSV2hoQUtYTXcybXZLcEhqUDczZUE?oc=5
- Publisher: WSJ
- Same event? **NO** (conf=0)
- Independent? **YES**
- Reputable enough? **YES**
- Extraction successful? **NO**
- Rejection reason: `extraction:unwrap_failed`
- Evidence: compatible_type:election/other
- Conflicts: no_shared_principal_entity; low_distinctive_overlap

#### Candidate 3
- Title: Canada’s Carney says US must ‘start being serious’ to resolve trade dispute
- URL: https://news.google.com/rss/articles/CBMisgFBVV95cUxNelYxdHhwM3V5SS05TUJVNzZjMFFraUY2bkhsUUMxZ1RMLXpTZ3B5aDBQcmVORkV3c1pLMEJ3S2t4WnVIelV6dDlHU1Vick5EYWhaQ28wV3F2OE5tR1l2WF9GYmNSQnByUHpQalBtZHl4QWpTVVQ1NklWU0FHb2xRUmgtZDhHb0w4a1ZJaGdicUx2aVFBWTR1OTlXb2xCN0ltVl9qbnZwSTRNcHVCUmZRLWFB0gG3AUFVX3lxTE1udXFtV1czMGkzbTNqMGV5czVKemdPQVg2SFNVTjFqd1FBOXVKNy0yZ0RYc0RfQzUtY1ZtQjZkRXRCalZNVUJMblBhYjgtN09qN05QTGJta05tUTBMcjR0VTBxb3lzTHgyaWZfSnh5YjR3U0ZPYmdfeDlKUy10LTdTbkZrdnFGZzdRdERxYm0xS2JmYzMwRUJOOXdwUk0yNllqNDZnZzFlUno3WnU2ZXdrVXU3MC1kaw?oc=5
- Publisher: Al Jazeera
- Same event? **NO** (conf=0)
- Independent? **YES**
- Reputable enough? **YES**
- Extraction successful? **NO**
- Rejection reason: `extraction:unwrap_failed`
- Evidence: compatible_type:election/other; same_location:Canada
- Conflicts: no_shared_principal_entity

#### Candidate 4
- Title: Trump Mulls More Chip Tariffs, Traders on Yen Intervention Watch
- URL: https://news.google.com/rss/articles/CBMihAFBVV95cUxPbmJGbUQ0Wi1CQnJOaGY1a2lEYXI0SHA4dnlDa1YwY201NVhqS0pYS1g0RWlIbEpoMTBGdnhRaUdxV0FWUG9PVE1DQjZiTlNUUjQ2Wm9BVHZkZENocndROHRXdFBIeWZxUlhfOHNSbXM3RV94V3NYblFuOG04VjRpZTJjb1E?oc=5
- Publisher: Bloomberg.com
- Same event? **NO** (conf=0.24)
- Independent? **YES**
- Reputable enough? **YES**
- Extraction successful? **NO**
- Rejection reason: `extraction:unwrap_failed`
- Evidence: compatible_type:election/other; shared_entity:Trump

#### Candidate 5
- Title: Armenia Courts Central Asia As TRIPP Corridor Takes Shape
- URL: https://news.google.com/rss/articles/CBMilwFBVV95cUxOSEZxajJQZFdoLVEzSVRXNjJnUGFrQ0JRLWJZMEZRamt0a0stRWVhR2RObGhJT3J2ZXVhVHJFZlYtYmlaLU9ia3pWcXFZNGhkM0hVZ0l3RWxCMjZ1S1h5TDdjbnF2VTU3MjZrbXFXNlNnNWdsS1lHeFZQSjNEUnVuN3JTVl94ekhVUmJNZTJlMWxhalhfcGZv0gGaAUFVX3lxTE4yUzBDMDNrREg5a0Y3QjRzd1VCdkszV1ZYM1lwZjFaZ1h6S0pCWW01T1J4eFZOMjVoOW5YbWNqVjFoN1JvZWpGQnZuaWpaaVNwdFEtSjNwMTEySnQ4MUdzUVJtajNDalNEalZhUGlwaW00eVlhSGo5QThZUmtsU0UxZHd5dWxJWEpYd1R3dDdxSUxUcjdfNnJRLUE?oc=5
- Publisher: Radio Free Europe/Radio Liberty
- Same event? **NO** (conf=0)
- Independent? **YES**
- Reputable enough? **NO**
- Extraction successful? **N/A**
- Rejection reason: `tier_low:LOW`
- Evidence: compatible_type:election/other

### CONFIRMATION QUERY 7
Exact query: `"Trump" voter`

#### Candidate 1
- Title: Feeling Duped: Trump Voters Go From Hope to Regret - Navigator Research
- URL: https://news.google.com/rss/articles/CBMihwFBVV95cUxPTXg3cE05TU03NU9xMTRVSy04SG1EUGNYSzd2TDJEZ3M5WTZUR2M1Yi1ya3V4S0pTVHYtRFZwcUJfWEhjVEJxNXo0V1hKTUNRYUd2V0hOUU1SVFZXTkNHNldPRUZjNFcycW9UcURZa0pES1NyQkg5Zl9abUs4N0ZlcThpTkJqLUE?oc=5
- Publisher: Navigator Research
- Same event? **NO** (conf=0.34)
- Independent? **YES**
- Reputable enough? **NO**
- Extraction successful? **N/A**
- Rejection reason: `tier_low:LOW`
- Evidence: compatible_type:election/other; shared_entity:Trump; same_action:voter

#### Candidate 2
- Title: Trump administration asks Supreme Court to clear the way for it to implement new mail-in voting rule - SCOTUSblog
- URL: https://news.google.com/rss/articles/CBMizAFBVV95cUxQenhmcVA1TWNrTW5YUDhUWGI2cElkelY4VnZRUjhTNm1aeGNoRkpYTnNfVzlFNG5DOVJHbWl0RkVYdGhVTGFRa24wMlBaUkM2VXozcWVCTFo1X2JwaTRjUEg5b3BUQXdrTEg2NkxTcU1YMkVPQmViRVZtZG9zYTBRMWpOMTVMSE9saTUtVGxPUWhuYVpXMFBlbmlIOVYwWkh4THNrZVAzbk1wTnJlV0ZtenY3VWJLR3BHVXlkNGktS3F5dllfSE0tRl8zb1I?oc=5
- Publisher: SCOTUSblog
- Same event? **NO** (conf=0.1)
- Independent? **YES**
- Reputable enough? **NO**
- Extraction successful? **N/A**
- Rejection reason: `tier_low:LOW`
- Evidence: shared_entities:Trump,Congress. Trump,Congress Trump; strong_multi_entity_identity

#### Candidate 3
- Title: Krishnamoorthi Blasts Trump Voter Suppression Effort Revealed by USPS Whistleblower
- URL: https://news.google.com/rss/articles/CBMivAFBVV95cUxOYzZrWEFyMDVmZFJBR3FCMTFLNDlpQUNlQTFhWl8weWM3clhKSTg2a3ctVXdlSWZuZUpoWXhwT3ZDN1UtUFVXUDR6cVZVR3ZYWjR2dGZodWRDN3RHVGVNZC1WdXJkMDZsWkY4bC1vS2FTeTRwX1F2QWxvVVNrWmo0RmN3X0hrSzJIOTVuUE5sZFNHRXUxUVJPZGI1WThHWTZ2SU1QMl8zbFkyOG94akQ0QzNKYUQ3alBIb2xkbw?oc=5
- Publisher: House.gov
- Same event? **NO** (conf=0.34)
- Independent? **YES**
- Reputable enough? **YES**
- Extraction successful? **NO**
- Rejection reason: `extraction:unwrap_failed`
- Evidence: compatible_type:election/other; shared_entity:Trump; same_action:voter

#### Candidate 4
- Title: Exclusive: DHS plans to launch voter fraud investigation surge Tuesday
- URL: https://news.google.com/rss/articles/CBMijAFBVV95cUxOVHo4bm1vSWRXbWdDcVZYcFNiR1VFX3ZnR2dkcnZ3cTVkZEZwdVdwd0hSQnZGTEhnSlZxM3hSV1dyd0lvUU8zUURwVHl0QWhmZTRrSTBqOGczVmR2eUdvWlg5eEsyb2ZNbENXUGpFVnZNUDNSOGRtUW1SaDJ1V05PV212OWFYMWN4cVJWcQ?oc=5
- Publisher: CNN
- Same event? **NO** (conf=0)
- Independent? **YES**
- Reputable enough? **YES**
- Extraction successful? **NO**
- Rejection reason: `extraction:unwrap_failed`
- Evidence: compatible_type:election/other
- Conflicts: no_shared_principal_entity; low_distinctive_overlap

#### Candidate 5
- Title: Whistleblower: Postal Service's work to comply with Trump order is rushed and sloppy - PBS
- URL: https://news.google.com/rss/articles/CBMivAFBVV95cUxPNFg5OTNMY3Vqdm0wTmZ2R3hXRHg5M2VXR0VaRWtOWkZNc1NDVkM3YzJkOWpOR19UUzBYLWs2SGNjak9mVFZiRGF2cFk3cjVqelEyTGUyNkNSUkM0eTBIWkZBVElLWEZhTDJmeWRRZVhaX3ItRG5mNW1YN3E4YUx2cm5pQ1dGNjhfTjNWRzV1MGRqUmRTdU85QW93SlV3M2JnQjlRWk9YOHZZcC0zWnlkelZHbU5OZzBhTl9IWA?oc=5
- Publisher: PBS
- Same event? **NO** (conf=0.58)
- Independent? **YES**
- Reputable enough? **NO**
- Extraction successful? **N/A**
- Rejection reason: `tier_low:LOW`
- Evidence: compatible_type:election/other; shared_entities:Trump,Congress. Trump,Congress Trump; strong_multi_entity_identity

**DID A HUMAN-OBVIOUS VALID SECOND SOURCE EXIST?** **YES**
- Note: Same-event independent reputable result found but extraction failed: The Hill — House Republicans press Trump trade official over beef imports, Canada (extraction:unwrap_failed)
- **Classification: EXTRACTION_FAILURE**
- extraction:unwrap_failed

---

## Event 8: Sightings of Meghan at star-studded retreat fuel Cotswolds rumours

**Drop reason (pipeline):** NO_SECOND_CANDIDATE_REACHED_MERGE
**Seed publisher:** The Guardian (family: guardian)
**Seed source:** https://news.google.com/rss/articles/CBMiuAFBVV95cUxQWjNpQjRzcUlUNUE5WTFadmdmTm5YcmhqSUFzbHl1aVBqMVBqZGEzTFdzTG56dGNhYUZaRzJkRDBtc01zUVFoMi1KTFJYV1J3MEJyb19SWUl3X2JITXlMc3NuZWF1WVZzSzhIdDJNSmEyT1pWclB1NjdwS2JCR1NlTG5kX01fcDFxLUtWY0xtRmc4Wnk3Y3FvcUNMcG9tTHpXdjIxWVRWUjVoTHBGck1yZW8zYUgzbGxy?oc=5

**Event spine:**
```json
{
  "eventType": "other",
  "primaryEntities": [
    "Sightings",
    "Meghan",
    "Cotswolds",
    "The Guardian Meghan",
    "The Times Meghan Markle",
    "First Outing"
  ],
  "secondaryEntities": [
    "U.K. Revealed The Daily",
    "Beast Meghan Markle Playing",
    "Weeks-Long Waiting Game With",
    "UK Comeback",
    "Report Yahoo Sightings",
    "Reports"
  ],
  "action": null,
  "object": "star studded retreat fuel rumours",
  "location": "England",
  "jurisdiction": "England",
  "competitionOrInstitution": null,
  "eventDate": null,
  "resultOrStatus": null,
  "signature": "other|ent:sightings|ent2:meghan|obj:star_studded_retreat|loc:england",
  "distinctiveTokens": [
    "sightings",
    "meghan",
    "cotswolds",
    "guardian",
    "times",
    "markle",
    "outing",
    "england",
    "studded",
    "retreat",
    "rumours"
  ]
}
```

### SEARCH QUERY 1
Exact query: `sighting meghan 2026`

#### Candidate 1
- Title: Sightings of Meghan at star-studded retreat fuel Cotswolds rumours
- URL: https://news.google.com/rss/articles/CBMiuAFBVV95cUxQWjNpQjRzcUlUNUE5WTFadmdmTm5YcmhqSUFzbHl1aVBqMVBqZGEzTFdzTG56dGNhYUZaRzJkRDBtc01zUVFoMi1KTFJYV1J3MEJyb19SWUl3X2JITXlMc3NuZWF1WVZzSzhIdDJNSmEyT1pWclB1NjdwS2JCR1NlTG5kX01fcDFxLUtWY0xtRmc4Wnk3Y3FvcUNMcG9tTHpXdjIxWVRWUjVoTHBGck1yZW8zYUgzbGxy?oc=5
- Publisher: The Guardian
- Same event? **YES** (conf=1)
- Independent? **NO**
- Reputable enough? **YES**
- Extraction successful? **N/A**
- Rejection reason: `same_as_seed_url`

#### Candidate 2
- Title: EXCLUSIVE: Meghan’s First UK Sighting...at the Most Predictable Place in Rural England - The Royalist
- URL: https://news.google.com/rss/articles/CBMifEFVX3lxTE1lMXY4eTJvampRdHRZd21ZUDJxcFQzYWhsQ2RBUkVkYjlocEl6cXpCTGs1QVoxQmdNRWhuZDBVa3g3SUdISXJIbFN0VTY5SmR0WldWNXRCWm5EU3drZlhEREFmMEdZUndmQU92T3doNmxpNkZRNUcyTWpJSVQ?oc=5
- Publisher: The Royalist
- Same event? **YES** (conf=1)
- Independent? **NO**
- Reputable enough? **NO**
- Extraction successful? **N/A**
- Rejection reason: `same_as_seed_url`

#### Candidate 3
- Title: Meghan Markle’s First Outing Back in U.K. Revealed - The Daily Beast
- URL: https://news.google.com/rss/articles/CBMihAFBVV95cUxPNnBDZlg0WG84QVdmRjN1RDIzWDExNnAzN3djVUN3NktDM05DT29BVXVjQnRsanBfR1g2dUpPaExqSEx4cTRmMTVHY0RaRFlxWFNhN2g4bFhtRmw0Q2Z0SllGRjNqcVF1eWQyZHlJdFdlWGZCYXo0QklnTWx6WUVHbWRXQUw?oc=5
- Publisher: The Daily Beast
- Same event? **YES** (conf=1)
- Independent? **NO**
- Reputable enough? **NO**
- Extraction successful? **N/A**
- Rejection reason: `same_as_seed_url`

#### Candidate 4
- Title: King Charles clarifies status of Prince Harry and his wife, Meghan, after their return to the UK - The Mercury News
- URL: https://news.google.com/rss/articles/CBMizwFBVV95cUxPbmxaQ2p1SlVqN0YzRU9ZRk1iXzZ0bmlzUGdva1hPUUgwN0xpZ3l6SjJHcTFaamNYUnBFWGpFcHVaU1QzdmIwM0RHZnhwQ1RYTHZla0NkOWQxSURWYU9POUdObjJ6UVZFMkFzc0diMDJUdlR3NDFhMnVJZDNpMDNaZDFNZ25aeDVsS1VaOElIajJIVnExR0hFUEJ1d0NhUlE4SGhha0ZpeTNQVWJCZ1VHODZvSUE2Skc5TFh0aVRvbUdNOXNDU0ItWmlXT0hVaUXSAdQBQVVfeXFMT3BxSWZ4SVl5OTczZGE2Wm1COWxxSFdJQW53bVBndG84cVNoV1diMExFVUszeEZ5VmZQWFFDZ0hzcnR0SW5xX1JaZFNENEtSX2xidUhEcENyMUhoZEhoLWcxWDl5VzBMYTJOLUE4U1YwSURaeTNTQ3dmdHhWcEFnbkZXTWh1UU9mSzVHVEZQZTlXS1d4NVdockc0N3o5NlhFV0dNMzlTUVR5X0xkd3hhMnVSdkI2WnNDd3BmSXl1cmwzMzBwSGV5WF9LZGZ2aWtRTkg4b1k?oc=5
- Publisher: The Mercury News
- Same event? **YES** (conf=1)
- Independent? **NO**
- Reputable enough? **NO**
- Extraction successful? **N/A**
- Rejection reason: `same_as_seed_url`

#### Candidate 5
- Title: Prince Harry and Meghan can help King Charles and William - but only if they do one thing - Daily Express
- URL: https://news.google.com/rss/articles/CBMiiwFBVV95cUxQMkhUeFQ3OWFDSFU1eUFrUVA0dG4yaHc0dG5lakxCbE5UU1B6Q05ncTVfdGZQTmV4Sy1mTmxtYVFZcEtBblRfNDVwV1RFcXJDX2FZN0NrdHltTEdHTkdrU1ktX3FyM1pLRVlRcDlzQ2c0aENDYWJtcHFvMDN2cUFuOEYtRHdTX0NVbUtn0gGQAUFVX3lxTE5rdDFHX0dlU05BQmJXc3BMbC1yYmRLemlPX2tTR3VqS2R0MXV5Q1hTSkM2UTk4VzBCeW9mUWN0bmZkeFR0NHBubHpIczBRV3c2SzFtVUlEMWR4MXJPMVpfdGdYYXI0bmRLYk1BX2h0WG9SOGpQVWFKWmdvMXdwell2SzNsMnQ2NFRoR2xPTFkzeA?oc=5
- Publisher: Daily Express
- Same event? **YES** (conf=1)
- Independent? **NO**
- Reputable enough? **YES**
- Extraction successful? **N/A**
- Rejection reason: `same_as_seed_url`

### SEARCH QUERY 2
Exact query: `sighting meghan official`

#### Candidate 1
- Title: Sightings of Meghan at star-studded retreat fuel Cotswolds rumours
- URL: https://news.google.com/rss/articles/CBMiuAFBVV95cUxQWjNpQjRzcUlUNUE5WTFadmdmTm5YcmhqSUFzbHl1aVBqMVBqZGEzTFdzTG56dGNhYUZaRzJkRDBtc01zUVFoMi1KTFJYV1J3MEJyb19SWUl3X2JITXlMc3NuZWF1WVZzSzhIdDJNSmEyT1pWclB1NjdwS2JCR1NlTG5kX01fcDFxLUtWY0xtRmc4Wnk3Y3FvcUNMcG9tTHpXdjIxWVRWUjVoTHBGck1yZW8zYUgzbGxy?oc=5
- Publisher: The Guardian
- Same event? **YES** (conf=1)
- Independent? **NO**
- Reputable enough? **YES**
- Extraction successful? **N/A**
- Rejection reason: `same_as_seed_url`

#### Candidate 2
- Title: EXCLUSIVE: Meghan’s First UK Sighting...at the Most Predictable Place in Rural England - The Royalist
- URL: https://news.google.com/rss/articles/CBMifEFVX3lxTE1lMXY4eTJvampRdHRZd21ZUDJxcFQzYWhsQ2RBUkVkYjlocEl6cXpCTGs1QVoxQmdNRWhuZDBVa3g3SUdISXJIbFN0VTY5SmR0WldWNXRCWm5EU3drZlhEREFmMEdZUndmQU92T3doNmxpNkZRNUcyTWpJSVQ?oc=5
- Publisher: The Royalist
- Same event? **YES** (conf=1)
- Independent? **NO**
- Reputable enough? **NO**
- Extraction successful? **N/A**
- Rejection reason: `same_as_seed_url`

#### Candidate 3
- Title: Meghan Markle’s First Outing Back in U.K. Revealed - The Daily Beast
- URL: https://news.google.com/rss/articles/CBMihAFBVV95cUxPNnBDZlg0WG84QVdmRjN1RDIzWDExNnAzN3djVUN3NktDM05DT29BVXVjQnRsanBfR1g2dUpPaExqSEx4cTRmMTVHY0RaRFlxWFNhN2g4bFhtRmw0Q2Z0SllGRjNqcVF1eWQyZHlJdFdlWGZCYXo0QklnTWx6WUVHbWRXQUw?oc=5
- Publisher: The Daily Beast
- Same event? **YES** (conf=1)
- Independent? **NO**
- Reputable enough? **NO**
- Extraction successful? **N/A**
- Rejection reason: `same_as_seed_url`

#### Candidate 4
- Title: Duchess Meghan was seen at Soho Farmhouse one morning last week
- URL: https://news.google.com/rss/articles/CBMinwFBVV95cUxOSXo5QnpXenlDcnZocFdwaWVDNFVQM3pxUmhrMTRjd3JFX0IxRDVmMHZ3Q19BaHNicjhYN0Q1N2dzNDV2ZmgxQnhJYWJhdlJJTmE5c0N4Mzl0OXRGS1NEZjZuMHVzUzZjMk5QUVRkS2hwaVFCRnpxUF9iVGpEMm9vUmV4Q0l3bUR5NERMRUZIVEN4Z09ETGtjX2xlVDFYTHc?oc=5
- Publisher: celebitchy.com
- Same event? **YES** (conf=1)
- Independent? **NO**
- Reputable enough? **NO**
- Extraction successful? **N/A**
- Rejection reason: `same_as_seed_url`

### SEARCH QUERY 3
Exact query: `sighting sightings meghan star`

_No candidates returned._

### SEARCH QUERY 4
Exact query: `sighting meghan site:reuters.com OR site:apnews.com OR site:bbc.co.uk OR site:cbc.ca OR site:abc.net.au`

#### Candidate 1
- Title: Asian hornets 'established' despite sightings drop
- URL: https://news.google.com/rss/articles/CBMiXEFVX3lxTE05X1BlSjNIQmNOSENrVFVIcGZWZ1BXNzQwdFlKeUxoU1N6TExsektBaDRKVUFiU08wb18yaTFhOTlETFA3Ym5xX2d2NnVwOHVpQWZBeURKNVRCaE8x?oc=5
- Publisher: BBC
- Same event? **YES** (conf=1)
- Independent? **NO**
- Reputable enough? **YES**
- Extraction successful? **N/A**
- Rejection reason: `same_as_seed_url`

#### Candidate 2
- Title: Anger over plan to divert arts cash to reopen tip
- URL: https://news.google.com/rss/articles/CBMiXEFVX3lxTE41MFlNcHloNHlHRWR4Zkd5ZVA3bTRGaGdZVDVtamRsVVpoQXNkLWoxSkFDZWIxaW5ZaUhibmI4eFRMMXFqMXV5aVpONW1Pal9KenpucmNaMXBUOW1D?oc=5
- Publisher: BBC
- Same event? **YES** (conf=1)
- Independent? **NO**
- Reputable enough? **YES**
- Extraction successful? **N/A**
- Rejection reason: `same_as_seed_url`

#### Candidate 3
- Title: Rare butterfly spotted at Cornwall's Eden Project
- URL: https://news.google.com/rss/articles/CBMiXEFVX3lxTE43Q2picjJaY2NxSUVxZWt6YVc1QmZ4UXlINUJQWnRmeExJeXh2LXpjYkhfSXhDX2xhQjNtWHpMdGt1a0RQeHB5VG9EMVg4LUZfV0JsYzB4a0tOMnpz?oc=5
- Publisher: BBC
- Same event? **YES** (conf=1)
- Independent? **NO**
- Reputable enough? **YES**
- Extraction successful? **N/A**
- Rejection reason: `same_as_seed_url`

#### Candidate 4
- Title: 'Significant moment' for chough reintroduction scheme in Kent
- URL: https://news.google.com/rss/articles/CBMiXEFVX3lxTE1FZzdoR2RRTUNRdDV3VnJOekhBbktta3dIaUhPT0xZOXVJR1ZvMjJTMDh5LWNhUHotaTRNMGxrZUcwSzRsZmpRNU95ZFdpTHFrdjI0aHEtWUU4czRU?oc=5
- Publisher: BBC
- Same event? **YES** (conf=1)
- Independent? **NO**
- Reputable enough? **YES**
- Extraction successful? **N/A**
- Rejection reason: `same_as_seed_url`

#### Candidate 5
- Title: Warning issued after dead eels found in brook
- URL: https://news.google.com/rss/articles/CBMiXEFVX3lxTE5zX2JvaEc1MzRlYW9UVnRuelZwbVZxWmdxYWhtWnc5ZThsZ1BJZk10RmlyMjlvbkZUX01aVUJRc3lWVzRrdDh3WnB2WHRQU3Jid01oOWctN1Z4Ulkw?oc=5
- Publisher: BBC
- Same event? **YES** (conf=1)
- Independent? **NO**
- Reputable enough? **YES**
- Extraction successful? **N/A**
- Rejection reason: `same_as_seed_url`

### CONFIRMATION QUERY 5
Exact query: `"Sightings" "Meghan"`

#### Candidate 1
- Title: Sightings of Meghan at star-studded retreat fuel Cotswolds rumours
- URL: https://news.google.com/rss/articles/CBMiuAFBVV95cUxQWjNpQjRzcUlUNUE5WTFadmdmTm5YcmhqSUFzbHl1aVBqMVBqZGEzTFdzTG56dGNhYUZaRzJkRDBtc01zUVFoMi1KTFJYV1J3MEJyb19SWUl3X2JITXlMc3NuZWF1WVZzSzhIdDJNSmEyT1pWclB1NjdwS2JCR1NlTG5kX01fcDFxLUtWY0xtRmc4Wnk3Y3FvcUNMcG9tTHpXdjIxWVRWUjVoTHBGck1yZW8zYUgzbGxy?oc=5
- Publisher: The Guardian
- Same event? **YES** (conf=1)
- Independent? **NO**
- Reputable enough? **YES**
- Extraction successful? **N/A**
- Rejection reason: `same_as_seed_url`

#### Candidate 2
- Title: Why Kate Middleton and Prince William Are Staying Silent on Meghan Markle and Prince Harry’s U.K. Move - ELLE
- URL: https://news.google.com/rss/articles/CBMizAFBVV95cUxNYmdnOXozQWg1bzY5SEhhcVdPd0JYYklLZHBtVnNHTEx2bFFPV3pGVkZZU2R4Sy0yYmo4LVV2aHhFempCYVZEdEFmRXdIdU9NMmd3UWt1RFY1RTVrYk41LWl4QU41bmR2Y3BkVlVtd1Z6WHlyQTRDVWVnQ1Vlc1dUbEpkQjdVNjdiNUNvUVZ6a2lqNFRCRVN6N1dvZDJhUThNNEdzQjFadmZVNkl0NW9Td0xCR2RyZjBfR21Zc2RGYkhFR0QweElOWmUwZEE?oc=5
- Publisher: ELLE
- Same event? **YES** (conf=1)
- Independent? **NO**
- Reputable enough? **NO**
- Extraction successful? **N/A**
- Rejection reason: `same_as_seed_url`

#### Candidate 3
- Title: Meghan Markle’s First Outing Back in U.K. Revealed - The Daily Beast
- URL: https://news.google.com/rss/articles/CBMihAFBVV95cUxPNnBDZlg0WG84QVdmRjN1RDIzWDExNnAzN3djVUN3NktDM05DT29BVXVjQnRsanBfR1g2dUpPaExqSEx4cTRmMTVHY0RaRFlxWFNhN2g4bFhtRmw0Q2Z0SllGRjNqcVF1eWQyZHlJdFdlWGZCYXo0QklnTWx6WUVHbWRXQUw?oc=5
- Publisher: The Daily Beast
- Same event? **YES** (conf=1)
- Independent? **NO**
- Reputable enough? **NO**
- Extraction successful? **N/A**
- Rejection reason: `same_as_seed_url`

#### Candidate 4
- Title: Prince Harry and Meghan can help King Charles and William - but only if they do one thing - Daily Express
- URL: https://news.google.com/rss/articles/CBMiiwFBVV95cUxQMkhUeFQ3OWFDSFU1eUFrUVA0dG4yaHc0dG5lakxCbE5UU1B6Q05ncTVfdGZQTmV4Sy1mTmxtYVFZcEtBblRfNDVwV1RFcXJDX2FZN0NrdHltTEdHTkdrU1ktX3FyM1pLRVlRcDlzQ2c0aENDYWJtcHFvMDN2cUFuOEYtRHdTX0NVbUtn0gGQAUFVX3lxTE5rdDFHX0dlU05BQmJXc3BMbC1yYmRLemlPX2tTR3VqS2R0MXV5Q1hTSkM2UTk4VzBCeW9mUWN0bmZkeFR0NHBubHpIczBRV3c2SzFtVUlEMWR4MXJPMVpfdGdYYXI0bmRLYk1BX2h0WG9SOGpQVWFKWmdvMXdwell2SzNsMnQ2NFRoR2xPTFkzeA?oc=5
- Publisher: Daily Express
- Same event? **YES** (conf=1)
- Independent? **NO**
- Reputable enough? **YES**
- Extraction successful? **N/A**
- Rejection reason: `same_as_seed_url`

#### Candidate 5
- Title: Meghan Markle Reportedly Chooses Surprising Spot for First UK Outing
- URL: https://news.google.com/rss/articles/CBMiiwFBVV95cUxNMnJyOFZzUjE0eHVjNUlNWmEwSXFnemphSTlMLU5ucFFiLXRheXlYcElWQW5QTmRkVU1YZ2lnbTlDeVJoV2JlRE85ZGt5empQWVRISklpTUdRQ2tadDl5ekVnYW9leTZ5aEN0YjdCUXRfTWFyUlFrbDRERlhGbHVyU3dmZC1taVcwdTVR?oc=5
- Publisher: mandatory.com
- Same event? **YES** (conf=1)
- Independent? **NO**
- Reputable enough? **NO**
- Extraction successful? **N/A**
- Rejection reason: `same_as_seed_url`

### CONFIRMATION QUERY 6
Exact query: `"Sightings" sightings meghan studded`

#### Candidate 1
- Title: Sightings of Meghan at star-studded retreat fuel Cotswolds rumours
- URL: https://news.google.com/rss/articles/CBMiuAFBVV95cUxQWjNpQjRzcUlUNUE5WTFadmdmTm5YcmhqSUFzbHl1aVBqMVBqZGEzTFdzTG56dGNhYUZaRzJkRDBtc01zUVFoMi1KTFJYV1J3MEJyb19SWUl3X2JITXlMc3NuZWF1WVZzSzhIdDJNSmEyT1pWclB1NjdwS2JCR1NlTG5kX01fcDFxLUtWY0xtRmc4Wnk3Y3FvcUNMcG9tTHpXdjIxWVRWUjVoTHBGck1yZW8zYUgzbGxy?oc=5
- Publisher: The Guardian
- Same event? **YES** (conf=1)
- Independent? **NO**
- Reputable enough? **YES**
- Extraction successful? **N/A**
- Rejection reason: `same_as_seed_url`

### CONFIRMATION QUERY 7
Exact query: `Sightings site:reuters.com OR site:apnews.com OR site:bbc.co.uk OR site:theguardian.com OR site:abc.net.au OR site:cbc.ca OR site:npr.org`

#### Candidate 1
- Title: Sightings of Meghan at star-studded retreat fuel Cotswolds rumours
- URL: https://news.google.com/rss/articles/CBMiuAFBVV95cUxQWjNpQjRzcUlUNUE5WTFadmdmTm5YcmhqSUFzbHl1aVBqMVBqZGEzTFdzTG56dGNhYUZaRzJkRDBtc01zUVFoMi1KTFJYV1J3MEJyb19SWUl3X2JITXlMc3NuZWF1WVZzSzhIdDJNSmEyT1pWclB1NjdwS2JCR1NlTG5kX01fcDFxLUtWY0xtRmc4Wnk3Y3FvcUNMcG9tTHpXdjIxWVRWUjVoTHBGck1yZW8zYUgzbGxy?oc=5
- Publisher: The Guardian
- Same event? **YES** (conf=1)
- Independent? **NO**
- Reputable enough? **YES**
- Extraction successful? **N/A**
- Rejection reason: `same_as_seed_url`

#### Candidate 2
- Title: Asian hornets 'established' despite sightings drop
- URL: https://news.google.com/rss/articles/CBMiXEFVX3lxTE05X1BlSjNIQmNOSENrVFVIcGZWZ1BXNzQwdFlKeUxoU1N6TExsektBaDRKVUFiU08wb18yaTFhOTlETFA3Ym5xX2d2NnVwOHVpQWZBeURKNVRCaE8x?oc=5
- Publisher: BBC
- Same event? **YES** (conf=1)
- Independent? **NO**
- Reputable enough? **YES**
- Extraction successful? **N/A**
- Rejection reason: `same_as_seed_url`

#### Candidate 3
- Title: Marwell Zoo confirms a Samba sighting as capybara search continues
- URL: https://news.google.com/rss/articles/CBMiXEFVX3lxTE44U1JURm1JZjZnYjFmZkhLRUdPTXFZaklidnBwRUV5OFFWR3RLaTRHb1RuMFBucnJrengxU25aenVkT0FyMkZVanVDTHBaVFRWMFJaUGtuWDlTdzZp?oc=5
- Publisher: BBC
- Same event? **YES** (conf=1)
- Independent? **NO**
- Reputable enough? **YES**
- Extraction successful? **N/A**
- Rejection reason: `same_as_seed_url`

#### Candidate 4
- Title: Rare butterfly spotted at Cornwall's Eden Project
- URL: https://news.google.com/rss/articles/CBMiXEFVX3lxTE43Q2picjJaY2NxSUVxZWt6YVc1QmZ4UXlINUJQWnRmeExJeXh2LXpjYkhfSXhDX2xhQjNtWHpMdGt1a0RQeHB5VG9EMVg4LUZfV0JsYzB4a0tOMnpz?oc=5
- Publisher: BBC
- Same event? **YES** (conf=1)
- Independent? **NO**
- Reputable enough? **YES**
- Extraction successful? **N/A**
- Rejection reason: `same_as_seed_url`

#### Candidate 5
- Title: Beekeepers warn of Asian hornet threat and call for UK awareness campaign
- URL: https://news.google.com/rss/articles/CBMipwFBVV95cUxObXFIbmU4Tm9rRF85SjNSTXFFV2tsT1pFQnRBN21zejlQaVRoemFEeE1VS3FvNGVSWEVtNTVzdGhOMnQyX003c1VVTkZSNDNiSnBzOW1sSWZ3d0xmNkRWM29YLUE2d1Y3ZlNqNm96eVJxcUlnbUxrc0RPSENBMWdnWE1KZV9vTzY3S0lxcDF5ZmFlSUxWVHNLZFloQ01pckEtLWZhS0pzYw?oc=5
- Publisher: The Guardian
- Same event? **YES** (conf=1)
- Independent? **NO**
- Reputable enough? **YES**
- Extraction successful? **N/A**
- Rejection reason: `same_as_seed_url`

**DID A HUMAN-OBVIOUS VALID SECOND SOURCE EXIST?** **NO**
- Note: No independent reputable publishers in top search hits
- **Classification: SEARCH_QUERY_FAILURE**
- Queries did not surface independent reputable outlets

---

## Event 9: Piers Morgan Launches ‘Football Uncensored’ On YouTube After World Cup Series Scored 60M Views

**Drop reason (pipeline):** NO_SECOND_CANDIDATE_REACHED_MERGE
**Seed publisher:** Deadline (family: deadline.com)
**Seed source:** https://deadline.com/2026/09/piers-morgan-launches-football-uncensored-youtube-1237070180/

**Event spine:**
```json
{
  "eventType": "sport",
  "primaryEntities": [
    "Piers Morgan Launches",
    "Football Uncensored",
    "On YouTube After World",
    "Cup Series Scored",
    "Views. Piers Morgan Launches",
    "Views Piers Morgan Launches"
  ],
  "secondaryEntities": [
    "Views EXCLUSIVE",
    "Piers Morgan",
    "FIFA World Cup",
    "The British",
    "YouTube",
    "Piers Morgan Uncensored"
  ],
  "action": "launched",
  "object": null,
  "location": null,
  "jurisdiction": null,
  "competitionOrInstitution": "world cup",
  "eventDate": null,
  "resultOrStatus": "launched",
  "signature": "sport|comp:world cup|ent:piers morgan launches|ent2:football uncensored|act:launched|res:launched",
  "distinctiveTokens": [
    "piers",
    "morgan",
    "launches",
    "football",
    "uncensored",
    "youtube",
    "world",
    "series",
    "scored",
    "views"
  ]
}
```

### SEARCH QUERY 1
Exact query: `pier morgan 2026`

#### Candidate 1
- Title: Piers Morgan Launches ‘Football Uncensored’ On YouTube After World Cup Series Scored 60M Views - Deadline
- URL: https://news.google.com/rss/articles/CBMilAFBVV95cUxQQ3BXM3hWbHhhSDFfa3NlUkhmbUxWQk92TnNDNmFSbllfRC0tYTVFR24yeWZKdlhPSGJNUXZHRFRhUTVtMlhMR20wemxWUEdqNU9PaGdveUhMOS1QUWIxTFJMR0NtWjk4VGJDVURjMVM2Q2ppMUdtNVROYjdPR1BkRVNSeXFDRlBoQW94UU43SzFuT3dv?oc=5
- Publisher: Deadline
- Same event? **YES** (conf=1)
- Independent? **YES**
- Reputable enough? **YES**
- Extraction successful? **NO**
- Rejection reason: `extraction:unwrap_failed`
- Evidence: same_type:sport; same_competition:world cup; shared_entities:Piers Morgan Launches,Football Uncensored,On YouTube After World; strong_multi_entity_identity; same_result:launched; result_with_shared_entities; distinctive_overlap:0.91; entity_outcome_alignment

#### Candidate 2
- Title: Journalist Piers Morgan calls Lionel Messi ‘shameless’ after recent GOAT debate comment - Yahoo Sports
- URL: https://news.google.com/rss/articles/CBMijgFBVV95cUxOQU5ZSWFBMy1ZZjRmRjN6b2piSEVKQlpmRml3YnJsZnpqRDRRNUlXTVFxTWNXTmdnd2NoemloekxfRFNwVVdqVnRHTno4ZjNRclI0Q2JkUFNsM3ZzTEtXT0cwYlA3a1FSSkF0RjM1M0JXV2xzNm9aYVVxa3hhNFFCaEZGcGh0VEhOYVB5OUFR?oc=5
- Publisher: Yahoo Sports
- Same event? **NO** (conf=0.58)
- Independent? **YES**
- Reputable enough? **NO**
- Extraction successful? **N/A**
- Rejection reason: `tier_low:LOW`
- Evidence: compatible_type:sport/other; shared_entities:Piers Morgan Launches,Views. Piers Morgan Launches,Views Piers Morgan Launches; strong_multi_entity_identity

#### Candidate 3
- Title: Deported right-wing pundit says ICE has 'institutionalized' brutality - USA Today
- URL: https://news.google.com/rss/articles/CBMixAFBVV95cUxNTU9TQnJ5S2tCY1JhbldfWUpXYW5nTklhQlc1TFJRVTdCdzNGaVJ6UTdUSjVjZmI1c1Q4T3htVnpuZGhhT01ubUhYSTF1QnZPa3NLX3NOZDBmTHo5OTVjQTZoUVlUNGljR2pOcTRNTUJrbXV2MFE4Zm9nQ1RJV2ktNmtLX1JqZ0dOMmxHbV9vbGd0SzAzcHlGM3p2cWI5R2FzU0I2X1JjUE5Rd1VWOG9IRG5BcEstZWxrMGc1ZEtLMjRHZURv?oc=5
- Publisher: USA Today
- Same event? **NO** (conf=0)
- Independent? **YES**
- Reputable enough? **YES**
- Extraction successful? **NO**
- Rejection reason: `extraction:unwrap_failed`
- Evidence: compatible_type:sport/other
- Conflicts: no_shared_principal_entity; low_distinctive_overlap

#### Candidate 4
- Title: Transcript: ‘Crossed EVERY Moral Line!’ Piers Morgan vs Hamas + US-Iran War & Spain-Morocco Migration - The Singju Post
- URL: https://news.google.com/rss/articles/CBMiuAFBVV95cUxOZm5UMzVIMW90NkR3MmozdzVaMEgwcWI1TGhJVHdNUHZJbUx2WkxSd2loZDdlQ3VwLUN1UzhuSXFFcnQ2MEN4NkdRUjctc3hDWkJoaGFPb3J0bFNRUTdJWGJrcHN1d0Y0ZDJVcWRqa3JTV3pIY0lNTlR2N2NBYVRkNVk1OFR2X1hNLVdMdHdmZlZCVEFjcXRkZjJDR3JrRG9XckVWVFhha2QzYnhRUG9OMTBaYndNYWVD?oc=5
- Publisher: The Singju Post
- Same event? **NO** (conf=0.58)
- Independent? **YES**
- Reputable enough? **NO**
- Extraction successful? **N/A**
- Rejection reason: `tier_low:LOW`
- Evidence: compatible_type:sport/other; shared_entities:Piers Morgan Launches,Views. Piers Morgan Launches,Views Piers Morgan Launches; strong_multi_entity_identity

#### Candidate 5
- Title: Milo Yiannopoulos pressed by Piers Morgan over past deportation statements
- URL: https://news.google.com/rss/articles/CBMiuAFBVV95cUxPT2tLV09jcENDLXI4Y01JUWlDSHpfdkktMnFlb2Eya3ZNTnNqT0tHcTVvaFZTc29mNGp5eS1GNFdidzlfTkFRa1hLY3UtQlp3Y183NlI2WU9Ea2tvZVU0bFdyWEM0eGVLazZlb2xlLV9DMG96Q2xYOFlnSkVsOWNERVNqR2VibUk4cGw5U0ZlM2N6UEdXeTdlb21hcjhVT0hhMWJoa0NmYU9nNENxY2xvWjVieEc3MVFN?oc=5
- Publisher: The Hill
- Same event? **NO** (conf=0.58)
- Independent? **YES**
- Reputable enough? **YES**
- Extraction successful? **NO**
- Rejection reason: `extraction:unwrap_failed`
- Evidence: compatible_type:sport/other; shared_entities:Piers Morgan Launches,Views. Piers Morgan Launches,Views Piers Morgan Launches; strong_multi_entity_identity

### SEARCH QUERY 2
Exact query: `pier morgan official`

#### Candidate 1
- Title: Piers Morgan Launches ‘Football Uncensored’ On YouTube After World Cup Series Scored 60M Views - Deadline
- URL: https://news.google.com/rss/articles/CBMilAFBVV95cUxQQ3BXM3hWbHhhSDFfa3NlUkhmbUxWQk92TnNDNmFSbllfRC0tYTVFR24yeWZKdlhPSGJNUXZHRFRhUTVtMlhMR20wemxWUEdqNU9PaGdveUhMOS1QUWIxTFJMR0NtWjk4VGJDVURjMVM2Q2ppMUdtNVROYjdPR1BkRVNSeXFDRlBoQW94UU43SzFuT3dv?oc=5
- Publisher: Deadline
- Same event? **YES** (conf=1)
- Independent? **YES**
- Reputable enough? **YES**
- Extraction successful? **NO**
- Rejection reason: `extraction:unwrap_failed`
- Evidence: same_type:sport; same_competition:world cup; shared_entities:Piers Morgan Launches,Football Uncensored,On YouTube After World; strong_multi_entity_identity; same_result:launched; result_with_shared_entities; distinctive_overlap:0.91; entity_outcome_alignment

#### Candidate 2
- Title: Journalist Piers Morgan calls Lionel Messi ‘shameless’ after recent GOAT debate comment - Yahoo Sports
- URL: https://news.google.com/rss/articles/CBMijgFBVV95cUxOQU5ZSWFBMy1ZZjRmRjN6b2piSEVKQlpmRml3YnJsZnpqRDRRNUlXTVFxTWNXTmdnd2NoemloekxfRFNwVVdqVnRHTno4ZjNRclI0Q2JkUFNsM3ZzTEtXT0cwYlA3a1FSSkF0RjM1M0JXV2xzNm9aYVVxa3hhNFFCaEZGcGh0VEhOYVB5OUFR?oc=5
- Publisher: Yahoo Sports
- Same event? **NO** (conf=0.58)
- Independent? **YES**
- Reputable enough? **NO**
- Extraction successful? **N/A**
- Rejection reason: `tier_low:LOW`
- Evidence: compatible_type:sport/other; shared_entities:Piers Morgan Launches,Views. Piers Morgan Launches,Views Piers Morgan Launches; strong_multi_entity_identity

#### Candidate 3
- Title: Deported right-wing pundit says ICE has 'institutionalized' brutality - USA Today
- URL: https://news.google.com/rss/articles/CBMixAFBVV95cUxNTU9TQnJ5S2tCY1JhbldfWUpXYW5nTklhQlc1TFJRVTdCdzNGaVJ6UTdUSjVjZmI1c1Q4T3htVnpuZGhhT01ubUhYSTF1QnZPa3NLX3NOZDBmTHo5OTVjQTZoUVlUNGljR2pOcTRNTUJrbXV2MFE4Zm9nQ1RJV2ktNmtLX1JqZ0dOMmxHbV9vbGd0SzAzcHlGM3p2cWI5R2FzU0I2X1JjUE5Rd1VWOG9IRG5BcEstZWxrMGc1ZEtLMjRHZURv?oc=5
- Publisher: USA Today
- Same event? **NO** (conf=0)
- Independent? **YES**
- Reputable enough? **YES**
- Extraction successful? **NO**
- Rejection reason: `extraction:unwrap_failed`
- Evidence: compatible_type:sport/other
- Conflicts: no_shared_principal_entity; low_distinctive_overlap

#### Candidate 4
- Title: Milo Yiannopoulos pressed by Piers Morgan over past deportation statements
- URL: https://news.google.com/rss/articles/CBMiuAFBVV95cUxPT2tLV09jcENDLXI4Y01JUWlDSHpfdkktMnFlb2Eya3ZNTnNqT0tHcTVvaFZTc29mNGp5eS1GNFdidzlfTkFRa1hLY3UtQlp3Y183NlI2WU9Ea2tvZVU0bFdyWEM0eGVLazZlb2xlLV9DMG96Q2xYOFlnSkVsOWNERVNqR2VibUk4cGw5U0ZlM2N6UEdXeTdlb21hcjhVT0hhMWJoa0NmYU9nNENxY2xvWjVieEc3MVFN?oc=5
- Publisher: The Hill
- Same event? **NO** (conf=0.58)
- Independent? **YES**
- Reputable enough? **YES**
- Extraction successful? **NO**
- Rejection reason: `extraction:unwrap_failed`
- Evidence: compatible_type:sport/other; shared_entities:Piers Morgan Launches,Views. Piers Morgan Launches,Views Piers Morgan Launches; strong_multi_entity_identity

#### Candidate 5
- Title: Transcript: ‘Crossed EVERY Moral Line!’ Piers Morgan vs Hamas + US-Iran War & Spain-Morocco Migration - The Singju Post
- URL: https://news.google.com/rss/articles/CBMiuAFBVV95cUxOZm5UMzVIMW90NkR3MmozdzVaMEgwcWI1TGhJVHdNUHZJbUx2WkxSd2loZDdlQ3VwLUN1UzhuSXFFcnQ2MEN4NkdRUjctc3hDWkJoaGFPb3J0bFNRUTdJWGJrcHN1d0Y0ZDJVcWRqa3JTV3pIY0lNTlR2N2NBYVRkNVk1OFR2X1hNLVdMdHdmZlZCVEFjcXRkZjJDR3JrRG9XckVWVFhha2QzYnhRUG9OMTBaYndNYWVD?oc=5
- Publisher: The Singju Post
- Same event? **NO** (conf=0.58)
- Independent? **YES**
- Reputable enough? **NO**
- Extraction successful? **N/A**
- Rejection reason: `tier_low:LOW`
- Evidence: compatible_type:sport/other; shared_entities:Piers Morgan Launches,Views. Piers Morgan Launches,Views Piers Morgan Launches; strong_multi_entity_identity

### SEARCH QUERY 3
Exact query: `pier piers morgan launches`

_No candidates returned._

### SEARCH QUERY 4
Exact query: `pier morgan site:reuters.com OR site:apnews.com OR site:bbc.co.uk OR site:cbc.ca OR site:abc.net.au`

#### Candidate 1
- Title: Piers Morgan: It's time for Arsenal to 'divorce' Arsene Wenger
- URL: https://news.google.com/rss/articles/CBMiXEFVX3lxTFBfUjdacFVNcFRsVXp6OGJXYnNwTXhpUHdGZ3ozcGNVbUw0NHo5WGl5OGhZblB3NFZzeFlfQzVrb2tuSHRSYjdSZVRDT28weUxnajQycTFGRjdzb2xq?oc=5
- Publisher: BBC
- Same event? **NO** (conf=0.58)
- Independent? **YES**
- Reputable enough? **YES**
- Extraction successful? **NO**
- Rejection reason: `extraction:unwrap_failed`
- Evidence: compatible_type:sport/other; shared_entities:Piers Morgan Launches,Views. Piers Morgan Launches,Views Piers Morgan Launches; strong_multi_entity_identity

#### Candidate 2
- Title: Mytchett
- URL: https://news.google.com/rss/articles/CBMiY0FVX3lxTE1YRm5Ob2xTdVlveUVsdEZlMV8xVkFMOVNvMVV6RFB1OVJTMWJ3eF9YNUZ6STVjUDBtelR4T2NuNFYxTExsSFNQQUowbTZSdlVpSDlfdHZrWk1VQUZ2TnV2SXZyQQ?oc=5
- Publisher: BBC
- Same event? **NO** (conf=0)
- Independent? **YES**
- Reputable enough? **YES**
- Extraction successful? **NO**
- Rejection reason: `extraction:unwrap_failed`
- Evidence: compatible_type:sport/other
- Conflicts: no_shared_principal_entity; low_distinctive_overlap

#### Candidate 3
- Title: Young boxers hope new club can help more teens
- URL: https://news.google.com/rss/articles/CBMiXEFVX3lxTE5iT3kxSFgxWDVFVTZEU1JzZXRoRWNiWFktQVdySDB0U01CNnl3WXFsT3NCYU5vSXNKUEdWZjNVUFNMeHdJMUR1Um55MzBxS190emwxeTNwYk90S21l?oc=5
- Publisher: BBC
- Same event? **NO** (conf=0)
- Independent? **YES**
- Reputable enough? **YES**
- Extraction successful? **NO**
- Rejection reason: `extraction:unwrap_failed`
- Evidence: compatible_type:sport/other
- Conflicts: no_shared_principal_entity; low_distinctive_overlap

#### Candidate 4
- Title: Should rivers have personhood?
- URL: https://news.google.com/rss/articles/CBMiVEFVX3lxTE5OVzlXVGN2UWRZd1NjdlJkMXYzQjJSZGNrVTVIcXR5dDNWUXlMd1BTbF9jS2ZqdlZBcEdtUjAxZXowQ2JyMkhEWkdoVlBFTmFtVGpDNA?oc=5
- Publisher: BBC
- Same event? **NO** (conf=0)
- Independent? **YES**
- Reputable enough? **YES**
- Extraction successful? **NO**
- Rejection reason: `extraction:unwrap_failed`
- Evidence: compatible_type:sport/other
- Conflicts: no_shared_principal_entity; low_distinctive_overlap

#### Candidate 5
- Title: Video shows ships near Strait of Hormuz
- URL: https://news.google.com/rss/articles/CBMingFBVV95cUxNUExsTlRidGVnT0tkSml5WkNkdGF0ZWM4TDQzbnhidjYwb1dJQlpLZU5xbkhOM3VwMEhWSTZFTFNualdUNDdnVVJYVHdab2RjRmhlalc2UmRXTlRGTTgyU0liQm1VQk92QkZrSmZMV25sUk1JdGhpX1h3MlpiTkRVb3ZqMzdEWm5fWUdGTG01VE5Rc21mcmk4eHlaU2pVZw?oc=5
- Publisher: AP News
- Same event? **NO** (conf=0)
- Independent? **YES**
- Reputable enough? **YES**
- Extraction successful? **NO**
- Rejection reason: `extraction:unwrap_failed`
- Evidence: compatible_type:sport/other
- Conflicts: no_shared_principal_entity; low_distinctive_overlap

### CONFIRMATION QUERY 5
Exact query: `"Piers Morgan Launches" "Football Uncensored"`

#### Candidate 1
- Title: Piers Morgan Launches ‘Football Uncensored’ On YouTube After World Cup Series Scored 60M Views - Deadline
- URL: https://news.google.com/rss/articles/CBMilAFBVV95cUxQQ3BXM3hWbHhhSDFfa3NlUkhmbUxWQk92TnNDNmFSbllfRC0tYTVFR24yeWZKdlhPSGJNUXZHRFRhUTVtMlhMR20wemxWUEdqNU9PaGdveUhMOS1QUWIxTFJMR0NtWjk4VGJDVURjMVM2Q2ppMUdtNVROYjdPR1BkRVNSeXFDRlBoQW94UU43SzFuT3dv?oc=5
- Publisher: Deadline
- Same event? **YES** (conf=1)
- Independent? **YES**
- Reputable enough? **YES**
- Extraction successful? **NO**
- Rejection reason: `extraction:unwrap_failed`
- Evidence: same_type:sport; same_competition:world cup; shared_entities:Piers Morgan Launches,Football Uncensored,On YouTube After World; strong_multi_entity_identity; same_result:launched; result_with_shared_entities; distinctive_overlap:0.91; entity_outcome_alignment

#### Candidate 2
- Title: Piers Morgan Launches ‘Football Uncensored’ On YouTube After World Cup Series Scored 60M Views
- URL: https://news.google.com/rss/articles/CBMiYEFVX3lxTE5jTnVpZzN2NnJRcGVmdU96QUlwdF9xLWlNNTExU3UxTVZUV3R3NFFjZDFpTWdDSkpBaUpJandWOThndFpFN3BlYmotU0d2a1FkazZtQW1NZ1l2UGJpY2Y2VQ?oc=5
- Publisher: imdb.com
- Same event? **YES** (conf=1)
- Independent? **YES**
- Reputable enough? **NO**
- Extraction successful? **N/A**
- Rejection reason: `tier_low:LOW`
- Evidence: same_type:sport; same_competition:world cup; shared_entities:Piers Morgan Launches,Football Uncensored,On YouTube After World; strong_multi_entity_identity; same_result:launched; result_with_shared_entities; distinctive_overlap:1.00; entity_outcome_alignment

### CONFIRMATION QUERY 6
Exact query: `"Piers Morgan Launches" piers morgan launches`

#### Candidate 1
- Title: Piers Morgan Launches ‘Football Uncensored’ On YouTube After World Cup Series Scored 60M Views - Deadline
- URL: https://news.google.com/rss/articles/CBMilAFBVV95cUxQQ3BXM3hWbHhhSDFfa3NlUkhmbUxWQk92TnNDNmFSbllfRC0tYTVFR24yeWZKdlhPSGJNUXZHRFRhUTVtMlhMR20wemxWUEdqNU9PaGdveUhMOS1QUWIxTFJMR0NtWjk4VGJDVURjMVM2Q2ppMUdtNVROYjdPR1BkRVNSeXFDRlBoQW94UU43SzFuT3dv?oc=5
- Publisher: Deadline
- Same event? **YES** (conf=1)
- Independent? **YES**
- Reputable enough? **YES**
- Extraction successful? **NO**
- Rejection reason: `extraction:unwrap_failed`
- Evidence: same_type:sport; same_competition:world cup; shared_entities:Piers Morgan Launches,Football Uncensored,On YouTube After World; strong_multi_entity_identity; same_result:launched; result_with_shared_entities; distinctive_overlap:0.91; entity_outcome_alignment

#### Candidate 2
- Title: Piers Morgan launches blistering attack on 'whining' Harry and Meghan
- URL: https://news.google.com/rss/articles/CBMiiwFBVV95cUxQUkM5NmxCSGhNNVpBZVpUVDFTeE5Qb01jNDIxMXFWbWdBSUJJSmVuYWI3SVJUT2MtMzBNRUxXWW90bWRETkR6cmZ6em44MjdRejdUWi1aVHppSmdvMlBPRGpJblc5a1E3Tm1ITURxY053UzJ4Zi0wM2F2NGY4WFNNTDEyek9kS200Q0VZ?oc=5
- Publisher: AOL.com
- Same event? **YES** (conf=1)
- Independent? **YES**
- Reputable enough? **NO**
- Extraction successful? **N/A**
- Rejection reason: `tier_low:LOW`
- Evidence: compatible_type:sport/other; shared_entities:Piers Morgan Launches,Views. Piers Morgan Launches,Views Piers Morgan Launches; strong_multi_entity_identity; same_result:launched; result_with_shared_entities; weak_distinctive_overlap:0.20; entity_outcome_alignment

#### Candidate 3
- Title: Piers Morgan launches blistering attack on 'whining' Harry and Meghan
- URL: https://news.google.com/rss/articles/CBMiigFBVV95cUxPdmp2ZDNZV3RNV0ZRZlp5T0FjUXBRR3dBRUFLRV8xRUg4eFRsZjNTc0d0QWp0aUdQUThkM1JxV1lSZzJvYzlRZWh5cldtbDhwNm0teVR2SmthOGJQS0xCY0tmOGhKdDItdmJGRVk2Vm5qYXJ4cGwwWV8yeXlvOG84bmxLNVRGS3JnenfSAY8BQVVfeXFMT19RM3dxNE1kUkpJdlN6dFJuN1IyVFV0NGo0anE2UjN5anlTc0V6dDYxblFTbG5hMFQzNXFQdF9SNlIyd1lZUHRLdkVwNHczeTFWUEVwR0xab3p2OFFuSThOa2VwSDRPa1BWMWVpaUI3NHJNcTlPUGhYSXR5dkx5Nkd4Vy1uektUc3hrVnU0V2c?oc=5
- Publisher: the
- Same event? **YES** (conf=1)
- Independent? **YES**
- Reputable enough? **NO**
- Extraction successful? **N/A**
- Rejection reason: `tier_low:LOW`
- Evidence: compatible_type:sport/other; shared_entities:Piers Morgan Launches,Views. Piers Morgan Launches,Views Piers Morgan Launches; strong_multi_entity_identity; same_result:launched; result_with_shared_entities; weak_distinctive_overlap:0.20; entity_outcome_alignment

#### Candidate 4
- Title: Harry and Meghan may have got slap in the face from Royal ally
- URL: https://news.google.com/rss/articles/CBMikAFBVV95cUxOalZoM1MwN3RVNElGUWxIeGVxa1d1R0JZMGdWVm1ET3ZPaDhEcWl4ZER3bXlhTkVQT2dCS2FGNjVRRHg3am5oVGhuMGc0aHpMMkVUamRGMVpNaVhrSlA4ZWZsQmtubXZpeHE4cl82YURvNjVPb1l6Sk4tSUJYRkMwMDh4X3pLWTR0cmZEdjZnZ03SAZABQVVfeXFMTmpWaDNTMDd0VTRJRlFsSHhlcWtXdUdCWTBnVlZtRE92T2g4RHFpeGREd215YU5FUE9nQkthRjY1UUR4N2puaFRobjBnNGh6TDJFVGpkRjFaTWlYa0pQOGVmbEJrbm12aXhxOHJfNmFEbzY1T29ZekpOLUlCWEZDMDA4eF96S1k0dHJmRHY2Z2dN?oc=5
- Publisher: the
- Same event? **NO** (conf=0)
- Independent? **YES**
- Reputable enough? **NO**
- Extraction successful? **N/A**
- Rejection reason: `tier_low:LOW`
- Evidence: compatible_type:sport/other

#### Candidate 5
- Title: Meghan Markle's school run fears called 'nonsense' by royal expert
- URL: https://news.google.com/rss/articles/CBMiowFBVV95cUxQZ2p4NlgycnZfM1RsWnpDRndPcy1ycHkzdW5CZlltOWVYNDJ0ZVhPZzJjN2poMm50UDN0a3p4bDJpNVpHdmg1VXVKR2FfaWRRX201SENQOXZGMU9ULWFBUjJzRVd0UXZwWTFQeFdXUVMwV2dpa294aFB2M3VTWHIxMFpOQUFHbFZrc3NVUE92TEFCWk10WkZDMGIzY1VFNjFRM1dr0gGoAUFVX3lxTE04M1RnYzB4Z3JJcmR4ZS1FQ3dmcWpGX191cG1wd05wSERtQ1pSYm10QTlJS0ZqVGZaSldTMWFuYk1PdDJwUlVsRl9yRXllTi11UGJ0T2dSeGYxVVdzbEZ0WDNCZ1B4T1cyWUJVbEJLWURJemlwZ19PRU1kMERqUUtST1lxYVh1TzlLWnNtRTQ3bnNwVnZYTDZIRWVxLXlxQlRpNWJfV3VqeQ?oc=5
- Publisher: the
- Same event? **NO** (conf=0)
- Independent? **YES**
- Reputable enough? **NO**
- Extraction successful? **N/A**
- Rejection reason: `tier_low:LOW`
- Evidence: compatible_type:sport/other

### CONFIRMATION QUERY 7
Exact query: `"Piers Morgan Launches" launched`

#### Candidate 1
- Title: Piers Morgan Launches ‘Football Uncensored’ On YouTube After World Cup Series Scored 60M Views - Deadline
- URL: https://news.google.com/rss/articles/CBMilAFBVV95cUxQQ3BXM3hWbHhhSDFfa3NlUkhmbUxWQk92TnNDNmFSbllfRC0tYTVFR24yeWZKdlhPSGJNUXZHRFRhUTVtMlhMR20wemxWUEdqNU9PaGdveUhMOS1QUWIxTFJMR0NtWjk4VGJDVURjMVM2Q2ppMUdtNVROYjdPR1BkRVNSeXFDRlBoQW94UU43SzFuT3dv?oc=5
- Publisher: Deadline
- Same event? **YES** (conf=1)
- Independent? **YES**
- Reputable enough? **YES**
- Extraction successful? **NO**
- Rejection reason: `extraction:unwrap_failed`
- Evidence: same_type:sport; same_competition:world cup; shared_entities:Piers Morgan Launches,Football Uncensored,On YouTube After World; strong_multi_entity_identity; same_result:launched; result_with_shared_entities; distinctive_overlap:0.91; entity_outcome_alignment

#### Candidate 2
- Title: Piers Morgan Launches ‘Football Uncensored’ On YouTube After World Cup Series Scored 60M Views
- URL: https://news.google.com/rss/articles/CBMiYEFVX3lxTE5jTnVpZzN2NnJRcGVmdU96QUlwdF9xLWlNNTExU3UxTVZUV3R3NFFjZDFpTWdDSkpBaUpJandWOThndFpFN3BlYmotU0d2a1FkazZtQW1NZ1l2UGJpY2Y2VQ?oc=5
- Publisher: imdb.com
- Same event? **YES** (conf=1)
- Independent? **YES**
- Reputable enough? **NO**
- Extraction successful? **N/A**
- Rejection reason: `tier_low:LOW`
- Evidence: same_type:sport; same_competition:world cup; shared_entities:Piers Morgan Launches,Football Uncensored,On YouTube After World; strong_multi_entity_identity; same_result:launched; result_with_shared_entities; distinctive_overlap:1.00; entity_outcome_alignment

#### Candidate 3
- Title: Harry and Meghan may have got slap in the face from Royal ally
- URL: https://news.google.com/rss/articles/CBMikAFBVV95cUxOalZoM1MwN3RVNElGUWxIeGVxa1d1R0JZMGdWVm1ET3ZPaDhEcWl4ZER3bXlhTkVQT2dCS2FGNjVRRHg3am5oVGhuMGc0aHpMMkVUamRGMVpNaVhrSlA4ZWZsQmtubXZpeHE4cl82YURvNjVPb1l6Sk4tSUJYRkMwMDh4X3pLWTR0cmZEdjZnZ03SAZABQVVfeXFMTmpWaDNTMDd0VTRJRlFsSHhlcWtXdUdCWTBnVlZtRE92T2g4RHFpeGREd215YU5FUE9nQkthRjY1UUR4N2puaFRobjBnNGh6TDJFVGpkRjFaTWlYa0pQOGVmbEJrbm12aXhxOHJfNmFEbzY1T29ZekpOLUlCWEZDMDA4eF96S1k0dHJmRHY2Z2dN?oc=5
- Publisher: the
- Same event? **NO** (conf=0)
- Independent? **YES**
- Reputable enough? **NO**
- Extraction successful? **N/A**
- Rejection reason: `tier_low:LOW`
- Evidence: compatible_type:sport/other

**DID A HUMAN-OBVIOUS VALID SECOND SOURCE EXIST?** **YES**
- Note: Same-event independent reputable result found but extraction failed: Deadline — Piers Morgan Launches ‘Football Uncensored’ On YouTube After World Cup (extraction:unwrap_failed)
- **Classification: EXTRACTION_FAILURE**
- extraction:unwrap_failed

---

## Event 10: Israel Launches Deadly Strikes in Lebanon as Military Campaign Intensifies

**Drop reason (pipeline):** NO_SECOND_CANDIDATE_REACHED_MERGE
**Seed publisher:** Christina Goldbaum (family: nyt)
**Seed source:** https://www.nytimes.com/2026/09/07/world/middleeast/israel

**Event spine:**
```json
{
  "eventType": "other",
  "primaryEntities": [
    "Israel Launches Deadly Strikes",
    "Lebanon",
    "Military Campaign Intensifies. Israel",
    "Launches Deadly Strikes",
    "Military Campaign Intensifies Israel",
    "Military Campaign Intensifies The"
  ],
  "secondaryEntities": [
    "Lebanese",
    "Israel",
    "Israel's",
    "Hezbollah",
    "Iran-backed",
    "June. Hezbollah"
  ],
  "action": "launched",
  "object": null,
  "location": "Lebanon",
  "jurisdiction": "Lebanon",
  "competitionOrInstitution": null,
  "eventDate": "monday",
  "resultOrStatus": "died_or_killed",
  "signature": "other|ent:israel launches deadly strikes|ent2:lebanon|act:launched|res:died_or_killed|loc:lebanon|date:monday",
  "distinctiveTokens": [
    "israel",
    "launches",
    "deadly",
    "strikes",
    "lebanon",
    "military",
    "campaign",
    "intensifies"
  ]
}
```

### SEARCH QUERY 1
Exact query: `israel launche 2026`

#### Candidate 1
- Title: 2026 Iran war
- URL: https://news.google.com/rss/articles/CBMiWkFVX3lxTE5nTzlhOGZTS180cWNtVG91c2VWRVJFYlk0cW5Ba1RHUEFOSEtldU15QktQT0EzRVY1ZVdZZ0VTRHVWTVhyN1IzeU1wbmlDMUhrQ3Roc1YxcmdMUQ?oc=5
- Publisher: Britannica
- Same event? **NO** (conf=0)
- Independent? **YES**
- Reputable enough? **NO**
- Extraction successful? **N/A**
- Rejection reason: `tier_low:LOW`
- Evidence: same_type:other

#### Candidate 2
- Title: Israeli strikes kill seven in southern Lebanon
- URL: https://news.google.com/rss/articles/CBMixwFBVV95cUxPNi1QZjVMMzI3QlpNZ2pKMVNjZFNqU2RWb093aGtUS3ZmZWdBNHNjbXFMdVZZS2NkMnd3cWlQZlVqenBlRGpQdkFJSjNuMU5wVlNCa1pqNXVzV0NIRVFGc3Z6bGpMZXp3dzc1Y3dfM2xTNnZCSi0weHFlMUtaZG0yS2p6S2ZhWXRUeS0xYkFOOE5vLUlYaFJnMy1KdGh0ejFDbEpzOFRlaEs2ZG1ZY09hUW05WjhYYVBndHBtVjFIQ0szMVVOVzc4?oc=5
- Publisher: Reuters
- Same event? **NO** (conf=0.4)
- Independent? **YES**
- Reputable enough? **YES**
- Extraction successful? **NO**
- Rejection reason: `extraction:unwrap_failed`
- Evidence: compatible_type:other/crime; shared_entity:Lebanon; same_result:died_or_killed

#### Candidate 3
- Title: Teach About Iran
- URL: https://news.google.com/rss/articles/CBMilgFBVV95cUxOc0J0clBnMDBWZXFxNlpjRF9MTFE3X2dSd1FfYXctc1o4dVpjV1RPaGZKU210V0FCVXYwRDlFTVdvQVFCR0dwU19aNHJGd1IxWXJjVG1MTVRLdU1WUmF6QjZXWkxYTEdtUjBiZGlOTGZyajRaVEw2NUVGWTZmckREa1NldVI4YTZLTlE1Q1FnaFVRUEg5Wmc?oc=5
- Publisher: Council on Foreign Relations
- Same event? **NO** (conf=0)
- Independent? **YES**
- Reputable enough? **YES**
- Extraction successful? **NO**
- Rejection reason: `extraction:unwrap_failed`
- Evidence: same_type:other
- Conflicts: no_shared_principal_entity; low_distinctive_overlap

#### Candidate 4
- Title: US and Iran exchange more airstrikes, fuelling fears of wider return to hostilities
- URL: https://news.google.com/rss/articles/CBMie0FVX3lxTE9oTFc4YUVQOW5PTFpPdnR2OVVLSnV1SkxHaURzZ2VUMlR1aGMtS0lNSDVib3psQW1YMmxVeVBKM1planZCaTdES1hHb3YxdEtWWnRRU0pIMDRLbG9FRnptMV84VEpiWlNTcUZTMXNqaHc2dlRPbWdRNjJPRQ?oc=5
- Publisher: The Guardian
- Same event? **NO** (conf=0)
- Independent? **YES**
- Reputable enough? **YES**
- Extraction successful? **NO**
- Rejection reason: `extraction:unwrap_failed`
- Evidence: same_type:other
- Conflicts: no_shared_principal_entity; low_distinctive_overlap

#### Candidate 5
- Title: Vance "extremely skeptical" U.S. strike hit Iran wedding party, says he wouldn't call conflict a war
- URL: https://news.google.com/rss/articles/CBMirgFBVV95cUxPaGpwVVBCeVNvZE5lV3RCSFl0M2E1cnZlZS0wMjVSRFlrS1E5ZXFWSml2MGdKZEFMaHlSRFc1Ylc1WkRPTy1IaEpRZzFrbFpBZFJJbmw4RnVYaDJxWDFUQ3hlVk9JMUJ5Zk1HXzQ1Z2RxbVpWN2dTa3lFTzdwN3V3QjFTb20tSEdkOTRnQS10eUEwaFBQWlcxSmQwbUZxRmhCOEptYXhaTWJyNGpnV0E?oc=5
- Publisher: CBS News
- Same event? **NO** (conf=0)
- Independent? **YES**
- Reputable enough? **YES**
- Extraction successful? **NO**
- Rejection reason: `extraction:unwrap_failed`
- Evidence: same_type:other
- Conflicts: no_shared_principal_entity; low_distinctive_overlap

### SEARCH QUERY 2
Exact query: `israel launche official`

#### Candidate 1
- Title: Israel Launches Deadly Strikes in Lebanon as Military Campaign Intensifies - The New York Times
- URL: https://news.google.com/rss/articles/CBMikwFBVV95cUxQMENNcE5uNHZLQ0ZybVgyaXBQTXZZaWN6VnkzcGdjMUlFUmVramlSQXdsNWREX0VnQV9KWkpMeThYSG1kajJaUk9rc20xdGE3YW5yYk02NFVqTEdydnFPZDRGaDBpMWFwY2xXUmNQajl2bkdWNlU3OXdrc2J5VHhyMTU0NUN4Z2hxNVpWd2Y1YnZuZ0E?oc=5
- Publisher: The New York Times
- Same event? **YES** (conf=0.94)
- Independent? **NO**
- Reputable enough? **YES**
- Extraction successful? **N/A**
- Rejection reason: `syndicated_family:nyt`
- Evidence: same_type:other; shared_entities:Israel Launches Deadly Strikes,Lebanon,Military Campaign Intensifies. Israel; strong_multi_entity_identity; same_location:Lebanon; distinctive_overlap:0.80

#### Candidate 2
- Title: 2026 Iran war
- URL: https://news.google.com/rss/articles/CBMiWkFVX3lxTE5nTzlhOGZTS180cWNtVG91c2VWRVJFYlk0cW5Ba1RHUEFOSEtldU15QktQT0EzRVY1ZVdZZ0VTRHVWTVhyN1IzeU1wbmlDMUhrQ3Roc1YxcmdMUQ?oc=5
- Publisher: Britannica
- Same event? **NO** (conf=0)
- Independent? **YES**
- Reputable enough? **NO**
- Extraction successful? **N/A**
- Rejection reason: `tier_low:LOW`
- Evidence: same_type:other

#### Candidate 3
- Title: Iran warns US against Israeli attack on south Lebanon ridge held by Hezbollah, sources say
- URL: https://news.google.com/rss/articles/CBMixwFBVV95cUxOTXNYTGpEYldjZ00zSFctdU5VT1A3blcyNnhmalVSNEMwNVBEa09RWFF1Zk9ibGY2cmdmRVdid2dDbUJwaHhzcFVpVHVxUUQ1NFZRb3F2MkRHREtLZHNoSF9tZUdseGdQZ0hFdFk5eDNTT0VyQzRXLUVZYi1OanRIc3g3SE1RQUlRNGQ3TXBCbi1JZHNycUhXcHJSMXFMb21YZVNtb2cwZGVYWGQ1bGlmQTJtNHZPSi1HZU96S1QwTldxV2NLYllz?oc=5
- Publisher: Reuters
- Same event? **NO** (conf=0.28)
- Independent? **YES**
- Reputable enough? **YES**
- Extraction successful? **NO**
- Rejection reason: `extraction:unwrap_failed`
- Evidence: same_type:other; shared_entity:Lebanon

#### Candidate 4
- Title: Iran says US strike killed four at wedding in 'war crime' as US denies targeting civilians
- URL: https://news.google.com/rss/articles/CBMiWkFVX3lxTFByamU5TjBFcHB1R2ZhQ0UtQ2pKTHY1Y09IQ045YlRBNEtMUjV3MVJISGdMZ0dLZ0lzTkR3QTRNdGo2ZDBSVFdObXhySXBvNVYyeDBHLXptQXBxUQ?oc=5
- Publisher: BBC
- Same event? **NO** (conf=0)
- Independent? **YES**
- Reputable enough? **YES**
- Extraction successful? **NO**
- Rejection reason: `extraction:unwrap_failed`
- Evidence: compatible_type:other/crime; same_result:died_or_killed
- Conflicts: no_shared_principal_entity; low_distinctive_overlap

#### Candidate 5
- Title: Vance "extremely skeptical" U.S. strike hit Iran wedding party, says he wouldn't call conflict a war
- URL: https://news.google.com/rss/articles/CBMirgFBVV95cUxPaGpwVVBCeVNvZE5lV3RCSFl0M2E1cnZlZS0wMjVSRFlrS1E5ZXFWSml2MGdKZEFMaHlSRFc1Ylc1WkRPTy1IaEpRZzFrbFpBZFJJbmw4RnVYaDJxWDFUQ3hlVk9JMUJ5Zk1HXzQ1Z2RxbVpWN2dTa3lFTzdwN3V3QjFTb20tSEdkOTRnQS10eUEwaFBQWlcxSmQwbUZxRmhCOEptYXhaTWJyNGpnV0E?oc=5
- Publisher: CBS News
- Same event? **NO** (conf=0)
- Independent? **YES**
- Reputable enough? **YES**
- Extraction successful? **NO**
- Rejection reason: `extraction:unwrap_failed`
- Evidence: same_type:other
- Conflicts: no_shared_principal_entity; low_distinctive_overlap

### SEARCH QUERY 3
Exact query: `israel launches deadly strikes`

#### Candidate 1
- Title: Israel Launches Deadly Strikes in Lebanon as Military Campaign Intensifies - The New York Times
- URL: https://news.google.com/rss/articles/CBMikwFBVV95cUxQMENNcE5uNHZLQ0ZybVgyaXBQTXZZaWN6VnkzcGdjMUlFUmVramlSQXdsNWREX0VnQV9KWkpMeThYSG1kajJaUk9rc20xdGE3YW5yYk02NFVqTEdydnFPZDRGaDBpMWFwY2xXUmNQajl2bkdWNlU3OXdrc2J5VHhyMTU0NUN4Z2hxNVpWd2Y1YnZuZ0E?oc=5
- Publisher: The New York Times
- Same event? **YES** (conf=0.94)
- Independent? **NO**
- Reputable enough? **YES**
- Extraction successful? **N/A**
- Rejection reason: `syndicated_family:nyt`
- Evidence: same_type:other; shared_entities:Israel Launches Deadly Strikes,Lebanon,Military Campaign Intensifies. Israel; strong_multi_entity_identity; same_location:Lebanon; distinctive_overlap:0.80

#### Candidate 2
- Title: Israeli strikes kill seven in southern Lebanon
- URL: https://news.google.com/rss/articles/CBMixwFBVV95cUxPNi1QZjVMMzI3QlpNZ2pKMVNjZFNqU2RWb093aGtUS3ZmZWdBNHNjbXFMdVZZS2NkMnd3cWlQZlVqenBlRGpQdkFJSjNuMU5wVlNCa1pqNXVzV0NIRVFGc3Z6bGpMZXp3dzc1Y3dfM2xTNnZCSi0weHFlMUtaZG0yS2p6S2ZhWXRUeS0xYkFOOE5vLUlYaFJnMy1KdGh0ejFDbEpzOFRlaEs2ZG1ZY09hUW05WjhYYVBndHBtVjFIQ0szMVVOVzc4?oc=5
- Publisher: Reuters
- Same event? **NO** (conf=0.4)
- Independent? **YES**
- Reputable enough? **YES**
- Extraction successful? **NO**
- Rejection reason: `extraction:unwrap_failed`
- Evidence: compatible_type:other/crime; shared_entity:Lebanon; same_result:died_or_killed

#### Candidate 3
- Title: Israel launches deadly strike on southern Lebanon - Modern Ghana
- URL: https://news.google.com/rss/articles/CBMiX0FVX3lxTE04RmVCTml3RkM4RGR1X2JqQ091aXBnaWk5aFNtaEFFUWV4Qng0elBRZVNRNjJtN3NfY3NaZGFqcHlPai1FY1hWYmpkOFMzaV93ZXNnSVFWelZvVkl3WmdB0gFcQVVfeXFMT1VQTV8xa0tiQU1iVFp1NVFCdWVxZWJfY2xfdkpKUFRFaGVGMTQzUmx6alBkZzcxR3ZqbnZWZnNFN2pNVUxJdkdKVTlWYzMyeEFEVnd4bk13Z1otT04?oc=5
- Publisher: Modern Ghana
- Same event? **NO** (conf=0.7)
- Independent? **YES**
- Reputable enough? **NO**
- Extraction successful? **N/A**
- Rejection reason: `tier_low:LOW`
- Evidence: same_type:other; shared_entities:Israel Launches Deadly Strikes,Lebanon,Military Campaign Intensifies. Israel; strong_multi_entity_identity; weak_distinctive_overlap:0.33

#### Candidate 4
- Title: Lebanon says Israel conducts wave of deadly strikes - Yahoo News Singapore
- URL: https://news.google.com/rss/articles/CBMie0FVX3lxTFBXTnZNRnRfWnllSWxRdEZvMTFsbHZNVFN6Qlg5WFNaRHh1YVJNa3B3Q19hMS1CZDN4VGg0Z2NhRk1RSGx2aTREQ1JLY1JYNEFsSjhaYXZlaTR4Q2d3QkVPeTg3MXRUNnQ1WERpX0FIQ3pBU2ZucVI2cnVBaw?oc=5
- Publisher: Yahoo News Singapore
- Same event? **YES** (conf=0.8)
- Independent? **YES**
- Reputable enough? **YES**
- Extraction successful? **NO**
- Rejection reason: `extraction:unwrap_failed`
- Evidence: same_type:other; shared_entities:Israel Launches Deadly Strikes,Lebanon,Military Campaign Intensifies. Israel; strong_multi_entity_identity; distinctive_overlap:0.36

#### Candidate 5
- Title: Iran claims attacks on Bahrain, Jordan, Iraq after US strikes kill 11
- URL: https://news.google.com/rss/articles/CBMijwFBVV95cUxQY1VIcWhXU2JEN0F2MFR6UHNxbHQ4WG02cWVRVzVEaW5lS3lveTJaMUc4c2RIWEhOeEl3QUF3NnUtQzN2Q2VUQTczcmdGNmU5Y3I1XzJTSTRwU1RBQTFvSDBfSjlZMHRxMlM5TDhlcE1XNVlUclB5VUdNQlZmYWExbWlaUEZmWkFrQ2tyTy1pY9IBlAFBVV95cUxNbVdoa0dFUldPbnNjTlNaZUJGVHprRGpUOWNieWtoQ1QtQTBoZktQUnlMbkFpT2sycnAyV2VYYVo0dE51Q3VVWUxsUU5sRnhCcHIxVnB1US1haS1Xck9LVUZfV2JqM3NfWVVpa0hGdXh6OFNrd1J5b2hsWjJZTU54cDBlLTBnMXZjYURyeVltVGJINVB1?oc=5
- Publisher: Al Jazeera
- Same event? **NO** (conf=0)
- Independent? **YES**
- Reputable enough? **YES**
- Extraction successful? **NO**
- Rejection reason: `extraction:unwrap_failed`
- Evidence: compatible_type:other/crime; same_result:died_or_killed
- Conflicts: no_shared_principal_entity; low_distinctive_overlap

### SEARCH QUERY 4
Exact query: `israel launche site:reuters.com OR site:apnews.com OR site:bbc.co.uk OR site:cbc.ca OR site:abc.net.au`

#### Candidate 1
- Title: Israeli strikes kill seven in southern Lebanon
- URL: https://news.google.com/rss/articles/CBMixwFBVV95cUxPNi1QZjVMMzI3QlpNZ2pKMVNjZFNqU2RWb093aGtUS3ZmZWdBNHNjbXFMdVZZS2NkMnd3cWlQZlVqenBlRGpQdkFJSjNuMU5wVlNCa1pqNXVzV0NIRVFGc3Z6bGpMZXp3dzc1Y3dfM2xTNnZCSi0weHFlMUtaZG0yS2p6S2ZhWXRUeS0xYkFOOE5vLUlYaFJnMy1KdGh0ejFDbEpzOFRlaEs2ZG1ZY09hUW05WjhYYVBndHBtVjFIQ0szMVVOVzc4?oc=5
- Publisher: Reuters
- Same event? **NO** (conf=0.4)
- Independent? **YES**
- Reputable enough? **YES**
- Extraction successful? **NO**
- Rejection reason: `extraction:unwrap_failed`
- Evidence: compatible_type:other/crime; shared_entity:Lebanon; same_result:died_or_killed

#### Candidate 2
- Title: Israel says it strikes southern Lebanon after Hezbollah drone launch
- URL: https://news.google.com/rss/articles/CBMivwFBVV95cUxQY2dOV1l1QTdWZWR1S3p6cVMzb01JV2dhV3d5OVRfTzZ1RXZOLXJ0Z2lEU2lLemhDVklwS0x0c2xPRWdzZG1sT2owUHZkVjF5dEFQU1FMVmwzSUFPbUJBLUkzd01DcnVXNVRsZVhKUk9DenpjMWZ1aFBTOThRMWdQWHJtdlM5VWYwT3MyNVJmazlzb3B6dHJzXzI5QnZqTzhROENzMUpKMXhnVDZob25fWkItbnhTUEZSM0Ezb0hYYw?oc=5
- Publisher: Reuters
- Same event? **NO** (conf=0.7)
- Independent? **YES**
- Reputable enough? **YES**
- Extraction successful? **NO**
- Rejection reason: `extraction:unwrap_failed`
- Evidence: same_type:other; shared_entities:Israel Launches Deadly Strikes,Lebanon,Military Campaign Intensifies. Israel; strong_multi_entity_identity; weak_distinctive_overlap:0.23

#### Candidate 3
- Title: Iran warns US against Israeli attack on south Lebanon ridge held by Hezbollah, sources say
- URL: https://news.google.com/rss/articles/CBMixwFBVV95cUxOTXNYTGpEYldjZ00zSFctdU5VT1A3blcyNnhmalVSNEMwNVBEa09RWFF1Zk9ibGY2cmdmRVdid2dDbUJwaHhzcFVpVHVxUUQ1NFZRb3F2MkRHREtLZHNoSF9tZUdseGdQZ0hFdFk5eDNTT0VyQzRXLUVZYi1OanRIc3g3SE1RQUlRNGQ3TXBCbi1JZHNycUhXcHJSMXFMb21YZVNtb2cwZGVYWGQ1bGlmQTJtNHZPSi1HZU96S1QwTldxV2NLYllz?oc=5
- Publisher: Reuters
- Same event? **NO** (conf=0.28)
- Independent? **YES**
- Reputable enough? **YES**
- Extraction successful? **NO**
- Rejection reason: `extraction:unwrap_failed`
- Evidence: same_type:other; shared_entity:Lebanon

#### Candidate 4
- Title: Berlin launches crisis response after hackers publish stolen data
- URL: https://news.google.com/rss/articles/CBMiqwFBVV95cUxPMWpiamMtMTlEdUI0amU3Wjk2Rkt1SGdtVkFOZXRtVDY0ZXhXNTJFQVJBZnB0WEowZjFtM1luUUl5dnZnODFCTEV1ai1fR2dMZ1VmWl9BaUhOM2NNakhQWDVaV291ejU4YXpZcy1hMHVaZksydW90c25HOFp2UHlLbXU0SlVMcGJMTzF0VzBNZlZack40WjJUaGREY3g3TVBuZm5EWHFaNTRxdk0?oc=5
- Publisher: Reuters
- Same event? **NO** (conf=0)
- Independent? **YES**
- Reputable enough? **YES**
- Extraction successful? **NO**
- Rejection reason: `extraction:unwrap_failed`
- Evidence: same_type:other
- Conflicts: no_shared_principal_entity; low_distinctive_overlap

#### Candidate 5
- Title: German space rocket reaches orbit in Europe's first commercial launch
- URL: https://news.google.com/rss/articles/CBMiogFBVV95cUxNSWtGQzdRb3BkZlNlZXdoamc5LU9Qc1RTaFJYNjJzemV0NU9ONDVmM0JFTW5wRWNvbW43LTRhOEw0cmZkcDFsUDFRd2lXSHk2dV9sOHNTcTdZRWFBTXN2VmlMRkRZTzdIX1lOZUFUMm9wWXQwUmpRanowbERtLWJnRWc1dGQ2dFdCNXJOU3NjYjhJeWR2c0xsWUZxZzlJZ0hVVHc?oc=5
- Publisher: Reuters
- Same event? **NO** (conf=0)
- Independent? **YES**
- Reputable enough? **YES**
- Extraction successful? **NO**
- Rejection reason: `extraction:unwrap_failed`
- Evidence: same_type:other
- Conflicts: no_shared_principal_entity; low_distinctive_overlap

### CONFIRMATION QUERY 5
Exact query: `"Israel Launches Deadly Strikes" "Lebanon"`

#### Candidate 1
- Title: Israel Launches Deadly Strikes in Lebanon as Military Campaign Intensifies - The New York Times
- URL: https://news.google.com/rss/articles/CBMikwFBVV95cUxQMENNcE5uNHZLQ0ZybVgyaXBQTXZZaWN6VnkzcGdjMUlFUmVramlSQXdsNWREX0VnQV9KWkpMeThYSG1kajJaUk9rc20xdGE3YW5yYk02NFVqTEdydnFPZDRGaDBpMWFwY2xXUmNQajl2bkdWNlU3OXdrc2J5VHhyMTU0NUN4Z2hxNVpWd2Y1YnZuZ0E?oc=5
- Publisher: The New York Times
- Same event? **YES** (conf=0.94)
- Independent? **NO**
- Reputable enough? **YES**
- Extraction successful? **N/A**
- Rejection reason: `syndicated_family:nyt`
- Evidence: same_type:other; shared_entities:Israel Launches Deadly Strikes,Lebanon,Military Campaign Intensifies. Israel; strong_multi_entity_identity; same_location:Lebanon; distinctive_overlap:0.80

#### Candidate 2
- Title: Lake Ontario Is One of Many Bodies of Water Caught in a Naming Fight - The New York Times
- URL: https://news.google.com/rss/articles/CBMitgFBVV95cUxOaGJsNzF1Y1h1NGtKM3h5ci1Vd3JlUHYtR3h4cE9UR09fREt6d3YzSHJOaGYwMF9HWE1yaTRvTjktWkVUclFnLXpLY21UcUk2VUpiQ1BQenZ2MTA5VmZtQ1NPYTBYZnl5SktOSHNNdE5YNEhTVHoxSmw3LVlKVjEwczhaWlhadWptOUJNMUc1OFV0N3BDUUxCbkdoS29hdjdBZWxEQW5pMEpkSmdIbnhGYktTQUx4dw?oc=5
- Publisher: The New York Times
- Same event? **NO** (conf=0)
- Independent? **NO**
- Reputable enough? **YES**
- Extraction successful? **N/A**
- Rejection reason: `syndicated_family:nyt`
- Evidence: same_type:other
- Conflicts: no_shared_principal_entity; low_distinctive_overlap

### CONFIRMATION QUERY 6
Exact query: `"Israel Launches Deadly Strikes" israel launches deadly`

#### Candidate 1
- Title: Israel Launches Deadly Strikes in Lebanon as Military Campaign Intensifies - The New York Times
- URL: https://news.google.com/rss/articles/CBMikwFBVV95cUxQMENNcE5uNHZLQ0ZybVgyaXBQTXZZaWN6VnkzcGdjMUlFUmVramlSQXdsNWREX0VnQV9KWkpMeThYSG1kajJaUk9rc20xdGE3YW5yYk02NFVqTEdydnFPZDRGaDBpMWFwY2xXUmNQajl2bkdWNlU3OXdrc2J5VHhyMTU0NUN4Z2hxNVpWd2Y1YnZuZ0E?oc=5
- Publisher: The New York Times
- Same event? **YES** (conf=0.94)
- Independent? **NO**
- Reputable enough? **YES**
- Extraction successful? **N/A**
- Rejection reason: `syndicated_family:nyt`
- Evidence: same_type:other; shared_entities:Israel Launches Deadly Strikes,Lebanon,Military Campaign Intensifies. Israel; strong_multi_entity_identity; same_location:Lebanon; distinctive_overlap:0.80

#### Candidate 2
- Title: Lake Ontario Is One of Many Bodies of Water Caught in a Naming Fight - The New York Times
- URL: https://news.google.com/rss/articles/CBMitgFBVV95cUxOaGJsNzF1Y1h1NGtKM3h5ci1Vd3JlUHYtR3h4cE9UR09fREt6d3YzSHJOaGYwMF9HWE1yaTRvTjktWkVUclFnLXpLY21UcUk2VUpiQ1BQenZ2MTA5VmZtQ1NPYTBYZnl5SktOSHNNdE5YNEhTVHoxSmw3LVlKVjEwczhaWlhadWptOUJNMUc1OFV0N3BDUUxCbkdoS29hdjdBZWxEQW5pMEpkSmdIbnhGYktTQUx4dw?oc=5
- Publisher: The New York Times
- Same event? **NO** (conf=0)
- Independent? **NO**
- Reputable enough? **YES**
- Extraction successful? **N/A**
- Rejection reason: `syndicated_family:nyt`
- Evidence: same_type:other
- Conflicts: no_shared_principal_entity; low_distinctive_overlap

### CONFIRMATION QUERY 7
Exact query: `"Israel Launches Deadly Strikes" died_or_killed`

_No candidates returned._

**DID A HUMAN-OBVIOUS VALID SECOND SOURCE EXIST?** **YES**
- Note: Same-event independent reputable result found but extraction failed: Yahoo News Singapore — Lebanon says Israel conducts wave of deadly strikes - Yahoo News Singa (extraction:unwrap_failed)
- **Classification: EXTRACTION_FAILURE**
- extraction:unwrap_failed

---

## Search query construction audit

Current `buildEventSearchQueries` builds from:
1. Title-case entity spans + cluster.entities (often headline fragments / truncated stems)
2. Year token (default **2026** even when not in title)
3. Desk-specific `site:` filters (gov/sports/wires)
4. Confirmation queries: quoted entities + keywords + wire `site:` OR list

### Concrete bad queries observed in this sample

| Event | Query produced | Problem |
|-------|----------------|---------|
| Airline ranking | `this best 2026` | Stop-ish title words + year; not an event |
| Airline ranking | `this best site:gov…` | Wrong desk; gov sites irrelevant |
| Israel/Lebanon | `israel launche 2026` | Truncated verb stem + year noise |
| Hurricane Lowell | `hurricane warn 2026` | Truncated action; missing Lowell/Kauai/date |
| Confirmation | `"Israel Launches Deadly Strikes" died_or_killed` | Quotes entire headline chunk + internal predicate label; often zero hits |

### What good queries should look like (not implemented this pass)

- Hurricane: `Hurricane Lowell Hawaii warning Kauai`, `National Hurricane Center Lowell Hawaii`
- Lebanon: `Israel strikes Lebanon September 2026`, `Lebanon Israeli bombardment casualties`
- Pakistan cricket: `Pakistan cricket board player conduct investigation England`
- Avoid copying 18-word headlines; prefer entity + action + place + distinctive ID

### Diversification gap

- Search is almost entirely **Google News RSS** → candidates are wrappers.
- When seed is already a major outlet, confirmation `site:reuters OR bbc OR …` often returns empty or same syndication family.
- Ranking is still effectively “RSS order / scrape preference,” not same-event × independence × extractability.

### Extractability gap

- **99** candidate evaluations failed at `extraction:unwrap_failed`.
- Until Google News → publisher URL resolution succeeds (or search returns direct publisher URLs), third-source loops cannot recover even when a human-obvious second source is listed in the RSS titles.

**Not tuned in this pass** — diagnosis only.
