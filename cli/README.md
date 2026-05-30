# NeuraFix CLI

Build full-stack apps from your terminal.

## Install

```bash
npm install -g neurafix
```

## Commands

```bash
# Login
neurafix login

# Build a new app
neurafix build "e-commerce app with Razorpay and GST invoices"
neurafix build "SaaS CRM for Indian SMBs" --type fullstack
neurafix build "REST API for food delivery" --type api

# Check status
neurafix status --project <project-id>

# Add feature to existing project
neurafix evolve "add dark mode" --project <project-id>
neurafix evolve "add WhatsApp OTP login" --project <project-id>

# List your projects
neurafix ls

# Download generated files
neurafix files --project <project-id> --output ./my-app

# Check credits
neurafix credits

# Logout
neurafix logout
```

## Environment Variables

```bash
NEURAFIX_TOKEN=your_token      # Skip login
NEURAFIX_API_URL=https://...   # Custom API endpoint (self-hosted)
```

## GitHub Auto-Evolve

Add `neurafix: <feature description>` to your commit message to auto-trigger Product Evolution:

```bash
git commit -m "neurafix: add user avatar upload with Supabase storage"
git push
# NeuraFix automatically adds the feature to your project!
```

Requires GitHub webhook setup at: `https://api.neurafix.ai/api/webhooks/github`
