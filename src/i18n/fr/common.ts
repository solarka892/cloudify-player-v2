import type { Words } from "@/i18n";
import { countIn } from "@/i18n/numbers";
import { frPlural } from "@/i18n/plural";

const fr = (n: number) => countIn("fr", n);

export const common: Words["common"] = {
  today: "aujourd’hui",
  yesterday: "hier",
  daysAgo: (n: number) => `il y a ${n} ${frPlural(n, ["jour", "jours"])}`,
  justNow: "à l’instant",
  minutesAgo: (n: number) => `il y a ${n} min`,
  hoursAgo: (n: number) => `il y a ${n} h`,
  length: (hours: number, minutes: number) =>
    hours === 0 ? `${minutes} min` : minutes === 0 ? `${hours} h` : `${hours} h ${minutes} min`,
  shortDate: (day: number, month: number, year: number | null) =>
    `${day} ${
      [
        "janv.",
        "févr.",
        "mars",
        "avr.",
        "mai",
        "juin",
        "juil.",
        "août",
        "sept.",
        "oct.",
        "nov.",
        "déc.",
      ][month]
    }${year === null ? "" : ` ${year}`}`,
  bytes: ["o", "Ko", "Mo", "Go", "To"],
  tracks: (n: number) => `${fr(n)} ${frPlural(n, ["titre", "titres"])}`,
  plays: (n: number) => `${fr(n)} ${frPlural(n, ["écoute", "écoutes"])}`,
  followers: (n: number) => `${fr(n)} ${frPlural(n, ["abonné", "abonnés"])}`,
  times: (n: number) => `${fr(n)} ${frPlural(n, ["fois", "fois"])}`,
  all: "Tout",
  close: "Fermer",
  cancel: "Annuler",
  retry: "Réessayer",
};
