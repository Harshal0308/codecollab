const MAX_CHAT_HISTORY = 200;
const ROOM_IDLE_TTL_MS = 30 * 60 * 1000;

const rooms = new Map();
const userSocketMap = new Map();

function getOrCreateRoom(roomId) {
  let room = rooms.get(roomId);
  if (!room) {
    room = {
      files: [],
      messages: [],
      lastOutput: { output: "", error: "" },
      cleanupTimer: null,
    };
    rooms.set(roomId, room);
  } else if (room.cleanupTimer) {
    clearTimeout(room.cleanupTimer);
    room.cleanupTimer = null;
  }
  return room;
}

function scheduleRoomCleanup(roomId) {
  const room = rooms.get(roomId);
  if (!room || room.cleanupTimer) return;

  room.cleanupTimer = setTimeout(() => {
    if (rooms.has(roomId)) {
      rooms.delete(roomId);
    }
  }, ROOM_IDLE_TTL_MS);

  if (typeof room.cleanupTimer.unref === "function") {
    room.cleanupTimer.unref();
  }
}

function appendChatMessage(room, entry) {
  room.messages.push(entry);
  if (room.messages.length > MAX_CHAT_HISTORY) {
    room.messages.splice(0, room.messages.length - MAX_CHAT_HISTORY);
  }
}

export function registerSocketHandlers(io) {
  io.on("connection", (socket) => {
    // WebRTC video signaling
    socket.on("join-video", ({ roomId, userId }) => {
      if (!roomId || !userId) return;
      const videoRoom = `video:${roomId}`;
      userSocketMap.set(userId, socket.id);
      socket.data.videoRoomId = roomId;
      socket.data.videoUserId = userId;
      socket.join(videoRoom);
      socket.to(videoRoom).emit("user-joined-video", { peerId: userId });
    });

    socket.on("video-offer", ({ target, caller, sdp }) => {
      const targetSocketId = userSocketMap.get(target);
      if (targetSocketId) {
        io.to(targetSocketId).emit("video-offer", { caller, sdp });
      }
    });

    socket.on("video-answer", ({ target, caller, sdp }) => {
      const targetSocketId = userSocketMap.get(target);
      if (targetSocketId) {
        io.to(targetSocketId).emit("video-answer", { caller, sdp });
      }
    });

    socket.on("ice-candidate", ({ target, from, candidate }) => {
      const targetSocketId = userSocketMap.get(target);
      if (targetSocketId) {
        io.to(targetSocketId).emit("ice-candidate", { from, candidate });
      }
    });

    socket.on("leave-video", ({ roomId, userId }) => {
      if (!roomId || !userId || socket.data.videoUserId !== userId) return;
      const videoRoom = `video:${roomId}`;
      socket.leave(videoRoom);
      if (userSocketMap.get(userId) === socket.id) {
        userSocketMap.delete(userId);
      }
      socket.data.videoRoomId = null;
      socket.data.videoUserId = null;
      socket.to(videoRoom).emit("user-left-video", { peerId: userId });
    });

    // Collaborative editor & file sync
    socket.on("joinRoom", (roomId) => {
      if (typeof roomId !== "string" || !roomId.trim()) return;
      socket.join(roomId);
      const room = getOrCreateRoom(roomId);
      socket.emit("filesUpdate", room.files);
      if (room.lastOutput.output || room.lastOutput.error) {
        socket.emit("outputUpdate", room.lastOutput);
      }
    });

    socket.on("filesUpdate", ({ roomId, files }) => {
      if (!roomId || !Array.isArray(files)) return;
      const room = getOrCreateRoom(roomId);
      room.files = files;
      socket.to(roomId).emit("filesUpdate", files);
    });

    socket.on("codeChange", ({ roomId, fileName, language, code }) => {
      if (!roomId || !fileName || typeof code !== "string") return;
      socket.join(roomId);
      const room = getOrCreateRoom(roomId);
      let file = room.files.find((f) => f.name === fileName);
      if (!file) {
        file = {
          name: fileName,
          language: language || "javascript",
          content: code,
        };
        room.files.push(file);
      } else {
        file.content = code;
      }
      socket.to(roomId).emit("codeChange", {
        fileName,
        language: file.language,
        code,
      });
    });

    socket.on("outputUpdate", ({ roomId, output = "", error = "" }) => {
      if (!roomId) return;
      const room = getOrCreateRoom(roomId);
      room.lastOutput = { output, error };
      socket.to(roomId).emit("outputUpdate", { output, error });
    });

    // Live room chat
    socket.on("joinChat", ({ roomId, username }) => {
      if (typeof roomId !== "string" || !roomId.trim()) return;
      socket.join(roomId);
      const room = getOrCreateRoom(roomId);
      const displayUsername = username?.trim() || "Guest";
      const isReconnect =
        socket.data.chatRoomId === roomId &&
        socket.data.chatUsername === displayUsername;
      socket.data.chatRoomId = roomId;
      socket.data.chatUsername = displayUsername;

      socket.emit("chatHistory", room.messages);

      if (!isReconnect) {
        const joinNotice = {
          username: "System",
          message: `${displayUsername} has joined the room.`,
        };
        appendChatMessage(room, joinNotice);
        io.to(roomId).emit("receiveMessage", joinNotice);
      }
    });

    socket.on("leaveChat", () => {
      const { chatRoomId, chatUsername } = socket.data;
      if (!chatRoomId || !chatUsername) return;
      socket.data.chatRoomId = null;
      socket.data.chatUsername = null;

      const room = rooms.get(chatRoomId);
      const leaveNotice = {
        username: "System",
        message: `${chatUsername} has left the room.`,
      };
      if (room) appendChatMessage(room, leaveNotice);
      socket.to(chatRoomId).emit("receiveMessage", leaveNotice);
    });

    socket.on("sendMessage", ({ roomId, message, username }) => {
      if (!roomId || typeof message !== "string" || !message.trim()) return;
      const room = getOrCreateRoom(roomId);
      const entry = {
        username: username?.trim() || "Guest",
        message: message.trim(),
      };
      appendChatMessage(room, entry);
      io.to(roomId).emit("receiveMessage", entry);
    });

    socket.on("disconnecting", () => {
      const { videoRoomId, videoUserId, chatRoomId, chatUsername } = socket.data;

      if (videoUserId && videoRoomId) {
        if (userSocketMap.get(videoUserId) === socket.id) {
          userSocketMap.delete(videoUserId);
        }
        socket.to(`video:${videoRoomId}`).emit("user-left-video", {
          peerId: videoUserId,
        });
      }

      if (chatRoomId && chatUsername) {
        const room = rooms.get(chatRoomId);
        const leaveNotice = {
          username: "System",
          message: `${chatUsername} has left the room.`,
        };
        if (room) appendChatMessage(room, leaveNotice);
        socket.to(chatRoomId).emit("receiveMessage", leaveNotice);
        socket.data.chatRoomId = null;
        socket.data.chatUsername = null;
      }

      for (const roomId of socket.rooms) {
        if (roomId === socket.id || roomId.startsWith("video:")) continue;
        const members = io.sockets.adapter.rooms.get(roomId);
        if (!members || members.size <= 1) {
          scheduleRoomCleanup(roomId);
        }
      }
    });
  });
}
