import { Fragment, useEffect, useRef, useState, type FormEvent } from 'react'
import ModulePageFrame from '../shared/ModulePageFrame'
import type { ModulePageField } from '../types'
import {
  createProduction,
  createProductionEntry,
  deleteProduction,
  getProduction,
  getProductionEntries,
  getProductions,
  updateProduction,
  type ProductionEntryRecord,
  type ProductionInputItem,
  type ProductionPayload,
  type ProductionRecord
} from './api'
import { getGLLookups, type GLLookup } from '../gl/glTransactionsApi'
import {
  getModuleFormRecord,
  getModuleFormLookups,
  type ModuleFormLookup
} from '../moduleFormsApi'

const fields: ModulePageField[] = [
  {
    name: 'outputProductName',
    label: 'Name of Output Product',
    required: true,
  },
  { name: 'uom', label: 'UOM' },
  { name: 'hsn', label: 'Select HSN' },
  { name: 'description', label: 'Description', required: false },
  { name: 'gstRate', label: 'Rate of GST', type: 'number', required: false },
  { name: 'costElement', label: 'Select Cost Element' },
  {
    name: 'productionProduct',
    label: 'Select Name of Output Product',
  },
  { name: 'productionDate', label: 'Date', type: 'date' },
  { name: 'shiftA', label: 'Shift A Qty', type: 'number' },
  { name: 'shiftB', label: 'Shift B Qty', type: 'number' },
  { name: 'shiftC', label: 'Shift C Qty', type: 'number' },
  { name: 'totalQty', label: 'Total Qty', type: 'number' },

]

const productFields = fields.slice(0, 6)
const entryFields = fields.slice(6)

type ConsumptionDraft = {
  inputItemId: string
  quantity: string
}

const isRecord = (value: unknown): value is Record<string, unknown> =>
  typeof value === 'object' && value !== null

const isProductionInputItem = (value: unknown): value is ProductionInputItem =>
  isRecord(value) &&
  Number.isSafeInteger(value.id) &&
  typeof value.input_item_name === 'string'

const getSavedInputItems = (value: unknown): ProductionInputItem[] => {
  if (!Array.isArray(value) || !value.every(isProductionInputItem)) {
    throw new Error('Production API returned invalid input item data.')
  }
  return value
}

const isProductionRecord = (value: unknown): value is ProductionRecord =>
  isRecord(value) &&
  Number.isSafeInteger(value.id) &&
  typeof value.output_product_name === 'string' &&
  Array.isArray(value.input_items) &&
  value.input_items.every(isProductionInputItem)

const getSavedProductionRecord = (value: unknown): ProductionRecord => {
  if (!isProductionRecord(value)) {
    throw new Error('Production API returned an invalid output product.')
  }
  return value
}

const getSavedProductionRecords = (value: unknown): ProductionRecord[] => {
  if (!Array.isArray(value) || !value.every(isProductionRecord)) {
    throw new Error('Production API returned invalid output products.')
  }
  return value
}

const isNumericValue = (value: unknown): value is number | string =>
  (typeof value === 'number' && Number.isFinite(value)) ||
  (typeof value === 'string' && value.trim() !== '' && Number.isFinite(Number(value)))

const isProductionEntryRecord = (value: unknown): value is ProductionEntryRecord =>
  isRecord(value) &&
  Number.isSafeInteger(value.id) &&
  Number.isSafeInteger(value.production_id) &&
  typeof value.production_date === 'string' &&
  isNumericValue(value.shift_a) &&
  isNumericValue(value.shift_b) &&
  isNumericValue(value.shift_c) &&
  isNumericValue(value.total_qty) &&
  Array.isArray(value.consumption) &&
  value.consumption.every((item) =>
    isRecord(item) &&
    Number.isSafeInteger(item.id) &&
    typeof item.input_item_name === 'string' &&
    isNumericValue(item.qty_consumed)
  )

const getSavedProductionEntries = (value: unknown): ProductionEntryRecord[] => {
  if (!Array.isArray(value) || !value.every(isProductionEntryRecord)) {
    throw new Error('Production API returned invalid production entries.')
  }
  return value
}

const createConsumptionDrafts = (
  inputItems: ProductionInputItem[]
): ConsumptionDraft[] =>
  inputItems.map((item) => ({
    inputItemId: String(item.id),
    quantity: '0'
  }))

export type ProductionForm = 'output-product' | 'production-entry'

const ProductionPage = ({ activeForm }: { activeForm?: ProductionForm } = {}) => {
  const [products, setProducts] = useState<ProductionRecord[]>([])
  const [entries, setEntries] = useState<ProductionEntryRecord[]>([])
  const [hsnOptions, setHsnOptions] = useState<ModuleFormLookup[]>([])
  const [costElementOptions, setCostElementOptions] = useState<GLLookup[]>([])
  const [inputItems, setInputItems] = useState<string[]>([''])
  const [selectedInputItems, setSelectedInputItems] = useState<ProductionInputItem[]>([])
  const [consumptionDrafts, setConsumptionDrafts] = useState<ConsumptionDraft[]>([])
  const [isLoadingInputItems, setIsLoadingInputItems] = useState(false)
  const [areInputItemsReady, setAreInputItemsReady] = useState(false)
  const [selectedProductId, setSelectedProductId] = useState('')
  const [editingProductId, setEditingProductId] = useState<string | null>(null)
  const [shiftA, setShiftA] = useState('0')
  const [shiftB, setShiftB] = useState('0')
  const [shiftC, setShiftC] = useState('0')
  const [isLoading, setIsLoading] = useState(true)
  const [isSaving, setIsSaving] = useState(false)
  const [error, setError] = useState('')
  const [success, setSuccess] = useState('')
  const productFormRef = useRef<HTMLFormElement>(null)
  const entryFormRef = useRef<HTMLFormElement>(null)
  const inputItemsRequestRef = useRef(0)

  const totalQty = (
    (Number(shiftA) || 0) +
    (Number(shiftB) || 0) +
    (Number(shiftC) || 0)
  ).toFixed(2)

  useEffect(() => {
    let cancelled = false

    const load = async () => {
      setIsLoading(true)
      setError('')
      try {
        const [productResponse, loadedHsnOptions, loadedCostElementOptions] =
          await Promise.all([
            getProductions(),
            getModuleFormLookups('inventory', 'hsn-sac-masters'),
            getGLLookups('cost-elements')
          ])
        const loadedProducts = getSavedProductionRecords(productResponse)
        const entryResponses = await Promise.all(
          loadedProducts.map((product) => getProductionEntries(product.id))
        )
        const loadedEntries = getSavedProductionEntries(entryResponses.flat())
        const firstProduct = loadedProducts[0]
        const firstInputItems = firstProduct
          ? getSavedInputItems(firstProduct.input_items)
          : []
        if (!cancelled) {
          setProducts(loadedProducts)
          setEntries(loadedEntries.flat())
          setHsnOptions(
            loadedHsnOptions.filter((option) =>
              String(option.id).startsWith('HSN:')
            )
          )
          setCostElementOptions(loadedCostElementOptions)
          if (firstProduct) {
            setSelectedProductId(String(firstProduct.id))
            setSelectedInputItems(firstInputItems)
            setConsumptionDrafts(createConsumptionDrafts(firstInputItems))
            setAreInputItemsReady(true)
          } else {
            setSelectedProductId('')
            setSelectedInputItems([])
            setConsumptionDrafts([])
            setAreInputItemsReady(false)
          }
        }
      } catch (loadError) {
        if (!cancelled) {
          setError(
            loadError instanceof Error
              ? `Unable to load Production data: ${loadError.message}`
              : 'Unable to load Production data.'
          )
        }
      } finally {
        if (!cancelled) setIsLoading(false)
      }
    }

    void load()
    return () => {
      cancelled = true
      inputItemsRequestRef.current += 1
    }
  }, [])

  const resetProductForm = () => {
    productFormRef.current?.reset()
    setEditingProductId(null)
    setInputItems([''])
  }

  const resetEntryForm = () => {
    entryFormRef.current?.reset()
    const firstProduct = products[0]
    const firstInputItems = firstProduct
      ? getSavedInputItems(firstProduct.input_items)
      : []
    setSelectedProductId(firstProduct ? String(firstProduct.id) : '')
    setSelectedInputItems(firstInputItems)
    setConsumptionDrafts(createConsumptionDrafts(firstInputItems))
    setAreInputItemsReady(Boolean(firstProduct))
    setIsLoadingInputItems(false)
    setShiftA('0')
    setShiftB('0')
    setShiftC('0')
  }

  const editProduct = (product: ProductionRecord) => {
    const form = productFormRef.current
    if (!form) return

    const values: Record<string, string> = {
      outputProductName: product.output_product_name,
      uom: product.uom ?? '',
      hsn: product.hsn ?? '',
      costElement: product.cost_element ?? ''
    }
    Object.entries(values).forEach(([name, value]) => {
      const input = form.querySelector<HTMLInputElement | HTMLSelectElement>(
        `[name="${CSS.escape(name)}"]`
      )
      if (input) input.value = value
    })
    setInputItems(product.input_items.map((item) => item.input_item_name))

    setEditingProductId(String(product.id))
    setError('')
    setSuccess('')
  }

  const populateHsnDetails = async (
    hsn: string,
    form: HTMLFormElement
  ) => {
    const selected = hsnOptions.find(
      (option) => option.label.replace(/^HSN - /, '') === hsn
    )
    if (!selected) return

    const hsnId = String(selected.id).split(':')[1]
    if (!hsnId) return

    const record = await getModuleFormRecord('gl', 'hsn-masters', hsnId)
    const payload = record.payload
    const descriptionInput = form.querySelector<HTMLInputElement>(
      '[name="description"]'
    )
    const gstRateInput = form.querySelector<HTMLInputElement>(
      '[name="gstRate"]'
    )
    const uomInput = form.querySelector<HTMLInputElement>(
      '[name="uom"]'
    )
    const matchingProduct = products.find((product) => product.hsn === hsn)

    if (descriptionInput) {
      descriptionInput.value = String(
        payload.hsnDescription ?? selected.description ?? ''
      )
    }
    if (gstRateInput) {
      const cgst = Number(payload.cgstRate ?? 0)
      const sgst = Number(payload.sgstRate ?? 0)
      gstRateInput.value = String(
        cgst + sgst || Number(selected.gstRate ?? 0)
      )
    }
    if (uomInput && matchingProduct) {
      uomInput.value = matchingProduct.uom ?? ''
    }
  }

  const submitProduct = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault()
    const formData = new FormData(event.currentTarget)
    const savedInputItems = inputItems
      .map((name) => name.trim())
      .filter(Boolean)
      .map((input_item_name) => ({ input_item_name }))
    const payload: ProductionPayload = {
      output_product_name: String(formData.get('outputProductName') ?? '').trim(),
      uom: String(formData.get('uom') ?? '').trim() || null,
      hsn: String(formData.get('hsn') ?? '').trim() || null,
      cost_element: String(formData.get('costElement') ?? '').trim() || null,
      input_items: savedInputItems
    }

    setIsSaving(true)
    setError('')
    setSuccess('')
    try {
      const savedResponse = editingProductId
        ? await updateProduction(editingProductId, payload)
        : await createProduction(payload)
      const saved = getSavedProductionRecord(savedResponse)
      const savedInputItems = getSavedInputItems(saved.input_items)
      setProducts((current) =>
        editingProductId
          ? current.map((product) => product.id === saved.id ? saved : product)
          : [...current, saved]
      )
      setSelectedProductId(String(saved.id))
      setSelectedInputItems(savedInputItems)
      setConsumptionDrafts(createConsumptionDrafts(savedInputItems))
      setAreInputItemsReady(true)
      setSuccess(
        editingProductId
          ? 'Output product updated successfully.'
          : 'Output product saved successfully.'
      )
      resetProductForm()
    } catch (saveError) {
      setError(
        saveError instanceof Error
          ? `Unable to save output product: ${saveError.message}`
          : 'Unable to save output product.'
      )
    } finally {
      setIsSaving(false)
    }
  }

  const loadSelectedProductInputItems = async (productId: string) => {
    const requestId = ++inputItemsRequestRef.current
    setSelectedProductId(productId)
    setSelectedInputItems([])
    setConsumptionDrafts([])
    setAreInputItemsReady(false)
    setError('')

    const numericProductId = Number(productId)
    if (!Number.isSafeInteger(numericProductId) || numericProductId <= 0) {
      setIsLoadingInputItems(false)
      setError('Select a valid output product.')
      return
    }

    setIsLoadingInputItems(true)
    try {
      const product = getSavedProductionRecord(await getProduction(numericProductId))
      if (product.id !== numericProductId) {
        throw new Error('Production API returned a different output product.')
      }
      const savedInputItems = getSavedInputItems(product.input_items)
      if (requestId !== inputItemsRequestRef.current) return

      setProducts((current) =>
        current.map((item) => item.id === product.id ? product : item)
      )
      setSelectedInputItems(savedInputItems)
      setConsumptionDrafts(createConsumptionDrafts(savedInputItems))
      setAreInputItemsReady(true)
    } catch (loadError) {
      if (requestId === inputItemsRequestRef.current) {
        setError(
          loadError instanceof Error
            ? `Unable to load input items: ${loadError.message}`
            : 'Unable to load input items.'
        )
      }
    } finally {
      if (requestId === inputItemsRequestRef.current) {
        setIsLoadingInputItems(false)
      }
    }
  }

  const removeProduct = async (product: ProductionRecord) => {
    if (!window.confirm('Delete this output product?')) return

    setIsSaving(true)
    setError('')
    setSuccess('')
    try {
      await deleteProduction(String(product.id))
      const remaining = products.filter((item) => item.id !== product.id)
      setProducts(remaining)
      if (selectedProductId === String(product.id)) {
        if (remaining[0]) {
          void loadSelectedProductInputItems(String(remaining[0].id))
        } else {
          inputItemsRequestRef.current += 1
          setSelectedProductId('')
          setSelectedInputItems([])
          setConsumptionDrafts([])
          setAreInputItemsReady(false)
          setIsLoadingInputItems(false)
        }
      }
      if (editingProductId === String(product.id)) resetProductForm()
      setSuccess('Output product deleted successfully.')
    } catch (deleteError) {
      setError(
        deleteError instanceof Error
          ? `Unable to delete output product: ${deleteError.message}`
          : 'Unable to delete output product.'
      )
    } finally {
      setIsSaving(false)
    }
  }

  const submitEntry = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault()
    const formData = new FormData(event.currentTarget)
    if (!areInputItemsReady || !selectedProductId) {
      setError('Select an output product and wait for its input items to load.')
      return
    }

    const consumption = consumptionDrafts.map((draft) => {
      const item = selectedInputItems.find(
        (inputItem) => String(inputItem.id) === draft.inputItemId
      )
      return item
        ? { input_item_name: item.input_item_name, qty_consumed: Number(draft.quantity) }
        : null
    })
    if (consumption.some((item) => item === null)) {
      setError('Select an input item for every consumption row.')
      return
    }
    if (selectedInputItems.length && consumptionDrafts.length === 0) {
      setError('Add at least one input consumption row.')
      return
    }

    setIsSaving(true)
    setError('')
    setSuccess('')
    try {
      const savedResponse = await createProductionEntry({
        production_id: Number(selectedProductId),
        production_date: String(formData.get('productionDate') ?? ''),
        shift_a: Number(formData.get('shiftA')),
        shift_b: Number(formData.get('shiftB')),
        shift_c: Number(formData.get('shiftC')),
        consumption: consumption.filter((item) => item !== null)
      })
      const saved = getSavedProductionEntries([savedResponse])[0]
      setEntries((current) => [...current, saved])
      setSuccess('Production entry saved successfully.')
      resetEntryForm()
    } catch (saveError) {
      setError(
        saveError instanceof Error
          ? `Unable to save Production entry: ${saveError.message}`
          : 'Unable to save Production entry.'
      )
    } finally {
      setIsSaving(false)
    }
  }

  return (
    <ModulePageFrame
      module="production"
      page={activeForm === 'output-product'
        ? 'Output Product'
        : activeForm === 'production-entry'
          ? 'Production Entry'
          : 'Production'}
    >
      <div className="alert alert-info" role="status">
        {activeForm === 'output-product'
          ? 'Output products are loaded and saved through the Production API.'
          : activeForm === 'production-entry'
            ? 'Production entries are loaded and saved through the Production API.'
            : 'Output products and production entries are loaded and saved through the Production API.'}
      </div>
      {error && <div className="alert alert-danger" role="alert">{error}</div>}
      {success && <div className="alert alert-success" role="status">{success}</div>}
      {isLoading && <p className="text-muted" role="status">Loading Production records…</p>}

      <section
        aria-labelledby="production-products-title"
        className="mb-5"
        hidden={activeForm === 'production-entry'}
      >
        <h2 id="production-products-title" className="h5 mb-3">Output Product</h2>
        <form
          ref={productFormRef}
          className="row g-3 mb-4"
          onSubmit={(event) => void submitProduct(event)}
        >
          {productFields.map((field, index) => (
            <Fragment key={`${field.name}-${index}`}>
              {field.section && (
                <div className="col-12 mt-2">
                  <h3 className="h5 border-bottom pb-2 mb-0">{field.section}</h3>
                </div>
              )}
              <div className="col-md-6">
                <label className="form-label" htmlFor={`production-${field.name}-${index}`}>
                  {field.label}
                </label>
                {field.name === 'hsn' || field.name === 'costElement' ? (
                  <select
                    className="form-select"
                    id={`production-${field.name}-${index}`}
                    name={field.name}
                    required={field.required ?? true}
                    defaultValue=""
                    onChange={(event) => {
                      if (field.name === 'hsn' && productFormRef.current) {
                        void populateHsnDetails(
                          event.currentTarget.value,
                          productFormRef.current
                        ).catch((loadError) => {
                          setError(
                            loadError instanceof Error
                              ? loadError.message
                              : 'Unable to load HSN details.'
                          )
                        })
                      }
                    }}
                  >
                    <option value="" disabled>
                      {field.name === 'hsn' ? 'Select HSN' : 'Select Cost Element'}
                    </option>
                    {(field.name === 'hsn'
                      ? hsnOptions.map((option) => ({
                          id: option.id,
                          label: option.label.replace(/^HSN - /, '')
                        }))
                      : costElementOptions
                    ).map((option) => (
                      <option key={option.id} value={option.label}>{option.label}</option>
                    ))}
                  </select>
                ) : (
                  <input
                    className="form-control"
                    id={`production-${field.name}-${index}`}
                    name={field.name}
                    type={field.type ?? 'text'}
                    required={field.required ?? true}
                    onChange={(event) => {
                      if (field.uppercase) {
                        event.currentTarget.value = event.currentTarget.value.toUpperCase()
                      }
                    }}
                  />
                )}
              </div>
            </Fragment>
          ))}
          <div className="col-12 mt-2">
            <h3 className="h5 border-bottom pb-2 mb-0">Input Items</h3>
          </div>
          {inputItems.map((item, index) => (
            <div className="col-md-6" key={index}>
              <label className="form-label" htmlFor={`production-input-item-${index}`}>
                Input Item
              </label>
              <div className="input-group">
                <input
                  className="form-control"
                  id={`production-input-item-${index}`}
                  value={item}
                  onChange={(event) => {
                    const inputItemName = event.currentTarget.value
                    setInputItems((current) =>
                      current.map((value, itemIndex) =>
                        itemIndex === index ? inputItemName : value
                      )
                    )
                  }}
                />
                <button
                  className="btn btn-outline-danger"
                  type="button"
                  aria-label="Remove input item"
                  onClick={() => setInputItems((current) =>
                    current.filter((_, itemIndex) => itemIndex !== index)
                  )}
                >
                  Remove
                </button>
              </div>
            </div>
          ))}
          <div className="col-12">
            <button
              className="btn btn-outline-primary"
              type="button"
              onClick={() => setInputItems((current) => [...current, ''])}
            >
              Add Input Item
            </button>
          </div>
          <div className="col-12">
            <button className="btn btn-primary" type="submit" disabled={isSaving}>
              {isSaving ? 'Saving…' : editingProductId ? 'Update Output Product' : 'Add Output Product'}
            </button>
            {editingProductId && (
              <button className="btn btn-secondary ms-2" type="button" onClick={resetProductForm}>
                Cancel
              </button>
            )}
          </div>
        </form>

        <div className="table-responsive">
          <table className="table table-striped align-middle">
            <thead>
              <tr>
                {productFields.map((field) => <th key={field.name} scope="col">{field.label}</th>)}
                <th scope="col">Input Items</th>
                <th scope="col">Actions</th>
              </tr>
            </thead>
            <tbody>
              {products.length === 0 ? (
                <tr>
                  <td className="text-center text-muted py-4" colSpan={productFields.length + 2}>
                    {isLoading ? 'Loading output products…' : 'No output products have been added.'}
                  </td>
                </tr>
              ) : products.map((product) => (
                <tr key={product.id}>
                  <td>{product.output_product_name}</td>
                  <td>{product.uom ?? ''}</td>
                  <td>{product.hsn ?? ''}</td>
                  <td>{product.cost_element ?? ''}</td>
                  <td>{product.input_items.map((item) => item.input_item_name).join(', ')}</td>
                  <td>
                    <button
                      className="btn btn-sm btn-outline-primary"
                      type="button"
                      onClick={() => editProduct(product)}
                    >
                      Edit
                    </button>
                    <button
                      className="btn btn-sm btn-outline-danger ms-2"
                      type="button"
                      disabled={isSaving}
                      onClick={() => void removeProduct(product)}
                    >
                      Delete
                    </button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </section>

      <section
        aria-labelledby="production-entries-title"
        hidden={activeForm === 'output-product'}
      >
        <h2 id="production-entries-title" className="h5 mb-3">Production Entry</h2>
        <form
          ref={entryFormRef}
          className="row g-3 mb-4"
          onSubmit={(event) => void submitEntry(event)}
        >
          {entryFields.map((field, index) => (
            <Fragment key={`${field.name}-${index}`}>
              {field.section && (
                <div className="col-12 mt-2">
                  <h3 className="h5 border-bottom pb-2 mb-0">{field.section}</h3>
                </div>
              )}
              <div className="col-md-6">
                <label className="form-label" htmlFor={`production-entry-${field.name}-${index}`}>
                  {field.label}
                </label>
                {field.name === 'productionProduct' ? (
                  <select
                    className="form-select"
                    id={`production-entry-${field.name}-${index}`}
                    name={field.name}
                    value={selectedProductId}
                    required={field.required ?? true}
                    onChange={(event) => {
                      const productId = event.currentTarget.value
                      void loadSelectedProductInputItems(productId)
                    }}
                  >
                    <option value="" disabled>Select an output product</option>
                    {products.map((product) => (
                      <option key={product.id} value={product.id}>
                        {product.output_product_name}
                      </option>
                    ))}
                  </select>
                ) : field.name === 'totalQty' ? (
                  <input
                    className="form-control"
                    id={`production-entry-${field.name}-${index}`}
                    name={field.name}
                    type="number"
                    value={totalQty}
                    readOnly
                  />
                ) : (
                  <input
                    className="form-control"
                    id={`production-entry-${field.name}-${index}`}
                    name={field.name}
                    type={field.type ?? 'text'}
                    required={field.required ?? true}
                    min={field.type === 'number' ? 0 : undefined}
                    step={field.type === 'number' ? '0.01' : undefined}
                    value={
                      field.name === 'shiftA' ? shiftA
                        : field.name === 'shiftB' ? shiftB
                          : field.name === 'shiftC' ? shiftC
                            : undefined
                    }
                    onChange={(event) => {
                      const value = event.currentTarget.value
                      if (field.name === 'shiftA') setShiftA(value)
                      if (field.name === 'shiftB') setShiftB(value)
                      if (field.name === 'shiftC') setShiftC(value)
                    }}
                  />
                )}
              </div>
            </Fragment>
          ))}
          {isLoadingInputItems && (
            <div className="col-12" role="status">Loading input items…</div>
          )}
          {selectedInputItems.length ? (
            <div className="col-12">
              <h3 className="h5 border-bottom pb-2 mb-0 mt-2">Input Consumption</h3>
              {consumptionDrafts.map((draft, index) => (
                <div className="row g-3 align-items-end mt-1" key={index}>
                  <div className="col-md-5">
                    <label className="form-label" htmlFor={`consumption-item-${index}`}>
                      Input Item
                    </label>
                    <select
                      className="form-select"
                      id={`consumption-item-${index}`}
                      value={draft.inputItemId}
                      required
                      onChange={(event) => {
                        const inputItemId = event.currentTarget.value
                        setConsumptionDrafts((current) =>
                          current.map((item, itemIndex) =>
                            itemIndex === index
                              ? { ...item, inputItemId }
                              : item
                          )
                        )
                      }}
                    >
                      <option value="">Select an input item</option>
                      {selectedInputItems.map((item) => (
                        <option key={item.id} value={item.id}>{item.input_item_name}</option>
                      ))}
                    </select>
                  </div>
                  <div className="col-md-5">
                    <label className="form-label" htmlFor={`consumption-quantity-${index}`}>
                      Quantity Consumed
                    </label>
                    <input
                      className="form-control"
                      id={`consumption-quantity-${index}`}
                      type="number"
                      min={0}
                      step="0.01"
                      required
                      value={draft.quantity}
                      onChange={(event) => {
                        const quantity = event.currentTarget.value
                        setConsumptionDrafts((current) =>
                          current.map((item, itemIndex) =>
                            itemIndex === index
                              ? { ...item, quantity }
                              : item
                          )
                        )
                      }}
                    />
                  </div>
                  <div className="col-md-2">
                    <button
                      className="btn btn-outline-danger"
                      type="button"
                      disabled={consumptionDrafts.length === 1}
                      aria-label="Remove consumption row"
                      onClick={() => setConsumptionDrafts((current) =>
                        current.filter((_, itemIndex) => itemIndex !== index)
                      )}
                    >
                      Remove
                    </button>
                  </div>
                </div>
              ))}
              <button
                className="btn btn-outline-primary mt-3"
                type="button"
                onClick={() => setConsumptionDrafts((current) => [
                  ...current,
                  { inputItemId: '', quantity: '0' }
                ])}
              >
                Add Input Item
              </button>
            </div>
          ) : (
            <div className="col-12 form-text">
              {selectedProductId && areInputItemsReady
                ? 'No input items are configured for this output product.'
                : 'Select an output product to load its input items.'}
            </div>
          )}
          <div className="col-12">
            <button
              className="btn btn-primary"
              type="submit"
              disabled={isSaving || products.length === 0 || !areInputItemsReady || isLoadingInputItems}
            >
              {isSaving ? 'Saving…' : 'Add Production Entry'}
            </button>
          </div>
        </form>

        <div className="table-responsive">
          <table className="table table-striped align-middle">
            <thead>
              <tr>
                <th scope="col">Name of Output Product</th>
                <th scope="col">Date</th>
                <th scope="col">Shift A Qty</th>
                <th scope="col">Shift B Qty</th>
                <th scope="col">Shift C Qty</th>
                <th scope="col">Total Qty</th>
                <th scope="col">Input Item / Quantity Consumed</th>
              </tr>
            </thead>
            <tbody>
              {entries.length === 0 ? (
                <tr>
                  <td className="text-center text-muted py-4" colSpan={7}>
                    {isLoading ? 'Loading Production entries…' : 'No Production entries have been added.'}
                  </td>
                </tr>
              ) : entries.map((entry) => (
                <tr key={entry.id}>
                  <td>
                    {products.find((product) => product.id === entry.production_id)?.output_product_name
                      ?? entry.production_id}
                  </td>
                  <td>{entry.production_date}</td>
                  <td>{entry.shift_a}</td>
                  <td>{entry.shift_b}</td>
                  <td>{entry.shift_c}</td>
                  <td>{entry.total_qty}</td>
                  <td>
                    {entry.consumption
                      .map((item) => `${item.input_item_name}: ${item.qty_consumed}`)
                      .join(', ')}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </section>
    </ModulePageFrame>
  )
}

export default ProductionPage
