/// <reference types="npm:@types/react@18.3.1" />

import * as React from 'npm:react@18.3.1'
import {
  Body,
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
const LOGO_URL =
  'https://lbewsqjhemkaifdfwebu.supabase.co/storage/v1/object/public/store-logos/menufy-logo.png'
const BISIONN_LOGO_URL =
  'https://lbewsqjhemkaifdfwebu.supabase.co/storage/v1/object/public/store-logos/bisionn-logo-clean.png'

const ACCENT = '#c12534'
const SOFT_BG = '#fef2f2'

interface StoreCredential {
  name: string
  access_code: string
  admin_password?: string | null
}

interface AccessCodeRecoveryProps {
  ownerName?: string
  stores?: StoreCredential[]
}

const AccessCodeRecoveryEmail = ({
  ownerName,
  stores = [],
}: AccessCodeRecoveryProps) => {
  const greeting = ownerName ? `Hi ${ownerName},` : 'Hi there,'
  const count = stores.length

  return (
    <Html lang="en" dir="ltr">
      <Head />
      <Preview>
        Your MENUfy access {count === 1 ? 'code' : 'codes'} for{' '}
        {count === 1 ? stores[0]?.name || 'your store' : `${count} stores`}
      </Preview>
      <Body style={main}>
        <Container style={container}>
          <Section style={header}>
            <Img src={LOGO_URL} alt={SITE_NAME} width="160" style={logoImg} />
          </Section>

          <Section style={banner}>
            <Text style={badge}>🔑 ACCESS CODE RECOVERY</Text>
            <Heading style={alertHeading}>Your Store Access Details</Heading>
          </Section>

          <Section style={bodySection}>
            <Text style={greetingText}>{greeting}</Text>
            <Text style={paragraph}>
              We received a request to recover the access{' '}
              {count === 1 ? 'code' : 'codes'} for your MENUfy{' '}
              {count === 1 ? 'store' : 'stores'}. Below{' '}
              {count === 1 ? 'is the access code' : `are the access codes for all ${count} stores`}{' '}
              registered to your name.
            </Text>

            {stores.map((store, idx) => (
              <Section key={idx} style={storeCard}>
                <Text style={storeNameText}>{store.name}</Text>
                <Hr style={cardDivider} />
                <table style={detailTable}>
                  <tbody>
                    <tr>
                      <td style={detailLabel}>Access Code</td>
                      <td style={codeValue}>{store.access_code}</td>
                    </tr>
                    <tr>
                      <td style={detailLabel}>Password</td>
                      <td style={codeValue}>
                        {store.admin_password || store.access_code}
                      </td>
                    </tr>
                  </tbody>
                </table>
              </Section>
            ))}

            <Section style={warningBox}>
              <Text style={warningTitle}>Security Notice</Text>
              <Text style={warningItem}>
                • Keep these credentials private and secure.
              </Text>
              <Text style={warningItem}>
                • If you did not request this recovery, change your password
                immediately from the admin dashboard.
              </Text>
              <Text style={warningItem}>
                • Never share your access code with anyone you don't trust.
              </Text>
            </Section>

            <Text style={paragraph}>
              Need help? Just reply to this email — we're here to help.
            </Text>

            <Text style={signOff}>
              Warm regards,<br />
              <strong>The {SITE_NAME} Team</strong>
            </Text>
          </Section>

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
  component: AccessCodeRecoveryEmail,
  subject: (data: Record<string, any>) => {
    const count = Array.isArray(data?.stores) ? data.stores.length : 0
    if (count === 1) return `🔑 Your MENUfy access code for ${data.stores[0]?.name || 'your store'}`
    return `🔑 Your MENUfy access codes (${count} stores)`
  },
  displayName: 'Access Code Recovery',
  previewData: {
    ownerName: 'Rahul Sharma',
    stores: [
      { name: 'Café Aurora', access_code: 'CAF123', admin_password: 'CAF123' },
      { name: 'Aurora Express', access_code: 'AUR456', admin_password: 'secret' },
    ],
  },
} satisfies TemplateEntry

/* Styles */
const main = {
  backgroundColor: '#ffffff',
  fontFamily:
    "-apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, 'Helvetica Neue', Arial, sans-serif",
  margin: 0,
  padding: 0,
}
const container = { maxWidth: '600px', margin: '0 auto', backgroundColor: '#ffffff' }
const header = { padding: '28px 24px 16px', textAlign: 'center' as const }
const logoImg = { display: 'block', margin: '0 auto', height: 'auto' }
const banner = {
  padding: '28px 24px',
  textAlign: 'center' as const,
  borderRadius: '12px',
  margin: '0 24px',
  backgroundColor: ACCENT,
}
const badge = {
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
const bodySection = { padding: '24px' }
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
const storeCard = {
  backgroundColor: '#fafafa',
  border: '1px solid #e5e7eb',
  borderRadius: '12px',
  padding: '20px',
  margin: '8px 0 16px',
}
const storeNameText = {
  fontSize: '18px',
  fontWeight: 700 as const,
  color: '#111827',
  margin: 0,
}
const cardDivider = { borderColor: '#e5e7eb', margin: '12px 0' }
const detailTable = { width: '100%', borderCollapse: 'collapse' as const }
const detailLabel = {
  fontSize: '13px',
  color: '#6b7280',
  padding: '6px 0',
  width: '40%',
}
const codeValue = {
  fontSize: '16px',
  color: ACCENT,
  fontWeight: 700 as const,
  fontFamily: 'Menlo, Monaco, Consolas, monospace',
  letterSpacing: '2px',
  padding: '6px 0',
  textAlign: 'right' as const,
}
const warningBox = {
  backgroundColor: SOFT_BG,
  border: `1px solid ${ACCENT}`,
  borderRadius: '10px',
  padding: '16px 18px',
  margin: '20px 0',
}
const warningTitle = {
  fontSize: '14px',
  fontWeight: 700 as const,
  color: ACCENT,
  margin: '0 0 8px',
}
const warningItem = {
  fontSize: '13px',
  color: ACCENT,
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
const footerDivider = { borderColor: '#e5e7eb', margin: '0 0 24px' }
const footerLogo = { display: 'block', margin: '0 auto 12px', height: 'auto' }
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
