-- Append-only metered events (idempotent on the Kafka event id) ...
create table usage_events (
    event_id    uuid primary key,
    org_id      uuid             not null,
    metric      text             not null,
    quantity    double precision not null,
    dimensions  jsonb            not null default '{}',
    source      text,
    occurred_at timestamptz      not null
);
create index usage_events_org_time_idx on usage_events (org_id, occurred_at desc);

-- ... and daily rollups maintained in the same transaction, so summaries never scan raw events.
create table usage_daily (
    org_id uuid             not null,
    day    date             not null,
    metric text             not null,
    total  double precision not null default 0,
    events bigint           not null default 0,
    primary key (org_id, day, metric)
);
