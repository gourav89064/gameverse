import { useId } from "react";

export const BOY_AVATARS = [
  { id: "boy-1", name: "Cyber Ace", gender: "boy", bg: ["#0ea5e9", "#6d28d9"], skin: "#f2c29b", hair: "#1e1b2e", shirt: "#1d4ed8", hairStyle: "spiky", acc: "headset", smile: "grin" },
  { id: "boy-2", name: "Shadow Ninja", gender: "boy", bg: ["#dc2626", "#1f1024"], skin: "#eab68c", hair: "#111827", shirt: "#1f2937", hairStyle: "swept", acc: "headband", smile: "smirk" },
  { id: "boy-3", name: "Cool Shades", gender: "boy", bg: ["#06b6d4", "#0f766e"], skin: "#d99b6c", hair: "#291d16", shirt: "#0f172a", hairStyle: "fade", acc: "shades", smile: "smirk" },
  { id: "boy-4", name: "Arcade King", gender: "boy", bg: ["#f59e0b", "#7c3aed"], skin: "#f5cba7", hair: "#4a2c18", shirt: "#6d28d9", hairStyle: "wavy", acc: "crown", smile: "grin" },
  { id: "boy-5", name: "Neon Visor", gender: "boy", bg: ["#8b5cf6", "#0f172a"], skin: "#c98a5b", hair: "#18181b", shirt: "#4c1d95", hairStyle: "fade", acc: "visor", smile: "smirk" },
  { id: "boy-6", name: "Street Cap", gender: "boy", bg: ["#f97316", "#9a3412"], skin: "#f0be96", hair: "#2b1d14", shirt: "#ea580c", hairStyle: "short", acc: "cap", smile: "grin" },
  { id: "boy-7", name: "Brainiac", gender: "boy", bg: ["#10b981", "#065f46"], skin: "#f4c9a3", hair: "#1f2937", shirt: "#047857", hairStyle: "parted", acc: "glasses", smile: "smile" },
  { id: "boy-8", name: "Blaze Striker", gender: "boy", bg: ["#ef4444", "#f97316"], skin: "#e6af84", hair: "#b91c1c", shirt: "#111827", hairStyle: "spiky", acc: "scar", smile: "smirk" },
  { id: "boy-9", name: "Pro Streamer", gender: "boy", bg: ["#4f46e5", "#ec4899"], skin: "#f3c6a0", hair: "#312e81", shirt: "#3730a3", hairStyle: "wavy", acc: "rgb-headset", smile: "grin" },
  { id: "boy-10", name: "Royal Beard", gender: "boy", bg: ["#1e3a8a", "#b45309"], skin: "#c68652", hair: "#18181b", shirt: "#1e40af", hairStyle: "fade", acc: "beard", smile: "smirk" },
  { id: "boy-11", name: "Pixel Punk", gender: "boy", bg: ["#84cc16", "#14532d"], skin: "#ebb68b", hair: "#22c55e", shirt: "#18181b", hairStyle: "mohawk", acc: "shades", smile: "grin" },
  { id: "boy-12", name: "Chill Champ", gender: "boy", bg: ["#38bdf8", "#1d4ed8"], skin: "#a96e44", hair: "#1c1917", shirt: "#0284c7", hairStyle: "curly", acc: "beanie", smile: "smile" },
  { id: "boy-13", name: "Dark Knight", gender: "boy", bg: ["#334155", "#0891b2"], skin: "#d99d6e", hair: "#0f172a", shirt: "#0f172a", hairStyle: "swept", acc: "beard-visor", smile: "smirk" },
  { id: "boy-14", name: "Thunder Kid", gender: "boy", bg: ["#eab308", "#2563eb"], skin: "#f6cfa9", hair: "#facc15", shirt: "#1d4ed8", hairStyle: "spiky", acc: "none", smile: "grin" },
  { id: "boy-15", name: "Grandmaster", gender: "boy", bg: ["#581c87", "#d97706"], skin: "#f1c29b", hair: "#e2e8f0", shirt: "#3b0764", hairStyle: "swept", acc: "crown-glasses", smile: "smile" },
].map((a) => ({ ...a, url: `https://gameverse.avatar/${a.id}` }));

export const GIRL_AVATARS = [
  { id: "girl-1", name: "Neon Queen", gender: "girl", bg: ["#ec4899", "#6d28d9"], skin: "#f5c7a3", hair: "#1e1b2e", shirt: "#db2777", hairStyle: "long-wavy", acc: "cat-headset", smile: "smile" },
  { id: "girl-2", name: "Star Princess", gender: "girl", bg: ["#f43f5e", "#f59e0b"], skin: "#f7cfa9", hair: "#5c3317", shirt: "#be123c", hairStyle: "long-wavy", acc: "tiara", smile: "grin" },
  { id: "girl-3", name: "Cyber Nova", gender: "girl", bg: ["#06b6d4", "#7c3aed"], skin: "#e8b38a", hair: "#06b6d4", shirt: "#312e81", hairStyle: "bob", acc: "visor-pink", smile: "smirk" },
  { id: "girl-4", name: "Gamer Girl", gender: "girl", bg: ["#8b5cf6", "#2563eb"], skin: "#f2c19c", hair: "#2e1065", shirt: "#6d28d9", hairStyle: "buns", acc: "rgb-headset", smile: "grin" },
  { id: "girl-5", name: "Chic Genius", gender: "girl", bg: ["#14b8a6", "#047857"], skin: "#d99b6c", hair: "#1f2937", shirt: "#0f766e", hairStyle: "ponytail", acc: "glasses", smile: "smile" },
  { id: "girl-6", name: "Blaze Diva", gender: "girl", bg: ["#f97316", "#e11d48"], skin: "#f4c59e", hair: "#b91c1c", shirt: "#9f1239", hairStyle: "bob", acc: "starclip", smile: "smirk" },
  { id: "girl-7", name: "Midnight Star", gender: "girl", bg: ["#312e81", "#c026d3"], skin: "#c88a5b", hair: "#0f172a", shirt: "#581c87", hairStyle: "long-wavy", acc: "shades", smile: "smirk" },
  { id: "girl-8", name: "Sunny Spark", gender: "girl", bg: ["#f59e0b", "#fb7185"], skin: "#f8d3b0", hair: "#eab308", shirt: "#e11d48", hairStyle: "ponytail", acc: "bow", smile: "grin" },
  { id: "girl-9", name: "Shadow Valkyrie", gender: "girl", bg: ["#991b1b", "#1e1b4b"], skin: "#f0be98", hair: "#e2e8f0", shirt: "#1e293b", hairStyle: "long-wavy", acc: "headband", smile: "smirk" },
  { id: "girl-10", name: "Pixel Angel", gender: "girl", bg: ["#a855f7", "#38bdf8"], skin: "#f6cca7", hair: "#f472b6", shirt: "#7e22ce", hairStyle: "twintails", acc: "headset", smile: "grin" },
].map((a) => ({ ...a, url: `https://gameverse.avatar/${a.id}` }));

export const ALL_AVATARS = [...BOY_AVATARS, ...GIRL_AVATARS];

export function getAvatarByUrl(url) {
  if (!url || typeof url !== "string") return null;
  return ALL_AVATARS.find((a) => a.url === url || a.id === url) || null;
}

export function AvatarArtwork({ avatar, size = 64 }) {
  const uid = useId().replace(/:/g, "");
  const gradId = `gvbg-${uid}`;
  const isGirl = avatar.gender === "girl";

  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 120 120"
      className="gv-avatar-svg"
      aria-label={avatar.name}
    >
      <defs>
        <linearGradient id={gradId} x1="0%" y1="0%" x2="100%" y2="100%">
          <stop offset="0%" stopColor={avatar.bg[0]} />
          <stop offset="100%" stopColor={avatar.bg[1]} />
        </linearGradient>
      </defs>

      {/* Circular Gradient Backdrop */}
      <circle cx="60" cy="60" r="60" fill={`url(#${gradId})`} />
      <circle cx="60" cy="60" r="56" fill="none" stroke="rgba(255,255,255,0.22)" strokeWidth="2" />

      {/* Back Hair Layers for Girls */}
      {avatar.hairStyle === "long-wavy" && (
        <path
          d="M25 58 C22 86, 26 108, 36 116 L84 116 C94 108, 98 86, 95 58 C93 30, 79 20, 60 20 C41 20, 27 30, 25 58 Z"
          fill={avatar.hair}
        />
      )}
      {avatar.hairStyle === "bob" && (
        <path
          d="M27 58 C26 78, 31 92, 41 94 L79 94 C89 92, 94 78, 93 58 C92 31, 78 21, 60 21 C42 21, 28 31, 27 58 Z"
          fill={avatar.hair}
        />
      )}
      {avatar.hairStyle === "buns" && (
        <>
          <circle cx="31" cy="30" r="13" fill={avatar.hair} />
          <circle cx="89" cy="30" r="13" fill={avatar.hair} />
        </>
      )}
      {avatar.hairStyle === "ponytail" && (
        <path d="M74 28 C96 30, 104 54, 96 86 C90 82, 86 64, 82 48 Z" fill={avatar.hair} />
      )}
      {avatar.hairStyle === "twintails" && (
        <>
          <path d="M32 42 C14 48, 12 82, 22 104 C30 96, 34 74, 34 56 Z" fill={avatar.hair} />
          <path d="M88 42 C106 48, 108 82, 98 104 C90 96, 86 74, 86 56 Z" fill={avatar.hair} />
        </>
      )}

      {/* Shoulders & Gaming Hoodie/Outfit */}
      <path d="M22 122 C24 95, 40 87, 60 87 C80 87, 96 95, 98 122 Z" fill={avatar.shirt} />
      <path d="M48 89 L60 105 L72 89" fill="none" stroke="rgba(255,255,255,0.45)" strokeWidth="3" strokeLinecap="round" />

      {/* Neck & Ears */}
      <rect x="52" y="76" width="16" height="16" rx="7" fill={avatar.skin} />
      <rect x="52" y="76" width="16" height="8" rx="4" fill="rgba(0,0,0,0.12)" />
      <circle cx="35" cy="60" r="6" fill={avatar.skin} />
      <circle cx="85" cy="60" r="6" fill={avatar.skin} />

      {/* Head */}
      <ellipse cx="60" cy="57" rx="25" ry="27" fill={avatar.skin} />

      {/* Soft Cheeks for Girls */}
      {isGirl && (
        <>
          <ellipse cx="44" cy="65" rx="4.5" ry="2.5" fill="#fb7185" fillOpacity="0.35" />
          <ellipse cx="76" cy="65" rx="4.5" ry="2.5" fill="#fb7185" fillOpacity="0.35" />
        </>
      )}

      {/* Beard (Selected Boys) */}
      {(avatar.acc === "beard" || avatar.acc === "beard-visor") && (
        <path
          d="M39 64 C40 81, 50 86, 60 86 C70 86, 80 81, 81 64 C76 72, 68 75, 60 75 C52 75, 44 72, 39 64 Z"
          fill={avatar.hair}
          fillOpacity="0.88"
        />
      )}

      {/* Eyes & Brows */}
      <circle cx="49" cy="57" r="3.4" fill="#111827" />
      <circle cx="71" cy="57" r="3.4" fill="#111827" />
      <circle cx="50.2" cy="55.8" r="1.2" fill="#ffffff" />
      <circle cx="72.2" cy="55.8" r="1.2" fill="#ffffff" />
      {isGirl && (
        <>
          <path d="M44 55 L46 53" stroke="#111827" strokeWidth="1.4" strokeLinecap="round" />
          <path d="M76 55 L74 53" stroke="#111827" strokeWidth="1.4" strokeLinecap="round" />
        </>
      )}
      <path d="M43 49 Q49 46 54 49" fill="none" stroke={avatar.hair} strokeWidth="2.3" strokeLinecap="round" />
      <path d="M66 49 Q71 46 77 49" fill="none" stroke={avatar.hair} strokeWidth="2.3" strokeLinecap="round" />

      {/* Minimal Nose */}
      <path d="M60 58 L58.5 64 L61.5 64" fill="none" stroke="rgba(0,0,0,0.22)" strokeWidth="1.5" strokeLinecap="round" />

      {/* Mouth */}
      {avatar.smile === "grin" ? (
        <path d="M51 70 Q60 78 69 70 Z" fill="#ffffff" stroke="#7c2d12" strokeWidth="1.4" />
      ) : avatar.smile === "smirk" ? (
        <path d="M53 71 Q62 74 69 69" fill="none" stroke="#7c2d12" strokeWidth="2.2" strokeLinecap="round" />
      ) : (
        <path d="M52 70 Q60 76 68 70" fill="none" stroke={isGirl ? "#be123c" : "#7c2d12"} strokeWidth="2.2" strokeLinecap="round" />
      )}

      {/* Scar / Lightning Mark */}
      {avatar.acc === "scar" && (
        <path d="M72 64 L77 62 L75 67 L80 65" fill="none" stroke="#facc15" strokeWidth="2" strokeLinecap="round" />
      )}

      {/* Front Hair Styles */}
      {avatar.hairStyle === "spiky" && (
        <path
          d="M34 52 C33 34, 42 22, 60 22 C78 22, 87 34, 86 52 L82 41 L74 45 L68 35 L60 44 L51 34 L45 45 L38 40 Z"
          fill={avatar.hair}
        />
      )}
      {avatar.hairStyle === "swept" && (
        <path
          d="M33 54 C32 32, 46 21, 63 22 C80 23, 88 35, 87 52 C80 40, 66 36, 48 44 C41 47, 37 50, 33 54 Z"
          fill={avatar.hair}
        />
      )}
      {avatar.hairStyle === "fade" && (
        <path d="M35 47 C36 30, 46 23, 60 23 C74 23, 84 30, 85 47 C77 39, 43 39, 35 47 Z" fill={avatar.hair} />
      )}
      {avatar.hairStyle === "wavy" && (
        <path
          d="M33 53 C32 31, 45 21, 60 21 C76 21, 88 32, 87 52 C80 43, 72 41, 64 44 C54 47, 43 42, 33 53 Z"
          fill={avatar.hair}
        />
      )}
      {avatar.hairStyle === "short" && (
        <path d="M35 48 C37 31, 47 24, 60 24 C73 24, 83 31, 85 48 C74 42, 46 42, 35 48 Z" fill={avatar.hair} />
      )}
      {avatar.hairStyle === "parted" && (
        <path
          d="M34 52 C34 31, 46 22, 61 22 C76 22, 86 32, 86 52 C79 42, 68 38, 56 38 C52 44, 42 46, 34 52 Z"
          fill={avatar.hair}
        />
      )}
      {avatar.hairStyle === "mohawk" && (
        <path d="M51 40 L48 16 L60 22 L66 13 L71 25 L69 40 Z" fill={avatar.hair} />
      )}
      {avatar.hairStyle === "curly" && (
        <>
          <circle cx="42" cy="36" r="10" fill={avatar.hair} />
          <circle cx="54" cy="31" r="11" fill={avatar.hair} />
          <circle cx="68" cy="31" r="11" fill={avatar.hair} />
          <circle cx="79" cy="37" r="9" fill={avatar.hair} />
        </>
      )}
      {(avatar.hairStyle === "long-wavy" ||
        avatar.hairStyle === "bob" ||
        avatar.hairStyle === "buns" ||
        avatar.hairStyle === "ponytail" ||
        avatar.hairStyle === "twintails") && (
        <path
          d="M33 54 C33 32, 45 22, 60 22 C75 22, 87 32, 87 54 C80 41, 70 38, 60 43 C50 38, 40 41, 33 54 Z"
          fill={avatar.hair}
        />
      )}

      {/* Accessories */}
      {(avatar.acc === "headset" || avatar.acc === "rgb-headset" || avatar.acc === "cat-headset") && (
        <>
          {avatar.acc === "cat-headset" && (
            <>
              <polygon points="36,34 42,18 50,28" fill="#f472b6" stroke="#111827" strokeWidth="2" />
              <polygon points="84,34 78,18 70,28" fill="#f472b6" stroke="#111827" strokeWidth="2" />
            </>
          )}
          <path
            d="M32 58 C32 24, 88 24, 88 58"
            fill="none"
            stroke={avatar.acc === "rgb-headset" ? "#00e5ff" : avatar.acc === "cat-headset" ? "#f472b6" : "#38bdf8"}
            strokeWidth="5"
            strokeLinecap="round"
          />
          <rect x="26" y="49" width="10" height="22" rx="5" fill="#1e293b" stroke="#00e5ff" strokeWidth="2" />
          <rect x="84" y="49" width="10" height="22" rx="5" fill="#1e293b" stroke="#00e5ff" strokeWidth="2" />
          {avatar.acc === "rgb-headset" && (
            <path d="M88 68 Q82 78 68 74" fill="none" stroke="#f472b6" strokeWidth="2.5" strokeLinecap="round" />
          )}
        </>
      )}

      {(avatar.acc === "visor" || avatar.acc === "beard-visor" || avatar.acc === "visor-pink") && (
        <>
          <rect
            x="37"
            y="49"
            width="46"
            height="14"
            rx="6"
            fill={avatar.acc === "visor-pink" ? "#ec4899" : "#00e5ff"}
            fillOpacity="0.88"
            stroke="#ffffff"
            strokeWidth="2"
          />
          <line x1="43" y1="53" x2="56" y2="53" stroke="#ffffff" strokeWidth="2" strokeLinecap="round" />
        </>
      )}

      {avatar.acc === "shades" && (
        <>
          <rect x="38" y="50" width="19" height="12" rx="4" fill="#0f172a" stroke="#e2e8f0" strokeWidth="1.5" />
          <rect x="63" y="50" width="19" height="12" rx="4" fill="#0f172a" stroke="#e2e8f0" strokeWidth="1.5" />
          <line x1="57" y1="55" x2="63" y2="55" stroke="#e2e8f0" strokeWidth="2" />
        </>
      )}

      {(avatar.acc === "glasses" || avatar.acc === "crown-glasses") && (
        <>
          <circle cx="49" cy="57" r="8" fill="rgba(255,255,255,0.16)" stroke="#f8fafc" strokeWidth="2.2" />
          <circle cx="71" cy="57" r="8" fill="rgba(255,255,255,0.16)" stroke="#f8fafc" strokeWidth="2.2" />
          <line x1="57" y1="57" x2="63" y2="57" stroke="#f8fafc" strokeWidth="2.2" />
        </>
      )}

      {avatar.acc === "cap" && (
        <>
          <path d="M33 44 C35 23, 85 23, 87 44 Z" fill="#1e293b" />
          <rect x="30" y="40" width="60" height="7" rx="3.5" fill="#f97316" />
        </>
      )}

      {avatar.acc === "beanie" && (
        <>
          <path d="M34 45 C36 22, 84 22, 86 45 Z" fill="#facc15" />
          <rect x="32" y="39" width="56" height="8" rx="4" fill="#eab308" />
          <circle cx="60" cy="21" r="5" fill="#fef08a" />
        </>
      )}

      {(avatar.acc === "crown" || avatar.acc === "crown-glasses") && (
        <polygon
          points="40,32 45,16 54,25 60,13 66,25 75,16 80,32"
          fill="#facc15"
          stroke="#92400e"
          strokeWidth="2"
          strokeLinejoin="round"
        />
      )}

      {avatar.acc === "tiara" && (
        <>
          <path d="M40 34 L48 22 L55 29 L60 17 L65 29 L72 22 L80 34 Z" fill="#fde047" stroke="#b45309" strokeWidth="1.6" />
          <circle cx="60" cy="26" r="2.6" fill="#ec4899" />
        </>
      )}

      {avatar.acc === "headband" && (
        <>
          <rect x="33" y="38" width="54" height="8" rx="3" fill="#dc2626" />
          <rect x="50" y="39" width="20" height="6" rx="2" fill="#cbd5e1" />
        </>
      )}

      {avatar.acc === "starclip" && (
        <polygon points="78,34 80,39 85,39 81,42 82,47 78,44 74,47 75,42 71,39 76,39" fill="#fde047" />
      )}

      {avatar.acc === "bow" && (
        <>
          <polygon points="60,28 45,20 45,35" fill="#fb7185" />
          <polygon points="60,28 75,20 75,35" fill="#fb7185" />
          <circle cx="60" cy="28" r="4.5" fill="#ffe4e6" />
        </>
      )}
    </svg>
  );
}

// Universal Avatar component: renders built-in SVG avatars, external URLs, or letter fallback
export function PlayerAvatar({ avatarUrl, username = "P", size = 56 }) {
  const preset = getAvatarByUrl(avatarUrl);
  if (preset) {
    return <AvatarArtwork avatar={preset} size={size} />;
  }
  if (avatarUrl) {
    return (
      <img
        src={avatarUrl}
        alt={username}
        style={{ width: size, height: size, borderRadius: "50%", objectFit: "cover", display: "block" }}
      />
    );
  }
  return (
    <span
      className="gv-avatar-fallback"
      style={{ width: size, height: size, fontSize: Math.round(size * 0.42) }}
    >
      {(username || "P").slice(0, 1).toUpperCase()}
    </span>
  );
}

// Reusable 15 Boys / 10 Girls Avatar Picker Grid
export function AvatarPicker({ selectedUrl, onSelect, tab, onTabChange }) {
  const list = tab === "girl" ? GIRL_AVATARS : BOY_AVATARS;

  return (
    <div className="avatar-picker-wrap">
      <div className="avatar-gender-tabs">
        <button
          type="button"
          className={tab === "boy" ? "active" : ""}
          onClick={() => onTabChange("boy")}
        >
          👦 Boys ({BOY_AVATARS.length})
        </button>
        <button
          type="button"
          className={tab === "girl" ? "active" : ""}
          onClick={() => onTabChange("girl")}
        >
          👧 Girls ({GIRL_AVATARS.length})
        </button>
      </div>

      <div className="avatar-grid">
        {list.map((av) => {
          const isSelected = selectedUrl === av.url;
          return (
            <button
              key={av.id}
              type="button"
              onClick={() => onSelect(av.url)}
              className={`avatar-tile ${isSelected ? "selected" : ""}`}
              title={av.name}
            >
              <AvatarArtwork avatar={av} size={58} />
              <span>{av.name}</span>
              {isSelected && <i className="avatar-check">✓</i>}
            </button>
          );
        })}
      </div>
    </div>
  );
}