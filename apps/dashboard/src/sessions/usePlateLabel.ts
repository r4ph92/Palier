import { useText } from '../i18n/LanguageContext.tsx';

// A visitor who entered from the web page (#55) has no account and no plate: the session is named for that.
export function usePlateLabel(): (plate: string | null) => string {
  const { noPlate } = useText().sessions;
  return (plate) => plate ?? noPlate;
}
