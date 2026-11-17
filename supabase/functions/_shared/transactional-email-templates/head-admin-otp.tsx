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

const SITE_NAME = 'MEDIco by Bisionn'
const LOGO_URL = 'https://medico.bisionn.in/__l5e/assets-v1/c7e044a2-7542-46c0-a52d-081919e3357f/medico-email-logo.png'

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
          <Img src={LOGO_URL} alt="MEDIco" width="160" style={{ height: 'auto', display: 'inline-block' }} />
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
  backgroundColor: '#e3f8f9',
  border: '1px solid #b3e6e8',
  borderRadius: '12px',
  padding: '24px',
  margin: '24px 0',
  textAlign: 'center' as const,
}
const otpCode = {
  fontSize: '36px',
  fontWeight: '700' as const,
  letterSpacing: '8px',
  color: '#01a0a6',
  margin: 0,
  fontFamily: 'ui-monospace, SFMono-Regular, Menlo, Monaco, Consolas, monospace',
}
const footer = {
  fontSize: '13px',
  color: 'hsl(215, 16%, 47%)',
  margin: '32px 0 0',
}
