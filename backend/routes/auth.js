import { Router } from "express";
import bcrypt from "bcryptjs";
import { connectToDatabase, sendRouteError } from "../config/db.js";
import { signAuthToken } from "../middleware/auth.js";
import User from "../models/User.js";

const router = Router();

function sanitizeUser(user) {
  return {
    id: user._id.toString(),
    username: user.username,
    email: user.email,
  };
}

// POST /api/auth -> Signup
router.post("/", async (req, res) => {
  try {
    const username = req.body.username?.trim();
    const email = req.body.email?.trim().toLowerCase();
    const password = req.body.password;

    if (!username || !email || !password) {
      return res.status(400).json({
        error: "Username, email, and password are required.",
      });
    }

    await connectToDatabase();

    const existingUser = await User.exists({ email });
    if (existingUser) {
      return res.status(400).json({ error: "User already exists!" });
    }

    const hashedPassword = await bcrypt.hash(password, 10);
    const newUser = await User.create({ username, email, password: hashedPassword });
    const token = signAuthToken(newUser);

    return res.status(201).json({
      message: "User created successfully!",
      user: sanitizeUser(newUser),
      token,
    });
  } catch (error) {
    return sendRouteError(res, "Signup API", error);
  }
});

// PUT /api/auth -> Login
router.put("/", async (req, res) => {
  try {
    const email = req.body.email?.trim().toLowerCase();
    const password = req.body.password;

    if (!email || !password) {
      return res.status(400).json({
        error: "Email and password are required.",
      });
    }

    await connectToDatabase();

    const user = await User.findOne({ email }).select("_id username email password").lean();
    if (!user) {
      return res.status(400).json({ error: "User not found!" });
    }

    const isValid = await bcrypt.compare(password, user.password);
    if (!isValid) {
      return res.status(401).json({ error: "Invalid credentials!" });
    }

    const token = signAuthToken(user);

    return res.status(200).json({
      message: "Login successful!",
      token,
      user: sanitizeUser(user),
    });
  } catch (error) {
    return sendRouteError(res, "Login API", error);
  }
});

export default router;
