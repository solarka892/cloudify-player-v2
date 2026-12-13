import { common } from "@/i18n/fr/common";
import { countIn } from "@/i18n/numbers";
import type { PhoneWords } from "@/i18n/phone";
import { frPlural } from "@/i18n/plural";

export const phone: PhoneWords = {
  session: {
    pitch:
      "Tes J’aime, tes playlists et un mix de ce que tu écoutes — dans une app à part, sans pubs.",
  },
  ui: {
    errors: {
      storage: "Le fichier du journal sur cet appareil ne peut pas être ouvert ou modifié.",
    },
  },
  problems: {
    details: { storage: "Pas la faute de SoundCloud : un fichier sur cet appareil" },
    wholeApp: {
      text: "Quelque chose a complètement planté dans Cloudify. Redémarre l’app : tu resteras connecté, et la musique reprendra exactement où elle s’était arrêtée.",
      restart: "Redémarrer",
    },
  },
  storage: {
    local: (total: string | null) =>
      `Tout cela reste sur cet appareil et ne va nulle part ailleurs que dans ton cloud, si la synchronisation est activée${total ? ` · ${total} au total` : ""}.`,
  },
  sync: {
    disconnectAsk:
      "Déconnecter ? Tout ce qui est sur cet appareil reste tel quel, et le dossier du cloud aussi. Reconnecte-toi pour continuer.",
    disconnected: "La synchronisation est désactivée — tout reste sur cet appareil",
    settingsHint:
      "Thème, langue, son et égaliseur, la sélection, vrais noms et le reste de cette page. Chaque appareil garde son propre volume.",
    laterHint:
      "Une liste par compte ; retiré sur un appareil, un titre disparaît aussi des autres.",
    filesHint:
      "Les fichiers dont Cloudify garde une copie : l’audio, la pochette, le titre et les autres modifications, la façon dont ils sonnent. Les fichiers laissés là où ils sont restent sur cet appareil.",
    diaryHint:
      "Chaque appareil ajoute à son propre fichier, les autres le reprennent sans compter une écoute deux fois. Effacé sur un, effacé sur tous.",
    privacy:
      "Ta connexion SoundCloud et ta clé IA ne vont jamais dans le cloud : elles restent uniquement dans le stockage sécurisé de cet appareil.",
    devices: "Appareils",
    others: "Autres appareils",
    thisDevice: "Cet appareil",
    noOthers: "Pas encore d’autres appareils — connecte Cloudify au même cloud sur un autre.",
    reload: "Les réglages viennent d’un autre appareil",
  },
  settings: {
    lead: "L’apparence de Cloudify, son son et ce qu’il garde. Tout change tout de suite et est mémorisé sur cet appareil.",
    sections: { app: "Application" },
    look: {
      motionHint:
        "Les panneaux apparaissent sans glisser, les pochettes ne défilent pas, la lumière reste immobile. « Système » suit le réglage du téléphone.",
      motionSystemOn: "Le téléphone lui-même demande moins d’animations en ce moment.",
    },
    storage: {
      here: "Sur cet appareil",
      whereToText:
        "Uniquement vers SoundCloud, vers LRCLIB pour les paroles et — si tu les actives toi-même — vers Open-Meteo pour la météo et vers iTunes, Deezer et MusicBrainz pour les originaux des ré-uploads. L’app n’a pas de serveur à elle ; rien n’est envoyé au développeur. Avec la synchronisation activée, les réglages, tes fichiers et le journal vont aussi dans le cloud que tu as choisi. Last.fm, seulement si tu l’as connecté toi-même. Via ton propre proxy, seulement pour un titre fermé par pays et seulement si tu en as indiqué un et activé.",
    },
  },
  downloads: {
    never: { local: "C’est ton propre fichier : il est déjà sur cet appareil" },
    view: {
      savedCount: (n: number, size: string) =>
        `${common.tracks(n)} · ${size} · uniquement sur cet appareil`,
    },
  },
  library: {
    menu: {
      removedOwn: (title: string) =>
        `« ${title} » retiré de Mes fichiers — le fichier lui-même n’est pas touché`,
    },
  },
  later: {
    notSaved:
      "« Écouter plus tard » n’a pas été enregistré : il n’y a plus de place sur cet appareil",
    empty:
      "Les titres que tu mets de côté apparaissent ici : « … » sur n’importe quel titre → Écouter plus tard. La liste est gardée sur cet appareil — et dans ton cloud, si la synchronisation est activée.",
  },
  local: {
    lead: "De la musique de cet appareil. Jamais envoyée nulle part — se lit comme n’importe quel autre titre.",
    hint: "mp3, m4a, flac, wav, ogg",
    empty:
      "La musique de cet appareil va ici : appuie sur « Ajouter des fichiers… » et choisis tes morceaux. Ils se lisent comme n’importe quel autre titre et ne sont jamais envoyés nulle part.",
  },
  playlists: {
    ownFiles: {
      notSaved:
        "Les fichiers perso de la playlist n’ont pas été enregistrés : il n’y a plus de place sur cet appareil",
      onlyHere:
        "Les fichiers perso d’une playlist ne s’affichent que dans Cloudify sur cet appareil",
    },
  },
  diary: {
    onlyHere: "Uniquement sur cet appareil",
    empty: {
      text: "Le journal s’écrit tout seul dès le premier son : chaque ligne indique l’heure, le titre, d’où il venait et comment il s’est terminé. La nuit, le matin, l’après-midi et le soir se rangent tout seuls. Tout reste sur cet appareil.",
    },
    keepText:
      "Le journal reste sur cet appareil et n’est jamais envoyé nulle part. Tout ce qui est plus ancien que la durée choisie est effacé automatiquement.",
  },
  track: {
    original: { hint: "Le fichier de l’artiste, tel quel — dans ton dossier Téléchargements" },
  },
  ai: {
    settings: {
      kept: (n: number) =>
        `${countIn("fr", n)} ${frPlural(n, ["réponse", "réponses"])} de l’IA ${frPlural(n, ["gardée", "gardées"])} sur cet appareil.`,
    },
    reasons: { storage: "Impossible d’écrire sur cet appareil." },
  },
  connect: {
    lastfm: {
      keysSaved:
        "La clé et le secret sont gardés dans le stockage sécurisé du système. Ils ne reviennent jamais dans l’app.",
    },
    proxy: {
      addressSaved: (shown: string) =>
        `Enregistré : ${shown}. Le nom d’utilisateur et le mot de passe, s’il y en a, sont dans le stockage sécurisé et ne reviennent jamais dans l’app.`,
    },
  },
};
