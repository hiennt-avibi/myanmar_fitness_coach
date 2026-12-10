# Catalog upgrade — 2026-11-15

Myanmar release `20261115T015726Z` compiled successfully but could not start: seeding a new forearm plank hit the `(source, sourceId)` unique constraint. The existing `curated-plank` row had already become High plank / `high-plank`, while its sourceId remained `forearm-plank` and normalizedName remained `forearm plank`. A fresh database cannot reproduce this historical state.

The seed transaction now reconciles both unique keys for existing `mingalar-curation` records by stable ID before upserting the catalog. It keeps exercise IDs and user references, and leaves imported-source records alone. The database is not reset. The prior release was restored while preparing the fix; intermediate candidate `20261115T020414Z` was cancelled before activation after discovering the stale normalizedName too.

Final Myanmar release `20261115T020601Z`, archive SHA-256 `bcd16dc701eb7705941c0c75f84ea8da7ab496e1873fbe67961ded003fac5c90`, passed build/TypeScript and an offline disposable database regression:

```sh
docker run --rm --network none --entrypoint python3 mingalar-fitness:20261115T020601Z scripts/verify-seed-upgrade.py
```

PASS: upgrade with both historical keys, repeat seed, stable exercise IDs, unrelated-record retention, SQLite integrity/foreign keys. This fixture mounts no production data. Startup then seeded the actual durable database successfully and both Fitness containers became healthy.

Workspace `python scripts/verify-catalog-release.py` passed read-only live checks:90 exercises, both plank identities correct,12 new clips and10 mirror files present, SQLite integrity/foreign keys valid, current release correct. Public homepage, plan poster, a mirrored heel-digs video and forearm-plank video returned200 with expected content types. User data retained; no Modal or AI Chat changes. Full suites, listening and browser workout playback were not rerun for this deployment. Evidence: workspace `evidence/nov15-catalog-fix-{stage,server}.txt`, `evidence/nov15-catalog-live.json`.
