# Workspace

## Overview

pnpm workspace monorepo using TypeScript. Ethiopian BINGO game (ቢንጎ) with player and admin interfaces.

## Stack

- **Monorepo tool**: pnpm workspaces
- **Node.js version**: 24
- **Package manager**: pnpm
- **TypeScript version**: 5.9
- **API framework**: Express 5
- **Database**: PostgreSQL + Drizzle ORM
- **Validation**: Zod (`zod/v4`), `drizzle-zod`
- **API codegen**: Orval (from OpenAPI spec)
- **Build**: esbuild (CJS bundle)
- **Frontend**: React + Vite, TailwindCSS, React Query, Framer Motion

## Structure

```text
artifacts-monorepo/
├── artifacts/
│   ├── api-server/         # Express API server
│   └── bingo-game/         # React + Vite frontend (main app at /)
├── lib/
│   ├── api-spec/           # OpenAPI spec + Orval codegen config
│   ├── api-client-react/   # Generated React Query hooks
│   ├── api-zod/            # Generated Zod schemas from OpenAPI
│   └── db/                 # Drizzle ORM schema + DB connection
├── scripts/
├── pnpm-workspace.yaml
├── tsconfig.base.json
├── tsconfig.json
└── package.json
```

## Features

### Player Side (/)
- Join/register with user_id + username (20 ETB bonus on signup)
- View 5x5 BINGO card (B=1-15, I=16-30, N=31-45, G=46-60, O=61-70, center FREE)
- Live called numbers polling (every 3s)
- Purchase cards (10 ETB), check win, request withdrawal

### Admin Panel (/admin)
- Password: `admin123`
- Call numbers (1-70 random), reset game
- User management, deposit approval, withdrawal approval

## Database Schema

- `users` — user accounts with balance, bonus, has_deposited
- `bingo_cards` — 200 pre-seeded cards with JSONB card_data
- `user_cards` — mapping of users to purchased cards
- `called_numbers` — history of called numbers per game
- `withdrawal_requests` — pending/approved withdrawal requests

## Business Rules
- New users get 20 ETB bonus
- Cards cost 10 ETB (bonus deducted first)
- Withdrawal requires at least one 100 ETB deposit
- Deposits must be approved by admin
- Numbers 1-70 called randomly without repeats; game resets via admin
