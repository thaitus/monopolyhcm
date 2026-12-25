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
<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 680 220" width="680" height="220">
  <defs>
    <linearGradient id="sgSky" x1="0" y1="0" x2="0" y2="1">
      <stop offset="0%" stop-color="#E2F1F8" stop-opacity="0.35"/>
      <stop offset="70%" stop-color="#F0F8F2" stop-opacity="0.45"/>
      <stop offset="100%" stop-color="#E6F4EA" stop-opacity="0.65"/>
    </linearGradient>
    <linearGradient id="lmGrad" x1="0" y1="0" x2="1" y2="0">
      <stop offset="0%" stop-color="#93C5FD"/>
      <stop offset="55%" stop-color="#DBEAFE"/>
      <stop offset="100%" stop-color="#7DD3FC"/>
    </linearGradient>
  </defs>

  <!-- Bầu trời dịu nhẹ -->
  <rect x="0" y="0" width="680" height="220" rx="18" fill="url(#sgSky)"/>
  <!-- Mặt trời chiều pastel -->
  <circle cx="548" cy="54" r="28" fill="#FDE68A" opacity="0.55"/>
  <circle cx="548" cy="54" r="40" fill="#FEF3C7" opacity="0.32"/>

  <!-- Mây nhẹ -->
  <g fill="#FFFFFF" opacity="0.72">
    <ellipse cx="118" cy="46" rx="42" ry="13"/>
    <circle cx="102" cy="38" r="14"/>
    <circle cx="130" cy="36" r="16"/>
    <ellipse cx="332" cy="36" rx="34" ry="11"/>
    <circle cx="320" cy="29" r="12"/>
    <circle cx="344" cy="28" r="13"/>
  </g>

  <!-- Tòa nhà nền xa mờ -->
  <g fill="#CBD5E1" opacity="0.52">
    <rect x="28" y="106" width="44" height="72" rx="4"/>
    <rect x="82" y="92" width="38" height="86" rx="4"/>
    <rect x="132" y="118" width="48" height="60" rx="4"/>
    <rect x="528" y="102" width="44" height="76" rx="4"/>
    <rect x="582" y="118" width="40" height="60" rx="4"/>
    <rect x="630" y="130" width="32" height="48" rx="4"/>
  </g>

  <!-- Landmark 81 cách điệu dịu mắt -->
  <g transform="translate(442, 18)" opacity="0.78">
    <rect x="16" y="108" width="22" height="52" fill="url(#lmGrad)" stroke="#64748B" stroke-width="1"/>
    <rect x="2" y="90" width="16" height="70" fill="url(#lmGrad)" stroke="#64748B" stroke-width="1"/>
    <rect x="34" y="80" width="18" height="80" fill="url(#lmGrad)" stroke="#64748B" stroke-width="1"/>
    <rect x="11" y="56" width="25" height="104" fill="url(#lmGrad)" stroke="#64748B" stroke-width="1"/>
    <rect x="18" y="28" width="16" height="132" fill="url(#lmGrad)" stroke="#64748B" stroke-width="1"/>
    <rect x="23" y="8" width="7" height="152" fill="url(#lmGrad)" stroke="#64748B" stroke-width="1"/>
    <line x1="26.5" y1="-6" x2="26.5" y2="10" stroke="#64748B" stroke-width="1.5"/>
  </g>

  <!-- Chợ Bến Thành pastel -->
  <g transform="translate(198, 92)" opacity="0.78">
    <rect x="0" y="42" width="188" height="44" rx="3" fill="#FEF3C7" stroke="#94A3B8" stroke-width="1.4"/>
    <path d="M-6 42 L194 42 L184 30 L4 30 Z" fill="#E2A878" stroke="#9A7254" stroke-width="1.2"/>
    <rect x="70" y="8" width="48" height="78" rx="3" fill="#FDE68A" stroke="#94A3B8" stroke-width="1.4"/>
    <path d="M64 11 L94 -8 L124 11 Z" fill="#D4846A" stroke="#9A5C48" stroke-width="1.2"/>
    <circle cx="94" cy="30" r="11" fill="#FFFFFF" stroke="#94A3B8" stroke-width="1.2"/>
    <line x1="94" y1="30" x2="94" y2="23" stroke="#475569" stroke-width="1.5" stroke-linecap="round"/>
    <line x1="94" y1="30" x2="100" y2="32" stroke="#475569" stroke-width="1.5" stroke-linecap="round"/>
    <path d="M81 86 L81 62 Q94 50 107 62 L107 86 Z" fill="#9A7254" opacity="0.75"/>
    <rect x="18" y="54" width="20" height="20" rx="10" fill="#CBD5E1" opacity="0.65"/>
    <rect x="150" y="54" width="20" height="20" rx="10" fill="#CBD5E1" opacity="0.65"/>
  </g>

  <!-- Công viên & mặt đường dịu -->
  <rect x="0" y="176" width="680" height="18" fill="#BBF7D0" opacity="0.75"/>
  <rect x="0" y="194" width="680" height="26" fill="#CBD5E1" opacity="0.65"/>
  <line x1="20" y1="207" x2="660" y2="207" stroke="#FFFFFF" stroke-width="2.5" stroke-dasharray="18 16" opacity="0.8"/>

  <!-- Cây xanh pastel -->
  <g opacity="0.75">
    <rect x="46" y="156" width="7" height="22" fill="#A1887F"/>
    <circle cx="49.5" cy="149" r="15" fill="#86EFAC"/>
    <circle cx="40" cy="153" r="10" fill="#BBF7D0"/>
    <rect x="128" y="160" width="6" height="18" fill="#A1887F"/>
    <circle cx="131" cy="153" r="13" fill="#6EE7B7"/>
    <rect x="556" y="154" width="7" height="24" fill="#A1887F"/>
    <circle cx="559.5" cy="147" r="16" fill="#86EFAC"/>
    <rect x="614" y="160" width="6" height="18" fill="#A1887F"/>
    <circle cx="617" cy="154" r="12" fill="#6EE7B7"/>
  </g>

  <!-- Xe bánh mì nhỏ -->
  <g transform="translate(76, 152)" opacity="0.8">
    <rect x="0" y="13" width="38" height="19" rx="3" fill="#FFFFFF" stroke="#64748B" stroke-width="1.3"/>
    <rect x="0" y="7" width="42" height="6" rx="2.5" fill="#FCA5A5" stroke="#64748B" stroke-width="1.1"/>
    <rect x="5" y="16" width="13" height="7" rx="2" fill="#FEF08A"/>
    <circle cx="9" cy="34" r="4" fill="#475569"/>
    <circle cx="29" cy="34" r="4" fill="#475569"/>
  </g>

  <!-- Xe máy nhỏ -->
  <g transform="translate(502, 182)" opacity="0.8">
    <circle cx="8" cy="18" r="5" fill="#475569"/>
    <circle cx="32" cy="18" r="5" fill="#475569"/>
    <path d="M6 17 L16 9 L30 9 L35 17 Z" fill="#7DD3FC" stroke="#475569" stroke-width="1.2"/>
    <path d="M25 9 L28 3 L33 3" fill="none" stroke="#475569" stroke-width="1.5" stroke-linecap="round"/>
    <circle cx="19" cy="3" r="4.5" fill="#FDE68A" stroke="#475569" stroke-width="1.1"/>
  </g>
</svg>`.trim();
}
