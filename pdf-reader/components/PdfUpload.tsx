"use client";

interface PdfUploadProps {
  onUploadSuccess: (pdfUrl: string) => void;
}

export default function PdfUpload({ onUploadSuccess }: PdfUploadProps) {
  const handleUpload = async (
    e: React.ChangeEvent<HTMLInputElement>
  ) => {
    const file = e.target.files?.[0];
    if (!file) return;

    const formData = new FormData();
    formData.append("pdf", file);

    const res = await fetch("http://localhost:8000/upload/pdf", {
      method: "POST",
      body: formData,
    });

    const data = await res.json();

    // 🔑 backend should return fileUrl
    onUploadSuccess(data.fileUrl);
  };

  return (
    <label className="flex flex-col items-center justify-center h-full cursor-pointer">
      <div className="border-2 border-dashed border-gray-400 rounded-lg p-8 text-center">
        <p className="text-lg font-medium">Upload PDF</p>
        <p className="text-sm text-gray-500 mt-2">
          Click to select a PDF file
        </p>
      </div>

      <input
        type="file"
        accept="application/pdf"
        onChange={handleUpload}
        className="hidden"
      />
    </label>
  );
}
