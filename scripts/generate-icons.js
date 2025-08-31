#!/usr/bin/env node

// Simple script to generate PWA icons with text
const fs = require('fs');
const path = require('path');

// Create a simple SVG icon with BPM text
const createSVGIcon = (size) => {
  return `<svg width="${size}" height="${size}" xmlns="http://www.w3.org/2000/svg">
  <rect width="${size}" height="${size}" fill="#6366f1" rx="${size * 0.1}"/>
  <text x="50%" y="45%" font-family="Arial, sans-serif" font-size="${size * 0.25}px" font-weight="bold" text-anchor="middle" fill="white">BPM</text>
  <text x="50%" y="70%" font-family="Arial, sans-serif" font-size="${size * 0.15}px" text-anchor="middle" fill="#e0e7ff">${size === 512 ? '120.45' : ''}</text>
</svg>`;
};

// Icon sizes for PWA
const sizes = [192, 256, 384, 512];

// Generate icons
sizes.forEach(size => {
  const svg = createSVGIcon(size);
  const filename = path.join(__dirname, '..', 'public', `icon-${size}x${size}.svg`);
  fs.writeFileSync(filename, svg);
  console.log(`Generated ${filename}`);
});

// Also create a base icon.svg
const baseSvg = createSVGIcon(512);
fs.writeFileSync(path.join(__dirname, '..', 'public', 'icon.svg'), baseSvg);

console.log('✅ All PWA icons generated as SVG files');
console.log('Note: For production, convert these to PNG using an image editor or online tool');