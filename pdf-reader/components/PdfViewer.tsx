"use client";

import { Document, Page, pdfjs } from "react-pdf";
import { useEffect, useRef, useState } from "react";
import { pdfjsDist } from "react-pdf";

import "react-pdf/dist/Page/TextLayer.css";
import "react-pdf/dist/Page/AnnotationLayer.css";

pdfjs.GlobalWorkerOptions.workerSrc = "/pdf.worker.min.js";

interface PdfViewerProps {
  pdfUrl: string;
  currentPage?: number;
  searchText?: string;
}

// Type for PDF text items
interface TextItem {
  str: string;
  dir: string;
  transform: number[];
  width: number;
  height: number;
  fontName: string;
}

export default function PdfViewer({
  pdfUrl,
  currentPage,
  searchText,
}: PdfViewerProps) {
  const containerRef = useRef<HTMLDivElement>(null);
  const [containerWidth, setContainerWidth] = useState(0);
  const [numPages, setNumPages] = useState(0);
  const [page, setPage] = useState(1);
  const [matchCount, setMatchCount] = useState(0);
  const [pdfDocument, setPdfDocument] = useState<pdfjsDist.PDFDocumentProxy | null>(null);
  const [isSearching, setIsSearching] = useState(false);

  /* Ensure fit + zoom-safe scroll */
  useEffect(() => {
    if (!containerRef.current) return;

    const ro = new ResizeObserver(entries => {
      setContainerWidth(entries[0].contentRect.width);
    });

    ro.observe(containerRef.current);
    return () => ro.disconnect();
  }, []);

  /* Navigate from RAG */
  useEffect(() => {
    if (currentPage && currentPage !== page) {
      setPage(currentPage);
    }
  }, [currentPage, page]);

  /* Store PDF document reference */
  const handleDocumentLoad = (doc: pdfjsDist.PDFDocumentProxy) => {
    setPdfDocument(doc);
    setNumPages(doc.numPages);
  };

  /* Improved search across pages */
  useEffect(() => {
    if (!searchText || !pdfDocument) {
      clearHighlights();
      setMatchCount(0);
      return;
    }

    const searchTimeout = setTimeout(async () => {
      await handleSearch(searchText);
    }, 300);

    return () => clearTimeout(searchTimeout);
  }, [searchText, page, pdfDocument]);

  /* Function to search across PDF pages */
  const searchInPDF = async (text: string): Promise<{
    pageNum: number;
    matches: Array<{ str: string; index: number }>;
    totalMatches: number;
  }> => {
    if (!pdfDocument) return { pageNum: 0, matches: [], totalMatches: 0 };

    const searchText = text.toLowerCase();
    let totalMatches = 0;
    let firstMatchPage = page; // Start from current page

    // Search in current page first
    const pageData = await pdfDocument.getPage(page);
    const textContent = await pageData.getTextContent();
    const pageText = textContent.items.map((item: any) => item.str).join(' ');
    
    const matches = [];
    let idx = pageText.toLowerCase().indexOf(searchText);
    while (idx !== -1) {
      matches.push({ str: pageText.substring(idx, idx + text.length), index: idx });
      idx = pageText.toLowerCase().indexOf(searchText, idx + 1);
      totalMatches++;
    }

    // If no matches in current page, search all pages
    if (totalMatches === 0) {
      for (let i = 1; i <= pdfDocument.numPages; i++) {
        const pageData = await pdfDocument.getPage(i);
        const textContent = await pageData.getTextContent();
        const pageText = textContent.items.map((item: any) => item.str).join(' ');
        
        if (pageText.toLowerCase().includes(searchText)) {
          firstMatchPage = i;
          
          // Count all matches on this page
          let idx = pageText.toLowerCase().indexOf(searchText);
          while (idx !== -1) {
            matches.push({ str: pageText.substring(idx, idx + text.length), index: idx });
            idx = pageText.toLowerCase().indexOf(searchText, idx + 1);
            totalMatches++;
          }
          break;
        }
      }
    }

    return { pageNum: firstMatchPage, matches, totalMatches };
  };

  /* Main search handler */
  const handleSearch = async (text: string) => {
    if (!text.trim()) {
      clearHighlights();
      setMatchCount(0);
      return;
    }

    setIsSearching(true);
    
    try {
      const result = await searchInPDF(text);
      
      // Navigate to page with matches
      if (result.pageNum !== page && result.pageNum > 0) {
        setPage(result.pageNum);
      } else {
        // If already on correct page, highlight
        await highlightCurrentPage(text);
      }
      
      setMatchCount(result.totalMatches);
    } catch (error) {
      console.error("Search failed:", error);
      setMatchCount(0);
    } finally {
      setIsSearching(false);
    }
  };

  /* Highlight current page with better text matching */
  const highlightCurrentPage = async (text: string) => {
    if (!pdfDocument) return;

    clearHighlights();

    try {
      const pageData = await pdfDocument.getPage(page);
      const viewport = pageData.getViewport({ scale: 1 });
      const textContent = await pageData.getTextContent();
      
      const searchLower = text.toLowerCase();
      let matchCount = 0;

      // Group text items by line for better matching
      const lines: { text: string; items: TextItem[] }[] = [];
      let currentLine: { text: string; items: TextItem[] } = { text: "", items: [] };
      
      textContent.items.forEach((item: TextItem) => {
        currentLine.text += item.str;
        currentLine.items.push(item);
        
        if (item.str.endsWith(' ') || item.str.endsWith('\n')) {
          lines.push(currentLine);
          currentLine = { text: "", items: [] };
        }
      });
      
      if (currentLine.text) {
        lines.push(currentLine);
      }

      // Search and highlight
      lines.forEach(line => {
        if (line.text.toLowerCase().includes(searchLower)) {
          line.items.forEach(item => {
            if (item.str.toLowerCase().includes(searchLower)) {
              // Find the text layer element
              const textLayer = document.querySelector('.textLayer');
              if (textLayer) {
                const spans = textLayer.querySelectorAll('span');
                spans.forEach(span => {
                  if (span.textContent?.toLowerCase().includes(searchLower)) {
                    span.classList.add('pdf-highlight');
                    matchCount++;
                  }
                });
              }
            }
          });
        }
      });
      
      // Scroll to first match
      const firstHighlight = document.querySelector('.pdf-highlight');
      if (firstHighlight) {
        (firstHighlight as HTMLElement).scrollIntoView({
          behavior: 'smooth',
          block: 'center',
        });
      }
      
      return matchCount;
    } catch (error) {
      console.error("Highlight failed:", error);
      return 0;
    }
  };

  const clearHighlights = () => {
    document
      .querySelectorAll(".pdf-highlight")
      .forEach(el => el.classList.remove("pdf-highlight"));
  };

  /* Handle page change */
  const handlePageChange = (newPage: number) => {
    setPage(newPage);
    if (searchText) {
      // Re-highlight after page change
      setTimeout(() => {
        if (searchText) highlightCurrentPage(searchText);
      }, 100);
    }
  };

  return (
    <div className="h-full flex flex-col min-h-0">
      {/* Controls */}
      <div className="flex items-center justify-center gap-4 py-2 border-b shrink-0">
        <button
          onClick={() => handlePageChange(page - 1)}
          disabled={page <= 1}
          className="px-3 py-1 bg-gray-800 text-white rounded disabled:opacity-40"
        >
          Prev
        </button>

        <span className="text-sm">
          Page {page} / {numPages}
        </span>

        <button
          onClick={() => handlePageChange(page + 1)}
          disabled={page >= numPages}
          className="px-3 py-1 bg-gray-800 text-white rounded disabled:opacity-40"
        >
          Next
        </button>
      </div>

      {/* Match Info */}
      {(searchText || isSearching) && (
        <div className="px-4 py-1 text-xs text-gray-600 border-b shrink-0 flex items-center gap-2">
          {isSearching ? (
            <>
              <div className="animate-spin rounded-full h-3 w-3 border-b-2 border-blue-600"></div>
              <span>Searching...</span>
            </>
          ) : (
            <>
              {matchCount > 0 ? (
                `${matchCount} match(es) found`
              ) : (
                "No matches found"
              )}
              {searchText && (
                <button
                  onClick={() => searchText && handleSearch(searchText)}
                  className="ml-2 text-xs text-blue-600 hover:text-blue-800"
                >
                  Search again
                </button>
              )}
            </>
          )}
        </div>
      )}

      {/* PDF Scroll Container */}
      <div
        ref={containerRef}
        className="flex-1 min-h-0 overflow-y-auto overflow-x-hidden p-4"
      >
        <Document
          file={pdfUrl}
          onLoadSuccess={handleDocumentLoad}
          loading={
            <div className="h-full flex items-center justify-center">
              <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-blue-600"></div>
            </div>
          }
        >
          <Page 
            pageNumber={page} 
            width={containerWidth}
            renderTextLayer={true}
            renderAnnotationLayer={true}
          />
        </Document>
      </div>

      {/* Highlight Style */}
      <style jsx global>{`
        .pdf-highlight {
          background: rgba(255, 235, 59, 0.9);
          border-radius: 2px;
          padding: 1px 0;
          box-shadow: 0 0 3px rgba(0,0,0,0.2);
        }
        .textLayer {
          position: absolute;
          left: 0;
          top: 0;
          right: 0;
          bottom: 0;
          overflow: hidden;
          opacity: 0.8;
          line-height: 1.0;
        }
        .textLayer span {
          color: transparent;
          position: absolute;
          white-space: pre;
          cursor: text;
          transform-origin: 0% 0%;
        }
      `}</style>
    </div>
  );
}