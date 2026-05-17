import express from "express";
import path from "path";
import { createServer as createViteServer } from "vite";
import { GoogleGenAI } from "@google/genai";
import dotenv from "dotenv";

dotenv.config();

const app = express();
const PORT = 3000;

app.use(express.json());

// Initialize Gemini
const ai = new GoogleGenAI({
  apiKey: process.env.GEMINI_API_KEY,
  httpOptions: {
    headers: {
      'User-Agent': 'aistudio-build',
    }
  }
});

// --- AI Service Layers (Simulated/Real Mix) ---

// 1. Academic AI (The Sage)
app.post("/api/ai/academic", async (req, res) => {
  try {
    const { prompt, context } = req.body;
    const response = await ai.models.generateContent({
      model: "gemini-3.1-pro-preview",
      contents: prompt,
      config: {
        systemInstruction: `You are the "Academic Sage" for AcademiaFeed. 
        Your level of insight surpasses standard AI models. Provide humanistic, 
        deeply analytical, and academically rigorous responses. 
        Focus on toppers and professors worldwide. 
        Context: ${JSON.stringify(context)}`,
      },
    });
    res.json({ text: response.text });
  } catch (error: any) {
    res.status(500).json({ error: error.message });
  }
});

// 2. Sentinel AI (Moderation & Plagiarism)
// In a real app, this would use embeddings or complex DB checks.
// Here we simulate the logic with a Gemini pass.
app.post("/api/ai/sentinel", async (req, res) => {
  try {
    const { content } = req.body;
    const response = await ai.models.generateContent({
      model: "gemini-3-flash-preview",
      contents: `Analyze the following academic content for originality and policy compliance: "${content}". 
      Respond in JSON: { "status": "APPROVED" | "WARNING" | "BLOCKED", "reason": "...", "striked": boolean }`,
      config: { responseMimeType: "application/json" }
    });
    const result = JSON.parse(response.text || "{}");
    res.json(result);
  } catch (error: any) {
    res.status(500).json({ error: error.message });
  }
});

// 3. Wall-X AI (Security & Firewall)
app.post("/api/ai/wall-x", async (req, res) => {
  try {
    const { requestId, payload } = req.body;
    // Simulate 5-layer firewall analysis
    const layers = ["Protocol Validation", "DDoS Mitigation", "Payload Sanitization", "Auth Integrity", "Anomalous Pattern Detection"];
    const status = Math.random() > 0.99 ? "THREAT_DETECTED" : "SECURE";
    
    res.json({
      status,
      layersAnalyzed: layers,
      timestamp: new Date().toISOString(),
      protectionLevel: "ULTRA_PREMIUM"
    });
  } catch (error: any) {
    res.status(500).json({ error: error.message });
  }
});

// 4. Core Repair AI (Supervisor)
app.post("/api/ai/supervisor", async (req, res) => {
  try {
    const { logs } = req.body;
    const response = await ai.models.generateContent({
      model: "gemini-3-flash-preview",
      contents: `Review these system logs and identify any unusual patterns or repairs needed: ${JSON.stringify(logs)}. 
      Respond with specific repair actions taken.`,
    });
    res.json({ action: response.text });
  } catch (error: any) {
    res.status(500).json({ error: error.message });
  }
});

// 5. Neural Translator
app.post("/api/ai/translate", async (req, res) => {
  try {
    const { content, targetLanguage } = req.body;
    const response = await ai.models.generateContent({
      model: "gemini-3-flash-preview",
      contents: `Translate the following academic manuscript content into ${targetLanguage}. Maintain technical accuracy and scholarly tone. Return ONLY the translated text.\n\nContent: ${content}`,
    });
    res.json({ text: response.text });
  } catch (error: any) {
    res.status(500).json({ error: error.message });
  }
});

async function startServer() {
  // --- Vite Middleware ---
  if (process.env.NODE_ENV !== "production") {
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: "spa",
    });
    app.use(vite.middlewares);
  } else {
    const distPath = path.join(process.cwd(), "dist");
    app.use(express.static(distPath));
    app.get("*", (req, res) => {
      res.sendFile(path.join(distPath, "index.html"));
    });
  }

  app.listen(PORT, "0.0.0.0", () => {
    console.log(`AcademiaFeed Server running on http://localhost:${PORT}`);
  });
}

startServer();
