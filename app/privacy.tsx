import React from "react";
import {
  InlineLink,
  LegalBullets,
  LegalPageShell,
  LegalParagraph,
  LegalSection,
  LegalTitle,
  MailLink,
  Strong,
} from "@/components/legal/LegalPageShell";

export default function PrivacyScreen() {
  return (
    <LegalPageShell>
      <LegalTitle title="Privacy Policy" updated="Last updated: December 2026" />

      <LegalSection title="1. Information We Collect">
        <LegalParagraph>
          We collect information you provide directly to us, including:
        </LegalParagraph>
        <LegalBullets
          items={[
            "Account information (email, username, display name)",
            "Profile information (bio, avatar, location)",
            "Content you post (posts, comments, messages)",
            "Usage data (interactions, preferences)",
            "Device information (browser type, IP address, operating system)",
          ]}
        />
      </LegalSection>

      <LegalSection title="2. How We Use Your Information">
        <LegalParagraph>
          We use the information we collect to:
        </LegalParagraph>
        <LegalBullets
          items={[
            "Provide, maintain, and improve our services",
            "Personalize your experience on the platform",
            "Send you notifications and updates",
            "Process premium subscriptions, group memberships, and account feature upgrades",
            "Detect and prevent fraud, abuse, and policy violations",
            "Comply with legal obligations",
            "Enforce our Terms & Conditions and Community Guidelines",
          ]}
        />
      </LegalSection>

      <LegalSection title="3. Payment Data">
        <LegalParagraph>
          When you purchase premium subscriptions, group memberships, or account
          feature upgrades, we collect and process the following payment-related
          information:
        </LegalParagraph>
        <LegalBullets
          items={[
            <>
              <Strong>Transaction identifiers</Strong> (order IDs, payment
              reference numbers)
            </>,
            <>
              <Strong>Transaction amounts</Strong> and currency parameters
            </>,
            <>
              <Strong>Transaction status</Strong> (success, failure, pending)
            </>,
            <>
              <Strong>Distribution preference metrics</Strong> (as verified and
              provided by you)
            </>,
            <>
              <Strong>Timestamps</Strong> of all processed items
            </>,
          ]}
        />
        <LegalParagraph>
          <Strong>Important:</Strong> Paid checkout and in-app payments are{" "}
          <Strong>currently disabled</Strong> on Postrama. Postrama does{" "}
          <Strong>not</Strong> collect, store, or process credit/debit card
          numbers, CVV codes, UPI PINs, net banking passwords, or personal bank
          credentials. If paid features are re-enabled in the future, all
          payment processing will be handled by authorized, PCI-DSS compliant
          third-party gateways disclosed prior to any transaction.
        </LegalParagraph>
        <LegalParagraph>
          Any future payment data will be used solely for processing
          transactions, preventing fraud, resolving disputes, and complying with
          applicable financial regulations.
        </LegalParagraph>
      </LegalSection>

      <LegalSection title="4. Data Sharing & Third-Party Services">
        <LegalParagraph>
          We do not sell your personal information. We rely on the following
          services and may share data only as necessary to operate Postrama:
        </LegalParagraph>
        <LegalBullets
          items={[
            "With your consent or at your explicit direction",
            <>
              <Strong>Infrastructure & hosting:</Strong>{" "}
              <Strong>Supabase</Strong> (database, authentication, media storage,
              and serverless functions) and <Strong>Cloudflare</Strong> (web
              hosting, CDN, edge caching, and security/DDoS protection)
            </>,
            <>
              <Strong>Translation services:</Strong> When you tap Translate or
              enable Auto-translate on a message or post, the text being
              translated is sent to Google&apos;s translation services (Google
              Gemini API or Google Translate) solely to return the translated
              text
            </>,
            <>
              <Strong>Moderation & safety reports:</Strong> When you submit a
              report, we store the reporter ID, reported user ID, reason, and
              related post or conversation reference so Postrama administrators
              can review and enforce community guidelines
            </>,
            <>
              <Strong>Local browser storage:</Strong> Preferences such as your
              selected chat language and auto-translate toggle are stored
              locally in your browser (<Strong>localStorage</Strong>)
            </>,
            "To comply with legal requirements, court orders, or government requests",
            "To protect platform rights, user safety, privacy, or property",
            "In connection with a standard corporate merger, acquisition, or sale of assets",
            <>
              With <Strong>law enforcement</Strong> when explicitly required by
              law or to report unauthorized or illegal activity
            </>,
          ]}
        />
      </LegalSection>

      <LegalSection title="5. Data Security">
        <LegalParagraph>
          We implement appropriate technical and organizational measures to
          protect your personal data against unauthorized access, alteration,
          disclosure, or destruction. This includes encryption of data in transit
          and at rest, secure tokenized authentication mechanisms, and regular
          platform maintenance audits. However, no method of transmission over
          the Internet can be guaranteed 100% secure.
        </LegalParagraph>
      </LegalSection>

      <LegalSection title="6. Your Rights">
        <LegalParagraph>
          Depending on your location, you may have the right to:
        </LegalParagraph>
        <LegalBullets
          items={[
            "Access your personal data dashboard",
            "Correct inaccurate data markers",
            "Delete your profile data",
            "Object to processing operations",
            "Export your platform data logs",
            "Withdraw processing consent",
          ]}
        />
        <LegalParagraph>
          To exercise any of these platform rights, please contact us at{" "}
          <MailLink email="support@postrama.com" />.
        </LegalParagraph>
      </LegalSection>

      <LegalSection title="7. Cookies">
        <LegalParagraph>
          We use cookies and similar browser storage technologies to enhance your
          experience, analyze usage patterns, and deliver stable session
          configurations. You can manage cookie preferences directly through your
          local browser settings.
        </LegalParagraph>
      </LegalSection>

      <LegalSection title="8. Children's Privacy">
        <LegalParagraph>
          Postrama is not intended for children under 13 years of age. We do not
          knowingly collect personal information from children under 13. If we
          become aware of such inadvertent collection, we will delete the
          information promptly from our records. Advanced premium features and
          subscription settings are restricted to users 18 years of age and
          older.
        </LegalParagraph>
      </LegalSection>

      <LegalSection title="9. Data Retention & Account Deletion">
        <LegalParagraph>
          We retain your personal data for as long as your account is active or
          as needed to provide you platform services. Transaction records are
          securely retained for a minimum window as required by applicable
          financial regulations and tax laws.
        </LegalParagraph>
        <LegalParagraph>
          When you request to delete your account from{" "}
          <Strong>Settings → Account</Strong>, your account enters a{" "}
          <Strong>4-month recovery period</Strong>. During those 4 months, we
          retain your account information and content in case you decide to
          return and cancel the deletion. You can cancel your deletion request at
          any time during this window. Once the 4-month period expires, your
          account and associated personal data are permanently deleted, except
          where retention is required by law.
        </LegalParagraph>
      </LegalSection>

      <LegalSection title="10. Changes to This Policy">
        <LegalParagraph>
          We may update this Privacy Policy from time to time. We will notify you
          of any changes by posting the updated Privacy Policy on this page and
          updating the "Last updated" timeline.
        </LegalParagraph>
      </LegalSection>

      <LegalSection title="11. Contact Us">
        <LegalParagraph>
          If you have questions about this Privacy Policy, please contact us at{" "}
          <MailLink email="support@postrama.com" /> or visit our{" "}
          <InlineLink href="/contact">Contact page</InlineLink>.
        </LegalParagraph>
        <LegalParagraph>
          For privacy-specific grievances, you may also contact our designated
          Grievance Officer at <MailLink email="grievance@postrama.com" />.
        </LegalParagraph>
      </LegalSection>
    </LegalPageShell>
  );
}
