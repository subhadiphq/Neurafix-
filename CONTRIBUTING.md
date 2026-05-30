# Contributing to NeuraFix

Thank you for your interest in contributing!

## Getting Started

1. Fork the repository
2. Clone your fork: `git clone https://github.com/YOUR_USERNAME/neurafix.git`
3. Install: `npm run install:all`
4. Create a branch: `git checkout -b feat/your-feature`

## Adding a New Agent

1. Create `api/src/agents/<category>/YourAgent.ts`
2. Implement the `run(task, projectId, userId)` interface
3. Register it in `api/src/engine/AgentRegistry.ts`
4. Add an API route in `api/src/routes/advanced.ts` or `enterprise.ts`

## Code Standards

- TypeScript strict mode
- No `any` unless absolutely necessary
- All agent methods must have try/catch
- Test with `cd api && npx tsc --noEmit`

## Pull Request Checklist

- [ ] TypeScript builds cleanly (`npx tsc --noEmit`)
- [ ] No phase/lock references added
- [ ] Follows existing naming conventions
- [ ] Brief description of what changed and why

## Issues

Use GitHub Issues for bugs and feature requests.
Label your issue: `bug`, `enhancement`, `agent-request`, `good-first-issue`.
