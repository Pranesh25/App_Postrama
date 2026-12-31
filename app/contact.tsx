import React, { useState } from "react";
import {
  Linking,
  Pressable,
  StyleSheet,
  Text,
  TextInput,
  View,
} from "react-native";
import { Clock, Mail, MapPin, Send } from "lucide-react-native";
import {
  InlineLink,
  LegalPageShell,
  MailLink,
} from "@/components/legal/LegalPageShell";

const ORANGE = "#fa8231";
const TEXT = "#f5f0e6";
const MUTED = "#a39d94";

export default function ContactScreen() {
  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [subject, setSubject] = useState("");
  const [message, setMessage] = useState("");
  const [status, setStatus] = useState<string | null>(null);
  const [isError, setIsError] = useState(false);

  const handleSubmit = async () => {
    if (!name.trim() || !email.trim() || !subject.trim() || !message.trim()) {
      setIsError(true);
      setStatus("Please fill in all fields before sending.");
      return;
    }

    setIsError(false);
    const body = `Name: ${name.trim()}\nEmail: ${email.trim()}\n\n${message.trim()}`;
    const mailtoUrl = `mailto:support@postrama.com?subject=${encodeURIComponent(
      subject.trim()
    )}&body=${encodeURIComponent(body)}`;

    try {
      await Linking.openURL(mailtoUrl);
      setStatus(
        "Message ready in your email app! Thank you for contacting us — we'll get back to you soon."
      );
      setName("");
      setEmail("");
      setSubject("");
      setMessage("");
    } catch {
      setStatus(
        "Please email us directly at support@postrama.com and we'll get back to you soon."
      );
    }
  };

  return (
    <LegalPageShell>
      <View style={styles.hero}>
        <Text style={styles.h1}>Contact Us</Text>
        <Text style={styles.heroSub}>
          Have questions or feedback? We'd love to hear from you.
        </Text>
      </View>

      <View style={styles.columns}>
        {/* Left: Contact Info */}
        <View style={styles.infoCol}>
          <View style={styles.intro}>
            <Text style={styles.h2}>Get in Touch</Text>
            <Text style={styles.body}>
              Whether you have a question about features, pricing, or anything
              else, our team is ready to answer all your questions.
            </Text>
          </View>

          <View style={styles.cards}>
            <View style={styles.infoCard}>
              <View style={styles.iconBox}>
                <Mail size={19} color={ORANGE} />
              </View>
              <View style={styles.infoText}>
                <Text style={styles.infoTitle}>Email Us</Text>
                <MailLink email="support@postrama.com" />
              </View>
            </View>

            <View style={styles.infoCard}>
              <View style={styles.iconBox}>
                <Clock size={19} color={ORANGE} />
              </View>
              <View style={styles.infoText}>
                <Text style={styles.infoTitle}>Response Time</Text>
                <Text style={styles.infoDesc}>
                  We typically respond within 24-48 hours
                </Text>
              </View>
            </View>

            <View style={styles.infoCard}>
              <View style={styles.iconBox}>
                <MapPin size={19} color={ORANGE} />
              </View>
              <View style={styles.infoText}>
                <Text style={styles.infoTitle}>Business Address</Text>
                <Text style={styles.infoDesc}>
                  578-A, Khagaul, Patna, Bihar, 801105, India
                </Text>
              </View>
            </View>
          </View>

          <View style={styles.helpBox}>
            <Text style={styles.infoTitle}>Looking for Help?</Text>
            <Text style={styles.infoDesc}>
              Check out our{" "}
              <InlineLink href="/terms">Terms & Conditions</InlineLink> or{" "}
              <InlineLink href="/privacy">Privacy Policy</InlineLink> for common
              questions.
            </Text>
          </View>
        </View>

        {/* Right: Contact Form */}
        <View style={styles.formCard}>
          <View style={styles.field}>
            <Text style={styles.label}>Name</Text>
            <TextInput
              value={name}
              onChangeText={setName}
              placeholder="Your name"
              placeholderTextColor="#666058"
              style={styles.input}
            />
          </View>

          <View style={styles.field}>
            <Text style={styles.label}>Email</Text>
            <TextInput
              value={email}
              onChangeText={setEmail}
              placeholder="your@email.com"
              placeholderTextColor="#666058"
              keyboardType="email-address"
              autoCapitalize="none"
              style={styles.input}
            />
          </View>

          <View style={styles.field}>
            <Text style={styles.label}>Subject</Text>
            <TextInput
              value={subject}
              onChangeText={setSubject}
              placeholder="How can we help?"
              placeholderTextColor="#666058"
              style={styles.input}
            />
          </View>

          <View style={styles.field}>
            <Text style={styles.label}>Message</Text>
            <TextInput
              value={message}
              onChangeText={setMessage}
              placeholder="Tell us more about your question or feedback..."
              placeholderTextColor="#666058"
              multiline
              textAlignVertical="top"
              style={[styles.input, styles.textarea]}
            />
          </View>

          {status ? (
            <View
              style={[
                styles.statusBox,
                isError ? styles.statusError : styles.statusOk,
              ]}
            >
              <Text style={styles.statusText}>{status}</Text>
            </View>
          ) : null}

          <Pressable
            onPress={handleSubmit}
            style={({ pressed }) => [styles.submitBtn, pressed && { opacity: 0.85 }]}
          >
            <Send size={16} color="#ffffff" />
            <Text style={styles.submitText}>Send Message</Text>
          </Pressable>
        </View>
      </View>
    </LegalPageShell>
  );
}

const styles = StyleSheet.create({
  hero: {
    alignItems: "center",
    gap: 10,
    paddingVertical: 8,
  },
  h1: {
    fontSize: 38,
    fontWeight: "800",
    color: TEXT,
    textAlign: "center",
    letterSpacing: -0.8,
  },
  heroSub: {
    fontSize: 18,
    lineHeight: 26,
    color: MUTED,
    textAlign: "center",
    maxWidth: 520,
  },
  columns: {
    flexDirection: "row",
    flexWrap: "wrap",
    gap: 24,
  },
  infoCol: {
    flex: 1,
    minWidth: 280,
    gap: 20,
  },
  intro: {
    gap: 8,
  },
  h2: {
    fontSize: 22,
    fontWeight: "700",
    color: TEXT,
  },
  body: {
    fontSize: 15,
    lineHeight: 23,
    color: MUTED,
  },
  cards: {
    gap: 12,
  },
  infoCard: {
    flexDirection: "row",
    alignItems: "flex-start",
    gap: 14,
    padding: 16,
    borderRadius: 12,
    backgroundColor: "#141416",
    borderWidth: 1,
    borderColor: "rgba(255,255,255,0.1)",
  },
  iconBox: {
    width: 40,
    height: 40,
    borderRadius: 10,
    backgroundColor: "rgba(250,130,49,0.14)",
    alignItems: "center",
    justifyContent: "center",
  },
  infoText: {
    flex: 1,
    gap: 2,
  },
  infoTitle: {
    fontSize: 15.5,
    fontWeight: "700",
    color: TEXT,
  },
  infoDesc: {
    fontSize: 14,
    lineHeight: 21,
    color: MUTED,
  },
  helpBox: {
    padding: 18,
    borderRadius: 14,
    backgroundColor: "rgba(250,130,49,0.08)",
    borderWidth: 1,
    borderColor: "rgba(250,130,49,0.28)",
    gap: 6,
  },
  formCard: {
    flex: 1,
    minWidth: 280,
    padding: 22,
    borderRadius: 16,
    backgroundColor: "#141416",
    borderWidth: 1,
    borderColor: "rgba(255,255,255,0.1)",
    gap: 16,
  },
  field: {
    gap: 6,
  },
  label: {
    fontSize: 13.5,
    fontWeight: "600",
    color: TEXT,
  },
  input: {
    backgroundColor: "#0b0b0c",
    borderWidth: 1,
    borderColor: "rgba(255,255,255,0.14)",
    borderRadius: 10,
    paddingHorizontal: 14,
    paddingVertical: 11,
    fontSize: 15,
    color: TEXT,
  },
  textarea: {
    minHeight: 120,
    paddingTop: 12,
  },
  statusBox: {
    padding: 12,
    borderRadius: 10,
    borderWidth: 1,
  },
  statusOk: {
    backgroundColor: "rgba(46,204,113,0.1)",
    borderColor: "rgba(46,204,113,0.35)",
  },
  statusError: {
    backgroundColor: "rgba(250,130,49,0.12)",
    borderColor: "rgba(250,130,49,0.4)",
  },
  statusText: {
    fontSize: 13.5,
    lineHeight: 20,
    color: TEXT,
  },
  submitBtn: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: 8,
    backgroundColor: ORANGE,
    borderRadius: 10,
    paddingVertical: 13,
  },
  submitText: {
    fontSize: 15,
    fontWeight: "700",
    color: "#ffffff",
  },
});
