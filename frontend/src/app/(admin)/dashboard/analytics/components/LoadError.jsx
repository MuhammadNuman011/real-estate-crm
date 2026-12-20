import { Alert, Button } from 'react-bootstrap';

export default function LoadError({ section, onRetry }) {
  return <Alert variant="danger" className="d-flex flex-wrap align-items-center justify-content-between gap-2">
      Unable to load {section}.
      <Button variant="outline-danger" size="sm" onClick={onRetry}>Retry</Button>
    </Alert>;
}
