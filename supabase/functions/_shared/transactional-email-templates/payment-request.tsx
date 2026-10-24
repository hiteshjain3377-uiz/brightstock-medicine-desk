/// <reference types="npm:@types/react@18.3.1" />

import * as React from 'npm:react@18.3.1'
import {
  Body,
  Button,
  Container,
  Head,
  Heading,
  Html,
  Img,
  Preview,
  Section,
  Text,
} from 'npm:@react-email/components@0.0.22'
import type { TemplateEntry } from './registry.ts'

const SITE_NAME = 'SALEzy by Bisionn'
const LOGO_URL =
  'https://salezy.bisionn.in/__l5e/assets-v1/a6e2e440-4d27-4188-b868-1dc8c37d035c/salezy-email-logo.png'

interface PaymentRequestEmailProps {
  ownerName?: string
  storeName?: string
  planLabel?: string
  amount?: number
  currencySymbol?: string
  paymentUrl?: string
  expiresInHours?: number
}

const formatAmount = (amount?: number, sym = '₹') => {
  if (typeof amount !== 'number' || !isFinite(amount)) return `${sym}0.00`
  return `${sym}${amount.toLocaleString('en-IN', {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  })}`
}

const PaymentRequestEmail = ({
  ownerName,
  storeName,
  planLabel,
  amount,
  currencySymbol = '₹',
  paymentUrl,
  expiresInHours = 24,
}: PaymentRequestEmailProps) => (
  <Html lang="en" dir="ltr">
    <Head />
    <Preview>
      Complete your payment of {formatAmount(amount, currencySymbol)} to activate
      {storeName ? ` ${storeName}` : ' your store'} on SALEzy
    </Preview>
    <Body style={main}>
      <Container style={container}>
        <Section style={brandBar}>
          <Img src={LOGO_URL} alt="SALEzy" width="160" style={logo} />
        </Section>

        <Section style={badge}>
          <Text style={badgeLabel}>SECURE PAYMENT REQUEST</Text>
        </Section>

        <Heading style={h1}>
          {ownerName ? `${ownerName}, complete your payment` : 'Complete your payment'}
        </Heading>

        <Text style={text}>
          You're one step away from going live on <strong>{SITE_NAME}</strong>.
          Pay securely below to activate
          {storeName ? <> <strong>{storeName}</strong></> : ' your store'} and
          start accepting orders right away.
        </Text>

        <Section style={invoiceBox}>
          {planLabel && (
            <>
              <Text style={rowLabel}>PAYMENT FOR</Text>
              <Text style={rowValue}>{planLabel}</Text>
            </>
          )}
          {storeName && (
            <>
              <Text style={rowLabel}>STORE</Text>
              <Text style={rowValue}>{storeName}</Text>
            </>
          )}
          <div style={divider} />
          <Text style={rowLabel}>AMOUNT PAYABLE</Text>
          <Text style={amountValue}>{formatAmount(amount, currencySymbol)}</Text>
        </Section>

        {paymentUrl && (
          <Section style={{ textAlign: 'center' as const, margin: '8px 0 24px' }}>
            <Button style={button} href={paymentUrl}>
              Proceed to Pay
            </Button>
            <Text style={fallbackText}>
              Or copy this link:{' '}
              <a href={paymentUrl} style={fallbackLink}>{paymentUrl}</a>
            </Text>
          </Section>
        )}

        <Text style={noteText}>
          🔒 Payment is processed securely via Razorpay. Your store is created
          automatically once payment is confirmed. This link expires in{' '}
          {expiresInHours} hours.
        </Text>

        <Text style={footer}>
          Need help? Just reply to this email — the {SITE_NAME} team is here for
          you.
        </Text>

        <Section style={brandFooter}>
          <hr style={brandFooterDivider} />
          <Img
            src="https://salezy.bisionn.in/__l5e/assets-v1/e6a48392-8496-4a03-8cba-bb0d0a30bc3c/bisionn-email-footer-uploaded.png"
            alt="Bisionn"
            width="120"
            style={brandFooterLogo}
          />
          <Text style={brandFooterCopy}>© 2025 SALEzy. All rights reserved.</Text>
          <a href="http://bleuaiofficial.in/" style={brandFooterLink}>
            POWERED BY BLEU CAPITAL
          </a>
        </Section>
      </Container>
    </Body>
  </Html>
)

export const template = {
  component: PaymentRequestEmail,
  subject: (data: Record<string, any>) => {
    const sym = data?.currencySymbol || '₹'
    const amt = formatAmount(data?.amount, sym)
    return `Complete your payment ${amt} — SALEzy Store Registration`
  },
  displayName: 'Store Registration – Payment Request',
  previewData: {
    ownerName: 'Rahul',
    storeName: 'SALEzy Electronics',
    planLabel: 'Starter — 3 Months · Store Registration',
    amount: 1788,
    currencySymbol: '₹',
    paymentUrl: 'https://rzp.io/l/sample-link',
    expiresInHours: 24,
  },
} satisfies TemplateEntry

const main = {
  backgroundColor: '#ffffff',
  fontFamily:
    'Inter, -apple-system, BlinkMacSystemFont, "Segoe UI", Arial, sans-serif',
}
const container = { padding: '32px 28px', maxWidth: '560px' }
const brandBar = { textAlign: 'center' as const, marginBottom: '24px' }
const logo = { height: 'auto', display: 'inline-block' }
const badge = { textAlign: 'center' as const, margin: '0 0 12px' }
const badgeLabel = {
  fontSize: '12px',
  fontWeight: '700' as const,
  letterSpacing: '3px',
  color: '#003a77',
  margin: '0',
}
const h1 = {
  fontSize: '26px',
  fontWeight: '700' as const,
  color: 'hsl(215, 28%, 17%)',
  margin: '0 0 20px',
  textAlign: 'center' as const,
}
const text = {
  fontSize: '15px',
  color: 'hsl(215, 16%, 47%)',
  lineHeight: '1.6',
  margin: '0 0 20px',
}
const invoiceBox = {
  backgroundColor: '#bfd7fa',
  borderRadius: '12px',
  padding: '20px 24px',
  margin: '24px 0',
}
const rowLabel = {
  fontSize: '11px',
  fontWeight: '700' as const,
  letterSpacing: '1.5px',
  color: 'hsl(215, 16%, 47%)',
  margin: '8px 0 2px',
}
const rowValue = {
  fontSize: '15px',
  fontWeight: '600' as const,
  color: 'hsl(215, 28%, 17%)',
  margin: '0 0 8px',
}
const amountValue = {
  fontSize: '24px',
  fontWeight: '700' as const,
  color: '#003a77',
  margin: '0',
}
const divider = {
  borderTop: '1px dashed #bfd7fa',
  margin: '14px 0 10px',
}
const button = {
  backgroundColor: '#003a77',
  color: '#ffffff',
  fontSize: '15px',
  fontWeight: '600' as const,
  borderRadius: '12px',
  padding: '14px 36px',
  textDecoration: 'none',
  display: 'inline-block',
}
const fallbackText = {
  fontSize: '12px',
  color: 'hsl(215, 16%, 47%)',
  margin: '14px 0 0',
  wordBreak: 'break-all' as const,
}
const fallbackLink = {
  color: '#003a77',
  textDecoration: 'underline',
}
const noteText = {
  fontSize: '13px',
  color: 'hsl(215, 16%, 47%)',
  lineHeight: '1.6',
  margin: '0 0 16px',
  textAlign: 'center' as const,
}
const footer = {
  fontSize: '13px',
  color: 'hsl(215, 16%, 47%)',
  margin: '24px 0 0',
  lineHeight: '1.6',
}
const brandFooter = {
  marginTop: '40px',
  padding: '24px 16px 8px',
  textAlign: 'center' as const,
}
const brandFooterDivider = {
  border: 'none',
  borderTop: '1px solid #e5e7eb',
  margin: '0 0 24px',
}
const brandFooterLogo = { display: 'block', margin: '0 auto 12px', height: 'auto' }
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
