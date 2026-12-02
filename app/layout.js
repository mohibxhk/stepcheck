import './globals.css';

export const metadata = {
  title: 'StepCheck: find the first wrong step',
  description:
    'Photograph your worked math or physics solution. StepCheck finds the first step that went wrong and gives you hints, not the answer.',
};

export const viewport = { width: 'device-width', initialScale: 1, themeColor: '#efeeeb' };

export default function RootLayout({ children }) {
  return (
    <html lang="en">
      <body>{children}</body>
    </html>
  );
}
