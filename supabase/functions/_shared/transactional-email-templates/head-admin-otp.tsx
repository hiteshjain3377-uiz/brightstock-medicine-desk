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
  Section,
  Text,
} from 'npm:@react-email/components@0.0.22'
import type { TemplateEntry } from './registry.ts'
import { BrandFooter } from '../email-templates/_footer.tsx'

const SITE_NAME = 'SALEzy by Bisionn'
const LOGO_URL = 'https://salezy.bisionn.in/__l5e/assets-v1/a6e2e440-4d27-4188-b868-1dc8c37d035c/salezy-email-logo.png'

interface HeadAdminOtpProps {
  otp?: string
  expiresInMinutes?: number
}

const HeadAdminOtpEmail = ({ otp, expiresInMinutes = 10 }: HeadAdminOtpProps) => (
  <Html lang="en" dir="ltr">
    <Head />
    <Preview>Your Head Admin password reset code</Preview>
    <Body style={main}>
      <Container style={container}>
        <Section style={{ textAlign: 'center' as const, marginBottom: '24px' }}>
          <Img src={LOGO_URL} alt="SALEzy" width="160" style={{ height: 'auto', display: 'inline-block' }} />
        </Section>

        <Heading style={h1}>Head Admin Password Reset</Heading>

        <Text style={text}>
          A request was made to reset the Head Admin password on <strong>{SITE_NAME}</strong>.
          Use the verification code below to continue.
        </Text>

        <Section style={otpBox}>
          <Text style={otpCode}>{otp}</Text>
        </Section>

        <Text style={text}>
          This code expires in <strong>{expiresInMinutes} minutes</strong>. If you did not
          request this, please ignore this email and notify the team immediately.
        </Text>

        <Text style={footer}>— The {SITE_NAME} Team</Text>
        <BrandFooter />
      </Container>
    </Body>
  </Html>
)

export const template = {
  component: HeadAdminOtpEmail,
  subject: 'Your Head Admin password reset code',
  displayName: 'Head Admin – Password Reset OTP',
  previewData: { otp: '482915', expiresInMinutes: 10 },
} satisfies TemplateEntry

const main = {
  backgroundColor: '#ffffff',
  fontFamily: 'Inter, -apple-system, BlinkMacSystemFont, "Segoe UI", Arial, sans-serif',
}
const container = { padding: '32px 28px', maxWidth: '560px' }
const h1 = {
  fontSize: '24px',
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
const otpBox = {
  backgroundColor: '#bfd7fa',
  border: '1px solid #bfd7fa',
  borderRadius: '12px',
  padding: '24px',
  margin: '24px 0',
  textAlign: 'center' as const,
}
const otpCode = {
  fontSize: '36px',
  fontWeight: '700' as const,
  letterSpacing: '8px',
  color: '#003a77',
  margin: 0,
  fontFamily: 'ui-monospace, SFMono-Regular, Menlo, Monaco, Consolas, monospace',
}
const footer = {
  fontSize: '13px',
  color: 'hsl(215, 16%, 47%)',
  margin: '32px 0 0',
}
