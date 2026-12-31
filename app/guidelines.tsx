import React from "react";
import {
  InlineLink,
  LegalBullets,
  LegalCallout,
  LegalPageShell,
  LegalParagraph,
  LegalSection,
  LegalSubheading,
  LegalTitle,
  MailLink,
  Strong,
} from "@/components/legal/LegalPageShell";

export default function GuidelinesScreen() {
  return (
    <LegalPageShell>
      <LegalTitle
        title="Community Guidelines"
        updated="Last updated: February 2026"
      />

      <LegalParagraph>
        Postrama is built for creators, communities, and meaningful
        conversations. These guidelines help keep the platform safe, respectful,
        and welcoming for everyone. By using Postrama, you agree to follow these
        guidelines alongside our{" "}
        <InlineLink href="/terms">Terms & Conditions</InlineLink>.
      </LegalParagraph>

      <LegalSection title="1. What Content Is Welcome">
        <LegalParagraph>
          Postrama encourages authentic expression and creative content. You are
          welcome to:
        </LegalParagraph>
        <LegalBullets
          items={[
            "Share your thoughts, opinions, ideas, and creative work",
            "Create and participate in communities around shared interests",
            "Go live to connect with your audience in real-time",
            "Support creators you appreciate through creator support and community subscriptions",
            "Engage in respectful debates and discussions",
            "Share educational, informational, and entertainment content",
          ]}
        />
      </LegalSection>

      <LegalSection title="2. Prohibited Content">
        <LegalParagraph>
          The following types of content are <Strong>strictly prohibited</Strong>{" "}
          on Postrama:
        </LegalParagraph>

        <LegalSubheading>2.1 Sexual & Adult Content</LegalSubheading>
        <LegalBullets
          items={[
            "Pornography, sexually explicit imagery, or obscene content",
            "Child sexual abuse material (CSAM) — zero tolerance, immediately reported to law enforcement",
            "Escort services, prostitution, or sexual services",
            "Sexually suggestive content targeting minors",
            "Bestiality or extreme sexual violence",
          ]}
        />

        <LegalSubheading>2.2 Violence & Harmful Content</LegalSubheading>
        <LegalBullets
          items={[
            "Content glorifying or inciting violence, terrorism, or extremism",
            "Graphic violence, gore, or real-world injury depictions",
            "Threats of violence against individuals or groups",
            "Instructions for creating weapons or explosives",
            "Content promoting self-harm or suicide",
          ]}
        />

        <LegalSubheading>2.3 Hate & Discrimination</LegalSubheading>
        <LegalBullets
          items={[
            "Hate speech targeting race, ethnicity, religion, gender, sexual orientation, disability, or any protected characteristic",
            "Content promoting intolerance, supremacism, or extremist ideologies",
            "Defamation or slander of individuals or groups",
            "Harassment, bullying, doxxing, or stalking",
          ]}
        />

        <LegalSubheading>2.4 Illegal Activities</LegalSubheading>
        <LegalBullets
          items={[
            "Promotion or sale of illegal drugs, controlled substances, or drug paraphernalia",
            "Sale of weapons, firearms, ammunition, or explosives",
            "Counterfeit goods, pirated content, or intellectual property infringement",
            "Hacking tools, phishing kits, or malware distribution",
            "Human trafficking or exploitation",
            "Any activity that violates Indian law or international law",
          ]}
        />

        <LegalSubheading>2.5 Fraud & Deception</LegalSubheading>
        <LegalBullets
          items={[
            "Scams, Ponzi schemes, pyramid schemes, or get-rich-quick schemes",
            "Impersonation of other users, public figures, or organizations",
            "Misleading health claims, miracle cures, or fake medical advice",
            "Fake news or deliberately misleading information designed to cause harm",
            "Spam, phishing, or deceptive marketing practices",
            "Guaranteed income or employment claims",
          ]}
        />
      </LegalSection>

      <LegalSection title="3. Subscription Rules">
        <LegalCallout>
          Postrama does not permit the sale, promotion, or monetization of adult
          services, escorting, or sexual services in any form. This prohibition
          applies to all platform features including platform subscriptions and
          creator subscription plans.
        </LegalCallout>
        <LegalParagraph>
          Postrama offers paid platform tiers (Creator and Pro) and allows
          creators to offer monthly subscription plans to fans that unlock
          subscriber-only videos and clips. These features come with additional
          responsibilities:
        </LegalParagraph>
        <LegalBullets
          items={[
            <>
              <Strong>No monetization of prohibited content:</Strong> Sexually
              explicit, violent, hateful, illegal, or fraudulent content{" "}
              <Strong>cannot</Strong> be placed behind a subscriber-only gate
            </>,
            <>
              <Strong>No adult services:</Strong> You cannot offer escort
              services, sexual content, or adult entertainment in exchange for
              subscriptions
            </>,
            <>
              <Strong>No guaranteed income promises:</Strong> Do not represent
              Postrama as a guaranteed income source or "work-from-home"
              opportunity
            </>,
            <>
              <Strong>No financial fraud:</Strong> Do not use subscription
              features for money laundering, tax evasion, or any illegal
              financial activity
            </>,
            <>
              <Strong>Honest representation:</Strong> Subscriber-only content
              must reasonably match what is described to subscribers
            </>,
            <>
              <Strong>Age requirement:</Strong> You must be 18 or older to offer
              a paid creator subscription plan
            </>,
          ]}
        />
        <LegalParagraph>
          Violating these rules will result in immediate removal of subscription
          privileges and potential account termination.
        </LegalParagraph>
      </LegalSection>

      <LegalSection title="4. Community-Specific Rules">
        <LegalParagraph>
          In addition to these platform-wide guidelines, individual communities
          may have their own rules set by community owners. When joining a
          community, you must accept its specific rules. Community rules cannot
          override or weaken these platform-wide guidelines — they can only add
          additional restrictions specific to that community's topic or purpose.
        </LegalParagraph>
      </LegalSection>

      <LegalSection title="5. Enforcement Actions">
        <LegalParagraph>
          When content or behavior violates these guidelines, Postrama may take
          one or more of the following actions:
        </LegalParagraph>
        <LegalBullets
          items={[
            <>
              <Strong>Content removal:</Strong> The violating content is removed
              from the platform
            </>,
            <>
              <Strong>Content flagging:</Strong> Content may be blurred with a
              warning overlay pending review
            </>,
            <>
              <Strong>Warning:</Strong> The user receives a formal warning about
              the violation
            </>,
            <>
              <Strong>Temporary suspension:</Strong> The user's account is
              suspended for a defined period
            </>,
            <>
              <Strong>Permanent ban:</Strong> The user's account is permanently
              terminated
            </>,
            <>
              <Strong>Community ban:</Strong> An entire community may be banned
              if it systematically violates guidelines
            </>,
            <>
              <Strong>Subscription removal:</Strong> Creator subscription plan
              privileges are revoked
            </>,
            <>
              <Strong>Payment processing suspension:</Strong> Payment processing
              for flagged accounts is immediately suspended pending review
            </>,
            <>
              <Strong>Law enforcement reporting:</Strong> Illegal content
              (especially CSAM, terrorism, fraud) is reported to relevant
              authorities
            </>,
          ]}
        />
        <LegalParagraph>
          The severity of enforcement depends on the nature and severity of the
          violation, whether it's a first or repeated offense, and the potential
          harm to other users or the platform.
        </LegalParagraph>
      </LegalSection>

      <LegalSection title="6. How We Detect Violations">
        <LegalParagraph>
          Postrama uses a multi-layered approach to content moderation:
        </LegalParagraph>
        <LegalBullets
          items={[
            <>
              <Strong>AI-powered scanning:</Strong> Uploaded media is
              automatically scanned using AI-based content classification to
              detect prohibited content
            </>,
            <>
              <Strong>Hash-based detection:</Strong> Known prohibited content is
              identified using cryptographic hashing to prevent re-uploads
            </>,
            <>
              <Strong>User reports:</Strong> Community members can report content
              that they believe violates guidelines
            </>,
            <>
              <Strong>Human review:</Strong> All flagged content is reviewed by
              platform administrators before final enforcement action
            </>,
            <>
              <Strong>Community governance:</Strong> Community owners and
              moderators can enforce community-specific rules
            </>,
          ]}
        />
      </LegalSection>

      <LegalSection title="7. How to Report Violations">
        <LegalParagraph>
          If you encounter content or behavior that violates these guidelines:
        </LegalParagraph>
        <LegalBullets
          ordered
          items={[
            <>
              Use the <Strong>"Report" button</Strong> available on posts,
              comments, and user profiles
            </>,
            <>
              Select the <Strong>reason for reporting</Strong> from the available
              categories
            </>,
            <>
              Provide any <Strong>additional details</Strong> that may help our
              review team
            </>,
            <>
              Your report will be{" "}
              <Strong>reviewed by our moderation team</Strong> within 24–48 hours
            </>,
          ]}
        />

        <LegalSubheading>
          7.1 Monetized Content — Priority Review SLA
        </LegalSubheading>
        <LegalCallout>
          Reports involving monetized content (paid communities, locked posts,
          supported content) are treated with elevated priority and reviewed
          within 12 hours. Monetized content found in violation of platform rules
          is removed immediately and the creator's monetization privileges may be
          suspended pending full review. Payment processing for the flagged
          content is halted immediately upon report receipt.
        </LegalCallout>

        <LegalParagraph>
          You can also report violations directly via email at{" "}
          <MailLink email="support@postrama.com" /> or contact our Grievance
          Officer at <MailLink email="grievance@postrama.com" />.
        </LegalParagraph>
        <LegalParagraph>
          Reports are confidential. We do not reveal the identity of the reporter
          to the reported user.
        </LegalParagraph>
      </LegalSection>

      <LegalSection title="8. Appeals">
        <LegalParagraph>
          If you believe your content was incorrectly removed or your account was
          wrongly suspended, you may appeal the decision by contacting us at{" "}
          <MailLink email="support@postrama.com" /> with the subject line
          "Content Appeal" or "Account Appeal". Appeals are reviewed within 7
          business days.
        </LegalParagraph>
      </LegalSection>

      <LegalSection title="9. Updates to Guidelines">
        <LegalParagraph>
          We may update these Community Guidelines from time to time to address
          new types of content, evolving platform features, or changes in
          applicable law. We will notify users of significant changes through the
          platform. Continued use of Postrama after changes constitutes
          acceptance of the updated guidelines.
        </LegalParagraph>
      </LegalSection>
    </LegalPageShell>
  );
}
