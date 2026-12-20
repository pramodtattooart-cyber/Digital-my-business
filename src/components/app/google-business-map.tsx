'use client';

import React from 'react';
import { APIProvider, Map as GoogleMap, AdvancedMarker, Pin } from '@vis.gl/react-google-maps';
import { ExternalLink, MapPin, Navigation } from 'lucide-react';

interface GoogleBusinessMapProps {
  lat: number;
  lng: number;
  businessName: string;
  address?: string;
  googleMapsUri?: string;
  directionsUri?: string;
  className?: string;
  mapHeightClassName?: string;
  darkFooter?: boolean;
}

const MAPS_API_KEY = process.env.NEXT_PUBLIC_GOOGLE_MAPS_API_KEY || '';

export function GoogleBusinessMap({
  lat,
  lng,
  businessName,
  address,
  googleMapsUri,
  directionsUri,
  className,
  mapHeightClassName = 'h-64 sm:h-72',
  darkFooter = false,
}: GoogleBusinessMapProps) {
  const position = { lat, lng };
  const mapsHref =
    googleMapsUri || `https://www.google.com/maps/search/?api=1&query=${lat},${lng}`;
  const dirHref =
    directionsUri || `https://www.google.com/maps/dir/?api=1&destination=${lat},${lng}`;

  return (
    <div className={className}>
      <div
        className={`w-full ${mapHeightClassName} rounded-2xl overflow-hidden border-2 border-black/15 dark:border-white/15 shadow-2xl relative bg-slate-900`}
      >
        {MAPS_API_KEY ? (
          <APIProvider
            apiKey={MAPS_API_KEY}
            libraries={['marker']}
            language="en"
            region="IN"
          >
            <GoogleMap
              mapId="DEMO_MAP_ID"
              defaultCenter={position}
              center={position}
              defaultZoom={16}
              gestureHandling="cooperative"
              streetViewControl={false}
              mapTypeControl={false}
              fullscreenControl={true}
              internalUsageAttributionIds={['gmp_mcp_codeassist_v1_aistudio']}
              style={{ width: '100%', height: '100%' }}
            >
              <AdvancedMarker position={position} title={businessName}>
                <Pin background="#2563eb" borderColor="#1e3a8a" glyphColor="#ffffff" scale={1.25} />
              </AdvancedMarker>
            </GoogleMap>
          </APIProvider>
        ) : (
          <div className="w-full h-full flex flex-col items-center justify-center p-6 text-center text-gray-400 gap-2">
            <MapPin className="w-8 h-8 text-blue-500" />
            <p className="text-xs font-bold uppercase tracking-wider">
              {lat.toFixed(5)}, {lng.toFixed(5)}
            </p>
            {address && <p className="text-xs text-gray-500 max-w-sm">{address}</p>}
          </div>
        )}
      </div>

      <div className="mt-3.5 flex flex-wrap items-center justify-between gap-3">
        <div
          className={`flex items-center gap-2 text-xs font-semibold min-w-0 ${
            darkFooter ? 'text-gray-300' : 'text-gray-600 dark:text-gray-300'
          }`}
        >
          <MapPin className="w-4 h-4 text-red-500 shrink-0" />
          <span className="truncate">
            {lat.toFixed(5)}, {lng.toFixed(5)}
          </span>
        </div>
        <div className="flex items-center gap-2.5">
          <a
            href={mapsHref}
            target="_blank"
            rel="noopener noreferrer"
            className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-blue-600 hover:bg-blue-700 text-white text-[11px] font-black uppercase tracking-wider transition-colors shadow"
          >
            <ExternalLink className="w-3.5 h-3.5" /> Open in Maps
          </a>
          <a
            href={dirHref}
            target="_blank"
            rel="noopener noreferrer"
            className={`inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl text-[11px] font-black uppercase tracking-wider transition-colors ${
              darkFooter
                ? 'bg-white/15 hover:bg-white/25 text-white border border-white/15'
                : 'bg-black/10 dark:bg-white/10 hover:bg-black/20 dark:hover:bg-white/20 text-foreground'
            }`}
          >
            <Navigation className="w-3.5 h-3.5" /> Directions
          </a>
        </div>
      </div>
    </div>
  );
}
