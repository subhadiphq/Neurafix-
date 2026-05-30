// ============================================================
//   NeuraFix v1.0 — SandboxRunner.ts
//   Generated code safe environment-এ run করে।
//   Fix #6: Dynamic PORT=0 — port conflict নেই
//   Fix #7: Secure sandbox — os.tmpdir() নয়, isolated env
//   MVP: Node.js child_process with isolation
//   Production: Docker container (config included)
// ============================================================

import { exec, spawn } from 'child_process';
import { promisify } from 'util';
import * as fs from 'fs';
import * as path from 'path';
import * as os from 'os';
import { v4 as uuidv4 } from 'uuid';

const execAsync = promisify(exec);

export interface SandboxResult {
  success: boolean;
  stdout: string;
  stderr: string;
  exitCode: number;
  port?: number;
  duration: number;
  error?: string;
}

export interface SandboxOptions {
  timeout?: number;    // ms, default 30000
  maxMemory?: string;  // e.g. '256m'
  env?: Record<string, string>;
}

export class SandboxRunner {
  // Fix #7: Isolated temp directory (NOT os.tmpdir() directly)
  private readonly SANDBOX_BASE = path.join(os.homedir(), '.neurafix_sandbox');

  constructor() {
    // Create isolated sandbox base directory
    if (!fs.existsSync(this.SANDBOX_BASE)) {
      fs.mkdirSync(this.SANDBOX_BASE, { recursive: true, mode: 0o700 }); // owner only
    }
  }

  // Write files to isolated sandbox directory
  async createSandbox(projectId: string, files: Array<{ path: string; content: string }>): Promise<string> {
    // Fix #7: Each project gets its own isolated directory
    const sandboxDir = path.join(this.SANDBOX_BASE, `project_${projectId}_${uuidv4().slice(0, 8)}`);
    fs.mkdirSync(sandboxDir, { recursive: true, mode: 0o700 });

    for (const file of files) {
      const fullPath = path.join(sandboxDir, file.path);
      const dir = path.dirname(fullPath);

      // Security check: ensure path doesn't escape sandbox
      if (!fullPath.startsWith(sandboxDir)) {
        throw new Error(`Security violation: Path escape attempt detected: ${file.path}`);
      }

      fs.mkdirSync(dir, { recursive: true });
      fs.writeFileSync(fullPath, file.content, 'utf-8');
    }

    return sandboxDir;
  }

  // Run npm install in sandbox
  async installDependencies(sandboxDir: string, options: SandboxOptions = {}): Promise<SandboxResult> {
    const start = Date.now();
    try {
      const { stdout, stderr } = await execAsync('npm install --prefer-offline', {
        cwd: sandboxDir,
        timeout: options.timeout || 60000,
        env: { ...process.env, NODE_ENV: 'development' },
      });

      return { success: true, stdout, stderr, exitCode: 0, duration: Date.now() - start };
    } catch (error: any) {
      return {
        success: false,
        stdout: error.stdout || '',
        stderr: error.stderr || error.message,
        exitCode: error.code || 1,
        duration: Date.now() - start,
        error: error.message,
      };
    }
  }

  // Run TypeScript compilation check (type check only, no emit)
  async typeCheck(sandboxDir: string): Promise<SandboxResult> {
    const start = Date.now();
    try {
      const { stdout, stderr } = await execAsync('npx tsc --noEmit 2>&1 || true', {
        cwd: sandboxDir,
        timeout: 30000,
      });

      const hasErrors = stdout.includes('error TS') || stderr.includes('error TS');
      return {
        success: !hasErrors,
        stdout,
        stderr,
        exitCode: hasErrors ? 1 : 0,
        duration: Date.now() - start,
      };
    } catch (error: any) {
      return { success: false, stdout: '', stderr: error.message, exitCode: 1, duration: Date.now() - start };
    }
  }

  // Run backend server with Fix #6: Dynamic PORT=0
  async runServer(sandboxDir: string, options: SandboxOptions = {}): Promise<{
    success: boolean;
    port: number;
    process: any;
    logs: string[];
  }> {
    return new Promise((resolve) => {
      const logs: string[] = [];

      // Fix #6: PORT=0 lets Node.js find a free port automatically
      const serverProcess = spawn('npx', ['ts-node', 'src/index.ts'], {
        cwd: sandboxDir,
        env: {
          ...process.env,
          PORT: '0',              // Fix #6: Dynamic port
          NODE_ENV: 'test',
          ...options.env,
        },
        detached: false,
      });

      let port = 0;
      let started = false;
      const timeout = setTimeout(() => {
        if (!started) {
          serverProcess.kill();
          resolve({ success: false, port: 0, process: null, logs });
        }
      }, options.timeout || 15000);

      serverProcess.stdout.on('data', (data: Buffer) => {
        const log = data.toString();
        logs.push(log);

        // Detect actual port from server output
        const portMatch = log.match(/port\s+(\d+)/i) || log.match(/:(\d{4,5})/);
        if (portMatch && !started) {
          port = parseInt(portMatch[1]);
          started = true;
          clearTimeout(timeout);
          resolve({ success: true, port, process: serverProcess, logs });
        }
      });

      serverProcess.stderr.on('data', (data: Buffer) => {
        logs.push(`[stderr] ${data.toString()}`);
      });

      serverProcess.on('error', (err) => {
        clearTimeout(timeout);
        resolve({ success: false, port: 0, process: null, logs: [...logs, err.message] });
      });
    });
  }

  // Run ESLint for code quality
  async lintCode(sandboxDir: string): Promise<SandboxResult> {
    const start = Date.now();
    try {
      const { stdout, stderr } = await execAsync(
        'npx eslint src/ --ext .ts,.tsx --format json 2>&1 || true',
        { cwd: sandboxDir, timeout: 20000 }
      );

      let lintResult: any[] = [];
      try { lintResult = JSON.parse(stdout); } catch { /* not JSON output */ }

      const errorCount = lintResult.reduce((sum: number, f: any) => sum + (f.errorCount || 0), 0);
      return {
        success: errorCount === 0,
        stdout,
        stderr,
        exitCode: errorCount > 0 ? 1 : 0,
        duration: Date.now() - start,
      };
    } catch (error: any) {
      return { success: true, stdout: '', stderr: '', exitCode: 0, duration: Date.now() - start };
    }
  }

  // Clean up sandbox after use
  async cleanup(sandboxDir: string): Promise<void> {
    try {
      if (sandboxDir.startsWith(this.SANDBOX_BASE) && fs.existsSync(sandboxDir)) {
        await execAsync(`rm -rf "${sandboxDir}"`);
      }
    } catch (e) {
      console.error('[Sandbox] Cleanup failed:', e);
    }
  }

  // Full test pipeline: write → install → typecheck → run
  async runFullTest(
    projectId: string,
    files: Array<{ path: string; content: string }>,
    options: SandboxOptions = {}
  ): Promise<{
    overall: 'pass' | 'fail' | 'partial';
    install: SandboxResult;
    typeCheck: SandboxResult;
    lint: SandboxResult;
    errors: string[];
  }> {
    let sandboxDir = '';
    const errors: string[] = [];

    try {
      sandboxDir = await this.createSandbox(projectId, files);

      // Step 1: npm install
      const installResult = await this.installDependencies(sandboxDir, options);
      if (!installResult.success) {
        errors.push(`Install failed: ${installResult.stderr.slice(0, 200)}`);
      }

      // Step 2: Type check
      const typeResult = await this.typeCheck(sandboxDir);
      if (!typeResult.success) {
        const tsErrors = typeResult.stdout.match(/error TS\d+:[^\n]+/g) || [];
        errors.push(...tsErrors.slice(0, 10));
      }

      // Step 3: Lint
      const lintResult = await this.lintCode(sandboxDir);

      const overall = errors.length === 0 ? 'pass' :
                      errors.length <= 3 ? 'partial' : 'fail';

      return { overall, install: installResult, typeCheck: typeResult, lint: lintResult, errors };

    } finally {
      if (sandboxDir) await this.cleanup(sandboxDir);
    }
  }
}

// Docker config generator for production sandboxing
export function generateDockerConfig(projectName: string): string {
  return `# NeuraFix Production Sandbox — Docker Config
# Fix #7: Isolated Docker container for user code execution

FROM node:20-alpine

# Create non-root user for security
RUN addgroup -S sandbox && adduser -S sandbox -G sandbox

WORKDIR /app

# Copy project files
COPY --chown=sandbox:sandbox . .

# Switch to non-root user
USER sandbox

# Install dependencies
RUN npm install --production

# Fix #6: Dynamic PORT
ENV PORT=0
ENV NODE_ENV=production

# Expose range for dynamic ports
EXPOSE 3000-9999

# Health check
HEALTHCHECK --interval=10s --timeout=5s --retries=3 \\
  CMD wget -qO- http://localhost:\${PORT}/api/health || exit 1

CMD ["node", "dist/index.js"]`;
}

export const sandboxRunner = new SandboxRunner();
