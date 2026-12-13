import type { Words } from "@/i18n";

export const settings: Words["settings"] = {
  title: "Ajustes",
  lead: "Cómo se ve y suena Cloudify, y qué guarda. Todo cambia al instante y se recuerda en este equipo.",
  sectionsLabel: "Secciones de ajustes",
  whatIs: (name: string) => `Qué es: ${name}`,
  openSettings: "Ajustes",
  placeLine: "Sección de ajustes",
  inSettings: (section: string) => `Ajustes · ${section}`,
  sectionPart: (section: string) => `La sección «${section}»`,
  sections: {
    look: "Aspecto",
    sound: "Sonido y reproducción",
    storage: "Almacenamiento y privacidad",
    app: "Ventana y teclas",
    appAndroid: "Restablecer",
    about: "Acerca de",
  },
  look: {
    themeAndLanguage: "Tema e idioma",
    themeHint:
      "El claro es la misma sala con su luz, solo que de día. «Reproduciendo» siempre es oscuro.",
    languageHint:
      "Cambia al instante. Lo que ya está escrito, como el diario o los nombres de las colas, se queda en su idioma.",
    icon: "Icono del Dock",
    light: "Luz",
    pageLight: "Luz en las páginas",
    pageLightHint:
      "La franja de luz detrás de la palabra grande en Inicio, en la biblioteca, en la búsqueda, en el diario y aquí. Sus colores siguen saliendo de la portada.",
    pageLights: { soft: "Suave", medium: "Media", full: "Intensa" },
    fullLight: "Luz en «Reproduciendo»",
    fullLightHint:
      "El resplandor son los tres colores de la portada; la portada es la propia imagen, desenfocada por toda la pantalla.",
    fullLights: { glow: "Resplandor", cover: "Portada" },
    fullStrength: "Intensidad",
    fullStrengthHint: "Solo para la luz elegida arriba.",
    quiet: "más suave",
    bright: "más intensa",
    fullSide: "Lado derecho de «Reproduciendo»",
    fullSideHint: "Lo que va junto a la portada cuando la ventana está a pantalla completa.",
    fullSides: { lyrics: "Letra", visualizer: "Visualizador" },
    motionAndNames: "Movimiento y nombres",
    motion: "Reducir movimiento",
    motionHint:
      "Los paneles aparecen sin deslizarse, las portadas no se desplazan y la luz se queda quieta. «Del sistema» sigue el ajuste del propio equipo.",
    motionSystemOn: "El propio equipo pide ahora menos movimiento.",
    haptics: "Vibración",
    hapticsHint: "Un toque ligero bajo el dedo: botones, deslizamientos, me gusta.",
    trackView: "Pistas",
    trackViewHint:
      "Cómo se ven las listas de pistas: un muro de portadas o filas, como en la app de SoundCloud.",
    trackViews: { covers: "Portadas", list: "Lista" },
    motions: { system: "Del sistema", reduce: "Siempre menos", full: "Siempre completo" },
    drawing: "Dibujo",
    drawingHint:
      "Ligero: sin luz en movimiento, sin desenfoque bajo los paneles ni grano, para equipos donde la ventana dibuja despacio. «Automático» lo activa si la ventana va a tirones.",
    drawingFound:
      "La ventana dibujaba demasiado despacio, así que ahora el dibujo ligero está activado.",
    drawings: { auto: "Automático", full: "Completo", light: "Ligero" },
    output: "Salida de imagen",
    outputHint:
      "Solo Windows. Si las animaciones se congelan y la imagen cambia solo al hacer clic, prueba otro modo. La app se reiniciará.",
    outputs: { usual: "Normal", plain: "Simple", processor: "Procesador" },
    percent: (value: number) => `${Math.round(value * 100)}%`,
  },
  sound: {
    playback: "Reproducción",
    speed: "Velocidad",
    speedHint:
      "Más rápido también suena más agudo, como un disco. La velocidad se recuerda hasta el próximo inicio.",
    sleep: "Temporizador de apagado",
    sleepHint:
      "La música se pausa sola, pasado un rato o al final de la pista. El temporizador no sobrevive a un reinicio.",
    sleepLeft: (minutes: number) => `quedan ${minutes} min`,
    sleepLeftTrack: "Se detiene al final de esta pista",
    intoSelection: "Cuando termina una cola: la mezcla",
    intoSelectionHint:
      "Si terminan tus me gusta, una lista o un álbum, la mezcla continúa a partir de lo que acabas de oír. Desactívalo y la música simplemente se detiene.",
    pauseOnUnplug: "Pausa al desconectar los auriculares",
    pauseOnUnplugHint:
      "Si quitas los auriculares o se pierde la salida Bluetooth o USB, la música se pausa en vez de sonar por los altavoces. Aún no en Linux.",
    selection: "«Mezcla»",
    selectionHint: "Cuánto hay de conocido y de nuevo, y de dónde salen las pistas.",
    openSelection: "Ajustar la mezcla",
    soundKey: "Los mismos controles se abren desde el reproductor: el botón «Sonido» o la tecla E.",
  },
  storage: {
    here: "En este equipo",
    diary: "Diario",
    diaryUnread: "No se puede leer el diario: sus ajustes aparecerán cuando se abra.",
    privacy: "Privacidad",
    whereTo: "A dónde va Cloudify",
    whereToText:
      "Solo a SoundCloud, a LRCLIB para las letras y, si tú mismo lo activas, a Open-Meteo para el clima y a iTunes, Deezer y MusicBrainz para los originales de las resubidas. La app no tiene servidor propio; al desarrollador no se envía nada. Con la sincronización activada, los ajustes, tus archivos y el diario también van a la carpeta de la nube que elegiste. Last.fm y Discord, solo si los conectaste tú. A través de tu proxy, solo para una pista cerrada por país y solo si lo indicaste y lo activaste.",
    catalog: "Buscar el original de las resubidas",
    catalogHint:
      "Para una resubida, consulta los catálogos de iTunes (Apple), Deezer y MusicBrainz para obtener el nombre, el álbum y la portada reales. Solo salen el título, el artista y la duración: nada sobre ti ni tu cuenta. Desactivado hasta que lo actives.",
    signIn: "Inicio de sesión",
    signInText:
      "La clave de sesión se guarda en el almacén seguro del sistema (el Llavero en un Mac), no en archivos. Al cerrar sesión se borra.",
  },
  app: {
    mini: "Minirreproductor",
    miniOnMinimize: "Minimizar al minirreproductor",
    miniOnMinimizeHint:
      "Si minimizas la ventana mientras suena una pista, en su lugar aparece un reproductor pequeño sobre todas las ventanas. Su botón «Volver» trae de vuelta la ventana grande.",
    keys: "Teclas",
    globalKeys: "Teclas desde cualquier sitio",
    globalKeysHint:
      "Reproducir y pausar, pistas y el minirreproductor, incluso cuando Cloudify no está al frente. Desactívalo si otra app necesita estas teclas.",
    allKeys: "Todos los atajos de teclado",
    allKeysHint: "Espacio, flechas, letras: ayuda para cada tecla de la ventana.",
    showKeys: "Mostrar",
    settingsKey: "Esta página",
    settingsKeyHint: "Se abre desde el menú de la cuenta, la línea de comandos y con estas teclas.",
    reset: "Restablecer ajustes",
    resetHint:
      "Tema, luz, sonido, velocidad, la mezcla y todo lo de esta página, como en el primer inicio. El idioma, el diario, las descargas y la sesión se quedan.",
    resetAsk: "¿Volver a dejar todos los ajustes como estaban?",
    resetYes: "Restablecer",
    resetNo: "No",
    resetDone: "Los ajustes están como en el primer inicio",
  },
  about: {
    drawTitle: "Cómo dibuja la ventana",
    drawText:
      "Si la luz o la ventana van a tirones, envía estas líneas: muestran dónde está el problema.",
    gpu: "Tarjeta gráfica",
    fps: "Fotogramas por segundo",
    fpsHidden: "La ventana está oculta: no cuenta",
    unknown: "no lo dice",
    measuring: "Contando…",
    measureAgain: "Medir otra vez",
    liteOn: "El dibujo ligero está activado",
    version: (version: string) => `Versión ${version}`,
    versionUnknown: "Versión desconocida",
    openSource: "Código abierto",
    openSourceText:
      "Cloudify se escribe a la vista de todos: el código, la lista de tareas y todo lo que se rompió están en GitHub. Licencia MIT.",
    home: "Página del proyecto",
    issues: "Informar de un problema",
    license: "Licencia",
    update: {
      title: "Actualizaciones",
      lead: "Cada pocas horas Cloudify pregunta a GitHub si hay una versión nueva. Solo se envían el número de versión y tu sistema.",
      check: "Comprobar",
      checking: "Comprobando…",
      newestHint: "Tienes la última versión.",
      found: (v: string) => `Ha salido la versión ${v}`,
      short: (v: string) => `Actualizar a ${v}`,
      available: (v: string, c: string) =>
        `Ha salido la versión ${v} (tienes la ${c}). Cloudify la descarga, la instala y se reinicia: la música se para un minuto.`,
      install: "Actualizar",
      downloading: "Descargando…",
      downloadingPercent: (p: number) => `Descargando… ${p} %`,
      installing: "Instalando…",
      restartHint: "Descarga, instala y reinicia Cloudify",
      newest: "Es la última versión",
      failed: "No se pudo actualizar: inténtalo de nuevo",
      failedHint: (m: string) => `No funcionó: ${m}`,
      notes: "Novedades",
    },
    links: {
      title: "Cloudify en la red",
      hint: "Noticias, vídeos, la web y el código. Y quién lo hace todo.",
      telegram: "Telegram",
      tiktok: "TikTok",
      site: "Web",
      github: "GitHub",
      developer: "Desarrollador",
    },
    openFailed: "El navegador no se abrió",
    thanks: "Gracias",
    thanksText:
      "Las fuentes Unbounded y Manrope (SIL Open Font License) vienen dentro de la app. Las letras vienen de LRCLIB y el clima de Open-Meteo. La música y todo lo que la rodea, de SoundCloud.",
  },
};
