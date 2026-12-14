export const MATERIAL_TYPES = {
  pdf: { unit: 'Page', mime: 'application/pdf' },
  pptx: { unit: 'Slide', mime: 'application/vnd.openxmlformats-officedocument.presentationml.presentation' },
  docx: { unit: 'Section', mime: 'application/vnd.openxmlformats-officedocument.wordprocessingml.document' },
  txt: { unit: 'Section', mime: 'text/plain; charset=utf-8' },
  md: { unit: 'Section', mime: 'text/plain; charset=utf-8' },
};

export const MATERIAL_ACCEPT = Object.keys(MATERIAL_TYPES).map(ext => '.' + ext).join(',');
export const MAX_MATERIAL_BYTES = 48 * 1024 * 1024;
export const MAX_MATERIAL_UNITS = 600;
export const MAX_EXTRACTED_TEXT = 3 * 1024 * 1024;

export function materialExtension(name) {
  const ext = /\.([a-z0-9]+)$/i.exec(name)?.[1].toLowerCase();
  return Object.hasOwn(MATERIAL_TYPES, ext) ? ext : null;
}
