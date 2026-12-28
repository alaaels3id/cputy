import React from 'react';

/** The content of a screen, at the width and spacing every screen shares. */
export const Page: React.FC<{ children: React.ReactNode }> = ({ children }) => (
  <div className="mx-auto flex w-full max-w-7xl flex-col gap-6 px-8 pt-1 pb-8">{children}</div>
);
