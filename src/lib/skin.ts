/** Skin vocabulary shared by quiz, reviews, filters and admin. Client-safe. */

export const SKIN_TYPES = ["dry", "oily", "combination", "normal", "sensitive"] as const;
export type SkinType = (typeof SKIN_TYPES)[number];
export const SKIN_TYPE_LABEL: Record<SkinType, string> = {
  dry: "Dry",
  oily: "Oily",
  combination: "Combination",
  normal: "Normal",
  sensitive: "Sensitive",
};

export const STEPS = ["cleanse", "treat", "moisturise", "protect", "body"] as const;
export type Step = (typeof STEPS)[number];
export const STEP_LABEL: Record<Step, string> = {
  cleanse: "Cleanse",
  treat: "Treat",
  moisturise: "Moisturise",
  protect: "Protect",
  body: "Body",
};

export function isSkinType(v: string): v is SkinType {
  return (SKIN_TYPES as readonly string[]).includes(v);
}
