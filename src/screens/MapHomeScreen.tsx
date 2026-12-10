import React, { useEffect, useMemo, useState } from 'react';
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
import type { ThemePreference } from '../theme/tokens';

interface MapHomeScreenProps {
  className?: string;
}

type SheetMode = 'explore' | 'search' | 'details' | 'tab';
type MoreSection = 'menu' | 'settings' | 'feedback';

const SAVED_PLACES_KEY = 'arid.saved-place-ids.v1';
const THEME_PREFERENCE_KEY = 'arid.theme-preference.v1';

function readSavedPlaceIds(): string[] {
  try {
    const raw = window.localStorage.getItem(SAVED_PLACES_KEY);
    const value: unknown = raw ? JSON.parse(raw) : [];
    return Array.isArray(value)
      ? value.filter((id): id is string => typeof id === 'string' && MOCK_PLACES.some((place) => place.id === id))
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

export function MapHomeScreen({ className = '' }: MapHomeScreenProps) {
  const [mapActions, setMapActions] = useState<CampusSatelliteMapActions | null>(null);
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
    try { window.localStorage.setItem(SAVED_PLACES_KEY, JSON.stringify(savedPlaceIds)); } catch { /* Storage may be unavailable in private browsing. */ }
  }, [savedPlaceIds]);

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

  const filteredPlaces = useMemo(() => MOCK_PLACES.filter((place) => {
    const matchesCategory = filter === 'all' || place.category === filter;
    const q = query.trim().toLocaleLowerCase();
    const matchesQuery = !q || `${place.name} ${place.subtitle} ${place.description}`.toLocaleLowerCase().includes(q);
    return matchesCategory && matchesQuery;
  }), [filter, query]);

  const openSearch = (nextFilter: PlaceFilter = 'all') => {
    setFilter(nextFilter);
    setQuery('');
    setSheetMode('search');
    setSheetExpanded(true);
    setActiveTab('map');
  };

  const openPlace = (place: CampusPlace) => {
    setDetailsReturnTab(activeTab);
    setSelectedPlace(place);
    setSheetMode('details');
    setSheetExpanded(true);
    setActiveTab('map');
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
      {filters.map((item) => (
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
      ? MOCK_PLACES.length
      : MOCK_PLACES.filter((place) => place.category === category).length;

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
                <p>{MOCK_PLACES.length} sample places in the directory</p>
              </div>
              <span className="arid-explore-count">Endayesus</span>
            </div>
            <div className="arid-map-place-carousel" aria-label="Campus places">
              {MOCK_PLACES.map((place, index) => (
                <button
                  key={place.id}
                  type="button"
                  className={`arid-map-place-card${index === 0 ? ' is-featured' : ''}`}
                  onClick={() => openPlace(place)}
                >
                  <span className="arid-map-place-card__number">{String(index + 1).padStart(2, '0')}</span>
                  <span className="arid-map-place-card__copy">
                    <strong>{place.name}</strong>
                    <small>{place.subtitle} · Sample listing</small>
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
                <small>{countFor('office')} sample places</small>
              </button>
              <button type="button" className="arid-explore-tile arid-explore-tile--facilities" onClick={() => openSearch('facility')}>
                <Icon name="grid" size={22} />
                <strong>Facilities</strong>
                <small>{countFor('facility')} sample places</small>
              </button>
              <button type="button" className="arid-explore-tile arid-explore-tile--departments" onClick={() => openSearch('department')}>
                <Icon name="building" size={22} />
                <strong>Departments</strong>
                <small>{countFor('department')} sample places</small>
              </button>
              <button type="button" className="arid-explore-tile arid-explore-tile--services" onClick={() => openSearch('service')}>
                <Icon name="users" size={22} />
                <strong>Services</strong>
                <small>{countFor('service')} sample places</small>
              </button>
              <button type="button" className="arid-explore-tile arid-explore-tile--all" onClick={() => openSearch('all')}>
                <Icon name="map" size={22} />
                <strong>All places</strong>
                <small>{countFor('all')} in directory</small>
              </button>
            </div>
            <div className="arid-popular-heading"><h3>Campus places</h3><span>Browse directory</span></div>
            <div className="arid-popular-list">
              {MOCK_PLACES.map((place) => (
                <PlaceCard key={place.id} place={place} onClick={openPlace} />
              ))}
            </div>
            <p className="arid-mock-note">Directory entries are illustrative until verified campus data is added.</p>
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
    <img className="arid-place-hero" src={place.imageUrl} alt={`${place.name}`} />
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
            <span className="arid-detail-unverified">Sample listing</span>
          </div>
          <IconButton icon='heart' className={isSaved ? 'is-saved' : ''} label={isSaved ? 'Remove saved place' : 'Save place'} onClick={() => toggleSaved(selectedPlace)} />
        </div>
        <div className="arid-detail-content">
          <h3>{selectedPlace.name}</h3>
          <p className="arid-detail-subtitle">{selectedPlace.subtitle} · Endayesus Campus</p>
          <div className="arid-detail-info">
            <strong>About this place</strong>
            <p>{selectedPlace.description}</p>
            <span className="arid-detail-demo-label">This sample entry has not yet been verified by the campus.</span>
          </div>
          <button type="button" className="arid-primary-action" onClick={() => { setActiveTab('directions'); setSheetMode('tab'); }}>
            <Icon name="navigation" size={18} /> View directions
          </button>
        </div>
      </BottomSheet>
    );
  };

  const renderTabSheet = () => {
    if (activeTab === 'saved') {
      const savedPlaces = MOCK_PLACES.filter((place) => savedPlaceIds.includes(place.id));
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
        <BottomSheet className={`arid-sheet--expanded arid-sheet--tab arid-sheet--directions${selectedPlace ? ' has-destination' : ''}`} expanded onDrag={(direction) => { if (direction === 'down') handleTabChange('map'); }} onHandleClick={() => handleTabChange('map')} label="Close directions">
          {selectedPlace ? (
            <div className="arid-walk-preview">
              <div className="arid-walk-map">
                <div className="arid-walk-turn-banner"><span className="arid-walk-turn-icon"><Icon name="navigation" size={22} /></span><span><strong>Route preview</strong><small>Illustrative path · not live navigation</small></span></div>
                <svg className="arid-walk-route" viewBox="0 0 360 270" preserveAspectRatio="none" aria-hidden="true"><path d="M48 224 C78 180 134 191 171 145 S240 116 290 48" fill="none" stroke="currentColor" strokeWidth="5" strokeLinecap="round" strokeDasharray="1 13"/><circle cx="48" cy="224" r="8" fill="var(--surface)" stroke="var(--text)" strokeWidth="3"/><circle cx="290" cy="48" r="18" fill="var(--lime)"/><circle cx="290" cy="48" r="5" fill="var(--ink)"/></svg>
              </div>
              <div className="arid-walk-card">
                <small>Walking preview to</small>
                <h2>{selectedPlace.name}</h2>
                <p>Walking time, distance, and turn-by-turn steps will appear when verified campus paths are available.</p>
                <div className="arid-walk-actions"><button type="button" className="arid-walk-secondary" onClick={() => { setActiveTab('map'); setSheetMode('details'); }}>Place details</button><button type="button" className="arid-walk-primary" onClick={() => { setSelectedPlace(null); handleTabChange('map'); }}>End preview</button></div>
              </div>
            </div>
          ) : (
            <>
              <div className="arid-sheet-header"><div><h2>Directions</h2><p>Plan a walk around campus</p></div><IconButton icon="close" label="Close directions" onClick={() => handleTabChange('map')} /></div>
              <div className="arid-empty-state"><Icon name="navigation" size={28} /><strong>Choose a destination</strong><span>Search for a place first. Walking routes will be added after verified paths are collected.</span><button className="arid-text-action" type="button" onClick={() => openSearch()}>Find a place</button></div>
            </>
          )}
        </BottomSheet>
      );
    }

    return (
      <BottomSheet className={`arid-sheet--expanded arid-sheet--tab${moreSection === 'settings' || moreSection === 'feedback' ? ' arid-sheet--settings' : ''}`} expanded onDrag={(direction) => { if (direction === 'down') handleTabChange('map'); }} onHandleClick={() => handleTabChange('map')} label="Close more panel">
        {moreSection === 'feedback' ? (
          <div className="arid-settings-content arid-feedback-mobile-content">
            <PublicSubmissionPanel theme={resolvedTheme} onBack={() => setMoreSection('menu')} />
          </div>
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
              <button type="button" onClick={() => setMoreSection('settings')}><Icon name="settings" /><span><strong>Settings</strong><small>Theme and app preferences</small></span><Icon name="chevron-right" /></button>
              <button type="button"><Icon name="info" /><span><strong>About ARID</strong><small>About this campus guide</small></span><Icon name="chevron-right" /></button>
              <button type="button" onClick={() => setMoreSection('feedback')}><Icon name="help" /><span><strong>Help & feedback</strong><small>Suggest a correction or report a problem</small></span><Icon name="chevron-right" /></button>
            </div>
          </>
        )}
      </BottomSheet>
    );
  };

  const renderDesktopSidebarContent = () => {
    const savedPlaces = MOCK_PLACES.filter((place) => savedPlaceIds.includes(place.id));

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
          <div className="arid-detail-info"><strong>Building information</strong><p>{selectedPlace.description}</p><span className="arid-detail-demo-label">Sample information · awaiting campus verification</span></div>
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
      return <div className="arid-desktop-section"><div className="arid-desktop-section-heading"><h2>Directions</h2><p>Plan a walk around campus</p></div><div className="arid-empty-state"><Icon name="navigation" size={30}/><strong>Choose a destination</strong><span>Walking routes will be added after verified campus paths are collected.</span><button className="arid-text-action" type="button" onClick={() => openSearch()}>Find a place</button></div></div>;
    }

    if (activeTab === 'more') {
      return moreSection === 'feedback' ? (
        <div className="arid-desktop-section arid-desktop-section--feedback">
          <PublicSubmissionPanel compact theme={resolvedTheme} onBack={() => setMoreSection('menu')} />
        </div>
      ) : moreSection === 'settings' ? (
        <div className="arid-desktop-section arid-desktop-section--settings">
          <div className="arid-desktop-section-heading"><button type="button" className="arid-back-link" onClick={() => setMoreSection('menu')}><Icon name="chevron-left" size={19}/> Back to More</button><h2>Settings</h2><p>Personalize your ARID experience</p></div>
          <section className="arid-appearance-setting"><div className="arid-appearance-setting__heading"><span className="arid-settings-icon"><Icon name="monitor" size={21}/></span><span><strong>Appearance</strong><small>Choose how ARID looks</small></span></div><div className="arid-theme-options" role="group" aria-label="Color theme">{([{ value: 'light', label: 'Light', icon: 'sun' }, { value: 'dark', label: 'Dark', icon: 'moon' }, { value: 'system', label: 'System', icon: 'monitor' }] as const).map((option) => <button key={option.value} type="button" className={themePreference === option.value ? 'is-selected' : ''} aria-pressed={themePreference === option.value} onClick={() => setThemePreference(option.value)}><Icon name={option.icon} size={22}/><span>{option.label}</span>{themePreference === option.value && <Icon name="check" size={17}/>}</button>)}</div><p className="arid-setting-note">System follows your device appearance. Your choice is saved on this device.</p></section>
          <section className="arid-appearance-setting"><div className="arid-appearance-setting__heading"><span className="arid-settings-icon"><Icon name="palette" size={21}/></span><span><strong>ARID color identity</strong><small>Lime + Ink Black + Pale Sage</small></span></div><div className="arid-brand-swatches"><span/><span/><span/></div></section>
        </div>
      ) : (
        <div className="arid-desktop-section"><div className="arid-desktop-section-heading"><h2>More</h2><p>ARID campus guide</p></div><div className="arid-settings-list"><button type="button" onClick={() => setMoreSection('settings')}><Icon name="settings"/><span><strong>Settings</strong><small>Theme and app preferences</small></span><Icon name="chevron-right"/></button><button type="button"><Icon name="info"/><span><strong>About ARID</strong><small>About this campus guide</small></span><Icon name="chevron-right"/></button><button type="button" onClick={() => setMoreSection('feedback')}><Icon name="help"/><span><strong>Help & feedback</strong><small>Suggest a correction or report a problem</small></span><Icon name="chevron-right"/></button></div></div>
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
          <p className="arid-list-note">Sample directory · locations are awaiting campus verification</p>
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
          <div className="arid-brand arid-brand--desktop"><span className="arid-brand__mark"><Icon name="pin" size={32}/></span><span className="arid-brand__text"><strong>ARID</strong><small>Endayesus Campus</small></span></div>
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
        />
        <div className="arid-map-top-scrim" aria-hidden="true" />
        <button type="button" className="arid-desktop-sidebar-toggle" onClick={() => setDesktopSidebarOpen((open) => !open)} aria-label={desktopSidebarOpen ? 'Hide navigation sidebar' : 'Show navigation sidebar'} aria-expanded={desktopSidebarOpen}>
          <Icon name={desktopSidebarOpen ? 'chevron-left' : 'chevron-right'} size={20}/>
        </button>
        <MapControls actions={mapActions} />
      </section>

      {sheetMode === 'explore' && (
        <header className={`arid-top-ui arid-top-ui--${resolvedTheme} arid-mobile-home-header`}>
          <div className="arid-mobile-home-header__top">
            <div className="arid-campus-pill"><Icon name="pin" size={18} /><span>Endayesus Campus</span></div>
            <button
              type="button"
              className="arid-theme-toggle"
              aria-label={resolvedTheme === 'light' ? 'Switch to dark appearance' : 'Switch to light appearance'}
              onClick={() => setThemePreference(resolvedTheme === 'light' ? 'dark' : 'light')}
            ><Icon name={resolvedTheme === 'light' ? 'sun' : 'moon'} size={21} /></button>
          </div>
          <h1>Where to,<br />today?</h1>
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
