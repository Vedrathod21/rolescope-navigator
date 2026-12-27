import express, { type Request, type Response } from "express";
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import {
  BRAND,
  DEMO_SCENARIOS,
  PRODUCT,
  RoleScopeEngine,
  VERSION,
  formatDecisionLogMarkdown,
} from "./src/rolescope/index.js";

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const PORT = Number(process.env.PORT) || 3000;
const HOST = "0.0.0.0";

const engine = new RoleScopeEngine();

async function startServer() {
  const app = express();
  app.use(express.json({ limit: "1mb" }));

  app.get("/api/health", (_req: Request, res: Response) => {
    res.json({
      status: "ok",
      product: PRODUCT,
      brand: BRAND,
      version: VERSION,
    });
  });

  app.get("/api/scenarios", (_req: Request, res: Response) => {
    res.json({ scenarios: DEMO_SCENARIOS });
  });

  app.post("/api/classify", (req: Request, res: Response) => {
    const body =
      req.body && typeof req.body === "object" && !Array.isArray(req.body)
        ? req.body
        : {};
    const result = engine.classify(body);
    const markdown = formatDecisionLogMarkdown(result);
    res.json({ result, markdown });
  });

  app.post("/api/classify/markdown", (req: Request, res: Response) => {
    const body =
      req.body && typeof req.body === "object" && !Array.isArray(req.body)
        ? req.body
        : {};
    const result = engine.classify(body);
    const markdown = formatDecisionLogMarkdown(result);
    res.type("text/markdown; charset=utf-8").send(markdown);
  });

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
      `ROLESCOPE NAVIGATOR server listening on http://${HOST}:${PORT}`
    );
  });
}

startServer().catch((err) => {
  console.error("Failed to start server:", err);
  process.exit(1);
});
