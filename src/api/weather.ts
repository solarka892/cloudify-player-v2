import { call } from "@/api/invoke";

/** The weather now. Mirrors `weather::Weather`. */
export interface Weather {
  kind: "clear" | "clouds" | "rain" | "snow" | "fog" | "storm";
  /** °C. */
  temp: number;
}

/** The weather at a city, to a tenth of a degree (only when the person turned it on). */
export function weatherNow(lat: number, lon: number): Promise<Weather> {
  return call<Weather>("weather_now", { lat, lon });
}
