import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';
import sharp from 'sharp';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

// 1. Craft the SVG for ROONES
const svgContent = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 512 512" width="512" height="512">
  <defs>
    <linearGradient id="goldGrad" x1="15%" y1="10%" x2="85%" y2="90%">
      <stop offset="0%" stop-color="#F5E8BE"/>
      <stop offset="35%" stop-color="#D4AF37"/>
      <stop offset="70%" stop-color="#C9A96E"/>
      <stop offset="100%" stop-color="#9A7B38"/>
    </linearGradient>
    <linearGradient id="bgGrad" x1="0%" y1="0%" x2="100%" y2="100%">
      <stop offset="0%" stop-color="#141414"/>
      <stop offset="100%" stop-color="#0A0A0A"/>
    </linearGradient>
  </defs>

  <!-- Luxury dark squircle base -->
  <rect width="512" height="512" rx="112" fill="url(#bgGrad)"/>
  
  <!-- Subtle circular accent halo -->
  <circle cx="256" cy="256" r="212" fill="none" stroke="url(#goldGrad)" stroke-width="5" opacity="0.32"/>

  <!-- Majestic ROONES 'R' Monogram -->
  <g fill="none" stroke="url(#goldGrad)" stroke-linecap="round" stroke-linejoin="round">
    <!-- Vertical Spine -->
    <line x1="180" y1="148" x2="180" y2="368" stroke-width="40"/>
    
    <!-- Upper Bowl -->
    <path d="M180 148 H276 C332 148 352 178 352 216 C352 254 330 280 274 280 H180" stroke-width="40"/>
    
    <!-- Dynamic Diagonal Kick Leg -->
    <path d="M262 276 L348 368" stroke-width="42"/>
  </g>

  <!-- Elegant horizontal foundation bar -->
  <line x1="160" y1="416" x2="352" y2="416" stroke="url(#goldGrad)" stroke-width="12" stroke-linecap="round" opacity="0.85"/>
</svg>
`;

// Maskable version has slightly more padding (safe area)
const maskableSvgContent = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 512 512" width="512" height="512">
  <defs>
    <linearGradient id="goldGrad" x1="15%" y1="10%" x2="85%" y2="90%">
      <stop offset="0%" stop-color="#F5E8BE"/>
      <stop offset="35%" stop-color="#D4AF37"/>
      <stop offset="70%" stop-color="#C9A96E"/>
      <stop offset="100%" stop-color="#9A7B38"/>
    </linearGradient>
    <linearGradient id="bgGrad" x1="0%" y1="0%" x2="100%" y2="100%">
      <stop offset="0%" stop-color="#141414"/>
      <stop offset="100%" stop-color="#0A0A0A"/>
    </linearGradient>
  </defs>

  <rect width="512" height="512" fill="url(#bgGrad)"/>
  
  <circle cx="256" cy="256" r="176" fill="none" stroke="url(#goldGrad)" stroke-width="4" opacity="0.3"/>

  <g transform="translate(51, 51) scale(0.8)" fill="none" stroke="url(#goldGrad)" stroke-linecap="round" stroke-linejoin="round">
    <line x1="180" y1="148" x2="180" y2="368" stroke-width="40"/>
    <path d="M180 148 H276 C332 148 352 178 352 216 C352 254 330 280 274 280 H180" stroke-width="40"/>
    <path d="M262 276 L348 368" stroke-width="42"/>
    <line x1="160" y1="416" x2="352" y2="416" stroke="url(#goldGrad)" stroke-width="12" stroke-linecap="round" opacity="0.85"/>
  </g>
</svg>
`;

async function main() {
  const publicDir = path.join(__dirname, '..', 'public');
  
  // Write icon.svg
  fs.writeFileSync(path.join(publicDir, 'icon.svg'), svgContent.trim());
  console.log('Saved public/icon.svg');

  const svgBuffer = Buffer.from(svgContent);
  const maskableSvgBuffer = Buffer.from(maskableSvgContent);

  // Generate 512x512 PNG
  await sharp(svgBuffer)
    .resize(512, 512)
    .png({ quality: 100 })
    .toFile(path.join(publicDir, 'pwa-512x512.png'));
  console.log('Generated public/pwa-512x512.png');

  // Generate logo.png (512x512)
  await sharp(svgBuffer)
    .resize(512, 512)
    .png({ quality: 100 })
    .toFile(path.join(publicDir, 'logo.png'));
  console.log('Generated public/logo.png');

  // Generate 192x192 PNG
  await sharp(svgBuffer)
    .resize(192, 192)
    .png({ quality: 100 })
    .toFile(path.join(publicDir, 'pwa-192x192.png'));
  console.log('Generated public/pwa-192x192.png');

  // Generate apple-touch-icon.png (180x180)
  await sharp(svgBuffer)
    .resize(180, 180)
    .png({ quality: 100 })
    .toFile(path.join(publicDir, 'apple-touch-icon.png'));
  console.log('Generated public/apple-touch-icon.png');

  // Generate pwa-maskable-512x512.png
  await sharp(maskableSvgBuffer)
    .resize(512, 512)
    .png({ quality: 100 })
    .toFile(path.join(publicDir, 'pwa-maskable-512x512.png'));
  console.log('Generated public/pwa-maskable-512x512.png');

  console.log('All icons generated successfully!');
}

main().catch(err => {
  console.error('Error generating icons:', err);
  process.exit(1);
});
