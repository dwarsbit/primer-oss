import { useState, type ReactNode } from "react";
import { Palette, SlidersHorizontal, UserRound } from "lucide-react";
import {
  LANGUAGES,
  PSEUDO_LANGUAGE,
  resolveLanguage,
  savedLanguage,
  SYSTEM,
  t,
} from "@scholarkit/i18n";
import { Select } from "@scholarkit/editor/components/Select";
import {
  Settings,
  SettingsModal,
  SettingsRow,
  ThemeTiles,
  useTheme,
  type SectionDef,
} from "@scholarkit/settings";
import { languageCodes, switchLanguage } from "@/lib/languages";
import { theme } from "@/lib/theme";
import { Mark } from "./Mark";

const FIELD =
  "h-7 w-56 rounded-md border bg-background px-2 text-[13px] outline-none focus:border-ring";

/** A language's own name, for the list and the system choice. */
function nameOf(code: string): string {
  if (code === PSEUDO_LANGUAGE.code) return PSEUDO_LANGUAGE.name;
  return LANGUAGES.find((l) => l.code === code)?.name ?? code;
}

/** Primer's settings: the language, the theme and the account. */
export function SettingsDialog({
  onClose,
  accountCard,
}: {
  onClose: () => void;
  accountCard: ReactNode;
}) {
  const [section, setSection] = useState("general");
  const mode = useTheme(theme);
  const sections: SectionDef[] = [
    {
      id: "general",
      label: t("General"),
      icon: <SlidersHorizontal />,
      cards: [
        {
          title: t("Language"),
          hidden: languageCodes.length < 2,
          rows: [
            {
              id: "language",
              label: t("Interface language"),
              keywords: t("language translation locale menus"),
              control: null,
            },
          ],
          content: <LanguageSetting />,
        },
      ],
    },
    {
      id: "appearance",
      label: t("Appearance"),
      icon: <Palette />,
      cards: [
        {
          title: t("Theme"),
          rows: [
            {
              id: "theme",
              label: t("Mode"),
              description: t("Light, dark, or the same as your system."),
              keywords: t("theme light dark system night colors appearance"),
              control: null,
              after: <ThemeTiles value={mode} onChange={theme.set} />,
            },
          ],
        },
      ],
    },
    {
      id: "account",
      label: t("Account"),
      icon: <UserRound />,
      cards: [
        {
          title: t("Scholarkit account"),
          rows: [
            {
              id: "account",
              label: t("Scholarkit account"),
              keywords: t(
                "sign in sign out login logout account avatar plan free plus pro usage storage upgrade manage",
              ),
              control: null,
            },
          ],
          content: accountCard,
        },
      ],
    },
  ];
  return (
    <SettingsModal label={t("Settings")} onClose={onClose}>
      <Settings
        sections={sections}
        section={section}
        onSectionChange={setSection}
        app={{ name: "Primer", icon: <Mark /> }}
        footer={`Primer ${__APP_VERSION__}`}
        onClose={onClose}
      />
    </SettingsModal>
  );
}

function LanguageSetting() {
  const [value, setValue] = useState(savedLanguage);
  const system = nameOf(resolveLanguage(SYSTEM, navigator.languages, languageCodes));
  return (
    <SettingsRow
      label={t("Interface language")}
      description={t(
        "Menus, buttons, messages and the questions Primer asks. Primer reloads to switch.",
      )}
      control={
        <Select
          id="interface-language"
          className={FIELD}
          aria-label={t("Interface language")}
          value={value}
          options={[
            { value: SYSTEM, label: t("System ({language})", { language: system }) },
            ...languageCodes.map((code) => ({
              value: code,
              label: nameOf(code),
              lang: code,
            })),
          ]}
          onChange={(next) => {
            if (next === value) return;
            setValue(next);
            switchLanguage(next);
          }}
        />
      }
    />
  );
}
