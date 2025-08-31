// Learn more: https://github.com/testing-library/jest-dom
import '@testing-library/jest-dom'

// Mock window.AudioContext for tests
global.AudioContext = jest.fn().mockImplementation(() => ({
  createMediaStreamSource: jest.fn(),
  createAnalyser: jest.fn(() => ({
    fftSize: 2048,
    smoothingTimeConstant: 0,
  })),
  createScriptProcessor: jest.fn(),
  destination: {},
  sampleRate: 48000,
  currentTime: 0,
  state: 'running',
  baseLatency: 0.005,
  outputLatency: 0,
  resume: jest.fn().mockResolvedValue(undefined),
  close: jest.fn().mockResolvedValue(undefined),
}))

global.AudioWorkletNode = jest.fn().mockImplementation(() => ({
  parameters: {
    get: jest.fn().mockReturnValue({
      setValueAtTime: jest.fn(),
    }),
  },
  port: {
    onmessage: null,
    postMessage: jest.fn(),
  },
  connect: jest.fn(),
  disconnect: jest.fn(),
}))

// Mock navigator.mediaDevices
global.navigator.mediaDevices = {
  getUserMedia: jest.fn().mockResolvedValue({
    getTracks: jest.fn().mockReturnValue([
      {
        stop: jest.fn(),
      },
    ]),
  }),
}

// Mock performance.now()
global.performance = {
  now: jest.fn(() => Date.now()),
}