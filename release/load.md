# Local API benchmark

Disposable SQLite, loopback HTTP, v24.24.0. Equal mix of /campaigns.json, /discoveries.json, /play/campaigns.json, /play/brands.json, /healthz. Latency includes reading and parsing JSON. No TLS, proxy or production database.

Workers | Requests | Errors | Requests/s | p50 ms | p95 ms | p99 ms
---|---|---|---|---|---|---
10 | 1000 | 0 | 907 | 8.6 | 26.8 | 38.6
50 | 1000 | 0 | 1150 | 41.0 | 70.2 | 81.2
