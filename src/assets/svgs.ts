import type { AiExpression, CharacterConfig } from '../data';

/**
 * Tạo hình SVG nhân vật đầu to hoạt hình dễ thương (dễ thay bằng PNG/SVG art sau này).
 */
export function buildCharacterSvg(
  character: CharacterConfig,
  size = 64,
  expression: AiExpression = 'neutral',
): string {
  const { color, hatColor, skinColor, avatarVariant } = character;

  let accessory = '';
  let hair = '';

  if (avatarVariant === 'player') {
    // Nón lưỡi trai năng động
    hair = `<path d="M22 36 C22 18, 48 16, 48 36 Z" fill="#1F2937"/>`;
    accessory = `
      <path d="M18 32 C20 14, 48 14, 50 32 Z" fill="${hatColor}" stroke="#1E293B" stroke-width="2.2"/>
      <path d="M40 28 Q57 26 56 33 L42 33 Z" fill="${hatColor}" stroke="#1E293B" stroke-width="2"/>
      <circle cx="34" cy="19" r="3" fill="#FFFBEB"/>
    `;
  } else if (avatarVariant === 'co_sau') {
    // Nón lá duyên dáng & bông hoa vàng
    hair = `<path d="M18 42 C18 22, 50 22, 50 42 C50 48, 46 52, 43 52 L25 52 C22 52, 18 48, 18 42 Z" fill="#3B2F2F"/>`;
    accessory = `
      <path d="M6 34 Q34 8 62 34 Q34 40 6 34 Z" fill="${hatColor}" stroke="#78350F" stroke-width="2.2"/>
      <path d="M20 30 L34 14 L48 30" fill="none" stroke="#B45309" stroke-width="1.2" opacity="0.6"/>
      <circle cx="50" cy="36" r="4.2" fill="#F472B6" stroke="#1E293B" stroke-width="1.4"/>
      <circle cx="50" cy="36" r="1.6" fill="#FEF08A"/>
    `;
  } else if (avatarVariant === 'chu_tu') {
    // Tóc chải gọn + kính tròn + nơ nhỏ
    hair = `<path d="M20 35 C19 18, 49 17, 48 35 C44 26, 24 26, 20 35 Z" fill="#334155"/>`;
    accessory = `
      <circle cx="28" cy="40" r="5" fill="rgba(255,255,255,0.45)" stroke="#1E293B" stroke-width="2"/>
      <circle cx="40" cy="40" r="5" fill="rgba(255,255,255,0.45)" stroke="#1E293B" stroke-width="2"/>
      <line x1="33" y1="40" x2="35" y2="40" stroke="#1E293B" stroke-width="2"/>
      <path d="M29 50 Q34 47 39 50" fill="none" stroke="#334155" stroke-width="2.4" stroke-linecap="round"/>
      <path d="M27 61 L34 57 L41 61 L34 64 Z" fill="#DC2626" stroke="#1E293B" stroke-width="1.4"/>
    `;
  } else {
    // Băng đô đỏ + kính râm thể thao kiểu Sài Gòn
    hair = `<path d="M18 35 L22 18 L29 25 L35 16 L41 25 L48 19 L50 35 Z" fill="#27272A" stroke="#1E293B" stroke-width="1.6"/>`;
    accessory = `
      <rect x="19" y="29" width="30" height="5" rx="2.5" fill="${hatColor}" stroke="#1E293B" stroke-width="1.6"/>
      <path d="M21 37 L32 37 L30 43 L23 43 Z" fill="#0F172A"/>
      <path d="M36 37 L47 37 L45 43 L38 43 Z" fill="#0F172A"/>
      <line x1="32" y1="39" x2="36" y2="39" stroke="#0F172A" stroke-width="2"/>
      <line x1="23" y1="38.5" x2="27" y2="41.5" stroke="#93C5FD" stroke-width="1.4" opacity="0.8"/>
    `;
  }

  const eyes =
    avatarVariant === 'anh_bay'
      ? ''
      : expression === 'happy' || expression === 'excited'
        ? `
      <path d="M25.5 40.5 Q28 36.8 30.5 40.5" fill="none" stroke="#0F172A" stroke-width="2.3" stroke-linecap="round"/>
      <path d="M37.5 40.5 Q40 36.8 42.5 40.5" fill="none" stroke="#0F172A" stroke-width="2.3" stroke-linecap="round"/>
    `
        : expression === 'angry'
          ? `
      <line x1="25" y1="36.2" x2="30.5" y2="38.2" stroke="#0F172A" stroke-width="2" stroke-linecap="round"/>
      <line x1="43" y1="36.2" x2="37.5" y2="38.2" stroke="#0F172A" stroke-width="2" stroke-linecap="round"/>
      <circle cx="28" cy="40.5" r="2.4" fill="#0F172A"/>
      <circle cx="40" cy="40.5" r="2.4" fill="#0F172A"/>
    `
          : expression === 'worried'
            ? `
      <line x1="25" y1="37.2" x2="30.5" y2="35.6" stroke="#0F172A" stroke-width="1.8" stroke-linecap="round"/>
      <line x1="43" y1="37.2" x2="37.5" y2="35.6" stroke="#0F172A" stroke-width="1.8" stroke-linecap="round"/>
      <circle cx="28" cy="40.5" r="2.3" fill="#0F172A"/>
      <circle cx="40" cy="40.5" r="2.3" fill="#0F172A"/>
      <circle cx="48.5" cy="36.5" r="2" fill="#38BDF8" opacity="0.9"/>
    `
            : expression === 'smug'
              ? `
      <path d="M25.5 39.2 L30.5 39.2" stroke="#0F172A" stroke-width="2.2" stroke-linecap="round"/>
      <circle cx="28" cy="41" r="2" fill="#0F172A"/>
      <path d="M37.5 39.2 L42.5 39.2" stroke="#0F172A" stroke-width="2.2" stroke-linecap="round"/>
      <circle cx="40" cy="41" r="2" fill="#0F172A"/>
    `
              : `
      <circle cx="28" cy="40" r="2.6" fill="#0F172A"/>
      <circle cx="40" cy="40" r="2.6" fill="#0F172A"/>
      <circle cx="28.9" cy="39.1" r="0.9" fill="#FFFFFF"/>
      <circle cx="40.9" cy="39.1" r="0.9" fill="#FFFFFF"/>
    `;

  const smile =
    expression === 'excited'
      ? `<path d="M28.5 46 Q34 54.5 39.5 46 Z" fill="#FB7185" stroke="#9A3412" stroke-width="1.8"/>`
      : expression === 'worried'
        ? `<path d="M29.5 49 Q34 45.5 38.5 49" fill="none" stroke="#9A3412" stroke-width="2.1" stroke-linecap="round"/>`
        : expression === 'angry'
          ? `<path d="M29 48.5 L39 48.5" fill="none" stroke="#9A3412" stroke-width="2.2" stroke-linecap="round"/>`
          : expression === 'smug'
            ? `<path d="M29 47.5 Q35 51.5 40.5 45.5" fill="none" stroke="#9A3412" stroke-width="2.2" stroke-linecap="round"/>`
            : avatarVariant === 'chu_tu'
              ? `<path d="M30 47 Q34 50 38 47" fill="none" stroke="#9A3412" stroke-width="2" stroke-linecap="round"/>`
              : `<path d="M28.5 46.5 Q34 52 39.5 46.5" fill="none" stroke="#9A3412" stroke-width="2.2" stroke-linecap="round"/>`;

  return `
<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 68 68" width="${size}" height="${size}">
  <circle cx="34" cy="34" r="31" fill="${color}" stroke="#FFFFFF" stroke-width="3.5"/>
  <ellipse cx="34" cy="60" rx="18" ry="9" fill="#FFFFFF" opacity="0.22"/>
  <path d="M18 61 C18 51, 50 51, 50 61 Z" fill="${color}" stroke="#1E293B" stroke-width="2.2"/>
  <path d="M24 54 L34 62 L44 54" fill="#FFFFFF" opacity="0.85"/>
  ${hair}
  <circle cx="34" cy="39" r="15.5" fill="${skinColor}" stroke="#1E293B" stroke-width="2.2"/>
  <circle cx="23.5" cy="44" r="2.8" fill="#FB7185" opacity="0.5"/>
  <circle cx="44.5" cy="44" r="2.8" fill="#FB7185" opacity="0.5"/>
  ${eyes}
  ${smile}
  ${accessory}
</svg>`.trim();
}

export function svgToDataUri(svg: string): string {
  return `data:image/svg+xml;charset=utf-8,${encodeURIComponent(svg)}`;
}

/**
 * Minh họa nền trung tâm bàn cờ theo bối cảnh TP.HCM hoạt hình tươi sáng:
 * Landmark 81, chợ Bến Thành, hàng cây, xe bánh mì, xe máy.
 */
export function buildSaigonSkylineSvg(): string {
  return `
<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 600 320" width="600" height="320">
  <defs>
    <linearGradient id="sgSky" x1="0" y1="0" x2="0" y2="1">
      <stop offset="0%" stop-color="#BAE6FD"/>
      <stop offset="65%" stop-color="#FEF9C3"/>
      <stop offset="100%" stop-color="#FDE68A"/>
    </linearGradient>
    <linearGradient id="lmGrad" x1="0" y1="0" x2="1" y2="0">
      <stop offset="0%" stop-color="#38BDF8"/>
      <stop offset="50%" stop-color="#E0F2FE"/>
      <stop offset="100%" stop-color="#0284C7"/>
    </linearGradient>
  </defs>

  <!-- Bầu trời -->
  <rect x="0" y="0" width="600" height="320" rx="22" fill="url(#sgSky)"/>
  <!-- Mặt trời chiều ấm -->
  <circle cx="485" cy="86" r="42" fill="#FDE047" opacity="0.85"/>
  <circle cx="485" cy="86" r="56" fill="#FEF08A" opacity="0.35"/>

  <!-- Mây hoạt hình -->
  <g fill="#FFFFFF" opacity="0.9">
    <ellipse cx="105" cy="70" rx="44" ry="16"/>
    <circle cx="88" cy="60" r="18"/>
    <circle cx="118" cy="58" r="20"/>
    <ellipse cx="290" cy="54" rx="34" ry="13"/>
    <circle cx="278" cy="46" r="14"/>
    <circle cx="302" cy="44" r="16"/>
  </g>

  <!-- Tòa nhà nền xa -->
  <g fill="#93C5FD" opacity="0.65">
    <rect x="28" y="158" width="44" height="90" rx="4"/>
    <rect x="80" y="140" width="38" height="108" rx="4"/>
    <rect x="130" y="168" width="48" height="80" rx="4"/>
    <rect x="478" y="150" width="46" height="98" rx="4"/>
    <rect x="530" y="170" width="42" height="78" rx="4"/>
  </g>

  <!-- Landmark 81 cách điệu -->
  <g transform="translate(398, 22)">
    <rect x="18" y="160" width="24" height="66" fill="url(#lmGrad)" stroke="#0369A1" stroke-width="1.5"/>
    <rect x="2" y="138" width="18" height="88" fill="url(#lmGrad)" stroke="#0369A1" stroke-width="1.5"/>
    <rect x="38" y="124" width="20" height="102" fill="url(#lmGrad)" stroke="#0369A1" stroke-width="1.5"/>
    <rect x="12" y="92" width="28" height="134" fill="url(#lmGrad)" stroke="#0369A1" stroke-width="1.5"/>
    <rect x="20" y="54" width="18" height="172" fill="url(#lmGrad)" stroke="#0369A1" stroke-width="1.5"/>
    <rect x="26" y="22" width="8" height="204" fill="url(#lmGrad)" stroke="#0369A1" stroke-width="1.3"/>
    <line x1="30" y1="0" x2="30" y2="24" stroke="#0369A1" stroke-width="2.2"/>
  </g>

  <!-- Chợ Bến Thành cách điệu -->
  <g transform="translate(158, 138)">
    <!-- Hai cánh chợ -->
    <rect x="0" y="58" width="198" height="54" rx="3" fill="#FEF08A" stroke="#B45309" stroke-width="2"/>
    <path d="M-8 58 L206 58 L194 42 L4 42 Z" fill="#D97706" stroke="#92400E" stroke-width="2"/>
    <!-- Tháp đồng hồ trung tâm -->
    <rect x="74" y="12" width="50" height="100" rx="3" fill="#FDE047" stroke="#B45309" stroke-width="2.2"/>
    <path d="M68 16 L99 -8 L130 16 Z" fill="#C2410C" stroke="#7C2D12" stroke-width="2"/>
    <circle cx="99" cy="40" r="14" fill="#FFFFFF" stroke="#92400E" stroke-width="2"/>
    <line x1="99" y1="40" x2="99" y2="31" stroke="#1E293B" stroke-width="2" stroke-linecap="round"/>
    <line x1="99" y1="40" x2="106" y2="42" stroke="#1E293B" stroke-width="2" stroke-linecap="round"/>
    <!-- Cổng vòm -->
    <path d="M84 112 L84 82 Q99 68 114 82 L114 112 Z" fill="#7C2D12"/>
    <rect x="18" y="74" width="22" height="24" rx="11" fill="#B45309" opacity="0.65"/>
    <rect x="158" y="74" width="22" height="24" rx="11" fill="#B45309" opacity="0.65"/>
  </g>

  <!-- Công viên & mặt đường -->
  <rect x="0" y="246" width="600" height="24" fill="#86EFAC"/>
  <rect x="0" y="268" width="600" height="52" rx="0" fill="#475569"/>
  <line x1="18" y1="294" x2="582" y2="294" stroke="#FDE047" stroke-width="4" stroke-dasharray="22 18"/>

  <!-- Cây xanh -->
  <g>
    <rect x="44" y="220" width="8" height="28" fill="#92400E"/>
    <circle cx="48" cy="212" r="18" fill="#22C55E"/>
    <circle cx="38" cy="216" r="12" fill="#4ADE80"/>
    <rect x="116" y="224" width="7" height="24" fill="#92400E"/>
    <circle cx="120" cy="216" r="15" fill="#16A34A"/>
    <rect x="520" y="218" width="8" height="30" fill="#92400E"/>
    <circle cx="524" cy="210" r="19" fill="#22C55E"/>
    <rect x="562" y="226" width="6" height="22" fill="#92400E"/>
    <circle cx="565" cy="220" r="13" fill="#4ADE80"/>
  </g>

  <!-- Xe bánh mì dễ thương -->
  <g transform="translate(66, 224)">
    <rect x="0" y="18" width="44" height="24" rx="4" fill="#FFFFFF" stroke="#1E293B" stroke-width="2"/>
    <rect x="0" y="10" width="48" height="8" rx="3" fill="#EF4444" stroke="#1E293B" stroke-width="1.8"/>
    <rect x="6" y="22" width="16" height="9" rx="2" fill="#FDE047"/>
    <text x="24" y="39" font-size="6.5" font-weight="bold" fill="#B91C1C" text-anchor="middle" font-family="sans-serif">BÁNH MÌ</text>
    <circle cx="11" cy="45" r="5" fill="#0F172A"/>
    <circle cx="33" cy="45" r="5" fill="#0F172A"/>
  </g>

  <!-- Xe máy hoạt hình -->
  <g transform="translate(466, 260)">
    <circle cx="10" cy="26" r="7" fill="#0F172A"/>
    <circle cx="42" cy="26" r="7" fill="#0F172A"/>
    <circle cx="10" cy="26" r="3" fill="#CBD5E1"/>
    <circle cx="42" cy="26" r="3" fill="#CBD5E1"/>
    <path d="M8 24 L20 14 L38 14 L44 24 Z" fill="#0EA5E9" stroke="#1E293B" stroke-width="1.8"/>
    <path d="M32 14 L36 6 L42 6" fill="none" stroke="#1E293B" stroke-width="2.2" stroke-linecap="round"/>
    <circle cx="24" cy="6" r="6" fill="#FDE047" stroke="#1E293B" stroke-width="1.6"/>
  </g>
</svg>`.trim();
}
