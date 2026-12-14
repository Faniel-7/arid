export type PlaceCategory = 'building' | 'office' | 'facility' | 'department' | 'service';

export interface CampusPlace {
  id: string;
  name: string;
  category: PlaceCategory;
  /** Dynamic D1 category key; preserves categories created by administrators. */
  categoryKey?: string;
  /** Human-readable dynamic category label returned by the campus directory. */
  categoryLabel?: string;
  subtitle: string;
  description: string;
  /** Optional real photo URL; mock entries intentionally leave this empty. */
  imageUrl?: string;
  imageAlt?: string;
  openingHoursSummary?: string;
  floorsSummary?: string;
  entrancesSummary?: string;
  contactEmail?: string | null;
  contactPhone?: string | null;
  websiteUrl?: string | null;
  /** True until verified Endayesus Campus data replaces this sample record. */
  isMock: boolean;
  /** True for browser-only admin preview records; never sent to the production API. */
  isLocalPreview?: boolean;
}

export type PlaceFilter = 'all' | string;
export type MainTab = 'map' | 'saved' | 'directions' | 'more';
