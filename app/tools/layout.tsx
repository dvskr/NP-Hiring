import { ToolUsageBeacon } from '@/components/tools/ToolUsageBeacon';
import type { ReactNode } from 'react';
import '@/components/tools/np-tools-editorial.css';

export default function ToolsLayout({ children }: { readonly children: ReactNode }) {
  return <div className="nptl"><ToolUsageBeacon />
      {children}</div>;
}
