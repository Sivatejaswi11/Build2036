import React, { useCallback, useEffect, useMemo, useState } from 'react';
import {
  AdvancedMarker,
  APIProvider,
  APILoadingStatus,
  InfoWindow,
  Map as GoogleMap,
  MapMouseEvent,
  Pin,
  useAdvancedMarkerRef,
  useApiLoadingStatus,
  useMap,
} from '@vis.gl/react-google-maps';
import { MapPin, Plus, Trash2 } from 'lucide-react';
import { SupportedLanguage, WorkspaceSummary } from '../types/aabe.ts';
import { useFirebaseAuth } from './FirebaseProvider.tsx';
import {
  deleteBusinessMapPin,
  FirestoreMapPin,
  saveBusinessMapPin,
  subscribeBusinessMapPins,
} from '../lib/firestoreSync.ts';

interface MapPointItem {
  id: string;
  title: string;
  pinType: 'hub' | 'supplier' | 'customer' | 'opportunity';
  cityLabel: string;
  lat: number;
  lng: number;
  note: string;
  isSampleDemo: boolean;
  firestorePinId?: string;
}

const PIN_STYLES: Record<
  MapPointItem['pinType'],
  { bg: string; border: string; glyph: string; label: string }
> = {
  hub: { bg: '#123524', border: '#0A2116', glyph: '#FAF8F3', label: 'Business Hub' },
  supplier: { bg: '#B8862D', border: '#875F1A', glyph: '#FAF8F3', label: 'Supplier' },
  customer: { bg: '#1F6E4A', border: '#12462E', glyph: '#FAF8F3', label: 'Customer Stop' },
  opportunity: { bg: '#7C2D12', border: '#431407', glyph: '#FAF8F3', label: 'Cluster Opportunity' },
};

// Clearly labeled sample demonstration coordinates for Chervish gift hamper studio & artisan partners
const SAMPLE_DEMO_POINTS: MapPointItem[] = [
  {
    id: 'demo_hub',
    title: 'Chervish Gift Studio (Sample Hub)',
    pinType: 'hub',
    cityLabel: 'Benz Circle / Jubilee Studio (Sample)',
    lat: 16.5062,
    lng: 80.648,
    note: 'Primary handmade customized gift hamper design & dispatch studio (sample).',
    isSampleDemo: true,
  },
  {
    id: 'demo_sup_1',
    title: 'Deccan Artisan Box Studio (Sample)',
    pinType: 'supplier',
    cityLabel: 'Industrial Print Corridor (Sample)',
    lat: 16.3067,
    lng: 80.4365,
    note: 'Rigid magnetic gift boxes & calligraphy tags · Avg ₹115/box · 1d delivery (sample).',
    isSampleDemo: true,
  },
  {
    id: 'demo_sup_2',
    title: 'Kalamkari Ribbon & Floral Guild (Sample)',
    pinType: 'supplier',
    cityLabel: 'Mangalagiri Craft Cluster (Sample)',
    lat: 16.4307,
    lng: 80.5681,
    note: 'Hand-dyed satin ribbons & pressed dried florals · 1d lead time (sample).',
    isSampleDemo: true,
  },
  {
    id: 'demo_cust_1',
    title: 'Ananya & Karthik Wedding Venue (Sample)',
    pinType: 'customer',
    cityLabel: 'Tenali / Guntur Highway (Sample)',
    lat: 16.2428,
    lng: 80.6401,
    note: '20 custom engagement trousseau gift hampers scheduled (sample).',
    isSampleDemo: true,
  },
  {
    id: 'demo_opp_1',
    title: 'Artisan Gift Packaging Bulk Pool (Sample)',
    pinType: 'opportunity',
    cityLabel: 'Tadepalli Logistics Junction (Sample)',
    lat: 16.4666,
    lng: 80.6062,
    note: '6-creator collective rigid box purchase pool (~14-18% sample saving).',
    isSampleDemo: true,
  },
];

function googleMapsPinUrl(lat: number, lng: number) {
  return `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(`${lat},${lng}`)}`;
}

function googleMapsDirectionsUrl(lat: number, lng: number) {
  return `https://www.google.com/maps/dir/?api=1&destination=${encodeURIComponent(`${lat},${lng}`)}`;
}

const SpatialNetworkFallback: React.FC<{
  points: MapPointItem[];
  selectedId: string;
  onSelect: (id: string) => void;
  reason: 'missing_key' | 'domain_or_load_error';
  canClickToPin: boolean;
  onCanvasClickPin?: (lat: number, lng: number) => void;
}> = ({ points, selectedId, onSelect, reason, canClickToPin, onCanvasClickPin }) => {
  const bounds = useMemo(() => {
    if (points.length === 0) {
      return { minLat: 16.2, maxLat: 16.6, minLng: 80.35, maxLng: 80.75 };
    }
    const lats = points.map((p) => p.lat);
    const lngs = points.map((p) => p.lng);
    const minLat = Math.min(...lats);
    const maxLat = Math.max(...lats);
    const minLng = Math.min(...lngs);
    const maxLng = Math.max(...lngs);
    const padLat = Math.max((maxLat - minLat) * 0.28, 0.08);
    const padLng = Math.max((maxLng - minLng) * 0.28, 0.1);
    return {
      minLat: minLat - padLat,
      maxLat: maxLat + padLat,
      minLng: minLng - padLng,
      maxLng: maxLng + padLng,
    };
  }, [points]);

  const toPercent = useCallback(
    (lat: number, lng: number) => {
      const x = ((lng - bounds.minLng) / (bounds.maxLng - bounds.minLng)) * 100;
      const y = ((bounds.maxLat - lat) / (bounds.maxLat - bounds.minLat)) * 100;
      return {
        x: Math.min(92, Math.max(8, x)),
        y: Math.min(86, Math.max(14, y)),
      };
    },
    [bounds]
  );

  const hubPoint = points.find((p) => p.pinType === 'hub') || points[0] || null;
  const selectedPoint = points.find((p) => p.id === selectedId) || points[0] || null;

  const handleSvgClick = (e: React.MouseEvent<SVGSVGElement>) => {
    if (!canClickToPin || !onCanvasClickPin) return;
    const rect = e.currentTarget.getBoundingClientRect();
    const rx = (e.clientX - rect.left) / rect.width;
    const ry = (e.clientY - rect.top) / rect.height;
    const lng = bounds.minLng + rx * (bounds.maxLng - bounds.minLng);
    const lat = bounds.maxLat - ry * (bounds.maxLat - bounds.minLat);
    onCanvasClickPin(Number(lat.toFixed(5)), Number(lng.toFixed(5)));
  };

  return (
    <div className="relative h-[420px] rounded-xl overflow-hidden border border-[#D4CEC1] bg-gradient-to-br from-[#F4F1E8] via-[#FAF8F3] to-[#EAE5D7]">
      {/* Top Status Banner */}
      <div className="absolute top-3 left-3 right-3 z-10 flex flex-wrap items-center justify-between gap-2 pointer-events-none">
        <div className="pointer-events-auto inline-flex items-center gap-2 px-3 py-1.5 rounded-lg bg-white/95 border border-[#D4CEC1] shadow-sm text-[11px] text-[#526058]">
          <MapPin className="w-3.5 h-3.5 text-[#E85D4A] shrink-0" />
          <span>
            {reason === 'missing_key'
              ? 'Interactive Pin Map · Add VITE_GOOGLE_MAPS_API_KEY in GitHub Secrets for live map tiles'
              : 'Interactive Pin Map · Live Google Maps tiles blocked for this domain; open any stop directly in Google Maps'}
          </span>
        </div>
        {selectedPoint && (
          <a
            href={googleMapsPinUrl(selectedPoint.lat, selectedPoint.lng)}
            target="_blank"
            rel="noopener noreferrer"
            className="pointer-events-auto inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-[#123524] text-white text-[11px] font-semibold hover:bg-[#1A4731] shadow-sm"
          >
            Open in Google Maps
          </a>
        )}
      </div>

      {/* Coordinate Schematic Grid & Route Lines */}
      <svg
        viewBox="0 0 100 100"
        preserveAspectRatio="none"
        onClick={handleSvgClick}
        className={`w-full h-full ${canClickToPin ? 'cursor-crosshair' : ''}`}
        aria-label="Interactive regional partner and delivery pin map"
      >
        <defs>
          <pattern id="aabe-map-grid" width="10" height="10" patternUnits="userSpaceOnUse">
            <path d="M 10 0 L 0 0 0 10" fill="none" stroke="#DCD5C5" strokeWidth="0.35" />
          </pattern>
        </defs>
        <rect width="100" height="100" fill="url(#aabe-map-grid)" />

        {hubPoint &&
          points
            .filter((p) => p.id !== hubPoint.id)
            .map((pt) => {
              const from = toPercent(hubPoint.lat, hubPoint.lng);
              const to = toPercent(pt.lat, pt.lng);
              const active = pt.id === selectedId;
              return (
                <line
                  key={`line_${pt.id}`}
                  x1={from.x}
                  y1={from.y}
                  x2={to.x}
                  y2={to.y}
                  stroke={active ? '#E85D4A' : '#9AA69E'}
                  strokeWidth={active ? '0.65' : '0.35'}
                  strokeDasharray="1.5 1.2"
                />
              );
            })}
      </svg>

      {/* Interactive Pin Markers */}
      {points.map((pt) => {
        const pos = toPercent(pt.lat, pt.lng);
        const palette = PIN_STYLES[pt.pinType];
        const active = pt.id === selectedId;
        return (
          <button
            key={pt.id}
            type="button"
            onClick={(e) => {
              e.stopPropagation();
              onSelect(pt.id);
            }}
            style={{
              left: `${pos.x}%`,
              top: `${pos.y}%`,
              transform: `translate(-50%, -100%) scale(${active ? 1.15 : 1})`,
            }}
            className="absolute z-10 flex flex-col items-center transition-transform cursor-pointer group"
            title={pt.title}
          >
            <span
              className="px-2 py-0.5 mb-1 rounded text-[10px] font-semibold whitespace-nowrap shadow-sm border"
              style={{
                backgroundColor: active ? '#123524' : 'rgba(255,255,255,0.95)',
                color: active ? '#FAF8F3' : '#18221D',
                borderColor: active ? '#123524' : '#D4CEC1',
              }}
            >
              {pt.title.replace(' (Sample)', '')}
            </span>
            <span
              className="w-5 h-5 rounded-full border-2 shadow-md flex items-center justify-center"
              style={{
                backgroundColor: active ? '#E85D4A' : palette.bg,
                borderColor: '#FFFFFF',
              }}
            >
              <span className="w-1.5 h-1.5 rounded-full bg-white" />
            </span>
          </button>
        );
      })}

      {/* Floating Selected Stop Card */}
      {selectedPoint && (
        <div className="absolute bottom-3 left-3 right-3 sm:right-auto sm:max-w-sm z-20 p-3.5 bg-white/95 backdrop-blur-sm border border-[#D4CEC1] rounded-xl shadow-md space-y-1.5">
          <div className="flex items-center justify-between gap-2 text-[10px] font-semibold uppercase tracking-wide text-[#526058]">
            <span>
              {PIN_STYLES[selectedPoint.pinType].label}
              {selectedPoint.isSampleDemo ? ' · Sample' : ''}
            </span>
            <span className="font-mono-num">
              {selectedPoint.lat.toFixed(4)}, {selectedPoint.lng.toFixed(4)}
            </span>
          </div>
          <h4 className="text-sm font-semibold text-[#123524] leading-snug">{selectedPoint.title}</h4>
          {selectedPoint.note && <p className="text-xs text-[#526058] leading-relaxed">{selectedPoint.note}</p>}
          <div className="flex flex-wrap items-center gap-3 pt-1 text-xs">
            <a
              href={googleMapsPinUrl(selectedPoint.lat, selectedPoint.lng)}
              target="_blank"
              rel="noopener noreferrer"
              className="font-semibold text-[#123524] hover:text-[#E85D4A] underline"
            >
              View on Google Maps
            </a>
            <a
              href={googleMapsDirectionsUrl(selectedPoint.lat, selectedPoint.lng)}
              target="_blank"
              rel="noopener noreferrer"
              className="font-semibold text-[#E85D4A] hover:underline"
            >
              Get Directions
            </a>
          </div>
        </div>
      )}
    </div>
  );
};

interface MarkerItemProps {
  point: MapPointItem;
  isSelected: boolean;
  onSelect: (id: string) => void;
  onDelete?: (firestorePinId: string) => void;
}

const InteractiveMapMarker: React.FC<MarkerItemProps> = ({
  point,
  isSelected,
  onSelect,
  onDelete,
}) => {
  const [markerRef, marker] = useAdvancedMarkerRef();
  const palette = PIN_STYLES[point.pinType];

  return (
    <>
      <AdvancedMarker
        ref={markerRef}
        position={{ lat: point.lat, lng: point.lng }}
        title={point.title}
        zIndex={isSelected ? 1000 : point.pinType === 'hub' ? 500 : 100}
        onClick={() => onSelect(point.id)}
      >
        <Pin
          background={palette.bg}
          borderColor={palette.border}
          glyphColor={palette.glyph}
          scale={isSelected ? 1.25 : 1}
        />
      </AdvancedMarker>

      {isSelected && marker && (
        <InfoWindow
          anchor={marker}
          maxWidth={280}
          onCloseClick={() => onSelect('')}
        >
          <div className="p-1 text-[#18221D] space-y-1.5">
            <p className="text-[11px] font-semibold uppercase tracking-wide text-[#526058]">
              {palette.label}
              {point.isSampleDemo ? ' · Sample' : ''}
            </p>
            <h4 className="text-sm font-semibold text-[#123524] leading-snug">{point.title}</h4>
            {point.cityLabel && <p className="text-xs text-[#526058]">{point.cityLabel}</p>}
            {point.note && <p className="text-xs text-[#18221D] leading-relaxed">{point.note}</p>}
            <div className="flex flex-wrap items-center gap-3 pt-1 text-[11px]">
              <a
                href={googleMapsPinUrl(point.lat, point.lng)}
                target="_blank"
                rel="noopener noreferrer"
                className="font-semibold text-[#123524] hover:underline"
              >
                Open in Google Maps
              </a>
              <a
                href={googleMapsDirectionsUrl(point.lat, point.lng)}
                target="_blank"
                rel="noopener noreferrer"
                className="font-semibold text-[#E85D4A] hover:underline"
              >
                Directions
              </a>
            </div>
            {point.firestorePinId && onDelete && (
              <button
                type="button"
                onClick={() => onDelete(point.firestorePinId!)}
                className="mt-1 inline-flex items-center gap-1 text-[11px] text-[#B91C1C] hover:underline cursor-pointer"
              >
                <Trash2 className="w-3 h-3" />
                Remove saved pin
              </button>
            )}
          </div>
        </InfoWindow>
      )}
    </>
  );
};

const MapFocusController: React.FC<{ target: { lat: number; lng: number } | null }> = ({ target }) => {
  const map = useMap();
  useEffect(() => {
    if (map && target) {
      map.panTo(target);
    }
  }, [map, target]);
  return null;
};

const MapsStatusMonitor: React.FC<{
  children: React.ReactNode;
  fallback: React.ReactNode;
}> = ({ children, fallback }) => {
  const status = useApiLoadingStatus();

  if (status === APILoadingStatus.FAILED || status === APILoadingStatus.AUTH_FAILURE) {
    return <>{fallback}</>;
  }

  return <>{children}</>;
};

interface BusinessNetworkMapProps {
  workspace: WorkspaceSummary;
  language: SupportedLanguage;
}

export const BusinessNetworkMap: React.FC<BusinessNetworkMapProps> = ({ workspace, language }) => {
  const apiKey = (import.meta.env.VITE_GOOGLE_MAPS_API_KEY as string | undefined) || '';
  const { firebaseUser, authReady } = useFirebaseAuth();

  const [savedPins, setSavedPins] = useState<FirestoreMapPin[]>([]);
  const [selectedId, setSelectedId] = useState<string>('demo_hub');
  const [draftCoord, setDraftCoord] = useState<{ lat: number; lng: number } | null>(null);
  const [draftTitle, setDraftTitle] = useState('');
  const [draftType, setDraftType] = useState<'hub' | 'supplier' | 'customer' | 'opportunity'>('supplier');
  const [draftCity, setDraftCity] = useState(workspace.business.location || '');
  const [draftNote, setDraftNote] = useState('');
  const [savingPin, setSavingPin] = useState(false);
  const [pinError, setPinError] = useState('');

  useEffect(() => {
    setSelectedId(workspace.business.isDemo ? 'demo_hub' : 'owner_default_center');
    setDraftCoord(null);
    setPinError('');
  }, [workspace.business.id, workspace.business.isDemo]);

  useEffect(() => {
    if (!authReady || !firebaseUser?.emailVerified || workspace.business.isDemo) {
      setSavedPins([]);
      return;
    }

    const unsub = subscribeBusinessMapPins(
      firebaseUser,
      workspace.business.id,
      (pins) => {
        setSavedPins(pins);
      },
      (err) => {
        setPinError(err.message);
      }
    );

    return () => unsub();
  }, [authReady, firebaseUser, workspace.business.id, workspace.business.isDemo]);

  const displayedPoints: MapPointItem[] = useMemo(() => {
    const firestoreItems: MapPointItem[] = savedPins.map((p) => ({
      id: p.pinId,
      title: p.title,
      pinType: p.pinType,
      cityLabel: p.cityLabel,
      lat: p.lat,
      lng: p.lng,
      note: p.note,
      isSampleDemo: false,
      firestorePinId: p.pinId,
    }));

    if (workspace.business.isDemo) {
      return [...SAMPLE_DEMO_POINTS, ...firestoreItems];
    }

    if (firestoreItems.length > 0) {
      return firestoreItems;
    }

    // Starter focal marker when owner hasn't pinned custom spots yet
    return [
      {
        id: 'owner_default_center',
        title: workspace.business.name,
        pinType: 'hub',
        cityLabel: workspace.business.location || 'India (Click anywhere on map to pin locations)',
        lat: 17.385,
        lng: 78.4867,
        note: 'Click any spot on the map to pin your shop, suppliers, or delivery stops.',
        isSampleDemo: false,
      },
    ];
  }, [savedPins, workspace.business.isDemo, workspace.business.location, workspace.business.name]);

  const selectedPoint = useMemo(
    () => displayedPoints.find((p) => p.id === selectedId) || null,
    [displayedPoints, selectedId]
  );

  const defaultCenter = useMemo(() => {
    if (workspace.business.isDemo) return { lat: 16.41, lng: 80.57 };
    if (savedPins.length > 0) return { lat: savedPins[0].lat, lng: savedPins[0].lng };
    return { lat: 17.385, lng: 78.4867 };
  }, [savedPins, workspace.business.isDemo]);

  const handleMapClick = useCallback(
    (ev: MapMouseEvent) => {
      const latLng = ev.detail.latLng;
      if (!latLng) return;
      if (!workspace.business.isDemo && firebaseUser?.emailVerified) {
        setDraftCoord({ lat: Number(latLng.lat.toFixed(5)), lng: Number(latLng.lng.toFixed(5)) });
        setPinError('');
      }
    },
    [firebaseUser, workspace.business.isDemo]
  );

  const handleFallbackCanvasPin = useCallback(
    (lat: number, lng: number) => {
      if (!workspace.business.isDemo && firebaseUser?.emailVerified) {
        setDraftCoord({ lat, lng });
        setPinError('');
      }
    },
    [firebaseUser, workspace.business.isDemo]
  );

  const handleSaveCustomPin = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!draftCoord || !firebaseUser || !draftTitle.trim()) return;
    setSavingPin(true);
    setPinError('');
    try {
      await saveBusinessMapPin(firebaseUser, workspace.business, {
        title: draftTitle.trim(),
        pinType: draftType,
        cityLabel: draftCity.trim() || workspace.business.location || 'Custom Location',
        lat: draftCoord.lat,
        lng: draftCoord.lng,
        note: draftNote.trim(),
      });
      setDraftCoord(null);
      setDraftTitle('');
      setDraftNote('');
    } catch (err: unknown) {
      setPinError(err instanceof Error ? err.message : 'Could not save pin.');
    } finally {
      setSavingPin(false);
    }
  };

  const handleDeletePin = async (pinId: string) => {
    if (!firebaseUser) return;
    try {
      await deleteBusinessMapPin(firebaseUser, workspace.business.id, pinId);
      setSelectedId('');
    } catch (err: unknown) {
      setPinError(err instanceof Error ? err.message : 'Could not delete pin.');
    }
  };

  return (
    <section className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-2">
          <MapPin className="w-5 h-5 text-[#123524]" />
          <div>
            <h2 className="font-display text-2xl font-semibold text-[#123524]">
              Local Suppliers, Delivery Stops & Cluster Map
            </h2>
            <p className="text-xs text-[#526058]">
              {workspace.business.isDemo
                ? 'Sample coordinates around Vijayawada & Guntur to illustrate your supply & delivery radius.'
                : firebaseUser?.emailVerified
                ? 'Click anywhere on the map to pin your shop, suppliers, or delivery routes to your cloud workspace.'
                : 'Sign in with Google to pin and sync your own supplier and customer locations.'}
            </p>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-3 text-xs text-[#526058]">
          {Object.entries(PIN_STYLES).map(([key, style]) => (
            <span key={key} className="inline-flex items-center gap-1.5">
              <span
                className="w-2.5 h-2.5 rounded-full inline-block"
                style={{ backgroundColor: style.bg }}
              />
              {style.label}
            </span>
          ))}
        </div>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-5">
        <div className="lg:col-span-2">
          {!apiKey ? (
            <SpatialNetworkFallback
              points={displayedPoints}
              selectedId={selectedId}
              onSelect={setSelectedId}
              reason="missing_key"
              canClickToPin={!workspace.business.isDemo && Boolean(firebaseUser?.emailVerified)}
              onCanvasClickPin={handleFallbackCanvasPin}
            />
          ) : (
            <APIProvider
              apiKey={apiKey}
              libraries={['marker']}
              language={language}
              region="IN"
            >
              <MapsStatusMonitor
                fallback={
                  <SpatialNetworkFallback
                    points={displayedPoints}
                    selectedId={selectedId}
                    onSelect={setSelectedId}
                    reason="domain_or_load_error"
                    canClickToPin={!workspace.business.isDemo && Boolean(firebaseUser?.emailVerified)}
                    onCanvasClickPin={handleFallbackCanvasPin}
                  />
                }
              >
                <div className="w-full h-[420px] rounded-xl overflow-hidden border border-[#E5E0D5]">
                  <GoogleMap
                    mapId="DEMO_MAP_ID"
                    defaultCenter={defaultCenter}
                    defaultZoom={workspace.business.isDemo ? 10 : 11}
                    gestureHandling="greedy"
                    internalUsageAttributionIds={['gmp_mcp_codeassist_v1_aistudio']}
                    onClick={handleMapClick}
                    style={{ width: '100%', height: '100%' }}
                  >
                    <MapFocusController
                      target={
                        selectedPoint
                          ? { lat: selectedPoint.lat, lng: selectedPoint.lng }
                          : null
                      }
                    />
                    {displayedPoints.map((pt) => (
                      <InteractiveMapMarker
                        key={pt.id}
                        point={pt}
                        isSelected={selectedId === pt.id}
                        onSelect={setSelectedId}
                        onDelete={pt.firestorePinId ? handleDeletePin : undefined}
                      />
                    ))}
                  </GoogleMap>
                </div>
              </MapsStatusMonitor>
            </APIProvider>
          )}
        </div>

        <div className="space-y-3">
          {draftCoord && !workspace.business.isDemo && firebaseUser?.emailVerified && (
            <form
              onSubmit={handleSaveCustomPin}
              className="p-4 bg-[#F3EFE6] border border-[#D4CEC1] rounded-xl space-y-2.5"
            >
              <div className="flex items-center justify-between">
                <span className="text-xs font-semibold text-[#123524] inline-flex items-center gap-1">
                  <Plus className="w-3.5 h-3.5" />
                  Save Pinned Location
                </span>
                <span className="font-mono-num text-[11px] text-[#526058]">
                  {draftCoord.lat}, {draftCoord.lng}
                </span>
              </div>
              <input
                type="text"
                required
                maxLength={100}
                value={draftTitle}
                onChange={(e) => setDraftTitle(e.target.value)}
                placeholder="Location name (e.g. Deccan Artisan Box Studio)"
                className="w-full px-3 py-1.5 bg-white border border-[#D4CEC1] rounded-lg text-xs"
              />
              <div className="grid grid-cols-2 gap-2">
                <select
                  value={draftType}
                  onChange={(e) =>
                    setDraftType(e.target.value as 'hub' | 'supplier' | 'customer' | 'opportunity')
                  }
                  className="px-2.5 py-1.5 bg-white border border-[#D4CEC1] rounded-lg text-xs"
                >
                  <option value="supplier">Supplier</option>
                  <option value="customer">Customer Stop</option>
                  <option value="hub">Business Hub</option>
                  <option value="opportunity">Cluster</option>
                </select>
                <input
                  type="text"
                  maxLength={120}
                  value={draftCity}
                  onChange={(e) => setDraftCity(e.target.value)}
                  placeholder="Area / City"
                  className="px-2.5 py-1.5 bg-white border border-[#D4CEC1] rounded-lg text-xs"
                />
              </div>
              <input
                type="text"
                maxLength={240}
                value={draftNote}
                onChange={(e) => setDraftNote(e.target.value)}
                placeholder="Note (delivery days, contact, terms)"
                className="w-full px-3 py-1.5 bg-white border border-[#D4CEC1] rounded-lg text-xs"
              />
              <div className="flex items-center gap-2 pt-1">
                <button
                  type="submit"
                  disabled={savingPin}
                  className="px-3 py-1.5 bg-[#123524] text-white text-xs font-semibold rounded-lg cursor-pointer disabled:opacity-60"
                >
                  {savingPin ? 'Saving...' : 'Save Pin'}
                </button>
                <button
                  type="button"
                  onClick={() => setDraftCoord(null)}
                  className="px-3 py-1.5 text-xs text-[#526058] hover:text-[#18221D] cursor-pointer"
                >
                  Cancel
                </button>
              </div>
            </form>
          )}

          {pinError && (
            <div className="p-3 bg-[#FEF2F2] border border-[#FECACA] rounded-lg text-xs text-[#B91C1C]">
              {pinError}
            </div>
          )}

          <div className="space-y-2 max-h-[420px] overflow-y-auto pr-1">
            {displayedPoints.map((pt) => {
              const active = selectedId === pt.id;
              const palette = PIN_STYLES[pt.pinType];
              return (
                <div
                  key={pt.id}
                  onClick={() => setSelectedId(pt.id)}
                  role="button"
                  tabIndex={0}
                  onKeyDown={(e) => {
                    if (e.key === 'Enter' || e.key === ' ') {
                      e.preventDefault();
                      setSelectedId(pt.id);
                    }
                  }}
                  className={`w-full text-left p-3.5 rounded-xl border transition-colors cursor-pointer ${
                    active
                      ? 'bg-[#F3EFE6] border-[#123524]'
                      : 'bg-white border-[#E5E0D5] hover:border-[#C7C0B0]'
                  }`}
                >
                  <div className="flex items-center justify-between gap-2 text-[11px] text-[#526058]">
                    <span className="inline-flex items-center gap-1.5 font-medium">
                      <span
                        className="w-2 h-2 rounded-full"
                        style={{ backgroundColor: palette.bg }}
                      />
                      {palette.label}
                    </span>
                    <span className="font-mono-num">
                      {pt.lat.toFixed(2)}, {pt.lng.toFixed(2)}
                    </span>
                  </div>
                  <p className="text-sm font-semibold text-[#123524] mt-1">{pt.title}</p>
                  <p className="text-xs text-[#526058] mt-0.5">{pt.cityLabel}</p>
                  <div className="mt-2 flex items-center gap-3 text-[11px]">
                    <a
                      href={googleMapsPinUrl(pt.lat, pt.lng)}
                      target="_blank"
                      rel="noopener noreferrer"
                      onClick={(e) => e.stopPropagation()}
                      className="font-medium text-[#123524] hover:text-[#E85D4A] underline"
                    >
                      Google Maps
                    </a>
                    <a
                      href={googleMapsDirectionsUrl(pt.lat, pt.lng)}
                      target="_blank"
                      rel="noopener noreferrer"
                      onClick={(e) => e.stopPropagation()}
                      className="font-medium text-[#E85D4A] hover:underline"
                    >
                      Directions
                    </a>
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      </div>
    </section>
  );
};
