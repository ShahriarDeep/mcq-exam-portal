export default function manifest() {
  return {
    name: 'MCQ Exam Portal',
    short_name: 'MCQ Exams',
    description: 'Timed English & Bengali multiple-choice exams',
    start_url: '/',
    display: 'standalone',
    background_color: '#f8f7f4',
    theme_color: '#1b4d3e',
    icons: [{ src: '/icon', sizes: '512x512', type: 'image/png' }],
  };
}
