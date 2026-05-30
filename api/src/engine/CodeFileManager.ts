// ============================================================
// NeuraFix v1.1 — CodeFileManager.ts
// Generated file manager
// ============================================================

import { supabaseAdmin } from "../lib/supabase";

export interface GeneratedFile {
  filePath: string;
  fileName: string;
  content: string;
  language: string;
  fileType: string;
}

export class CodeFileManager {

  // ─────────────────────────────────────────
  // Monorepo path resolver
  // ─────────────────────────────────────────
  static resolveMonorepoPath(
    filePath: string,
    agentType: "frontend" | "backend" | "shared"
  ): string {

    const clean = filePath.startsWith("/")
      ? filePath.slice(1)
      : filePath;

    switch (agentType) {

      case "frontend":

        if (clean.startsWith("client/"))
          return clean;

        if (
          clean.startsWith("src/") ||
          clean.startsWith("app/") ||
          clean.startsWith("components/") ||
          clean.startsWith("lib/")
        ) {
          return `client/${clean}`;
        }

        return `client/src/${clean}`;

      case "backend":

        if (clean.startsWith("api/"))
          return clean;

        if (
          clean.startsWith("routes/") ||
          clean.startsWith("middleware/") ||
          clean.startsWith("engine/") ||
          clean.startsWith("agents/") ||
          clean.startsWith("billing/") ||
          clean.startsWith("cron/") ||
          clean.startsWith("lib/")
        ) {
          return `api/src/${clean}`;
        }

        return `api/src/${clean}`;

      default:
        return clean;
    }
  }

  // ─────────────────────────────────────────
  // Auto generate package.json
  // ─────────────────────────────────────────
  static generatePackageJson(
    files: GeneratedFile[],
    agentType: "frontend" | "backend",
    projectName: string
  ): string {

    const content = files.map(f => f.content).join("\n");

    const importRegex =
      /(?:import|require)\s*(?:\{[^}]*\}|[^'"]*)\s*(?:from\s+)?['"]([^'"]+)['"]/g;

    const deps = new Set<string>();

    let match;

    while ((match = importRegex.exec(content))) {

      const pkg = match[1];

      if (!pkg.startsWith(".")) {

        const name = pkg.startsWith("@")
          ? pkg.split("/").slice(0, 2).join("/")
          : pkg.split("/")[0];

        deps.add(name);
      }
    }

    const dependencies: Record<string, string> = {};

    const add = (name: string, version: string) => {
      if (deps.has(name)) dependencies[name] = version;
    };

    if (agentType === "frontend") {

      const core = {
        next: "14.2.5",
        react: "^18.3.1",
        "react-dom": "^18.3.1",
      };

      Object.assign(dependencies, core);

      add("axios", "^1.7.7");
      add("zustand", "^4.5.5");
      add("react-hook-form", "^7.53.0");
      add("zod", "^3.23.8");
      add("lucide-react", "^0.441.0");

      return JSON.stringify(
        {
          name: `${projectName}-client`,
          version: "1.0.0",
          private: true,
          scripts: {
            dev: "next dev",
            build: "next build",
            start: "next start"
          },
          dependencies,
          devDependencies: {
            typescript: "^5.6.2",
            "@types/node": "^22.5.5",
            "@types/react": "^18.3.8"
          }
        },
        null,
        2
      );

    } else {

      const core = {
        express: "^4.21.0",
        cors: "^2.8.5",
        dotenv: "^16.4.5",
        helmet: "^8.0.0",
      };

      Object.assign(dependencies, core);

      add("axios", "^1.7.7");
      add("uuid", "^10.0.0");
      add("jsonwebtoken", "^9.0.2");
      add("bcryptjs", "^2.4.3");
      add("stripe", "^16.12.0");
      add("razorpay", "^2.9.2");

      return JSON.stringify(
        {
          name: `${projectName}-api`,
          version: "1.0.0",
          private: true,
          scripts: {
            dev: "ts-node-dev --respawn src/index.ts",
            build: "tsc",
            start: "node dist/index.js"
          },
          dependencies,
          devDependencies: {
            typescript: "^5.6.2",
            "@types/node": "^22.5.5",
            "@types/express": "^5.0.0",
            "ts-node-dev": "^2.0.0"
          }
        },
        null,
        2
      );
    }
  }

  // ─────────────────────────────────────────
  // Save files to DB
  // ─────────────────────────────────────────
  async saveFiles(
    projectId: string,
    agentRunId: string,
    files: GeneratedFile[]
  ): Promise<void> {

    if (!files.length) return;

    const records = files.map(f => ({
      project_id: projectId,
      agent_run_id: agentRunId,
      file_path: f.filePath,
      file_name: f.fileName,
      file_type: f.fileType,
      content: f.content,
      language: f.language,
      is_latest: true
    }));

    const { error } = await supabaseAdmin
      .from("generated_files")
      .insert(records);

    if (error) {
      console.error("File save error:", error.message);
      throw error;
    }

    await this.updateFolderStructure(projectId, files);
  }

  // ─────────────────────────────────────────
  // Update folder structure
  // ─────────────────────────────────────────
  private async updateFolderStructure(
    projectId: string,
    files: GeneratedFile[]
  ) {

    const { data: project } = await supabaseAdmin
      .from("projects")
      .select("folder_structure")
      .eq("id", projectId)
      .single();

    const structure = project?.folder_structure || {};

    for (const f of files) {

      const dir = f.filePath
        .split("/")
        .slice(0, -1)
        .join("/");

      if (!structure[dir])
        structure[dir] = [];

      if (!structure[dir].includes(f.fileName))
        structure[dir].push(f.fileName);
    }

    await supabaseAdmin
      .from("projects")
      .update({
        folder_structure: structure,
        updated_at: new Date().toISOString()
      })
      .eq("id", projectId);
  }

  // ─────────────────────────────────────────
  // Get project files
  // ─────────────────────────────────────────
  async getFiles(projectId: string): Promise<GeneratedFile[]> {

    const { data } = await supabaseAdmin
      .from("generated_files")
      .select("*")
      .eq("project_id", projectId)
      .eq("is_latest", true)
      .order("file_path");

    return (data || []).map(f => ({
      filePath: f.file_path,
      fileName: f.file_name,
      content: f.content,
      language: f.language || "text",
      fileType: f.file_type || "file"
    }));
  }

  // ─────────────────────────────────────────
  // Language detection
  // ─────────────────────────────────────────
  static detectLanguage(filePath: string): string {

    const ext = filePath.split(".").pop()?.toLowerCase() || "";

    const map: Record<string, string> = {

      ts: "typescript",
      tsx: "typescript",
      js: "javascript",
      jsx: "javascript",

      py: "python",
      sql: "sql",
      json: "json",
      md: "markdown",

      css: "css",
      html: "html",

      yml: "yaml",
      yaml: "yaml",

      sh: "bash",
      env: "env",
      toml: "toml"
    };

    return map[ext] || "text";
  }

}

export const codeFileManager = new CodeFileManager();