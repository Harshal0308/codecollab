"use client";

import { useState, useEffect, useRef } from "react";
import dynamic from "next/dynamic";
import { Trash2 } from "lucide-react";
import { NewFileModal } from "@/components/newFilemodal";
import { LANGUAGE_CONFIG } from "@/lib/languages";
import { apiFetch } from "@/lib/api";

const MonacoEditor = dynamic(() => import("@monaco-editor/react"), {
  ssr: false,
});

const CODE_CHANGE_DEBOUNCE_MS = 120;

export default function Editor({ roomId, socket }) {
  const [files, setFiles] = useState([]);
  const [activeFileName, setActiveFileName] = useState("");
  const [inputText, setInputText] = useState("");
  const [output, setOutput] = useState("");
  const [error, setError] = useState("");
  const [statusMessage, setStatusMessage] = useState("");
  const [isRunning, setIsRunning] = useState(false);
  const [isSaving, setIsSaving] = useState(false);
  const [isModalOpen, setIsModalOpen] = useState(false);

  const debounceTimerRef = useRef(null);
  const pendingChangeRef = useRef(null);
  const hasHydratedRef = useRef(false);

  useEffect(() => {
    hasHydratedRef.current = false;
  }, [roomId]);

  const flushPendingChange = () => {
    if (debounceTimerRef.current) {
      clearTimeout(debounceTimerRef.current);
      debounceTimerRef.current = null;
    }
    if (pendingChangeRef.current && socket) {
      socket.emit("codeChange", pendingChangeRef.current);
      pendingChangeRef.current = null;
    }
  };

  useEffect(() => {
    if (!socket || !roomId) return;

    const joinEditorRoom = () => {
      socket.emit("joinRoom", roomId);
    };

    const handleFilesUpdate = async (updatedFiles) => {
      if (!Array.isArray(updatedFiles)) return;

      if (!hasHydratedRef.current && updatedFiles.length === 0) {
        hasHydratedRef.current = true;
        try {
          const res = await apiFetch(`/api/getCode?roomId=${encodeURIComponent(roomId)}`);
          if (res.ok) {
            const data = await res.json();
            if (Array.isArray(data.files) && data.files.length > 0) {
              setFiles((current) => {
                if (current.length > 0) return current;
                socket.emit("filesUpdate", { roomId, files: data.files });
                return data.files;
              });
              setActiveFileName((prev) => prev || data.files[0].name);
              return;
            }
          }
        } catch {
          // Non-fatal: room starts empty if saved files cannot be loaded
        }
      }

      hasHydratedRef.current = true;
      setFiles(updatedFiles);
      setActiveFileName((prev) => {
        if (updatedFiles.length === 0) return "";
        if (prev && updatedFiles.some((f) => f.name === prev)) return prev;
        return updatedFiles[0].name;
      });
    };

    const handleCodeChange = ({ fileName, language, code }) => {
      setFiles((prevFiles) => {
        const exists = prevFiles.some((file) => file.name === fileName);
        if (!exists) {
          return [
            ...prevFiles,
            { name: fileName, language: language || "javascript", content: code },
          ];
        }
        return prevFiles.map((file) =>
          file.name === fileName ? { ...file, content: code } : file
        );
      });
      setActiveFileName((prev) => prev || fileName);
    };

    const handleOutputUpdate = ({ output: nextOutput = "", error: nextError = "" }) => {
      setOutput(nextOutput);
      setError(nextError);
    };

    socket.on("connect", joinEditorRoom);
    socket.on("filesUpdate", handleFilesUpdate);
    socket.on("codeChange", handleCodeChange);
    socket.on("outputUpdate", handleOutputUpdate);

    if (socket.connected) {
      joinEditorRoom();
    } else {
      // Socket.IO also buffers until connected, ensuring first-join runs promptly
      joinEditorRoom();
    }

    return () => {
      if (debounceTimerRef.current) {
        clearTimeout(debounceTimerRef.current);
        debounceTimerRef.current = null;
      }
      if (pendingChangeRef.current) {
        socket.emit("codeChange", pendingChangeRef.current);
        pendingChangeRef.current = null;
      }
      socket.off("connect", joinEditorRoom);
      socket.off("filesUpdate", handleFilesUpdate);
      socket.off("codeChange", handleCodeChange);
      socket.off("outputUpdate", handleOutputUpdate);
    };
  }, [roomId, socket]);

  const currentFile =
    files.find((file) => file.name === activeFileName) || files[0] || null;

  const handleEditorChange = (value) => {
    if (!currentFile) return;
    const nextCode = value ?? "";
    const targetFileName = currentFile.name;
    const targetLanguage = currentFile.language;

    setFiles((prevFiles) =>
      prevFiles.map((file) =>
        file.name === targetFileName ? { ...file, content: nextCode } : file
      )
    );

    const payload = {
      roomId,
      fileName: targetFileName,
      language: targetLanguage,
      code: nextCode,
    };
    pendingChangeRef.current = payload;

    if (debounceTimerRef.current) {
      clearTimeout(debounceTimerRef.current);
    }
    debounceTimerRef.current = setTimeout(() => {
      debounceTimerRef.current = null;
      if (pendingChangeRef.current) {
        socket?.emit("codeChange", pendingChangeRef.current);
        pendingChangeRef.current = null;
      }
    }, CODE_CHANGE_DEBOUNCE_MS);
  };

  const handleSelectFile = (name) => {
    flushPendingChange();
    setActiveFileName(name);
  };

  const handleCreateFile = ({ name, language }) => {
    const config = LANGUAGE_CONFIG[language];
    if (!config) return;

    flushPendingChange();

    const newFile = {
      name,
      language,
      content: config.boilerplate,
    };

    const updatedFiles = [...files, newFile];
    setFiles(updatedFiles);
    setActiveFileName(name);
    socket?.emit("filesUpdate", { roomId, files: updatedFiles });
  };

  const handleDeleteFile = (fileNameToRemove) => {
    if (pendingChangeRef.current?.fileName === fileNameToRemove) {
      if (debounceTimerRef.current) clearTimeout(debounceTimerRef.current);
      debounceTimerRef.current = null;
      pendingChangeRef.current = null;
    }

    const updatedFiles = files.filter((file) => file.name !== fileNameToRemove);
    setFiles(updatedFiles);
    setActiveFileName((prev) => {
      if (updatedFiles.length === 0) return "";
      if (prev === fileNameToRemove) return updatedFiles[0].name;
      return prev;
    });
    socket?.emit("filesUpdate", { roomId, files: updatedFiles });
  };

  const handleRunCode = async () => {
    if (!currentFile) return;

    flushPendingChange();
    setIsRunning(true);
    setStatusMessage("");

    try {
      const response = await apiFetch("/api/execute", {
        method: "POST",
        body: {
          code: currentFile.content,
          language: currentFile.language,
          stdin: inputText,
        },
      });

      const data = await response.json();
      if (!response.ok) {
        const errMsg = data.error || "Execution failed.";
        setError(errMsg);
        setOutput("");
        socket?.emit("outputUpdate", { roomId, output: "", error: errMsg });
        return;
      }

      const nextOutput = data.output || "";
      const nextError = data.error || "";
      setOutput(nextOutput);
      setError(nextError);
      socket?.emit("outputUpdate", { roomId, output: nextOutput, error: nextError });
    } catch (err) {
      const errMsg = err.message || "Network error during execution.";
      setError(errMsg);
      setOutput("");
      socket?.emit("outputUpdate", { roomId, output: "", error: errMsg });
    } finally {
      setIsRunning(false);
    }
  };

  const saveAllFiles = async () => {
    const token = localStorage.getItem("token");
    if (!token) {
      setStatusMessage("Please log in to save files to the database.");
      return;
    }
    if (files.length === 0) {
      setStatusMessage("Create at least one file before saving.");
      return;
    }

    flushPendingChange();
    setIsSaving(true);
    setStatusMessage("");

    try {
      const res = await apiFetch("/api/saveCode", {
        method: "POST",
        token,
        body: { roomId, files },
      });

      const data = await res.json();
      if (!res.ok) {
        throw new Error(data.error || "Failed to save files");
      }

      files.forEach((file) => {
        const blob = new Blob([file.content], { type: "text/plain;charset=utf-8" });
        const url = URL.createObjectURL(blob);
        const link = document.createElement("a");
        link.href = url;
        link.download = file.name;
        document.body.appendChild(link);
        link.click();
        document.body.removeChild(link);
        setTimeout(() => URL.revokeObjectURL(url), 1000);
      });

      setStatusMessage("All files saved and downloaded.");
    } catch (err) {
      setStatusMessage(err.message || "Failed to save files.");
    } finally {
      setIsSaving(false);
    }
  };

  return (
    <div className="flex flex-col md:flex-row h-full min-h-[70vh] font-sans">
      <div className="w-full md:w-60 bg-[#282c34] text-white p-4 flex flex-col gap-2.5 border-b md:border-b-0 md:border-r border-gray-700">
        <h3 className="text-lg font-semibold mb-1">Files</h3>
        <div className="flex flex-col gap-1.5 max-h-48 md:max-h-none overflow-y-auto">
          {files.map((file) => (
            <div
              key={file.name}
              className={`flex items-center justify-between rounded text-sm ${
                currentFile?.name === file.name
                  ? "bg-gray-600"
                  : "bg-gray-700 hover:bg-gray-600/80"
              }`}
            >
              <button
                type="button"
                onClick={() => handleSelectFile(file.name)}
                className="flex-1 text-left px-3 py-2 truncate"
              >
                {file.name}
              </button>
              <button
                type="button"
                onClick={() => handleDeleteFile(file.name)}
                title={`Delete ${file.name}`}
                className="px-2 py-2 text-gray-300 hover:text-red-400"
              >
                <Trash2 className="w-3.5 h-3.5" />
              </button>
            </div>
          ))}
        </div>

        <button
          type="button"
          onClick={() => setIsModalOpen(true)}
          className="bg-blue-600 hover:bg-blue-700 py-2 rounded text-white text-sm font-medium mt-2"
        >
          + New File
        </button>

        <NewFileModal
          open={isModalOpen}
          onOpenChange={setIsModalOpen}
          onCreate={handleCreateFile}
          existingNames={files.map((f) => f.name)}
        />

        <button
          type="button"
          onClick={handleRunCode}
          disabled={!currentFile || isRunning}
          className="bg-green-600 hover:bg-green-700 disabled:bg-gray-600 disabled:cursor-not-allowed py-2 rounded text-white text-sm font-medium"
        >
          {isRunning ? "Running..." : "Run Code"}
        </button>

        <button
          type="button"
          onClick={saveAllFiles}
          disabled={files.length === 0 || isSaving}
          className="bg-yellow-600 hover:bg-yellow-700 disabled:bg-gray-600 disabled:cursor-not-allowed py-2 rounded text-white text-sm font-medium"
        >
          {isSaving ? "Saving..." : "Save & Download"}
        </button>

        {statusMessage && (
          <p className="text-xs text-gray-200 bg-gray-800 border border-gray-600 rounded p-2 mt-1">
            {statusMessage}
          </p>
        )}
      </div>

      <div className="flex-1 bg-[#1e1e1e] text-white p-4 overflow-y-auto flex flex-col">
        {currentFile ? (
          <>
            <div className="flex items-center justify-between text-xs text-gray-400 mb-2">
              <span>{currentFile.name}</span>
              <span>{LANGUAGE_CONFIG[currentFile.language]?.label || currentFile.language}</span>
            </div>
            <MonacoEditor
              height="52vh"
              path={`${roomId}/${currentFile.name}`}
              language={currentFile.language}
              value={currentFile.content}
              onChange={handleEditorChange}
              theme="vs-dark"
              options={{
                fontSize: 15,
                fontFamily: "Consolas, 'Courier New', monospace",
                minimap: { enabled: false },
                automaticLayout: true,
              }}
            />
            <div className="mt-4">
              <label className="text-sm block mb-1 text-gray-300">Standard Input (stdin):</label>
              <textarea
                rows={3}
                value={inputText}
                onChange={(e) => setInputText(e.target.value)}
                placeholder="Enter program input here..."
                className="w-full p-2 rounded bg-gray-800 text-white border border-gray-600 text-sm"
              />
            </div>
            <div className="mt-4 bg-gray-800 p-4 rounded border border-gray-700">
              <h3 className="text-sm font-semibold text-gray-300 mb-1">Output:</h3>
              <pre className="whitespace-pre-wrap text-sm text-gray-100">
                {output || (!error ? "Run your code to see output here." : "")}
              </pre>
              {error && (
                <>
                  <h3 className="text-red-400 text-sm font-semibold mt-2 mb-1">Error:</h3>
                  <pre className="text-red-300 whitespace-pre-wrap text-sm">{error}</pre>
                </>
              )}
            </div>
          </>
        ) : (
          <div className="flex-1 flex flex-col items-center justify-center text-gray-400 py-16">
            <p className="text-base mb-3">No files in this room yet.</p>
            <button
              type="button"
              onClick={() => setIsModalOpen(true)}
              className="bg-blue-600 hover:bg-blue-700 px-4 py-2 rounded text-white text-sm"
            >
              Create First File
            </button>
          </div>
        )}
      </div>
    </div>
  );
}
