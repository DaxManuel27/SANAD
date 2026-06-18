import themes from "daisyui/src/theming/themes";
import { ConfigProps } from "./types/config";

const config = {
  // REQUIRED
  appName: "SANAD",
  // REQUIRED: a short description of your app for SEO tags (can be overwritten)
  appDescription:
    "SANAD connects patients, caregivers, and charitable organizations on a single platform to provide accessible healthcare for all.",
  // REQUIRED (no https://, not trialing slash at the end, just the naked domain)
  domainName: "sanad.health",
  resend: {
    // REQUIRED — Email 'From' field to be used when sending magic login links
    fromNoReply: `SANAD Healthcare <noreply@sanad.health>`,
    // REQUIRED — Email 'From' field to be used when sending other emails, like case updates and reminders
    fromAdmin: `SANAD Support Team <support@sanad.health>`,
    // Email shown to customer if need support.
    supportEmail: "support@sanad.health",
  },
  colors: {
    // REQUIRED — The DaisyUI theme to use (added to the main layout.js). Leave blank for default (light & dark mode). If you any other theme than light/dark, you need to add it in config.tailwind.js in daisyui.themes.
    theme: "light",
    // REQUIRED — This color will be reflected on the whole app outside of the document (loading bar, Chrome tabs, etc..). By default it takes the primary color from your DaisyUI theme (make sure to update your the theme name after "data-theme=")
    // OR you can just do this to use a custom color: main: "#0F52BA". HEX only.
    main: "#0F52BA", // Rich blue color for SANAD branding
  },
  auth: {
    // REQUIRED — the path to log in users. It's use to protect private routes (like /dashboard). It's used in apiClient (/libs/api.js) upon 401 errors from our API
    loginUrl: "/login",
    // REQUIRED — the path you want to redirect users after successful login (i.e. /dashboard, /private). This is normally a private page for users to manage their accounts. It's used in apiClient (/libs/api.js) upon 401 errors from our API
    callbackUrl: "/dashboard",
  },
} as ConfigProps;

export default config;
