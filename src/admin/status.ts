import type { AccountStatus, BookingStatus, DriverStatus, InvoiceStatus, PaymentState, PaymentStatus, VehicleStatus } from './types'

export const bookingColor: Record<BookingStatus, string> = {
  Pending: 'var(--sys-orange)',
  Confirmed: 'var(--sys-blue)',
  Assigned: 'var(--sys-purple)',
  'On the way': 'var(--c5)',
  'In progress': 'var(--sys-green)',
  Completed: 'var(--sys-gray)',
  Cancelled: 'var(--sys-red)',
}

/** The next step a dispatcher can move a job to. */
export const nextStatus: Partial<Record<BookingStatus, BookingStatus>> = {
  Pending: 'Confirmed',
  Assigned: 'On the way',
  'On the way': 'In progress',
  'In progress': 'Completed',
}

export const paidColor: Record<PaymentState, string> = { Paid: 'var(--sys-green)', Unpaid: 'var(--sys-orange)', Refunded: 'var(--sys-gray)' }
export const paymentColor: Record<PaymentStatus, string> = { Succeeded: 'var(--sys-green)', Pending: 'var(--sys-orange)', Refunded: 'var(--sys-gray)', Failed: 'var(--sys-red)' }
export const invoiceColor: Record<InvoiceStatus, string> = { Draft: 'var(--sys-gray)', Sent: 'var(--sys-blue)', Paid: 'var(--sys-green)', Overdue: 'var(--sys-red)' }
export const driverColor: Record<DriverStatus, string> = { Active: 'var(--sys-green)', 'Off duty': 'var(--sys-gray)', Suspended: 'var(--sys-red)' }
export const vehicleColor: Record<VehicleStatus, string> = { Available: 'var(--sys-green)', Maintenance: 'var(--sys-orange)', 'Off road': 'var(--sys-red)' }
export const accountColor: Record<AccountStatus, string> = { Active: 'var(--sys-green)', 'On hold': 'var(--sys-orange)' }

/** Expiry chip colour: red when lapsed, orange inside 30 days. */
export const expiryColor = (days: number) => (days < 0 ? 'var(--sys-red)' : days <= 30 ? 'var(--sys-orange)' : 'var(--sys-green)')
