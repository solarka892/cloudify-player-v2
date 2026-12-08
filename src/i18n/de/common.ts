import type { Words } from "@/i18n";
import { countIn } from "@/i18n/numbers";
import { enPlural } from "@/i18n/plural";

const de = (n: number) => countIn("de", n);

export const common: Words["common"] = {
  today: "heute",
  yesterday: "gestern",
  daysAgo: (n: number) => `vor ${n} ${enPlural(n, ["Tag", "Tagen"])}`,
  justNow: "gerade eben",
  minutesAgo: (n: number) => `vor ${n} Min.`,
  hoursAgo: (n: number) => `vor ${n} Std.`,
  length: (hours: number, minutes: number) =>
    hours === 0
      ? `${minutes} Min.`
      : minutes === 0
        ? `${hours} Std.`
        : `${hours} Std. ${minutes} Min.`,
  shortDate: (day: number, month: number, year: number | null) =>
    `${day}. ${
      [
        "Jan.",
        "Feb.",
        "März",
        "Apr.",
        "Mai",
        "Juni",
        "Juli",
        "Aug.",
        "Sept.",
        "Okt.",
        "Nov.",
        "Dez.",
      ][month]
    }${year === null ? "" : ` ${year}`}`,
  bytes: ["B", "KB", "MB", "GB", "TB"],
  tracks: (n: number) => `${de(n)} ${enPlural(n, ["Titel", "Titel"])}`,
  plays: (n: number) => `${de(n)} ${enPlural(n, ["Wiedergabe", "Wiedergaben"])}`,
  followers: (n: number) => `${de(n)} ${enPlural(n, ["Follower", "Follower"])}`,
  times: (n: number) => `${de(n)} Mal`,
  all: "Alle",
  close: "Schließen",
  cancel: "Abbrechen",
  retry: "Nochmal versuchen",
};
