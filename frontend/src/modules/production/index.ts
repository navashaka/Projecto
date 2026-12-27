import type { ComponentType } from 'react'
import ProductionPage from './ProductionPages'
import PendingOrdersPage from './PendingOrdersPage'

export const productionPages: Record<string, ComponentType> = {
  production: ProductionPage,
  'pending-orders': PendingOrdersPage,
}