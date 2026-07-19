"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { api } from "@/app/lib/api";
import { useAuth } from "@/app/context/AuthContext";

export default function LoginPage() {
  const [step, setStep] = useState<"phone" | "otp">("phone");
  const [phone, setPhone] = useState("");
  const [otp, setOtp] = useState("");
  const [devOtp, setDevOtp] = useState("");
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(false);
  const router = useRouter();
  const { login } = useAuth();

  const handleRequestOtp = async () => {
    setError("");
    if (!phone.trim()) {
      setError("Enter a phone number");
      return;
    }
    setLoading(true);
    try {
      const res = await api.requestOtp(phone.trim());
      setDevOtp(res.otp || "");
      setStep("otp");
    } catch (e: any) {
      setError("Could not send OTP. Try again.");
    } finally {
      setLoading(false);
    }
  };

  const handleVerifyOtp = async () => {
    setError("");
    if (!otp.trim()) {
      setError("Enter the OTP");
      return;
    }
    setLoading(true);
    try {
      const res = await api.verifyOtp(phone.trim(), otp.trim());
      await login(res.access_token);
      if (res.is_onboarded) {
        router.push("/");
      } else {
        router.push("/onboard");
      }
    } catch (e: any) {
      setError("Invalid OTP. Try again.");
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="min-h-screen flex items-center justify-center bg-[#f0f2f5]">
      <div className="bg-white rounded-xl shadow-md p-8 w-full max-w-sm">
        <div className="flex flex-col items-center mb-6">
          <div className="w-14 h-14 rounded-full bg-[#2C6BED] flex items-center justify-center text-white text-2xl font-bold mb-3">
            S
          </div>
          <h1 className="text-xl font-semibold text-gray-800">Signal Clone</h1>
          <p className="text-sm text-gray-500 mt-1">
            {step === "phone" ? "Enter your phone number" : "Enter the code we sent you"}
          </p>
        </div>

        {step === "phone" && (
          <div className="space-y-4">
            <input
              type="tel"
              placeholder="Phone number"
              value={phone}
              onChange={(e) => setPhone(e.target.value)}
              className="w-full border border-gray-300 rounded-lg px-4 py-2.5 outline-none focus:border-[#2C6BED] text-gray-800"
            />
            {error && <p className="text-red-500 text-sm">{error}</p>}
            <button
              onClick={handleRequestOtp}
              disabled={loading}
              className="w-full bg-[#2C6BED] text-white rounded-lg py-2.5 font-medium hover:bg-[#2258c9] transition disabled:opacity-50"
            >
              {loading ? "Sending..." : "Continue"}
            </button>
          </div>
        )}

        {step === "otp" && (
          <div className="space-y-4">
            {devOtp && (
              <div className="bg-yellow-50 border border-yellow-200 text-yellow-800 text-sm rounded-lg px-3 py-2">
                Dev mode — your OTP is: <strong>{devOtp}</strong>
              </div>
            )}
            <input
              type="text"
              placeholder="Enter OTP"
              value={otp}
              onChange={(e) => setOtp(e.target.value)}
              className="w-full border border-gray-300 rounded-lg px-4 py-2.5 outline-none focus:border-[#2C6BED] text-gray-800"
            />
            {error && <p className="text-red-500 text-sm">{error}</p>}
            <button
              onClick={handleVerifyOtp}
              disabled={loading}
              className="w-full bg-[#2C6BED] text-white rounded-lg py-2.5 font-medium hover:bg-[#2258c9] transition disabled:opacity-50"
            >
              {loading ? "Verifying..." : "Verify"}
            </button>
            <button
              onClick={() => setStep("phone")}
              className="w-full text-sm text-gray-500 hover:text-gray-700"
            >
              Change phone number
            </button>
          </div>
        )}
      </div>
    </div>
  );
}