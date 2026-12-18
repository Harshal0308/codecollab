import { Router } from "express";
import { sendRouteError } from "../config/db.js";
import { requireAuth } from "../middleware/auth.js";
import Room from "../models/Room.js";

const router = Router();
router.use(requireAuth);

// GET /api/rooms
router.get("/", async (req, res) => {
  try {
    const rooms = await Room.find({ members: req.user._id })
      .select("roomId members createdAt updatedAt")
      .sort({ updatedAt: -1 })
      .lean();

    return res.status(200).json({ rooms });
  } catch (error) {
    return sendRouteError(res, "Fetch rooms", error);
  }
});

// POST /api/rooms
router.post("/", async (req, res) => {
  try {
    const roomId = req.body.roomId?.trim();
    if (!roomId) {
      return res.status(400).json({ error: "Room ID is required" });
    }

    const room = await Room.findOneAndUpdate(
      { roomId },
      { $addToSet: { members: req.user._id } },
      { new: true, upsert: true }
    ).lean();

    return res.status(201).json({
      message: "Room created/joined successfully!",
      username: req.user.username,
      room,
    });
  } catch (error) {
    return sendRouteError(res, "Create/join room", error);
  }
});

// DELETE /api/rooms
router.delete("/", async (req, res) => {
  try {
    const roomId = req.body.roomId?.trim();
    if (!roomId) {
      return res.status(400).json({ error: "Room ID is required" });
    }

    const updatedRoom = await Room.findOneAndUpdate(
      { roomId, members: req.user._id },
      { $pull: { members: req.user._id } },
      { new: true }
    ).lean();

    if (!updatedRoom) {
      const exists = await Room.exists({ roomId });
      return res.status(exists ? 400 : 404).json({
        error: exists ? "You are not a member of this room" : "Room not found",
      });
    }

    if (updatedRoom.members.length === 0) {
      await Room.deleteOne({ _id: updatedRoom._id });
    }

    return res.status(200).json({
      message: "Left room successfully!",
      updatedRoom,
    });
  } catch (error) {
    return sendRouteError(res, "Leave room", error);
  }
});

export default router;
