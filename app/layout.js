import 'katex/dist/katex.min.css';
import './globals.css';

export const metadata = {
  title: 'MCQ Exam Portal',
  description: 'Timed multiple-choice exams',
};

export const viewport = {
  width: 'device-width',
  initialScale: 1,
};

export default function RootLayout({ children }) {
  return (
    <html lang="en" >
      <body>{children}</body>
    </html>
  );
}
