import type { Words } from "@/i18n";

export const connect: Words["connect"] = {
  title: "Conexiones",
  lastfm: {
    title: "Last.fm",
    about:
      "Anota en tu perfil de Last.fm lo que escuchas. Funciona con tu propia clave: Cloudify no tiene una propia.",
    keys: "Clave y secreto",
    keysSaved:
      "La clave y el secreto se guardan en el almacén seguro del sistema. Nunca vuelven a la ventana.",
    keysNone:
      "Una clave es gratis en last.fm/api/account/create (ponle a la app el nombre que quieras). Ella y el secreto solo están en el almacén seguro del sistema.",
    keyPlaceholder: "API key",
    secretPlaceholder: "Shared secret",
    save: "Guardar",
    signIn: "Iniciar sesión",
    signInHint: "Se abre last.fm: permite el acceso y vuelve aquí.",
    waiting: "Esperando a que permitas el acceso en last.fm…",
    allowed: "Ya lo permití",
    notYet:
      "last.fm aún no tiene tu permiso. Permítelo en la página que se abrió y pulsa de nuevo.",
    connectedAs: (user: string) => `Conectado: ${user}`,
    queued: (n: number) => (n > 0 ? `· esperando para enviarse: ${n}` : ""),
    disconnect: "Desconectar",
    disconnectHint: "Olvida la clave, el secreto y el inicio de sesión.",
    rules:
      "Una reproducción se anota cuando se oyó la mitad de la pista o 4 minutos; las pistas de menos de 30 segundos no cuentan. Solo salen el artista, el título, la duración y cuándo empezó; nada más.",
    failed: (why: string) => `Last.fm no respondió: ${why}`,
  },
  discord: {
    title: "Discord",
    switchName: "Mostrar en Discord lo que suena",
    switchHint:
      "«Escuchando …» en tu perfil de Discord: el título, el artista, la portada y la hora. Pasa por la app de Discord de este equipo, que debe estar abierta.",
    idName: "ID de la aplicación de Discord",
    idHint:
      "Crea una aplicación en discord.com/developers/applications y pega su Application ID; no es un secreto.",
    idPlaceholder: "Application ID",
    needsId: "Activado, pero falta el ID de la aplicación: el estado no aparecerá.",
  },
  proxy: {
    title: "Pistas cerradas por país",
    about:
      "Si SoundCloud no entrega una pista en tu región, Cloudify puede intentarlo otra vez a través de tu propio proxy (un intermediario en la red). Solo para esas pistas y solo si lo activas; todo lo demás va directo.",
    switchName: "Probar con el proxy",
    switchHint: "Actívalo solo si puedes usar ese proxy. Cloudify no busca ni da proxies.",
    addressName: "Dirección del proxy",
    addressNone: "Por ejemplo socks5://127.0.0.1:1080 o http://usuario:clave@host:puerto.",
    placeholder: "socks5://127.0.0.1:1080",
    save: "Guardar",
    forget: "Quitar",
    test: "Probar",
    testing: "Probando…",
    works: "SoundCloud responde a través del proxy.",
    listNote:
      "Con el proxy activado, esas pistas no salen en gris: al pulsar se prueba primero el camino normal y luego el proxy. La mezcla nunca las elige sola.",
    addressSaved: (shown: string) =>
      `Guardado: ${shown}. El usuario y la clave, si los hay, están en el almacén seguro y nunca vuelven a la ventana.`,
    failed: (why: string) => `No funcionó: ${why}`,
  },
};
