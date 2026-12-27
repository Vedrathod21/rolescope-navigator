# Deployment Guide

## Runtime Requirements
- **Node.js 22+** (ESM modules, `"type": "module"`).
- **Port**: Listens on `0.0.0.0:${PORT:-3000}`.

## Development Mode
```bash
npm install
npm run dev
```
Runs `tsx server.ts`, mounting Vite middlewares for the React frontend alongside Express `/api/*` routes.

## Production Build & Start
```bash
npm run build
NODE_ENV=production npm start
```
Serves the compiled Vite bundle from `dist/` and runs `node dist-server/server.js`.

## Environment Variables
See `.env.example`. No external API keys or secrets are required for core classification, risk intelligence, or DOCX/PDF report generation.
