import ReactApexChart from 'react-apexcharts';
import { Card, CardBody, CardTitle, Form, Spinner } from 'react-bootstrap';
import IconifyIcon from '@/components/wrappers/IconifyIcon';
import LoadError from './LoadError';

const height = 290;

function RentalChart({ months, year }) {
  const counts = months.map(item => item.totalRented);
  const peak = Math.max(...counts);
  if (!peak) {
    return <div className="text-center text-muted my-auto" role="status">
        <IconifyIcon icon="solar:chart-square-linear" width={40} height={40} aria-hidden="true" />
        <p className="mt-2 mb-0">No rental contracts started in {year}.</p>
      </div>;
  }

  const ticks = Math.min(peak, 5);
  const options = {
    chart: { toolbar: { show: false }, fontFamily: 'inherit', parentHeightOffset: 0 },
    colors: ['#1c84ee'],
    fill: { opacity: 1 },
    plotOptions: { bar: { borderRadius: 4, columnWidth: '48%' } },
    dataLabels: { enabled: false },
    grid: { strokeDashArray: 4 },
    xaxis: {
      categories: months.map(item => item.month),
      axisBorder: { show: false },
      axisTicks: { show: false },
      tooltip: { enabled: false }
    },
    yaxis: {
      min: 0,
      max: Math.ceil(peak / ticks) * ticks,
      tickAmount: ticks,
      labels: { formatter: value => Math.round(value).toLocaleString() }
    },
    tooltip: { intersect: false, shared: true, y: { formatter: value => value.toLocaleString() } },
    responsive: [{
      breakpoint: 576,
      options: { xaxis: { labels: { rotate: -55, rotateAlways: true, style: { fontSize: '11px' } } } }
    }]
  };

  return <>
      <div className="visually-hidden">{months.map(item => `${item.month}: ${item.totalRented}`).join(', ')}</div>
      <ReactApexChart type="bar" height={height} options={options} series={[{ name: 'Rentals', data: counts }]} />
    </>;
}

export default function RentalPerformance({ data, year, onYearChange }) {
  const currentYear = new Date().getUTCFullYear();
  const years = Array.from({ length: 10 }, (_, index) => currentYear - index);
  const loading = data === undefined;

  return <Card as="section" aria-busy={loading}>
      <CardBody>
        <div className="d-flex align-items-start justify-content-between gap-2">
          <div>
            <CardTitle as="h4">Rental Performance</CardTitle>
            <p className="text-muted mb-0 mt-1">Contracts on file by start month</p>
          </div>
          <Form.Select size="sm" className="w-auto" aria-label="Rental year" value={year} disabled={loading}
            onChange={event => onYearChange(Number(event.target.value))}>
            {years.map(value => <option key={value} value={value}>{value}</option>)}
          </Form.Select>
        </div>
        <div className="d-flex flex-column justify-content-center" style={{ minHeight: height }}>
          {loading ? <Spinner animation="border" variant="primary" role="status" className="mx-auto">
            <span className="visually-hidden">Loading rental performance</span>
          </Spinner> : !Array.isArray(data?.monthlyPerformance) ? <LoadError section="rental performance" onRetry={() => onYearChange(year)} />
            : <RentalChart months={data.monthlyPerformance} year={year} />}
        </div>
      </CardBody>
    </Card>;
}
