import '@fontsource-variable/inter';
import '@fontsource-variable/plus-jakarta-sans';
import '@fontsource-variable/fraunces';
import '@fontsource-variable/fraunces/wght-italic.css';
import '@fontsource-variable/lexend';
import '@fontsource-variable/jetbrains-mono';
import '@fontsource/hind-siliguri/400.css';
import '@fontsource/hind-siliguri/500.css';
import '@fontsource/hind-siliguri/600.css';
import '@fontsource/hind-siliguri/700.css';
import 'katex/dist/katex.min.css';
import './globals.css';
import { NumberingProvider } from '@/components/NumberingProvider';
import Effects from '@/components/Effects';

export const metadata = {
  title: 'MCQ Exam Portal',
  description: 'Timed multiple-choice exams',
};

export const viewport = {
  width: 'device-width',
  initialScale: 1,
  themeColor: [
    { media: '(prefers-color-scheme: light)', color: '#f5f6fb' },
    { media: '(prefers-color-scheme: dark)', color: '#0b0f1f' },
  ],
};

// Runs before first paint: uses the saved theme, or the device setting.
const themeScript = `try{var t=localStorage.getItem('theme');if(!t){t=matchMedia('(prefers-color-scheme: dark)').matches?'dark':'light'}document.documentElement.dataset.theme=t;var z=localStorage.getItem('zoom');if(z)document.documentElement.style.setProperty('--zoom',z)}catch(e){}`;

export default function RootLayout({ children }) {
  return (
    <html lang="en" suppressHydrationWarning>
      <head>
        <script dangerouslySetInnerHTML={{ __html: themeScript }} />
      </head>
      <body>
        <NumberingProvider>{children}</NumberingProvider>
        <Effects />
      </body>
    </html>
  );
}
