import { Router } from "express";
import { LANGUAGE_JUDGE0_IDS } from "../config/languages.js";

const router = Router();

// POST /api/execute
router.post("/", async (req, res) => {
  try {
    const apiKey = process.env.JUDGE0_API_KEY;
    if (!apiKey || apiKey === "your-rapidapi-key") {
      return res.status(503).json({
        error: "Code execution service is not configured (set JUDGE0_API_KEY in backend/.env).",
      });
    }

    const { code, language, stdin = "" } = req.body;
    const languageId = LANGUAGE_JUDGE0_IDS[language];

    if (!languageId) {
      return res.status(400).json({ error: `Unsupported language: ${language}` });
    }

    if (typeof code !== "string" || !code.trim()) {
      return res.status(400).json({ error: "Source code cannot be empty." });
    }

    const apiUrl = process.env.JUDGE0_API_URL || "https://judge0-ce.p.rapidapi.com";
    const apiHost = process.env.JUDGE0_API_HOST || "judge0-ce.p.rapidapi.com";

    const response = await fetch(
      `${apiUrl}/submissions?base64_encoded=false&wait=true`,
      {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          "X-RapidAPI-Key": apiKey,
          "X-RapidAPI-Host": apiHost,
        },
        body: JSON.stringify({
          source_code: code,
          language_id: languageId,
          stdin: typeof stdin === "string" ? stdin : "",
        }),
        signal: AbortSignal.timeout(15000),
      }
    );

    const data = await response.json();
    if (!response.ok) {
      return res.status(response.status).json({
        error: data.message || data.error || "Code execution request failed.",
      });
    }

    const errorOutput = data.compile_output || data.stderr || "";
    const stdoutOutput = data.stdout || data.message || "";

    return res.status(200).json({
      output: errorOutput ? "" : stdoutOutput || "Execution finished with no output",
      error: errorOutput,
    });
  } catch (error) {
    console.error("Code execution error:", error);
    const message =
      error.name === "TimeoutError"
        ? "Code execution timed out."
        : error.message || "Execution error";
    return res.status(500).json({ error: message });
  }
});

export default router;
