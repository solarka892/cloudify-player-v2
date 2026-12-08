import { Music2 } from "lucide-react";
import { useCallback, useState } from "react";
import { type ArtworkSize, artworkUrl } from "@/ui/artworkUrl";

interface ArtworkProps {
  url: string | null;
  /** The CDN size to ask for: about twice the rendered size, for sharp screens. */
  size: ArtworkSize;
  className?: string;
  eager?: boolean;
}

/** How long a new picture takes to fade in over the old (`.art-in`). */
const FADE_MS = 260;

/**
 * A cover or avatar. Without one — or when it fails to load — a quiet tile,
 * never a broken image. While a picture is on its way the tile (or the
 * picture it replaces: the player's cover when the track changes) stands in
 * for it, and the new one fades in over it; one already in the cache is
 * simply there.
 */
export function Artwork({ url, size, className = "", eager = false }: ArtworkProps) {
  const [failed, setFailed] = useState<string | null>(null);
  const src = url && failed !== url ? artworkUrl(url, size) : null;
  // The last picture that was fully there: it stays under a new one until that has faded in.
  const [under, setUnder] = useState<string | null>(null);
  if (!url || !src) {
    return (
      <div className={`grid place-content-center bg-panel-hover text-fg-faint ${className}`}>
        <Music2 className="size-[40%] max-h-8 max-w-8" strokeWidth={1.6} aria-hidden="true" />
      </div>
    );
  }
  return (
    <span className={`relative block overflow-hidden bg-panel-hover ${className}`}>
      {under && under !== src && (
        <img
          src={under}
          alt=""
          aria-hidden="true"
          draggable={false}
          className="absolute inset-0 size-full object-cover"
        />
      )}
      <Picture
        key={src}
        src={src}
        eager={eager}
        onThere={(faded) => {
          if (faded) setTimeout(() => setUnder(src), FADE_MS);
          else setUnder(src);
        }}
        onError={() => setFailed(url)}
      />
    </span>
  );
}

function Picture({
  src,
  eager,
  onThere,
  onError,
}: {
  src: string;
  eager: boolean;
  /** The picture is shown: at once from the cache (`false`), or fading in (`true`). */
  onThere: (faded: boolean) => void;
  onError: () => void;
}) {
  const [arrived, setArrived] = useState<"waiting" | "fading" | "there">("waiting");
  // Already decoded from the cache when it mounts: no fade, it is just there.
  // biome-ignore lint/correctness/useExhaustiveDependencies: checked once, when the image mounts
  const seen = useCallback((node: HTMLImageElement | null) => {
    if (node?.complete && node.naturalWidth > 0) {
      setArrived("there");
      onThere(false);
    }
  }, []);
  return (
    <img
      ref={seen}
      src={src}
      alt=""
      draggable={false}
      loading={eager ? "eager" : "lazy"}
      decoding="async"
      onLoad={() => {
        if (arrived !== "waiting") return;
        setArrived("fading");
        onThere(true);
      }}
      onError={onError}
      className={`relative size-full object-cover ${arrived === "waiting" ? "opacity-0" : arrived === "fading" ? "art-in" : ""}`}
    />
  );
}
