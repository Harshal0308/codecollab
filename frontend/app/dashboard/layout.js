"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import Link from "next/link";

export default function DashboardLayout({ children }) {
  const [authorized, setAuthorized] = useState(false);
  const router = useRouter();

  useEffect(() => {
    const token = localStorage.getItem("token");
    if (!token) {
      router.replace("/login");
    } else {
      setAuthorized(true);
    }
  }, [router]);

  const handleLogout = () => {
    localStorage.removeItem("token");
    localStorage.removeItem("username");
    setAuthorized(false);
    router.push("/");
  };

  if (!authorized) {
    return (
      <div className="flex items-center justify-center min-h-screen bg-gray-900 text-white">
        Loading...
      </div>
    );
  }

  return (
    <div className="flex flex-col md:flex-row min-h-screen bg-gray-900">
      <aside className="w-full md:w-64 bg-gray-800 text-white p-4 flex flex-col border-b md:border-b-0 md:border-r border-gray-700">
        <h2 className="text-lg font-bold mb-4">CodeCollab</h2>
        <nav className="flex flex-col gap-2">
          <Link href="/dashboard" className="bg-gray-700 hover:bg-gray-600 p-2 rounded">
            Dashboard
          </Link>
          <Link href="/create-room" className="bg-gray-700 hover:bg-gray-600 p-2 rounded">
            Create Room
          </Link>
          <Link href="/join-room" className="bg-gray-700 hover:bg-gray-600 p-2 rounded">
            Join Room
          </Link>
          <button
            onClick={handleLogout}
            className="bg-red-600 hover:bg-red-700 p-2 mt-4 rounded text-left"
          >
            Logout
          </button>
        </nav>
      </aside>

      <main className="flex-1 overflow-y-auto">{children}</main>
    </div>
  );
}
