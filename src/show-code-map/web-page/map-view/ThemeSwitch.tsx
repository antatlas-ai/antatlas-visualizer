import type { MapTheme } from './store-theme-choice.ts';

interface Props {
  theme: MapTheme;
  onThemeChange: (theme: MapTheme) => void;
}

const THEME_NAMES: Record<MapTheme, string> = {
  'feature-tree': 'Feature tree',
  classic: 'Code calls',
};

// The radio group «Theme» in the header (S29b, S55): «Feature tree» shows the features as a metro map (S37a), and
// «Code calls» shows the calls between the functions (S70: the id `classic` stays, it is the data of the users). The
// arrow keys move between the themes, as in each radio group.
export function ThemeSwitch({ theme, onThemeChange }: Props) {
  return (
    <fieldset className="theme-switch">
      <legend className="visually-hidden">Theme</legend>
      {(Object.keys(THEME_NAMES) as MapTheme[]).map((option) => (
        <label
          key={option}
          className={`theme-switch__option${option === theme ? ' theme-switch__option--checked' : ''}`}
        >
          <input
            type="radio"
            name="map-theme"
            value={option}
            checked={option === theme}
            onChange={() => onThemeChange(option)}
          />
          {THEME_NAMES[option]}
        </label>
      ))}
    </fieldset>
  );
}
