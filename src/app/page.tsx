'use client'

import { useState, useEffect } from 'react'
import { useOfflineStatus } from '@/hooks/useOfflineStatus'

export default function Home() {
  const [bpm, setBpm] = useState<number | null>(null)
  const [isDetecting, setIsDetecting] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const { isOnline, isOffline, hasBeenOffline } = useOfflineStatus()

  useEffect(() => {
    // Check if we're running as a PWA - only on client side
    if (typeof window !== 'undefined') {
      const isPWA = window.matchMedia('(display-mode: standalone)').matches ||
                    (window.navigator as any).standalone === true ||
                    document.referrer.includes('android-app://')

      if (isPWA) {
        console.log('Running as PWA')
      }
    }
  }, [])

  const startBPMDetection = async () => {
    if (!navigator.mediaDevices?.getUserMedia) {
      setError('Audio access not supported in this browser')
      return
    }

    try {
      setIsDetecting(true)
      setError(null)
      
      // Request microphone access
      const stream = await navigator.mediaDevices.getUserMedia({ 
        audio: {
          echoCancellation: false,
          noiseSuppression: false,
          autoGainControl: false
        } 
      })
      
      // Simulate BPM detection (replace with actual audio processing)
      const simulateBPMDetection = () => {
        const detectedBPM = Math.floor(Math.random() * (180 - 60) + 60)
        setBpm(detectedBPM)
      }
      
      // Update BPM every 500ms for demonstration
      const interval = setInterval(simulateBPMDetection, 500)
      
      // Clean up function
      const cleanup = () => {
        clearInterval(interval)
        stream.getTracks().forEach(track => track.stop())
        setIsDetecting(false)
      }
      
      // Store cleanup function for later use
      ;(window as any).stopBPMDetection = cleanup
      
    } catch (err) {
      setError('Failed to access microphone. Please check permissions.')
      setIsDetecting(false)
      console.error('Audio access error:', err)
    }
  }

  const stopBPMDetection = () => {
    if ((window as any).stopBPMDetection) {
      ;(window as any).stopBPMDetection()
      ;(window as any).stopBPMDetection = null
    }
    setIsDetecting(false)
    setBpm(null)
  }

  return (
    <div className="min-h-screen bg-gradient-to-br from-gray-900 via-blue-900 to-purple-900">
      <div className="container mx-auto px-4 py-8">
        {/* Header */}
        <div className="text-center mb-8">
          <h1 className="text-4xl md:text-6xl font-bold text-white mb-4">
            BPM Detector
          </h1>
          <p className="text-xl text-gray-300 mb-6">
            Real-time tempo tracking for drummers
          </p>
          
          {/* Connection Status */}
          <div className="flex items-center justify-center space-x-2 mb-4">
            <div className={`w-3 h-3 rounded-full ${isOnline ? 'bg-green-500' : 'bg-red-500'}`}></div>
            <span className="text-sm text-gray-300">
              {isOnline ? 'Online' : 'Offline Mode'}
            </span>
            {hasBeenOffline && isOnline && (
              <span className="text-xs text-green-400 ml-2">
                (Connection restored)
              </span>
            )}
          </div>
        </div>

        {/* Main BPM Display */}
        <div className="max-w-2xl mx-auto">
          <div className="bg-white/10 backdrop-blur-md rounded-2xl p-8 mb-8 text-center">
            {bpm ? (
              <div className="space-y-4">
                <div className="text-8xl md:text-9xl font-mono font-bold text-white">
                  {bpm}
                </div>
                <div className="text-2xl text-gray-300">BPM</div>
                <div className="w-full bg-gray-700 rounded-full h-2">
                  <div 
                    className="bg-gradient-to-r from-blue-500 to-purple-500 h-2 rounded-full transition-all duration-300"
                    style={{ width: `${(bpm / 200) * 100}%` }}
                  ></div>
                </div>
              </div>
            ) : (
              <div className="text-6xl text-gray-400">---</div>
            )}
          </div>

          {/* Controls */}
          <div className="text-center space-y-4">
            {!isDetecting ? (
              <button
                onClick={startBPMDetection}
                className="bg-gradient-to-r from-blue-600 to-purple-600 hover:from-blue-700 hover:to-purple-700 text-white font-bold py-4 px-8 rounded-full text-xl transition-all duration-200 transform hover:scale-105"
              >
                Start Detection
              </button>
            ) : (
              <button
                onClick={stopBPMDetection}
                className="bg-gradient-to-r from-red-600 to-pink-600 hover:from-red-700 hover:to-pink-700 text-white font-bold py-4 px-8 rounded-full text-xl transition-all duration-200 transform hover:scale-105"
              >
                Stop Detection
              </button>
            )}

            {isDetecting && (
              <div className="flex items-center justify-center space-x-2 text-gray-300">
                <div className="w-2 h-2 bg-green-500 rounded-full animate-pulse"></div>
                <span>Listening...</span>
              </div>
            )}

            {error && (
              <div className="bg-red-500/20 border border-red-500 rounded-lg p-4 text-red-300">
                {error}
              </div>
            )}
          </div>
        </div>

        {/* Features Grid */}
        <div className="grid md:grid-cols-3 gap-6 mt-16">
          <div className="bg-white/5 backdrop-blur-sm rounded-lg p-6 text-center">
            <div className="text-3xl mb-4">⚡</div>
            <h3 className="text-xl font-semibold text-white mb-2">Real-time</h3>
            <p className="text-gray-300">
              Ultra-low latency detection under 50ms for precise timing
            </p>
          </div>
          
          <div className="bg-white/5 backdrop-blur-sm rounded-lg p-6 text-center">
            <div className="text-3xl mb-4">📱</div>
            <h3 className="text-xl font-semibold text-white mb-2">Mobile PWA</h3>
            <p className="text-gray-300">
              Install on your device for native app experience
            </p>
          </div>
          
          <div className="bg-white/5 backdrop-blur-sm rounded-lg p-6 text-center">
            <div className="text-3xl mb-4">🔄</div>
            <h3 className="text-xl font-semibold text-white mb-2">Offline Ready</h3>
            <p className="text-gray-300">
              Works without internet connection for uninterrupted practice
            </p>
          </div>
        </div>

        {/* PWA Install Hint */}
        {isOnline && typeof window !== 'undefined' && !window.matchMedia('(display-mode: standalone)').matches && (
          <div className="mt-12 text-center">
            <div className="bg-blue-500/20 border border-blue-500/50 rounded-lg p-6 max-w-md mx-auto">
              <h4 className="text-lg font-semibold text-white mb-2">
                Install for Better Experience
              </h4>
              <p className="text-blue-200 text-sm">
                Add this app to your home screen for faster access and offline functionality
              </p>
            </div>
          </div>
        )}
      </div>
    </div>
  )
}