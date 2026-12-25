export const SHARING_SECTIONS = ["links", "cart", "reminders", "prompts"];

export function canShareSection(type) {
  return SHARING_SECTIONS.includes(type);
}
