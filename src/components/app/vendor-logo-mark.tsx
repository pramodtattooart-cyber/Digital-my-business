'use client';

import React, { useEffect, useState } from 'react';
import { cn } from '@/lib/utils';
import { BRAND_NAME, OFFICIAL_BRAND_LOGO, type VendorPresentation } from '@/lib/brand-logo';

interface VendorLogoMarkProps {
  brand: VendorPresentation;
  className?: string;
  imgClassName?: string;
  initialsClassName?: string;
}

/**
 * Renders the vendor's custom uploaded logo (or monogram initials when a vendor
 * profile exists without an uploaded logo). Only displays the platform logo on
 * starting / guest views before a vendor profile is created.
 */
export function VendorLogoMark({
  brand,
  className,
  imgClassName,
  initialsClassName,
}: VendorLogoMarkProps) {
  const [imgFailed, setImgFailed] = useState(false);

  useEffect(() => {
    setImgFailed(false);
  }, [brand.imageSrc]);

  if (brand.imageSrc && !imgFailed) {
    return (
      <img
        src={brand.imageSrc}
        alt={brand.showPlatformBrand ? BRAND_NAME : brand.name}
        onError={() => setImgFailed(true)}
        className={cn(
          'w-full h-full object-contain',
          brand.hasVendorProfile && !brand.imageSrc.startsWith('data:') && 'rounded-[inherit]',
          imgClassName
        )}
      />
    );
  }

  if (brand.hasVendorProfile) {
    return (
      <div
        aria-label={brand.name}
        className={cn(
          'w-full h-full rounded-[inherit] bg-gradient-to-br from-[#1D4ED8] via-[#7C3AED] to-[#EC4899] text-white flex items-center justify-center font-black uppercase tracking-tight select-none',
          initialsClassName,
          className
        )}
      >
        {brand.initials}
      </div>
    );
  }

  return (
    <img
      src={OFFICIAL_BRAND_LOGO}
      alt={BRAND_NAME}
      className={cn('w-full h-full object-contain', imgClassName)}
    />
  );
}
