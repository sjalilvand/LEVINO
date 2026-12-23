// تولید تصاویر SVG نمونه محصولات و آیکون دسته‌ها — اجرا: node scripts/gen-images.mjs
import { mkdirSync, writeFileSync } from "fs";
import { join, dirname } from "path";
import { fileURLToPath } from "url";

const __dirname = dirname(fileURLToPath(import.meta.url));
const OUT = join(__dirname, "..", "public", "products");
mkdirSync(OUT, { recursive: true });

const GRADS = {
  cooling: ["#38BDF8", "#0369A1"],
  heating: ["#FB923C", "#C2410C"],
  kitchen: ["#2DD4BF", "#0F766E"],
  cleaning: ["#A78BFA", "#6D28D9"],
  av: ["#F472B6", "#BE185D"],
  home: ["#FBBF24", "#B45309"],
};

// آیکون‌های خطی 24x24
const ICONS = {
  fridge: '<rect x="6" y="2" width="12" height="20" rx="2"/><line x1="6" y1="10" x2="18" y2="10"/><line x1="8.5" y1="6" x2="8.5" y2="8"/><line x1="8.5" y1="12.5" x2="8.5" y2="15"/>',
  washer: '<rect x="3" y="3" width="18" height="18" rx="3"/><circle cx="12" cy="14" r="5"/><circle cx="12" cy="14" r="2"/><circle cx="7" cy="7" r="1"/><line x1="14" y1="7" x2="17" y2="7"/>',
  tv: '<rect x="2" y="4" width="20" height="13" rx="2"/><line x1="9" y1="21" x2="15" y2="21"/><line x1="12" y1="17" x2="12" y2="21"/>',
  carpet: '<rect x="5" y="2" width="14" height="20" rx="1"/><rect x="8" y="5" width="8" height="14"/><path d="M10 8l2 2 2-2M10 16l2-2 2 2"/>',
  vacuum: '<circle cx="8" cy="15" r="5"/><circle cx="8" cy="15" r="1.5"/><path d="M12 11c3-4 6-4 7-7"/><line x1="19" y1="4" x2="21" y2="6"/>',
  cooler: '<rect x="3" y="5" width="18" height="9" rx="3"/><line x1="6" y1="11" x2="18" y2="11"/><line x1="6" y1="8.5" x2="18" y2="8.5"/><path d="M12 16v2M9 19h6"/><line x1="5" y1="2.5" x2="19" y2="2.5"/>',
  heater: '<rect x="4" y="6" width="16" height="14" rx="2"/><path d="M12 9c1.5 2 2.5 3.5 2.5 5a2.5 2.5 0 1 1-5 0c0-1.5 1-3 2.5-5z"/><line x1="4" y1="9" x2="20" y2="9"/>',
  iron: '<path d="M5 15c0-4 3-7 8-7h8v7"/><path d="M5 15h16v4H5z"/>',
  microwave: '<rect x="2" y="5" width="20" height="13" rx="2"/><rect x="5" y="8" width="9" height="7" rx="1"/><circle cx="18" cy="9" r="1"/><line x1="16.5" y1="12.5" x2="19.5" y2="12.5"/><line x1="16.5" y1="15" x2="19.5" y2="15"/>',
  fan: '<circle cx="12" cy="10" r="2"/><path d="M12 8c0-3 4-3 4-1s-4 1-4 1zM14 11c3 0 3 4 1 4s-1-4-1-4zM10 11c-3 0-3 4-1 4s1-4 1-4zM12 12v9M9 21h6"/>',
  purifier: '<rect x="4" y="3" width="16" height="18" rx="3"/><circle cx="12" cy="12" r="5"/><path d="M12 9v6M9.5 10.5l5 3M9.5 13.5l5-3"/>',
  stove: '<rect x="3" y="8" width="18" height="12" rx="2"/><line x1="3" y1="14" x2="21" y2="14"/><circle cx="7" cy="11" r="1.2"/><circle cx="12" cy="11" r="1.2"/><circle cx="17" cy="11" r="1.2"/><circle cx="7" cy="17" r="1.2"/><circle cx="12" cy="17" r="1.2"/><circle cx="17" cy="17" r="1.2"/>',
};

function iconSvg(name, stroke, size) {
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" width="${size}" height="${size}" fill="none" stroke="${stroke}" stroke-width="1.4" stroke-linecap="round" stroke-linejoin="round">${ICONS[name]}</svg>`;
}

function productSvg(name, gradKey) {
  const [c1, c2] = GRADS[gradKey];
  const uid = `g_${gradKey}`;
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 800 800" width="800" height="800">
  <defs>
    <linearGradient id="${uid}" x1="0" y1="0" x2="1" y2="1">
      <stop offset="0" stop-color="${c1}"/><stop offset="1" stop-color="${c2}"/>
    </linearGradient>
    <radialGradient id="${uid}_hl" cx="0.3" cy="0.25" r="0.6">
      <stop offset="0" stop-color="#ffffff" stop-opacity="0.35"/><stop offset="1" stop-color="#ffffff" stop-opacity="0"/>
    </radialGradient>
  </defs>
  <rect width="800" height="800" fill="url(#${uid})"/>
  <rect width="800" height="800" fill="url(#${uid}_hl)"/>
  <circle cx="400" cy="430" r="210" fill="#ffffff" opacity="0.14"/>
  <g transform="translate(200 200) scale(16.6)" stroke="#ffffff" stroke-width="0.9" fill="none" stroke-linecap="round" stroke-linejoin="round">${ICONS[name]}</g>
  <rect x="40" y="740" width="720" height="4" rx="2" fill="#ffffff" opacity="0.35"/>
</svg>`;
}

const PRODUCTS = [
  ["RF-100", "fridge", "kitchen"], ["RF-101", "fridge", "kitchen"], ["RF-102", "fridge", "kitchen"],
  ["MW-110", "microwave", "kitchen"], ["ST-115", "stove", "kitchen"],
  ["TV-200", "tv", "av"], ["TV-201", "tv", "av"], ["TV-202", "tv", "av"],
  ["CP-300", "carpet", "home"], ["CP-301", "carpet", "home"],
  ["WM-400", "washer", "cleaning"], ["WM-401", "washer", "cleaning"],
  ["VC-410", "vacuum", "cleaning"], ["VC-411", "vacuum", "cleaning"],
  ["AC-500", "cooler", "cooling"], ["AC-501", "cooler", "cooling"], ["FAN-502", "fan", "cooling"],
  ["AP-510", "purifier", "cooling"],
  ["HT-600", "heater", "heating"], ["HT-601", "heater", "heating"], ["HT-602", "heater", "heating"],
  ["IR-700", "iron", "home"], ["IR-701", "iron", "home"],
  ["GEN-000", "washer", "cleaning"],
];

for (const [sku, icon, grad] of PRODUCTS) {
  writeFileSync(join(OUT, `${sku}.svg`), productSvg(icon, grad));
}

const CATEGORY_ICONS = [
  ["cooling", "cooler"], ["heating", "heater"], ["kitchen", "fridge"],
  ["cleaning", "washer"], ["av", "tv"], ["home", "carpet"],
];
for (const [slug, icon] of CATEGORY_ICONS) {
  writeFileSync(join(OUT, `cat-${slug}.svg`), iconSvg(icon, "#475569", 120));
}

console.log(`SVGs written to ${OUT}`);
