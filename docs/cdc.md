# CDC (Debezium → Kafka → lakehouse) — future/optional, NOT running

Status: **docs only.** Nothing in this file is running in the preview.
What *is* implemented today is the **transactional outbox**: every order
creation and status change writes a `d1_outbox` row in the same Postgres
transaction as the data change (`lib/backend.js`, `db/schema.sql`). That
is the correct starting point — events are never lost even if a downstream
system is down, and no Kafka is needed until scale demands it.

## When to switch CDC on

Only when one of these becomes real: search index must update in seconds
from many writers, analytics/lakehouse (S3 + Apache Hudi/Iceberg) is
needed, or multiple services consume order/inventory events. For a
village-scale store, polling `d1_outbox WHERE published_at IS NULL` from
a small relay job is enough and far cheaper to operate.

## Planned shape (all Apache-2.0)

```
Postgres (WAL, logical replication)
  └─ Debezium Postgres connector (quay.io/debezium/connect)
       └─ Kafka topics: d1.public.d1_orders, d1.public.d1_inventory,
          d1.public.d1_outbox
            ├─ OpenSearch sink (catalog/stock freshness)
            ├─ cache invalidation consumer (Valkey/Redis)
            └─ S3 + Hudi/Iceberg sink (cold analytics) — later
```

Licences: Debezium Apache-2.0, Apache Kafka Apache-2.0. (Confluent
Platform add-ons have separate terms — not used here.)

## Local experiment (docker profile)

```bash
docker compose --profile cdc up -d   # adds kafka + debezium (local only)
```

Postgres must allow logical replication (`wal_level=logical`) — the
compose Postgres does not set this by default, so add it before expecting
the connector to stream. Example connector registration (local only,
throwaway credentials matching compose):

```bash
curl -X POST http://localhost:8083/connectors -H 'Content-Type: application/json' -d '{
  "name": "devapatlaone-postgres",
  "config": {
    "connector.class": "io.debezium.connector.postgresql.PostgresConnector",
    "database.hostname": "postgres",
    "database.port": "5432",
    "database.user": "devapatlaone",
    "database.password": "devapatlaone",
    "database.dbname": "devapatlaone",
    "topic.prefix": "d1",
    "table.include.list": "public.d1_orders,public.d1_inventory,public.d1_outbox",
    "plugin.name": "pgoutput"
  }
}'
```

## Honest limits

- No Kafka/Debezium in the free hosted plan (no free managed tier that
  fits); this is a self-host/later step.
- The outbox relay (poll + publish + mark `published_at`) is not built
  yet — it is a small job to add when a consumer exists.
- Exactly-once delivery to sinks needs idempotent consumers keyed by
  `d1_outbox.id` / order id; design for at-least-once.
