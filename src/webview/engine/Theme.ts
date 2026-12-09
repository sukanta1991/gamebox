export type ThemeKind = 'light' | 'dark' | 'high-contrast' | 'high-contrast-light';

export interface ThemeInfo {
  readonly kind: ThemeKind;
  readonly foreground: string;
  readonly background: string;
  readonly accent: string;
}

/** Reads the theme VS Code injects into webviews (body class + `--vscode-*` CSS variables). */
export function readTheme(doc: Document = document): ThemeInfo {
  const classes = doc.body.classList;
  const kind: ThemeKind = classes.contains('vscode-high-contrast-light')
    ? 'high-contrast-light'
    : classes.contains('vscode-high-contrast')
      ? 'high-contrast'
      : classes.contains('vscode-light')
        ? 'light'
        : 'dark';
  const styles = getComputedStyle(doc.documentElement);
  const read = (name: string, fallback: string) => styles.getPropertyValue(name).trim() || fallback;
  const light = kind === 'light' || kind === 'high-contrast-light';
  return {
    kind,
    foreground: read('--vscode-editor-foreground', light ? '#333333' : '#cccccc'),
    background: read('--vscode-editor-background', light ? '#ffffff' : '#1e1e1e'),
    accent: read('--vscode-focusBorder', '#007fd4'),
  };
}

/** Calls back on theme switches; VS Code updates the body class and the root style attribute. */
export function watchTheme(onChange: (theme: ThemeInfo) => void, doc: Document = document): () => void {
  const observer = new MutationObserver(() => onChange(readTheme(doc)));
  observer.observe(doc.body, { attributes: true, attributeFilter: ['class'] });
  observer.observe(doc.documentElement, { attributes: true, attributeFilter: ['style'] });
  return () => observer.disconnect();
}
