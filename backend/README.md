# Backend

Quarkus 3.40, Java 21, PostgreSQL, Flyway.

```bash
../scripts/db-start.sh        # database (without Docker)
mvn quarkus:dev               # profile dev: http://localhost:8080, seed is loaded on start
mvn test                      # all tests (profile test), in four groups side by side
mvn test -Dtest=AbsencesTest,TeamsTest   # some classes, in one JVM
mvn verify -Pcoverage         # all tests with the coverage gate, report in target/site/jacoco (as in scripts/test.sh)
mvn quarkus:test              # continuous testing: reruns the tests a saved class touches
```

- Test databases (E-257): up to four JVMs run the four test groups (default: half the CPU threads, `-Dtest.forks=2` for two; docs/architecture.md), each on a database of its own next to the configured one: with `STV_DB_URL=jdbc:postgresql://localhost:5432/stv_test` they are `stv_test_fork1`, `stv_test_fork2`, … `ForkDatabase` creates them by itself (the role needs `CREATEDB`) and builds them again when the migrations changed, for example on another branch. The database of `STV_DB_URL` itself is not touched. They may be dropped at any time. Two test runs at the same time need different `STV_DB_URL`s. In the IDE and with `mvn quarkus:test` the tests run directly on `STV_DB_URL`; for a database made by hand switch off the wait for the disk: `alter database stv_test set synchronous_commit = off` (never for the server, and never for data that must survive)
- Reset: `POST /api/test/reset` runs the seed once per start of the app and restores a copy of it after that (`SeedSnapshot`, schema `seed_snapshot`), only in the tables that were written
- Modules: one package per module directly below `ch.stvbero.platform` (`core`, `notification`, `attendance`, `swissunihockey`, `driver`, `statistics`, `testsupport`). What may depend on what is in `../modules.json`; the tests in `src/test/java/ch/stvbero/platform/architecture` enforce it together with the conventions and the class size (docs/architecture.md)

- Migrations: `src/main/resources/db/migration` (never change existing ones, always add a new version; one-time exception: F-10 rewrote them in English, so a local database from before F-10 needs `../scripts/db-start.sh reset`)
- Seed: `ch.stvbero.platform.testsupport.Seed` (docs/test-data.md)
- Swagger UI: http://localhost:8080/q/swagger-ui · OpenAPI: http://localhost:8080/q/openapi
