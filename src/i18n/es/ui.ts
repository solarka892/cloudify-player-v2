import type { Words } from "@/i18n";

export const ui: Words["ui"] = {
  errors: {
    network: "No hay conexión con SoundCloud. Revisa tu conexión a internet.",
    unauthorized:
      "La sesión caducó: SoundCloud ya no acepta la clave anterior. Inicia sesión de nuevo.",
    "sign-in-required": "Primero inicia sesión en SoundCloud.",
    "bot-filtered":
      "SoundCloud lo bloqueó: se activó su protección contra bots. Tu sesión está bien.",
    forbidden: "SoundCloud no permitió el acceso a esto.",
    "not-found": "Esto ya no está en SoundCloud.",
    "rate-limited": "SoundCloud te pide que esperes: hiciste demasiadas peticiones seguidas.",
    "not-available":
      "Esto no se reproduce aquí: SoundCloud no ofrece la pista en tu región o sin protección contra copia.",
    "client-id": "No se pudo conectar: SoundCloud cambió algo por su lado.",
    "invalid-input": "Esto no parece una clave de inicio de sesión de SoundCloud.",
    keychain: "El sistema no quiso guardar la sesión en el llavero.",
    storage: "El archivo del diario de este equipo no se puede abrir ni escribir.",
    decode: "La respuesta de SoundCloud no tenía sentido.",
    api: "La respuesta de SoundCloud no tenía sentido.",
  },
  badges: {
    blocked: "no está en tu región",
    unplayable: "no suena aquí",
    protected: "protegida por el sello",
    preview: "Go+ · 30 s",
  },
};
