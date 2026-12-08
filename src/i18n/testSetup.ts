import { useLang } from "@/i18n/lang";

// Tests read the interface in Russian, the language it was written in; a test
// that checks English switches to it itself.
useLang.setState({ lang: "ru" });
