import { useState } from "react";
import { GENRES } from "@/features/genres/catalog";
import { useOpener } from "@/features/library/nav";
import { Shelf } from "@/features/library/Rows";
import { useT } from "@/i18n";
import { formatCount } from "@/ui/format";
import { usePhone } from "@/ui/phone";

/** How many genres the shelf shows folded: about two lines of chips. */
const FOLDED = 14;
const PHONE_FOLDED = 8;

/**
 * «Жанры» on the home page, under SoundCloud's own rows: the genres as chips,
 * each opening its own page. Folded it shows the most listened; its title
 * unfolds the rest in place, as SoundCloud's rows do.
 */
export function GenreShelf() {
  const t = useT();
  const open = useOpener();
  const phone = usePhone();
  const [unfolded, setUnfolded] = useState(false);
  const shown = unfolded ? GENRES : GENRES.slice(0, phone ? PHONE_FOLDED : FOLDED);
  return (
    <Shelf
      id="genre-shelf"
      title={t.genres.title}
      count={formatCount(GENRES.length)}
      onOpen={() => setUnfolded((was) => !was)}
      unfolded={unfolded}
    >
      <ul aria-label={t.genres.title} className="flex flex-wrap gap-2">
        {shown.map((genre) => {
          const name = t.genres.names[genre.id];
          return (
            <li key={genre.id}>
              <button
                type="button"
                onClick={() => open.genre({ tag: genre.tag })}
                title={t.genres.open(name)}
                className="flex h-10 items-center rounded-full bg-[var(--color-smoke)] px-[18px] font-bold text-[15px] text-tint/90 shadow-[inset_0_0_0_1px_var(--color-rim)] transition-colors duration-150 hover:bg-[var(--color-smoke-hover)] hover:text-fg"
              >
                {name}
              </button>
            </li>
          );
        })}
      </ul>
    </Shelf>
  );
}
