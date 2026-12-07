import type { Words } from "@/i18n";

export const lyrics: Words["lyrics"] = {
  name: "Paroles",
  title: "Paroles",
  closeHint: "Fermer (L)",
  nothingHint: "Lance une chanson, et ses paroles s’afficheront ici.",
  synced: "en rythme avec la chanson",
  stretched: (ratio: string) => `ajusté à cette version (×${ratio})`,
  plainOffTime: "sans surlignage : cette version n’a pas la même durée",
  plainOnly: "sans surlignage : LRCLIB ne connaît que les mots",
  none: "Pas de paroles",
  noneHint: (asked: string) =>
    `LRCLIB n’a pas les paroles de cette chanson. J’ai cherché « ${asked} » sous son vrai nom, sans « premiere » ni « [HQ] ».`,
  instrumental: "C’est un instrumental",
  instrumentalHint: "Cette chanson n’a pas de paroles, seulement de la musique.",
  offline: "Pas de connexion",
  noAnswer: "LRCLIB n’a pas répondu",
  retryLater: (why: string) =>
    `${why} Les paroles seront cherchées de nouveau la prochaine fois que tu les ouvriras.`,
  source: "Paroles de LRCLIB, une base de paroles ouverte",
  playFrom: "Écouter à partir d’ici",
  offBeat: "Pas en rythme ?",
  earlier: "Plus tôt",
  earlierHint: "Les lignes arrivent une demi-seconde plus tôt",
  later: "Plus tard",
  laterHint: "Les lignes arrivent une demi-seconde plus tard",
  shifted: (seconds: string) => `${seconds} s`,
  unshift: "Comme avant",
  unshiftHint: "Remettre les lignes à leur place",
};
