/// <reference types="npm:@types/react@18.3.1" />

import * as React from 'npm:react@18.3.1'
import {
  Body,
  Button,
  Container,
  Head,
  Heading,
  Hr,
  Html,
  Img,
  Link,
  Preview,
  Section,
  Text,
} from 'npm:@react-email/components@0.0.22'
import type { TemplateEntry } from './registry.ts'

const SITE_NAME = 'MENUfy by Bisionn'
const SITE_URL = 'https://menufy.bisionn.in'
const LOGO_URL =
  'https://lbewsqjhemkaifdfwebu.supabase.co/storage/v1/object/public/store-logos/menufy-logo.png'
const BISIONN_LOGO_URL =
  'https://lbewsqjhemkaifdfwebu.supabase.co/storage/v1/object/public/store-logos/bisionn-logo-clean.png'

const ACCENT = '#e94e3c'
const WARNING = '#f59e0b'
const URGENT = '#dc2626'

interface SubscriptionExpiryProps {
  ownerName?: string
  storeName?: string
  planLabel?: string
  tierLabel?: string
  endDate?: string
  daysLeft?: number
  isExpired?: boolean
  resubscribeUrl?: string
  loginUrl?: string
}

const SubscriptionExpiryEmail = ({
  ownerName,
  storeName = 'Your Store',
  planLabel = 'Subscription Plan',
  tierLabel = 'Starter',
  endDate = '',
  daysLeft = 0,
  isExpired = false,
  resubscribeUrl = `${SITE_URL}/subscription`,
  loginUrl = `${SITE_URL}/admin-login`,
}: SubscriptionExpiryProps) => {
  const accentColor = isExpired ? URGENT : daysLeft <= 1 ? URGENT : daysLeft <= 3 ? WARNING : ACCENT

  const headline = isExpired
    ? 'Your Subscription Has Expired'
    : daysLeft === 0
      ? 'Your Subscription Expires Today'
      : daysLeft === 1
        ? 'Your Subscription Expires Tomorrow'
        : `Your Subscription Expires in ${daysLeft} Days`

  const previewText = isExpired
    ? `${storeName} – Plan expired. Resubscribe to keep your store running.`
    : `${storeName} – Plan ends in ${daysLeft} day${daysLeft === 1 ? '' : 's'}. Renew now.`

  const greeting = ownerName ? `Hi ${ownerName},` : 'Hi there,'

  return (
    <Html lang="en" dir="ltr">
      <Head />
      <Preview>{previewText}</Preview>
      <Body style={main}>
        <Container style={container}>
          {/* Header */}
          <Section style={header}>
            <Img src={LOGO_URL} alt={SITE_NAME} width="160" style={logoImg} />
          </Section>

          {/* Alert Banner */}
          <Section style={{ ...alertBanner, backgroundColor: accentColor }}>
            <Text style={alertBadge}>
              {isExpired ? '⚠ ACTION REQUIRED' : '⏰ RENEWAL REMINDER'}
            </Text>
            <Heading style={alertHeading}>{headline}</Heading>
          </Section>

          {/* Body */}
          <Section style={bodySection}>
            <Text style={greetingText}>{greeting}</Text>
            <Text style={paragraph}>
              {isExpired ? (
                <>
                  Your <strong>{tierLabel}</strong> plan for{' '}
                  <strong>{storeName}</strong> has expired
                  {endDate ? ` on ${endDate}` : ''}. To avoid service
                  interruption and continue accessing your dashboard,
                  billing, menu, and orders — please renew now.
                </>
              ) : (
                <>
                  This is a friendly reminder that your{' '}
                  <strong>{tierLabel}</strong> plan for{' '}
                  <strong>{storeName}</strong> will expire
                  {endDate ? ` on ${endDate}` : ' soon'}. Renew today to
                  keep your store running without interruption.
                </>
              )}
            </Text>

            {/* Plan Details Card */}
            <Section style={planCard}>
              <Text style={planLabelText}>CURRENT PLAN</Text>
              <Text style={planNameText}>{planLabel}</Text>
              <Hr style={cardDivider} />
              <table style={detailTable}>
                <tbody>
                  <tr>
                    <td style={detailLabel}>Store</td>
                    <td style={detailValue}>{storeName}</td>
                  </tr>
                  <tr>
                    <td style={detailLabel}>Tier</td>
                    <td style={detailValue}>{tierLabel}</td>
                  </tr>
                  {endDate && (
                    <tr>
                      <td style={detailLabel}>
                        {isExpired ? 'Expired On' : 'Expires On'}
                      </td>
                      <td style={{ ...detailValue, color: accentColor, fontWeight: 700 }}>
                        {endDate}
                      </td>
                    </tr>
                  )}
                  {!isExpired && (
                    <tr>
                      <td style={detailLabel}>Time Left</td>
                      <td style={{ ...detailValue, color: accentColor, fontWeight: 700 }}>
                        {daysLeft === 0
                          ? 'Today'
                          : `${daysLeft} day${daysLeft === 1 ? '' : 's'}`}
                      </td>
                    </tr>
                  )}
                </tbody>
              </table>
            </Section>

            {/* CTA Button */}
            <Section style={ctaSection}>
              <Button href={resubscribeUrl} style={{ ...ctaButton, backgroundColor: accentColor }}>
                {isExpired ? 'Resubscribe Now' : 'Renew Subscription'}
              </Button>
              <Text style={ctaHelper}>
                Click the button above to choose a plan and pay securely.
              </Text>
              <Text style={fallbackLink}>
                Or copy this link:{' '}
                <Link href={resubscribeUrl} style={linkStyle}>
                  {resubscribeUrl}
                </Link>
              </Text>
            </Section>

            {/* What happens if not renewed */}
            <Section style={warningBox}>
              <Text style={warningTitle}>What happens if you don't renew?</Text>
              <Text style={warningItem}>• Dashboard access will be paused</Text>
              <Text style={warningItem}>• Digital menu and ordering will be disabled</Text>
              <Text style={warningItem}>• Billing & POS features will stop working</Text>
              <Text style={warningItem}>
                • Your data stays safe — resubscribe anytime to restore access
              </Text>
            </Section>

            <Text style={paragraph}>
              Need help choosing a plan or have questions? Just reply to this
              email — we're here to help.
            </Text>

            <Text style={signOff}>
              Warm regards,<br />
              <strong>The {SITE_NAME} Team</strong>
            </Text>
          </Section>

          {/* Brand Footer */}
          <Section style={footerSection}>
            <Hr style={footerDivider} />
            <Img
              src={BISIONN_LOGO_URL}
              alt="Bisionn"
              width="120"
              style={footerLogo}
            />
            <Text style={copyText}>© 2025 MENUfy. All rights reserved.</Text>
            <Link href="http://bleuaiofficial.in/" style={poweredBy}>
              POWERED BY BLEU
            </Link>
          </Section>
        </Container>
      </Body>
    </Html>
  )
}

export const template = {
  component: SubscriptionExpiryEmail,
  subject: (data: Record<string, any>) => {
    const store = data?.storeName || 'Your store'
    if (data?.isExpired) return `⚠ ${store} – Subscription expired, resubscribe now`
    const days = Number(data?.daysLeft ?? 0)
    if (days === 0) return `⏰ ${store} – Subscription expires today`
    if (days === 1) return `⏰ ${store} – Subscription expires tomorrow`
    return `⏰ ${store} – Subscription expires in ${days} days`
  },
  displayName: 'Subscription Expiring / Expired Alert',
  previewData: {
    ownerName: 'Rahul Sharma',
    storeName: 'Café Aurora',
    planLabel: 'Pro — 12 Months',
    tierLabel: 'Pro',
    endDate: '30 Apr 2026',
    daysLeft: 3,
    isExpired: false,
    resubscribeUrl: 'https://menufy.bisionn.in/subscription',
    loginUrl: 'https://menufy.bisionn.in/admin-login',
  },
} satisfies TemplateEntry

/* ============== Styles ============== */
const main = {
  backgroundColor: '#ffffff',
  fontFamily:
    "-apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, 'Helvetica Neue', Arial, sans-serif",
  margin: 0,
  padding: 0,
}
const container = {
  maxWidth: '600px',
  margin: '0 auto',
  backgroundColor: '#ffffff',
}
const header = {
  padding: '28px 24px 16px',
  textAlign: 'center' as const,
}
const logoImg = {
  display: 'block',
  margin: '0 auto',
  height: 'auto',
}
const alertBanner = {
  padding: '28px 24px',
  textAlign: 'center' as const,
  borderRadius: '12px',
  margin: '0 24px',
}
const alertBadge = {
  margin: '0 0 8px',
  fontSize: '12px',
  fontWeight: 700 as const,
  color: '#ffffff',
  letterSpacing: '2px',
  textAlign: 'center' as const,
}
const alertHeading = {
  margin: 0,
  fontSize: '24px',
  fontWeight: 700 as const,
  color: '#ffffff',
  textAlign: 'center' as const,
  lineHeight: 1.3,
}
const bodySection = {
  padding: '24px',
}
const greetingText = {
  fontSize: '16px',
  fontWeight: 600 as const,
  color: '#111827',
  margin: '0 0 12px',
}
const paragraph = {
  fontSize: '15px',
  color: '#374151',
  lineHeight: 1.65,
  margin: '0 0 20px',
}
const planCard = {
  backgroundColor: '#fafafa',
  border: '1px solid #e5e7eb',
  borderRadius: '12px',
  padding: '20px',
  margin: '8px 0 24px',
}
const planLabelText = {
  fontSize: '11px',
  fontWeight: 700 as const,
  color: '#6b7280',
  letterSpacing: '1.5px',
  margin: '0 0 4px',
}
const planNameText = {
  fontSize: '20px',
  fontWeight: 700 as const,
  color: '#111827',
  margin: 0,
}
const cardDivider = {
  borderColor: '#e5e7eb',
  margin: '16px 0',
}
const detailTable = {
  width: '100%',
  borderCollapse: 'collapse' as const,
}
const detailLabel = {
  fontSize: '13px',
  color: '#6b7280',
  padding: '6px 0',
  width: '40%',
}
const detailValue = {
  fontSize: '14px',
  color: '#111827',
  fontWeight: 500 as const,
  padding: '6px 0',
  textAlign: 'right' as const,
}
const ctaSection = {
  textAlign: 'center' as const,
  margin: '24px 0',
}
const ctaButton = {
  display: 'inline-block',
  padding: '14px 36px',
  borderRadius: '10px',
  color: '#ffffff',
  fontSize: '16px',
  fontWeight: 700 as const,
  textDecoration: 'none',
  textAlign: 'center' as const,
}
const ctaHelper = {
  fontSize: '13px',
  color: '#6b7280',
  margin: '12px 0 8px',
  textAlign: 'center' as const,
}
const fallbackLink = {
  fontSize: '12px',
  color: '#9ca3af',
  margin: '0',
  textAlign: 'center' as const,
  wordBreak: 'break-all' as const,
}
const linkStyle = {
  color: ACCENT,
  textDecoration: 'underline',
}
const warningBox = {
  backgroundColor: '#fffbeb',
  border: '1px solid #fde68a',
  borderRadius: '10px',
  padding: '16px 18px',
  margin: '20px 0',
}
const warningTitle = {
  fontSize: '14px',
  fontWeight: 700 as const,
  color: '#92400e',
  margin: '0 0 8px',
}
const warningItem = {
  fontSize: '13px',
  color: '#78350f',
  margin: '4px 0',
  lineHeight: 1.5,
}
const signOff = {
  fontSize: '14px',
  color: '#374151',
  margin: '24px 0 0',
  lineHeight: 1.6,
}
const footerSection = {
  marginTop: '20px',
  padding: '24px 16px 16px',
  backgroundColor: '#ffffff',
  textAlign: 'center' as const,
}
const footerDivider = {
  borderColor: '#e5e7eb',
  margin: '0 0 24px',
}
const footerLogo = {
  display: 'block',
  margin: '0 auto 12px',
  height: 'auto',
}
const copyText = {
  margin: '0 0 6px',
  fontSize: '12px',
  color: 'hsl(215, 16%, 47%)',
  textAlign: 'center' as const,
}
const poweredBy = {
  fontSize: '12px',
  fontWeight: 700 as const,
  color: 'hsl(215, 28%, 17%)',
  textDecoration: 'none',
  letterSpacing: '2px',
}
