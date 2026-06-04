/// <reference types="npm:@types/react@18.3.1" />
import * as React from 'npm:react@18.3.1'

export interface TemplateEntry {
  component: React.ComponentType<any>
  subject: string | ((data: Record<string, any>) => string)
  to?: string
  displayName?: string
  previewData?: Record<string, any>
}

import { template as welcome } from './welcome.tsx'
import { template as subscriptionConfirmation } from './subscription-confirmation.tsx'
import { template as subscriptionInvoice } from './subscription-invoice.tsx'
import { template as subscriptionExpiry } from './subscription-expiry.tsx'
import { template as headAdminOtp } from './head-admin-otp.tsx'
import { template as paymentRequest } from './payment-request.tsx'
import { template as accessCodeRecovery } from './access-code-recovery.tsx'

export const TEMPLATES: Record<string, TemplateEntry> = {
  'welcome': welcome,
  'subscription-confirmation': subscriptionConfirmation,
  'subscription-invoice': subscriptionInvoice,
  'subscription-expiry': subscriptionExpiry,
  'head-admin-otp': headAdminOtp,
  'payment-request': paymentRequest,
  'access-code-recovery': accessCodeRecovery,
}
