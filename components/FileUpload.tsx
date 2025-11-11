
import React, { useState, useCallback } from 'react';
import { UploadIcon, FileIcon } from './Icons';

interface FileUploadProps {
  onFileSelect: (file: File | null) => void;
  isLoading: boolean;
}

export const FileUpload: React.FC<FileUploadProps> = ({ onFileSelect, isLoading }) => {
  const [selectedFile, setSelectedFile] = useState<File | null>(null);
  const [isDragging, setIsDragging] = useState(false);

  const handleFileChange = (event: React.ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0] || null;
    setSelectedFile(file);
    onFileSelect(file);
  };
  
  const handleDrop = useCallback((event: React.DragEvent<HTMLLabelElement>) => {
    event.preventDefault();
    event.stopPropagation();
    setIsDragging(false);
    const file = event.dataTransfer.files?.[0] || null;
    if (file && (file.type === 'image/png' || file.type === 'application/pdf')) {
      setSelectedFile(file);
      onFileSelect(file);
    }
  }, [onFileSelect]);

  const handleDragOver = useCallback((event: React.DragEvent<HTMLLabelElement>) => {
    event.preventDefault();
    event.stopPropagation();
  }, []);

  const handleDragEnter = useCallback((event: React.DragEvent<HTMLLabelElement>) => {
    event.preventDefault();
    event.stopPropagation();
    setIsDragging(true);
  }, []);

  const handleDragLeave = useCallback((event: React.DragEvent<HTMLLabelElement>) => {
    event.preventDefault();
    event.stopPropagation();
    setIsDragging(false);
  }, []);


  const formatFileSize = (bytes: number) => {
    if (bytes === 0) return '0 Bytes';
    const k = 1024;
    const sizes = ['Bytes', 'KB', 'MB', 'GB'];
    const i = Math.floor(Math.log(bytes) / Math.log(k));
    return parseFloat((bytes / Math.pow(k, i)).toFixed(2)) + ' ' + sizes[i];
  };

  return (
    <div className="w-full max-w-2xl mx-auto">
      <label
        htmlFor="file-upload"
        onDrop={handleDrop}
        onDragOver={handleDragOver}
        onDragEnter={handleDragEnter}
        onDragLeave={handleDragLeave}
        className={`flex flex-col items-center justify-center w-full h-64 border-2 border-dashed rounded-lg cursor-pointer transition-colors duration-300
        ${isDragging ? 'border-indigo-500 bg-indigo-50 dark:bg-slate-800' : 'border-gray-300 dark:border-gray-600 bg-gray-50 dark:bg-slate-800/50 hover:bg-gray-100 dark:hover:bg-slate-700'}`}
      >
        <div className="flex flex-col items-center justify-center pt-5 pb-6">
          <UploadIcon className="w-10 h-10 mb-3 text-gray-400" />
          <p className="mb-2 text-sm text-center text-gray-500 dark:text-gray-400">
            <span className="font-semibold">Clique para enviar</span> ou arraste e solte
          </p>
          <p className="text-xs text-gray-500 dark:text-gray-400">PNG ou PDF</p>
        </div>
        <input id="file-upload" type="file" className="hidden" accept=".png,.pdf" onChange={handleFileChange} disabled={isLoading} />
      </label>
      {selectedFile && (
        <div className="mt-4 p-3 border rounded-lg bg-white dark:bg-slate-800 flex items-center justify-between shadow-sm">
          <div className="flex items-center space-x-3">
            <FileIcon className="w-6 h-6 text-indigo-500 flex-shrink-0" />
            <div className="text-sm">
                <p className="font-medium text-slate-800 dark:text-slate-200 truncate max-w-xs sm:max-w-md">{selectedFile.name}</p>
                <p className="text-slate-500 dark:text-slate-400">{formatFileSize(selectedFile.size)}</p>
            </div>
          </div>
          <button onClick={() => { setSelectedFile(null); onFileSelect(null); }} className="text-slate-400 hover:text-slate-600 dark:hover:text-slate-200 text-xl font-bold">&times;</button>
        </div>
      )}
    </div>
  );
};
