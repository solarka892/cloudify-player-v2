import type { Words } from "@/i18n";

/** Browsers by their own names: never translated. */
const BROWSERS = {
  firefox: "Firefox",
  librewolf: "LibreWolf",
  waterfox: "Waterfox",
  zen: "Zen",
  floorp: "Floorp",
  safari: "Safari",
  chrome: "Google Chrome",
  edge: "Microsoft Edge",
  brave: "Brave",
  arc: "Arc",
  opera: "Opera",
  vivaldi: "Vivaldi",
  chromium: "Chromium",
};

export const session: Words["session"] = {
  disclaimer:
    "Cliente no oficial. Sin relación con SoundCloud. Úsalo bajo tu propia responsabilidad.",
  pitch:
    "Tus me gusta, tus listas y una mezcla de lo que escuchas, en una ventana propia, sin pestañas y sin anuncios.",
  expired: "La sesión caducó: SoundCloud ya no acepta la clave anterior. Inicia sesión de nuevo.",
  signIn: "Iniciar sesión con SoundCloud",
  viaBrowser: "Con un navegador",
  viaToken: "Pegar una clave a mano",
  guest: {
    go: "Entrar sin cuenta",
    hint: "Tus archivos y descargas, sin SoundCloud. Puedes iniciar sesión luego desde el menú del avatar.",
    name: "Invitado",
    signIn: "Iniciar sesión en SoundCloud",
  },
  privacy:
    "Escribes tu contraseña en el sitio web de SoundCloud: la app nunca la ve. Cloudify guarda solo la clave de sesión, en el llavero del sistema, y no la envía a ningún sitio salvo SoundCloud.",
  window: {
    title: "Iniciar sesión en SoundCloud",
    waiting: "Esperando el inicio de sesión en la ventana de SoundCloud…",
    opening:
      "Se abrirá la página de inicio de sesión de SoundCloud. Inicia sesión allí como siempre: la ventana se cerrará sola.",
    closed: "La ventana se cerró antes de iniciar sesión. Puedes intentarlo de nuevo.",
    closedCaptcha:
      "La ventana se cerró antes de iniciar sesión. Si un captcha te lo impidió, inicia sesión con un navegador.",
    linuxCaptcha:
      "En Linux, la ventana de SoundCloud a menudo se topa con un captcha imposible de pasar. Si pasa, inicia sesión con un navegador o pega una clave.",
  },
  token: {
    label: "Clave de sesión",
    cookie: "(la cookie oauth_token)",
    checking: "Comprobando…",
    submit: "Iniciar sesión",
    hint: "En soundcloud.com, donde ya tienes la sesión iniciada: herramientas de desarrollo → Aplicación (o Almacenamiento) → Cookies → soundcloud.com → el valor de oauth_token.",
    refused:
      "SoundCloud no aceptó esta clave: lo más probable es que haya caducado. Copia una nueva.",
  },
  browser: {
    intro:
      "Cloudify abrirá soundcloud.com en tu navegador. Inicia sesión allí como siempre: la sesión se recoge sola. Si ya la tienes iniciada, todo ocurre al instante.",
    looking: "Buscando navegadores…",
    none: "Aquí no hay ningún navegador desde el que iniciar sesión. Con Firefox basta; o inicia sesión desde la ventana de SoundCloud.",
    names: { ...BROWSERS, yandex: "Yandex Browser" },
    states: {
      ready: "Listo para iniciar sesión",
      "needs-access": "macOS oculta sus archivos: hace falta Acceso total al disco",
      "never-opened": "Nunca se ha abierto: ábrelo al menos una vez",
      encrypted: "No funcionará: cifra su sesión y no se puede leer",
    },
    waiting: (browser: string) => `Esperando el inicio de sesión en ${browser}…`,
    signInWith: (browser: string) => `Iniciar sesión con ${browser}`,
    signIn: "Iniciar sesión",
    openSettings: "Abrir ajustes",
    diskAccess:
      "«Acceso total al disco» está en Ajustes del Sistema, en «Privacidad y seguridad». Activa Cloudify ahí y vuelve; si no ayuda, reinícialo.",
    diskAccessDev:
      "Mientras Cloudify se ejecuta desde una terminal, la propia terminal necesita el acceso.",
    noDiskAccess:
      "macOS no dejó que Cloudify leyera los archivos del navegador. Dale Acceso total al disco: el botón está arriba.",
    notOpened: "El navegador no se abrió. Inténtalo de nuevo o inicia sesión de otra forma.",
    timedOut: "No apareció ninguna sesión en diez minutos. Puedes intentarlo de nuevo.",
  },
  unreachable: {
    offline: "Sin conexión",
    busy: "Espera un momento",
    kept: (why: string) =>
      `${why} Sigues con la sesión iniciada: en cuanto SoundCloud responda, todo volverá.`,
    retry: "Reintentar",
  },
};
