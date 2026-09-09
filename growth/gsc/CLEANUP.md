# GSC keep-list cleanup

Keep criterion (from Search Console Pages export):
- any clicks, OR
- impressions ≥ 10

Result: **68** news URLs in keep list (**65** present in DB).

## Database (2026-09-07)

- Before: **5777** articles
- Deleted non-keepers: **5712**
- Remaining: **65** published keepers
- Missing from DB (never imported / slug mismatch): 3
  - `credicorp-10000-credit-backed-vehicles-ile-ife-national-mobility-programme`
  - `ipob-threatens-2027-election-boycott-kanu-case-delay`
  - `xis-egypt-visit-signals-chinas-growing-mideast-ambitions`
- Vultr ingest timer **stopped**

Publishing: **stopped** (`KEEP_MODE` + ingest short-circuit).  
Site: non-keepers hard **404** + `noindex`.
