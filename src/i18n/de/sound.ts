import type { Words } from "@/i18n";
import { decimalIn } from "@/i18n/numbers";
import { enPlural } from "@/i18n/plural";

const bandDe = (hz: number) => (hz >= 1000 ? `${hz / 1000}k` : String(hz));

export const sound: Words["sound"] = {
  title: "Klang",
  direct: "Direkte Wiedergabe: Equalizer und Übergänge sind vorerst aus",
  why: (reason: string) => `Grund: ${reason}.`,
  retry: "Nochmal versuchen",
  reasons: {
    noWebAudio: "dieses Fenster hat kein Web Audio",
    silence: "der Equalizer lieferte nur Stille, deshalb geht der Klang direkt, ohne ihn",
  },
  closeHint: "Schließen (Esc)",
  equaliser: "Equalizer",
  presetsLabel: "Voreinstellungen",
  custom: "Eigene",
  presets: {
    flat: "Neutral",
    bass: "Mehr Bass",
    "less-bass": "Weniger Bass",
    vocal: "Gesang",
    bright: "Heller",
    electronic: "Elektronisch",
    rock: "Rock",
    hiphop: "Hip-Hop",
    acoustic: "Akustisch",
    quiet: "Sanft und leise",
  },
  preampShort: "Vor",
  preamp: "Vorverstärkung",
  band: bandDe,
  bandName: (hz: number) => (hz >= 1000 ? `${hz / 1000} kHz` : `${hz} Hz`),
  db: (value: string) => `${value} dB`,
  equaliserHint:
    "Doppelklicke auf einen Regler, um ihn auf null zurückzusetzen. Mit den Pfeiltasten bewegst du ihn in Schritten von einem halben Dezibel.",
  volume: "Lautstärke",
  level: "Gleichmäßige Lautstärke",
  levelOff: "Jeder Titel spielt gleich laut: Die App misst seine Lautstärke und gleicht sie an.",
  levelDirect: "Der Klang geht gerade direkt hinaus, deshalb lässt er sich nicht angleichen.",
  levelMeasuring: "Ich messe, wie laut dieser Titel ist …",
  levelFine: "Dieser Titel klingt schon genau richtig.",
  levelChanged: (gainDb: number) =>
    `Dieser Titel ist ${gainDb < 0 ? "lauter" : "leiser"} als üblich: um ${decimalIn("de", Math.abs(gainDb), 1)} dB ${gainDb < 0 ? "leiser" : "lauter"} gestellt.`,
  night: "Nachtmodus",
  nightHint:
    "Leise Stellen lauter, laute Stellen leiser, damit du nachts oder unterwegs nicht ständig an der Lautstärke drehen musst.",
  balance: "Balance",
  balanceAt: (value: number) =>
    value === 0
      ? "Mittig"
      : `${Math.round(Math.abs(value) * 100)} % nach ${value < 0 ? "links" : "rechts"}`,
  balanceHint: (at: string) => `${at}. Doppelklick zum Zentrieren.`,
  left: "L",
  right: "R",
  transitions: "Übergänge und Licht",
  crossfade: "Überblendung",
  crossfadeAt: (seconds: number) => (seconds === 0 ? "aus" : `${seconds} s`),
  crossfadeOff: "Aus",
  seconds: (seconds: number) => `${seconds} s`,
  crossfadeHint: (seconds: number) =>
    seconds === 0
      ? "Der nächste Titel ist bereit und startet sofort, ohne Pause."
      : `Das Ende eines Titels und der Anfang des nächsten laufen ${seconds} ${enPlural(seconds, ["Sekunde", "Sekunden"])} lang gleichzeitig.`,
  dancing: "Das Licht tanzt zur Musik",
  dancingHint:
    "Das Lichtband bewegt sich zum Klang selbst (Bass, Mitten und Höhen), nicht zur Form der Wellenlinie.",
};
