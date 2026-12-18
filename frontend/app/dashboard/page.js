"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { apiFetch } from "@/lib/api";

export default function Dashboard() {
  const [rooms, setRooms] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const router = useRouter();

  useEffect(() => {
    const fetchRooms = async () => {
      const token = localStorage.getItem("token");
      if (!token) return;

      try {
        const res = await apiFetch("/api/rooms", { token });
        const data = await res.json();

        if (res.status === 401) {
          localStorage.removeItem("token");
          localStorage.removeItem("username");
          router.replace("/login");
          return;
        }
        if (res.ok) {
          setRooms(data.rooms || []);
        } else {
          setError(data.error || "Failed to fetch rooms.");
        }
      } catch {
        setError("Error fetching rooms.");
      } finally {
        setLoading(false);
      }
    };

    fetchRooms();
  }, [router]);

  const handleLeaveRoom = async (roomId) => {
    if (!confirm("Are you sure you want to leave this room?")) return;
    setError("");

    try {
      const token = localStorage.getItem("token");
      const response = await apiFetch("/api/rooms", {
        method: "DELETE",
        token,
        body: { roomId },
      });

      const data = await response.json();
      if (response.ok) {
        setRooms((prevRooms) => prevRooms.filter((room) => room.roomId !== roomId));
      } else {
        setError(data.error || "Error leaving room.");
      }
    } catch {
      setError("Network error while leaving room.");
    }
  };

  const handleJoinRoom = async (roomId) => {
    setError("");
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
      if (!res.ok) throw new Error(data.error || "Failed to join room");

      router.push(
        `/room/${encodeURIComponent(roomId)}?username=${encodeURIComponent(data.username)}`
      );
    } catch (err) {
      setError(err.message || "Error joining room.");
    }
  };

  return (
    <div className="flex flex-col items-center min-h-screen bg-gray-900 text-white p-4 md:p-6">
      <h1 className="text-2xl md:text-3xl font-bold mb-6">Your Rooms</h1>
      {error && (
        <p className="mb-4 p-2 text-sm text-red-300 bg-red-900/40 border border-red-700 rounded">
          {error}
        </p>
      )}
      {loading ? (
        <div className="flex justify-center items-center h-20">
          <div className="animate-spin rounded-full h-10 w-10 border-t-4 border-blue-500"></div>
        </div>
      ) : rooms.length > 0 ? (
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4 w-full max-w-6xl">
          {rooms.map((room) => (
            <div
              key={room.roomId}
              className="bg-gray-800 p-4 rounded-lg shadow-lg hover:shadow-xl transition duration-300 border border-gray-700 hover:border-blue-500 flex flex-col items-center"
            >
              <p className="text-lg font-semibold text-center pb-3 break-all">
                Room ID: <span className="text-blue-400">{room.roomId}</span>
              </p>
              <div className="flex items-center justify-center gap-3 flex-wrap">
                <button
                  className="bg-green-600 px-4 py-1 rounded text-white hover:bg-green-700"
                  onClick={() => handleJoinRoom(room.roomId)}
                >
                  Join Room
                </button>
                <button
                  className="bg-red-600 px-4 py-1 rounded text-white hover:bg-red-700"
                  onClick={() => handleLeaveRoom(room.roomId)}
                >
                  Leave Room
                </button>
              </div>
            </div>
          ))}
        </div>
      ) : (
        <p className="text-gray-400 text-lg mt-4">No rooms found</p>
      )}
    </div>
  );
}
