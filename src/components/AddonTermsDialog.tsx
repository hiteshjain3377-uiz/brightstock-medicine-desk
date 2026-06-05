import { useState, ReactNode } from "react";
import { Info } from "lucide-react";
import { Dialog, DialogContent, DialogHeader, DialogTitle } from "@/components/ui/dialog";


interface AddonTermsDialogProps {
  title: string;
  effectiveDate?: string;
  sections: { heading: string; body: ReactNode }[];
  triggerClassName?: string;
  variant?: "destructive" | "emerald" | "neutral";
  compact?: boolean;
  label?: string;
}

export const AddonTermsDialog = ({
  title,
  effectiveDate = "April 22, 2026",
  sections,
  variant = "destructive",
  compact = false,
  label = "Terms",
}: AddonTermsDialogProps) => {
  const [open, setOpen] = useState(false);

  const styles =
    variant === "emerald"
      ? "bg-emerald-50 hover:bg-emerald-100 text-emerald-600 border-transparent"
      : variant === "neutral"
      ? "border border-border bg-background hover:bg-muted text-foreground"
      : "border border-destructive/30 bg-destructive/10 hover:bg-destructive/20 text-destructive";

  return (
    <>
      {compact ? (
        <button
          type="button"
          onClick={(e) => { e.stopPropagation(); setOpen(true); }}
          aria-label={`${title} information`}
          title={label}
          className={`inline-flex items-center justify-center w-6 h-6 rounded-full transition-colors ${styles}`}
        >
          <Info className="w-3.5 h-3.5" />
        </button>
      ) : (
        <button
          type="button"
          onClick={() => setOpen(true)}
          aria-label={`${title} information`}
          className={`mt-5 ml-2 inline-flex items-center gap-2 rounded-full transition-colors px-4 py-2 text-xs font-bold uppercase tracking-widest ${styles}`}
        >
          <Info className="w-3.5 h-3.5" />
          {label}
        </button>
      )}

      <Dialog open={open} onOpenChange={setOpen}>
        <DialogContent className="max-w-2xl">
          <DialogHeader>
            <DialogTitle>{title}</DialogTitle>
            <p className="text-xs text-muted-foreground mt-1">Effective Date: {effectiveDate}</p>
          </DialogHeader>
          <div
            className="max-h-[70vh] overflow-y-auto overscroll-contain pr-4"
            onWheel={(e) => e.stopPropagation()}
          >
            <div className="space-y-5 text-sm text-foreground/90 leading-relaxed">
              {sections.map((s, i) => (
                <section key={i}>
                  <h3 className="font-semibold text-foreground mb-1.5">{s.heading}</h3>
                  <div className="text-muted-foreground whitespace-pre-line">{s.body}</div>
                </section>
              ))}
            </div>
          </div>
        </DialogContent>
      </Dialog>
    </>
  );
};

export const LOYALTY_TERMS = {
  title: "Loyalty Program Terms & Conditions",
  sections: [
    {
      heading: "Overview",
      body: `These Loyalty Program Terms and Conditions ("Loyalty Terms") govern the use of loyalty and rewards programs offered by Businesses through software powered by Bisionn. "Business" means any merchant, retailer, restaurant, hotel, gym, clinic, salon, service provider, organization, company, or other commercial entity using Bisionn's services. By participating in a Loyalty Program offered through a Bisionn-powered platform, customers agree to these Loyalty Terms.`,
    },
    {
      heading: "1. Loyalty Program Overview",
      body: `Enables Businesses to offer customer rewards, incentives, membership benefits, and loyalty programs. Customers may become eligible for rewards after a specified number of purchases, visits, bookings, orders, transactions, referrals, memberships, or other qualifying activities (e.g., buy 5 items get a discount on the 6th, complete 10 orders for a free item). All loyalty rules, reward structures, and eligibility requirements are determined solely by the respective Business.`,
    },
    {
      heading: "2. Business-Owned Programs",
      body: `All Loyalty Programs are created, operated, administered and managed exclusively by the respective Business. Bisionn does not own, operate, manage, control, or guarantee any Business Loyalty Program and solely provides software infrastructure.`,
    },
    {
      heading: "3. Business Ownership of Customer Data",
      body: `All customer information (names, phone numbers, purchase history, loyalty records, reward eligibility, transaction history, membership activity) is collected, maintained and controlled solely by the respective Business. Bisionn does not own, sell, rent, share, or commercially exploit customer information.`,
    },
    {
      heading: "4. Customer Data Processing",
      body: `The Business is solely responsible for maintaining customer records. Bisionn acts solely as a software and technology provider and does not maintain customer databases for independent marketing, advertising, or resale. Processing by Bisionn is limited to providing the requested software functionality.`,
    },
    {
      heading: "5. Loyalty Rewards",
      body: `Rewards may include discounts, complimentary products or services, promotional credits, vouchers, exclusive offers, membership benefits, special privileges, bonus points and loyalty incentives. Nature, value, availability and eligibility are determined solely by the Business.`,
    },
    {
      heading: "6. Reward Eligibility",
      body: `The Business is solely responsible for determining how rewards are earned, qualification criteria, redemption requirements, expiration periods, program limitations, eligible products/services, membership tiers, and reward calculations. Bisionn does not verify or determine eligibility.`,
    },
    {
      heading: "7. Reward Redemption",
      body: `All rewards must be redeemed in accordance with the Business's rules. The Business may refuse redemption where eligibility is not met, limit availability, modify conditions, restrict promotional rewards, and verify eligibility. Bisionn has no involvement in reward approval, validation, or redemption decisions.`,
    },
    {
      heading: "8. Program Modifications",
      body: `Businesses may change loyalty rules, modify reward structures, adjust qualification requirements, add or remove benefits, introduce new categories, or suspend or discontinue programs. Bisionn shall not be liable for any changes made to a Loyalty Program.`,
    },
    {
      heading: "9. Suspension or Termination",
      body: `A Business may suspend, restrict, or terminate participation where fraudulent activity is suspected, benefits are abused, false information is provided, rules are violated, or unauthorized activity is detected. The Business remains solely responsible for such decisions.`,
    },
    {
      heading: "10. Business Responsibilities",
      body: `The Business is solely responsible for program administration, reward fulfillment, eligibility determinations, customer communications, inventory, marketing, dispute resolution, and legal compliance. Bisionn is not responsible for ensuring delivery of promised rewards.`,
    },
    {
      heading: "11. Business Closure or Operational Changes",
      body: `If a Business closes, changes ownership, ceases activities, is sold, merges, or discontinues its Loyalty Program, Bisionn shall not be responsible for unredeemed rewards, lost benefits, expired rewards, compensation claims, reimbursement requests or point balances. All claims must be directed to the Business.`,
    },
    {
      heading: "12. Limitation of Liability",
      body: `To the fullest extent permitted by law, Bisionn shall not be liable for loyalty disputes, redemption disputes, incorrect calculations, expired rewards, refusal to honor rewards, business closure or insolvency, customer dissatisfaction, program modifications, customer data maintained by Businesses, or balance disputes. Any claims must be directed solely to the Business.`,
    },
    {
      heading: "13. No Agency Relationship",
      body: `Nothing creates any partnership, agency, joint venture, fiduciary, employment, or representative relationship between Bisionn and any Business or customer. Bisionn acts solely as a software and technology service provider.`,
    },
    {
      heading: "14. Acceptance",
      body: `By participating, customers acknowledge the Program is operated solely by the Business; rules are determined by the Business; customer data is managed by the Business; Bisionn acts solely as a software provider; Bisionn does not guarantee rewards, discounts, benefits, points or redemption; and complaints must be directed to the Business.`,
    },
  ],
};

export const WALLET_TERMS = {
  title: "Virtual Wallet Terms & Conditions",
  sections: [
    {
      heading: "Overview",
      body: `These Virtual Wallet Terms govern the use of the Virtual Wallet feature provided through software operated by Bisionn Technology Pvt. Ltd. "Business" means any merchant, retailer, restaurant, hotel, gym, clinic, salon, service provider, organization, company or other commercial entity using Bisionn's services.`,
    },
    {
      heading: "1. Feature Overview",
      body: `Enables customers to maintain a stored balance with a specific Business. Balances may be used as a payment method for eligible purchases from that Business, subject to its policies. Intended solely to facilitate transactions between customers and participating Businesses.`,
    },
    {
      heading: "2. Business Ownership and Control of Funds",
      body: `All funds added to a Virtual Wallet are received, owned, controlled and managed solely by the respective Business. Bisionn does not receive, hold, store, safeguard, manage, invest, control, or possess customer funds at any time. The financial relationship exists exclusively between the customer and the Business.`,
    },
    {
      heading: "3. Not a Banking, Financial, or Payment Service",
      body: `Bisionn is not a bank, financial institution, PPI issuer, e-wallet provider, digital wallet operator, money transfer service, payment aggregator, custodian of funds, or deposit-taking institution. Nothing in these Terms creates a banking, deposit, investment, payment, or custodial relationship between Bisionn and any customer.`,
    },
    {
      heading: "4. Business-Specific Usage",
      body: `Balances are associated only with the specific Business where created or funded. Unless expressly permitted by the Business: balances cannot be transferred to another Business or customer, redeemed for cash, or exchanged for other stored value. Each Business operates its own independent program.`,
    },
    {
      heading: "5. Funding and Recharge",
      body: `Customers may add funds using payment methods accepted by the Business. Upon successful payment the amount is credited to the Business-maintained balance and funds are transferred directly to the Business. Bisionn does not own, retain, or benefit from customer funds except for separately agreed software fees payable by the Business.`,
    },
    {
      heading: "6. Balance Usage",
      body: `Balances may be used to purchase eligible products/services or redeem authorized benefits. The Business determines eligible purchases, promotional offers, redemption policies, usage limitations and transaction restrictions.`,
    },
    {
      heading: "7. Refunds and Cancellations",
      body: `All requests relating to balances, recharges, refunds, credits or redemption disputes must be directed to the Business. Bisionn does not issue refunds, approve or reject refunds, determine eligibility, or control Business refund policies.`,
    },
    {
      heading: "8. Expiry, Rewards, and Promotional Credits",
      body: `Businesses may establish policies for wallet validity periods, bonus balances, promotional credits, loyalty rewards, and expiration. Bisionn is not responsible for expired balances, rewards, promotional credits or loyalty programs.`,
    },
    {
      heading: "9. Transaction Records",
      body: `Records may include recharges, credits, debits, refunds, adjustments and promotional credits. Customers should review history regularly and report any discrepancy directly to the Business within a reasonable period.`,
    },
    {
      heading: "10. Business Responsibilities",
      body: `The Business is solely responsible for balances, accounting, customer funds, recharge collections, refund processing, tax compliance, consumer protection, regulatory compliance and customer communications. Bisionn acts solely as a software and technology provider.`,
    },
    {
      heading: "11. Fraud Prevention and Security",
      body: `Businesses may suspend, investigate, restrict or terminate Virtual Wallet usage where fraudulent, abusive, unauthorized or suspicious activity is suspected. Bisionn may provide software-generated transaction records where available but is not responsible for investigating or resolving disputes.`,
    },
    {
      heading: "12. Limitation of Liability",
      body: `Bisionn shall not be liable for loss of balances, Business insolvency or closure, refusal to honor balances, refund disputes, customer-Business disputes, unauthorized Business actions, service interruptions, or losses from Business policies. All claims must be directed solely to the Business.`,
    },
    {
      heading: "13. Changes to Programs",
      body: `Businesses may modify, suspend, restrict or discontinue their programs at their discretion, subject to law. Bisionn may modify software functionality without affecting ownership of customer funds.`,
    },
    {
      heading: "14. Acceptance",
      body: `By funding, accessing or using a Virtual Wallet, the customer agrees that funds are paid directly to the Business; the Business owns and controls the program; Bisionn acts solely as a software provider; Bisionn does not hold or manage customer funds; Bisionn is not a bank, financial institution, or wallet issuer; and all claims must be directed to the Business.`,
    },
  ],
};

export const WHATSAPP_BILL_TERMS = {
  title: "WhatsApp Bill Sharing Terms & Conditions",
  sections: [
    {
      heading: "Overview",
      body: `These Terms govern the use of the WhatsApp Bill Sharing feature provided through software powered by Bisionn. "Business" means any merchant, retailer, restaurant, hotel, gym, clinic, salon, service provider, organization, company or other commercial entity using Bisionn's services.`,
    },
    {
      heading: "1. Feature Overview",
      body: `Enables Businesses to send digital invoices, bills, receipts, order summaries, payment confirmations and transaction-related communications directly to customers through WhatsApp. Intended as a convenient, efficient, paperless method of customer communication.`,
    },
    {
      heading: "2. Business Ownership of Customer Data",
      body: `All customer information (names, mobile numbers, WhatsApp numbers, purchase history, billing information, invoice details, transaction records) remains the sole property of the respective Business. Bisionn does not own, purchase, sell, rent, share, license or commercially exploit customer information.`,
    },
    {
      heading: "3. Customer Data Processing and Storage",
      body: `The Business is solely responsible for collecting, maintaining and managing customer information. Bisionn does not maintain or use customer databases for independent marketing, advertising, resale or commercial exploitation. Any processing is limited to providing the requested software functionality.`,
    },
    {
      heading: "4. Nature of Communications",
      body: `Intended primarily for transactional communications: bills, invoices, receipts, order confirmations, payment confirmations, purchase summaries, service confirmations and transaction notifications. The Business is responsible for ensuring all communications comply with applicable laws and platform requirements.`,
    },
    {
      heading: "5. Business Responsibilities",
      body: `The Business is solely responsible for accuracy of invoices/bills/receipts, accuracy of customer contact info, obtaining customer consent where required, compliance with privacy and data protection laws, consumer protection laws, telecommunications regulations, WhatsApp Business policies, and message content. Bisionn does not review or approve content.`,
    },
    {
      heading: "6. No Ownership of Customer Relationships",
      body: `Nothing grants Bisionn any ownership rights over a Business's customers, customer relationships, goodwill or communications. All customer relationships remain exclusively between the Business and its customers.`,
    },
    {
      heading: "7. No Direct Customer Marketing",
      body: `Unless expressly authorized in writing by the Business, Bisionn shall not use customer contact information obtained through this feature to directly market, advertise, promote or sell products or services to the Business's customers.`,
    },
    {
      heading: "8. Limitation of Liability",
      body: `Bisionn shall not be liable for incorrect invoices/bills/receipts, customer information submitted by Businesses, privacy disputes, message delivery failures or delays, third-party service interruptions, customer communication disputes, WhatsApp account restrictions, complaints arising from Business communications, or losses from inaccurate customer info. All claims must be directed solely to the Business.`,
    },
    {
      heading: "9. Suspension of Service",
      body: `Bisionn may suspend, restrict or terminate access where fraudulent activity is suspected, applicable laws are violated, platform abuse is detected, third-party requirements necessitate action, or use presents security, legal or operational risks.`,
    },
    {
      heading: "10. Acceptance",
      body: `By using the feature, the Business agrees that customer data belongs exclusively to the Business; the Business is responsible for consents and legal compliance; Bisionn acts solely as a software provider; Bisionn does not own, control, sell or commercially exploit customer contact information; and customer relationships remain exclusively between the Business and its customers.`,
    },
  ],
};

export const LOCAL_PLAN_TERMS = {
  title: "Local Plan Terms & Conditions",
  sections: [
    {
      heading: "Overview",
      body: `These Local Plan Terms and Conditions ("Local Plan Terms") govern the use of the Local Plan offered through software powered by Bisionn. By subscribing to, activating, or using the Local Plan, the user agrees to be bound by these Terms.`,
    },
    {
      heading: "1. Local Plan Overview",
      body: `The Local Plan is designed for businesses that prefer to operate the software entirely on a single device without cloud-based data storage.\n\n• Data is stored locally within the user's browser and device.\n• Data is not synchronized with cloud servers.\n• Data is not shared across multiple devices.\n• The software is intended for use on one device at a time.\n• Internet connectivity may not be required for core functionality after setup.\n\nThe Local Plan is provided as a local-storage-based software solution and differs from cloud-hosted plans.`,
    },
    {
      heading: "2. Local Data Storage",
      body: `All business data generated through the Local Plan — including sales records, billing information, customer information, inventory records, product catalogs, orders, reports, and settings — is stored locally on the user's device and browser. Bisionn does not maintain a cloud copy, backup copy, recovery copy, or secondary copy of such data.`,
    },
    {
      heading: "3. No Cloud Backup",
      body: `The Local Plan does not include cloud storage or cloud backup services unless expressly stated otherwise. Data is not automatically backed up by Bisionn, is not replicated to Bisionn servers, cannot be restored by Bisionn if lost, and Bisionn has no access to locally stored business data.`,
    },
    {
      heading: "4. Single Device Limitation",
      body: `The Local Plan is intended for operation on a single device. Data remains tied to the device and browser where it was originally stored. Accessing the software from another device may not provide access to existing data. Device replacement may result in loss of access to locally stored records unless independently backed up by the user.`,
    },
    {
      heading: "5. Events That May Cause Permanent Data Loss",
      body: `The following events may permanently delete or corrupt locally stored data: browser cache clearing, browser storage clearing, browser reset/reinstallation, OS reinstallation, device formatting, device loss or theft, hard drive failure, device corruption, malware attacks, hardware malfunction, software conflicts, user error, factory reset, and accidental deletion. Such events may result in irreversible data loss.`,
    },
    {
      heading: "6. User Responsibility for Data Protection",
      body: `The user is solely responsible for protecting their device, maintaining data backups, exporting records, securing access credentials, maintaining antivirus and device security, and ensuring proper device maintenance. Users are encouraged to regularly create independent backups of important business data.`,
    },
    {
      heading: "7. No Data Recovery Obligation",
      body: `Because Bisionn does not store Local Plan data on its servers, Bisionn cannot recover, restore, reconstruct, retrieve, or replace data lost from a user's device. The user expressly acknowledges that lost data may be permanently unrecoverable.`,
    },
    {
      heading: "8. No Liability for Data Loss",
      body: `To the fullest extent permitted by law, Bisionn shall not be liable for loss of business data, corrupted records, missing invoices, missing customer information, lost inventory or sales records, device failures, browser-related data loss, OS or hardware failures, user mistakes, third-party software interference, or any direct or indirect losses resulting from data loss. The user assumes full responsibility for risks associated with local-only data storage.`,
    },
    {
      heading: "9. No Business Continuity Guarantee",
      body: `Bisionn does not guarantee uninterrupted access to locally stored data. Device-related failures may impact business operations. Bisionn shall not be responsible for business interruption, loss of revenue, loss of profits, or operational disruptions resulting from local data loss.`,
    },
    {
      heading: "10. Upgrade to Cloud-Based Plans",
      body: `Users who require multi-device access, cloud synchronization, remote access, centralized storage, or enhanced backup protection should consider upgrading to a cloud-enabled plan where available.`,
    },
    {
      heading: "11. Limitation of Liability",
      body: `To the maximum extent permitted by applicable law, Bisionn's total liability relating to the Local Plan shall be limited to the amount paid by the user for the Local Plan during the preceding twelve (12) months. Under no circumstances shall Bisionn be liable for loss of data, profits, business opportunities, business interruption, or consequential or indirect damages arising from local storage failures.`,
    },
    {
      heading: "12. Acceptance",
      body: `By subscribing to or using the Local Plan, the user expressly acknowledges and agrees that: data is stored locally on the user's device and browser; Bisionn does not maintain a cloud backup; Bisionn cannot recover lost data; browser resets, device failures, or storage clearing may permanently delete data; the user is solely responsible for creating backups and protecting business information; and Bisionn shall not be liable for any loss, corruption, or deletion of locally stored data.`,
    },
  ],
};
