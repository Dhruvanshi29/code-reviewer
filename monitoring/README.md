# Monitoring assets

This directory contains ready-to-import dashboards and observability configuration.

## Files

- `grafana-dashboard.json` — Grafana dashboard covering HTTP throughput, p50/p95/p99 latency, error rate, the LLM circuit-breaker state, cache hit ratio and cost per hour. Import via **Dashboards → Import → Upload JSON**.

## Metrics source

The backend exposes Prometheus metrics at `/metrics` via `prometheus-fastapi-instrumentator`. Custom LLM metrics are emitted alongside audit records; the dashboard queries expect the following series (create matching Prometheus recording rules if you don't already surface them):

- `llm_circuit_state` (0=CLOSED, 1=HALF_OPEN, 2=OPEN)
- `llm_cache_hits_total`, `llm_cache_misses_total`
- `llm_cost_usd_total`

If you don't emit these yet, wire small `prometheus_client.Gauge` / `Counter` instances into `services/circuit_breaker.py`, `services/cache_service.py` and `services/llm_metrics.py`.
