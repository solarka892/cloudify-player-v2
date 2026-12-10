import { common } from "@/i18n/es/common";
import { countIn } from "@/i18n/numbers";
import type { PhoneWords } from "@/i18n/phone";
import { enPlural } from "@/i18n/plural";

export const phone: PhoneWords = {
  session: {
    pitch:
      "Tus me gusta, tus listas y una mezcla de lo que escuchas, en una app propia y sin anuncios.",
  },
  ui: {
    errors: { storage: "El archivo del diario de este dispositivo no se puede abrir ni escribir." },
  },
  problems: {
    details: { storage: "No es culpa de SoundCloud: es un archivo de este dispositivo" },
    wholeApp: {
      text: "Algo de Cloudify falló por completo. Reinicia la app: seguirás con la sesión iniciada y la música continuará justo donde se quedó.",
      restart: "Reiniciar",
    },
  },
  storage: {
    local: (total: string | null) =>
      `Todo esto se queda en este dispositivo y no va a ningún sitio salvo a tu nube, si la sincronización está activada${total ? ` · ${total} en total` : ""}.`,
  },
  sync: {
    disconnectAsk:
      "¿Desconectar? Todo lo de este dispositivo se queda como está, y la carpeta de la nube también. Conecta de nuevo para continuar.",
    disconnected: "La sincronización está desactivada: todo lo de este dispositivo se queda",
    settingsHint:
      "Tema, idioma, sonido y ecualizador, la selección, nombres reales y el resto de esta página. Cada dispositivo guarda su propio volumen.",
    laterHint:
      "Una lista por cuenta; si quitas algo en un dispositivo, también se quita en los demás.",
    filesHint:
      "Archivos de los que Cloudify guarda una copia: el audio, la portada, el título y otros cambios, cómo suenan. Los archivos que se quedan donde están siguen en este dispositivo.",
    diaryHint:
      "Cada dispositivo añade a su propio archivo y los demás lo incorporan sin repetir ninguna reproducción. Si lo borras en uno, se borra en todos.",
    privacy:
      "Tu sesión de SoundCloud y tu clave de IA nunca van a la nube: viven solo en el almacén seguro de este dispositivo.",
    devices: "Dispositivos",
    others: "Otros dispositivos",
    thisDevice: "Este dispositivo",
    noOthers: "Aún no hay otros dispositivos: conecta Cloudify a la misma nube en otro.",
    reload: "Los ajustes llegaron de otro dispositivo",
  },
  settings: {
    lead: "Cómo se ve y suena Cloudify, y qué guarda. Todo cambia al instante y se recuerda en este dispositivo.",
    sections: { app: "App" },
    look: {
      motionHint:
        "Los paneles aparecen sin deslizarse, las portadas no se desplazan y la luz se queda quieta. «Del sistema» sigue el ajuste del propio teléfono.",
      motionSystemOn: "El propio teléfono pide ahora menos movimiento.",
    },
    storage: {
      here: "En este dispositivo",
      whereToText:
        "Solo a SoundCloud, a LRCLIB para las letras y, si tú mismo lo activas, a Open-Meteo para el clima y a iTunes, Deezer y MusicBrainz para los originales de las resubidas. La app no tiene servidor propio; al desarrollador no se envía nada. Con la sincronización activada, los ajustes, tus archivos y el diario también van a la nube que elegiste. Last.fm, solo si lo conectaste tú. A través de tu proxy, solo para una pista cerrada por país y solo si lo indicaste y lo activaste.",
    },
  },
  downloads: {
    never: { local: "Este es un archivo tuyo: ya está en este dispositivo" },
    view: {
      savedCount: (n: number, size: string) =>
        `${common.tracks(n)} · ${size} · solo en este dispositivo`,
    },
  },
  library: {
    menu: {
      removedOwn: (title: string) =>
        `«${title}» se quitó de Mis archivos; el archivo en sí no se ha tocado`,
    },
  },
  later: {
    notSaved: "No se guardó Escuchar más tarde: no hay espacio en este dispositivo",
    empty:
      "Las pistas que apartes aparecen aquí: «…» en cualquier pista → Escuchar más tarde. La lista se guarda en este dispositivo, y en tu nube si la sincronización está activada.",
  },
  local: {
    lead: "Música de este dispositivo. No se sube a ningún sitio: suena como cualquier otra pista.",
    hint: "mp3, m4a, flac, wav, ogg",
    empty:
      "Aquí va la música de este dispositivo: toca «Añadir archivos…» y elige tus canciones. Suenan como cualquier otra pista y no se suben a ningún sitio.",
  },
  playlists: {
    ownFiles: {
      notSaved:
        "Los archivos propios de la lista no se guardaron: no hay espacio en este dispositivo",
      onlyHere: "Los archivos propios de una lista solo se ven en Cloudify, en este dispositivo",
    },
  },
  diary: {
    onlyHere: "Solo en este dispositivo",
    empty: {
      text: "El diario se escribe solo desde el primer sonido: cada línea es la hora, la pista, de dónde venía y cómo terminó. La madrugada, la mañana, la tarde y la noche se ordenan solas. Todo se queda solo en este dispositivo.",
    },
    keepText:
      "El diario se queda en este dispositivo y nunca se envía a ningún sitio. Lo que sea más antiguo que el tiempo elegido se borra solo.",
  },
  track: {
    original: { hint: "El archivo del propio artista, tal cual, en tu carpeta de Descargas" },
  },
  ai: {
    settings: {
      kept: (n: number) =>
        `${countIn("es", n)} ${enPlural(n, ["respuesta", "respuestas"])} de la IA ${enPlural(n, ["guardada", "guardadas"])} en este dispositivo.`,
    },
    reasons: { storage: "No se pudo escribir en este dispositivo." },
  },
  connect: {
    lastfm: {
      keysSaved:
        "La clave y el secreto se guardan en el almacén seguro del sistema. Nunca vuelven a la app.",
    },
    proxy: {
      addressSaved: (shown: string) =>
        `Guardado: ${shown}. El usuario y la clave, si los hay, están en el almacén seguro y nunca vuelven a la app.`,
    },
  },
};
