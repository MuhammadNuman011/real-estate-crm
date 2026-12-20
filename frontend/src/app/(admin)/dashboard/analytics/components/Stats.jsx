import IconifyIcon from '@/components/wrappers/IconifyIcon';
import { Card, CardBody, Col, Placeholder, Row } from 'react-bootstrap';
import LoadError from './LoadError';

export default function Stats({ label, cards, data, onRetry }) {
  if (data === null) return <LoadError section={label} onRetry={onRetry} />;
  const loading = data === undefined;
  return <Row as="section" aria-label={label} aria-busy={loading}>
      {cards.map(({ key, title, icon, color, mobileWidth }) => <Col key={key}
        xs={mobileWidth ?? 12} md className="d-flex">
        <Card className="w-100">
          <CardBody className="d-flex flex-column justify-content-between gap-2 px-2 px-sm-3">
            <div className="fw-medium text-muted">{title}</div>
            <div className="d-flex flex-wrap align-items-center justify-content-between gap-1">
              <div className="h2 fw-semibold mb-0">
                {loading ? <Placeholder animation="glow"><Placeholder style={{ width: '3ch' }} /></Placeholder>
                  : data[key]?.toLocaleString() ?? '—'}
              </div>
              <div className={`avatar-sm rounded flex-centered bg-${color} bg-opacity-10 text-${color}`}>
                <IconifyIcon icon={icon} width={24} height={24} aria-hidden="true" />
              </div>
            </div>
          </CardBody>
        </Card>
      </Col>)}
    </Row>;
}