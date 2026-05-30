-- NeuraFix Migration 007: RAG & Vector Search
-- IMPORTANT: Enable pgvector extension FIRST in Supabase Dashboard
-- → Database → Extensions → Search "vector" → Enable
-- Run after 006_step6_tables.sql

CREATE EXTENSION IF NOT EXISTS vector;

-- RAG documents (for knowledge base / chatbot builder)
CREATE TABLE IF NOT EXISTS public.rag_documents (
  id UUID DEFAULT uuid_generate_v4() PRIMARY KEY,
  project_id UUID REFERENCES public.projects(id) ON DELETE CASCADE NOT NULL,
  user_id UUID REFERENCES public.profiles(id) ON DELETE CASCADE NOT NULL,
  file_name TEXT NOT NULL,
  content TEXT NOT NULL,
  embedding vector(1536), -- OpenAI text-embedding-3-small dimension
  metadata JSONB DEFAULT '{}',
  chunk_index INTEGER DEFAULT 0,
  total_chunks INTEGER DEFAULT 1,
  created_at TIMESTAMPTZ DEFAULT now()
);

ALTER TABLE public.rag_documents ENABLE ROW LEVEL SECURITY;
CREATE POLICY "rag_own" ON public.rag_documents FOR ALL
  USING (user_id = auth.uid());

-- Vector similarity search function
CREATE OR REPLACE FUNCTION public.match_documents(
  query_embedding vector(1536),
  match_project_id UUID,
  match_count INT DEFAULT 5
) RETURNS TABLE (
  id UUID,
  content TEXT,
  metadata JSONB,
  similarity FLOAT
) LANGUAGE plpgsql AS $$
BEGIN
  RETURN QUERY
  SELECT
    rag_documents.id,
    rag_documents.content,
    rag_documents.metadata,
    1 - (rag_documents.embedding <=> query_embedding) AS similarity
  FROM rag_documents
  WHERE project_id = match_project_id
    AND embedding IS NOT NULL
  ORDER BY rag_documents.embedding <=> query_embedding
  LIMIT match_count;
END;
$$;

-- Codebase embeddings (for Reverse Engineering agent)
CREATE TABLE IF NOT EXISTS public.code_embeddings (
  id UUID DEFAULT uuid_generate_v4() PRIMARY KEY,
  project_id UUID REFERENCES public.projects(id) ON DELETE CASCADE NOT NULL,
  file_path TEXT NOT NULL,
  function_name TEXT,
  code_chunk TEXT NOT NULL,
  embedding vector(1536),
  language TEXT,
  metadata JSONB DEFAULT '{}',
  created_at TIMESTAMPTZ DEFAULT now()
);

ALTER TABLE public.code_embeddings ENABLE ROW LEVEL SECURITY;
CREATE POLICY "code_emb_own" ON public.code_embeddings FOR ALL
  USING (EXISTS (SELECT 1 FROM public.projects p WHERE p.id = project_id AND p.user_id = auth.uid()));

-- Vector index for fast similarity search
CREATE INDEX IF NOT EXISTS rag_docs_embedding_idx ON public.rag_documents
  USING ivfflat (embedding vector_cosine_ops) WITH (lists = 100);

CREATE INDEX IF NOT EXISTS code_emb_embedding_idx ON public.code_embeddings
  USING ivfflat (embedding vector_cosine_ops) WITH (lists = 100);
