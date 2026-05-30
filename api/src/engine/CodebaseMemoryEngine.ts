// ============================================================
// NeuraFix v1.1 — CodebaseMemoryEngine.ts
// AI Codebase Memory + Vector Search
// ============================================================

import fs from "fs";
import path from "path";
import crypto from "crypto";
import OpenAI from "openai";
import { supabaseAdmin } from "../lib/supabase";

export interface CodeChunk {
  id: string;
  filePath: string;
  content: string;
  hash: string;
}

export interface SearchResult {
  file_path: string;
  content: string;
  similarity: number;
}

export class CodebaseMemoryEngine {

  private openai = new OpenAI({
    apiKey: process.env.OPENAI_API_KEY
  });

  private supportedExtensions = [
    ".ts",
    ".tsx",
    ".js",
    ".jsx",
    ".json",
    ".sql"
  ];

  // ─────────────────────────────────────────
  // Scan project
  // ─────────────────────────────────────────

  async indexProject(projectId: string, rootDir: string) {

    console.log("[Memory] scanning:", rootDir);

    const files = this.scanDirectory(rootDir);

    for (const file of files) {

      const chunks = await this.processFile(file);

      await this.storeChunks(projectId, chunks);
    }

    console.log("[Memory] indexing done");
  }

  // ─────────────────────────────────────────
  // Directory scan
  // ─────────────────────────────────────────

  private scanDirectory(dir: string): string[] {

    let results: string[] = [];

    const list = fs.readdirSync(dir);

    for (const file of list) {

      const fullPath = path.join(dir, file);

      const stat = fs.statSync(fullPath);

      if (stat.isDirectory()) {

        if (
          file === "node_modules" ||
          file === ".git" ||
          file === ".next"
        ) continue;

        results = results.concat(
          this.scanDirectory(fullPath)
        );

      } else {

        const ext = path.extname(fullPath);

        if (this.supportedExtensions.includes(ext)) {

          results.push(fullPath);
        }
      }
    }

    return results;
  }

  // ─────────────────────────────────────────
  // File → chunks
  // ─────────────────────────────────────────

  private async processFile(filePath: string): Promise<CodeChunk[]> {

    const content = fs.readFileSync(filePath, "utf8");

    const lines = content.split("\n");

    const chunkSize = 120;
    const overlap = 20;

    const chunks: CodeChunk[] = [];

    for (let i = 0; i < lines.length; i += chunkSize - overlap) {

      const chunkContent = lines
        .slice(i, i + chunkSize)
        .join("\n");

      const hash = crypto
        .createHash("sha256")
        .update(chunkContent)
        .digest("hex");

      chunks.push({
        id: crypto.randomUUID(),
        filePath,
        content: chunkContent,
        hash
      });
    }

    return chunks;
  }

  // ─────────────────────────────────────────
  // Store chunks
  // ─────────────────────────────────────────

  private async storeChunks(
    projectId: string,
    chunks: CodeChunk[]
  ) {

    const records = [];

    for (const chunk of chunks) {

      const embedding =
        await this.createEmbedding(chunk.content);

      records.push({
        project_id: projectId,
        file_path: chunk.filePath,
        content: chunk.content,
        hash: chunk.hash,
        embedding
      });
    }

    if (records.length === 0) return;

    await supabaseAdmin
      .from("rag_vectors")
      .upsert(records, { onConflict: "hash" });
  }

  // ─────────────────────────────────────────
  // Embedding
  // ─────────────────────────────────────────

  private async createEmbedding(
    text: string
  ): Promise<number[]> {

    const res =
      await this.openai.embeddings.create({
        model: "text-embedding-3-small",
        input: text
      });

    return res.data[0].embedding;
  }

  // ─────────────────────────────────────────
  // Semantic search
  // ─────────────────────────────────────────

  async search(
    projectId: string,
    query: string,
    limit = 5
  ): Promise<SearchResult[]> {

    const embedding =
      await this.createEmbedding(query);

    const { data } =
      await supabaseAdmin.rpc(
        "match_rag_vectors",
        {
          query_embedding: embedding,
          match_count: limit,
          project_id: projectId
        }
      );

    return data || [];
  }

  // ─────────────────────────────────────────
  // Delete project memory
  // ─────────────────────────────────────────

  async clearProjectMemory(projectId: string) {

    await supabaseAdmin
      .from("rag_vectors")
      .delete()
      .eq("project_id", projectId);
  }
}

export const codebaseMemory =
  new CodebaseMemoryEngine();