/// <reference types="npm:@types/react@18.3.1" />

import * as React from 'npm:react@18.3.1'
import { Hr, Img, Link, Section, Text } from 'npm:@react-email/components@0.0.22'

const FOOTER_LOGO_URL =
  'https://salezy.bisionn.in/__l5e/assets-v1/fec83ce2-04b0-42f4-84bc-b8297b8bbd61/bisionn-original-email-footer.png'

export const BrandFooter = () => (
  <Section style={footerSection}>
    <Hr style={divider} />
    <Img
      src={FOOTER_LOGO_URL}
      alt="Bisionn"
      width="120"
      style={footerLogo}
    />
    <Text style={copyText}>© 2025 SALEzy. All rights reserved.</Text>
    <Link href="http://bleuaiofficial.in/" style={poweredBy}>
      POWERED BY BLEU CAPITAL
    </Link>
  </Section>
)

const footerSection = {
  marginTop: '40px',
  padding: '24px 16px 8px',
  backgroundColor: '#ffffff',
  textAlign: 'center' as const,
}
const divider = {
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
  fontWeight: '700' as const,
  color: 'hsl(215, 28%, 17%)',
  textDecoration: 'none',
  letterSpacing: '2px',
}
