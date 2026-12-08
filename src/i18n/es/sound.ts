import type { Words } from "@/i18n";
import { decimalIn } from "@/i18n/numbers";
import { enPlural } from "@/i18n/plural";

const bandEs = (hz: number) => (hz >= 1000 ? `${decimalIn("es", hz / 1000, 1)}k` : String(hz));

export const sound: Words["sound"] = {
  title: "Sonido",
  direct: "Reproducción directa: el ecualizador y las transiciones están desactivados por ahora",
  why: (reason: string) => `Motivo: ${reason}.`,
  retry: "Reintentar",
  reasons: {
    noWebAudio: "esta ventana no tiene Web Audio",
    silence: "el ecualizador solo dio silencio, así que el sonido sale directo, sin él",
  },
  closeHint: "Cerrar (Esc)",
  equaliser: "Ecualizador",
  presetsLabel: "Preajustes",
  custom: "Personalizado",
  presets: {
    flat: "Plano",
    bass: "Más graves",
    "less-bass": "Menos graves",
    vocal: "Voces",
    bright: "Más brillante",
    electronic: "Electrónica",
    rock: "Rock",
    hiphop: "Hip-hop",
    acoustic: "Acústico",
    quiet: "Suave y bajo",
  },
  preampShort: "Pre",
  preamp: "Preamplificador",
  band: bandEs,
  bandName: (hz: number) => (hz >= 1000 ? `${decimalIn("es", hz / 1000, 1)} kHz` : `${hz} Hz`),
  db: (value: string) => `${value} dB`,
  equaliserHint:
    "Haz doble clic en un control deslizante para volver a cero. Las flechas lo mueven medio decibelio.",
  volume: "Volumen",
  level: "Volumen parejo",
  levelOff: "Todas las pistas suenan igual de fuerte: la app mide su volumen y lo ajusta.",
  levelDirect: "El sonido sale directo ahora mismo, así que no se puede igualar.",
  levelMeasuring: "Midiendo qué tan fuerte suena esta pista…",
  levelFine: "Esta pista ya suena justo como debe.",
  levelChanged: (gainDb: number) =>
    `Esta pista suena ${gainDb < 0 ? "más fuerte" : "más baja"} de lo normal: ${gainDb < 0 ? "bajada" : "subida"} ${decimalIn("es", Math.abs(gainDb), 1)} dB.`,
  night: "Modo noche",
  nightHint:
    "Las partes suaves suenan más fuerte y las fuertes más suaves, para que no tengas que tocar el volumen de noche o en la calle.",
  balance: "Balance",
  balanceAt: (value: number) =>
    value === 0
      ? "Centrado"
      : `${Math.round(Math.abs(value) * 100)}% a la ${value < 0 ? "izquierda" : "derecha"}`,
  balanceHint: (at: string) => `${at}. Haz doble clic para centrar.`,
  left: "I",
  right: "D",
  transitions: "Transiciones y luz",
  crossfade: "Fundido cruzado",
  crossfadeAt: (seconds: number) => (seconds === 0 ? "desactivado" : `${seconds} s`),
  crossfadeOff: "Desactivado",
  seconds: (seconds: number) => `${seconds} s`,
  crossfadeHint: (seconds: number) =>
    seconds === 0
      ? "La siguiente pista está lista y empieza enseguida, sin pausa."
      : `El final de una pista y el comienzo de la siguiente suenan juntos durante ${seconds} ${enPlural(seconds, ["segundo", "segundos"])}.`,
  dancing: "La luz baila con la música",
  dancingHint:
    "La cinta de luz se mueve con el sonido mismo (graves, medios y agudos), no con el contorno de la forma de onda.",
};
