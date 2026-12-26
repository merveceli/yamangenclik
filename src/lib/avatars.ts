export interface AvatarPreset {
  id: string;
  label: string;
  gender: "Kız" | "Erkek";
  dataUri: string;
}

function encodeSvg(svg: string): string {
  return `data:image/svg+xml;charset=utf-8,${encodeURIComponent(
    svg.replace(/\s+/g, " ").trim()
  )}`;
}

function makeAvatarSvg(opts: {
  bg: string;
  bgAccent: string;
  skin: string;
  cheek: string;
  shirt: string;
  shirtAccent?: string;
  hairBack?: string;
  hairFront: string;
  hijab?: string;
  hijabInner?: string;
  glasses?: string;
  cap?: string;
  capBill?: string;
  accessory?: "ribbon" | "headphones" | "star" | "smile-wink" | "freckles";
}): string {
  const {
    bg,
    bgAccent,
    skin,
    cheek,
    shirt,
    shirtAccent,
    hairBack = "",
    hairFront,
    hijab,
    hijabInner,
    glasses,
    cap,
    capBill,
    accessory,
  } = opts;

  return encodeSvg(`
    <svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 120 120" width="120" height="120">
      <defs>
        <clipPath id="c"><circle cx="60" cy="60" r="58"/></clipPath>
      </defs>
      <g clip-path="url(#c)">
        <rect width="120" height="120" fill="${bg}"/>
        <circle cx="96" cy="24" r="26" fill="${bgAccent}" opacity="0.55"/>
        <circle cx="20" cy="96" r="20" fill="${bgAccent}" opacity="0.35"/>
        ${hijab ? `<ellipse cx="60" cy="62" rx="33" ry="38" fill="${hijab}"/>` : hairBack}
        <path d="M22 122 C24 94, 42 84, 60 84 C78 84, 96 94, 98 122 Z" fill="${shirt}"/>
        ${
          shirtAccent
            ? `<path d="M46 86 Q60 100 74 86 L72 95 Q60 107 48 95 Z" fill="${shirtAccent}"/>`
            : `<path d="M49 85 Q60 95 71 85" fill="none" stroke="rgba(255,255,255,0.45)" stroke-width="3" stroke-linecap="round"/>`
        }
        <rect x="52" y="74" width="16" height="15" rx="7" fill="${skin}"/>
        ${
          hijab
            ? `<path d="M26 112 C26 74, 40 24, 60 24 C80 24, 94 74, 94 112 Z" fill="${hijab}"/>
               <path d="M36 56 C36 37, 46 28, 60 28 C74 28, 84 37, 84 56 C84 72, 74 83, 60 83 C46 83, 36 72, 36 56 Z" fill="${hijabInner || skin}"/>
               <path d="M35 88 Q60 104 85 88 Q74 112 60 112 Q46 112 35 88 Z" fill="${hijab}"/>`
            : `<circle cx="33" cy="57" r="7" fill="${skin}"/>
               <circle cx="87" cy="57" r="7" fill="${skin}"/>`
        }
        <ellipse cx="60" cy="56" rx="25" ry="27" fill="${skin}"/>
        ${hijab ? "" : hairFront}
        ${
          cap
            ? `<path d="M32 45 C32 23, 88 23, 88 45 Z" fill="${cap}"/>
               <path d="M30 44 Q60 39 92 44 Q88 50 60 48 Q32 50 30 44 Z" fill="${capBill || cap}"/>`
            : ""
        }
        <ellipse cx="50" cy="57" rx="3.4" ry="4" fill="#232120"/>
        <circle cx="48.8" cy="55.5" r="1.2" fill="#FFFFFF"/>
        ${
          accessory === "smile-wink"
            ? `<path d="M66 57 Q70 53 74 57" fill="none" stroke="#232120" stroke-width="3" stroke-linecap="round"/>`
            : `<ellipse cx="70" cy="57" rx="3.4" ry="4" fill="#232120"/>
               <circle cx="68.8" cy="55.5" r="1.2" fill="#FFFFFF"/>`
        }
        <circle cx="42" cy="64" r="4.5" fill="${cheek}" opacity="0.55"/>
        <circle cx="78" cy="64" r="4.5" fill="${cheek}" opacity="0.55"/>
        ${
          accessory === "freckles"
            ? `<circle cx="43" cy="62" r="1" fill="#A06544" opacity="0.7"/>
               <circle cx="46" cy="64" r="1" fill="#A06544" opacity="0.7"/>
               <circle cx="74" cy="64" r="1" fill="#A06544" opacity="0.7"/>
               <circle cx="77" cy="62" r="1" fill="#A06544" opacity="0.7"/>`
            : ""
        }
        <path d="M51 69 Q60 76.5 69 69" fill="none" stroke="#7C3F2C" stroke-width="3" stroke-linecap="round"/>
        ${
          glasses
            ? `<g fill="none" stroke="${glasses}" stroke-width="2.6">
                 <circle cx="50" cy="57" r="8.5"/>
                 <circle cx="70" cy="57" r="8.5"/>
                 <line x1="58.5" y1="57" x2="61.5" y2="57"/>
               </g>`
            : ""
        }
        ${
          accessory === "ribbon"
            ? `<g transform="translate(77,32) rotate(18)">
                 <path d="M0 0 L-8 -5 L-8 5 Z" fill="#FF7139"/>
                 <path d="M0 0 L8 -5 L8 5 Z" fill="#FF7139"/>
                 <circle r="3" fill="#FFD166"/>
               </g>`
            : ""
        }
        ${
          accessory === "star"
            ? `<path d="M88 26 L90 31 L95 31.5 L91.2 35 L92.3 40 L88 37.3 L83.7 40 L84.8 35 L81 31.5 L86 31 Z" fill="#FFD166"/>`
            : ""
        }
        ${
          accessory === "headphones"
            ? `<path d="M31 54 C31 28, 89 28, 89 54" fill="none" stroke="#232120" stroke-width="5"/>
               <rect x="26" y="48" width="9" height="19" rx="4.5" fill="#F26E35"/>
               <rect x="85" y="48" width="9" height="19" rx="4.5" fill="#F26E35"/>`
            : ""
        }
      </g>
      <circle cx="60" cy="60" r="57" fill="none" stroke="rgba(35,33,32,0.14)" stroke-width="2.5"/>
    </svg>
  `);
}

export const GIRL_AVATARS: AvatarPreset[] = [
  {
    id: "preset:girl-1",
    label: "Gülümseyen",
    gender: "Kız",
    dataUri: makeAvatarSvg({
      bg: "#FFE8DF",
      bgAccent: "#FFC4AD",
      skin: "#F6CFA8",
      cheek: "#F28482",
      shirt: "#F26E35",
      shirtAccent: "#FFF3EA",
      hairBack: `<path d="M29 50 C25 84, 34 95, 42 92 L78 92 C86 95, 95 84, 91 50 C91 27, 29 27, 29 50 Z" fill="#4A2C2A"/>`,
      hairFront: `<path d="M32 50 C34 29, 86 29, 88 50 C80 39, 68 38, 60 44 C51 37, 40 39, 32 50 Z" fill="#4A2C2A"/>`,
      accessory: "ribbon",
    }),
  },
  {
    id: "preset:girl-2",
    label: "Zarif Şallı",
    gender: "Kız",
    dataUri: makeAvatarSvg({
      bg: "#E9F5DB",
      bgAccent: "#CFE1B9",
      skin: "#F3C69F",
      cheek: "#EF8A8A",
      shirt: "#2B6E63",
      shirtAccent: "#D8F3DC",
      hijab: "#E76F51",
      hijabInner: "#FFF3EA",
      hairFront: "",
      accessory: "star",
    }),
  },
  {
    id: "preset:girl-3",
    label: "Gözlüklü Bilge",
    gender: "Kız",
    dataUri: makeAvatarSvg({
      bg: "#FEF3C7",
      bgAccent: "#FDE68A",
      skin: "#EAB991",
      cheek: "#EA8C82",
      shirt: "#4B6584",
      shirtAccent: "#F6F3EA",
      hairBack: `<circle cx="32" cy="40" r="12" fill="#2F241F"/><circle cx="88" cy="40" r="12" fill="#2F241F"/>
                 <path d="M33 48 C33 25, 87 25, 87 48 Z" fill="#2F241F"/>`,
      hairFront: `<path d="M33 48 C38 33, 82 33, 87 48 C77 41, 66 42, 60 39 C52 43, 42 42, 33 48 Z" fill="#2F241F"/>`,
      glasses: "#232120",
    }),
  },
  {
    id: "preset:girl-4",
    label: "Kıvırcık Neşeli",
    gender: "Kız",
    dataUri: makeAvatarSvg({
      bg: "#FCE7F3",
      bgAccent: "#FBCFE8",
      skin: "#D99F78",
      cheek: "#E76F7B",
      shirt: "#C8553D",
      shirtAccent: "#FFE8D6",
      hairBack: `<circle cx="34" cy="44" r="14" fill="#3B2314"/><circle cx="86" cy="44" r="14" fill="#3B2314"/>
                 <circle cx="42" cy="29" r="14" fill="#3B2314"/><circle cx="78" cy="29" r="14" fill="#3B2314"/>
                 <circle cx="60" cy="24" r="15" fill="#3B2314"/><circle cx="32" cy="64" r="11" fill="#3B2314"/>
                 <circle cx="88" cy="64" r="11" fill="#3B2314"/>`,
      hairFront: `<path d="M34 49 C38 32, 82 32, 86 49 C78 39, 42 39, 34 49 Z" fill="#3B2314"/>`,
      accessory: "freckles",
    }),
  },
  {
    id: "preset:girl-5",
    label: "Lila Şallı",
    gender: "Kız",
    dataUri: makeAvatarSvg({
      bg: "#EFE9F9",
      bgAccent: "#D9CCF0",
      skin: "#F5CEA7",
      cheek: "#F28482",
      shirt: "#232120",
      shirtAccent: "#FAF5EE",
      hijab: "#7F5A83",
      hijabInner: "#F5EEF8",
      hairFront: "",
      glasses: "#43284A",
    }),
  },
  {
    id: "preset:girl-6",
    label: "Müziksever",
    gender: "Kız",
    dataUri: makeAvatarSvg({
      bg: "#E0F2FE",
      bgAccent: "#BAE6FD",
      skin: "#F7D3B0",
      cheek: "#F59E9E",
      shirt: "#E07A5F",
      shirtAccent: "#FFF3EA",
      hairBack: `<path d="M31 54 C29 74, 34 86, 40 85 L80 85 C86 86, 91 74, 89 54 C89 28, 31 28, 31 54 Z" fill="#6D4325"/>`,
      hairFront: `<path d="M33 49 C36 28, 84 28, 87 49 C75 40, 48 39, 33 49 Z" fill="#6D4325"/>`,
      accessory: "headphones",
    }),
  },
];

export const BOY_AVATARS: AvatarPreset[] = [
  {
    id: "preset:boy-1",
    label: "Sportif",
    gender: "Erkek",
    dataUri: makeAvatarSvg({
      bg: "#E0F2FE",
      bgAccent: "#BAE6FD",
      skin: "#F5CCA4",
      cheek: "#EE8C84",
      shirt: "#2A9D8F",
      shirtAccent: "#E9F8F5",
      hairFront: `<path d="M33 50 C31 27, 89 27, 87 50 C81 36, 68 35, 60 39 C49 34, 39 38, 33 50 Z" fill="#2B2118"/>
                  <path d="M46 27 Q58 20 71 27" fill="none" stroke="#2B2118" stroke-width="5" stroke-linecap="round"/>`,
      accessory: "star",
    }),
  },
  {
    id: "preset:boy-2",
    label: "Şapkalı",
    gender: "Erkek",
    dataUri: makeAvatarSvg({
      bg: "#FEF3C7",
      bgAccent: "#FDE68A",
      skin: "#EAB991",
      cheek: "#EA8C82",
      shirt: "#232120",
      shirtAccent: "#C5EF54",
      hairFront: `<path d="M34 50 C34 40, 40 36, 46 39 L40 50 Z" fill="#3B2A1E"/>
                  <path d="M86 50 C86 40, 80 36, 74 39 L80 50 Z" fill="#3B2A1E"/>`,
      cap: "#F26E35",
      capBill: "#C84B1C",
    }),
  },
  {
    id: "preset:boy-3",
    label: "Gözlüklü Kaşif",
    gender: "Erkek",
    dataUri: makeAvatarSvg({
      bg: "#E9F5DB",
      bgAccent: "#CFE1B9",
      skin: "#F6CFA8",
      cheek: "#F08C86",
      shirt: "#E76F51",
      shirtAccent: "#FFF3EA",
      hairFront: `<path d="M32 51 C31 25, 89 25, 88 51 C82 37, 70 36, 62 40 C50 34, 38 38, 32 51 Z" fill="#5A3921"/>`,
      glasses: "#232120",
    }),
  },
  {
    id: "preset:boy-4",
    label: "Kıvırcık",
    gender: "Erkek",
    dataUri: makeAvatarSvg({
      bg: "#FFE8DF",
      bgAccent: "#FFC4AD",
      skin: "#D99F78",
      cheek: "#E76F7B",
      shirt: "#3D5A80",
      shirtAccent: "#E0FBFC",
      hairFront: `<circle cx="40" cy="34" r="10" fill="#231914"/><circle cx="52" cy="28" r="11" fill="#231914"/>
                  <circle cx="67" cy="28" r="11" fill="#231914"/><circle cx="80" cy="34" r="10" fill="#231914"/>
                  <circle cx="34" cy="44" r="7" fill="#231914"/><circle cx="86" cy="44" r="7" fill="#231914"/>`,
      accessory: "freckles",
    }),
  },
  {
    id: "preset:boy-5",
    label: "Müziksever",
    gender: "Erkek",
    dataUri: makeAvatarSvg({
      bg: "#EFE9F9",
      bgAccent: "#D9CCF0",
      skin: "#F3C69F",
      cheek: "#EF8A8A",
      shirt: "#264653",
      shirtAccent: "#C5EF54",
      hairFront: `<path d="M33 50 C33 27, 87 27, 87 50 C79 38, 66 36, 56 42 C46 37, 38 41, 33 50 Z" fill="#3B2314"/>`,
      accessory: "headphones",
    }),
  },
  {
    id: "preset:boy-6",
    label: "Neşeli",
    gender: "Erkek",
    dataUri: makeAvatarSvg({
      bg: "#E2ECE9",
      bgAccent: "#BEE1E6",
      skin: "#F7D3B0",
      cheek: "#F59E9E",
      shirt: "#E07A5F",
      shirtAccent: "#F4F1DE",
      hairFront: `<path d="M32 50 C33 27, 87 27, 88 50 C80 39, 69 37, 60 40 C48 36, 39 40, 32 50 Z" fill="#1F2421"/>`,
      accessory: "smile-wink",
    }),
  },
];

export const ALL_AVATAR_PRESETS: AvatarPreset[] = [
  ...GIRL_AVATARS,
  ...BOY_AVATARS,
];

const PRESET_MAP = new Map<string, AvatarPreset>(
  ALL_AVATAR_PRESETS.map((p) => [p.id, p])
);

const SAFE_RASTER_DATA_URI_RE =
  /^data:image\/(jpeg|png|webp);base64,[A-Za-z0-9+/=]+$/;

export const MAX_AVATAR_DATA_URI_LENGTH = 260_000;

export function isPresetAvatarValue(value: unknown): value is string {
  return typeof value === "string" && PRESET_MAP.has(value);
}

export function isValidAvatarValue(value: unknown): value is string {
  if (typeof value !== "string") return false;
  const trimmed = value.trim();
  if (!trimmed) return false;
  if (PRESET_MAP.has(trimmed)) return true;
  if (
    trimmed.length <= MAX_AVATAR_DATA_URI_LENGTH &&
    SAFE_RASTER_DATA_URI_RE.test(trimmed)
  ) {
    return true;
  }
  return false;
}

export function resolveAvatarSrc(
  avatarValue: string | null | undefined,
  gender?: string | null
): string {
  if (avatarValue && PRESET_MAP.has(avatarValue)) {
    return PRESET_MAP.get(avatarValue)!.dataUri;
  }
  if (
    typeof avatarValue === "string" &&
    avatarValue.length <= MAX_AVATAR_DATA_URI_LENGTH &&
    SAFE_RASTER_DATA_URI_RE.test(avatarValue)
  ) {
    return avatarValue;
  }
  const normalizedGender = (gender ?? "").trim().toLowerCase();
  if (normalizedGender.startsWith("k")) {
    return GIRL_AVATARS[0].dataUri;
  }
  return BOY_AVATARS[0].dataUri;
}

export function resizeImageFileToDataUrl(
  file: File,
  maxSize = 256,
  quality = 0.8
): Promise<string> {
  return new Promise((resolve, reject) => {
    const allowed = ["image/jpeg", "image/png", "image/webp"];
    if (!allowed.includes(file.type)) {
      reject(new Error("Lütfen JPG, PNG veya WebP formatında bir fotoğraf seç."));
      return;
    }
    if (file.size > 10 * 1024 * 1024) {
      reject(new Error("Fotoğraf boyutu en fazla 10 MB olabilir."));
      return;
    }

    const reader = new FileReader();
    reader.onerror = () => reject(new Error("Fotoğraf okunamadı."));
    reader.onload = () => {
      const img = new Image();
      img.onerror = () => reject(new Error("Geçersiz görsel dosyası."));
      img.onload = () => {
        const side = Math.min(img.width, img.height);
        const sx = Math.max(0, (img.width - side) / 2);
        const sy = Math.max(0, (img.height - side) / 2);

        const canvas = document.createElement("canvas");
        canvas.width = maxSize;
        canvas.height = maxSize;
        const ctx = canvas.getContext("2d");
        if (!ctx) {
          reject(new Error("Görsel işlenemedi."));
          return;
        }
        ctx.fillStyle = "#FAF5EE";
        ctx.fillRect(0, 0, maxSize, maxSize);
        ctx.drawImage(img, sx, sy, side, side, 0, 0, maxSize, maxSize);

        let dataUrl = canvas.toDataURL("image/jpeg", quality);
        if (dataUrl.length > MAX_AVATAR_DATA_URI_LENGTH) {
          dataUrl = canvas.toDataURL("image/jpeg", 0.6);
        }
        if (dataUrl.length > MAX_AVATAR_DATA_URI_LENGTH) {
          reject(new Error("Fotoğraf sıkıştırılamadı. Daha küçük bir görsel dene."));
          return;
        }
        resolve(dataUrl);
      };
      img.src = String(reader.result ?? "");
    };
    reader.readAsDataURL(file);
  });
}
