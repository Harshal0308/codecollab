import mongoose from "mongoose";

const RETRY_COOLDOWN_MS = 10000;

const cached =
  global._mongooseCache ||
  (global._mongooseCache = { conn: null, promise: null, lastErrorAt: 0 });

export class DatabaseUnavailableError extends Error {
  constructor(message) {
    super(message);
    this.name = "DatabaseUnavailableError";
    this.statusCode = 503;
  }
}

export function sendRouteError(res, context, error, fallbackMessage) {
  if (error instanceof DatabaseUnavailableError) {
    console.warn(`${context}: ${error.message}`);
    return res.status(503).json({ error: error.message });
  }
  console.error(`${context}:`, error);
  return res.status(500).json({ error: fallbackMessage || error.message });
}

function normalizeMongoUri(uri) {
  return uri.replace(/^mongodb:\/\/localhost(?=[:/]|$)/i, "mongodb://127.0.0.1");
}

export async function connectToDatabase() {
  const rawUri = process.env.MONGODB_URI || "mongodb://127.0.0.1:27017/codecollab";
  const mongoUri = normalizeMongoUri(rawUri);

  if (mongoose.connection.readyState === 1 && cached.conn) {
    return cached.conn;
  }

  if (mongoose.connection.readyState === 0) {
    cached.conn = null;
  }

  const now = Date.now();
  if (!cached.promise && cached.lastErrorAt && now - cached.lastErrorAt < RETRY_COOLDOWN_MS) {
    throw new DatabaseUnavailableError(
      "Database unavailable. Start MongoDB or set MONGODB_URI in backend/.env."
    );
  }

  if (!cached.promise) {
    const isLocal = mongoUri.startsWith("mongodb://127.0.0.1");
    cached.promise = mongoose
      .connect(mongoUri, {
        serverSelectionTimeoutMS: 5000,
        ...(isLocal ? { family: 4 } : {}),
      })
      .then((conn) => {
        cached.lastErrorAt = 0;
        return conn;
      })
      .catch((error) => {
        cached.promise = null;
        cached.conn = null;
        cached.lastErrorAt = Date.now();
        throw new DatabaseUnavailableError(
          `Database unavailable (${error.message}). Start MongoDB or set MONGODB_URI in backend/.env.`
        );
      });
  }

  cached.conn = await cached.promise;
  return cached.conn;
}
