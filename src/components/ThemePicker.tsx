import {
  BOARD_THEMES,
  type BoardTheme,
  type BoardThemeOption,
} from "../lib/boardTheme";

interface ThemePickerProps {
  value: BoardTheme;
  onChange: (theme: BoardTheme) => void;
  variant: "swatches" | "strip";
}

function swatchBackground(theme: BoardThemeOption): string {
  return `linear-gradient(135deg, ${theme.light} 50%, ${theme.dark} 50%)`;
}

export default function ThemePicker({
  value,
  onChange,
  variant,
}: ThemePickerProps) {
  if (variant === "strip") {
    return (
      <div className="mobile-theme-strip">
        <span className="theme-strip-label">Board</span>
        <div
          className="theme-mobile-options"
          role="group"
          aria-label="Board theme"
        >
          {BOARD_THEMES.map((theme) => (
            <button
              key={theme.id}
              type="button"
              className={`theme-mobile-option${
                value === theme.id ? " theme-mobile-option--active" : ""
              }`}
              aria-pressed={value === theme.id}
              aria-label={`${theme.label} board theme`}
              onClick={() => onChange(theme.id)}
            >
              <span
                className="theme-mobile-color"
                style={{ background: swatchBackground(theme) }}
                aria-hidden="true"
              />
              <span>{theme.label}</span>
            </button>
          ))}
        </div>
      </div>
    );
  }

  return (
    <div
      className="theme-picker theme-picker--top"
      role="group"
      aria-label="Board theme"
    >
      <span className="theme-label">Board</span>
      {BOARD_THEMES.map((theme) => (
        <button
          key={theme.id}
          type="button"
          className={`theme-swatch${
            value === theme.id ? " theme-swatch--active" : ""
          }`}
          style={{ background: swatchBackground(theme) }}
          aria-pressed={value === theme.id}
          aria-label={`${theme.label} board theme`}
          title={`${theme.label} board`}
          onClick={() => onChange(theme.id)}
        />
      ))}
    </div>
  );
}
