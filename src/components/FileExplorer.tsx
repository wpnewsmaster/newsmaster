/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useState, useEffect } from "react";
import { wordpressPluginFiles, PluginFile } from "../plugin-files";
import { FileCode, Copy, Check, Info, FileText, RefreshCw } from "lucide-react";
import { motion } from "motion/react";
import { doc, getDoc } from "firebase/firestore";
import { db } from "../lib/firebase";
import { getApiUrl, safeJson } from "../lib/api-helper";

export function FileExplorer() {
  const [files, setFiles] = useState<PluginFile[]>(wordpressPluginFiles);
  const [selectedFilePath, setSelectedFilePath] = useState<string>(wordpressPluginFiles[0].path);
  const [loading, setLoading] = useState<boolean>(true);
  const [copied, setCopied] = useState<boolean>(false);
  useEffect(() => {
    let active = true;
    const fetchFiles = async () => {
      try {
        const docRef = doc(db, "settings", "plugin-files");
        const docSnap = await getDoc(docRef);
        if (active && docSnap.exists()) {
          const data = docSnap.data();
          if (data && Array.isArray(data.files)) {
            setFiles(data.files);
          }
        }
      } catch (err) {
        console.error("Failed to load plugin files from Firestore:", err);
      } finally {
        if (active) setLoading(false);
      }
    };
    fetchFiles();
    return () => {
      active = false;
    };
  }, []);

  const selectedFile = files.find(f => f.path === selectedFilePath) || files[0] || wordpressPluginFiles[0];

  const handleCopy = () => {
    navigator.clipboard.writeText(selectedFile.content);
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
  };

  return (
    <div className="bg-white rounded-xl border border-slate-200 shadow-sm overflow-hidden flex flex-col md:flex-row h-[600px]" id="plugin-file-explorer">
      {/* Sidebar - File Tree */}
      <div className="w-full md:w-80 bg-slate-50 border-r border-slate-200 p-4 flex flex-col overflow-y-auto">
        <div className="mb-4">
          <h3 className="text-xs font-semibold text-slate-400 uppercase tracking-wider mb-2">
            Plugin Architecture
          </h3>
          <p className="text-xs text-slate-600">
            Professional OOP structure following WordPress Coding Standards.
          </p>
        </div>

        <div className="space-y-1.5 flex-1">
          {files.map((file) => {
            const isSelected = selectedFile.path === file.path;
            return (
              <button
                key={file.path}
                onClick={() => setSelectedFilePath(file.path)}
                className={`w-full text-left px-3 py-2.5 rounded-lg text-sm font-medium flex items-center gap-2.5 transition-all ${
                  isSelected
                    ? "bg-blue-50 text-blue-700 border-l-4 border-blue-600 shadow-sm"
                    : "text-slate-700 hover:bg-slate-100 border-l-4 border-transparent"
                }`}
                id={`file-btn-${file.path.replace(/\//g, "-")}`}
              >
                <FileCode className={`w-4 h-4 ${isSelected ? "text-blue-600" : "text-slate-400"}`} />
                <span className="truncate">{file.path}</span>
              </button>
            );
          })}
        </div>

        <div className="mt-4 p-3 bg-blue-50 rounded-lg border border-blue-100 flex gap-2 items-start">
          <Info className="w-4 h-4 text-blue-600 shrink-0 mt-0.5" />
          <div className="text-xs text-blue-800 leading-normal">
            <span className="font-semibold block mb-0.5">PSR-12 & WP Standards</span>
            Class names use standard lowercase slugging matching namespaced subdirectories. Includes robust security validations.
          </div>
        </div>
      </div>

      {/* Main Content - Code Viewer */}
      <div className="flex-1 flex flex-col h-full bg-slate-900 text-slate-100 overflow-hidden">
        {/* Header bar */}
        <div className="bg-slate-950 px-4 py-3 border-b border-slate-800 flex items-center justify-between">
          <div className="flex items-center gap-3">
            <FileText className="w-4 h-4 text-blue-400" />
            <span className="font-mono text-sm text-slate-200 font-semibold">{selectedFile.path}</span>
            {!loading && (
              <span className="inline-flex items-center gap-1.5 text-[10px] bg-emerald-500/10 text-emerald-400 px-2 py-0.5 rounded border border-emerald-500/20 font-sans tracking-wide">
                <span className="w-1.5 h-1.5 bg-emerald-400 rounded-full animate-pulse"></span>
                Pre-configured with Settings
              </span>
            )}
            {loading && (
              <span className="inline-flex items-center gap-1.5 text-[10px] bg-blue-500/10 text-blue-400 px-2 py-0.5 rounded border border-blue-500/20 font-sans tracking-wide">
                <RefreshCw className="w-3 h-3 animate-spin text-blue-400" />
                Configuring Code...
              </span>
            )}
          </div>
          <button
            onClick={handleCopy}
            className="px-3 py-1.5 rounded-md bg-slate-800 hover:bg-slate-700 text-slate-300 hover:text-white text-xs font-medium flex items-center gap-1.5 transition-all"
            id="copy-code-btn"
          >
            {copied ? (
              <>
                <Check className="w-3.5 h-3.5 text-emerald-400" />
                <span className="text-emerald-400">Copied!</span>
              </>
            ) : (
              <>
                <Copy className="w-3.5 h-3.5" />
                <span>Copy Code</span>
              </>
            )}
          </button>
        </div>

        {/* File Description */}
        <div className="bg-slate-850 px-4 py-2.5 border-b border-slate-800/60 text-xs text-slate-400 flex items-center gap-1.5">
          <span className="font-semibold text-slate-300">File Purpose:</span>
          <span>{selectedFile.description}</span>
        </div>

        {/* Code Content Block */}
        <div className="flex-1 overflow-auto p-4 font-mono text-xs leading-relaxed text-slate-300 bg-slate-950/80 custom-scrollbar">
          <pre className="overflow-x-auto whitespace-pre select-all">
            <code>{selectedFile.content}</code>
          </pre>
        </div>
      </div>
    </div>
  );
}
