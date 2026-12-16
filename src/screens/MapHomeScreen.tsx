import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import CampusSatelliteMap, { type CampusSatelliteMapActions } from '../CampusSatelliteMap.web';
import { MOCK_PLACES } from '../data/mockPlaces';
import type { CampusPlace, MainTab, PlaceFilter } from '../types/place';
import { MapControls } from '../components/map/MapControls';
import { PlaceCard } from '../components/places/PlaceCard';
import { BottomNavigation } from '../components/ui/BottomNavigation';
import { BottomSheet } from '../components/ui/BottomSheet';
import { CategoryChip } from '../components/ui/CategoryChip';
import { Icon, type IconName } from '../components/ui/Icon';
import { IconButton } from '../components/ui/IconButton';
import { SearchBar } from '../components/ui/SearchBar';
import { PublicSubmissionPanel } from '../components/forms/PublicSubmissionPanel';
import { PlaceSuggestionPanel } from '../components/forms/PlaceSuggestionPanel';
import { getCampus, getCampusPlaces, getPlace, type ApiPlace, type MemberPlaceSubmission } from '../lib/arid-api';
import type { ThemePreference } from '../theme/tokens';

interface MapHomeScreenProps {
  className?: string;
  member?: PublicMemberAccount | null;
  onSignIn?: (returnToSuggestion?: boolean) => void;
  onSignOut?: () => void | Promise<void>;
}

type SheetMode = 'explore' | 'search' | 'details' | 'tab';
type MoreSection = 'menu' | 'settings' | 'feedback' | 'suggest-place' | 'my-submissions' | 'about';

export interface PublicMemberAccount { id: string; email: string; displayName: string | null }

const SAVED_PLACES_KEY = 'arid.saved-place-ids.v1';
const THEME_PREFERENCE_KEY = 'arid.theme-preference.v1';
const PREVIEW_PUBLIC_DIRECTORY_KEY = 'arid.preview.public-directory.v1';
const PUBLIC_MAP_PINS_VISIBLE_KEY = 'arid.public-map-pins-visible.v1';

interface PublicMapPin { id: string; name: string; latitude: number; longitude: number }
interface DirectoryCategory { value: string; label: string; icon?: IconName }

function readSavedPlaceIds(): string[] {
  try {
    const raw = window.localStorage.getItem(SAVED_PLACES_KEY);
    const value: unknown = raw ? JSON.parse(raw) : [];
    return Array.isArray(value)
      ? value.filter((id): id is string => typeof id === 'string')
      : [];
  } catch {
    return [];
  }
}

function readThemePreference(): ThemePreference {
  try {
    const value = window.localStorage.getItem(THEME_PREFERENCE_KEY);
    return value === 'light' || value === 'dark' || value === 'system' ? value : 'light';
  } catch {
    return 'system';
  }
}

const filters: { value: PlaceFilter; label: string; icon?: IconName }[] = [
  { value: 'all', label: 'All' },
  { value: 'building', label: 'Buildings', icon: 'building-2' },
  { value: 'office', label: 'Offices', icon: 'briefcase' },
  { value: 'facility', label: 'Facilities', icon: 'grid' },
  { value: 'department', label: 'Departments', icon: 'building' },
  { value: 'service', label: 'Services', icon: 'users' },
];

export function MapHomeScreen({ className = '', member = null, onSignIn, onSignOut }: MapHomeScreenProps) {
  const [mapActions, setMapActions] = useState<CampusSatelliteMapActions | null>(null);
  const [directoryPlaces, setDirectoryPlaces] = useState<CampusPlace[]>(MOCK_PLACES);
  const [mapPlacePins, setMapPlacePins] = useState<PublicMapPin[]>([]);
  const [showPublicPlacePins, setShowPublicPlacePins] = useState(() => {
    try { return window.localStorage.getItem(PUBLIC_MAP_PINS_VISIBLE_KEY) !== 'false'; }
    catch { return true; }
  });
  const [directoryCategories, setDirectoryCategories] = useState<DirectoryCategory[]>(filters);
  const [directoryLive, setDirectoryLive] = useState(false);
  const [directoryLocalPreview, setDirectoryLocalPreview] = useState(false);
  const [memberSubmissions, setMemberSubmissions] = useState<MemberPlaceSubmission[]>([]);
  const [suggestionPoint, setSuggestionPoint] = useState<{ longitude: number; latitude: number } | null>(null);
  const [pinPlacementActive, setPinPlacementActive] = useState(false);
  const adminTapRef = useRef<{ count: number; startedAt: number }>({ count: 0, startedAt: 0 });
  const selectedPlaceIdRef = useRef<string | null>(null);
  const [sheetMode, setSheetMode] = useState<SheetMode>('explore');
  const [activeTab, setActiveTab] = useState<MainTab>('map');
  const [filter, setFilter] = useState<PlaceFilter>('all');
  const [query, setQuery] = useState('');
  const [selectedPlace, setSelectedPlace] = useState<CampusPlace | null>(null);
  const [detailsReturnTab, setDetailsReturnTab] = useState<MainTab>('map');
  const [savedPlaceIds, setSavedPlaceIds] = useState<string[]>(readSavedPlaceIds);
  const [sheetExpanded, setSheetExpanded] = useState(false);
  const [moreSection, setMoreSection] = useState<MoreSection>('menu');
  const [themePreference, setThemePreference] = useState<ThemePreference>(readThemePreference);
  const [desktopSidebarOpen, setDesktopSidebarOpen] = useState(true);
  const [systemPrefersDark, setSystemPrefersDark] = useState(() => window.matchMedia?.('(prefers-color-scheme: dark)').matches ?? false);
  const resolvedTheme = themePreference === 'system' ? (systemPrefersDark ? 'dark' : 'light') : themePreference;

  useEffect(() => {
    let active = true;
    let timer: number | null = null;
    const loadDirectory = async () => {
      try {
        const [campusResponse, firstPage] = await Promise.all([getCampus(), getCampusPlaces({ limit: 50 })]);
        const allPlaces = [...firstPage.items];
        let offset = firstPage.page.offset + firstPage.items.length;
        let hasMore = firstPage.page.hasMore;
        // The public endpoint caps each page at 50. Fetch subsequent pages so
        // every published, verified place receives a marker, not just the first page.
        for (let page = 0; hasMore && page < 20; page += 1) {
          const next = await getCampusPlaces({ limit: 50, offset });
          allPlaces.push(...next.items);
          offset = next.page.offset + next.items.length;
          hasMore = next.page.hasMore;
        }
        if (!active) return;
        const mapped: CampusPlace[] = allPlaces.map((place) => ({
          id: place.id,
          name: place.name,
          category: (['building', 'office', 'facility', 'department', 'service'].includes(place.categoryKey) ? place.categoryKey : 'building') as CampusPlace['category'],
          categoryKey: place.categoryKey,
          categoryLabel: place.categoryLabel,
          subtitle: place.subtitle || place.shortDescription || place.categoryLabel,
          description: place.description || place.shortDescription || '',
          isMock: false,
        }));
        setDirectoryPlaces(mapped);
        setMapPlacePins(allPlaces.filter((place) => place.latitude !== null && place.longitude !== null).map((place) => ({
          id: place.id, name: place.name, latitude: place.latitude as number, longitude: place.longitude as number,
        })));
        const apiCategories = campusResponse.categories.map((category) => ({
          value: category.key,
          label: category.label,
          icon: (['building', 'building-2', 'briefcase', 'grid', 'users', 'graduation-cap', 'landmark', 'tag', 'pin'].includes(category.icon) ? category.icon : undefined) as IconName | undefined,
        }));
        setDirectoryCategories([{ value: 'all', label: 'All' }, ...apiCategories]);
        setDirectoryLive(true);
        setDirectoryLocalPreview(false);
      } catch {
        // Local administrator preview uses a shared, browser-only directory snapshot.
        // Production never trusts this store; its map data comes exclusively from the Worker API.
        try {
          const raw = window.localStorage.getItem(PREVIEW_PUBLIC_DIRECTORY_KEY);
          const snapshot = raw ? JSON.parse(raw) as { places?: Array<Record<string, unknown>>; categories?: Array<Record<string, unknown>> } : null;
          const categories = Array.isArray(snapshot?.categories) ? snapshot!.categories! : [];
          const publicPlaces = Array.isArray(snapshot?.places) ? snapshot!.places!.filter((place) =>
            place.status === 'Published' && place.verificationStatus === 'verified' &&
            typeof place.name === 'string' && typeof place.id === 'string' &&
            typeof place.lat === 'string' && typeof place.lng === 'string' &&
            place.lat.trim() !== '' && place.lng.trim() !== '' &&
            Number.isFinite(Number(place.lat)) && Number.isFinite(Number(place.lng)) &&
            categories.some((category) => category.key === place.categoryKey && category.visible !== false && category.isActive !== false),
          ) : [];
          if (publicPlaces.length || categories.length) {
            const mapped: CampusPlace[] = publicPlaces.map((place) => {
              const category = categories.find((item) => item.key === place.categoryKey);
              const categoryKey = String(place.categoryKey ?? 'building');
              const knownCategory = ['building', 'office', 'facility', 'department', 'service'].includes(categoryKey) ? categoryKey : 'building';
              return {
                id: String(place.id), name: String(place.name), category: knownCategory as CampusPlace['category'],
                categoryKey, categoryLabel: String(category?.name ?? categoryKey),
                subtitle: String(place.description ?? category?.name ?? ''), description: String(place.description ?? ''),
                isMock: false, isLocalPreview: true,
              };
            });
            setDirectoryPlaces(mapped);
            setMapPlacePins(publicPlaces.map((place) => ({ id: String(place.id), name: String(place.name), latitude: Number(place.lat), longitude: Number(place.lng) })));
            setDirectoryCategories([{ value: 'all', label: 'All' }, ...categories.filter((category) => category.visible !== false && category.isActive !== false).map((category) => ({ value: String(category.key), label: String(category.name) }))]);
            setDirectoryLocalPreview(true);
            setDirectoryLive(false);
          }
        } catch {
          // Keep the clearly-labelled sample directory if neither D1 nor local preview data is available.
        }
      }
    };
    void loadDirectory();
    const refresh = () => { void loadDirectory(); };
    const handleStorage = (event: StorageEvent) => {
      if (!event.key || event.key === PREVIEW_PUBLIC_DIRECTORY_KEY) refresh();
    };
    window.addEventListener('focus', refresh);
    window.addEventListener('storage', handleStorage);
    timer = window.setInterval(refresh, 10_000);
    return () => { active = false; window.removeEventListener('focus', refresh); window.removeEventListener('storage', handleStorage); if (timer !== null) window.clearInterval(timer); };
  }, []);

  useEffect(() => {
    const params = new URLSearchParams(window.location.search);
    if (params.get('openSuggestPlace') === '1') {
      setActiveTab('more'); setSheetMode('tab'); setMoreSection('suggest-place'); setSheetExpanded(true);
      params.delete('openSuggestPlace');
      const clean = new URL(window.location.href); clean.searchParams.delete('openSuggestPlace');
      window.history.replaceState({}, '', clean.toString());
    }
  }, []);

  useEffect(() => {
    try { window.localStorage.setItem(SAVED_PLACES_KEY, JSON.stringify(savedPlaceIds)); } catch { /* Storage may be unavailable in private browsing. */ }
  }, [savedPlaceIds]);

  useEffect(() => {
    try { window.localStorage.setItem(PUBLIC_MAP_PINS_VISIBLE_KEY, String(showPublicPlacePins)); }
    catch { /* Map pin visibility is a local display preference only. */ }
  }, [showPublicPlacePins]);

  useEffect(() => {
    try { window.localStorage.setItem(THEME_PREFERENCE_KEY, themePreference); } catch { /* Storage may be unavailable in private browsing. */ }
    document.documentElement.dataset.theme = resolvedTheme;
    document.documentElement.style.colorScheme = resolvedTheme;
  }, [themePreference, resolvedTheme]);

  useEffect(() => {
    const media = window.matchMedia?.('(prefers-color-scheme: dark)');
    if (!media) return;
    const update = () => setSystemPrefersDark(media.matches);
    update();
    media.addEventListener?.('change', update);
    return () => media.removeEventListener?.('change', update);
  }, []);

  const filteredPlaces = useMemo(() => directoryPlaces.filter((place) => {
    const matchesCategory = filter === 'all' || (place.categoryKey ?? place.category) === filter;
    const q = query.trim().toLocaleLowerCase();
    const matchesQuery = !q || `${place.name} ${place.subtitle} ${place.description}`.toLocaleLowerCase().includes(q);
    return matchesCategory && matchesQuery;
  }), [directoryPlaces, filter, query]);

  const handleHiddenAdminTap = () => {
    const now = Date.now();
    if (now - adminTapRef.current.startedAt > 2200) adminTapRef.current = { count: 0, startedAt: now };
    adminTapRef.current.count += 1;
    if (adminTapRef.current.count >= 5) {
      adminTapRef.current = { count: 0, startedAt: 0 };
      window.location.assign('/admin');
    }
  };

  const renderHeaderBrand = (placement: 'mobile' | 'desktop') => (
    <button
      type="button"
      className={`arid-header-brand arid-header-brand--${placement}`}
      onClick={handleHiddenAdminTap}
      aria-label="ARID campus map. Tap five times to open the administrator portal."
      title="ARID"
    >
      <img
        src="/brand/arid-header-logo.png"
        alt="ARID"
        onError={(event) => {
          event.currentTarget.style.display = 'none';
          event.currentTarget.parentElement?.classList.add('is-fallback');
        }}
      />
      <span className="arid-header-brand__fallback" aria-hidden="true">ARID</span>
      <span className="sr-only">Endayesus Campus</span>
    </button>
  );

  const renderAccountSetting = () => (
    <section className="arid-account-setting" aria-label="ARID account">
      <span className="arid-account-avatar"><Icon name={member ? 'users' : 'user'} size={23}/></span>
      <div className="arid-account-copy">
        <strong>{member ? (member.displayName || 'ARID member') : 'Browsing as a guest'}</strong>
        <small>{member ? member.email : 'Create an account to suggest places and follow reviews.'}</small>
      </div>
      {member ? (
        <div className="arid-account-actions">
          <button type="button" className="arid-account-action" onClick={() => setMoreSection('my-submissions')}>My submissions <Icon name="chevron-right" size={16}/></button>
          <button type="button" className="arid-account-signout" onClick={() => { void onSignOut?.(); }}>Sign out</button>
        </div>
      ) : (
        <button type="button" className="arid-account-signin" onClick={() => onSignIn?.(false)}>Sign in or create account <Icon name="arrow-up-right" size={16}/></button>
      )}
    </section>
  );

  const startPinPlacement = () => {
    setPinPlacementActive(true);
    setActiveTab('map'); setSheetMode('explore'); setSheetExpanded(false);
  };
  const cancelPinPlacement = () => setPinPlacementActive(false);
  const handleSuggestionMapClick = (longitude: number, latitude: number) => {
    setSuggestionPoint({ longitude, latitude });
    setPinPlacementActive(false);
    setActiveTab('more'); setSheetMode('tab'); setMoreSection('suggest-place'); setSheetExpanded(true);
  };
  const handleMemberSubmissions = useCallback((items: MemberPlaceSubmission[]) => setMemberSubmissions(items), []);

  const openSearch = (nextFilter: PlaceFilter = 'all') => {
    setFilter(nextFilter);
    setQuery('');
    setSheetMode('search');
    setSheetExpanded(true);
    setActiveTab('map');
  };

  const openPlace = (place: CampusPlace) => {
    setDetailsReturnTab(activeTab);
    selectedPlaceIdRef.current = place.id;
    setSelectedPlace(place);
    setSheetMode('details');
    setSheetExpanded(true);
    setActiveTab('map');
    if (!place.isMock && !place.isLocalPreview) {
      // Fetch the published public detail DTO so approved photos, hours,
      // entrances and verified metadata appear on the place card, not just its pin.
      void getPlace(place.id).then((details) => {
        if (selectedPlaceIdRef.current !== place.id) return;
        const openingHours = details.openingHours.map((item) => {
          const day = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'][item.weekday] ?? 'Day';
          return item.isClosed ? `${day}: Closed` : item.opensAt && item.closesAt ? `${day}: ${item.opensAt}–${item.closesAt}` : '';
        }).filter(Boolean).join(' · ');
        const photo = details.photos[0];
        const floors = details.floors.length ? details.floors.map((floor) => floor.floorName).filter(Boolean).join(', ') : '';
        const entrances = details.entrances.length ? `${details.entrances.length} public ${details.entrances.length === 1 ? 'entrance' : 'entrances'}` : '';
        setSelectedPlace((current) => current?.id === place.id ? {
          ...current,
          subtitle: details.place.subtitle || details.place.shortDescription || current.subtitle,
          description: details.place.description || details.place.shortDescription || current.description,
          imageUrl: photo?.url,
          imageAlt: photo?.altText || `${place.name} at Endayesus Campus`,
          openingHoursSummary: openingHours || undefined,
          floorsSummary: floors || (details.place.floorCount ? `${details.place.floorCount} floors` : undefined),
          entrancesSummary: entrances || undefined,
          contactEmail: details.place.contactEmail,
          contactPhone: details.place.contactPhone,
          websiteUrl: details.place.websiteUrl,
        } : current);
      }).catch(() => {
        // The published list entry remains usable even if extended details are unavailable.
      });
    }
  };

  const handleTabChange = (tab: MainTab) => {
    setActiveTab(tab);
    setMoreSection('menu');
    // Map is the unobstructed state: return the sheet to its compact,
    // chevron-controlled position instead of expanding it over the map.
    setSheetExpanded(tab !== 'map');
    if (tab === 'map') {
      setSheetMode('explore');
      setSelectedPlace(null);
      return;
    }
    setSheetMode('tab');
  };

  const openSettings = () => {
    setActiveTab('more');
    setSheetMode('tab');
    setMoreSection('settings');
    setSheetExpanded(true);
  };

  const toggleSaved = (place: CampusPlace) => {
    setSavedPlaceIds((current) => current.includes(place.id)
      ? current.filter((id) => id !== place.id)
      : [...current, place.id]);
  };

  const backToSearch = () => {
    setSheetMode('search');
    setActiveTab('map');
  };

  const backFromDetails = () => {
    if (detailsReturnTab === 'saved') {
      setActiveTab('saved');
      setSheetMode('tab');
      setSheetExpanded(true);
      return;
    }
    backToSearch();
  };

  const renderCategoryFilters = (openOnSelect = false) => (
    <div className="arid-category-row" role="group" aria-label="Filter places by category">
      {directoryCategories.map((item) => (
        <CategoryChip
          key={item.value}
          value={item.value}
          label={item.label}
          icon={item.icon}
          selected={filter === item.value}
          onClick={openOnSelect ? openSearch : setFilter}
        />
      ))}
    </div>
  );

  const renderExploreSheet = () => {
    const countFor = (category: PlaceFilter) => category === 'all'
      ? directoryPlaces.length
      : directoryPlaces.filter((place) => (place.categoryKey ?? place.category) === category).length;

    return (
      <BottomSheet
        className={`arid-sheet--explore${resolvedTheme === 'dark' ? ' arid-sheet--explore-dark' : ''}`}
        expanded={sheetExpanded}
        handleIcon={sheetExpanded ? 'chevron-down' : 'chevron-up'}
        onHandleClick={() => setSheetExpanded((current) => !current)}
        onDrag={(direction) => setSheetExpanded(direction === 'up')}
        label={sheetExpanded ? 'Collapse campus places' : 'Expand campus places'}
      >
        {sheetExpanded && (
          <div className="arid-explore-content">
            <div className="arid-explore-title-row">
              <div>
                <h2>Explore campus</h2>
                <p>{directoryPlaces.length} {directoryLive ? 'verified public places' : 'sample places in the directory'}</p>
              </div>
              <span className="arid-explore-count">Endayesus</span>
            </div>
            <div className="arid-map-place-carousel" aria-label="Campus places">
              {directoryPlaces.map((place, index) => (
                <button
                  key={place.id}
                  type="button"
                  className={`arid-map-place-card${index === 0 ? ' is-featured' : ''}`}
                  onClick={() => openPlace(place)}
                >
                  <span className="arid-map-place-card__number">{String(index + 1).padStart(2, '0')}</span>
                  <span className="arid-map-place-card__copy">
                    <strong>{place.name}</strong>
                    <small>{place.subtitle}{place.isMock ? ' · Sample listing' : ''}</small>
                  </span>
                </button>
              ))}
            </div>
            <div className="arid-explore-grid">
              <button type="button" className="arid-explore-tile arid-explore-tile--buildings" onClick={() => openSearch('building')}>
                <Icon name="building-2" size={23} />
                <span className="arid-explore-tile__count">{countFor('building')}</span>
                <strong>Buildings</strong>
                <small>Learning spaces</small>
              </button>
              <button type="button" className="arid-explore-tile arid-explore-tile--offices" onClick={() => openSearch('office')}>
                <Icon name="briefcase" size={22} />
                <strong>Offices</strong>
                <small>{countFor('office')} {directoryLive ? 'places' : 'sample places'}</small>
              </button>
              <button type="button" className="arid-explore-tile arid-explore-tile--facilities" onClick={() => openSearch('facility')}>
                <Icon name="grid" size={22} />
                <strong>Facilities</strong>
                <small>{countFor('facility')} {directoryLive ? 'places' : 'sample places'}</small>
              </button>
              <button type="button" className="arid-explore-tile arid-explore-tile--departments" onClick={() => openSearch('department')}>
                <Icon name="building" size={22} />
                <strong>Departments</strong>
                <small>{countFor('department')} {directoryLive ? 'places' : 'sample places'}</small>
              </button>
              <button type="button" className="arid-explore-tile arid-explore-tile--services" onClick={() => openSearch('service')}>
                <Icon name="users" size={22} />
                <strong>Services</strong>
                <small>{countFor('service')} {directoryLive ? 'places' : 'sample places'}</small>
              </button>
              <button type="button" className="arid-explore-tile arid-explore-tile--all" onClick={() => openSearch('all')}>
                <Icon name="map" size={22} />
                <strong>All places</strong>
                <small>{countFor('all')} in directory</small>
              </button>
            </div>
            <div className="arid-popular-heading"><h3>Campus places</h3><span>Browse directory</span></div>
            <div className="arid-popular-list">
              {directoryPlaces.map((place) => (
                <PlaceCard key={place.id} place={place} onClick={openPlace} />
              ))}
            </div>
            {!directoryLive && <p className="arid-mock-note">Directory entries are illustrative until the live verified campus directory is connected.</p>}
          </div>
        )}
      </BottomSheet>
    );
  };

  const renderSearchSheet = () => {
    const matches = filteredPlaces;
    const bestMatches = query.trim() ? matches : matches.slice(0, 2);
    const otherPlaces = query.trim() ? [] : matches.slice(2);
    const closeSearch = () => { setSheetMode('explore'); setSheetExpanded(false); };

    return (
      <BottomSheet
        className="arid-sheet--expanded arid-sheet--search"
        expanded
        onDrag={(direction) => { if (direction === 'down') closeSearch(); }}
        onHandleClick={closeSearch}
        label="Close place search"
      >
        <div className="arid-search-topline">
          <IconButton icon="arrow-left" label="Back to map" onClick={closeSearch} />
          <SearchBar value={query} onChange={setQuery} placeholder="Search buildings, offices" autoFocus />
          {query && <button type="button" className="arid-clear-search" onClick={() => setQuery('')}>Clear</button>}
        </div>
        {renderCategoryFilters()}
        <div className="arid-search-results" aria-live="polite">
          <p className="arid-result-eyebrow">{query.trim() ? 'BEST MATCH' : 'CAMPUS PLACES'}</p>
          {bestMatches.length > 0 ? bestMatches.map((place) => (
            <PlaceCard key={place.id} place={place} onClick={openPlace} />
          )) : (
            <div className="arid-empty-state">
              <Icon name="search" size={26} />
              <strong>No places found</strong>
              <span>Try a different building or category.</span>
            </div>
          )}
          {otherPlaces.length > 0 && (
            <>
              <p className="arid-result-eyebrow arid-result-eyebrow--secondary">MORE PLACES</p>
              {otherPlaces.map((place) => <PlaceCard key={place.id} place={place} onClick={openPlace} />)}
            </>
          )}
        </div>
        <p className="arid-search-footnote">Can't find it? The campus directory is still being verified.</p>
      </BottomSheet>
    );
  };

  const renderPlaceHero = (place: CampusPlace) => place.imageUrl ? (
    <img className="arid-place-hero" src={place.imageUrl} alt={place.imageAlt || place.name} />
  ) : (
    <div className="arid-place-hero arid-place-hero--placeholder" role="img" aria-label="Illustrative building image placeholder">
      <div className="arid-hero-sun" />
      <div className="arid-hero-tree arid-hero-tree--left" />
      <div className="arid-hero-tree arid-hero-tree--right" />
      <div className="arid-hero-building">
        <div className="arid-hero-roof" />
        <div className="arid-hero-windows"><i /><i /><i /><i /><i /><i /><i /><i /><i /></div>
        <div className="arid-hero-door" />
      </div>
      <span>Sample building image</span>
    </div>
  );

  const renderDetailsSheet = () => {
    if (!selectedPlace) return null;
    const isSaved = savedPlaceIds.includes(selectedPlace.id);
    const categoryLabel = selectedPlace.category === 'office' ? 'Campus office' : selectedPlace.category === 'facility' ? 'Campus facility' : selectedPlace.category === 'department' ? 'Academic department' : selectedPlace.category === 'service' ? 'Campus service' : 'Academic';
    return (
      <BottomSheet className="arid-sheet--expanded arid-sheet--details" expanded onDrag={(direction) => { if (direction === 'down') backFromDetails(); }} onHandleClick={backFromDetails} label="Back to previous place list">
        <div className="arid-detail-header">
          <IconButton icon="arrow-left" label="Back to previous place list" onClick={backFromDetails} />
          <div className="arid-detail-tags">
            <span>{categoryLabel}</span>
            {selectedPlace.isMock && <span className="arid-detail-unverified">Sample listing</span>}
          </div>
          <IconButton icon='heart' className={isSaved ? 'is-saved' : ''} label={isSaved ? 'Remove saved place' : 'Save place'} onClick={() => toggleSaved(selectedPlace)} />
        </div>
        <div className="arid-detail-content">
          <h3>{selectedPlace.name}</h3>
          <p className="arid-detail-subtitle">{selectedPlace.subtitle} · Endayesus Campus</p>
          <div className="arid-detail-info">
            <strong>About this place</strong>
            <p>{selectedPlace.description}</p>
            {selectedPlace.isMock && <span className="arid-detail-demo-label">This sample entry has not yet been verified by the campus.</span>}
          </div>
          {(selectedPlace.openingHoursSummary || selectedPlace.floorsSummary || selectedPlace.entrancesSummary || selectedPlace.contactEmail || selectedPlace.contactPhone || selectedPlace.websiteUrl) && <div className="arid-detail-info arid-detail-extra"><strong>Visitor information</strong>{selectedPlace.openingHoursSummary && <p><b>Hours:</b> {selectedPlace.openingHoursSummary}</p>}{selectedPlace.floorsSummary && <p><b>Floors:</b> {selectedPlace.floorsSummary}</p>}{selectedPlace.entrancesSummary && <p><b>Access:</b> {selectedPlace.entrancesSummary}</p>}{selectedPlace.contactEmail && <p><b>Email:</b> <a href={`mailto:${selectedPlace.contactEmail}`}>{selectedPlace.contactEmail}</a></p>}{selectedPlace.contactPhone && <p><b>Phone:</b> <a href={`tel:${selectedPlace.contactPhone}`}>{selectedPlace.contactPhone}</a></p>}{selectedPlace.websiteUrl && <p><a href={selectedPlace.websiteUrl} target="_blank" rel="noreferrer">Official website</a></p>}</div>}
          <button type="button" className="arid-primary-action" onClick={() => { setActiveTab('directions'); setSheetMode('tab'); }}>
            <Icon name="navigation" size={18} /> View directions
          </button>
        </div>
      </BottomSheet>
    );
  };

  const renderTabSheet = () => {
    if (activeTab === 'saved') {
      const savedPlaces = directoryPlaces.filter((place) => savedPlaceIds.includes(place.id));
      return (
        <BottomSheet className="arid-sheet--expanded arid-sheet--tab" expanded onDrag={(direction) => { if (direction === 'down') handleTabChange('map'); }} onHandleClick={() => handleTabChange('map')} label="Close saved places">
          <div className="arid-sheet-header"><div><h2>Saved places</h2><p>{savedPlaces.length} {savedPlaces.length === 1 ? 'place' : 'places'} saved on this device</p></div><IconButton icon="close" label="Close saved places" onClick={() => handleTabChange('map')} /></div>
          {savedPlaces.length ? (
            <div className="arid-place-list">
              {savedPlaces.map((place) => <PlaceCard key={place.id} place={place} onClick={openPlace} onRemove={toggleSaved} />)}
            </div>
          ) : (
            <div className="arid-empty-state">
              <Icon name="bookmark" size={28} />
              <strong>No saved places yet</strong>
              <span>Save a building or campus service to keep it handy here.</span>
              <button className="arid-text-action" type="button" onClick={() => openSearch()}>Explore campus places</button>
            </div>
          )}
        </BottomSheet>
      );
    }
    if (activeTab === 'directions') {
      return (
        <BottomSheet className="arid-sheet--expanded arid-sheet--tab arid-sheet--directions" expanded onDrag={(direction) => { if (direction === 'down') handleTabChange('map'); }} onHandleClick={() => handleTabChange('map')} label="Close directions">
          <div className="arid-sheet-header"><div><h2>Directions</h2><p>Choose a campus destination</p></div><IconButton icon="close" label="Close directions" onClick={() => handleTabChange('map')} /></div>
          {selectedPlace ? (
            <article className="arid-direction-card">
              <span className="arid-direction-card__icon"><Icon name="navigation" size={22}/></span>
              <div className="arid-direction-card__copy"><small>Selected destination</small><strong>{selectedPlace.name}</strong><p>Walking routes are being prepared from verified campus paths.</p></div>
              <button type="button" className="arid-direction-card__action" onClick={() => { setActiveTab('map'); setSheetMode('details'); }} aria-label={`View ${selectedPlace.name} details`}><Icon name="chevron-right" size={19}/></button>
            </article>
          ) : (
            <div className="arid-direction-empty">
              <span className="arid-direction-empty__icon"><Icon name="route" size={26}/></span>
              <div><strong>Where would you like to go?</strong><p>Select a verified campus place to prepare a route. Turn-by-turn directions will be added after campus paths are mapped.</p></div>
              <button type="button" className="arid-direction-find" onClick={() => openSearch()}>Choose destination <Icon name="arrow-right" size={17}/></button>
            </div>
          )}
          <p className="arid-direction-footnote">Route planning is not live navigation yet. Always follow campus signs and accessible paths.</p>
        </BottomSheet>
      );
    }

    return (
      <BottomSheet className={`arid-sheet--expanded arid-sheet--tab${['settings', 'feedback', 'my-submissions', 'about', 'suggest-place'].includes(moreSection) ? ' arid-sheet--settings' : ''}`} expanded onDrag={(direction) => { if (direction === 'down') handleTabChange('map'); }} onHandleClick={() => handleTabChange('map')} label="Close more panel">
        {moreSection === 'suggest-place' ? (
          <div className="arid-settings-content arid-feedback-mobile-content"><PlaceSuggestionPanel theme={resolvedTheme} selectedPoint={suggestionPoint} onChoosePin={startPinPlacement} onBack={() => setMoreSection('menu')} onSubmissionsUpdated={handleMemberSubmissions} checkSession={Boolean(member)} onSignIn={() => onSignIn?.(true)} /></div>
        ) : moreSection === 'my-submissions' ? (
          <div className="arid-settings-content arid-feedback-mobile-content"><PlaceSuggestionPanel theme={resolvedTheme} selectedPoint={null} onChoosePin={startPinPlacement} onBack={() => setMoreSection('settings')} onSubmissionsUpdated={handleMemberSubmissions} checkSession={Boolean(member)} onSignIn={() => onSignIn?.(false)} showSubmissionForm={false} /></div>
        ) : moreSection === 'feedback' ? (
          <div className="arid-settings-content arid-feedback-mobile-content">
            <PublicSubmissionPanel theme={resolvedTheme} onBack={() => setMoreSection('menu')} onSuggestPlace={() => { setMoreSection('suggest-place'); setActiveTab('more'); setSheetMode('tab'); setSheetExpanded(true); }} />
          </div>
        ) : moreSection === 'about' ? (
          <div className="arid-settings-content arid-about-content"><div className="arid-sheet-header"><div><h2>About ARID</h2><p>Endayesus Campus Guide</p></div><IconButton icon="close" label="Close about ARID" onClick={() => setMoreSection('menu')} /></div><div className="arid-about-card"><span className="arid-about-mark">ARID</span><h3>Find your way around campus.</h3><p>ARID helps students, staff and visitors discover buildings, offices, facilities and services across Mekelle University's Endayesus Campus.</p><small>Campus information is reviewed before it appears on the public map.</small></div></div>
        ) : moreSection === 'settings' ? (
          <>
            <div className="arid-sheet-header">
              <div className="arid-settings-heading">
                <IconButton icon="arrow-left" label="Back to More" onClick={() => setMoreSection('menu')} />
                <div><h2>Settings</h2><p>Personalize your ARID experience</p></div>
              </div>
              <IconButton icon="close" label="Close settings" onClick={() => handleTabChange('map')} />
            </div>
            <div className="arid-settings-content">
              {renderAccountSetting()}
              <section className="arid-appearance-setting" aria-labelledby="appearance-title">
                <div className="arid-appearance-setting__heading">
                  <span className="arid-settings-icon"><Icon name="monitor" size={20} /></span>
                  <span><strong id="appearance-title">Appearance</strong><small>Choose how ARID looks on this device</small></span>
                </div>
                <div className="arid-theme-options" role="group" aria-label="Color theme">
                  {([
                    { value: 'light', label: 'Light', icon: 'sun' },
                    { value: 'dark', label: 'Dark', icon: 'moon' },
                    { value: 'system', label: 'System', icon: 'monitor' },
                  ] as const).map((option) => (
                    <button key={option.value} type="button" className={themePreference === option.value ? 'is-selected' : ''} aria-pressed={themePreference === option.value} onClick={() => setThemePreference(option.value)}>
                      <Icon name={option.icon} size={22} /><span>{option.label}</span>
                      {themePreference === option.value && <Icon name="check" size={18} />}
                    </button>
                  ))}
                </div>
                <p className="arid-setting-note">System follows your device appearance. Your choice is saved on this device.</p>
              </section>
              <section className="arid-appearance-setting" aria-label="Brand colors">
                <div className="arid-appearance-setting__heading">
                  <span className="arid-settings-icon"><Icon name="palette" size={20} /></span>
                  <span><strong>ARID color identity</strong><small>Lime + Ink Black + Pale Sage</small></span>
                </div>
                <div className="arid-brand-swatches"><span /><span /><span /></div>
              </section>
            </div>
          </>
        ) : (
          <>
            <div className="arid-sheet-header"><div><h2>More</h2><p>ARID campus guide</p></div><IconButton icon="close" label="Close more panel" onClick={() => handleTabChange('map')} /></div>
            <div className="arid-settings-list">
              <button type="button" onClick={() => setMoreSection('settings')}><Icon name="settings" /><span><strong>Settings</strong><small>Account and app preferences</small></span><Icon name="chevron-right" /></button>
              {member && <button type="button" onClick={() => setMoreSection('my-submissions')}><Icon name="clipboard-list" /><span><strong>My submissions</strong><small>Track places you have suggested</small></span><Icon name="chevron-right" /></button>}
              <button type="button" onClick={() => setMoreSection('about')}><Icon name="info" /><span><strong>About ARID</strong><small>About this campus guide</small></span><Icon name="chevron-right" /></button>
              <button type="button" onClick={() => setMoreSection('feedback')}><Icon name="help" /><span><strong>Help & feedback</strong><small>Get help or report an information issue</small></span><Icon name="chevron-right" /></button>
              <button type="button" onClick={() => { setSuggestionPoint(null); setMoreSection('suggest-place'); }}><Icon name="pin" /><span><strong>Suggest a place</strong><small>Propose a campus location for review</small></span><Icon name="chevron-right" /></button>
            </div>
          </>
        )}
      </BottomSheet>
    );
  };

  const renderDesktopSidebarContent = () => {
    const savedPlaces = directoryPlaces.filter((place) => savedPlaceIds.includes(place.id));

    if (sheetMode === 'details' && selectedPlace) {
      const isSaved = savedPlaceIds.includes(selectedPlace.id);
      const categoryLabel = selectedPlace.category === 'office' ? 'Campus office' : selectedPlace.category === 'facility' ? 'Campus facility' : selectedPlace.category === 'department' ? 'Academic department' : selectedPlace.category === 'service' ? 'Campus service' : 'Campus building';
      return (
        <div className="arid-desktop-detail">
          <div className="arid-desktop-section-heading">
            <button type="button" className="arid-back-link" onClick={backFromDetails}><Icon name="chevron-left" size={19} /> Back to places</button>
            <h2>{selectedPlace.name}</h2>
            <p>{selectedPlace.subtitle}</p>
          </div>
          <span className="arid-place-type"><Icon name="building" size={18} />{categoryLabel}</span>
          {renderPlaceHero(selectedPlace)}
          <div className="arid-detail-info"><strong>Building information</strong><p>{selectedPlace.description}</p>{selectedPlace.isMock && <span className="arid-detail-demo-label">Sample information · awaiting campus verification</span>}</div>
          {(selectedPlace.openingHoursSummary || selectedPlace.floorsSummary || selectedPlace.entrancesSummary || selectedPlace.contactEmail || selectedPlace.contactPhone || selectedPlace.websiteUrl) && <div className="arid-detail-info arid-detail-extra"><strong>Visitor information</strong>{selectedPlace.openingHoursSummary && <p><b>Hours:</b> {selectedPlace.openingHoursSummary}</p>}{selectedPlace.floorsSummary && <p><b>Floors:</b> {selectedPlace.floorsSummary}</p>}{selectedPlace.entrancesSummary && <p><b>Access:</b> {selectedPlace.entrancesSummary}</p>}{selectedPlace.contactEmail && <p><b>Email:</b> <a href={`mailto:${selectedPlace.contactEmail}`}>{selectedPlace.contactEmail}</a></p>}{selectedPlace.contactPhone && <p><b>Phone:</b> <a href={`tel:${selectedPlace.contactPhone}`}>{selectedPlace.contactPhone}</a></p>}{selectedPlace.websiteUrl && <p><a href={selectedPlace.websiteUrl} target="_blank" rel="noreferrer">Official website</a></p>}</div>}
          <button type="button" className="arid-primary-action" onClick={() => handleTabChange('directions')}><Icon name="navigation" size={19} /> Get directions</button>
          <button type="button" className="arid-secondary-action" onClick={() => toggleSaved(selectedPlace)}><Icon name={isSaved ? 'bookmark-check' : 'bookmark'} size={19} />{isSaved ? 'Remove saved place' : 'Save place'}</button>
        </div>
      );
    }

    if (activeTab === 'saved') {
      return (
        <div className="arid-desktop-section">
          <div className="arid-desktop-section-heading"><h2>Saved places</h2><p>{savedPlaces.length} {savedPlaces.length === 1 ? 'place' : 'places'} saved on this device</p></div>
          {savedPlaces.length ? <div className="arid-place-list">{savedPlaces.map((place) => <PlaceCard key={place.id} place={place} onClick={openPlace} onRemove={toggleSaved} />)}</div> : <div className="arid-empty-state"><Icon name="bookmark" size={30}/><strong>No saved places yet</strong><span>Save a building or campus service to keep it handy here.</span><button className="arid-text-action" type="button" onClick={() => openSearch()}>Explore campus places</button></div>}
        </div>
      );
    }

    if (activeTab === 'directions') {
      return <div className="arid-desktop-section"><div className="arid-desktop-section-heading"><h2>Directions</h2><p>Choose a campus destination</p></div>{selectedPlace ? <article className="arid-direction-card"><span className="arid-direction-card__icon"><Icon name="navigation" size={22}/></span><div className="arid-direction-card__copy"><small>Selected destination</small><strong>{selectedPlace.name}</strong><p>Walking routes are being prepared from verified campus paths.</p></div><button type="button" className="arid-direction-card__action" onClick={() => { setActiveTab('map'); setSheetMode('details'); }} aria-label={`View ${selectedPlace.name} details`}><Icon name="chevron-right" size={19}/></button></article> : <div className="arid-direction-empty"><span className="arid-direction-empty__icon"><Icon name="route" size={26}/></span><div><strong>Where would you like to go?</strong><p>Select a verified campus place to prepare a route. Turn-by-turn directions will be added after campus paths are mapped.</p></div><button type="button" className="arid-direction-find" onClick={() => openSearch()}>Choose destination <Icon name="arrow-right" size={17}/></button></div>}<p className="arid-direction-footnote">Route planning is not live navigation yet.</p></div>;
    }

    if (activeTab === 'more') {
      return moreSection === 'suggest-place' ? (
        <div className="arid-desktop-section arid-desktop-section--feedback"><PlaceSuggestionPanel theme={resolvedTheme} selectedPoint={suggestionPoint} onChoosePin={startPinPlacement} onBack={() => handleTabChange('map')} onSubmissionsUpdated={handleMemberSubmissions} checkSession={Boolean(member)} onSignIn={() => onSignIn?.(true)}/></div>
      ) : moreSection === 'my-submissions' ? (
        <div className="arid-desktop-section arid-desktop-section--feedback"><PlaceSuggestionPanel theme={resolvedTheme} selectedPoint={null} onChoosePin={startPinPlacement} onBack={() => setMoreSection('settings')} onSubmissionsUpdated={handleMemberSubmissions} checkSession={Boolean(member)} onSignIn={() => onSignIn?.(false)} showSubmissionForm={false}/></div>
      ) : moreSection === 'about' ? (
        <div className="arid-desktop-section arid-desktop-section--settings"><div className="arid-desktop-section-heading"><button type="button" className="arid-back-link" onClick={() => setMoreSection('menu')}><Icon name="chevron-left" size={19}/> Back to More</button><h2>About ARID</h2><p>Endayesus Campus Guide</p></div><div className="arid-about-card"><span className="arid-about-mark">ARID</span><h3>Find your way around campus.</h3><p>ARID helps students, staff and visitors discover buildings, offices, facilities and services across Mekelle University's Endayesus Campus.</p><small>Campus information is reviewed before it appears on the public map.</small></div></div>
      ) : moreSection === 'feedback' ? (
        <div className="arid-desktop-section arid-desktop-section--feedback">
          <PublicSubmissionPanel compact theme={resolvedTheme} onBack={() => setMoreSection('menu')} onSuggestPlace={() => { setMoreSection('suggest-place'); setActiveTab('more'); setSheetMode('tab'); setSheetExpanded(true); }} />
        </div>
      ) : moreSection === 'settings' ? (
        <div className="arid-desktop-section arid-desktop-section--settings">
          <div className="arid-desktop-section-heading"><button type="button" className="arid-back-link" onClick={() => setMoreSection('menu')}><Icon name="chevron-left" size={19}/> Back to More</button><h2>Settings</h2><p>Personalize your ARID experience</p></div>
          {renderAccountSetting()}
          <section className="arid-appearance-setting"><div className="arid-appearance-setting__heading"><span className="arid-settings-icon"><Icon name="monitor" size={21}/></span><span><strong>Appearance</strong><small>Choose how ARID looks</small></span></div><div className="arid-theme-options" role="group" aria-label="Color theme">{([{ value: 'light', label: 'Light', icon: 'sun' }, { value: 'dark', label: 'Dark', icon: 'moon' }, { value: 'system', label: 'System', icon: 'monitor' }] as const).map((option) => <button key={option.value} type="button" className={themePreference === option.value ? 'is-selected' : ''} aria-pressed={themePreference === option.value} onClick={() => setThemePreference(option.value)}><Icon name={option.icon} size={22}/><span>{option.label}</span>{themePreference === option.value && <Icon name="check" size={17}/>}</button>)}</div><p className="arid-setting-note">System follows your device appearance. Your choice is saved on this device.</p></section>
          <section className="arid-appearance-setting"><div className="arid-appearance-setting__heading"><span className="arid-settings-icon"><Icon name="palette" size={21}/></span><span><strong>ARID color identity</strong><small>Lime + Ink Black + Pale Sage</small></span></div><div className="arid-brand-swatches"><span/><span/><span/></div></section>
        </div>
      ) : (
        <div className="arid-desktop-section"><div className="arid-desktop-section-heading"><h2>More</h2><p>ARID campus guide</p></div><div className="arid-settings-list"><button type="button" onClick={() => setMoreSection('settings')}><Icon name="settings"/><span><strong>Settings</strong><small>Account and app preferences</small></span><Icon name="chevron-right"/></button>{member && <button type="button" onClick={() => setMoreSection('my-submissions')}><Icon name="clipboard-list"/><span><strong>My submissions</strong><small>Track places you have suggested</small></span><Icon name="chevron-right"/></button>}<button type="button" onClick={() => setMoreSection('about')}><Icon name="info"/><span><strong>About ARID</strong><small>About this campus guide</small></span><Icon name="chevron-right"/></button><button type="button" onClick={() => setMoreSection('feedback')}><Icon name="help"/><span><strong>Help & feedback</strong><small>Get help or report an information issue</small></span><Icon name="chevron-right"/></button><button type="button" onClick={() => { setSuggestionPoint(null); setMoreSection('suggest-place'); }}><Icon name="pin"/><span><strong>Suggest a place</strong><small>Propose a campus location for review</small></span><Icon name="chevron-right"/></button></div></div>
      );
    }

    const sectionTitle = filter === 'building' ? 'Buildings' : filter === 'office' ? 'Offices' : filter === 'facility' ? 'Facilities' : filter === 'department' ? 'Departments' : filter === 'service' ? 'Services' : 'Campus places';
    return (
      <div className="arid-desktop-section arid-desktop-section--places">
        <div className="arid-desktop-section-heading arid-desktop-section-heading--list">
          <h3>{sectionTitle}</h3>
          <span>{filteredPlaces.length} places</span>
        </div>
        <div className="arid-place-list">
          {filteredPlaces.length ? filteredPlaces.map((place, index) => (
            <PlaceCard key={place.id} place={place} selected={index === 0} onClick={openPlace}/>
          )) : (
            <div className="arid-empty-state"><Icon name="search" size={30}/><strong>No places found</strong><span>Try another name or category.</span></div>
          )}
          {!directoryLive && <p className="arid-list-note">Sample directory · locations are awaiting campus verification</p>}
        </div>
      </div>
    );
  };

  const renderDesktopRail = () => (
    <nav className="arid-desktop-rail" aria-label="Main navigation">
      <div className="arid-desktop-rail__brand"><Icon name="pin" size={24} /></div>
      {([
        { id: 'map', label: 'Map', icon: 'pin' },
        { id: 'saved', label: 'Saved', icon: 'heart' },
        { id: 'directions', label: 'Routes', icon: 'navigation' },
        { id: 'more', label: 'More', icon: 'more' },
      ] as const).map((item) => (
        <button
          key={item.id}
          type="button"
          className={`arid-desktop-rail__item${activeTab === item.id ? ' is-active' : ''}`}
          aria-current={activeTab === item.id ? 'page' : undefined}
          onClick={() => handleTabChange(item.id)}
        >
          <Icon name={item.icon} size={21} />
          <span>{item.label}</span>
        </button>
      ))}
    </nav>
  );

  const renderDesktopSidebar = () => (
    <aside className={`arid-desktop-sidebar${desktopSidebarOpen ? '' : ' is-collapsed'}`} aria-label="Campus navigation" aria-hidden={!desktopSidebarOpen}>
      <div className="arid-desktop-sidebar__inner">
        <div className="arid-desktop-brand-row">
          {renderHeaderBrand('desktop')}
        </div>
        <SearchBar value={query} onChange={setQuery} onFocus={() => { setActiveTab('map'); setSheetMode('search'); }} placeholder="Search buildings, offices..." />
        {renderCategoryFilters()}
        <div className="arid-desktop-sidebar__content">{renderDesktopSidebarContent()}</div>
        <nav className="arid-desktop-nav" aria-label="Desktop navigation">
          {([{id:'map',label:'Map',icon:'pin'},{id:'saved',label:'Saved',icon:'heart'},{id:'directions',label:'Directions',icon:'navigation'},{id:'more',label:'More',icon:'more'}] as const).map((item) => <button type="button" key={item.id} className={activeTab === item.id ? 'is-active' : ''} aria-current={activeTab === item.id ? 'page' : undefined} onClick={() => handleTabChange(item.id)}><Icon name={item.icon} size={21}/><span>{item.label}</span></button>)}
        </nav>
      </div>
    </aside>
  );

  return (
    <main className={`arid-app-shell${sheetMode === 'explore' && sheetExpanded ? ' is-explore-expanded' : ''} ${className}`.trim()} data-theme={resolvedTheme}>
      {renderDesktopRail()}
      {renderDesktopSidebar()}
      <section className="arid-map-stage" aria-label="Campus map">
        <CampusSatelliteMap
          style={{ position: 'absolute', inset: 0 }}
          showControls={false}
          onActionsReady={setMapActions}
          placePins={showPublicPlacePins ? mapPlacePins : []}
          privatePlacePins={memberSubmissions.filter((item) => !item.published && item.latitude !== null && item.longitude !== null).map((item) => ({ id: item.id, name: item.placeName || 'My proposal', latitude: item.latitude as number, longitude: item.longitude as number }))}
          draftPin={suggestionPoint}
          mapClickEnabled={pinPlacementActive}
          onMapClick={handleSuggestionMapClick}
          onPlacePinClick={(id) => { const place = directoryPlaces.find((item) => item.id === id); if (place) openPlace(place); else if (memberSubmissions.some((item) => item.id === id)) { setActiveTab('more'); setSheetMode('tab'); setMoreSection('suggest-place'); setSheetExpanded(true); } }}
        />
        <div className="arid-map-top-scrim" aria-hidden="true" />
        <button type="button" className="arid-desktop-sidebar-toggle" onClick={() => setDesktopSidebarOpen((open) => !open)} aria-label={desktopSidebarOpen ? 'Hide navigation sidebar' : 'Show navigation sidebar'} aria-expanded={desktopSidebarOpen}>
          <Icon name={desktopSidebarOpen ? 'chevron-left' : 'chevron-right'} size={20}/>
        </button>
        <MapControls actions={mapActions} showPlacePins={showPublicPlacePins} onTogglePlacePins={() => setShowPublicPlacePins((visible) => !visible)} />
        {pinPlacementActive && <div className="arid-pin-placement-banner"><Icon name="map-pin" size={18}/><span>Tap the campus map to place your suggested pin.</span><button type="button" onClick={cancelPinPlacement}>Cancel</button></div>}
      </section>

      {sheetMode === 'explore' && (
        <header className={`arid-top-ui arid-top-ui--${resolvedTheme} arid-mobile-home-header`}>
          <div className="arid-mobile-home-header__top">
            {renderHeaderBrand('mobile')}
            <button
              type="button"
              className="arid-theme-toggle"
              aria-label={resolvedTheme === 'light' ? 'Switch to dark appearance' : 'Switch to light appearance'}
              onClick={() => setThemePreference(resolvedTheme === 'light' ? 'dark' : 'light')}
            ><Icon name={resolvedTheme === 'light' ? 'sun' : 'moon'} size={21} /></button>
          </div>
          <SearchBar value="" onChange={() => undefined} onFocus={() => openSearch()} readOnly placeholder="Search buildings, offices" />
        </header>
      )}

      {sheetMode === 'explore' && renderExploreSheet()}
      {sheetMode === 'search' && renderSearchSheet()}
      {sheetMode === 'details' && renderDetailsSheet()}
      {sheetMode === 'tab' && renderTabSheet()}
      <BottomNavigation activeTab={activeTab} onChange={handleTabChange} />
    </main>
  );
}
