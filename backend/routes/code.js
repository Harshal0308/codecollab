import { Router } from "express";
import {
  connectToDatabase,
  DatabaseUnavailableError,
  sendRouteError,
} from "../config/db.js";
import { LANGUAGE_JUDGE0_IDS } from "../config/languages.js";
import { requireAuth } from "../middleware/auth.js";
import Code from "../models/Code.js";

const router = Router();

// POST /api/saveCode
router.post("/saveCode", requireAuth, async (req, res) => {
  try {
    const roomId = req.body.roomId?.trim();
    const files = req.body.files;

    if (!roomId || !Array.isArray(files)) {
      return res.status(400).json({ error: "roomId and files array are required." });
    }

    const validFiles = files.filter(
      (file) =>
        file &&
        typeof file.name === "string" &&
        file.name.trim() &&
        LANGUAGE_JUDGE0_IDS[file.language]
    );

    const fileNames = validFiles.map((file) => file.name.trim());

    if (validFiles.length > 0) {
      const operations = validFiles.map((file) => ({
        updateOne: {
          filter: { roomId, fileName: file.name.trim() },
          update: {
            $set: {
              language: file.language,
              content: typeof file.content === "string" ? file.content : "",
            },
          },
          upsert: true,
        },
      }));

      await Code.bulkWrite(operations);
    }

    await Code.deleteMany({ roomId, fileName: { $nin: fileNames } });

    return res.status(200).json({ message: "Files saved successfully!" });
  } catch (error) {
    return sendRouteError(res, "Save code", error, "Failed to save files");
  }
});

// GET /api/getCode?roomId=...
router.get("/getCode", async (req, res) => {
  try {
    const roomId = req.query.roomId?.toString().trim();
    if (!roomId) {
      return res.status(400).json({ error: "roomId is required" });
    }

    await connectToDatabase();

    const docs = await Code.find({ roomId })
      .select("fileName language content -_id")
      .sort({ createdAt: 1 })
      .lean();

    const files = docs.map((doc) => ({
      name: doc.fileName,
      language: doc.language,
      content: doc.content,
    }));

    return res.status(200).json({ files });
  } catch (error) {
    if (error instanceof DatabaseUnavailableError) {
      return res.status(200).json({ files: [], warning: "Database offline" });
    }
    return sendRouteError(res, "Fetch files", error, "Failed to fetch files");
  }
});

export default router;
