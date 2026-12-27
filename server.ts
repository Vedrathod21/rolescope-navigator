import express, { type Request, type Response } from "express";
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { VERSION } from "./src/rolescope/index.js";
import { createApiApp } from "./src/server/createApp.js";

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const PORT = Number(process.env.PORT) || 3000;
const HOST = "0.0.0.0";

async function startServer() {
  const auditLogPath =
    process.env.AUDIT_LOG_PATH || path.resolve(process.cwd(), "data", "audit-ledger.jsonl");
  const workspaceStorePath =
    process.env.WORKSPACE_STORE_PATH || path.resolve(process.cwd(), "data", "workspace-store.json");
  const vaultDir =
    process.env.EVIDENCE_VAULT_DIR || path.resolve(process.cwd(), "data", "vault");
  const { app } = createApiApp({ auditLogPath, workspaceStorePath, vaultDir });

  const isProd = process.env.NODE_ENV === "production";
  if (!isProd) {
    const { createServer: createViteServer } = await import("vite");
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: "spa",
    });
    app.use(vite.middlewares);
  } else {
    const distDir = path.resolve(__dirname, "..", "dist");
    const fallbackDistDir = path.resolve(__dirname, "dist");
    const staticDir = fs.existsSync(distDir) ? distDir : fallbackDistDir;
    app.use(express.static(staticDir));
    app.get("*", (req: Request, res: Response) => {
      if (req.path.startsWith("/api/")) {
        res.status(404).json({ error: "Not found" });
        return;
      }
      res.sendFile(path.join(staticDir, "index.html"));
    });
  }

  app.listen(PORT, HOST, () => {
    console.log(
      `ROLESCOPE NAVIGATOR v${VERSION} server listening on http://${HOST}:${PORT}`
    );
  });
}

startServer().catch((err) => {
  console.error("Failed to start server:", err);
  process.exit(1);
});
