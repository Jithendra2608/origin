import { useState } from "react";
import { loginUser, registerUser } from "../services/api.js";

function AuthPage({ onAuthSuccess }) {
  const [mode, setMode] = useState("login");
  const [username, setUsername] = useState("");
  const [password, setPassword] = useState("");
  const [bankName, setBankName] = useState("HDFC Bank");
  const [accountType, setAccountType] = useState("Savings");
  const [error, setError] = useState("");
  const [isSubmitting, setIsSubmitting] = useState(false);

  const handleSubmit = async (event) => {
    event.preventDefault();
    if (isSubmitting) return;
    setError("");
    setIsSubmitting(true);

    try {
      const res =
        mode === "register"
          ? await registerUser({
              username,
              password,
              bankName,
              accountType,
            })
          : await loginUser({ username, password });

      onAuthSuccess?.(res.user, res.accounts || []);
    } catch (err) {
      setError(
        err?.message ||
          "Authentication failed. Ensure backend (:3000) & Neon PostgreSQL are running."
      );
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <main className="flex min-h-screen items-center justify-center bg-[#080F20] px-5 py-10 text-white">
      <div className="w-full max-w-md rounded-3xl border border-white/10 bg-[#142B4D]/50 p-7 shadow-2xl shadow-black/40 sm:p-8">
        <div className="mb-7 flex items-center gap-3">
          <div className="flex h-11 w-11 items-center justify-center rounded-xl bg-gradient-to-br from-blue-500 to-sky-400 text-xl font-black shadow-lg shadow-blue-500/20">
            O
          </div>
          <div>
            <h1 className="text-2xl font-bold tracking-wide">ORGIN</h1>
            <p className="text-[10px] uppercase tracking-[0.2em] text-slate-400">
              Personal Finance Investigator
            </p>
          </div>
        </div>

        <div className="mb-6 grid grid-cols-2 rounded-xl border border-white/10 bg-[#080F20]/70 p-1">
          <button
            type="button"
            onClick={() => {
              setMode("login");
              setError("");
            }}
            className={`rounded-lg py-2 text-xs font-semibold transition ${
              mode === "login"
                ? "bg-blue-600 text-white"
                : "text-slate-400 hover:text-white"
            }`}
          >
            Sign In
          </button>
          <button
            type="button"
            onClick={() => {
              setMode("register");
              setError("");
            }}
            className={`rounded-lg py-2 text-xs font-semibold transition ${
              mode === "register"
                ? "bg-blue-600 text-white"
                : "text-slate-400 hover:text-white"
            }`}
          >
            Create Account
          </button>
        </div>

        {error && (
          <div className="mb-5 rounded-xl border border-rose-400/25 bg-rose-500/10 p-3 text-xs text-rose-200">
            {error}
          </div>
        )}

        <form onSubmit={handleSubmit} className="space-y-4">
          <div>
            <label className="block text-xs font-semibold uppercase tracking-wider text-slate-400">
              Username
            </label>
            <input
              type="text"
              required
              value={username}
              onChange={(e) => setUsername(e.target.value)}
              placeholder="e.g. santhosh"
              className="mt-1.5 w-full rounded-xl border border-white/10 bg-[#080F20] px-4 py-2.5 text-sm text-white outline-none focus:border-sky-400"
            />
          </div>

          <div>
            <label className="block text-xs font-semibold uppercase tracking-wider text-slate-400">
              Password
            </label>
            <input
              type="password"
              required
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              placeholder="••••••••"
              className="mt-1.5 w-full rounded-xl border border-white/10 bg-[#080F20] px-4 py-2.5 text-sm text-white outline-none focus:border-sky-400"
            />
          </div>

          {mode === "register" && (
            <div className="grid gap-3 sm:grid-cols-2">
              <div>
                <label className="block text-xs font-semibold uppercase tracking-wider text-slate-400">
                  Bank Name
                </label>
                <input
                  type="text"
                  required
                  value={bankName}
                  onChange={(e) => setBankName(e.target.value)}
                  placeholder="HDFC Bank"
                  className="mt-1.5 w-full rounded-xl border border-white/10 bg-[#080F20] px-3 py-2.5 text-sm text-white outline-none focus:border-sky-400"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold uppercase tracking-wider text-slate-400">
                  Initial Account
                </label>
                <select
                  value={accountType}
                  onChange={(e) => setAccountType(e.target.value)}
                  className="mt-1.5 w-full rounded-xl border border-white/10 bg-[#080F20] px-3 py-2.5 text-sm text-white outline-none focus:border-sky-400"
                >
                  <option value="Savings">Savings</option>
                  <option value="Business">Business</option>
                </select>
              </div>
            </div>
          )}

          <button
            type="submit"
            disabled={isSubmitting}
            className="mt-2 w-full rounded-xl bg-blue-600 py-3 text-sm font-semibold text-white transition hover:bg-blue-500 disabled:opacity-50"
          >
            {isSubmitting
              ? "Please wait..."
              : mode === "register"
                ? "Create Account & Sign In →"
                : "Sign In →"}
          </button>
        </form>

        <p className="mt-5 text-center text-xs leading-5 text-slate-400">
          Inside one sign-in, you can switch between your{" "}
          <span className="text-sky-300">Savings</span> and{" "}
          <span className="text-sky-300">Business</span> accounts. To test a
          different bank user, sign out and log in with another username.
        </p>
      </div>
    </main>
  );
}

export default AuthPage;
