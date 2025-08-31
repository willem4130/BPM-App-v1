/**
 * AudioFileUpload Component
 * 
 * Allows users to upload audio files for tempo analysis.
 * Supports MP3, WAV, OGG, and M4A formats.
 * Can also handle YouTube/Spotify URL input for future expansion.
 */

import React, { useRef, useState, useCallback } from 'react';

export interface AudioFileUploadProps {
  onFileSelect: (file: File) => void;
  onUrlSubmit?: (url: string) => void;
  isProcessing?: boolean;
  acceptedFormats?: string[];
  maxFileSize?: number; // in MB
}

const DEFAULT_FORMATS = ['.mp3', '.wav', '.ogg', '.m4a', '.flac'];
const DEFAULT_MAX_SIZE = 100; // 100MB

export function AudioFileUpload({
  onFileSelect,
  onUrlSubmit,
  isProcessing = false,
  acceptedFormats = DEFAULT_FORMATS,
  maxFileSize = DEFAULT_MAX_SIZE
}: AudioFileUploadProps) {
  const fileInputRef = useRef<HTMLInputElement>(null);
  const [dragOver, setDragOver] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [selectedFile, setSelectedFile] = useState<File | null>(null);
  const [urlInput, setUrlInput] = useState('');
  const [inputMode, setInputMode] = useState<'file' | 'url'>('file');

  const validateFile = useCallback((file: File): string | null => {
    // Check file size
    const sizeMB = file.size / (1024 * 1024);
    if (sizeMB > maxFileSize) {
      return `File too large. Maximum size is ${maxFileSize}MB`;
    }

    // Check file type
    const extension = '.' + file.name.split('.').pop()?.toLowerCase();
    if (!acceptedFormats.includes(extension)) {
      return `Invalid file format. Accepted: ${acceptedFormats.join(', ')}`;
    }

    return null;
  }, [acceptedFormats, maxFileSize]);

  const handleFileSelect = useCallback((file: File) => {
    const validationError = validateFile(file);
    if (validationError) {
      setError(validationError);
      return;
    }

    setError(null);
    setSelectedFile(file);
    onFileSelect(file);
  }, [validateFile, onFileSelect]);

  const handleFileInputChange = useCallback((e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (file) {
      handleFileSelect(file);
    }
  }, [handleFileSelect]);

  const handleDrop = useCallback((e: React.DragEvent) => {
    e.preventDefault();
    setDragOver(false);

    const file = e.dataTransfer.files[0];
    if (file) {
      handleFileSelect(file);
    }
  }, [handleFileSelect]);

  const handleDragOver = useCallback((e: React.DragEvent) => {
    e.preventDefault();
    setDragOver(true);
  }, []);

  const handleDragLeave = useCallback((e: React.DragEvent) => {
    e.preventDefault();
    setDragOver(false);
  }, []);

  const handleUrlSubmit = useCallback((e: React.FormEvent) => {
    e.preventDefault();
    if (urlInput.trim() && onUrlSubmit) {
      // Basic URL validation
      try {
        const url = new URL(urlInput);
        if (url.hostname.includes('youtube.com') || 
            url.hostname.includes('youtu.be') || 
            url.hostname.includes('spotify.com')) {
          setError(null);
          onUrlSubmit(urlInput);
        } else {
          setError('Please enter a YouTube or Spotify URL');
        }
      } catch {
        setError('Invalid URL');
      }
    }
  }, [urlInput, onUrlSubmit]);

  const triggerFileInput = useCallback(() => {
    fileInputRef.current?.click();
  }, []);

  return (
    <div className="w-full max-w-2xl mx-auto p-6">
      {/* Mode Toggle */}
      <div className="flex justify-center mb-6">
        <div className="inline-flex rounded-lg border border-gray-200 dark:border-gray-700">
          <button
            onClick={() => setInputMode('file')}
            className={`px-6 py-2 rounded-l-lg transition-colors ${
              inputMode === 'file'
                ? 'bg-blue-500 text-white'
                : 'bg-white dark:bg-gray-800 text-gray-700 dark:text-gray-300'
            }`}
            disabled={isProcessing}
          >
            Upload File
          </button>
          <button
            onClick={() => setInputMode('url')}
            className={`px-6 py-2 rounded-r-lg transition-colors ${
              inputMode === 'url'
                ? 'bg-blue-500 text-white'
                : 'bg-white dark:bg-gray-800 text-gray-700 dark:text-gray-300'
            }`}
            disabled={isProcessing || !onUrlSubmit}
          >
            From URL
          </button>
        </div>
      </div>

      {inputMode === 'file' ? (
        <>
          {/* File Upload Area */}
          <div
            onDrop={handleDrop}
            onDragOver={handleDragOver}
            onDragLeave={handleDragLeave}
            onClick={triggerFileInput}
            className={`
              relative border-2 border-dashed rounded-lg p-8 text-center cursor-pointer
              transition-all duration-200
              ${dragOver 
                ? 'border-blue-500 bg-blue-50 dark:bg-blue-900/20' 
                : 'border-gray-300 dark:border-gray-600 hover:border-gray-400 dark:hover:border-gray-500'
              }
              ${isProcessing ? 'opacity-50 cursor-not-allowed' : ''}
            `}
          >
            <input
              ref={fileInputRef}
              type="file"
              accept={acceptedFormats.join(',')}
              onChange={handleFileInputChange}
              className="hidden"
              disabled={isProcessing}
            />

            <div className="flex flex-col items-center">
              {/* Upload Icon */}
              <svg
                className="w-16 h-16 mb-4 text-gray-400"
                fill="none"
                stroke="currentColor"
                viewBox="0 0 24 24"
              >
                <path
                  strokeLinecap="round"
                  strokeLinejoin="round"
                  strokeWidth={2}
                  d="M7 16a4 4 0 01-.88-7.903A5 5 0 1115.9 6L16 6a5 5 0 011 9.9M15 13l-3-3m0 0l-3 3m3-3v12"
                />
              </svg>

              <p className="text-lg font-medium text-gray-700 dark:text-gray-300 mb-2">
                {selectedFile ? selectedFile.name : 'Drop audio file here or click to browse'}
              </p>
              
              <p className="text-sm text-gray-500 dark:text-gray-400">
                Supported formats: {acceptedFormats.join(', ')} (max {maxFileSize}MB)
              </p>
            </div>

            {isProcessing && (
              <div className="absolute inset-0 flex items-center justify-center bg-white/80 dark:bg-gray-900/80 rounded-lg">
                <div className="flex flex-col items-center">
                  <div className="animate-spin rounded-full h-12 w-12 border-b-2 border-blue-500 mb-3"></div>
                  <p className="text-sm font-medium">Processing audio...</p>
                </div>
              </div>
            )}
          </div>

          {/* File Info */}
          {selectedFile && !error && (
            <div className="mt-4 p-4 bg-green-50 dark:bg-green-900/20 border border-green-200 dark:border-green-800 rounded-lg">
              <div className="flex items-start">
                <svg className="w-5 h-5 text-green-600 dark:text-green-400 mt-0.5 mr-2" fill="currentColor" viewBox="0 0 20 20">
                  <path fillRule="evenodd" d="M10 18a8 8 0 100-16 8 8 0 000 16zm3.707-9.293a1 1 0 00-1.414-1.414L9 10.586 7.707 9.293a1 1 0 00-1.414 1.414l2 2a1 1 0 001.414 0l4-4z" clipRule="evenodd" />
                </svg>
                <div className="flex-1">
                  <p className="text-sm font-medium text-green-800 dark:text-green-200">
                    File ready for analysis
                  </p>
                  <p className="text-sm text-green-600 dark:text-green-400">
                    {selectedFile.name} ({(selectedFile.size / (1024 * 1024)).toFixed(2)} MB)
                  </p>
                </div>
              </div>
            </div>
          )}
        </>
      ) : (
        <>
          {/* URL Input */}
          <form onSubmit={handleUrlSubmit} className="space-y-4">
            <div>
              <label htmlFor="url-input" className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-2">
                Enter YouTube or Spotify URL
              </label>
              <div className="flex gap-2">
                <input
                  id="url-input"
                  type="url"
                  value={urlInput}
                  onChange={(e) => setUrlInput(e.target.value)}
                  placeholder="https://www.youtube.com/watch?v=..."
                  className="flex-1 px-4 py-2 border border-gray-300 dark:border-gray-600 rounded-lg 
                           bg-white dark:bg-gray-800 text-gray-900 dark:text-gray-100
                           focus:ring-2 focus:ring-blue-500 focus:border-transparent"
                  disabled={isProcessing}
                />
                <button
                  type="submit"
                  disabled={isProcessing || !urlInput.trim()}
                  className="px-6 py-2 bg-blue-500 text-white rounded-lg hover:bg-blue-600 
                           disabled:opacity-50 disabled:cursor-not-allowed transition-colors"
                >
                  Analyze
                </button>
              </div>
            </div>
            <p className="text-xs text-gray-500 dark:text-gray-400">
              Note: URL analysis requires server-side processing (coming soon)
            </p>
          </form>
        </>
      )}

      {/* Error Display */}
      {error && (
        <div className="mt-4 p-4 bg-red-50 dark:bg-red-900/20 border border-red-200 dark:border-red-800 rounded-lg">
          <div className="flex items-start">
            <svg className="w-5 h-5 text-red-600 dark:text-red-400 mt-0.5 mr-2" fill="currentColor" viewBox="0 0 20 20">
              <path fillRule="evenodd" d="M18 10a8 8 0 11-16 0 8 8 0 0116 0zm-7 4a1 1 0 11-2 0 1 1 0 012 0zm-1-9a1 1 0 00-1 1v4a1 1 0 102 0V6a1 1 0 00-1-1z" clipRule="evenodd" />
            </svg>
            <p className="text-sm text-red-600 dark:text-red-400">{error}</p>
          </div>
        </div>
      )}
    </div>
  );
}

export default AudioFileUpload;