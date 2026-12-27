import { useEffect, useState } from 'react'
import {
  getProductionPendingOrders,
  type ModuleFormRecord
} from '../moduleFormsApi'

const PendingOrdersPage = () => {
  const [orders, setOrders] = useState<ModuleFormRecord[]>([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')

  useEffect(() => {
    let cancelled = false

    const loadOrders = async () => {
      setLoading(true)
      setError('')
      try {
        const records = await getProductionPendingOrders()
        if (!cancelled) setOrders(records)
      } catch (loadError) {
        if (!cancelled) {
          setError(
            loadError instanceof Error
              ? loadError.message
              : 'Unable to load Pending Orders.'
          )
        }
      } finally {
        if (!cancelled) setLoading(false)
      }
    }

    void loadOrders()
    return () => {
      cancelled = true
    }
  }, [])

  return (
    <section aria-labelledby="pending-orders-title">
      <h1 className="h4 mb-3" id="pending-orders-title">Pending Orders</h1>
      {error && <div className="alert alert-danger" role="alert">{error}</div>}
      {loading ? (
        <p className="text-muted">Loading pending orders…</p>
      ) : orders.length === 0 ? (
        <p className="text-muted">No Proforma Invoices have been submitted to Production.</p>
      ) : orders.map((order) => {
        const payload = order.payload
        const items = Array.isArray(payload.items)
          ? payload.items.filter(
              (item): item is Record<string, unknown> =>
                typeof item === 'object' && item !== null
            )
          : []
        const customer = String(
          payload.buyerCustomerName ?? payload.buyer ?? payload.consignee ?? ''
        )
        const address = [
          payload.buyerStreetNumber,
          payload.buyerStreetName,
          payload.buyerCity,
          payload.buyerState,
          payload.buyerCountry,
          payload.buyerPin
        ].filter(Boolean).join(', ')

        return (
          <article className="card mb-3" key={order.id}>
            <div className="card-body">
              <div className="row g-2 mb-3">
                <div className="col-md-4">
                  <strong>Proforma Invoice Number:</strong>{' '}
                  {String(payload.proformaNumber ?? '')}
                </div>
                <div className="col-md-4">
                  <strong>Date:</strong> {String(payload.issueDate ?? '')}
                </div>
                <div className="col-md-4">
                  <strong>Customer:</strong> {customer}
                </div>
                {address && (
                  <div className="col-12">
                    <strong>Address:</strong> {address}
                  </div>
                )}
              </div>
              <div className="table-responsive">
                <table className="table table-sm table-striped mb-0">
                  <thead>
                    <tr>
                      <th scope="col">Item</th>
                      <th scope="col">Customer Requirements</th>
                      <th scope="col">Quantity</th>
                      <th scope="col">Rate</th>
                      <th scope="col">UOM</th>
                    </tr>
                  </thead>
                  <tbody>
                    {items.map((item, index) => (
                      <tr key={`${order.id}-${index}`}>
                        <td>{String(item.item ?? item.item_name ?? '')}</td>
                        <td>{String(item.description ?? '')}</td>
                        <td>{String(item.quantity ?? '')}</td>
                        <td>{String(item.rate ?? '')}</td>
                        <td>{String(item.uom ?? '')}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
          </article>
        )
      })}
    </section>
  )
}

export default PendingOrdersPage
