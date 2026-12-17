export const SHARING_SECTIONS = ["prompts"];

export function canShareSection(type) {
  return SHARING_SECTIONS.includes(type);
}
