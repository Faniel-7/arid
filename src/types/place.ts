export type PlaceCategory = 'building' | 'office' | 'facility' | 'department' | 'service';

export interface CampusPlace {
  id: string;
  name: string;
  category: PlaceCategory;
  subtitle: string;
  description: string;
  /** Optional real photo URL; mock entries intentionally leave this empty. */
  imageUrl?: string;
  /** True until verified Endayesus Campus data replaces this sample record. */
  isMock: boolean;
}

export type PlaceFilter = 'all' | PlaceCategory;
export type MainTab = 'map' | 'saved' | 'directions' | 'more';
