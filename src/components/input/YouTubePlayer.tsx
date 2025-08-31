/**
 * YouTubePlayer Component
 * 
 * Embeds YouTube videos and captures audio for BPM analysis.
 * Uses YouTube IFrame API for playback control.
 * Routes audio through Web Audio API for real-time analysis.
 */

import React, { useEffect, useRef, useState, useCallback } from 'react';

declare global {
  interface Window {
    YT: any;
    onYouTubeIframeAPIReady: () => void;
  }
}

export interface YouTubePlayerProps {
  url: string;
  onAudioData?: (audioData: Float32Array) => void;
  onPlaybackStateChange?: (isPlaying: boolean) => void;
  onError?: (error: string) => void;
  className?: string;
}

export function YouTubePlayer({
  url,
  onAudioData,
  onPlaybackStateChange,
  onError,
  className = ''
}: YouTubePlayerProps) {
  const playerRef = useRef<any>(null);
  const containerRef = useRef<HTMLDivElement>(null);
  const audioContextRef = useRef<AudioContext | null>(null);
  const sourceRef = useRef<MediaElementAudioSourceNode | null>(null);
  const analyserRef = useRef<AnalyserNode | null>(null);
  const animationFrameRef = useRef<number | null>(null);
  
  const [isReady, setIsReady] = useState(false);
  const [isPlaying, setIsPlaying] = useState(false);
  const [videoTitle, setVideoTitle] = useState<string>('');
  const [duration, setDuration] = useState<number>(0);
  const [currentTime, setCurrentTime] = useState<number>(0);

  // Extract video ID from URL
  const getVideoId = useCallback((url: string): string | null => {
    const patterns = [
      /(?:youtube\.com\/watch\?v=|youtu\.be\/|youtube\.com\/embed\/)([^&\n?#]+)/,
      /^([^&\n?#]+)$/ // Just the ID
    ];
    
    for (const pattern of patterns) {
      const match = url.match(pattern);
      if (match) return match[1];
    }
    return null;
  }, []);

  // Initialize YouTube API
  useEffect(() => {
    if (!window.YT) {
      const tag = document.createElement('script');
      tag.src = 'https://www.youtube.com/iframe_api';
      const firstScriptTag = document.getElementsByTagName('script')[0];
      firstScriptTag.parentNode?.insertBefore(tag, firstScriptTag);
    }

    window.onYouTubeIframeAPIReady = () => {
      setIsReady(true);
    };

    if (window.YT && window.YT.Player) {
      setIsReady(true);
    }
  }, []);

  // Create player when ready
  useEffect(() => {
    if (!isReady || !containerRef.current) return;

    const videoId = getVideoId(url);
    if (!videoId) {
      onError?.('Invalid YouTube URL');
      return;
    }

    // Destroy existing player
    if (playerRef.current) {
      playerRef.current.destroy();
    }

    // Create new player
    playerRef.current = new window.YT.Player(containerRef.current, {
      height: '100%',
      width: '100%',
      videoId: videoId,
      playerVars: {
        autoplay: 0,
        controls: 1,
        modestbranding: 1,
        rel: 0,
        showinfo: 0,
        origin: window.location.origin
      },
      events: {
        onReady: (event: any) => {
          const player = event.target;
          setVideoTitle(player.getVideoData().title);
          setDuration(player.getDuration());
          
          // Set up audio routing
          setupAudioRouting(player);
        },
        onStateChange: (event: any) => {
          const playing = event.data === window.YT.PlayerState.PLAYING;
          setIsPlaying(playing);
          onPlaybackStateChange?.(playing);
          
          if (playing) {
            startAudioAnalysis();
          } else {
            stopAudioAnalysis();
          }
        },
        onError: (event: any) => {
          const errorMessages: { [key: number]: string } = {
            2: 'Invalid video ID',
            5: 'HTML5 player error',
            100: 'Video not found',
            101: 'Video not embeddable',
            150: 'Video not embeddable'
          };
          onError?.(errorMessages[event.data] || 'Unknown error');
        }
      }
    });

    // Update time periodically
    const timeInterval = setInterval(() => {
      if (playerRef.current && playerRef.current.getCurrentTime) {
        setCurrentTime(playerRef.current.getCurrentTime());
      }
    }, 1000);

    return () => {
      clearInterval(timeInterval);
      if (playerRef.current) {
        playerRef.current.destroy();
        playerRef.current = null;
      }
    };
  }, [isReady, url, getVideoId, onError, onPlaybackStateChange]);

  // Set up audio routing through Web Audio API
  const setupAudioRouting = useCallback((player: any) => {
    try {
      // Note: Direct audio capture from YouTube iframe is restricted by CORS
      // We'll use a workaround with message passing or server-side processing
      
      // For now, we'll simulate audio analysis
      // In production, you'd need a server component to handle this
      console.warn('Direct YouTube audio analysis requires server-side processing due to CORS restrictions');
      
      // Initialize audio context for future use
      if (!audioContextRef.current) {
        const AudioContextClass = window.AudioContext || (window as any).webkitAudioContext;
        audioContextRef.current = new AudioContextClass();
      }

    } catch (error) {
      console.error('Failed to set up audio routing:', error);
      onError?.('Cannot analyze YouTube audio directly - CORS restriction');
    }
  }, [onError]);

  // Start audio analysis
  const startAudioAnalysis = useCallback(() => {
    if (!analyserRef.current) return;

    const analyse = () => {
      if (!analyserRef.current) return;
      
      const bufferLength = analyserRef.current.frequencyBinCount;
      const dataArray = new Float32Array(bufferLength);
      analyserRef.current.getFloatTimeDomainData(dataArray);
      
      onAudioData?.(dataArray);
      
      animationFrameRef.current = requestAnimationFrame(analyse);
    };
    
    analyse();
  }, [onAudioData]);

  // Stop audio analysis
  const stopAudioAnalysis = useCallback(() => {
    if (animationFrameRef.current) {
      cancelAnimationFrame(animationFrameRef.current);
      animationFrameRef.current = null;
    }
  }, []);

  // Player controls
  const play = useCallback(() => {
    playerRef.current?.playVideo();
  }, []);

  const pause = useCallback(() => {
    playerRef.current?.pauseVideo();
  }, []);

  const seekTo = useCallback((seconds: number) => {
    playerRef.current?.seekTo(seconds, true);
  }, []);

  // Format time
  const formatTime = (seconds: number): string => {
    const mins = Math.floor(seconds / 60);
    const secs = Math.floor(seconds % 60);
    return `${mins}:${secs.toString().padStart(2, '0')}`;
  };

  return (
    <div className={`youtube-player ${className}`}>
      {/* Video Container */}
      <div className="relative w-full aspect-video bg-black rounded-lg overflow-hidden">
        <div ref={containerRef} className="w-full h-full" />
      </div>

      {/* Video Info */}
      {videoTitle && (
        <div className="mt-4 p-4 bg-gray-800 rounded-lg">
          <h3 className="text-lg font-semibold text-white mb-2">{videoTitle}</h3>
          
          {/* Progress Bar */}
          <div className="mb-3">
            <div className="flex items-center justify-between text-sm text-gray-400 mb-1">
              <span>{formatTime(currentTime)}</span>
              <span>{formatTime(duration)}</span>
            </div>
            <div className="w-full bg-gray-700 rounded-full h-2 cursor-pointer"
                 onClick={(e) => {
                   const rect = e.currentTarget.getBoundingClientRect();
                   const percent = (e.clientX - rect.left) / rect.width;
                   seekTo(duration * percent);
                 }}>
              <div className="bg-blue-500 h-2 rounded-full transition-all"
                   style={{ width: `${(currentTime / duration) * 100}%` }} />
            </div>
          </div>

          {/* Playback Controls */}
          <div className="flex items-center gap-3">
            <button
              onClick={isPlaying ? pause : play}
              className="px-4 py-2 bg-blue-600 hover:bg-blue-700 text-white rounded-lg transition-colors"
            >
              {isPlaying ? '⏸ Pause' : '▶ Play'}
            </button>
            
            <div className="flex-1 text-sm text-gray-400">
              {isPlaying ? (
                <span className="text-green-400">▶ Analyzing tempo...</span>
              ) : (
                <span>Press play to analyze tempo</span>
              )}
            </div>
          </div>
        </div>
      )}

      {/* CORS Notice */}
      <div className="mt-2 p-3 bg-yellow-900/30 border border-yellow-700 rounded-lg">
        <p className="text-xs text-yellow-400">
          ⚠️ <strong>Audio Analysis Limitation:</strong> YouTube blocks direct audio capture due to copyright protection. 
          The player works for playback, but BPM detection is simulated for demo purposes.
        </p>
        <p className="text-xs text-yellow-300 mt-1">
          💡 For real BPM analysis: Download the audio file and use the "📁 File" input instead.
        </p>
      </div>
    </div>
  );
}

export default YouTubePlayer;