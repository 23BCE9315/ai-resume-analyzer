import { useState, useCallback, useRef } from "react";
import { useDropzone } from "react-dropzone";
import { motion, AnimatePresence } from "framer-motion";
import { UploadCloud, FileText, X, CheckCircle, ArrowUp, Loader2 } from "lucide-react";
import API from "../services/api";
function formatBytes(bytes) {
  if (bytes < 1024) return bytes + " B";
  if (bytes < 1024 * 1024) return (bytes / 1024).toFixed(1) + " KB";
  return (bytes / (1024 * 1024)).toFixed(2) + " MB";
}

export default function PDFDropzone({ onUpload }) {
  const [file, setFile] = useState(null);
  const [error, setError] = useState("");
  const [uploading, setUploading] = useState(false);
  const [success, setSuccess] = useState(false);

  const onDrop = useCallback(
    (accepted, rejected) => {
      setError("");
      setSuccess(false);

      if (rejected.length > 0) {
        const reason = rejected[0].errors[0]?.code;
        if (reason === "file-invalid-type") setError("Only PDF files are accepted.");
        else if (reason === "file-too-large") setError("File exceeds the 50 MB limit.");
        else setError("File could not be accepted.");
        return;
      }

      if (accepted.length > 0) {
        setFile(accepted[0]);
      }
    },
    []
  );

  const { getRootProps, getInputProps, isDragActive, isDragReject } = useDropzone({
    onDrop,
    accept: { "application/pdf": [".pdf"] },
    maxSize: 50 * 1024 * 1024,
    multiple: false,
    disabled: !!file,
  });

  const handleUpload = async () => {
  if (!file) return;

  try {
    setUploading(true);

    const formData = new FormData();
    formData.append("file", file);

    const response = await API.post("/upload", formData, {
      headers: {
        "Content-Type": "multipart/form-data",
      },
    });

    console.log(response.data);

    setUploading(false);
    setSuccess(true);

    if (onUpload) {
      onUpload(response.data);
    }

  } catch (err) {
    console.error(err);

    setUploading(false);

    setError(
      err.response?.data?.error ||
      "Upload failed."
    );
  }
};

  const borderColor = isDragReject
    ? "rgba(239,68,68,0.6)"
    : isDragActive
    ? "rgba(99,102,241,0.8)"
    : file
    ? "rgba(99,102,241,0.35)"
    : "rgba(99,102,241,0.3)";

  const glowColor = isDragReject
    ? "rgba(239,68,68,0.15)"
    : isDragActive
    ? "rgba(99,102,241,0.18)"
    : "transparent";

  return (
    <div
      className="relative w-full max-w-md mx-auto rounded-3xl p-8 sm:p-10"
      style={{
        background: "rgba(255,255,255,0.03)",
        backdropFilter: "blur(24px)",
        WebkitBackdropFilter: "blur(24px)",
        border: "1px solid rgba(255,255,255,0.08)",
        boxShadow: "0 0 0 1px rgba(99,102,241,0.1), 0 32px 64px rgba(0,0,0,0.5), inset 0 1px 0 rgba(255,255,255,0.06)",
      }}
    >
      {/* Badge */}
      <div className="flex items-center gap-2 mb-4 w-fit px-3 py-1 rounded-full border text-xs font-mono uppercase tracking-widest"
        style={{ background: "rgba(99,102,241,0.12)", borderColor: "rgba(99,102,241,0.28)", color: "#818cf8" }}>
        <motion.span
          className="w-1.5 h-1.5 rounded-full"
          style={{ background: "#818cf8" }}
          animate={{ opacity: [1, 0.3, 1] }}
          transition={{ duration: 2, repeat: Infinity }}
        />
        PDF Uploader
      </div>

      <h2 className="text-xl font-semibold mb-1.5 tracking-tight" style={{ color: "#f1f5f9", fontFamily: "'DM Sans', sans-serif" }}>
        Upload your document
      </h2>
      <p className="text-sm mb-7" style={{ color: "#64748b", fontFamily: "'DM Sans', sans-serif" }}>
        Drag and drop or browse to select a PDF file. Max size 50 MB.
      </p>

      {/* Drop Zone */}
      <motion.div
        {...getRootProps()}
        animate={{
          borderColor,
          background: isDragActive
            ? "rgba(99,102,241,0.05)"
            : isDragReject
            ? "rgba(239,68,68,0.04)"
            : "rgba(99,102,241,0.02)",
          boxShadow: isDragActive
            ? `0 0 30px ${glowColor}, inset 0 0 20px rgba(99,102,241,0.04)`
            : "none",
        }}
        whileHover={{
          borderColor: "rgba(99,102,241,0.7)",
          boxShadow: "0 0 30px rgba(99,102,241,0.15), inset 0 0 20px rgba(99,102,241,0.04)",
        }}
        transition={{ duration: 0.25 }}
        className="relative border-2 border-dashed rounded-2xl py-9 px-6 text-center outline-none"
        style={{ cursor: file ? "default" : "pointer" }}
      >
        <input {...getInputProps()} />

        {/* Radial glow overlay */}
        <motion.div
          className="absolute inset-0 rounded-2xl pointer-events-none"
          style={{
            background: "radial-gradient(circle at 50% 0%, rgba(99,102,241,0.10) 0%, transparent 70%)",
          }}
          animate={{ opacity: isDragActive ? 1 : 0 }}
          transition={{ duration: 0.25 }}
        />

        {/* Icon */}
        <motion.div
          className="w-16 h-16 rounded-xl flex items-center justify-center mx-auto mb-4 relative z-10"
          style={{
            background: "rgba(99,102,241,0.1)",
            border: "1px solid rgba(99,102,241,0.2)",
          }}
          animate={{ y: isDragActive ? -4 : 0 }}
          whileHover={{ y: -3, boxShadow: "0 12px 24px rgba(99,102,241,0.2)", background: "rgba(99,102,241,0.18)" }}
          transition={{ type: "spring", stiffness: 300, damping: 20 }}
        >
          <UploadCloud size={30} color="#818cf8" />
        </motion.div>

        <p className="text-sm font-medium relative z-10" style={{ color: "#cbd5e1", fontFamily: "'DM Sans', sans-serif" }}>
          {isDragActive ? "Release to drop" : "Drop your PDF here"}
        </p>
        <p className="text-xs mt-1 relative z-10" style={{ color: "#475569", fontFamily: "'Space Mono', monospace" }}>
          or <span style={{ color: "#6366f1" }}>browse files</span> · PDF only
        </p>
      </motion.div>

      {/* Error */}
      <AnimatePresence>
        {error && (
          <motion.p
            initial={{ opacity: 0, y: -6 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0 }}
            className="text-xs mt-3 text-center"
            style={{ color: "#f87171", fontFamily: "'Space Mono', monospace" }}
          >
            ⚠ {error}
          </motion.p>
        )}
      </AnimatePresence>

      {/* File Pill */}
      <AnimatePresence>
        {file && !success && (
          <motion.div
            initial={{ opacity: 0, y: 8 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -8 }}
            transition={{ duration: 0.3, ease: [0.4, 0, 0.2, 1] }}
            className="flex items-center gap-3 mt-5 rounded-xl px-4 py-3"
            style={{
              background: "rgba(99,102,241,0.08)",
              border: "1px solid rgba(99,102,241,0.25)",
            }}
          >
            <div
              className="w-9 h-9 flex-shrink-0 rounded-lg flex items-center justify-center"
              style={{ background: "rgba(239,68,68,0.15)", border: "1px solid rgba(239,68,68,0.2)" }}
            >
              <FileText size={16} color="#f87171" />
            </div>
            <div className="flex-1 min-w-0">
              <p
                className="text-xs font-medium truncate"
                style={{ color: "#e2e8f0", fontFamily: "'Space Mono', monospace" }}
              >
                {file.name}
              </p>
              <p className="text-xs mt-0.5" style={{ color: "#475569" }}>{formatBytes(file.size)}</p>
            </div>
            <motion.button
              whileHover={{ scale: 1.1 }}
              whileTap={{ scale: 0.9 }}
              onClick={reset}
              className="w-7 h-7 flex-shrink-0 rounded-md flex items-center justify-center"
              style={{
                background: "rgba(255,255,255,0.04)",
                border: "1px solid rgba(255,255,255,0.08)",
                color: "#64748b",
                cursor: "pointer",
              }}
              aria-label="Remove file"
            >
              <X size={13} />
            </motion.button>
          </motion.div>
        )}
      </AnimatePresence>

      {/* Success Banner */}
      <AnimatePresence>
        {success && (
          <motion.div
            initial={{ opacity: 0, y: 8 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0 }}
            className="flex items-center gap-2.5 mt-4 rounded-xl px-4 py-3 text-sm"
            style={{
              background: "rgba(34,197,94,0.08)",
              border: "1px solid rgba(34,197,94,0.2)",
              color: "#86efac",
              fontFamily: "'DM Sans', sans-serif",
            }}
          >
            <CheckCircle size={18} />
            <span>Upload complete — <strong style={{ fontFamily: "'Space Mono', monospace", fontSize: 12 }}>{file?.name}</strong></span>
          </motion.div>
        )}
      </AnimatePresence>

      {/* Upload Button */}
      <motion.button
        onClick={handleUpload}
        disabled={!file || uploading || success}
        whileHover={!file || success ? {} : { y: -2, boxShadow: "0 8px 30px rgba(99,102,241,0.45)" }}
        whileTap={!file || success ? {} : { y: 0 }}
        transition={{ type: "spring", stiffness: 300, damping: 20 }}
        className="relative w-full mt-5 py-3.5 px-6 rounded-xl text-white text-sm font-semibold flex items-center justify-center gap-2 overflow-hidden disabled:opacity-35 disabled:cursor-not-allowed"
        style={{
          background: "linear-gradient(135deg, #6366f1 0%, #8b5cf6 50%, #a855f7 100%)",
          boxShadow: "0 4px 20px rgba(99,102,241,0.35)",
          fontFamily: "'DM Sans', sans-serif",
          letterSpacing: "-0.01em",
          cursor: !file || success ? "not-allowed" : "pointer",
        }}
      >
        {/* Shimmer overlay on hover */}
        <motion.div
          className="absolute inset-0"
          style={{
            background: "linear-gradient(135deg, #818cf8 0%, #a78bfa 50%, #c084fc 100%)",
          }}
          initial={{ opacity: 0 }}
          whileHover={{ opacity: 1 }}
          transition={{ duration: 0.25 }}
        />

        <span className="relative z-10 flex items-center gap-2">
          {uploading ? (
            <>
              <motion.div animate={{ rotate: 360 }} transition={{ duration: 0.7, repeat: Infinity, ease: "linear" }}>
                <Loader2 size={15} />
              </motion.div>
              Uploading…
            </>
          ) : success ? (
            <><CheckCircle size={15} /> Uploaded</>
          ) : (
            <><ArrowUp size={15} /> Upload PDF</>
          )}
        </span>
      </motion.button>

      {/* Footer */}
      <div className="mt-6 pt-5 text-center text-xs" style={{ borderTop: "1px solid rgba(255,255,255,0.05)", color: "#334155", fontFamily: "'Space Mono', monospace" }}>
        Secured · Encrypted · <span style={{ color: "#4f46e5" }}>PDF only</span>
      </div>
    </div>
  );
}