#!/usr/bin/env node
// ============================================================
//   NeuraFix CLI v1.0
//   npx neurafix build "e-commerce app with Razorpay"
//   npx neurafix evolve --project abc123 "add dark mode"
//   npx neurafix status --project abc123
//   npx neurafix login
// ============================================================

import { Command } from 'commander';
import axios from 'axios';
import * as fs from 'fs';
import * as path from 'path';
import * as os from 'os';
import chalk from 'chalk';
import ora from 'ora';
import inquirer from 'inquirer';
import WebSocket from 'ws';

const VERSION  = '1.0.0';
const API_BASE = process.env.NEURAFIX_API_URL || 'https://api.neurafix.ai';
const CONFIG_FILE = path.join(os.homedir(), '.neurafix', 'config.json');

// ── Config management ─────────────────────────────────────
function readConfig(): Record<string, any> {
  try { return JSON.parse(fs.readFileSync(CONFIG_FILE, 'utf8')); }
  catch { return {}; }
}

function writeConfig(data: Record<string, any>) {
  const dir = path.dirname(CONFIG_FILE);
  if (!fs.existsSync(dir)) fs.mkdirSync(dir, { recursive: true });
  fs.writeFileSync(CONFIG_FILE, JSON.stringify(data, null, 2));
}

function getToken(): string | null {
  return readConfig().token || process.env.NEURAFIX_TOKEN || null;
}

function apiClient(token?: string) {
  return axios.create({
    baseURL: API_BASE,
    headers: token ? { Authorization: `Bearer ${token}` } : {},
  });
}

// ── CLI banner ────────────────────────────────────────────
function banner() {
  console.log(chalk.bold.blue(`
  ███╗   ██╗███████╗██╗   ██╗██████╗  █████╗ ███████╗██╗██╗  ██╗
  ████╗  ██║██╔════╝██║   ██║██╔══██╗██╔══██╗██╔════╝██║╚██╗██╔╝
  ██╔██╗ ██║█████╗  ██║   ██║██████╔╝███████║█████╗  ██║ ╚███╔╝
  ██║╚██╗██║██╔══╝  ██║   ██║██╔══██╗██╔══██║██╔══╝  ██║ ██╔██╗
  ██║ ╚████║███████╗╚██████╔╝██║  ██║██║  ██║██║     ██║██╔╝ ██╗
  ╚═╝  ╚═══╝╚══════╝ ╚═════╝ ╚═╝  ╚═╝╚═╝  ╚═╝╚═╝     ╚═╝╚═╝  ╚═╝
  `));
  console.log(chalk.gray(`  Autonomous AI Software Factory — CLI v${VERSION}\n`));
}

// ── Program setup ─────────────────────────────────────────
const program = new Command();

program
  .name('neurafix')
  .description('NeuraFix CLI — Build full-stack apps with AI')
  .version(VERSION);

// ── neurafix login ─────────────────────────────────────────
program
  .command('login')
  .description('Authenticate with your NeuraFix account')
  .action(async () => {
    banner();
    const { email, password } = await inquirer.prompt([
      { type: 'input',    name: 'email',    message: 'Email:' },
      { type: 'password', name: 'password', message: 'Password:', mask: '*' },
    ]);

    const spinner = ora('Logging in...').start();
    try {
      const res = await apiClient().post('/api/auth/login', { email, password });
      const { token, user } = res.data;
      writeConfig({ token, email: user.email, plan: user.plan });
      spinner.succeed(chalk.green(`✅ Logged in as ${user.email} (${user.plan} plan)`));
      console.log(chalk.gray(`  Config saved to ${CONFIG_FILE}`));
    } catch (err: any) {
      spinner.fail(chalk.red(`Login failed: ${err.response?.data?.error || err.message}`));
    }
  });

// ── neurafix logout ────────────────────────────────────────
program
  .command('logout')
  .description('Log out of NeuraFix')
  .action(() => {
    writeConfig({});
    console.log(chalk.green('✅ Logged out successfully'));
  });

// ── neurafix whoami ────────────────────────────────────────
program
  .command('whoami')
  .description('Show current user info')
  .action(async () => {
    const cfg = readConfig();
    if (!cfg.token) {
      console.log(chalk.red('Not logged in. Run: neurafix login'));
      return;
    }
    console.log(chalk.blue(`Email: ${cfg.email}`));
    console.log(chalk.blue(`Plan:  ${cfg.plan}`));
    console.log(chalk.gray(`Token: ${cfg.token.slice(0, 20)}...`));
  });

// ── neurafix build ─────────────────────────────────────────
program
  .command('build <prompt>')
  .description('Build a full-stack app from a description')
  .option('-t, --type <type>', 'Project type: web|fullstack|api|mobile', 'fullstack')
  .option('-n, --name <name>', 'Project name')
  .option('--no-watch', 'Don\'t stream agent progress')
  .action(async (prompt: string, opts) => {
    banner();
    const token = getToken();
    if (!token) { console.log(chalk.red('Not logged in. Run: neurafix login')); return; }

    const client = apiClient(token);
    const spinner = ora('Creating project...').start();

    try {
      // Create project
      const createRes = await client.post('/api/projects', {
        name:         opts.name || prompt.slice(0, 40),
        prompt,
        project_type: opts.type,
      });
      const { project } = createRes.data;
      spinner.succeed(chalk.green(`Project created: ${chalk.bold(project.name)}`));
      console.log(chalk.gray(`  ID: ${project.id}`));

      // Start build
      const buildSpinner = ora('Starting AI build pipeline...').start();
      await client.post('/api/build/start', { project_id: project.id, prompt });
      buildSpinner.succeed('Build pipeline started!');

      if (opts.watch !== false) {
        console.log(chalk.blue('\n  🤖 Agent Progress:\n'));
        await streamProgress(project.id, token);
      } else {
        console.log(chalk.yellow(`\n  Run to check status:\n  ${chalk.bold(`neurafix status --project ${project.id}`)}`));
      }
    } catch (err: any) {
      spinner.fail(chalk.red(err.response?.data?.error || err.message));
    }
  });

// ── Stream agent progress via polling ─────────────────────
async function streamProgress(projectId: string, token: string) {
  const client    = apiClient(token);
  const seen      = new Set<string>();
  let   completed = false;
  let   attempts  = 0;
  const maxAttempts = 120; // 10 minutes

  const PHASE_COLORS: Record<string, any> = {
    planning:   chalk.blue,
    development: chalk.cyan,
    testing:    chalk.yellow,
    healing:    chalk.magenta,
    deployment: chalk.green,
  };
  const STATUS_ICONS: Record<string, string> = {
    running:   '⚡',
    completed: '✅',
    failed:    '❌',
    retrying:  '🔄',
  };

  while (!completed && attempts < maxAttempts) {
    await new Promise(r => setTimeout(r, 5000)); // poll every 5s
    attempts++;

    try {
      const res = await client.get(`/api/build/status/${projectId}`);
      const { project, agent_runs } = res.data;

      // Print new agent updates
      for (const run of (agent_runs || [])) {
        const key = `${run.agent_name}:${run.status}`;
        if (!seen.has(key)) {
          seen.add(key);
          const phaseColor = PHASE_COLORS[run.agent_layer] || chalk.white;
          const icon       = STATUS_ICONS[run.status] || '⏳';
          const name       = run.agent_name.replace(/_/g, ' ').padEnd(22);
          const dur        = run.completed_at && run.started_at
            ? ` (${Math.round((new Date(run.completed_at).getTime() - new Date(run.started_at).getTime()) / 1000)}s)`
            : '';
          console.log(`  ${icon} ${phaseColor(name)} ${chalk.gray(run.status + dur)}`);
        }
      }

      if (project.status === 'completed') {
        completed = true;
        console.log(chalk.bold.green('\n  🎉 Build Complete!\n'));
        console.log(chalk.white(`  Preview: ${project.preview_url || 'No URL yet'}`));
        console.log(chalk.gray(`  View files: neurafix files --project ${projectId}`));
        console.log(chalk.gray(`  Or visit:   https://neurafix.ai/dashboard/projects/${projectId}\n`));
      } else if (project.status === 'failed') {
        completed = true;
        console.log(chalk.red('\n  ❌ Build failed. Check dashboard for details.\n'));
      }
    } catch { /* retry */ }
  }

  if (!completed) {
    console.log(chalk.yellow('\n  Build is taking longer than expected. Check status:'));
    console.log(chalk.gray(`  neurafix status --project ${projectId}\n`));
  }
}

// ── neurafix status ────────────────────────────────────────
program
  .command('status')
  .description('Check project build status')
  .requiredOption('-p, --project <id>', 'Project ID')
  .action(async (opts) => {
    const token = getToken();
    if (!token) { console.log(chalk.red('Not logged in.')); return; }

    const spinner = ora('Fetching status...').start();
    try {
      const res = await apiClient(token).get(`/api/build/status/${opts.project}`);
      const { project, agent_runs } = res.data;
      spinner.stop();

      console.log(chalk.bold(`\n  Project: ${project.name || opts.project}`));
      console.log(`  Status:  ${project.status === 'completed' ? chalk.green('completed') : chalk.yellow(project.status)}`);
      if (project.preview_url) console.log(`  Preview: ${chalk.blue(project.preview_url)}`);

      const done    = (agent_runs || []).filter((r: any) => r.status === 'completed').length;
      const total   = (agent_runs || []).length;
      const credits = (agent_runs || []).reduce((s: number, r: any) => s + Number(r.credits_consumed || 0), 0);
      console.log(`  Agents:  ${done}/${total} completed`);
      console.log(`  Credits: ${credits.toFixed(1)} used\n`);
    } catch (err: any) {
      spinner.fail(chalk.red(err.response?.data?.error || err.message));
    }
  });

// ── neurafix evolve ────────────────────────────────────────
program
  .command('evolve <feature>')
  .description('Add a feature to an existing project')
  .requiredOption('-p, --project <id>', 'Project ID')
  .action(async (feature: string, opts) => {
    const token = getToken();
    if (!token) { console.log(chalk.red('Not logged in.')); return; }

    const spinner = ora(`Adding feature: "${feature}"...`).start();
    try {
      const res = await apiClient(token).post('/api/enterprise/evolve', {
        project_id:     opts.project,
        feature_prompt: feature,
      });
      spinner.succeed(chalk.green(`✅ ${res.data.feature_summary}`));
      console.log(chalk.gray(`  ${res.data.files_changed} files updated · ${res.data.creditsUsed} credits`));
    } catch (err: any) {
      spinner.fail(chalk.red(err.response?.data?.error || err.message));
    }
  });

// ── neurafix ls ────────────────────────────────────────────
program
  .command('ls')
  .description('List your projects')
  .action(async () => {
    const token = getToken();
    if (!token) { console.log(chalk.red('Not logged in.')); return; }

    const spinner = ora('Fetching projects...').start();
    try {
      const res = await apiClient(token).get('/api/projects');
      spinner.stop();
      const projects = res.data.projects || [];

      if (!projects.length) { console.log(chalk.gray('  No projects yet.')); return; }

      console.log(chalk.bold('\n  Your Projects:\n'));
      for (const p of projects) {
        const status = p.status === 'completed' ? chalk.green('✅') : chalk.yellow('⏳');
        console.log(`  ${status} ${chalk.white(p.name.padEnd(35))} ${chalk.gray(p.id.slice(0,8))} ${chalk.gray(new Date(p.created_at).toLocaleDateString('en-IN'))}`);
      }
      console.log();
    } catch (err: any) {
      spinner.fail(chalk.red(err.message));
    }
  });

// ── neurafix files ─────────────────────────────────────────
program
  .command('files')
  .description('List generated files for a project')
  .requiredOption('-p, --project <id>', 'Project ID')
  .option('-o, --output <dir>', 'Download files to directory')
  .action(async (opts) => {
    const token = getToken();
    if (!token) { console.log(chalk.red('Not logged in.')); return; }

    const spinner = ora('Fetching files...').start();
    try {
      const res   = await apiClient(token).get(`/api/files/${opts.project}`);
      const files = res.data.files || [];
      spinner.stop();

      console.log(chalk.bold(`\n  ${files.length} files generated:\n`));

      // Group by directory
      const tree: Record<string, string[]> = {};
      for (const f of files) {
        const dir = f.file_path.split('/').slice(0, -1).join('/') || '/';
        if (!tree[dir]) tree[dir] = [];
        tree[dir].push(f.file_name);
      }
      for (const [dir, names] of Object.entries(tree)) {
        console.log(chalk.blue(`  📁 ${dir}/`));
        for (const name of names) console.log(chalk.gray(`     ${name}`));
      }
      console.log();

      // Download if requested
      if (opts.output) {
        const outDir = path.resolve(opts.output);
        fs.mkdirSync(outDir, { recursive: true });
        const dlSpinner = ora(`Downloading to ${outDir}...`).start();
        let downloaded = 0;

        for (const file of files) {
          const contentRes = await apiClient(token).get(
            `/api/files/${opts.project}/content?path=${encodeURIComponent(file.file_path)}`
          );
          const content  = contentRes.data.file?.content || '';
          const filePath = path.join(outDir, file.file_path);
          fs.mkdirSync(path.dirname(filePath), { recursive: true });
          fs.writeFileSync(filePath, content);
          downloaded++;
        }

        dlSpinner.succeed(chalk.green(`Downloaded ${downloaded} files to ${outDir}`));
      }
    } catch (err: any) {
      spinner.fail(chalk.red(err.message));
    }
  });

// ── neurafix credits ───────────────────────────────────────
program
  .command('credits')
  .description('Check your credit balance')
  .action(async () => {
    const token = getToken();
    if (!token) { console.log(chalk.red('Not logged in.')); return; }
    try {
      const res = await apiClient(token).get('/api/credits/balance');
      const { credits, plan } = res.data;
      console.log(chalk.bold(`\n  ⚡ Credits: ${chalk.yellow(credits)}`));
      console.log(chalk.gray(`  Plan: ${plan}`));
      console.log(chalk.gray(`  Top up: https://neurafix.ai/dashboard/credits\n`));
    } catch (err: any) {
      console.log(chalk.red(err.message));
    }
  });

program.parse(process.argv);
if (!process.argv.slice(2).length) { banner(); program.help(); }
