/**
 * YouTubeInput Component
 * 
 * Simple input field for YouTube URLs with validation.
 * Supports various YouTube URL formats.
 */

import React, { useState, useCallback } from 'react';

export interface YouTubeInputProps {
  onUrlSubmit: (url: string) => void;
  isProcessing?: boolean;
  className?: string;
}

// Test URLs for Bruno Mars songs (steady tempo)
const SAMPLE_SONGS = [
  { 
    title: "Bruno Mars - 24K Magic", 
    url: "https://www.youtube.com/watch?v=UqyT8IEBkvY",
    expectedBPM: 106
  },
  { 
    title: "Bruno Mars - Uptown Funk", 
    url: "https://www.youtube.com/watch?v=OPf0YbXqDm0",
    expectedBPM: 115
  },
  { 
    title: "Bruno Mars - Treasure", 
    url: "https://www.youtube.com/watch?v=nPvuNsRccVw",
    expectedBPM: 116
  },
  { 
    title: "Bruno Mars - That's What I Like", 
    url: "https://www.youtube.com/watch?v=PMivT7MJ41M",
    expectedBPM: 134
  },
  { 
    title: "Bruno Mars - Locked Out Of Heaven", 
    url: "https://www.youtube.com/watch?v=e-fA-gBCkj0",
    expectedBPM: 144
  }
];

export function YouTubeInput({ 
  onUrlSubmit, 
  isProcessing = false,
  className = '' 
}: YouTubeInputProps) {
  const [url, setUrl] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [showSamples, setShowSamples] = useState(false);

  // Validate YouTube URL
  const isValidYouTubeUrl = useCallback((url: string): boolean => {
    const patterns = [
      /^(https?:\/\/)?(www\.)?(youtube\.com|youtu\.be)\/.+/,
      /^[a-zA-Z0-9_-]{11}$/ // Just video ID
    ];
    return patterns.some(pattern => pattern.test(url));
  }, []);

  // Handle form submission
  const handleSubmit = useCallback((e: React.FormEvent) => {
    e.preventDefault();
    
    if (!url.trim()) {
      setError('Please enter a YouTube URL');
      return;
    }

    if (!isValidYouTubeUrl(url)) {
      setError('Invalid YouTube URL format');
      return;
    }

    setError(null);
    onUrlSubmit(url);
  }, [url, isValidYouTubeUrl, onUrlSubmit]);

  // Handle sample selection
  const selectSample = useCallback((sampleUrl: string) => {
    setUrl(sampleUrl);
    setError(null);
    setShowSamples(false);
    onUrlSubmit(sampleUrl);
  }, [onUrlSubmit]);

  return (
    <div className={`youtube-input ${className}`}>
      {/* Input Form */}
      <form onSubmit={handleSubmit} className="space-y-4">
        <div>
          <label htmlFor="youtube-url" className="block text-sm font-medium text-gray-300 mb-2">
            YouTube URL or Video ID
          </label>
          <div className="flex gap-2">
            <input
              id="youtube-url"
              type="text"
              value={url}
              onChange={(e) => {
                setUrl(e.target.value);
                setError(null);
              }}
              placeholder="https://www.youtube.com/watch?v=..."
              disabled={isProcessing}
              className="flex-1 px-4 py-2 bg-gray-700 border border-gray-600 rounded-lg 
                       text-white placeholder-gray-400
                       focus:outline-none focus:ring-2 focus:ring-blue-500 focus:border-transparent
                       disabled:opacity-50 disabled:cursor-not-allowed"
            />
            <button
              type="submit"
              disabled={isProcessing || !url.trim()}
              className="px-6 py-2 bg-blue-600 hover:bg-blue-700 text-white rounded-lg
                       disabled:opacity-50 disabled:cursor-not-allowed transition-colors
                       font-medium"
            >
              {isProcessing ? 'Loading...' : 'Load'}
            </button>
          </div>
        </div>

        {/* Error Display */}
        {error && (
          <div className="p-3 bg-red-900/30 border border-red-700 rounded-lg">
            <p className="text-sm text-red-400">{error}</p>
          </div>
        )}

        {/* Sample Songs Toggle */}
        <div>
          <button
            type="button"
            onClick={() => setShowSamples(!showSamples)}
            className="text-sm text-blue-400 hover:text-blue-300 transition-colors"
          >
            {showSamples ? '▼' : '▶'} Try sample songs with steady tempo
          </button>
        </div>
      </form>

      {/* Sample Songs List */}
      {showSamples && (
        <div className="mt-4 p-4 bg-gray-800 rounded-lg space-y-2">
          <h4 className="text-sm font-semibold text-gray-300 mb-3">
            Sample Songs (Bruno Mars - Steady Tempo)
          </h4>
          <div className="space-y-2">
            {SAMPLE_SONGS.map((song, index) => (
              <button
                key={index}
                onClick={() => selectSample(song.url)}
                disabled={isProcessing}
                className="w-full text-left p-3 bg-gray-700 hover:bg-gray-600 rounded-lg
                         transition-colors disabled:opacity-50 disabled:cursor-not-allowed
                         group"
              >
                <div className="flex items-center justify-between">
                  <div>
                    <p className="text-sm text-white group-hover:text-blue-400 transition-colors">
                      {song.title}
                    </p>
                    <p className="text-xs text-gray-400 mt-1">
                      Expected BPM: ~{song.expectedBPM}
                    </p>
                  </div>
                  <svg className="w-4 h-4 text-gray-400 group-hover:text-blue-400 transition-colors"
                       fill="none" stroke="currentColor" viewBox="0 0 24 24">
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2}
                          d="M9 5l7 7-7 7" />
                  </svg>
                </div>
              </button>
            ))}
          </div>
          <div className="mt-3 pt-3 border-t border-gray-700">
            <p className="text-xs text-gray-500">
              These songs have steady, consistent tempos ideal for testing BPM detection accuracy.
            </p>
          </div>
        </div>
      )}

      {/* Instructions */}
      <div className="mt-4 p-3 bg-gray-800/50 rounded-lg">
        <p className="text-xs text-gray-400">
          💡 Tip: Songs with steady drums and clear beats work best for tempo detection.
          Try the sample songs above to test the accuracy.
        </p>
      </div>
    </div>
  );
}

export default YouTubeInput;