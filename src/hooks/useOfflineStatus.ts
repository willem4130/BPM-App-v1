'use client'

import { useState, useEffect } from 'react'

interface OfflineStatus {
  isOnline: boolean
  isOffline: boolean
  hasBeenOffline: boolean
  lastOnlineAt: Date | null
  lastOfflineAt: Date | null
}

export function useOfflineStatus(): OfflineStatus {
  const [isOnline, setIsOnline] = useState<boolean>(true)
  const [hasBeenOffline, setHasBeenOffline] = useState<boolean>(false)
  const [lastOnlineAt, setLastOnlineAt] = useState<Date | null>(null)
  const [lastOfflineAt, setLastOfflineAt] = useState<Date | null>(null)

  useEffect(() => {
    // Initialize with current navigator status
    if (typeof window !== 'undefined' && typeof navigator !== 'undefined') {
      setIsOnline(navigator.onLine)
      if (navigator.onLine) {
        setLastOnlineAt(new Date())
      } else {
        setLastOfflineAt(new Date())
        setHasBeenOffline(true)
      }
    }

    const handleOnline = () => {
      setIsOnline(true)
      setLastOnlineAt(new Date())
      
      // Show notification when coming back online
      if (hasBeenOffline) {
        console.log('Connection restored')
        // Could trigger a toast notification here
      }
    }

    const handleOffline = () => {
      setIsOnline(false)
      setHasBeenOffline(true)
      setLastOfflineAt(new Date())
      console.log('Connection lost - app running in offline mode')
    }

    // Add event listeners only on client side
    if (typeof window !== 'undefined') {
      window.addEventListener('online', handleOnline)
      window.addEventListener('offline', handleOffline)

      // Cleanup listeners on unmount
      return () => {
        window.removeEventListener('online', handleOnline)
        window.removeEventListener('offline', handleOffline)
      }
    }
  }, [hasBeenOffline])

  // Additional network check with fetch (for more reliable detection)
  useEffect(() => {
    const checkNetworkConnection = async () => {
      if (!navigator.onLine) {
        return
      }

      try {
        // Try to fetch a small resource to verify actual connectivity
        const response = await fetch('/manifest.json', {
          method: 'HEAD',
          cache: 'no-cache'
        })
        
        if (!response.ok) {
          setIsOnline(false)
          setHasBeenOffline(true)
          setLastOfflineAt(new Date())
        }
      } catch (error) {
        // Network request failed, we're likely offline
        if (isOnline) {
          setIsOnline(false)
          setHasBeenOffline(true)
          setLastOfflineAt(new Date())
        }
      }
    }

    // Check network connection periodically
    const interval = setInterval(checkNetworkConnection, 30000) // Every 30 seconds
    
    return () => clearInterval(interval)
  }, [isOnline])

  return {
    isOnline,
    isOffline: !isOnline,
    hasBeenOffline,
    lastOnlineAt,
    lastOfflineAt
  }
}