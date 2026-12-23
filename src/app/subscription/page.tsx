'use client';

import React from 'react';
import ProVersionPage from '@/components/app/pro-version-page';
import { useGlobalNavigation } from '@/context/global-navigation-provider';

export default function SubscriptionRoutePage() {
  const { goBack } = useGlobalNavigation();
  return <ProVersionPage standalone onBack={goBack} />;
}
