/// <reference types="npm:@types/react@18.3.1" />

import * as React from 'npm:react@18.3.1'
import {
  Body,
  Container,
  Head,
  Heading,
  Html,
  Img,
  Preview,
  Text,
} from 'npm:@react-email/components@0.0.22'
import type { TemplateEntry } from './registry.ts'
import { BrandFooter } from '../email-templates/_footer.tsx'

const SITE_NAME = 'SALEzy by Bisionn'
const LOGO_URL = 'https://salezy.bisionn.in/__l5e/assets-v1/a6e2e440-4d27-4188-b868-1dc8c37d035c/salezy-email-logo.png'

interface SubscriptionInvoiceProps {
  ownerName?: string
  storeName?: string
  invoiceNumber?: string
  invoiceHtml?: string
}

const SubscriptionInvoiceEmail = ({
  ownerName,
  storeName,
  invoiceNumber,
  invoiceHtml,
}: SubscriptionInvoiceProps) => (
  <Html lang="en" dir="ltr">
    <Head />
    <Preview>
      {`Your subscription invoice${invoiceNumber ? ` ${invoiceNumber}` : ''} from ${SITE_NAME}`}
    </Preview>
    <Body style={main}>
      <Container style={container}>
        <Img src={LOGO_URL} alt="SALEzy" width="160" style={{ display: 'block', margin: '0 auto 24px', height: 'auto' }} />
        <Heading style={h1}>Subscription Invoice</Heading>
        <Text style={text}>
          Dear <strong>{ownerName || storeName || 'Customer'}</strong>,
        </Text>
        <Text style={text}>
          Please find your subscription invoice
          {invoiceNumber ? ` (${invoiceNumber})` : ''} below. This is an
          auto-generated e-bill from {SITE_NAME}.
        </Text>
        {invoiceHtml ? (
          <div
            dangerouslySetInnerHTML={{ __html: invoiceHtml }}
            style={invoiceWrap}
          />
        ) : null}
        <Text style={footer}>
          For any queries, contact support@bisionn.in.
        </Text>
        <BrandFooter />
      </Container>
    </Body>
  </Html>
)

export const template = {
  component: SubscriptionInvoiceEmail,
  subject: (data: Record<string, any>) =>
    `Subscription Invoice${data?.invoiceNumber ? ` ${data.invoiceNumber}` : ''} — ${SITE_NAME}`,
  displayName: 'Subscription invoice',
  previewData: {
    ownerName: 'Jane',
    storeName: 'Sample Store',
    invoiceNumber: 'MFB-12345678',
    invoiceHtml:
      '<div style="padding:16px;border:1px solid #eee;border-radius:8px;">Sample invoice content</div>',
  },
} satisfies TemplateEntry

const main = { backgroundColor: '#ffffff', fontFamily: 'Arial, sans-serif' }
const container = { padding: '24px' }
const h1 = {
  fontSize: '22px',
  fontWeight: 'bold',
  color: '#000000',
  margin: '0 0 16px',
}
const text = {
  fontSize: '14px',
  color: '#374151',
  lineHeight: '1.6',
  margin: '0 0 12px',
}
const invoiceWrap = { margin: '20px 0' }
const footer = {
  fontSize: '12px',
  color: '#9ca3af',
  margin: '24px 0 0',
}
