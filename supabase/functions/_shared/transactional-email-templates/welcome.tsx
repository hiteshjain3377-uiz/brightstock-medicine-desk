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
const SITE_URL = 'https://salezy.bisionn.in'
const LOGO_URL = 'https://salezy.bisionn.in/__l5e/assets-v1/a6e2e440-4d27-4188-b868-1dc8c37d035c/salezy-email-logo.png'

interface WelcomeEmailProps {
  name?: string
  storeName?: string
  loginUrl?: string
  accessCode?: string
  password?: string
}

const WelcomeEmail = ({ name, storeName, loginUrl, accessCode, password }: WelcomeEmailProps) => (
  <Html lang="en" dir="ltr">
    <Head />
    <Preview>🎉 Congratulations! {storeName || 'Your store'} is now live on {SITE_NAME}</Preview>
    <Body style={main}>
      <Container style={container}>
        <Section style={brandBar}>
          <Img src={LOGO_URL} alt="SALEzy" width="160" style={logo} />
        </Section>

        <Section style={celebrateBadge}>
          <Text style={celebrateEmoji}>🎉</Text>
          <Text style={celebrateLabel}>CONGRATULATIONS</Text>
        </Section>

        <Heading style={h1}>
          {name ? `${name}, your store is live!` : 'Your store is live!'}
        </Heading>

        <Text style={text}>
          We're thrilled to have you on board! Your store
          {storeName ? <> <strong>{storeName}</strong></> : ''} has been
          successfully created on <strong>{SITE_NAME}</strong> and is now ready
          to accept orders, manage menus, and grow your business.
        </Text>

        <Section style={featureBox}>
          <Text style={featureTitle}>Here's what you can do next:</Text>
          <Text style={featureItem}>• Set up your digital menu and categories</Text>
          <Text style={featureItem}>• Configure tables and QR codes</Text>
          <Text style={featureItem}>• Add staff counters and start billing</Text>
          <Text style={featureItem}>• Track orders and analytics in real time</Text>
        </Section>

        {(accessCode || password) && (
          <Section style={credentialsBox}>
            <Text style={credentialsTitle}>🔐 Your Login Credentials</Text>
            <Text style={credentialsNote}>
              Please save these securely. You'll need them to sign in to your dashboard.
            </Text>
            {accessCode && (
              <Text style={credentialRow}>
                <span style={credentialLabel}>Access Code:&nbsp;</span>
                <span style={credentialValue}>{accessCode}</span>
              </Text>
            )}
            {password && (
              <Text style={credentialRow}>
                <span style={credentialLabel}>Password:&nbsp;</span>
                <span style={credentialValue}>{password}</span>
              </Text>
            )}
          </Section>
        )}

        <Section style={{ textAlign: 'center' as const, margin: '32px 0' }}>
          <Button style={button} href={loginUrl || `${SITE_URL}/admin/login`}>
            Go to Dashboard
          </Button>
        </Section>

        <Text style={text}>
          Need help getting started? Just reply to this email — our team is here
          to support you every step of the way.
        </Text>

        <Text style={footer}>
          Cheers to your success,<br />
          The {SITE_NAME} Team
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
          <a href="http://bleuaiofficial.in/" style={brandFooterLink}>POWERED BY BLEU CAPITAL</a>
        </Section>
      </Container>
    </Body>
  </Html>
)

export const template = {
  component: WelcomeEmail,
  subject: (data: Record<string, any>) =>
    data?.storeName
      ? `🎉 Congratulations! ${data.storeName} is live on SALEzy`
      : '🎉 Congratulations! Your store is live on SALEzy',
  displayName: 'Store Created – Congratulations Email',
  previewData: {
    name: 'Rahul',
    storeName: 'SALEzy Electronics',
    loginUrl: 'https://salezy.bisionn.in/admin/login',
    accessCode: 'SPI-A1B2C3',
    password: 'SPI-A1B2C3',
  },
} satisfies TemplateEntry

const main = {
  backgroundColor: '#ffffff',
  fontFamily: 'Inter, -apple-system, BlinkMacSystemFont, "Segoe UI", Arial, sans-serif',
}
const container = { padding: '32px 28px', maxWidth: '560px' }
const brandBar = { textAlign: 'center' as const, marginBottom: '24px' }
const logo = { height: 'auto', display: 'inline-block' }
const celebrateBadge = {
  textAlign: 'center' as const,
  margin: '0 0 16px',
}
const celebrateEmoji = {
  fontSize: '44px',
  margin: '0 0 4px',
  lineHeight: '1',
}
const celebrateLabel = {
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
const featureBox = {
  backgroundColor: '#bfd7fa',
  borderRadius: '12px',
  padding: '20px 24px',
  margin: '24px 0',
}
const featureTitle = {
  fontSize: '14px',
  fontWeight: '600' as const,
  color: 'hsl(215, 28%, 17%)',
  margin: '0 0 12px',
}
const featureItem = {
  fontSize: '14px',
  color: 'hsl(215, 28%, 17%)',
  lineHeight: '1.8',
  margin: '0',
}
const button = {
  backgroundColor: '#003a77',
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
  margin: '32px 0 0',
  lineHeight: '1.6',
}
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
const credentialsBox = {
  backgroundColor: '#fffbeb',
  border: '1px solid #fcd34d',
  borderRadius: '12px',
  padding: '20px 24px',
  margin: '8px 0 24px',
}
const credentialsTitle = {
  fontSize: '15px',
  fontWeight: '700' as const,
  color: '#92400e',
  margin: '0 0 6px',
}
const credentialsNote = {
  fontSize: '13px',
  color: '#92400e',
  margin: '0 0 14px',
  lineHeight: '1.5',
}
const credentialRow = {
  fontSize: '14px',
  color: 'hsl(215, 28%, 17%)',
  margin: '6px 0',
  lineHeight: '1.6',
}
const credentialLabel = {
  fontWeight: '600' as const,
  color: 'hsl(215, 16%, 47%)',
}
const credentialValue = {
  fontFamily: 'ui-monospace, SFMono-Regular, Menlo, Monaco, Consolas, monospace',
  fontWeight: '700' as const,
  color: '#003a77',
  letterSpacing: '0.5px',
}
