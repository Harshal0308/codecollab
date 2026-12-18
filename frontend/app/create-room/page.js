"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import Link from "next/link";
import { v4 as uuidv4 } from "uuid";
import { apiFetch } from "@/lib/api";

export default function CreateRoom() {
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");
  const router = useRouter();

  const handleCreateRoom = async () => {
    setError("");
    setLoading(true);
    const roomId = uuidv4();

    try {
      const token = localStorage.getItem("token");
      if (!token) {
        router.push("/login");
        return;
      }

      const res = await apiFetch("/api/rooms", {
        method: "POST",
        token,
        body: { roomId },
      });

      const data = await res.json();
      if (res.status === 401) {
        localStorage.removeItem("token");
        localStorage.removeItem("username");
        router.push("/login");
        return;
      }
      if (!res.ok) throw new Error(data.error || "Failed to create room");

      router.push(
        `/room/${encodeURIComponent(roomId)}?username=${encodeURIComponent(data.username)}`
      );
    } catch (err) {
      setError(err.message || "Error creating room.");
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="flex items-center justify-center min-h-screen bg-gray-900 px-4">
      <div className="bg-gray-800 w-full max-w-sm sm:max-w-md md:max-w-lg p-6 sm:p-8 rounded-xl shadow-lg text-white text-center">
        <h1 className="text-2xl sm:text-3xl font-bold mb-6">Create a New Room</h1>
        {error && (
          <p className="mb-4 p-2 text-sm text-red-300 bg-red-900/40 border border-red-700 rounded">
            {error}
          </p>
        )}
        <button
          onClick={handleCreateRoom}
          disabled={loading}
          className={`w-full py-3 rounded font-semibold ${
            loading
              ? "bg-gray-600 cursor-not-allowed"
              : "bg-green-600 hover:bg-green-700"
          }`}
        >
          {loading ? "Creating..." : "Create Room"}
        </button>
        <div className="mt-4">
          <Link href="/dashboard" className="text-sm text-gray-400 hover:text-white">
            &larr; Back to Dashboard
          </Link>
        </div>
      </div>
    </div>
  );
}
