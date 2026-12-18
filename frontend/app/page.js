"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { v4 as uuidv4 } from "uuid";
import Link from "next/link";

export default function Home() {
  const [roomId, setRoomId] = useState("");
  const [username, setUsername] = useState("");
  const router = useRouter();

  const trimmedUsername = username.trim();
  const trimmedRoomId = roomId.trim();

  const navigateToRoom = (targetRoomId) => {
    if (!trimmedUsername || !targetRoomId) return;
    router.push(
      `/room/${encodeURIComponent(targetRoomId)}?username=${encodeURIComponent(trimmedUsername)}`
    );
  };

  return (
    <div className="min-h-screen flex flex-col bg-gray-900 text-white">
      <div className="flex justify-between items-center p-4 border-b border-gray-700">
        <h1 className="text-2xl font-bold text-white drop-shadow-[0_0_10px_rgba(59,130,246,0.7)]">
          CodeCollab
        </h1>
        <div className="flex items-center gap-4">
          <Link href="/signup" className="text-sm text-gray-300 hover:text-white">
            Sign Up
          </Link>
          <Link href="/login" className="text-sm text-gray-300 hover:text-white">
            Log In
          </Link>
        </div>
      </div>

      <div className="flex-1 flex items-center justify-center px-4">
        <div className="bg-gray-800 p-10 rounded-2xl shadow-lg flex flex-col items-center w-full max-w-md">
          <h2 className="text-3xl font-bold mb-10 text-white">Try CodeCollab</h2>

          <input
            type="text"
            placeholder="Enter your username"
            className="w-full p-3 mb-4 border border-gray-600 rounded bg-gray-900 text-white placeholder-gray-400"
            value={username}
            onChange={(e) => setUsername(e.target.value)}
          />

          <input
            type="text"
            placeholder="Enter Room ID"
            className="w-full p-3 mb-4 border border-gray-600 rounded bg-gray-900 text-white placeholder-gray-400"
            value={roomId}
            onChange={(e) => setRoomId(e.target.value)}
          />

          <button
            onClick={() => navigateToRoom(trimmedRoomId)}
            disabled={!trimmedUsername || !trimmedRoomId}
            className={`w-full p-3 mb-3 rounded text-white ${
              trimmedUsername && trimmedRoomId
                ? "bg-blue-600 hover:bg-blue-700"
                : "bg-gray-700 cursor-not-allowed"
            }`}
          >
            Join Room
          </button>

          <button
            onClick={() => navigateToRoom(uuidv4())}
            disabled={!trimmedUsername}
            className={`w-full p-3 rounded text-white ${
              trimmedUsername
                ? "bg-green-600 hover:bg-green-700"
                : "bg-gray-700 cursor-not-allowed"
            }`}
          >
            Create Room
          </button>
        </div>
      </div>
    </div>
  );
}
