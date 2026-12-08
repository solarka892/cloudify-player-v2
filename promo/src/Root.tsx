import { Composition } from "remotion";
import { DURATION, FPS, Promo, type PromoProps } from "./Promo";

// Two cuts of one video: Russian and English. The soundtrack is a prop, so a
// personal copy can run under another track (`render.mjs --music <file>`).
export const Root = () => (
  <>
    {(["ru", "en"] as const).map((lang) => (
      <Composition
        key={lang}
        id={`promo-${lang}`}
        component={Promo}
        durationInFrames={DURATION}
        fps={FPS}
        width={1920}
        height={1080}
        defaultProps={{ lang, music: "music/theme.wav" } satisfies PromoProps}
      />
    ))}
  </>
);
