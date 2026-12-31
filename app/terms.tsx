import React from "react";
import {
  InlineLink,
  LegalBullets,
  LegalCallout,
  LegalPageShell,
  LegalParagraph,
  LegalSection,
  LegalTitle,
  MailLink,
  Strong,
} from "@/components/legal/LegalPageShell";

export default function TermsScreen() {
  return (
    <LegalPageShell>
      <LegalTitle title="Terms & Conditions" updated="Last updated: May 2026" />

      <LegalSection title="1. Acceptance of Terms">
        <LegalParagraph>
          By accessing and using Postrama ("the Platform"), operated by Postrama
          ("we," "us," or "our"), you accept and agree to be bound by the terms
          and provisions of this agreement. If you do not agree to abide by these
          terms, please do not use this service.
        </LegalParagraph>
      </LegalSection>

      <LegalSection title="2. Eligibility & Age Requirements">
        <LegalParagraph>
          You must be at least <Strong>13 years of age</Strong> to create an
          account and use Postrama's general features. Users under the age of 18
          must have parental or guardian consent.
        </LegalParagraph>
        <LegalParagraph>
          <Strong>Premium Account Features</Strong> — including but not limited
          to premium subscriptions, group memberships, and account feature
          upgrades — are restricted to users who are{" "}
          <Strong>18 years of age or older</Strong>. By using Premium Account
          Features, you represent and warrant that you meet this age requirement.
        </LegalParagraph>
      </LegalSection>

      <LegalSection title="3. User Responsibilities">
        <LegalParagraph>
          As a user of Postrama, you are responsible for:
        </LegalParagraph>
        <LegalBullets
          items={[
            "Maintaining the confidentiality of your account credentials",
            "All activities that occur under your account",
            "Ensuring your content does not violate any applicable laws or regulations",
            "Respecting other users and their content",
            <>
              Complying with our{" "}
              <InlineLink href="/guidelines">Community Guidelines</InlineLink>
            </>,
          ]}
        />
      </LegalSection>

      <LegalSection title="4. Prohibited Conduct">
        <LegalParagraph>Users are strictly prohibited from:</LegalParagraph>
        <LegalBullets
          items={[
            <>
              Posting, distributing, or promoting{" "}
              <Strong>
                pornographic, sexually explicit, or obscene content
              </Strong>
            </>,
            <>
              Posting content depicting{" "}
              <Strong>child sexual abuse material (CSAM)</Strong> — this will
              result in immediate account termination and reporting to law
              enforcement
            </>,
            <>
              Promoting or facilitating{" "}
              <Strong>
                escort services, prostitution, or sexual services
              </Strong>{" "}
              of any kind
            </>,
            <>
              Posting content that promotes{" "}
              <Strong>violence, terrorism, or extremism</Strong>
            </>,
            <>
              Publishing content that constitutes{" "}
              <Strong>hate speech, defamation, or discrimination</Strong> based
              on race, ethnicity, national origin, religion, gender, sexual
              orientation, disability, or any other protected characteristic
            </>,
            <>
              Promoting the{" "}
              <Strong>
                sale, distribution, or use of illegal drugs, controlled
                substances, or drug paraphernalia
              </Strong>
            </>,
            <>
              Promoting the sale of{" "}
              <Strong>weapons, firearms, ammunition, or explosives</Strong>
            </>,
            <>
              Promoting{" "}
              <Strong>
                counterfeit goods, pirated content, or intellectual property
                infringement
              </Strong>
            </>,
            <>
              Engaging in or promoting{" "}
              <Strong>
                fraud, scams, Ponzi schemes, pyramid schemes, or get-rich-quick
                schemes
              </Strong>
            </>,
            <>
              Promoting{" "}
              <Strong>
                gambling, lottery, or unregulated financial instruments
              </Strong>{" "}
              (including cryptocurrency trading)
            </>,
            "Harassing, bullying, threatening, or doxxing other users",
            "Impersonating others or creating fake accounts",
            "Spamming, phishing, or engaging in deceptive practices",
            "Attempting to hack, reverse-engineer, or disrupt the platform",
            "Violating any applicable local, state, national, or international law",
          ]}
        />
        <LegalParagraph>
          Violations of these prohibitions may result in content removal, account
          suspension, permanent ban, and/or reporting to relevant law enforcement
          authorities.
        </LegalParagraph>
      </LegalSection>

      <LegalSection title="5. Prohibited Content for Monetization">
        <LegalCallout>
          Postrama does not permit the sale, promotion, or monetization of adult
          services, escorting, or sexual services in any form. This prohibition
          applies to all platform features including premium subscriptions, paid
          group memberships, and account feature upgrades.
        </LegalCallout>
        <LegalParagraph>
          <Strong>
            The following types of content are strictly prohibited from being
            monetized
          </Strong>{" "}
          through any Postrama feature, including but not limited to premium
          subscriptions, group memberships, and account feature upgrades:
        </LegalParagraph>
        <LegalBullets
          items={[
            <>
              <Strong>Sexually explicit or pornographic content</Strong> —
              including nudity, sexual acts, or sexually suggestive material
              intended for commercial gain
            </>,
            <>
              <Strong>Adult services</Strong> — including escort services,
              sexual services, or dating/matchmaking services with sexual
              undertones
            </>,
            <>
              <Strong>Violent or graphic content</Strong> — including gore,
              graphic injury, or content glorifying violence
            </>,
            <>
              <Strong>Hateful or extremist content</Strong> — including content
              promoting hatred, discrimination, or extremist ideologies
            </>,
            <>
              <Strong>Illegal goods or services</Strong> — including drugs,
              weapons, counterfeit products, or any items prohibited under Indian
              law
            </>,
            <>
              <Strong>Misleading health claims</Strong> — including miracle
              cures, unsubstantiated health remedies, or unapproved medical
              treatments
            </>,
            <>
              <Strong>Fraudulent or deceptive content</Strong> — including scams,
              fake investment opportunities, guaranteed income claims, or pyramid
              schemes
            </>,
            <>
              <Strong>Content targeting minors</Strong> — any content that
              exploits, endangers, or is inappropriate for children
            </>,
            <>
              <Strong>Religious content making false claims</Strong> — content
              that makes unsubstantiated religious claims or hurts religious
              sentiments
            </>,
            <>
              <Strong>Psychic or esoteric services</Strong> — fortune-telling,
              astrology readings, or similar services offered for payment
            </>,
          ]}
        />
        <LegalParagraph>
          Postrama reserves the right to remove any monetized content that
          violates these restrictions and to suspend or terminate the user's
          account and withhold any platform-defined performance distributions.
          Repeated violations will result in permanent account termination.
        </LegalParagraph>
      </LegalSection>

      <LegalSection title="6. Platform Transaction and External Link Restrictions">
        <LegalParagraph>
          To maintain the safety and financial integrity of the platform, all
          users and creators must strictly adhere to the following transaction
          rules:
        </LegalParagraph>
        <LegalBullets
          items={[
            <>
              <Strong>No Off-Platform Solicitation:</Strong> Users, broadcasters,
              and creators are strictly prohibited from posting links, usernames,
              handles, QR codes, or any explicit reference directing followers to
              external subscription or content-publishing platforms not operated
              or approved by Postrama (including, but not limited to, platforms
              such as OnlyFans, Snapchat premium channels, or private
              Telegram/WhatsApp groups).
            </>,
            <>
              <Strong>No Unauthorized Third-Party Payment Methods:</Strong> Users
              are prohibited from soliciting, offering, or facilitating
              subscriptions or financial transfers through third-party digital
              wallets or external payment networks (such as PayPal, Venmo, Cash
              App, Revolut, or direct crypto transfers) when interacting on the
              platform. All subscription payments must flow through Postrama's
              authorized checkout system.
            </>,
            <>
              <Strong>Consequences of Violation:</Strong> Failure to comply with
              these restrictions may result in the immediate removal of content
              and temporary or permanent account suspension.
            </>,
          ]}
        />
      </LegalSection>

      <LegalSection title="7. Subscriptions">
        <LegalParagraph>
          Postrama offers paid platform subscription tiers (Creator and Pro) that
          unlock AI-powered creation tools, higher usage limits, and other
          premium features. Creators may also offer their own monthly
          subscription plans to fans, which unlock subscriber-only videos and
          clips from that creator.
        </LegalParagraph>
        <LegalBullets
          items={[
            <>
              <Strong>Recurring Billing:</Strong> Subscriptions renew
              automatically each month until canceled. You can cancel at any time
              from your account; access continues until the end of the current
              billing period.
            </>,
            <>
              <Strong>No Transferability:</Strong> Subscriptions are tied to the
              purchasing account and may not be sold, traded, or transferred to
              any other user or third-party platform.
            </>,
            <>
              <Strong>Finality of Charges:</Strong> Subscription charges are
              final and non-refundable except where required by applicable local
              law (see the Refund Policy).
            </>,
            <>
              <Strong>No Peer-to-Peer Money Transmission:</Strong> Postrama does
              not facilitate peer-to-peer money transmission, tipping, gifting,
              or any transfer of value between individual user accounts. All
              purchases are one-way transactions between the user and Postrama
              for access to platform features.
            </>,
          ]}
        />
      </LegalSection>

      <LegalSection title="8. Acceptable Use of Premium Account Features">
        <LegalParagraph>
          Postrama offers Premium Account Features to enable community leaders to
          receive platform-issued incentives based on genuine audience
          engagement with legitimate, original content.
        </LegalParagraph>
        <LegalParagraph>By using these features, you agree that:</LegalParagraph>
        <LegalBullets
          items={[
            <>
              You will only manage spaces that comply with these Terms, our{" "}
              <InlineLink href="/guidelines">Community Guidelines</InlineLink>,
              and all applicable laws
            </>,
            <>
              You will not use Premium Account Features to facilitate{" "}
              <Strong>
                adult services, sexual content, or illegal goods/services
              </Strong>
            </>,
            <>
              You will not make <Strong>guaranteed income claims</Strong> or
              represent Postrama as a "get-rich-quick" opportunity
            </>,
            <>
              You will not use Premium Account Features to facilitate{" "}
              <Strong>
                money laundering, fraud, or any other illegal financial activity
              </Strong>
            </>,
            <>
              You acknowledge that Postrama does{" "}
              <Strong>not guarantee any minimum distribution</Strong> from
              premium features
            </>,
            "You are solely responsible for reporting any platform incentives received to the relevant tax authorities",
          ]}
        />
      </LegalSection>

      <LegalSection title="9. Payment Processing & Digital Infrastructure">
        <LegalCallout>
          Postrama does not operate as a wallet, prepaid instrument, or stored
          value system under the Reserve Bank of India's guidelines. All monetary
          transactions are processed on a per-transaction basis through
          authorized third-party payment gateways.
        </LegalCallout>
        <LegalBullets
          items={[
            <>
              Purchases are processed by{" "}
              <Strong>authorized third-party payment gateways</Strong> (including
              but not limited to PayU and Razorpay). Postrama does not directly
              store, process, or have access to your payment card details, UPI
              credentials, or banking information.
            </>,
            "Postrama does not maintain user wallets or stored value. All payments are processed per transaction via authorized third-party payment processors.",
            <>
              All purchases are <Strong>final and non-refundable</Strong> except
              as outlined in our Refund Policy.
            </>,
            <>
              All transactions are denominated in{" "}
              <Strong>Indian Rupees (INR)</Strong> and are subject to applicable
              taxes under Indian law.
            </>,
            "Postrama reserves the right to modify subscription and feature-upgrade pricing at any time.",
          ]}
        />
      </LegalSection>

      <LegalSection title="10. Content Moderation & Enforcement">
        <LegalParagraph>
          Postrama employs a multi-layered content moderation system to maintain
          platform integrity and user safety:
        </LegalParagraph>
        <LegalBullets
          items={[
            <>
              <Strong>AI-powered automated scanning:</Strong> All uploaded media
              is automatically scanned for prohibited content using AI-based
              content classification
            </>,
            <>
              <Strong>User reporting:</Strong> Community members can report
              content that violates platform rules
            </>,
            <>
              <Strong>Human review queue:</Strong> Flagged content is reviewed by
              platform administrators before enforcement action is taken
            </>,
            <>
              <Strong>Community governance:</Strong> Community owners can set and
              enforce additional rules within their communities
            </>,
            <>
              <Strong>Platform-level enforcement:</Strong> We may ban
              communities, suspend accounts, remove content, or take other
              enforcement action at our sole discretion
            </>,
          ]}
        />
        <LegalParagraph>
          Enforcement actions include but are not limited to: content removal,
          content flagging with blur overlays, temporary account suspension,
          permanent account termination, community banning, withholding of
          platform incentive distributions, and reporting to law enforcement
          where applicable.
        </LegalParagraph>
      </LegalSection>

      <LegalSection title="11. Intellectual Property">
        <LegalParagraph>
          The Postrama platform, including its original content, features, and
          functionality, is owned by Postrama and is protected by international
          copyright, trademark, and other intellectual property laws. You retain
          ownership of content you post, but grant Postrama a non-exclusive,
          worldwide, royalty-free license to use, display, and distribute it on
          and in connection with the platform.
        </LegalParagraph>
        <LegalParagraph>
          You must not upload, post, or utilize premium features for content that
          infringes upon the intellectual property rights of any third party.
          This includes copyrighted material, trademarks, and patented content
          used without proper authorization.
        </LegalParagraph>
      </LegalSection>

      <LegalSection title="12. Limitation of Liability">
        <LegalParagraph>
          Postrama shall not be liable for any indirect, incidental, special,
          consequential, or punitive damages resulting from your use of the
          service. We provide the service "as is" without warranties of any kind,
          either express or implied.
        </LegalParagraph>
        <LegalParagraph>
          Postrama is not responsible for the content posted by users and does
          not endorse any user-generated content. Users interact with each other
          and with content at their own risk.
        </LegalParagraph>
      </LegalSection>

      <LegalSection title="13. Account Termination">
        <LegalParagraph>
          We reserve the right to terminate or suspend your account at any time
          for violations of these terms or for any other reason at our sole
          discretion. You may also delete your account at any time through your
          settings.
        </LegalParagraph>
        <LegalParagraph>
          Upon account termination for violations, any unused feature
          activations, promotional points, or individual account enhancements
          will be permanently forfeited and are strictly non-refundable.
        </LegalParagraph>
      </LegalSection>

      <LegalSection title="14. Compliance with Indian Law">
        <LegalParagraph>
          Postrama is operated from India and complies with applicable Indian
          laws and regulations, including:
        </LegalParagraph>
        <LegalBullets
          items={[
            <>
              <Strong>Information Technology Act, 2000</Strong> and its
              amendments
            </>,
            <>
              <Strong>
                Information Technology (Intermediary Guidelines and Digital Media
                Ethics Code) Rules, 2021
              </Strong>
            </>,
            <>
              <Strong>Reserve Bank of India (RBI)</Strong> regulations governing
              digital payments and payment aggregators
            </>,
            <>
              <Strong>Consumer Protection Act, 2019</Strong>
            </>,
            <>
              <Strong>Indian Penal Code</Strong> provisions relating to
              obscenity, defamation, and cyber offences
            </>,
          ]}
        />
        <LegalParagraph>
          Any disputes arising from these Terms shall be governed by the laws of
          India and shall be subject to the exclusive jurisdiction of the courts
          in India.
        </LegalParagraph>
      </LegalSection>

      <LegalSection title="15. Grievance Redressal">
        <LegalParagraph>
          In accordance with the Information Technology (Intermediary Guidelines
          and Digital Media Ethics Code) Rules, 2021, Postrama has appointed a
          Grievance Officer to address user complaints and concerns. You may
          contact the Grievance Officer at{" "}
          <MailLink email="grievance@postrama.com" />.
        </LegalParagraph>
        <LegalParagraph>
          We will acknowledge your complaint within 24 hours and resolve it
          within 15 days of receipt, in compliance with applicable regulations.
        </LegalParagraph>
      </LegalSection>

      <LegalSection title="16. Changes to Terms">
        <LegalParagraph>
          We reserve the right to modify these terms at any time. We will notify
          users of significant changes through the platform. Continued use of the
          service after changes constitutes acceptance of the new terms.
        </LegalParagraph>
      </LegalSection>

      <LegalSection title="17. Contact">
        <LegalParagraph>
          If you have questions about these Terms & Conditions, please contact us
          at <MailLink email="support@postrama.com" /> or visit our{" "}
          <InlineLink href="/contact">Contact page</InlineLink>.
        </LegalParagraph>
      </LegalSection>
    </LegalPageShell>
  );
}
