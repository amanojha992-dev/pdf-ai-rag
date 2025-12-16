"use client";

import { useRef, useState, useEffect } from "react";
import PdfViewer from "./PdfViewer";
import PdfUpload from "./PdfUpload";

interface PdfPanelProps {
  pdfUrl: string | null;
  onPdfChange: (url: string) => void;
  currentPage?: number;
  searchText?: string;
}

export default function PdfPanel({
  pdfUrl,
  onPdfChange,
  currentPage,
  searchText,
}: PdfPanelProps) {
  const fileInputRef = useRef<HTMLInputElement>(null);
  const [localSearch, setLocalSearch] = useState("");

  /* Sync AI search text */
  useEffect(() => {
    if (searchText) setLocalSearch(searchText);
  }, [searchText]);

  const triggerUpload = () => fileInputRef.current?.click();

  return (
    <div className="h-full flex flex-col min-h-0 bg-white">
      {/* Top Bar */}
      <div className="flex items-center gap-3 px-4 py-2 border-b shrink-0">
        <span className="text-sm font-medium whitespace-nowrap">
          {pdfUrl ? "PDF Loaded" : "No PDF"}
        </span>

        <input
          value={localSearch}
          onChange={e => setLocalSearch(e.target.value)}
          placeholder="Search / highlight text"
          className="flex-1 px-3 py-1.5 border rounded text-sm focus:outline-none focus:ring-1 focus:ring-blue-500"
        />

        <button
          onClick={triggerUpload}
          className="px-3 py-1.5 text-sm bg-blue-600 text-white rounded hover:bg-blue-700"
        >
          {pdfUrl ? "Replace PDF" : "Upload PDF"}
        </button>
      </div>

      {/* Content */}
      <div className="flex-1 min-h-0">
        {pdfUrl ? (
          <PdfViewer
            pdfUrl={pdfUrl}
            currentPage={currentPage}
            searchText={localSearch}
          />
        ) : (
          <PdfUpload onUploadSuccess={onPdfChange} />
        )}
      </div>

      {/* Hidden File Input */}
      <input
        ref={fileInputRef}
        type="file"
        accept="application/pdf"
        className="hidden"
        onChange={async e => {
          const file = e.target.files?.[0];
          if (!file) return;

          const formData = new FormData();
          formData.append("pdf", file);

          const res = await fetch("http://localhost:8000/upload/pdf", {
            method: "POST",
            body: formData,
          });

          const data = await res.json();
          onPdfChange(data.fileUrl);
          e.target.value = "";
        }}
      />
    </div>
  );
}
