
import { useRef, useState } from "react";

import {
  UploadIcon,
  FileTextIcon,
  CheckCircleIcon,
  AlertCircleIcon,
  CloseIcon,
} from "../components/Icons.jsx";
import { uploadStatement } from "../services/api.js";

function UploadStatements({
  accountId,
  accounts = [],
  onAccountIdChange,
  onCreateAccount,
  onUploadSuccess,
  onNavigate,
}) {
  const [selectedFile, setSelectedFile] = useState(null);
  const [localAccountId, setLocalAccountId] = useState(accountId || "");
  const [newBankName, setNewBankName] = useState("");
  const [isCreatingAccount, setIsCreatingAccount] = useState(false);
  const [error, setError] = useState("");
  const [message, setMessage] = useState("");
  const [uploadResult, setUploadResult] = useState(null);
  const [isUploading, setIsUploading] = useState(false);
  const [isDragging, setIsDragging] = useState(false);

  const fileInputRef = useRef(null);

  const allowedTypes = [".csv", ".xlsx", ".xls", ".pdf"];

  const validateFile = (file) => {
    if (!file) return;

    const extension = file.name
      .substring(file.name.lastIndexOf("."))
      .toLowerCase();

    if (!allowedTypes.includes(extension)) {
      setError(
        "Unsupported file format. Please upload CSV, Excel or PDF."
      );
      setSelectedFile(null);
      setMessage("");
      setUploadResult(null);
      return;
    }

    setError("");
    setMessage("");
    setUploadResult(null);
    setSelectedFile(file);
  };

  const handleFileChange = (event) => {
    validateFile(event.target.files[0]);
    event.target.value = "";
  };

  const handleDrop = (event) => {
    event.preventDefault();
    setIsDragging(false);

    const file = event.dataTransfer.files[0];
    validateFile(file);
  };

  const removeFile = () => {
    setSelectedFile(null);
    setError("");
    setMessage("");
    setUploadResult(null);
  };

  const handleUpload = async () => {
    if (!selectedFile || isUploading) return;

    const targetAccountId = (localAccountId || accountId || "").trim();
    if (!targetAccountId) {
      setError("Please enter your Account ID (UUID) before uploading.");
      return;
    }

    if (targetAccountId !== accountId) {
      onAccountIdChange?.(targetAccountId);
    }

    setIsUploading(true);
    setError("");
    setMessage("");
    setUploadResult(null);

    try {
      const response = await uploadStatement(targetAccountId, selectedFile);
      setUploadResult(response);
      setMessage(response.message || "Statement processed successfully.");
      onUploadSuccess?.();
    } catch (err) {
      setError(
        err?.message ||
          "Failed to upload statement. Make sure the backend server is running on port 3000."
      );
    } finally {
      setIsUploading(false);
    }
  };

  const newlySavedCount =
    typeof uploadResult?.summary?.newlySaved === "object"
      ? uploadResult.summary.newlySaved?.inserted ?? 0
      : uploadResult?.summary?.newlySaved ?? 0;

  return (
    <main className="min-h-screen bg-[#080F20] px-5 py-10 text-white sm:px-8 lg:px-10">
      <div className="mx-auto max-w-5xl">

        {/* Introduction */}
        <div className="mb-9">
          <p className="text-xs font-semibold uppercase tracking-[0.25em] text-sky-400">
            DATA IMPORT CENTER
          </p>

          <h1 className="mt-3 text-3xl font-bold">
            Bring your finances into focus.
          </h1>

          <p className="mt-3 max-w-2xl text-sm leading-7 text-slate-400">
            Upload your bank statements to parse, normalize, deduplicate,
            and store transactions in PostgreSQL for AI investigation.
          </p>
        </div>

        {/* Upload area */}
        <div className="rounded-3xl border border-white/10 bg-[#142B4D]/40 p-5 shadow-xl shadow-black/10 sm:p-8">

          {/* Account selector / quick create */}
          <div className="mb-6 space-y-3">
            {accounts.length > 0 && (
              <div>
                <label className="block text-xs font-semibold uppercase tracking-wider text-slate-400">
                  Select Bank Account
                </label>
                <select
                  value={localAccountId || accountId}
                  onChange={(e) => {
                    setLocalAccountId(e.target.value);
                    onAccountIdChange?.(e.target.value);
                  }}
                  className="mt-2 w-full rounded-xl border border-white/10 bg-[#080F20]/80 px-4 py-3 text-sm text-white outline-none focus:border-sky-400"
                >
                  {accounts.map((acc) => (
                    <option key={acc.id} value={acc.id}>
                      {acc.bankName} ({acc.accountType || acc.currency}) — {acc.id.slice(0, 8)}...
                    </option>
                  ))}
                </select>
              </div>
            )}

            <div className="grid gap-3 sm:grid-cols-2">
              <div>
                <label
                  htmlFor="account-id-input"
                  className="block text-xs font-semibold uppercase tracking-wider text-slate-400"
                >
                  Target Account ID (UUID)
                </label>
                <input
                  id="account-id-input"
                  type="text"
                  value={localAccountId || accountId}
                  onChange={(event) => setLocalAccountId(event.target.value)}
                  placeholder="Paste UUID or create an account →"
                  className="mt-2 w-full rounded-xl border border-white/10 bg-[#080F20]/80 px-4 py-3 text-sm text-white placeholder-slate-500 outline-none transition focus:border-sky-400"
                />
              </div>

              {onCreateAccount && (
                <div>
                  <label className="block text-xs font-semibold uppercase tracking-wider text-slate-400">
                    Or Create New Account
                  </label>
                  <div className="mt-2 flex gap-2">
                    <input
                      type="text"
                      value={newBankName}
                      onChange={(e) => setNewBankName(e.target.value)}
                      placeholder="Bank name (e.g. HDFC Bank)"
                      className="min-w-0 flex-1 rounded-xl border border-white/10 bg-[#080F20]/80 px-4 py-3 text-sm text-white placeholder-slate-500 outline-none focus:border-emerald-400"
                    />
                    <button
                      type="button"
                      disabled={isCreatingAccount || !newBankName.trim()}
                      onClick={async () => {
                        setIsCreatingAccount(true);
                        setError("");
                        try {
                          const created = await onCreateAccount({
                            bankName: newBankName.trim(),
                          });
                          if (created?.id) {
                            setLocalAccountId(created.id);
                            setNewBankName("");
                            setMessage(`Created account "${created.bankName}".`);
                          }
                        } catch (err) {
                          setError(
                            err?.message ||
                              "Could not create account. Ensure backend (:3000) & PostgreSQL are running."
                          );
                        } finally {
                          setIsCreatingAccount(false);
                        }
                      }}
                      className="shrink-0 rounded-xl bg-emerald-600 px-4 py-3 text-xs font-semibold text-white transition hover:bg-emerald-500 disabled:opacity-50"
                    >
                      {isCreatingAccount ? "Creating..." : "+ Create"}
                    </button>
                  </div>
                </div>
              )}
            </div>
          </div>

          <div
            onDragOver={(event) => {
              event.preventDefault();
              setIsDragging(true);
            }}
            onDragLeave={() => setIsDragging(false)}
            onDrop={handleDrop}
            className={`rounded-2xl border-2 border-dashed p-8 text-center transition-all duration-200 sm:p-14 ${
              isDragging
                ? "border-sky-400 bg-blue-500/10"
                : "border-sky-400/20 bg-[#080F20]/60 hover:border-sky-400/60"
            }`}
          >
            <div className="mx-auto flex h-20 w-20 items-center justify-center rounded-2xl border border-sky-400/20 bg-blue-500/10">
              <UploadIcon className="h-10 w-10 text-sky-400" />
            </div>

            <h2 className="mt-6 text-xl font-semibold">
              Drop your bank statement here
            </h2>

            <p className="mt-3 text-sm text-slate-400">
              Drag and drop your file, or browse your computer.
            </p>

            <label className="mt-7 inline-flex cursor-pointer items-center gap-2 rounded-xl bg-blue-600 px-6 py-3 text-sm font-semibold text-white shadow-lg shadow-blue-600/20 transition hover:bg-blue-500">
              <UploadIcon className="h-4 w-4" />
              Choose File

              <input
                ref={fileInputRef}
                type="file"
                accept=".csv,.xls,.xlsx,.pdf"
                onChange={handleFileChange}
                className="hidden"
              />
            </label>

            <p className="mt-5 text-xs text-slate-500">
              Supported formats: CSV, XLS, XLSX, PDF (max 5 MB)
            </p>
          </div>

          {/* Error */}
          {error && (
            <div className="mt-5 flex items-start gap-3 rounded-xl border border-rose-400/20 bg-rose-500/10 p-4">
              <AlertCircleIcon className="h-5 w-5 shrink-0 text-rose-400" />
              <p className="text-sm text-rose-300">{error}</p>
            </div>
          )}

          {/* Selected file */}
          {selectedFile && (
            <div className="mt-6 rounded-2xl border border-sky-400/20 bg-[#080F20]/60 p-5">
              <div className="flex items-center gap-4">
                <div className="flex h-12 w-12 shrink-0 items-center justify-center rounded-xl bg-blue-500/15">
                  <FileTextIcon className="h-7 w-7 text-sky-400" />
                </div>

                <div className="min-w-0 flex-1">
                  <p className="truncate font-semibold text-white">
                    {selectedFile.name}
                  </p>

                  <p className="mt-1 text-xs text-slate-400">
                    {(selectedFile.size / 1024).toFixed(2)} KB
                  </p>
                </div>

                <CheckCircleIcon className="h-6 w-6 shrink-0 text-emerald-400" />

                <button
                  type="button"
                  onClick={removeFile}
                  aria-label="Remove selected file"
                  className="rounded-lg p-2 text-slate-400 transition hover:bg-rose-500/10 hover:text-rose-400"
                >
                  <CloseIcon className="h-5 w-5" />
                </button>
              </div>
            </div>
          )}

          {/* Status message & summary */}
          {message && (
            <div className="mt-5 rounded-xl border border-emerald-400/20 bg-emerald-500/10 p-5 text-sm leading-6 text-emerald-200">
              <p className="font-semibold">{message}</p>

              {uploadResult?.summary && (
                <div className="mt-4 grid gap-3 sm:grid-cols-5">
                  <div className="rounded-lg bg-[#080F20]/60 p-3">
                    <p className="text-xs text-slate-400">Total rows</p>
                    <p className="mt-1 text-lg font-bold text-white">
                      {uploadResult.summary.totalRows}
                    </p>
                  </div>
                  <div className="rounded-lg bg-[#080F20]/60 p-3">
                    <p className="text-xs text-slate-400">Valid rows</p>
                    <p className="mt-1 text-lg font-bold text-sky-300">
                      {uploadResult.summary.validRows}
                    </p>
                  </div>
                  <div className="rounded-lg bg-[#080F20]/60 p-3">
                    <p className="text-xs text-slate-400">Invalid rows</p>
                    <p className="mt-1 text-lg font-bold text-rose-300">
                      {uploadResult.summary.invalidRows}
                    </p>
                  </div>
                  <div className="rounded-lg bg-[#080F20]/60 p-3">
                    <p className="text-xs text-slate-400">Duplicates</p>
                    <p className="mt-1 text-lg font-bold text-amber-300">
                      {uploadResult.summary.duplicatesInFile}
                    </p>
                  </div>
                  <div className="rounded-lg bg-[#080F20]/60 p-3">
                    <p className="text-xs text-slate-400">Newly saved</p>
                    <p className="mt-1 text-lg font-bold text-emerald-300">
                      {newlySavedCount}
                    </p>
                  </div>
                </div>
              )}

              {onNavigate && (
                <div className="mt-4 flex flex-wrap gap-3">
                  <button
                    type="button"
                    onClick={() => onNavigate("Dashboard")}
                    className="rounded-lg bg-blue-600 px-4 py-2 text-xs font-semibold text-white transition hover:bg-blue-500"
                  >
                    View Dashboard →
                  </button>
                  <button
                    type="button"
                    onClick={() => onNavigate("Investigation Feed")}
                    className="rounded-lg border border-white/10 bg-white/5 px-4 py-2 text-xs font-semibold text-slate-200 transition hover:bg-white/10"
                  >
                    Open Investigation Feed →
                  </button>
                </div>
              )}
            </div>
          )}

          {/* Upload button */}
          <button
            type="button"
            onClick={handleUpload}
            disabled={!selectedFile || isUploading}
            className="mt-6 w-full rounded-xl bg-blue-600 py-4 text-sm font-semibold text-white transition hover:bg-blue-500 disabled:cursor-not-allowed disabled:bg-slate-700 disabled:text-slate-400"
          >
            {isUploading
              ? "Uploading and Processing Statement..."
              : "Upload & Process Statement →"}
          </button>

          <p className="mt-3 text-center text-xs text-slate-500">
            Connected to{" "}
            <code className="text-slate-400">POST /api/transactions/upload</code>
          </p>
        </div>

        {/* How it works */}
        <div className="mt-8 grid gap-4 md:grid-cols-3">
          {[
            {
              number: "01",
              title: "Upload",
              description: "Select your bank statement file.",
            },
            {
              number: "02",
              title: "Analyze",
              description: "Parse, validate, and deduplicate transactions.",
            },
            {
              number: "03",
              title: "Investigate",
              description: "Explore spending patterns and AI investigations.",
            },
          ].map((step) => (
            <div
              key={step.number}
              className="rounded-2xl border border-white/10 bg-[#142B4D]/40 p-5"
            >
              <p className="text-sm font-bold text-sky-400">
                {step.number}
              </p>

              <h3 className="mt-3 font-semibold text-white">
                {step.title}
              </h3>

              <p className="mt-2 text-sm leading-6 text-slate-400">
                {step.description}
              </p>
            </div>
          ))}
        </div>

      </div>
    </main>
  );
}

export default UploadStatements;
