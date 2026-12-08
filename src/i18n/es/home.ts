import type { Words } from "@/i18n";
import { common } from "@/i18n/es/common";

export const home: Words["home"] = {
  parts: {
    mix: "Mezcla",
    resume: "«Seguir escuchando»",
    likes: "Me gusta",
    playlists: "Listas",
    shelves: "Selección de SoundCloud",
    feed: "Novedades",
  },
  hero: {
    title: "Mezcla",
    offline: "La mezcla se arma en cuanto vuelvas a tener conexión.",
    signedOut: "La mezcla se arma cuando vuelvas a iniciar sesión.",
    failed: "La mezcla no se armó: tus me gusta no se cargaron.",
    rules:
      "Por ahora, por reglas: dos me gusta y luego una pista de una emisora. Aún no te conozco: aprendo de cada pista que oyes hasta el final o que saltas.",
    learning: (plays: number, of: number) =>
      `Aprendiendo de tu diario: ${plays} de ${of} reproducciones. Por ahora las reglas pesan más que lo aprendido.`,
    learned: (plays: number) =>
      `Elijo según tu diario — ${common.plays(plays)}. Las pistas que saltas no vuelven.`,
    unreadable:
      "Ahora mismo no se puede leer el diario, así que va por reglas: dos me gusta y luego una pista de una emisora.",
    noLikes:
      "Aún no hay de dónde armarla: dale me gusta a un par de pistas en SoundCloud y aparecerá la mezcla.",
    needsMeasured: (activity: string) =>
      `«${activity}» necesita pistas con tempo y volumen medidos, y por ahora hay pocas. La app mide cada pista que suena.`,
    noneWhilePlaying:
      "No hay nada así entre tus me gusta y las pistas parecidas: la mezcla suena como antes.",
    none: "No hay nada así entre tus me gusta y las pistas parecidas. Prueba otro ánimo.",
    gathering: "Reuniendo de tus me gusta y tu historial…",
    pause: "Pausa",
    play: "Reproducir la mezcla",
    next: "Siguiente",
    notThis: "Esta no: no me la sugieras otra vez",
    notThisHint: "Esta no: no me la sugieras otra vez, y menos como ella",
    tune: "Ajustar la mezcla",
    moods: "Ánimo de la mezcla",
    mood: "Ánimo…",
    moodHint: "El ánimo y lo que estás haciendo, en «Ajustar la mezcla»",
  },
  resume: {
    title: "Seguir escuchando",
    nowPlaying: (at: string) => `Reproduciendo · ${at}`,
    stopped: (day: string, at: string) => `Se detuvo ${day} a las ${at}`,
    played: (day: string) => `Reproducida ${day}`,
    pause: (title: string) => `Pausar: ${title}`,
    resume: (title: string) => `Continuar: ${title}`,
    empty: "La pista en la que te detuviste aparecerá aquí.",
  },
  likes: {
    title: "Me gusta",
    empty: "Aún no hay me gusta. Dale al corazón de una pista en SoundCloud y aparecerá aquí.",
    play: (title: string, note: string | null) => `Reproducir: ${title}${note ? `, ${note}` : ""}`,
  },
  playlists: {
    title: "Listas",
    empty: "Aún no tienes listas propias. Crea la primera en SoundCloud y aparecerá aquí.",
    nothingPlays: (title: string) => `«${title}» no tiene pistas que suenen aquí`,
    didNotStart: "La lista no empezó",
    didNotLoad: (title: string) => `«${title}» no se cargó.`,
  },
  feed: {
    title: "Novedades",
    empty:
      "Tus novedades están vacías por ahora. Sigue a alguien en SoundCloud y sus pistas y republicaciones nuevas aparecerán aquí.",
    repostedBy: "republicada por",
    and: "y",
    andMore: (n: number) => `y ${n} más`,
    playlist: "Lista",
    album: "Álbum",
    openPlaylist: (title: string) => `Abrir la lista «${title}»`,
    openAlbum: (title: string) => `Abrir el álbum «${title}»`,
  },
  rows: {
    buzzing: "Artistas a los que seguir la pista",
    curated: "Selección de SoundCloud",
    trending: "Tendencias por género",
    more: "Más de lo que te gusta",
    madeFor: "Hecho para ti",
    mixedFor: "Mezclado para ti",
    stations: "Emisoras de SoundCloud",
  },
  fromSoundCloud: "De SoundCloud",
};
