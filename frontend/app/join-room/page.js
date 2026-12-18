"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import Link from "next/link";
import { apiFetch } from "@/lib/api";

export default function JoinRoom() {
  const [roomId, setRoomId] = useState("");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");
  const router = useRouter();

  const handleJoinRoom = async (e) => {
    e.preventDefault();
    const trimmedRoomId = roomId.trim();
    if (!trimmedRoomId) return;

    setError("");
    setLoading(true);

    try {
      const token = localStorage.getItem("token");
      if (!token) {
        router.push("/login");
        return;
      }

      const res = await apiFetch("/api/rooms", {
        method: "POST",
        token,
        body: { roomId: trimmedRoomId },
      });

      const data = await res.json();
      if (res.status === 401) {
        localStorage.removeItem("token");
        localStorage.removeItem("username");
        router.push("/login");
        return;
      }
      if (!res.ok) throw new Error(data.error || "Failed to join room");

      router.push(
        `/room/${encodeURIComponent(trimmedRoomId)}?username=${encodeURIComponent(data.username)}`
      );
    } catch (err) {
      setError(err.message || "Error joining room.");
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="flex flex-col items-center justify-center min-h-screen bg-gray-900 text-white px-4">
      <div className="bg-gray-800 w-full max-w-md p-6 sm:p-8 rounded-xl shadow-lg text-center">
        <h1 className="text-3xl font-bold mb-6">Join Room</h1>
        {error && (
          <p className="mb-4 p-2 text-sm text-red-300 bg-red-900/40 border border-red-700 rounded">
            {error}
          </p>
        )}
        <form onSubmit={handleJoinRoom} className="flex flex-col gap-3">
          <input
            type="text"
            placeholder="Enter Room ID"
            value={roomId}
            onChange={(e) => setRoomId(e.target.value)}
            className="p-3 bg-gray-900 border border-gray-600 rounded text-white placeholder-gray-400"
          />
          <button
            type="submit"
            disabled={loading || !roomId.trim()}
            className="bg-blue-600 px-4 py-3 rounded text-white font-semibold hover:bg-blue-700 disabled:bg-gray-600 disabled:cursor-not-allowed"
          >
            {loading ? "Joining..." : "Join Room"}
          </button>
        </form>
        <div className="mt-4">
          <Link href="/dashboard" className="text-sm text-gray-400 hover:text-white">
            &larr; Back to Dashboard
          </Link>
        </div>
      </div>
    </div>
  );
}
