export function isLiveStudentAccountEnabled(): boolean {
  return (
    import.meta.env.VITE_PUBLIC_TEMPLATE_DATA_MODE !== 'prototype' ||
    import.meta.env.VITE_STUDENT_LIVE_AUTH === 'true'
  );
}
