/**
 * Platform-neutral ARID domain contracts shared by the browser and Worker API.
 * D1 stores SQLite snake_case rows; the Worker maps them to these camelCase
 * contracts at the API boundary.
 */

export type UUID = string;
export type IsoDateTime = string;
export type IsoDate = string;
export type TimeOfDay = string; // D1 stores 24-hour HH:mm strings.

export type KnownCampusCategoryKey = 'building' | 'office' | 'facility' | 'department' | 'service';
/** Allows future admin-created category keys while retaining autocomplete for defaults. */
export type CampusCategoryKey = KnownCampusCategoryKey | (string & {});

export type PlacePublicationStatus = 'draft' | 'published' | 'hidden';
export type PlaceVerificationStatus = 'unverified' | 'needs_review' | 'verified';
export type AridAdminRole = 'owner' | 'editor' | 'reviewer';
export type AdminMembershipStatus = 'invited' | 'active' | 'suspended';
export type SuggestionKind = 'correction' | 'new_place' | 'entrance_info' | 'other';
export type ReviewStatus = 'pending' | 'in_review' | 'approved' | 'rejected' | 'resolved';
export type PlaceReportKind = 'wrong_location' | 'wrong_hours' | 'missing_place' | 'incorrect_details' | 'accessibility' | 'other';
export type AnnouncementStatus = 'draft' | 'scheduled' | 'published' | 'archived';
export type CampusGeometryType = 'Polygon' | 'MultiPolygon';
export type NavigationPathType = 'walkway' | 'road_crossing' | 'stairs' | 'ramp' | 'corridor' | 'elevator' | 'other';
export type NavigationNodeType = 'entrance' | 'intersection' | 'junction' | 'stairs' | 'ramp' | 'elevator' | 'destination' | 'other';

export interface CampusRecord {
  id: UUID;
  slug: string;
  name: string;
  city: string | null;
  region: string | null;
  country: string;
  countryCode: string;
  timezone: string;
  isActive: boolean;
  createdAt: IsoDateTime;
  updatedAt: IsoDateTime;
}

export interface ProfileRecord {
  id: UUID;
  authProvider: 'cloudflare_access' | 'oidc' | 'email';
  authSubject: string;
  email: string | null;
  displayName: string | null;
  isActive: boolean;
  createdAt: IsoDateTime;
  updatedAt: IsoDateTime;
}

export interface AdminMembershipRecord {
  id: UUID;
  campusId: UUID;
  email: string;
  displayName: string | null;
  role: AridAdminRole;
  status: AdminMembershipStatus;
  invitedByEmail: string | null;
  invitedAt: IsoDateTime | null;
  acceptedAt: IsoDateTime | null;
  createdAt: IsoDateTime;
  updatedAt: IsoDateTime;
}

export interface CampusCategoryRecord {
  id: UUID;
  campusId: UUID;
  key: CampusCategoryKey;
  label: string;
  description: string | null;
  icon: string;
  color: string | null;
  sortOrder: number;
  isActive: boolean;
  isPublic: boolean;
  createdAt: IsoDateTime;
  updatedAt: IsoDateTime;
}

export interface CampusPlaceRecord {
  id: UUID;
  campusId: UUID;
  categoryId: UUID;
  parentPlaceId: UUID | null;
  slug: string;
  name: string;
  subtitle: string | null;
  shortDescription: string | null;
  description: string | null;
  buildingCode: string | null;
  publicationStatus: PlacePublicationStatus;
  verificationStatus: PlaceVerificationStatus;
  verificationNote: string | null;
  dataSource: string | null;
  sourceNote: string | null;
  coordinateKind: 'place_pin' | 'building_center' | 'main_entrance' | 'other';
  coordinateSource: string | null;
  coordinateAccuracyMeters: number | null;
  latitude: number | null;
  longitude: number | null;
  floorCount: number | null;
  contactEmail: string | null;
  contactPhone: string | null;
  websiteUrl: string | null;
  verifiedAt: IsoDateTime | null;
  verifiedByEmail: string | null;
  createdByEmail: string | null;
  updatedByEmail: string | null;
  createdAt: IsoDateTime;
  updatedAt: IsoDateTime;
  deletedAt: IsoDateTime | null;
}

export interface CampusBoundaryRecord {
  id: UUID;
  campusId: UUID;
  label: string;
  geometryType: CampusGeometryType;
  geojson: string;
  isVerified: boolean;
  coordinateSource: string | null;
  sourceNote: string | null;
  verifiedAt: IsoDateTime | null;
  verifiedByEmail: string | null;
  createdByEmail: string | null;
  updatedByEmail: string | null;
  createdAt: IsoDateTime;
  updatedAt: IsoDateTime;
}

export interface PlaceGeometryRecord {
  id: UUID;
  placeId: UUID;
  geometryType: CampusGeometryType;
  geojson: string;
  isVerified: boolean;
  sourceNote: string | null;
  verifiedAt: IsoDateTime | null;
  verifiedByEmail: string | null;
  createdByEmail: string | null;
  updatedByEmail: string | null;
  createdAt: IsoDateTime;
  updatedAt: IsoDateTime;
}


export interface PlaceAliasRecord {
  id: UUID;
  placeId: UUID;
  alias: string;
  languageCode: string;
  aliasType: 'alternate_name' | 'local_name' | 'abbreviation' | 'former_name' | 'search_keyword';
  isSearchable: boolean;
  isVerified: boolean;
  sourceNote: string | null;
  verifiedAt: IsoDateTime | null;
  verifiedByEmail: string | null;
  createdAt: IsoDateTime;
}

export interface NavigationNodeRecord {
  id: UUID;
  campusId: UUID;
  nodeType: NavigationNodeType;
  label: string | null;
  placeId: UUID | null;
  entranceId: UUID | null;
  floorId: UUID | null;
  latitude: number | null;
  longitude: number | null;
  isVerified: boolean;
  isPublic: boolean;
  coordinateSource: string | null;
  coordinateAccuracyMeters: number | null;
  sourceNote: string | null;
  verifiedAt: IsoDateTime | null;
  verifiedByEmail: string | null;
  createdByEmail: string | null;
  updatedByEmail: string | null;
  createdAt: IsoDateTime;
  updatedAt: IsoDateTime;
}

export interface NavigationPathRecord {
  id: UUID;
  campusId: UUID;
  fromNodeId: UUID;
  toNodeId: UUID;
  name: string | null;
  pathType: NavigationPathType;
  geometryGeoJson: string;
  distanceMeters: number | null;
  surface: string | null;
  widthMeters: number | null;
  inclinePercent: number | null;
  stepFreeAccess: boolean | null;
  isBidirectional: boolean;
  isVerified: boolean;
  isPublic: boolean;
  accessNotes: string | null;
  sourceNote: string | null;
  verifiedAt: IsoDateTime | null;
  verifiedByEmail: string | null;
  createdByEmail: string | null;
  updatedByEmail: string | null;
  createdAt: IsoDateTime;
  updatedAt: IsoDateTime;
}

export interface CampusSettingRecord {
  campusId: UUID;
  key: string;
  value: unknown;
  updatedByEmail: string | null;
  updatedAt: IsoDateTime;
}

export interface PlaceFloorRecord {
  id: UUID;
  placeId: UUID;
  floorCode: string;
  floorName: string;
  floorNumber: number | null;
  description: string | null;
  sortOrder: number;
  isVerified: boolean;
  sourceNote: string | null;
  verifiedAt: IsoDateTime | null;
  verifiedByEmail: string | null;
  createdAt: IsoDateTime;
  updatedAt: IsoDateTime;
}

export interface PlaceEntranceRecord {
  id: UUID;
  placeId: UUID;
  floorId: UUID | null;
  name: string;
  description: string | null;
  latitude: number | null;
  longitude: number | null;
  coordinateSource: string | null;
  coordinateAccuracyMeters: number | null;
  isMain: boolean;
  isPublic: boolean;
  isVerified: boolean;
  stepFreeAccess: boolean | null;
  accessNotes: string | null;
  sourceNote: string | null;
  verifiedAt: IsoDateTime | null;
  verifiedByEmail: string | null;
  sortOrder: number;
  createdAt: IsoDateTime;
}

/** weekday follows JavaScript Date.getDay(): Sunday=0 through Saturday=6. */
export interface PlaceOpeningHoursRecord {
  id: UUID;
  placeId: UUID;
  weekday: number;
  opensAt: TimeOfDay | null;
  closesAt: TimeOfDay | null;
  isClosed: boolean;
  note: string | null;
  sortOrder: number;
  isVerified: boolean;
  sourceNote: string | null;
  verifiedAt: IsoDateTime | null;
  verifiedByEmail: string | null;
  createdAt: IsoDateTime;
}

export interface PlaceOpeningExceptionRecord {
  id: UUID;
  placeId: UUID;
  exceptionDate: IsoDate;
  label: string | null;
  isClosed: boolean;
  note: string | null;
  isVerified: boolean;
  sourceNote: string | null;
  verifiedAt: IsoDateTime | null;
  verifiedByEmail: string | null;
  periods: Array<{ id: UUID; opensAt: TimeOfDay; closesAt: TimeOfDay; sortOrder: number }>;
  createdAt: IsoDateTime;
}

export interface PlacePhotoRecord {
  id: UUID;
  placeId: UUID;
  storagePath: string;
  originalFilename: string | null;
  mimeType: 'image/jpeg' | 'image/png' | 'image/webp' | 'image/avif';
  fileSize: number;
  caption: string | null;
  altText: string | null;
  isCover: boolean;
  visibility: 'public' | 'private';
  permissionStatus: 'unknown' | 'confirmed' | 'restricted';
  permissionNote: string | null;
  sourceNote: string | null;
  photographedAt: IsoDateTime | null;
  sortOrder: number;
  uploadedByEmail: string | null;
  reviewedByEmail: string | null;
  reviewedAt: IsoDateTime | null;
  createdAt: IsoDateTime;
}

export interface SavedPlaceRecord {
  profileId: UUID;
  placeId: UUID;
  createdAt: IsoDateTime;
}

export interface PlaceSuggestionRecord {
  id: UUID;
  campusId: UUID;
  submittedByProfileId: UUID | null;
  placeId: UUID | null;
  kind: SuggestionKind;
  suggestedPlaceName: string | null;
  fieldName: string | null;
  currentValue: string | null;
  suggestedValue: string | null;
  note: string | null;
  status: ReviewStatus;
  reviewerAdminId: UUID | null;
  reviewerNote: string | null;
  reviewedAt: IsoDateTime | null;
  createdAt: IsoDateTime;
  updatedAt: IsoDateTime;
}

export interface PlaceReportRecord {
  id: UUID;
  campusId: UUID;
  submittedByProfileId: UUID | null;
  placeId: UUID | null;
  kind: PlaceReportKind;
  details: string;
  status: ReviewStatus;
  reviewerAdminId: UUID | null;
  reviewerNote: string | null;
  reviewedAt: IsoDateTime | null;
  createdAt: IsoDateTime;
  updatedAt: IsoDateTime;
}

export interface AuditLogRecord {
  id: number;
  campusId: UUID;
  actorAdminId: UUID | null;
  actorEmail: string | null;
  action: 'create' | 'update' | 'delete' | 'verify' | 'publish' | 'hide' | 'review' | 'invite_admin' | 'upload_photo' | 'delete_photo' | 'settings';
  entityType: string;
  entityId: string;
  beforeData: Record<string, unknown> | null;
  afterData: Record<string, unknown> | null;
  createdAt: IsoDateTime;
}

export interface CampusAnnouncementRecord {
  id: UUID;
  campusId: UUID;
  title: string;
  body: string;
  status: AnnouncementStatus;
  publishAt: IsoDateTime | null;
  expiresAt: IsoDateTime | null;
  createdByEmail: string | null;
  publishedByEmail: string | null;
  createdAt: IsoDateTime;
  updatedAt: IsoDateTime;
}
