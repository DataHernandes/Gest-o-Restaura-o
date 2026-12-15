export const DIETARY_TAG_IDS = [
  'gluten_free',
  'dairy_free',
  'vegan',
  'vegetarian',
  'nut_allergy',
  'extra_spicy',
  'mild',
  'on_the_side',
] as const;

export type DietaryTagId = (typeof DIETARY_TAG_IDS)[number];

export function isDietaryTagId(value: string): value is DietaryTagId {
  return (DIETARY_TAG_IDS as readonly string[]).includes(value);
}

export function normalizeDietaryTags(tags?: string[] | null): DietaryTagId[] {
  if (!tags || tags.length === 0) return [];
  const unique = new Set<DietaryTagId>();
  for (const tag of tags) {
    if (isDietaryTagId(tag)) {
      unique.add(tag);
    }
  }
  return DIETARY_TAG_IDS.filter((id) => unique.has(id));
}

export function toggleDietaryTag(current: string[] | undefined, tag: DietaryTagId): DietaryTagId[] {
  const normalized = normalizeDietaryTags(current);
  const set = new Set<DietaryTagId>(normalized);
  if (set.has(tag)) {
    set.delete(tag);
  } else {
    set.add(tag);
  }
  return DIETARY_TAG_IDS.filter((id) => set.has(id));
}

export function dietaryTagsEqual(a?: string[] | null, b?: string[] | null): boolean {
  const normA = normalizeDietaryTags(a);
  const normB = normalizeDietaryTags(b);
  if (normA.length !== normB.length) return false;
  return normA.every((tag, idx) => tag === normB[idx]);
}

export function dietaryTagBadgeClasses(tag: string): string {
  switch (tag) {
    case 'nut_allergy':
      return 'bg-[#FDECEC] text-[#AD3030] border-[#AD3030]/35';
    case 'extra_spicy':
      return 'bg-[#FFF2D1] text-[#825400] border-[#825400]/35';
    case 'gluten_free':
    case 'dairy_free':
    case 'vegan':
    case 'vegetarian':
      return 'bg-[#EDF3E4] text-[#3D580B] border-[#3D580B]/35';
    default:
      return 'bg-[#F7F6F3] text-[#282824] border-[#DEDFD8]';
  }
}
