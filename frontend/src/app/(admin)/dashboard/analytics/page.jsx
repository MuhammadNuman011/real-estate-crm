import { useEffect, useRef, useState } from 'react';
import PageBreadcrumb from '@/components/layout/PageBreadcrumb';
import PageMetaData from '@/components/PageTitle';
import { getDashboardAnalytics, getPropertyStatistics, getRentalPerformance, getUserStatistics } from '@/helpers/analytics';
import LoadError from './components/LoadError';
import RentalPerformance from './components/RentalPerformance';
import Stats from './components/Stats';

const propertyCards = [
  { key: 'totalProperties', title: 'Total Properties', icon: 'solar:buildings-2-bold-duotone', color: 'primary' },
  { key: 'activeProperties', title: 'Active Properties', icon: 'solar:check-circle-bold-duotone', color: 'success', mobileWidth: 6 },
  { key: 'inactiveProperties', title: 'Inactive Properties', icon: 'solar:pause-circle-bold-duotone', color: 'secondary', mobileWidth: 6 },
  { key: 'rentedProperties', title: 'Rented Properties', icon: 'solar:key-bold-duotone', color: 'purple', mobileWidth: 6 },
  { key: 'availableProperties', title: 'Available Properties', icon: 'solar:home-smile-bold-duotone', color: 'info', mobileWidth: 6 }
];

const userCards = [
  { key: 'totalTenants', title: 'Total Tenants', icon: 'solar:users-group-rounded-bold-duotone', color: 'primary' },
  { key: 'totalOwners', title: 'Total Owners', icon: 'solar:user-id-bold-duotone', color: 'purple' },
  { key: 'totalBrokers', title: 'Total Brokers', icon: 'solar:case-round-bold-duotone', color: 'success' }
];

export default function Analytics() {
  // Undefined is loading; null is a failed request, including partial dashboard failures.
  const [dashboard, setDashboard] = useState();
  const [year, setYear] = useState(() => new Date().getUTCFullYear());
  const [attempt, setAttempt] = useState(0);
  const requests = useRef();

  useEffect(() => {
    const controller = new AbortController();
    requests.current = controller;
    setDashboard(undefined);
    getDashboardAnalytics(controller.signal).then(data => {
      if (controller.signal.aborted) return;
      if (data.rentalPerformance) setYear(data.rentalPerformance.year);
      setDashboard(data);
    }).catch(() => {
      if (!controller.signal.aborted) setDashboard(null);
    });
    return () => controller.abort();
  }, [attempt]);

  async function loadSection(key, fetchData) {
    const { signal } = requests.current;
    setDashboard(current => ({ ...current, [key]: undefined }));
    try {
      const data = await fetchData(signal);
      if (!signal.aborted) setDashboard(current => ({ ...current, [key]: data }));
    } catch {
      if (!signal.aborted) setDashboard(current => ({ ...current, [key]: null }));
    }
  }

  function changeYear(selectedYear) {
    setYear(selectedYear);
    loadSection('rentalPerformance', signal => getRentalPerformance(selectedYear, signal));
  }

  return <>
      <PageBreadcrumb title="Analytics" subName="Dashboard" />
      <PageMetaData title="Analytics" />
      {dashboard === null ? <LoadError section="dashboard analytics" onRetry={() => setAttempt(value => value + 1)} /> : <>
        <Stats label="property statistics" cards={propertyCards} data={dashboard?.properties}
          onRetry={() => loadSection('properties', getPropertyStatistics)} />
        <RentalPerformance data={dashboard?.rentalPerformance} year={year} onYearChange={changeYear} />
        <h4 className="fw-semibold mb-3">CRM Users Overview</h4>
        <Stats label="CRM user statistics" cards={userCards} data={dashboard?.users}
          onRetry={() => loadSection('users', getUserStatistics)} />
      </>}
    </>;
}