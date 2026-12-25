import React from 'react';
import BibleScreen from './(tabs)/bible';

/** A chapter opened from another page. Outside the tabs, so Back returns to that page. */
export default function ChapterScreen() {
  return <BibleScreen standalone />;
}
