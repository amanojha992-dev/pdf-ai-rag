"use client";

import { useRef, useState, useEffect } from "react";
import PdfPanel from "@/components/PdfPanel";
import Chat from "@/components/Chat";

export default function Home() {
  const containerRef = useRef<HTMLDivElement>(null);
  const isDragging = useRef(false);

  const [pdfUrl, setPdfUrl] = useState<string | null>(null);
  const [leftWidth, setLeftWidth] = useState(50);

  // 🔑 RAG-driven state
  const [currentPage, setCurrentPage] = useState<number>();
  const [searchText, setSearchText] = useState("");

  const startDrag = () => {
    isDragging.current = true;
  };

  const stopDrag = () => {
    isDragging.current = false;
  };

  const onDrag = (e: MouseEvent) => {
    if (!isDragging.current || !containerRef.current) return;

    const rect = containerRef.current.getBoundingClientRect();
    let percent = ((e.clientX - rect.left) / rect.width) * 100;

    // clamp between 25% and 75%
    percent = Math.max(25, Math.min(75, percent));
    setLeftWidth(percent);
  };

  // ✅ Correct hook
  useEffect(() => {
    window.addEventListener("mousemove", onDrag);
    window.addEventListener("mouseup", stopDrag);

    return () => {
      window.removeEventListener("mousemove", onDrag);
      window.removeEventListener("mouseup", stopDrag);
    };
  }, []);

  return (
    <div
      ref={containerRef}
      className="h-screen w-screen flex select-none overflow-hidden"
    >
      {/* LEFT: PDF */}
      <div
        style={{ width: `${leftWidth}%` }}
        className="h-full border-r"
      >
        <PdfPanel
          pdfUrl={pdfUrl}
          onPdfChange={setPdfUrl}
          currentPage={currentPage}
          searchText={searchText}
        />
      </div>

      {/* RESIZER */}
      <div
        onMouseDown={startDrag}
        className="w-2 cursor-col-resize bg-gray-200 hover:bg-gray-300"
      />

      {/* RIGHT: CHAT */}
      <div
        style={{ width: `${100 - leftWidth}%` }}
        className="h-full"
      >
        <Chat
          onNavigateToPage={setCurrentPage}
          onSearchText={setSearchText}
        />
      </div>
    </div>
  );
}
