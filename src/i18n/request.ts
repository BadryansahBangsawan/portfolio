import { getRequestConfig } from "next-intl/server";
import { hasLocale } from "next-intl";
import { routing } from "./routing";

export default getRequestConfig(async ({ requestLocale }) => {
  const requested = await requestLocale;
  const locale = hasLocale(routing.locales, requested)
    ? requested
    : routing.defaultLocale;

  return {
    locale,
    // One zone for server and client renders (no hydration drift); times
    // read in Badry's local time, like the status pill.
    timeZone: "Asia/Jayapura",
    messages: (await import(`../messages/${locale}.json`)).default,
  };
});
