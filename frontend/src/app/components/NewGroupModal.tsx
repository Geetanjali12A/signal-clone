"use client";

import { useState } from "react";
import { api } from "../lib/api";

type Props = {
  onClose: () => void;
  onGroupCreated: (id: string) => void;
};

export default function NewGroupModal({ onClose, onGroupCreated }: Props) {
  const [step, setStep] = useState<"members" | "name">("members");
  const [query, setQuery] = useState("");
  const [results, setResults] = useState<any[]>([]);
  const [selected, setSelected] = useState<any[]>([]);
  const [groupName, setGroupName] = useState("");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");

  const handleSearch = async (value: string) => {
    setQuery(value);
    setError("");
    if (!value.trim()) {
      setResults([]);
      return;
    }
    try {
      const data = await api.searchUsers(value.trim());
      setResults(data.filter((u: any) => !selected.some((s) => s.id === u.id)));
    } catch (e) {
      setError("Search failed");
    }
  };

  const toggleSelect = (u: any) => {
    setSelected((prev) => [...prev, u]);
    setResults((prev) => prev.filter((r) => r.id !== u.id));
    setQuery("");
  };

  const removeSelected = (id: string) => {
    setSelected((prev) => prev.filter((u) => u.id !== id));
  };

  const handleCreate = async () => {
    setError("");
    if (!groupName.trim()) {
      setError("Enter a group name");
      return;
    }
    if (selected.length === 0) {
      setError("Add at least one member");
      return;
    }
    setLoading(true);
    try {
      const group = await api.createGroup(
        groupName.trim(),
        selected.map((u) => u.id)
      );
      onGroupCreated(group.id);
      onClose();
    } catch (e) {
      setError("Could not create group");
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="fixed inset-0 bg-black/40 flex items-center justify-center z-50">
      <div className="bg-white rounded-xl shadow-lg w-full max-w-md p-6">
        <div className="flex justify-between items-center mb-4">
          <h2 className="text-lg font-semibold text-gray-800">
            {step === "members" ? "Add group members" : "Name your group"}
          </h2>
          <button
            onClick={onClose}
            className="text-gray-400 hover:text-gray-600 text-xl leading-none"
          >
            &times;
          </button>
        </div>

        {step === "members" && (
          <>
            {selected.length > 0 && (
              <div className="flex flex-wrap gap-2 mb-3">
                {selected.map((u) => (
                  <span
                    key={u.id}
                    className="bg-blue-50 text-[#2C6BED] text-sm rounded-full px-3 py-1 flex items-center gap-2"
                  >
                    {u.display_name}
                    <button onClick={() => removeSelected(u.id)}>&times;</button>
                  </span>
                ))}
              </div>
            )}

            <input
              type="text"
              placeholder="Search by phone number or username"
              value={query}
              onChange={(e) => handleSearch(e.target.value)}
              className="w-full border border-gray-300 rounded-lg px-4 py-2.5 outline-none focus:border-[#2C6BED] text-gray-800 mb-3"
            />

            {error && <p className="text-sm text-red-500 mb-2">{error}</p>}

            <div className="max-h-56 overflow-y-auto mb-4">
              {results.map((u) => (
                <div
                  key={u.id}
                  onClick={() => toggleSelect(u)}
                  className="flex items-center gap-3 px-2 py-2 rounded-lg cursor-pointer hover:bg-gray-50"
                >
                  <div
                    className="w-10 h-10 rounded-full flex items-center justify-center text-white font-semibold flex-shrink-0"
                    style={{ backgroundColor: u.avatar_color }}
                  >
                    {u.display_name?.[0]?.toUpperCase()}
                  </div>
                  <div>
                    <p className="font-medium text-gray-800">{u.display_name}</p>
                    <p className="text-sm text-gray-500">{u.phone_number || u.username}</p>
                  </div>
                </div>
              ))}
            </div>

            <button
              onClick={() => setStep("name")}
              disabled={selected.length === 0}
              className="w-full bg-[#2C6BED] text-white rounded-lg py-2.5 font-medium hover:bg-[#2258c9] transition disabled:opacity-50"
            >
              Next
            </button>
          </>
        )}

        {step === "name" && (
          <>
            <input
              type="text"
              placeholder="Group name"
              value={groupName}
              onChange={(e) => setGroupName(e.target.value)}
              autoFocus
              className="w-full border border-gray-300 rounded-lg px-4 py-2.5 outline-none focus:border-[#2C6BED] text-gray-800 mb-3"
            />
            {error && <p className="text-sm text-red-500 mb-2">{error}</p>}
            <div className="flex gap-2">
              <button
                onClick={() => setStep("members")}
                className="flex-1 border border-gray-300 text-gray-600 rounded-lg py-2.5 font-medium hover:bg-gray-50 transition"
              >
                Back
              </button>
              <button
                onClick={handleCreate}
                disabled={loading}
                className="flex-1 bg-[#2C6BED] text-white rounded-lg py-2.5 font-medium hover:bg-[#2258c9] transition disabled:opacity-50"
              >
                {loading ? "Creating..." : "Create Group"}
              </button>
            </div>
          </>
        )}
      </div>
    </div>
  );
}