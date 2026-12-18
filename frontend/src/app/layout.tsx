import type { Metadata } from 'next';
import './globals.css';

export const metadata: Metadata = {
  title: '4ARKS Asset Tracking',
  description: '4ARKS Asset Tracking System starter workspace',
};

export default function RootLayout({ children }: Readonly<{ children: React.ReactNode }>) {
  return <html lang="en"><body>{children}</body></html>;
}
