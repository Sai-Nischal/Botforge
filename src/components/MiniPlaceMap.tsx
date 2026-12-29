import { useCallback, useEffect, useState } from 'react';
import {
  APIProvider,
  APILoadingStatus,
  AdvancedMarker,
  Map as GoogleMap,
  MapMouseEvent,
  Pin,
  useApiLoadingStatus,
  useMap,
  useMapsLibrary,
} from '@vis.gl/react-google-maps';
import { useAutocompleteSuggestions } from '../hooks/useAutocompleteSuggestions';

export interface FetchedPlaceDetails {
  placeId?: string;
  name: string;
  address: string;
  phone: string;
  website: string;
  openingTime: string;
  closingTime: string;
  category: string;
  summary: string;
  googleMapsUrl?: string;
  location: { lat: number; lng: number } | null;
}

interface MiniPlaceMapProps {
  onPlaceFetched: (details: FetchedPlaceDetails) => void;
}

const DEFAULT_CENTER = { lat: 12.9716, lng: 77.5946 };

const PLACE_FIELDS: string[] = [
  'id',
  'displayName',
  'formattedAddress',
  'location',
  'viewport',
  'internationalPhoneNumber',
  'nationalPhoneNumber',
  'regularOpeningHours',
  'types',
  'websiteURI',
  'googleMapsURI',
  'editorialSummary',
];

function pad2(n: number): string {
  return String(n).padStart(2, '0');
}

function mapPlaceTypesToCategory(types: string[] | null | undefined): string {
  const list = (types ?? []).map((t) => t.toLowerCase());
  if (
    list.some((t) =>
      ['dentist', 'doctor', 'hospital', 'health', 'pharmacy', 'medical_lab', 'physiotherapist'].includes(t)
    )
  ) {
    return 'Clinic & Dental';
  }
  if (
    list.some((t) =>
      ['restaurant', 'cafe', 'bakery', 'bar', 'meal_takeaway', 'meal_delivery', 'coffee_shop'].includes(t)
    )
  ) {
    return 'Restaurant / Cafe';
  }
  if (
    list.some((t) => ['beauty_salon', 'hair_care', 'spa', 'nail_salon', 'barber_shop'].includes(t))
  ) {
    return 'Salon & Spa';
  }
  if (list.some((t) => ['gym', 'fitness_center', 'yoga_studio'].includes(t))) {
    return 'Fitness & Yoga Studio';
  }
  return 'Local Retail & Services';
}

function extractOpenClose(
  hours: google.maps.places.OpeningHours | null | undefined
): { openingTime: string; closingTime: string } {
  const firstPeriod = hours?.periods?.[0];
  if (!firstPeriod?.open) {
    return { openingTime: '', closingTime: '' };
  }
  const openHour = firstPeriod.open.hour;
  const openMin = firstPeriod.open.minute;
  const openingTime = `${pad2(openHour)}:${pad2(openMin)}`;
  if (!firstPeriod.close) {
    return { openingTime, closingTime: '' };
  }
  const closeHour = firstPeriod.close.hour;
  const closeMin = firstPeriod.close.minute;
  return {
    openingTime,
    closingTime: `${pad2(closeHour)}:${pad2(closeMin)}`,
  };
}

function isQuotaError(err: unknown): boolean {
  const text = err instanceof Error ? err.message : String(err);
  return (
    text.includes('429') ||
    text.includes('RESOURCE_EXHAUSTED') ||
    text.includes('OVER_QUERY_LIMIT') ||
    text.includes('QuotaExceeded')
  );
}

function MapViewportController({
  position,
  viewport,
}: {
  position: { lat: number; lng: number } | null;
  viewport: google.maps.LatLngBounds | null;
}) {
  const map = useMap();

  useEffect(() => {
    if (!map) return;
    if (viewport) {
      map.fitBounds(viewport, 32);
    } else if (position) {
      map.panTo(position);
      map.setZoom(16);
    }
  }, [map, position, viewport]);

  return null;
}

function MiniPlaceMapInner({ onPlaceFetched }: MiniPlaceMapProps) {
  const placesLib = useMapsLibrary('places');
  const loadingStatus = useApiLoadingStatus();

  const [query, setQuery] = useState('');
  const [dropdownOpen, setDropdownOpen] = useState(false);
  const [fetchingPlace, setFetchingPlace] = useState(false);
  const [fetchError, setFetchError] = useState<string | null>(null);
  const [selectedPosition, setSelectedPosition] = useState<{ lat: number; lng: number } | null>(
    null
  );
  const [selectedViewport, setSelectedViewport] = useState<google.maps.LatLngBounds | null>(null);
  const [selectedLabel, setSelectedLabel] = useState<string | null>(null);
  const [selectedMapsUrl, setSelectedMapsUrl] = useState<string | null>(null);

  const { suggestions, isLoading, error: acError, retry, resetSession } =
    useAutocompleteSuggestions(query, 'IN', 'en');

  const applyFetchedPlace = useCallback(
    (place: google.maps.places.Place) => {
      const { openingTime, closingTime } = extractOpenClose(place.regularOpeningHours);
      const loc = place.location
        ? { lat: place.location.lat(), lng: place.location.lng() }
        : null;
      const details: FetchedPlaceDetails = {
        placeId: place.id ?? undefined,
        name: place.displayName ?? '',
        address: place.formattedAddress ?? '',
        phone: place.nationalPhoneNumber || place.internationalPhoneNumber || '',
        website: place.websiteURI ?? '',
        openingTime,
        closingTime,
        category: mapPlaceTypesToCategory(place.types),
        summary: place.editorialSummary ?? '',
        googleMapsUrl: place.googleMapsURI ?? undefined,
        location: loc,
      };

      setSelectedPosition(loc);
      setSelectedViewport(place.viewport ?? null);
      setSelectedLabel(details.name || details.address || null);
      setSelectedMapsUrl(details.googleMapsUrl ?? null);
      onPlaceFetched(details);
    },
    [onPlaceFetched]
  );

  const handleSelectSuggestion = useCallback(
    async (suggestion: google.maps.places.AutocompleteSuggestion) => {
      const prediction = suggestion.placePrediction;
      if (!prediction || !placesLib) return;

      setDropdownOpen(false);
      setFetchingPlace(true);
      setFetchError(null);

      try {
        const place = prediction.toPlace();
        await place.fetchFields({ fields: PLACE_FIELDS });
        setQuery(place.displayName || prediction.text.text || '');
        applyFetchedPlace(place);
        resetSession();
      } catch (err: unknown) {
        if (isQuotaError(err)) {
          window.dispatchEvent(new CustomEvent('gmp-quota-exceeded'));
        }
        setFetchError('Could not load details for that place. Please try another search.');
        console.error('Place fetchFields failed:', err);
      } finally {
        setFetchingPlace(false);
      }
    },
    [placesLib, applyFetchedPlace, resetSession]
  );

  const handleMapClick = useCallback(
    async (ev: MapMouseEvent) => {
      const placeId = ev.detail.placeId;
      if (!placeId || !placesLib) return;
      ev.stop();
      setFetchingPlace(true);
      setFetchError(null);
      setDropdownOpen(false);

      try {
        const place = new placesLib.Place({ id: placeId });
        await place.fetchFields({ fields: PLACE_FIELDS });
        setQuery(place.displayName ?? '');
        applyFetchedPlace(place);
      } catch (err: unknown) {
        if (isQuotaError(err)) {
          window.dispatchEvent(new CustomEvent('gmp-quota-exceeded'));
        }
        setFetchError('Could not load details for the selected map pin.');
        console.error('Map POI fetchFields failed:', err);
      } finally {
        setFetchingPlace(false);
      }
    },
    [placesLib, applyFetchedPlace]
  );

  const handleClearPin = () => {
    setQuery('');
    setSelectedPosition(null);
    setSelectedViewport(null);
    setSelectedLabel(null);
    setSelectedMapsUrl(null);
    setFetchError(null);
    setDropdownOpen(false);
    resetSession();
  };

  const mapUnavailable =
    loadingStatus === APILoadingStatus.FAILED || loadingStatus === APILoadingStatus.AUTH_FAILURE;

  return (
    <section className="rounded-xl border-2 border-outline-variant bg-surface-container-lowest p-4 sm:p-5 shadow-[3px_3px_0px_#0078BF] flex flex-col gap-3.5">
      <div className="flex flex-col gap-1">
        <label htmlFor="gmp-business-search" className="text-label-md text-on-surface">
          Search on Google Maps to auto-fill details (optional)
        </label>
        <p className="text-body-sm text-on-surface-variant">
          Search your business below or click a place directly on the mini map.
        </p>
      </div>

      {/* Live Places API (New) Autocomplete Search */}
      <div className="relative">
        <div className="relative flex items-center">
          <span
            aria-hidden="true"
            className="material-symbols-outlined text-[18px] text-secondary absolute left-3.5 pointer-events-none"
          >
            search
          </span>
          <input
            id="gmp-business-search"
            type="text"
            value={query}
            onChange={(e) => {
              setQuery(e.target.value);
              setDropdownOpen(true);
              setFetchError(null);
            }}
            onFocus={() => setDropdownOpen(true)}
            placeholder="Search business name & city on Google Maps..."
            autoComplete="off"
            className="w-full rounded border-2 border-outline-variant bg-surface pl-10 pr-20 py-2.5 text-body-md text-on-surface placeholder:text-on-surface-variant/60"
          />
          {(fetchingPlace || isLoading) && (
            <span
              aria-label="Searching places"
              className="material-symbols-outlined text-[18px] text-primary animate-spin absolute right-3.5"
            >
              progress_activity
            </span>
          )}
          {!fetchingPlace && !isLoading && query && (
            <button
              type="button"
              onClick={handleClearPin}
              aria-label="Clear selected place"
              className="absolute right-2.5 px-2 py-0.5 text-label-sm text-on-surface-variant hover:text-primary"
            >
              Clear
            </button>
          )}
        </div>

        {dropdownOpen && suggestions.length > 0 && (
          <ul
            role="listbox"
            aria-label="Google Maps place suggestions"
            className="absolute left-0 right-0 top-[calc(100%+4px)] z-30 max-h-60 overflow-y-auto rounded-md border-2 border-outline-variant bg-surface-container-lowest shadow-[4px_4px_0px_#1C1C5E] divide-y divide-outline-variant/25"
          >
            {suggestions.map((suggestion) => {
              const pred = suggestion.placePrediction;
              if (!pred) return null;
              const mainText = pred.mainText?.text || pred.text.text;
              const secondaryText = pred.secondaryText?.text || '';
              return (
                <li key={pred.placeId || pred.text.text} role="option">
                  <button
                    type="button"
                    onClick={() => {
                      void handleSelectSuggestion(suggestion);
                    }}
                    className="w-full text-left px-3.5 py-2.5 hover:bg-secondary-container/60 flex items-start gap-2.5 transition-colors"
                  >
                    <span
                      aria-hidden="true"
                      className="material-symbols-outlined text-[18px] text-primary shrink-0 mt-0.5"
                    >
                      location_on
                    </span>
                    <span className="flex flex-col min-w-0">
                      <span className="text-body-md font-medium text-on-surface truncate">
                        {mainText}
                      </span>
                      {secondaryText && (
                        <span className="text-body-sm text-on-surface-variant truncate">
                          {secondaryText}
                        </span>
                      )}
                    </span>
                  </button>
                </li>
              );
            })}
          </ul>
        )}
      </div>

      {(acError || fetchError) && (
        <div
          role="alert"
          className="rounded border-2 border-error bg-error-container px-3 py-2 text-body-sm text-on-error-container flex items-center justify-between gap-2"
        >
          <span>{fetchError || 'Place suggestions could not load. Please retry or fill the form below.'}</span>
          {acError && (
            <button
              type="button"
              onClick={retry}
              className="underline font-semibold whitespace-nowrap hover:text-primary"
            >
              Retry
            </button>
          )}
        </div>
      )}

      {/* Mini Interactive Google Map */}
      <div className="w-full h-[240px] sm:h-[260px] rounded-lg border-2 border-outline-variant overflow-hidden bg-surface-container-low relative">
        {mapUnavailable ? (
          <div className="w-full h-full flex flex-col items-center justify-center gap-2 px-4 text-center text-body-sm text-on-surface-variant">
            <span className="material-symbols-outlined text-[28px] text-secondary" aria-hidden="true">
              map
            </span>
            <span>
              Google Map could not load right now. You can still enter your business details manually below.
            </span>
          </div>
        ) : (
          <GoogleMap
            defaultCenter={DEFAULT_CENTER}
            defaultZoom={11}
            mapId="DEMO_MAP_ID"
            gestureHandling="cooperative"
            streetViewControl={false}
            mapTypeControl={false}
            fullscreenControl={false}
            clickableIcons={true}
            onClick={handleMapClick}
            internalUsageAttributionIds={['gmp_mcp_codeassist_v1_aistudio']}
            style={{ width: '100%', height: '100%' }}
          >
            <MapViewportController position={selectedPosition} viewport={selectedViewport} />
            {selectedPosition && (
              <AdvancedMarker position={selectedPosition} title={selectedLabel || 'Selected business'}>
                <Pin background="#C8266B" borderColor="#1C1C5E" glyphColor="#FFFFFF" />
              </AdvancedMarker>
            )}
          </GoogleMap>
        )}
      </div>

      {selectedLabel && (
        <div className="flex flex-wrap items-center justify-between gap-2 rounded border border-outline-variant bg-tertiary-container/60 px-3 py-2 text-body-sm text-on-tertiary-container">
          <div className="flex items-center gap-2 min-w-0">
            <span className="material-symbols-outlined text-[18px] text-success shrink-0" aria-hidden="true">
              check_circle
            </span>
            <span className="truncate">
              Auto-filled from <strong className="font-semibold">{selectedLabel}</strong>
            </span>
          </div>
          {selectedMapsUrl && (
            <a
              href={selectedMapsUrl}
              target="_blank"
              rel="noopener noreferrer"
              className="text-label-sm text-primary underline whitespace-nowrap shrink-0"
            >
              View on Google Maps
            </a>
          )}
        </div>
      )}
    </section>
  );
}

export function MiniPlaceMap({ onPlaceFetched }: MiniPlaceMapProps) {
  const apiKey = import.meta.env.VITE_GOOGLE_MAPS_API_KEY as string | undefined;

  if (!apiKey || apiKey === 'MY_GOOGLE_MAPS_API_KEY') {
    return (
      <section className="rounded-xl border-2 border-outline-variant bg-surface-container-lowest p-4 sm:p-5 shadow-[3px_3px_0px_#0078BF] flex items-center gap-3 text-body-sm text-on-surface-variant">
        <span className="material-symbols-outlined text-[24px] text-secondary shrink-0" aria-hidden="true">
          map
        </span>
        <span>
          Configure <code className="font-mono text-on-surface">VITE_GOOGLE_MAPS_API_KEY</code> to enable the live mini Google Map auto-fill. You can fill in your business details manually below.
        </span>
      </section>
    );
  }

  return (
    <APIProvider
      apiKey={apiKey}
      language="en"
      region="IN"
      libraries={['places', 'marker']}
    >
      <MiniPlaceMapInner onPlaceFetched={onPlaceFetched} />
    </APIProvider>
  );
}
