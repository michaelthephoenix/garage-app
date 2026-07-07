'use client';

import { useEffect } from 'react';
import { FamilyCanvas } from '@/components/canvas/FamilyCanvas';
import { LeftSidebar } from '@/components/sidebar/LeftSidebar';
import { DetailsPanel } from '@/components/details/DetailsPanel';
import { useFamily } from '@/lib/store';

export default function Home() {
  const { ready, data, setFocus, setSelected } = useFamily();

  // Support /?focus=<personId> deep links (e.g. "Open in tree" from a profile).
  useEffect(() => {
    if (!ready) return;
    const id = new URLSearchParams(window.location.search).get('focus');
    if (id && data.persons[id]) {
      setFocus(id);
      setSelected(id);
      window.history.replaceState(null, '', '/');
    }
  }, [ready]); // eslint-disable-line react-hooks/exhaustive-deps

  return (
    <div className="flex h-screen w-screen overflow-hidden">
      <LeftSidebar />
      <main className="relative min-w-0 flex-1">
        <FamilyCanvas />
      </main>
      <DetailsPanel />
    </div>
  );
}
