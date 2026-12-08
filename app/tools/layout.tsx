import type { ReactNode } from 'react';
import '@/components/tools/np-tools-editorial.css';

export default function ToolsLayout({ children }: { readonly children: ReactNode }) {
  return <div className="nptl">{children}</div>;
}
