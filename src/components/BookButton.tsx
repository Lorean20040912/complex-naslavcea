"use client";

import type { ReactNode } from "react";

export type OpenBooking = { unit?: string; /** Several rooms of one guesthouse at once. */ units?: string[]; /** Guesthouse slug: opens on its first room. */ property?: string; checkIn?: string; checkOut?: string; guests?: number; extras?: string[] };

export function openBooking(detail: OpenBooking = {}) {
  window.dispatchEvent(new CustomEvent<OpenBooking>("booking:open", { detail }));
}

export function BookButton({ children, className, ...detail }: OpenBooking & { children: ReactNode; className?: string }) {
  return (
    <button type="button" className={className} onClick={() => openBooking(detail)}>
      {children}
    </button>
  );
}
