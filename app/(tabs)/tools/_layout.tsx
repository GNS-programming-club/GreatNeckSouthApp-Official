import { Stack } from 'expo-router';
import React from 'react';

export { ScreenErrorBoundary as ErrorBoundary } from '@/components/ui/crash-screen';

export default function ToolsLayout() {
  return <Stack screenOptions={{ headerShown: false }} />;
}
