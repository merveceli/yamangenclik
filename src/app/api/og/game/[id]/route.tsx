import { readFile } from "node:fs/promises";
import path from "node:path";
import { ImageResponse } from "next/og";
import { getPublishedArcadePackById } from "@/lib/games/arcade-packs";
import { getArcadeGameShareMeta } from "@/lib/games/share-meta";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

const OG_WIDTH = 1200;
const OG_HEIGHT = 630;

let cachedAssets: {
  fontRegular: ArrayBuffer | null;
  fontBold: ArrayBuffer | null;
  logoDataUri: string | null;
} | null = null;

async function loadOgAssets() {
  if (cachedAssets) return cachedAssets;

  const readBuffer = async (fullPath: string): Promise<ArrayBuffer | null> => {
    try {
      const buf = await readFile(fullPath);
      return buf.buffer.slice(buf.byteOffset, buf.byteOffset + buf.byteLength);
    } catch {
      return null;
    }
  };

  const readDataUri = async (
    fullPath: string,
    mime: string
  ): Promise<string | null> => {
    try {
      const buf = await readFile(fullPath);
      return `data:${mime};base64,${buf.toString("base64")}`;
    } catch {
      return null;
    }
  };

  const [fontRegular, fontBold, logoDataUri] = await Promise.all([
    readBuffer(
      path.join(
        process.cwd(),
        "src",
        "assets",
        "fonts",
        "LiberationSans-Regular.ttf"
      )
    ),
    readBuffer(
      path.join(
        process.cwd(),
        "src",
        "assets",
        "fonts",
        "LiberationSans-Bold.ttf"
      )
    ),
    readDataUri(
      path.join(process.cwd(), "public", "images", "school", "logo.png"),
      "image/png"
    ),
  ]);

  cachedAssets = { fontRegular, fontBold, logoDataUri };
  return cachedAssets;
}

function clampTitle(text: string, max = 62): string {
  const cleaned = text.replace(/\s+/g, " ").trim();
  if (cleaned.length <= max) return cleaned;
  return `${cleaned.slice(0, max - 1).trimEnd()}…`;
}

function GameBadgeIcon({
  modeSlug,
  color,
}: {
  modeSlug: string;
  color: string;
}) {
  if (modeSlug === "bosluk-doldurma") {
    return (
      <svg width="34" height="34" viewBox="0 0 24 24" fill="none">
        <path
          d="M4 19.5V5a2 2 0 0 1 2-2h11a1 1 0 0 1 1 1v13H6a2 2 0 0 0-2 2.5Z"
          stroke={color}
          strokeWidth="2.2"
          strokeLinejoin="round"
        />
        <path
          d="M8 8h6M8 12h4"
          stroke={color}
          strokeWidth="2.2"
          strokeLinecap="round"
        />
      </svg>
    );
  }
  if (modeSlug === "ucak-yolculugu") {
    return (
      <svg width="34" height="34" viewBox="0 0 24 24" fill="none">
        <path
          d="M21 3 3 10.5l7.5 3L13.5 21 21 3Z"
          stroke={color}
          strokeWidth="2.2"
          strokeLinejoin="round"
        />
      </svg>
    );
  }
  if (modeSlug === "hafiza-kartlari") {
    return (
      <svg width="34" height="34" viewBox="0 0 24 24" fill="none">
        <rect
          x="3"
          y="5"
          width="11"
          height="14"
          rx="2.5"
          stroke={color}
          strokeWidth="2.2"
        />
        <rect
          x="10"
          y="3"
          width="11"
          height="14"
          rx="2.5"
          fill="#202020"
          stroke={color}
          strokeWidth="2.2"
        />
      </svg>
    );
  }
  return (
    <svg width="34" height="34" viewBox="0 0 24 24" fill="none">
      <rect
        x="2"
        y="6"
        width="20"
        height="12"
        rx="6"
        stroke={color}
        strokeWidth="2.2"
      />
      <path
        d="M8 12h4M10 10v4"
        stroke={color}
        strokeWidth="2.2"
        strokeLinecap="round"
      />
      <circle cx="16.5" cy="11" r="1.2" fill={color} />
      <circle cx="14.5" cy="13.5" r="1.2" fill={color} />
    </svg>
  );
}

export async function GET(
  _req: Request,
  context: { params: Promise<{ id: string }> }
) {
  const { id } = await context.params;
  const [pack, assets] = await Promise.all([
    getPublishedArcadePackById(id),
    loadOgAssets(),
  ]);

  const fonts: Array<{
    name: string;
    data: ArrayBuffer;
    weight: 400 | 700;
    style: "normal";
  }> = [];

  if (assets.fontRegular) {
    fonts.push({
      name: "YamanSans",
      data: assets.fontRegular,
      weight: 400,
      style: "normal",
    });
  }
  if (assets.fontBold) {
    fonts.push({
      name: "YamanSans",
      data: assets.fontBold,
      weight: 700,
      style: "normal",
    });
  }

  const fontFamily = fonts.length > 0 ? "YamanSans, sans-serif" : "sans-serif";

  if (!pack) {
    return new ImageResponse(
      (
        <div
          style={{
            width: "100%",
            height: "100%",
            display: "flex",
            flexDirection: "column",
            justifyContent: "space-between",
            backgroundColor: "#202020",
            color: "#F6F3EA",
            padding: "56px 64px",
            fontFamily,
          }}
        >
          <div style={{ display: "flex", alignItems: "center", gap: "20px" }}>
            {assets.logoDataUri && (
              <div
                style={{
                  width: "76px",
                  height: "76px",
                  borderRadius: "20px",
                  backgroundColor: "#FFFFFF",
                  display: "flex",
                  alignItems: "center",
                  justifyContent: "center",
                  padding: "8px",
                }}
              >
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img
                  src={assets.logoDataUri}
                  alt=""
                  width={60}
                  height={60}
                  style={{ objectFit: "contain" }}
                />
              </div>
            )}
            <div style={{ display: "flex", flexDirection: "column" }}>
              <span style={{ fontSize: "30px", fontWeight: 700, color: "#FFFFFF" }}>
                EngTeach
              </span>
              <span style={{ fontSize: "20px", fontWeight: 700, color: "#C5EF54" }}>
                Yaman Dede İHO · 5. Sınıf
              </span>
            </div>
          </div>

          <div style={{ display: "flex", flexDirection: "column", gap: "18px" }}>
            <div
              style={{
                fontSize: "58px",
                fontWeight: 700,
                lineHeight: 1.12,
                color: "#FFFFFF",
              }}
            >
              İngilizce Öğrenme Oyunları
            </div>
            <div
              style={{
                fontSize: "26px",
                color: "#D8D3C6",
                maxWidth: "820px",
              }}
            >
              Yaman Dede İmam Hatip Ortaokulu öğrencileri için hazırlanmış etkileşimli kelime ve grammar oyunları.
            </div>
          </div>

          <div
            style={{
              display: "flex",
              alignItems: "center",
              justifyContent: "space-between",
              borderTop: "2px solid rgba(255,255,255,0.12)",
              paddingTop: "24px",
            }}
          >
            <span style={{ fontSize: "22px", color: "#C5EF54", fontWeight: 700 }}>
              Telefonda veya bilgisayarda hemen oyna →
            </span>
            <span style={{ fontSize: "20px", color: "#A7A194" }}>
              Yaman Dede İHO
            </span>
          </div>
        </div>
      ),
      {
        width: OG_WIDTH,
        height: OG_HEIGHT,
        fonts: fonts.length > 0 ? fonts : undefined,
        headers: {
          "Cache-Control": "public, max-age=60, s-maxage=300",
        },
      }
    );
  }

  const meta = getArcadeGameShareMeta(pack);
  const displayTitle = clampTitle(pack.title, 58);
  const titleFontSize =
    displayTitle.length > 42 ? 48 : displayTitle.length > 26 ? 56 : 64;

  const response = new ImageResponse(
    (
      <div
        style={{
          width: "100%",
          height: "100%",
          display: "flex",
          flexDirection: "column",
          justifyContent: "space-between",
          backgroundColor: "#F6F3EA",
          color: "#202020",
          fontFamily,
          position: "relative",
        }}
      >
        {/* Top dark brand header */}
        <div
          style={{
            display: "flex",
            alignItems: "center",
            justifyContent: "space-between",
            backgroundColor: "#202020",
            padding: "24px 52px",
            width: "100%",
          }}
        >
          <div style={{ display: "flex", alignItems: "center", gap: "18px" }}>
            {assets.logoDataUri && (
              <div
                style={{
                  width: "60px",
                  height: "60px",
                  borderRadius: "16px",
                  backgroundColor: "#FFFFFF",
                  display: "flex",
                  alignItems: "center",
                  justifyContent: "center",
                  padding: "6px",
                }}
              >
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img
                  src={assets.logoDataUri}
                  alt=""
                  width={48}
                  height={48}
                  style={{ objectFit: "contain" }}
                />
              </div>
            )}
            <div style={{ display: "flex", flexDirection: "column" }}>
              <span
                style={{
                  fontSize: "26px",
                  fontWeight: 700,
                  color: "#FFFFFF",
                  lineHeight: 1.15,
                }}
              >
                EngTeach
              </span>
              <span
                style={{
                  fontSize: "17px",
                  fontWeight: 700,
                  color: "#C5EF54",
                  marginTop: "2px",
                }}
              >
                Yaman Dede İHO · 5. Sınıf
              </span>
            </div>
          </div>

          <div
            style={{
              display: "flex",
              alignItems: "center",
              gap: "12px",
              backgroundColor: meta.accentColor,
              color: "#FFFFFF",
              padding: "12px 24px",
              borderRadius: "18px",
              fontSize: "22px",
              fontWeight: 700,
            }}
          >
            <span>{meta.modeBadge}</span>
          </div>
        </div>

        {/* Main body */}
        <div
          style={{
            display: "flex",
            flex: 1,
            padding: "36px 52px 30px 52px",
            gap: "38px",
            alignItems: "stretch",
            justifyContent: "space-between",
          }}
        >
          {/* Left column: Title & Meta */}
          <div
            style={{
              display: "flex",
              flexDirection: "column",
              justifyContent: "space-between",
              flex: 1,
              minWidth: 0,
            }}
          >
            <div style={{ display: "flex", flexDirection: "column", gap: "18px" }}>
              <div
                style={{
                  display: "flex",
                  alignItems: "center",
                  gap: "10px",
                  fontSize: "20px",
                  fontWeight: 700,
                  color: meta.accentColor,
                }}
              >
                <span>
                  {meta.isGrammar
                    ? "ÖĞRETMENİN PAYLAŞTIĞI GRAMMAR OYUNU"
                    : "ÖĞRETMENİN PAYLAŞTIĞI KELİME OYUNU"}
                </span>
              </div>

              <div
                style={{
                  fontSize: `${titleFontSize}px`,
                  fontWeight: 700,
                  lineHeight: 1.08,
                  color: "#202020",
                  wordBreak: "break-word",
                }}
              >
                {displayTitle}
              </div>

              {(meta.unitLabel || meta.notesPreview) && (
                <div
                  style={{
                    fontSize: "23px",
                    color: "#575247",
                    lineHeight: 1.32,
                  }}
                >
                  {meta.unitLabel || meta.notesPreview}
                </div>
              )}
            </div>

            <div
              style={{
                display: "flex",
                flexDirection: "column",
                gap: "18px",
              }}
            >
              {/* Info chips */}
              <div style={{ display: "flex", alignItems: "center", gap: "12px", flexWrap: "wrap" }}>
                <div
                  style={{
                    display: "flex",
                    backgroundColor: "#202020",
                    color: "#C5EF54",
                    padding: "10px 20px",
                    borderRadius: "14px",
                    fontSize: "21px",
                    fontWeight: 700,
                  }}
                >
                  {meta.itemCountLabel}
                </div>
                <div
                  style={{
                    display: "flex",
                    backgroundColor: "#FFFFFF",
                    border: "2px solid #202020",
                    color: "#202020",
                    padding: "8px 20px",
                    borderRadius: "14px",
                    fontSize: "21px",
                    fontWeight: 700,
                  }}
                >
                  {meta.isGrammar ? "5. Sınıf" : `${meta.difficultyLabel} Seviye`}
                </div>
                <div
                  style={{
                    display: "flex",
                    backgroundColor: "#C5EF54",
                    color: "#202020",
                    padding: "10px 22px",
                    borderRadius: "14px",
                    fontSize: "21px",
                    fontWeight: 700,
                  }}
                >
                  Hemen Oyna →
                </div>
              </div>
            </div>
          </div>

          {/* Right column: Mini content preview card */}
          <div
            style={{
              width: "360px",
              display: "flex",
              flexDirection: "column",
              justifyContent: "space-between",
              backgroundColor: "#202020",
              borderRadius: "28px",
              padding: "28px",
              color: "#FFFFFF",
              border: `4px solid ${meta.accentColor}`,
              boxShadow: "10px 10px 0 rgba(32,32,32,0.14)",
            }}
          >
            <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between" }}>
              <div
                style={{
                  display: "flex",
                  alignItems: "center",
                  justifyContent: "center",
                  width: "60px",
                  height: "60px",
                  borderRadius: "18px",
                  backgroundColor: "rgba(255,255,255,0.1)",
                }}
              >
                <GameBadgeIcon modeSlug={meta.modeSlug} color="#C5EF54" />
              </div>
              <span
                style={{
                  fontSize: "17px",
                  fontWeight: 700,
                  color: "#C5EF54",
                  backgroundColor: "rgba(197,239,84,0.14)",
                  padding: "8px 14px",
                  borderRadius: "12px",
                }}
              >
                Mobil Uyumlu
              </span>
            </div>

            <div style={{ display: "flex", flexDirection: "column", gap: "12px" }}>
              <span
                style={{
                  fontSize: "17px",
                  fontWeight: 700,
                  color: "#B9B3A5",
                }}
              >
                {meta.isGrammar ? "İÇERİKTEKİ KONULAR" : "ÖRNEK KELİMELER"}
              </span>

              {(meta.previewItems.length > 0
                ? meta.previewItems
                : [meta.modeLabel, meta.itemCountLabel, "Ücretsiz & Hızlı"]
              ).map((item, idx) => (
                <div
                  key={`${item}-${idx}`}
                  style={{
                    display: "flex",
                    alignItems: "center",
                    backgroundColor: "rgba(255,255,255,0.09)",
                    borderRadius: "14px",
                    padding: "14px 16px",
                    fontSize: "20px",
                    fontWeight: 700,
                    color: "#FFFFFF",
                  }}
                >
                  {item}
                </div>
              ))}
            </div>

            <div
              style={{
                display: "flex",
                fontSize: "16px",
                color: "#C5EF54",
                fontWeight: 700,
                paddingTop: "8px",
              }}
            >
              Linke tıkla ve yarışa katıl!
            </div>
          </div>
        </div>

        {/* Bottom accent bar */}
        <div
          style={{
            width: "100%",
            height: "14px",
            display: "flex",
          }}
        >
          <div style={{ flex: 2, backgroundColor: "#FF7139" }} />
          <div style={{ flex: 2, backgroundColor: "#C5EF54" }} />
          <div style={{ flex: 1, backgroundColor: "#0F7A3E" }} />
        </div>
      </div>
    ),
    {
      width: OG_WIDTH,
      height: OG_HEIGHT,
      fonts: fonts.length > 0 ? fonts : undefined,
      headers: {
        "Cache-Control": "public, max-age=300, s-maxage=3600, stale-while-revalidate=86400",
      },
    }
  );

  return response;
}
