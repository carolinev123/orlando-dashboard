# Orlando Community Dashboard (unofficial prototype)

Not a City of Orlando website. Resident-made design prototype.

## Run it
    python3 -m http.server 8765 --directory .
then open http://127.0.0.1:8765

To use the "Happening in <neighborhood>" link to the companion events page, serve the parent folder instead (python3 -m http.server 8766 from the folder that holds orlando-dashboard/ and orlando-events/) and open http://127.0.0.1:8766/orlando-dashboard/. See ../orlando-events/README.md.

## What's real and what's sample
Real (source and date shown on every card):
- Code complaints: City of Orlando Open Data, Code Enforcement Cases (k6e8-nw6w), updated 2026-12-21. Resident-reported cases opened 2025-12-01 to 2026-11-30 that are closed; median days to resolve. Business tax, ticket and towing cases are left out.
- Building permits: City of Orlando Open Data, Permit Applications (ryhf-m453), updated 2026-12-20. Median calendar days from processed_date to issue_permit_date (the dataset's day_to_issuance field is empty).
- Traffic safety: 2025 Vision Zero Progress Report (Oct 2025): 20 deadly + 94 serious-injury crashes in 2024, about a 40% drop from 2020. Citywide only.
- Street closures: City of Orlando "View Road Closures" notices (https://www.orlando.gov/Parking-Transportation/View-Road-Closures) combined with the GIS layers behind the city's road closure map (Traffic_Control/Road_Closures_Public_Viewing_Layers), downloaded 2026-12-23. Each closed street is placed in a neighborhood by its map line; notices without a map line are placed by the neighborhood named in their title or address. A few closures outside the neighborhood boundaries (for example Lake Nona and I-4) appear only under "Other closures across Orlando". Closures that have ended are hidden. Every entry links to its official city notice or to the city's closure map.
- Neighborhood income and racial makeup: ACS 2020-2024 5-year (B19013, B03002) via Census Reporter, area-weighted from tracts to the city's neighborhood boundaries (yskk-n7cw).

Sample (made up, labeled "Sample data" in the UI): trash, potholes, parks, fire response, affordable homes, all four "Life in the neighborhood" cards, every "What neighbors say" result, every "Next step", and check-in results.

## Rebuild the data
tools/build_closures.py (run from this folder, standard library only) downloads current closures from the two city sources above and writes closures.js; the page shows the download date. On GitHub, .github/workflows/refresh-closures.yml runs it every morning at 10:00 UTC (5:00 AM Orlando, 6:00 AM in daylight saving time) and commits closures.js when it changes, which republishes the site. To run it by hand, open the repository's Actions tab, choose "Refresh street closures" and select "Run workflow". If the city's site can't be reached, the run fails, GitHub emails the repository owner, and the last good copy stays live. It never requests the contact names, emails or phone numbers the map service holds.

tools/build_data.py takes a folder of raw downloads and writes data.js (needs shapely). The output holds only neighborhood-level figures and street number ranges, no individual records.

## Privacy in this prototype
Nothing is sent anywhere. Ratings, comments, check-ins, optional demographics and visit history are kept in the browser's localStorage and can be removed with "Delete my answers".
