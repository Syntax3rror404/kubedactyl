import { BRAND_FROM, BRAND_TO } from "@/app/config"

/** The style of an area in the app's brand gradient (app/config.ts). */
export const brandGradient = (to: "right" | "bottom right" = "right") => ({
  backgroundImage: `linear-gradient(to ${to}, ${BRAND_FROM}, ${BRAND_TO})`,
})
