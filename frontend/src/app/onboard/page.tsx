"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { api } from "@/app/lib/api";
import { useAuth } from "@/app/context/AuthContext";

const COLORS = [
  "#2C6BED", "#00A884", "#E17055", "#6C5CE7",
  "#FD79A8", "#FDCB6E", "#00B894", "#0984E3",
];

export default function OnboardPage() {
  const [displayName, setDisplayName] = useState("");
  const [color, setColor] = useState(COLORS[0]);
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(false);
  const router = useRouter();
  const { refreshUser } = useAuth();

  const handleSubmit = async () => {
    setError("");
    if (!displayName.trim()) {
      setError("Enter a display name");
      return;
    }
    setLoading(true);
    try {
      await api.onboard(displayName.trim(), color);
      await refreshUser();
      router.push("/");
    } catch (e: any) {
      setError("Something went wrong. Try again.");
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="min-h-screen flex items-center justify-center bg-[#f0f2f5]">
      <div className="bg-white rounded-xl shadow-md p-8 w-full max-w-sm">
        <div className="flex flex-col items-center mb-6">
          <div
            className="w-20 h-20 rounded-full flex items-center justify-center text-white text-3xl font-bold mb-4"
            style={{ backgroundColor: color }}
          >
            {displayName.trim() ? displayName.trim()[0].toUpperCase() : "?"}
          </div>
          <h1 className="text-xl font-semibold text-gray-800">Set up your profile</h1>
          <p className="text-sm text-gray-500 mt-1">Choose a name and avatar color</p>
        </div>

        <div className="space-y-4">
          <input
            type="text"
            placeholder="Display name"
            value={displayName}
            onChange={(e) => setDisplayName(e.target.value)}
            className="w-full border border-gray-300 rounded-lg px-4 py-2.5 outline-none focus:border-[#2C6BED] text-gray-800"
          />

          <div>
            <p className="text-sm text-gray-500 mb-2">Avatar color</p>
            <div className="flex flex-wrap gap-2">
              {COLORS.map((c) => (
                <button
                  key={c}
                  onClick={() => setColor(c)}
                  className={`w-8 h-8 rounded-full border-2 ${
                    color === c ? "border-gray-800" : "border-transparent"
                  }`}
                  style={{ backgroundColor: c }}
                />
              ))}
            </div>
          </div>

          {error && <p className="text-red-500 text-sm">{error}</p>}

          <button
            onClick={handleSubmit}
            disabled={loading}
            className="w-full bg-[#2C6BED] text-white rounded-lg py-2.5 font-medium hover:bg-[#2258c9] transition disabled:opacity-50"
          >
            {loading ? "Saving..." : "Continue"}
          </button>
        </div>
      </div>
    </div>
  );
}