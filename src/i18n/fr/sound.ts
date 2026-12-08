import type { Words } from "@/i18n";
import { decimalIn } from "@/i18n/numbers";
import { frPlural } from "@/i18n/plural";

const bandFr = (hz: number) => (hz >= 1000 ? `${hz / 1000}k` : String(hz));

export const sound: Words["sound"] = {
  title: "Son",
  direct: "Lecture directe : l’égaliseur et les transitions sont désactivés pour l’instant",
  why: (reason: string) => `Pourquoi : ${reason}.`,
  retry: "Réessayer",
  reasons: {
    noWebAudio: "cette fenêtre n’a pas Web Audio",
    silence: "l’égaliseur n’a produit que du silence, donc le son passe directement, sans lui",
  },
  closeHint: "Fermer (Esc)",
  equaliser: "Égaliseur",
  presetsLabel: "Préréglages",
  custom: "Personnalisé",
  presets: {
    flat: "Neutre",
    bass: "Plus de basses",
    "less-bass": "Moins de basses",
    vocal: "Voix",
    bright: "Plus brillant",
    electronic: "Électro",
    rock: "Rock",
    hiphop: "Hip-hop",
    acoustic: "Acoustique",
    quiet: "Doux et discret",
  },
  preampShort: "Pré",
  preamp: "Préampli",
  band: bandFr,
  bandName: (hz: number) => (hz >= 1000 ? `${hz / 1000} kHz` : `${hz} Hz`),
  db: (value: string) => `${value} dB`,
  equaliserHint:
    "Double-clique sur un curseur pour le remettre à zéro. Les flèches le déplacent d’un demi-décibel.",
  volume: "Volume",
  level: "Volume uniforme",
  levelOff:
    "Tous les titres sont joués à la même puissance : l’app mesure leur volume et l’ajuste.",
  levelDirect: "Le son sort directement en ce moment, il ne peut donc pas être uniformisé.",
  levelMeasuring: "Mesure du volume de ce titre…",
  levelFine: "Ce titre sonne déjà parfaitement.",
  levelChanged: (gainDb: number) =>
    `Ce titre est ${gainDb < 0 ? "plus fort" : "plus faible"} que d’habitude : volume ${gainDb < 0 ? "baissé" : "monté"} de ${decimalIn("fr", Math.abs(gainDb), 1)} dB.`,
  night: "Mode nuit",
  nightHint:
    "Les passages faibles plus forts, les passages forts plus faibles, pour ne pas toucher au volume sans cesse la nuit ou en déplacement.",
  balance: "Balance",
  balanceAt: (value: number) =>
    value === 0
      ? "Centré"
      : `${Math.round(Math.abs(value) * 100)} % vers la ${value < 0 ? "gauche" : "droite"}`,
  balanceHint: (at: string) => `${at}. Double-clique pour recentrer.`,
  left: "G",
  right: "D",
  transitions: "Transitions et lumière",
  crossfade: "Fondu enchaîné",
  crossfadeAt: (seconds: number) => (seconds === 0 ? "désactivé" : `${seconds} s`),
  crossfadeOff: "Désactivé",
  seconds: (seconds: number) => `${seconds} s`,
  crossfadeHint: (seconds: number) =>
    seconds === 0
      ? "Le titre suivant est prêt et démarre tout de suite, sans pause."
      : `La fin d’un titre et le début du suivant se jouent ensemble pendant ${seconds} ${frPlural(seconds, ["seconde", "secondes"])}.`,
  dancing: "La lumière danse sur la musique",
  dancingHint:
    "Le ruban de lumière bouge avec le son lui-même (basses, médiums et aigus), et non avec le contour de la forme d’onde.",
};
