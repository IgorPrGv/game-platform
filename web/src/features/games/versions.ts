/** "v1.2" a partir do rótulo, sem repetir o "v" de quem já o escreveu. */
export const versionLabel = (label: string) => (/^v/i.test(label) ? label : `v${label}`);
