import type { Words } from "@/i18n";
import { countIn } from "@/i18n/numbers";
import { enPlural } from "@/i18n/plural";

const es = (n: number) => countIn("es", n);

export const common: Words["common"] = {
  today: "hoy",
  yesterday: "ayer",
  daysAgo: (n: number) => `hace ${n} ${enPlural(n, ["día", "días"])}`,
  justNow: "ahora mismo",
  minutesAgo: (n: number) => `hace ${n} min`,
  hoursAgo: (n: number) => `hace ${n} h`,
  length: (hours: number, minutes: number) =>
    hours === 0 ? `${minutes} min` : minutes === 0 ? `${hours} h` : `${hours} h ${minutes} min`,
  shortDate: (day: number, month: number, year: number | null) =>
    `${day} ${["ene", "feb", "mar", "abr", "may", "jun", "jul", "ago", "sept", "oct", "nov", "dic"][month]}${
      year === null ? "" : ` ${year}`
    }`,
  bytes: ["B", "KB", "MB", "GB", "TB"],
  tracks: (n: number) => `${es(n)} ${enPlural(n, ["pista", "pistas"])}`,
  plays: (n: number) => `${es(n)} ${enPlural(n, ["reproducción", "reproducciones"])}`,
  followers: (n: number) => `${es(n)} ${enPlural(n, ["seguidor", "seguidores"])}`,
  times: (n: number) => `${es(n)} ${enPlural(n, ["vez", "veces"])}`,
  all: "Todo",
  close: "Cerrar",
  cancel: "Cancelar",
  retry: "Reintentar",
};
