/// <reference types="npm:@types/react@18.3.1" />

import * as React from 'npm:react@18.3.1'
import {
  Body,
  Button,
  Column,
  Container,
  Head,
  Heading,
  Html,
  Img,
  Preview,
  Row,
  Section,
  Text,
} from 'npm:@react-email/components@0.0.22'
import type { TemplateEntry } from './registry.ts'

const SITE_NAME = 'SALEzy by Bisionn'
const SITE_URL = 'https://salezy.bisionn.in'
const LOGO_URL =
  'https://salezy.bisionn.in/__l5e/assets-v1/a6e2e440-4d27-4188-b868-1dc8c37d035c/salezy-email-logo.png'
const BISIONN_LOGO_URL =
  'https://salezy.bisionn.in/__l5e/assets-v1/e6a48392-8496-4a03-8cba-bb0d0a30bc3c/bisionn-email-footer-uploaded.png'

const ACCENT = '#003a77'
const FOOTER_BG = '#bfd7fa'

interface SubscriptionConfirmationProps {
  ownerName?: string
  storeName?: string
  storeEmail?: string
  planLabel?: string
  tierLabel?: string
  durationMonths?: number
  startDate?: string
  endDate?: string
  amount?: number
  subtotal?: number
  gstAmount?: number
  gstPercent?: number
  currencySymbol?: string
  paymentMethod?: string
  upiTransactionId?: string | null
  invoiceNumber?: string
  invoiceDate?: string
  isFreeTrial?: boolean
  loginUrl?: string
}

const fmtAmount = (amount: number | undefined, symbol: string) => {
  if (amount === undefined || amount === null) return `${symbol}0`
  return `${symbol}${Number(amount).toLocaleString('en-IN')}`
}

const SubscriptionConfirmationEmail = ({
  ownerName,
  storeName,
  storeEmail,
  planLabel = 'Subscription Plan',
  tierLabel = 'Starter',
  durationMonths = 0,
  startDate = '',
  endDate = '',
  amount = 0,
  subtotal,
  gstAmount,
  gstPercent = 18,
  currencySymbol = '₹',
  paymentMethod = 'Online',
  upiTransactionId,
  invoiceNumber = '',
  invoiceDate = '',
  isFreeTrial = false,
  loginUrl,
}: SubscriptionConfirmationProps) => {
  // Stored amount is the BASE price (excluding GST). GST is added on top.
  const computedSubtotal =
    subtotal !== undefined && subtotal !== null ? subtotal : isFreeTrial ? 0 : amount
  const computedGst =
    gstAmount !== undefined && gstAmount !== null
      ? gstAmount
      : isFreeTrial
        ? 0
        : Math.round(computedSubtotal * gstPercent) / 100
  const grandTotal = isFreeTrial ? 0 : Math.round((computedSubtotal + computedGst) * 100) / 100
  const monthlyRate =
    durationMonths > 0 && !isFreeTrial ? Math.round(computedSubtotal / durationMonths) : 0
  const statusLabel = isFreeTrial ? 'Free Trial' : 'Paid'
  const totalLabel = isFreeTrial ? 'Free' : fmtAmount(grandTotal, currencySymbol)

  return (
    <Html lang="en" dir="ltr">
      <Head />
      <Preview>
        ✅ Subscription confirmed — {planLabel} for {storeName || 'your store'}
      </Preview>
      <Body style={main}>
        <Container style={container}>
          {/* Brand header */}
          <Section style={brandBar}>
            <Img src={LOGO_URL} alt="SALEzy" width="160" style={logo} />
          </Section>

          <Section style={celebrateBadge}>
            <Text style={celebrateEmoji}>✅</Text>
            <Text style={celebrateLabel}>SUBSCRIPTION CONFIRMED</Text>
          </Section>

          <Heading style={h1}>
            {ownerName ? `Thank you, ${ownerName}!` : 'Thank you for subscribing!'}
          </Heading>

          <Text style={text}>
            Your <strong>{planLabel}</strong> subscription
            {storeName ? <> for <strong>{storeName}</strong></> : ''} is now
            active. You can find your e-bill below — keep it for your records.
          </Text>

          {/* Plan summary box */}
          <Section style={summaryBox}>
            <Row>
              <Column style={summaryCol}>
                <Text style={summaryLabel}>PLAN</Text>
                <Text style={summaryValue}>{planLabel}</Text>
              </Column>
              <Column style={summaryCol}>
                <Text style={summaryLabel}>DURATION</Text>
                <Text style={summaryValue}>
                  {durationMonths > 0 ? `${durationMonths} Months` : '—'}
                </Text>
              </Column>
            </Row>
            <Row style={{ marginTop: '14px' }}>
              <Column style={summaryCol}>
                <Text style={summaryLabel}>VALID FROM</Text>
                <Text style={summaryValue}>{startDate || '—'}</Text>
              </Column>
              <Column style={summaryCol}>
                <Text style={summaryLabel}>VALID UNTIL</Text>
                <Text style={summaryValue}>{endDate || '—'}</Text>
              </Column>
            </Row>
          </Section>

          <Section style={{ textAlign: 'center' as const, margin: '28px 0' }}>
            <Button style={button} href={loginUrl || `${SITE_URL}/admin/login`}>
              Go to Dashboard
            </Button>
          </Section>

          {/* ===== E-BILL / INVOICE ===== */}
          <Section style={invoiceWrap}>
            <Text style={invoiceTitle}>E-BILL / INVOICE</Text>

            {/* Invoice header */}
            <Row style={{ marginBottom: '18px' }}>
              <Column>
                <Text style={invoiceMetaLabel}>Invoice No</Text>
                <Text style={invoiceMetaValue}>{invoiceNumber || '—'}</Text>
              </Column>
              <Column align="right">
                <Text style={invoiceMetaLabel}>Date</Text>
                <Text style={invoiceMetaValue}>{invoiceDate || '—'}</Text>
              </Column>
            </Row>

            {/* Bill To / From */}
            <Row style={{ marginBottom: '18px' }}>
              <Column>
                <Text style={invoiceMetaLabel}>Bill To</Text>
                <Text style={billToName}>{storeName || 'Customer'}</Text>
                {storeEmail ? (
                  <Text style={billToSub}>{storeEmail}</Text>
                ) : null}
                <Text style={billToSub}>
                  Plan Tier:{' '}
                  <span style={{ fontWeight: 600, color: '#374151' }}>
                    {tierLabel}
                  </span>
                </Text>
                <Text style={billToSub}>
                  Status:{' '}
                  <span style={{ fontWeight: 700, color: ACCENT }}>
                    {statusLabel}
                  </span>
                </Text>
              </Column>
              <Column align="right">
                <Text style={invoiceMetaLabel}>From</Text>
                <Text style={billToName}>SALEzy by Bisionn</Text>
                <Text style={billToSub}>Retail Management Platform</Text>
                <Text style={billToSub}>support@bisionn.in</Text>
              </Column>
            </Row>

            {/* Items table header */}
            <Row style={tableHeaderRow}>
              <Column style={{ width: '55%' }}>
                <Text style={tableHeaderCell}>Description</Text>
              </Column>
              <Column style={{ width: '20%' }}>
                <Text style={tableHeaderCell}>Period</Text>
              </Column>
              <Column style={{ width: '25%' }} align="right">
                <Text style={tableHeaderCell}>Amount</Text>
              </Column>
            </Row>

            {/* Item row */}
            <Row style={tableRow}>
              <Column style={{ width: '55%' }}>
                <Text style={itemName}>{planLabel}</Text>
                {monthlyRate > 0 ? (
                  <Text style={itemSub}>
                    {fmtAmount(monthlyRate, currencySymbol)}/month
                  </Text>
                ) : null}
              </Column>
              <Column style={{ width: '20%' }}>
                <Text style={itemSub}>
                  {durationMonths > 0 ? `${durationMonths} mo` : '—'}
                </Text>
              </Column>
              <Column style={{ width: '25%' }} align="right">
                <Text style={itemAmount}>
                  {isFreeTrial ? 'Free' : fmtAmount(computedSubtotal, currencySymbol)}
                </Text>
              </Column>
            </Row>

            {/* Totals */}
            {!isFreeTrial && (
              <Section style={totalsBox}>
                <Row>
                  <Column>
                    <Text style={totalsLabel}>Subtotal</Text>
                  </Column>
                  <Column align="right">
                    <Text style={totalsValue}>
                      {fmtAmount(computedSubtotal, currencySymbol)}
                    </Text>
                  </Column>
                </Row>
                <Row>
                  <Column>
                    <Text style={totalsLabel}>GST ({gstPercent}%)</Text>
                  </Column>
                  <Column align="right">
                    <Text style={totalsValue}>{fmtAmount(computedGst, currencySymbol)}</Text>
                  </Column>
                </Row>
                <Row>
                  <Column>
                    <Text style={{ ...totalsLabel, fontWeight: 700, color: '#111827', fontSize: '14px' }}>Grand Total</Text>
                  </Column>
                  <Column align="right">
                    <Text style={{ ...totalsValue, fontWeight: 800, color: ACCENT, fontSize: '15px' }}>{fmtAmount(grandTotal, currencySymbol)}</Text>
                  </Column>
                </Row>
              </Section>
            )}

            {/* Footer band */}
            <Section style={invoiceFooterBand}>
              <Row>
                <Column>
                  <Text style={invoiceFooterLabel}>Payment</Text>
                  <Text style={invoiceFooterValue}>
                    {paymentMethod.toUpperCase()}
                  </Text>
                  {upiTransactionId ? (
                    <Text style={txnId}>{upiTransactionId}</Text>
                  ) : null}
                </Column>
                <Column align="right">
                  <Text style={invoiceFooterLabel}>Total Paid</Text>
                  <Text style={invoiceTotal}>{totalLabel}</Text>
                </Column>
              </Row>
            </Section>
          </Section>
          {/* ===== /E-BILL ===== */}

          <Text style={text}>
            Need help? Just reply to this email — our team is here to support
            you.
          </Text>

          <Text style={footer}>
            Cheers,
            <br />
            The {SITE_NAME} Team
          </Text>

          {/* Brand footer */}
          <Section style={brandFooter}>
            <hr style={brandFooterDivider} />
            <Img
              src={BISIONN_LOGO_URL}
              alt="Bisionn"
              width="120"
              style={brandFooterLogo}
            />
            <Text style={brandFooterCopy}>
              © 2025 SALEzy. All rights reserved.
            </Text>
            <a href="http://bleuaiofficial.in/" style={brandFooterLink}>
              POWERED BY BLEU CAPITAL
            </a>
          </Section>
        </Container>
      </Body>
    </Html>
  )
}

export const template = {
  component: SubscriptionConfirmationEmail,
  subject: (data: Record<string, any>) =>
    data?.planLabel
      ? `✅ Subscription Confirmed — ${data.planLabel} | SALEzy E-Bill`
      : '✅ Subscription Confirmed — Your SALEzy E-Bill',
  displayName: 'Subscription Confirmation + E-Bill',
  previewData: {
    ownerName: 'Rahul',
    storeName: 'SALEzy Electronics',
    storeEmail: 'owner@spicegarden.com',
    planLabel: 'Pro — 12 Months',
    tierLabel: 'Pro',
    durationMonths: 12,
    startDate: '22 Apr 2026',
    endDate: '22 Apr 2027',
    amount: 5549,
    subtotal: 4703,
    gstAmount: 846,
    gstPercent: 18,
    currencySymbol: '₹',
    paymentMethod: 'UPI',
    upiTransactionId: 'TXN1234567890',
    invoiceNumber: 'MFB-A1B2C3D4',
    invoiceDate: '22 Apr 2026',
    isFreeTrial: false,
    loginUrl: 'https://salezy.bisionn.in/admin/login',
  },
} satisfies TemplateEntry

/* ---------------- styles ---------------- */
const main = {
  backgroundColor: '#ffffff',
  fontFamily:
    'Inter, -apple-system, BlinkMacSystemFont, "Segoe UI", Arial, sans-serif',
}
const container = { padding: '32px 28px', maxWidth: '620px' }
const brandBar = { textAlign: 'center' as const, marginBottom: '24px' }
const logo = { height: 'auto', display: 'inline-block' }
const celebrateBadge = { textAlign: 'center' as const, margin: '0 0 16px' }
const celebrateEmoji = { fontSize: '40px', margin: '0 0 4px', lineHeight: '1' }
const celebrateLabel = {
  fontSize: '12px',
  fontWeight: '700' as const,
  letterSpacing: '3px',
  color: ACCENT,
  margin: '0',
}
const h1 = {
  fontSize: '24px',
  fontWeight: '700' as const,
  color: 'hsl(215, 28%, 17%)',
  margin: '0 0 18px',
  textAlign: 'center' as const,
}
const text = {
  fontSize: '15px',
  color: 'hsl(215, 16%, 47%)',
  lineHeight: '1.6',
  margin: '0 0 20px',
}
const summaryBox = {
  backgroundColor: FOOTER_BG,
  borderRadius: '12px',
  padding: '20px 24px',
  margin: '20px 0',
}
const summaryCol = { padding: '4px 8px' }
const summaryLabel = {
  fontSize: '11px',
  fontWeight: '700' as const,
  letterSpacing: '1.5px',
  color: ACCENT,
  margin: '0 0 4px',
}
const summaryValue = {
  fontSize: '15px',
  fontWeight: '600' as const,
  color: 'hsl(215, 28%, 17%)',
  margin: '0',
}
const button = {
  backgroundColor: ACCENT,
  color: '#ffffff',
  fontSize: '15px',
  fontWeight: '600' as const,
  borderRadius: '12px',
  padding: '14px 32px',
  textDecoration: 'none',
  display: 'inline-block',
}
const footer = {
  fontSize: '13px',
  color: 'hsl(215, 16%, 47%)',
  margin: '24px 0 0',
  lineHeight: '1.6',
}
/* invoice */
const invoiceWrap = {
  border: '1px solid #e5e7eb',
  borderRadius: '12px',
  padding: '24px',
  margin: '24px 0',
  backgroundColor: '#ffffff',
}
const invoiceTitle = {
  fontSize: '11px',
  fontWeight: '700' as const,
  letterSpacing: '3px',
  color: ACCENT,
  margin: '0 0 16px',
  textAlign: 'center' as const,
}
const invoiceMetaLabel = {
  fontSize: '10px',
  fontWeight: '700' as const,
  letterSpacing: '1.5px',
  color: '#9ca3af',
  margin: '0 0 4px',
}
const invoiceMetaValue = {
  fontSize: '14px',
  fontWeight: '600' as const,
  color: '#111827',
  margin: '0',
}
const billToName = {
  fontSize: '15px',
  fontWeight: '700' as const,
  color: '#111827',
  margin: '0 0 4px',
}
const billToSub = {
  fontSize: '12px',
  color: '#6b7280',
  margin: '2px 0',
  lineHeight: '1.5',
}
const tableHeaderRow = {
  borderBottom: '1px solid #e5e7eb',
  paddingBottom: '6px',
}
const tableHeaderCell = {
  fontSize: '10px',
  fontWeight: '700' as const,
  letterSpacing: '1.5px',
  color: '#9ca3af',
  margin: '0',
  textTransform: 'uppercase' as const,
}
const tableRow = {
  borderBottom: '1px solid #f3f4f6',
  paddingTop: '12px',
  paddingBottom: '12px',
}
const itemName = {
  fontSize: '14px',
  fontWeight: '600' as const,
  color: '#111827',
  margin: '0',
}
const itemSub = { fontSize: '12px', color: '#9ca3af', margin: '2px 0 0' }
const itemAmount = {
  fontSize: '15px',
  fontWeight: '700' as const,
  color: ACCENT,
  margin: '0',
}
const totalsBox = { marginTop: '12px', padding: '8px 0' }
const totalsLabel = { fontSize: '13px', color: '#6b7280', margin: '4px 0' }
const totalsValue = {
  fontSize: '13px',
  color: '#111827',
  fontWeight: '600' as const,
  margin: '4px 0',
}
const invoiceFooterBand = {
  marginTop: '16px',
  backgroundColor: FOOTER_BG,
  borderRadius: '8px',
  padding: '14px 18px',
}
const invoiceFooterLabel = {
  fontSize: '10px',
  fontWeight: '700' as const,
  letterSpacing: '1.5px',
  color: ACCENT,
  margin: '0 0 4px',
}
const invoiceFooterValue = {
  fontSize: '15px',
  fontWeight: '700' as const,
  color: '#1f2937',
  margin: '0',
  textTransform: 'uppercase' as const,
}
const txnId = {
  fontSize: '11px',
  color: '#6b7280',
  fontFamily: 'monospace',
  margin: '4px 0 0',
}
const invoiceTotal = {
  fontSize: '24px',
  fontWeight: '800' as const,
  color: ACCENT,
  margin: '0',
}
/* brand footer */
const brandFooter = {
  marginTop: '40px',
  padding: '24px 16px 8px',
  backgroundColor: '#ffffff',
  textAlign: 'center' as const,
}
const brandFooterDivider = {
  border: 'none',
  borderTop: '1px solid #e5e7eb',
  margin: '0 0 24px',
}
const brandFooterLogo = {
  display: 'block',
  margin: '0 auto 12px',
  height: 'auto',
}
const brandFooterCopy = {
  margin: '0 0 6px',
  fontSize: '12px',
  color: 'hsl(215, 16%, 47%)',
  textAlign: 'center' as const,
}
const brandFooterLink = {
  fontSize: '12px',
  fontWeight: 700,
  color: 'hsl(215, 28%, 17%)',
  textDecoration: 'none',
  letterSpacing: '2px',
}
