import type { MapTheme } from './store-theme-choice.ts';

interface Props {
  theme: MapTheme;
  onThemeChange: (theme: MapTheme) => void;
}

const THEME_NAMES: Record<MapTheme, string> = {
  classic: 'Classic',
  'feature-tree': 'Feature tree',
  experimental: 'Experimental',
};

// The radio group «Theme» in the header (S29b): «Classic» shows the code, «Feature tree» shows only
// the features, «Experimental» shows them as a metro map (S37a). The arrow keys move between the
// themes, as in each radio group.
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
