export default function manifest() {
  return {
    name: 'MCQ Exam Portal',
    short_name: 'MCQ Exams',
    description: 'Timed English & Bengali multiple-choice exams',
    start_url: '/',
    display: 'standalone',
    background_color: '#f5f6f8',
    theme_color: '#2563eb',
    icons: [{ src: '/icon', sizes: '512x512', type: 'image/png' }],
  };
}
