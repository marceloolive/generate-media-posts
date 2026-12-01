/** Languages offered for generated posts, as BCP 47 tags with their own names. */
export const POST_LANGUAGES = {
  "pt-BR": "Português (Brasil)",
  en: "English",
  es: "Español",
  fr: "Français",
  it: "Italiano",
  de: "Deutsch",
} as const;

export type PostLanguage = keyof typeof POST_LANGUAGES;

export function isPostLanguage(value: string): value is PostLanguage {
  return value in POST_LANGUAGES;
}
