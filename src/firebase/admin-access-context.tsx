'use client';

import React, { createContext, useContext, useMemo, type ReactNode } from 'react';

export interface AdminAccessState {
  isInsideAdminConsole: boolean;
  canReadAdminFirestore: boolean;
}

export const AdminAccessContext = createContext<AdminAccessState>({
  isInsideAdminConsole: false,
  canReadAdminFirestore: false,
});

export function AdminAccessProvider({
  canReadAdminFirestore,
  children,
}: {
  canReadAdminFirestore: boolean;
  children: ReactNode;
}) {
  const value = useMemo<AdminAccessState>(
    () => ({
      isInsideAdminConsole: true,
      canReadAdminFirestore,
    }),
    [canReadAdminFirestore]
  );

  return (
    <AdminAccessContext.Provider value={value}>
      {children}
    </AdminAccessContext.Provider>
  );
}

export function useAdminAccess(): AdminAccessState {
  return useContext(AdminAccessContext);
}
