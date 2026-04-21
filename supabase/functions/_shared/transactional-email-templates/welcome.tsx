/// <reference types="npm:@types/react@18.3.1" />

import * as React from 'npm:react@18.3.1'
import {
  Body,
  Button,
  Container,
  Head,
  Heading,
  Html,
  Preview,
  Section,
  Text,
} from 'npm:@react-email/components@0.0.22'
import type { TemplateEntry } from './registry.ts'

const SITE_NAME = 'MENUfy by Bisionn'
const SITE_URL = 'https://menufy.bisionn.in'

interface WelcomeEmailProps {
  name?: string
  storeName?: string
  loginUrl?: string
}

const WelcomeEmail = ({ name, storeName, loginUrl }: WelcomeEmailProps) => (
  <Html lang="en" dir="ltr">
    <Head />
    <Preview>Welcome to {SITE_NAME} — your store is ready!</Preview>
    <Body style={main}>
      <Container style={container}>
        <Section style={brandBar}>
          <Text style={brand}>MENU<span style={brandAccent}>fy</span></Text>
        </Section>

        <Heading style={h1}>
          {name ? `Welcome aboard, ${name}!` : 'Welcome aboard!'}
        </Heading>

        <Text style={text}>
          Thank you for joining <strong>{SITE_NAME}</strong>
          {storeName ? ` with ${storeName}` : ''}. Your store is now live and ready
          to accept orders, manage menus, and grow your business.
        </Text>

        <Section style={featureBox}>
          <Text style={featureTitle}>Here's what you can do next:</Text>
          <Text style={featureItem}>• Set up your digital menu and categories</Text>
          <Text style={featureItem}>• Configure tables and QR codes</Text>
          <Text style={featureItem}>• Add staff counters and start billing</Text>
          <Text style={featureItem}>• Track orders and analytics in real time</Text>
        </Section>

        <Section style={{ textAlign: 'center' as const, margin: '32px 0' }}>
          <Button style={button} href={loginUrl || `${SITE_URL}/admin/login`}>
            Go to Dashboard
          </Button>
        </Section>

        <Text style={text}>
          Need help getting started? Just reply to this email — our team is here
          for you.
        </Text>

        <Text style={footer}>
          Cheers,<br />
          The {SITE_NAME} Team
        </Text>
      </Container>
    </Body>
  </Html>
)

export const template = {
  component: WelcomeEmail,
  subject: (data: Record<string, any>) =>
    data?.storeName
      ? `Welcome to MENUfy — ${data.storeName} is ready!`
      : 'Welcome to MENUfy — your store is ready!',
  displayName: 'Store Welcome Email',
  previewData: {
    name: 'Rahul',
    storeName: 'Spice Garden Cafe',
    loginUrl: 'https://menufy.bisionn.in/admin/login',
  },
} satisfies TemplateEntry

const main = {
  backgroundColor: '#ffffff',
  fontFamily: 'Inter, -apple-system, BlinkMacSystemFont, "Segoe UI", Arial, sans-serif',
}
const container = { padding: '32px 28px', maxWidth: '560px' }
const brandBar = { textAlign: 'center' as const, marginBottom: '32px' }
const brand = {
  fontSize: '28px',
  fontWeight: '800' as const,
  color: 'hsl(215, 28%, 17%)',
  margin: '0',
  letterSpacing: '-0.5px',
}
const brandAccent = { color: 'hsl(354, 68%, 45%)' }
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
  backgroundColor: 'hsl(0, 75%, 97%)',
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
  backgroundColor: 'hsl(354, 68%, 45%)',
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
