import httpClient from '@/helpers/httpClient';

async function getAnalytics(path, signal, params) {
  const { data } = await httpClient.get(`/api/analytics/${path}`, { signal, params });
  if (!data?.success || !data.data) throw new Error('Unable to retrieve analytics.');
  return data.data;
}

export const getDashboardAnalytics = signal => getAnalytics('dashboard', signal);
export const getPropertyStatistics = signal => getAnalytics('properties', signal);
export const getUserStatistics = signal => getAnalytics('users', signal);
export const getRentalPerformance = (year, signal) => getAnalytics('rental-performance', signal, { year });
