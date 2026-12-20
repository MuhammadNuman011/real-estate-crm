import { useEffect, useMemo, useState } from 'react';
import { Alert, Badge, Button, Card, CardBody, CardTitle, Col, Form, Modal, Row, Spinner } from 'react-bootstrap';
import { Link } from 'react-router-dom';
import PageBreadcrumb from '@/components/layout/PageBreadcrumb';
import PageMetaData from '@/components/PageTitle';
import ReactTable from '@/components/Table';
import { useNotificationContext } from '@/context/useNotificationContext';
import httpClient from '@/helpers/httpClient';

const emptyFilters = { search: '', status: '', start_date: '', end_date: '' };
const statusColors = { active: 'success', expired: 'danger', upcoming: 'primary' };
const amountFormat = new Intl.NumberFormat(undefined, { minimumFractionDigits: 2, maximumFractionDigits: 2 });

function formatAmount(amount) {
  return amount == null ? '—' : amountFormat.format(amount);
}

function propertyLabel(property) {
  if (!property) return '—';
  return property.title || `${property.property_type} #${property.id}`;
}

function ContractStatus({ status }) {
  const color = statusColors[status];
  return <Badge bg={`${color}-subtle`} className={`text-${color} text-uppercase py-2 px-3`}>{status}</Badge>;
}

function EditButton({ contract }) {
  if (!contract.property) {
    return <Button size="sm" variant="outline-primary" disabled title="Property unavailable">Edit</Button>;
  }
  return <Button as={Link} to={`/properties/${contract.property.id}/edit`} state={{ fromContracts: true }} size="sm" variant="outline-primary">
      Edit
    </Button>;
}

function Contact({ label, person }) {
  return <Col md={4} className="text-break">
      <h6>{label}</h6>
      <div className="fw-semibold">{person?.name || 'Unavailable'}</div>
      {person && <>
          <div>{person.email}</div>
          <div>{person.mobile}</div>
          {person.nationality && <div>{person.nationality}</div>}
          {person.status && <div className="text-capitalize text-muted">{person.status}</div>}
        </>}
    </Col>;
}

function ContractDetails({ contract, onClose }) {
  const { property } = contract;
  return <Modal show centered size="lg" onHide={onClose} aria-labelledby="contract-details">
      <Modal.Header closeButton>
        <Modal.Title id="contract-details">Contract {contract.contract_number}</Modal.Title>
      </Modal.Header>
      <Modal.Body>
        <Row className="g-3">
          <Col xs={6} md={3}><h6>Start date</h6>{contract.contract_start_date}</Col>
          <Col xs={6} md={3}><h6>End date</h6>{contract.contract_end_date}</Col>
          <Col xs={6} md={3}><h6>Rent amount</h6>{formatAmount(contract.amount)}</Col>
          <Col xs={6} md={3}><h6>Status</h6><ContractStatus status={contract.status} /></Col>
        </Row>
        <hr />
        <h6>Property</h6>
        <div className="fw-semibold text-break">{propertyLabel(property)}</div>
        {property && <div className="text-muted">
            {property.property_type} · {property.bedrooms} bedrooms · {property.bathrooms} bathrooms · {property.area} {property.area_unit} · {property.status}
          </div>}
        <hr />
        <Row className="g-3">
          <Contact label="Tenant" person={contract.tenant} />
          <Contact label="Owner" person={contract.owner} />
          <Contact label="Broker" person={contract.broker} />
        </Row>
        <div className="mt-3 text-muted small">Created {new Date(contract.createdAt).toLocaleString()}</div>
      </Modal.Body>
      <Modal.Footer>
        <Button variant="light" size="sm" onClick={onClose}>Close</Button>
        <EditButton contract={contract} />
      </Modal.Footer>
    </Modal>;
}

function DeleteContract({ contract, onClose, onDeleted }) {
  const [deleting, setDeleting] = useState(false);
  const [error, setError] = useState('');

  const confirm = async () => {
    setDeleting(true);
    setError('');
    try {
      await httpClient.delete(`/api/contracts/${contract.id}`);
      onDeleted();
    } catch (e) {
      setError(e.response?.data?.error || 'Unable to delete contract. Please try again.');
      setDeleting(false);
    }
  };

  return <Modal show centered onHide={onClose} backdrop={deleting ? 'static' : true} keyboard={!deleting} aria-labelledby="delete-contract">
      <Modal.Header closeButton={!deleting}>
        <Modal.Title id="delete-contract">Delete {contract.contract_number}?</Modal.Title>
      </Modal.Header>
      <Modal.Body>
        {error && <Alert variant="danger">{error}</Alert>}
        <p>This permanently deletes the contract{contract.tenant && ` for ${contract.tenant.name}`}. This cannot be undone.</p>
        <p className="mb-0">The property will be kept. If it is marked rented, it will become inactive.</p>
      </Modal.Body>
      <Modal.Footer>
        <Button variant="light" disabled={deleting} onClick={onClose}>Cancel</Button>
        <Button variant="danger" disabled={deleting} onClick={confirm}>
          {deleting && <Spinner size="sm" className="me-2" />}Delete contract
        </Button>
      </Modal.Footer>
    </Modal>;
}

const ContractsPage = () => {
  const [filters, setFilters] = useState(emptyFilters);
  const [appliedFilters, setAppliedFilters] = useState(emptyFilters);
  const [pagination, setPagination] = useState({ pageIndex: 0, pageSize: 10 });
  const [result, setResult] = useState(null);
  const [error, setError] = useState('');
  const [viewing, setViewing] = useState(null);
  const [removing, setRemoving] = useState(null);
  const { showNotification } = useNotificationContext();
  const { pageIndex, pageSize } = pagination;

  const columns = useMemo(() => [
    { header: 'Contract #', accessorKey: 'contract_number' },
    { header: 'Tenant', accessorFn: row => row.tenant?.name || '—' },
    { header: 'Owner', accessorFn: row => row.owner?.name || '—' },
    { header: 'Property', accessorFn: row => propertyLabel(row.property) },
    { header: 'Start Date', accessorKey: 'contract_start_date' },
    { header: 'End Date', accessorKey: 'contract_end_date' },
    { header: 'Rent Amount', accessorFn: row => formatAmount(row.amount) },
    { header: 'Status', accessorKey: 'status', cell: info => <ContractStatus status={info.getValue()} /> },
    {
      header: 'Actions',
      cell: ({ row: { original } }) => <div className="d-flex gap-1">
          <Button size="sm" variant="outline-secondary" onClick={() => setViewing(original)}>View</Button>
          <EditButton contract={original} />
          <Button size="sm" variant="outline-danger" onClick={() => setRemoving(original)}>Delete</Button>
        </div>
    }
  ], []);

  useEffect(() => {
    const controller = new AbortController();
    const load = async () => {
      setResult(null);
      setError('');
      try {
        const { data } = await httpClient.get('/api/contracts', {
          params: { ...appliedFilters, page: pageIndex + 1, limit: pageSize },
          signal: controller.signal
        });
        if (controller.signal.aborted) return;
        const lastIndex = Math.max(0, data.pagination.totalPages - 1);
        if (pageIndex > lastIndex) {
          setPagination({ pageIndex: lastIndex, pageSize });
          return;
        }
        setResult(data);
      } catch (e) {
        if (!controller.signal.aborted) setError(e.response?.data?.error || 'Unable to load contracts.');
      }
    };
    load();
    return () => controller.abort();
  }, [appliedFilters, pageIndex, pageSize]);

  const updateFilter = event => {
    const { name, value } = event.target;
    setFilters(current => ({ ...current, [name]: value }));
  };
  const applyFilters = values => {
    setAppliedFilters({ ...values, search: values.search.trim() });
    setPagination({ pageIndex: 0, pageSize });
  };
  const clearFilters = () => {
    setFilters(emptyFilters);
    applyFilters(emptyFilters);
  };
  const reload = () => setAppliedFilters(current => ({ ...current }));
  const onDeleted = () => {
    setRemoving(null);
    showNotification({ message: 'Contract deleted.', variant: 'success' });
    if (result.contracts.length === 1 && pageIndex > 0) {
      setPagination({ pageIndex: pageIndex - 1, pageSize });
    } else {
      reload();
    }
  };

  return <>
      <PageMetaData title="Contracts" />
      <PageBreadcrumb title="Contracts" subName="CRM" />
      <Card>
        <CardBody>
          <CardTitle as="h5" className="mb-3">Rental contracts</CardTitle>
          <Form className="mb-3" onSubmit={event => {
            event.preventDefault();
            applyFilters(filters);
          }}>
            <Row className="g-2 align-items-end">
              <Col md={8} xl={4}>
                <Form.Group controlId="contract-search">
                  <Form.Label>Search</Form.Label>
                  <Form.Control name="search" type="search" maxLength={255} placeholder="Tenant, owner or contract #" value={filters.search} onChange={updateFilter} />
                </Form.Group>
              </Col>
              <Col md={4} xl={2}>
                <Form.Group controlId="contract-status">
                  <Form.Label>Status</Form.Label>
                  <Form.Select name="status" value={filters.status} onChange={updateFilter}>
                    <option value="">All</option>
                    <option value="active">Active</option>
                    <option value="expired">Expired</option>
                    <option value="upcoming">Upcoming</option>
                  </Form.Select>
                </Form.Group>
              </Col>
              <Col sm={6} md={4} xl={2}>
                <Form.Group controlId="contract-start">
                  <Form.Label>Start date from</Form.Label>
                  <Form.Control type="date" name="start_date" max={filters.end_date} value={filters.start_date} onChange={updateFilter} />
                </Form.Group>
              </Col>
              <Col sm={6} md={4} xl={2}>
                <Form.Group controlId="contract-end">
                  <Form.Label>End date through</Form.Label>
                  <Form.Control type="date" name="end_date" min={filters.start_date} value={filters.end_date} onChange={updateFilter} />
                </Form.Group>
              </Col>
              <Col md={4} xl={2} className="d-flex gap-2">
                <Button type="submit">Search</Button>
                <Button variant="outline-secondary" type="button" onClick={clearFilters}>Clear</Button>
              </Col>
            </Row>
          </Form>
          {error ? <Alert variant="danger" className="mb-0">
              {error} <Alert.Link as="button" className="btn p-0" onClick={reload}>Retry</Alert.Link>
            </Alert> : !result ? <div className="text-center py-5">
              <Spinner role="status"><span className="visually-hidden">Loading contracts…</span></Spinner>
            </div> : !result.contracts.length ? <div className="text-center py-5" role="status">
              <h5>No contracts found</h5>
              <div className="text-muted">
                {Object.values(appliedFilters).some(Boolean) ? 'Try a different search or clear the filters.' : 'Add a rental contract in the property form to see it here.'}
              </div>
            </div> : <ReactTable columns={columns} data={result.contracts} showPagination options={{
              manualPagination: true,
              pageCount: result.pagination.totalPages,
              state: { pagination },
              onPaginationChange: setPagination
            }} tableClass="table-sm text-nowrap align-middle mb-0" theadClass="bg-light bg-opacity-50" />}
        </CardBody>
      </Card>
      {viewing && <ContractDetails contract={viewing} onClose={() => setViewing(null)} />}
      {removing && <DeleteContract contract={removing} onClose={() => setRemoving(null)} onDeleted={onDeleted} />}
    </>;
};

export default ContractsPage;
