import type { Words } from "@/i18n";
import { enPlural } from "@/i18n/plural";

export const sync: Words["sync"] = {
  title: "Sincronización",
  where: "A través de qué nube",
  whereLead:
    "Cloudify nunca inicia sesión en una nube ni pide contraseñas: deja sus archivos en una carpeta que la app de la nube ya sincroniza, y esa app los lleva a tus otros equipos.",
  phoneLead:
    "El teléfono entra en tu Google Drive y mantiene al día la carpeta «Cloudify» de Mi unidad. En el ordenador, elige Google Drive en la sincronización y el teléfono verá lo mismo.",
  phoneFolder: "la carpeta «Cloudify» de Mi unidad",
  directName: "Google Drive sin su app",
  directHint:
    "Cloudify entra él mismo en tu Google Drive, como el teléfono: no hace falta la app de Google Drive. Necesitas tu propia clave de Google: en console.cloud.google.com activa la API de Google Drive, crea un cliente OAuth de tipo «App de escritorio» y añádete como usuario de prueba. Pega aquí su ID y su secreto: se guardan en el llavero del sistema.",
  directReady:
    "La clave está guardada. «Conectar» abre Google en tu navegador: permite el acceso y la carpeta «Cloudify» de Mi unidad empezará a sincronizarse.",
  clientId: "ID de cliente",
  clientSecret: "Secreto de cliente",
  saveClient: "Guardar",
  forgetClient: "Olvidar la clave",
  waitingBrowser: "Esperando al navegador…",
  directFolder: "la carpeta «Cloudify» de Mi unidad",
  connect: "Conectar",
  connecting: "Conectando…",
  notInstalled: (name: string) =>
    `No está instalada en este equipo. Instala la app de ${name} e inicia sesión: la nube aparecerá aquí.`,
  otherFolder: "Otra carpeta…",
  otherFolderHint:
    "Cualquier carpeta que algo mantenga sincronizada: Nextcloud, Syncthing, una unidad de red. Dentro aparecerá una carpeta de Cloudify.",
  pickTitle: "Una carpeta que una nube mantiene sincronizada",
  connectedTo: (name: string) => `Conectado: ${name}`,
  ownFolder: "carpeta propia",
  syncedAgo: (ago: string) => `Sincronizado ${ago}`,
  never: "Aún sin sincronizar",
  running: "Sincronizando…",
  progress: (part: string, done: number, total: number) =>
    total > 1 ? `Sincronizando ${part}: ${done} de ${total}` : `Sincronizando ${part}`,
  unreachable:
    "La carpeta no está: la nube cerró sesión o la unidad está desconectada. Todo seguirá cuando vuelva.",
  waiting: (count: number) =>
    `${count} ${enPlural(count, ["archivo", "archivos"])} aún sin descargar por la nube: llegarán después`,
  now: "Sincronizar ahora",
  show: "Mostrar carpeta",
  disconnect: "Desconectar",
  disconnectAsk:
    "¿Desconectar? Todo lo de este equipo se queda como está, y la carpeta de la nube también. Conecta de nuevo para continuar.",
  dontDisconnect: "Seguir sincronizando",
  disconnected: "La sincronización está desactivada: todo lo de este equipo se queda",
  connected: (name: string) => `Conectado: ${name}. Sincronizando…`,
  what: "Qué se sincroniza",
  parts: {
    folder: "carpeta",
    settings: "ajustes",
    later: "Escuchar más tarde",
    files: "mis archivos",
    diary: "diario",
  },
  settingsRow: "Ajustes",
  settingsHint:
    "Tema, idioma, sonido y ecualizador, la selección, nombres reales y el resto de esta página. Cada equipo guarda su propio volumen.",
  laterRow: "Escuchar más tarde",
  laterHint: "Una lista por cuenta; si quitas algo en un equipo, también se quita en los demás.",
  filesRow: "Mis archivos",
  filesHint:
    "Archivos de los que Cloudify guarda una copia: el audio, la portada, el título y otros cambios, cómo suenan. Los archivos que se quedan donde están siguen en este equipo.",
  diaryRow: "Diario",
  diaryHint:
    "Cada equipo añade a su propio archivo y los demás lo incorporan sin repetir ninguna reproducción. Si lo borras en uno, se borra en todos.",
  privacyTitle: "Lo que nunca sale",
  privacy:
    "Tu sesión de SoundCloud y tu clave de IA nunca van a la nube: viven solo en el llavero de este equipo.",
  devices: "Equipos",
  others: "Otros equipos",
  thisDevice: "Este equipo",
  otherDevice: (ago: string) => `Sincronizado ${ago}`,
  noOthers: "Aún no hay otros equipos: conecta Cloudify a la misma carpeta en otro.",
  reload: "Los ajustes llegaron de otro equipo",
  reloadNow: "Aplicar",
  problem: {
    title: "La sincronización no se completó",
    short: "Sincronización",
    text: (parts: string, why: string) => `Sin sincronizar: ${parts}. ${why}`,
    connect: "No se pudo conectar la carpeta",
  },
};
