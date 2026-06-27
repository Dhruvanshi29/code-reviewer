CREATE TABLE IF NOT EXISTS knowledge_graph_snapshots (
    id UUID PRIMARY KEY,
    repository_key TEXT NOT NULL,
    repository_url TEXT NOT NULL DEFAULT '',
    node_count INTEGER NOT NULL DEFAULT 0,
    edge_count INTEGER NOT NULL DEFAULT 0,
    graph JSONB NOT NULL DEFAULT '{}'::jsonb,
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS semantic_search_indexes (
    id UUID PRIMARY KEY,
    repository_key TEXT NOT NULL,
    graph_snapshot_id UUID NOT NULL,
    document_count INTEGER NOT NULL DEFAULT 0,
    index JSONB NOT NULL DEFAULT '{}'::jsonb,
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);
