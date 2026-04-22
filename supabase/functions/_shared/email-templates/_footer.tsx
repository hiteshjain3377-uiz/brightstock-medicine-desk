/// <reference types="npm:@types/react@18.3.1" />

import * as React from 'npm:react@18.3.1'
import { Img, Link, Section, Text } from 'npm:@react-email/components@0.0.22'

const FOOTER_LOGO_URL =
  'https://lbewsqjhemkaifdfwebu.supabase.co/storage/v1/object/public/store-logos/bisionn-email-footer.png'

export const BrandFooter = () => (
  <Section style={footerSection}>
    <Img
      src={FOOTER_LOGO_URL}
      alt="Bisionn"
      width="160"
      style={footerLogo}
    />
    <Text style={copyText}>© 2025 MENUfy. All rights reserved.</Text>
    <Link href="http://bleuaiofficial.in/" style={poweredBy}>
      POWERED BY BLEU
    </Link>
  </Section>
)

const footerSection = {
  marginTop: '40px',
  padding: '32px 24px 24px',
  backgroundColor: '#C62828',
  borderRadius: '20px',
  textAlign: 'center' as const,
}
const footerLogo = {
  display: 'block',
  margin: '0 auto 12px',
  height: 'auto',
}
const copyText = {
  margin: '0 0 6px',
  fontSize: '13px',
  color: 'rgba(255,255,255,0.85)',
  textAlign: 'center' as const,
}
const poweredBy = {
  fontSize: '13px',
  fontWeight: '700' as const,
  color: '#ffffff',
  textDecoration: 'none',
  letterSpacing: '2px',
}
