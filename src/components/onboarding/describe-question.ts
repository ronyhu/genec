import type { getTranslations } from 'next-intl/server';
import { EVERYTHING, NONE, isCore, questionRules, type Draft, type QuestionKey } from '@/core/onboarding';

type Translate = Awaited<ReturnType<typeof getTranslations<'onboarding'>>>;
export type Option = { value: string; label: string; description?: string };
export type QuestionView = {
  title: string;
  hint: string;
  pick: 'none' | 'one' | 'many';
  options: Option[];
  otherLanguages?: Option[];
  alone?: string;
  either: boolean;
  textKind?: 'free' | 'date';
  textLabel: string;
  optional: boolean;
  examples: string[];
};

const OTHER_LANGUAGES = ['am', 'ar', 'de', 'es', 'fa', 'fr', 'hi', 'it', 'ja', 'ko', 'nl', 'pl', 'pt', 'ro', 'ru', 'tr', 'uk', 'yi', 'zh'];

export const languageName = (code: string, locale: string) => new Intl.DisplayNames(locale, { type: 'language' }).of(code) ?? code;

// Everything a screen needs to show one question, in the interface language.
export const describeQuestion = (t: Translate, locale: string, draft: Draft, key: QuestionKey): QuestionView | null => {
  const rules = questionRules(key, draft);
  if (!rules) return null;
  const base = { pick: rules.pick, alone: rules.alone, either: rules.either ?? false, textKind: rules.text, optional: rules.optional ?? false, examples: [] };
  if (!isCore(key)) {
    const { question, hint, options } = draft.tailored[key]!;
    const added = { [NONE]: { label: t('none'), description: t('noneHint') }, [EVERYTHING]: { label: t('everything'), description: t('everythingHint') } };
    const extra = rules.alone ? [{ value: rules.alone, ...added[rules.alone] }] : [];
    return {
      ...base,
      title: question,
      hint,
      options: options.length ? [...options.map((option) => ({ value: option.label, ...option })), ...extra] : [],
      textLabel: !options.length ? t('ownWords') : rules.either ? t('otherCountry') : t('other'),
    };
  }
  const view = { ...base, title: t(`questions.${key}.title`), hint: t(`questions.${key}.hint`), options: [] as Option[], textLabel: '' };
  switch (key) {
    case 'goal':
      return { ...view, textLabel: t('goalLabel'), examples: [t('examples.work'), t('examples.make'), t('examples.understand')] };
    case 'language': {
      const option = (code: string) => ({ value: code, label: languageName(code, locale) });
      return { ...view, options: ['he', 'en'].map(option), otherLanguages: OTHER_LANGUAGES.map(option).sort((a, b) => a.label.localeCompare(b.label, locale)) };
    }
    case 'level':
      return { ...view, options: (['overview', 'practical', 'deep'] as const).map((value) => ({ value, label: t(`level.${value}`), description: t(`level.${value}Hint`) })) };
    case 'time':
      return { ...view, textLabel: t('deadline'), options: (['light', 'regular', 'intensive'] as const).map((value) => ({ value, label: t(`time.${value}`), description: t(`time.${value}Hint`) })) };
    case 'style':
      return { ...view, options: (['practice', 'reading', 'video', 'examples', EVERYTHING] as const).map((value) => ({ value, label: t(`style.${value}`), description: t(`style.${value}Hint`) })) };
  }
};
