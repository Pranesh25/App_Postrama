import React, { useEffect, useState } from "react";
import {
  Modal,
  Platform,
  Pressable,
  ScrollView,
  Text,
  TextInput,
  View,
} from "react-native";
import { useQueryClient } from "@tanstack/react-query";
import { X } from "lucide-react-native";
import { supabase } from "@/integrations/supabase/client";

interface EditCommunityModalProps {
  visible: boolean;
  onClose: () => void;
  community: {
    id: string;
    name?: string;
    description?: string | null;
    visibility: string;
    rules?: string[];
  };
}

export function EditCommunityModal({
  visible,
  onClose,
  community,
}: EditCommunityModalProps) {
  const queryClient = useQueryClient();
  const [name, setName] = useState(community.name ?? "");
  const [description, setDescription] = useState(community.description ?? "");
  const [visibility, setVisibility] = useState<"public" | "private">(
    community.visibility === "private" ? "private" : "public"
  );
  const [rulesText, setRulesText] = useState((community.rules ?? []).join("\n"));
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    if (visible) {
      setName(community.name ?? "");
      setDescription(community.description ?? "");
      setVisibility(community.visibility === "private" ? "private" : "public");
      setRulesText((community.rules ?? []).join("\n"));
    }
  }, [visible, community]);

  const handleSave = async () => {
    if (!supabase || !name.trim() || saving) return;
    setSaving(true);
    try {
      const rules = rulesText
        .split("\n")
        .map((r) => r.trim())
        .filter(Boolean);
      const { error } = await (supabase as any)
        .from("communities")
        .update({
          name: name.trim(),
          description: description.trim() || null,
          visibility,
          rules,
          updated_at: new Date().toISOString(),
        })
        .eq("id", community.id);
      if (error) throw error;
      await Promise.all([
        queryClient.invalidateQueries({ queryKey: ["community-detail"] }),
        queryClient.invalidateQueries({ queryKey: ["communities"] }),
      ]);
      onClose();
    } catch (err) {
      const msg = err instanceof Error ? err.message : "Could not update community.";
      if (Platform.OS === "web") window.alert(msg);
    } finally {
      setSaving(false);
    }
  };

  return (
    <Modal visible={visible} transparent animationType="fade" onRequestClose={onClose}>
      <Pressable
        onPress={onClose}
        style={{
          flex: 1,
          backgroundColor: "rgba(0,0,0,0.8)",
          justifyContent: "center",
          alignItems: "center",
          padding: 16,
        }}
      >
        <Pressable
          onPress={() => {}}
          style={{
            width: "100%",
            maxWidth: 460,
            maxHeight: "85%",
            borderRadius: 18,
            borderWidth: 1.4,
            borderColor: "#c8a34b",
            backgroundColor: "#131315",
            overflow: "hidden",
          }}
        >
          <View
            style={{
              flexDirection: "row",
              alignItems: "center",
              justifyContent: "space-between",
              padding: 16,
              borderBottomWidth: 1,
              borderBottomColor: "#22201e",
            }}
          >
            <Text style={{ fontSize: 16, fontWeight: "800", color: "#f5f0e6" }}>
              Edit Community
            </Text>
            <Pressable onPress={onClose}>
              <X size={18} color="#f5f0e6" />
            </Pressable>
          </View>

          <ScrollView contentContainerStyle={{ padding: 16, gap: 12 }}>
            <View style={{ gap: 6 }}>
              <Text style={{ fontSize: 12, fontWeight: "700", color: "#9e9890" }}>
                Name
              </Text>
              <TextInput
                value={name}
                onChangeText={setName}
                style={{
                  backgroundColor: "#0a0a0c",
                  borderWidth: 1,
                  borderColor: "#2e2c2a",
                  borderRadius: 10,
                  paddingHorizontal: 12,
                  paddingVertical: 9,
                  color: "#f5f0e6",
                  fontSize: 14,
                }}
              />
            </View>

            <View style={{ gap: 6 }}>
              <Text style={{ fontSize: 12, fontWeight: "700", color: "#9e9890" }}>
                Description
              </Text>
              <TextInput
                value={description}
                onChangeText={setDescription}
                multiline
                style={{
                  backgroundColor: "#0a0a0c",
                  borderWidth: 1,
                  borderColor: "#2e2c2a",
                  borderRadius: 10,
                  paddingHorizontal: 12,
                  paddingVertical: 9,
                  color: "#f5f0e6",
                  fontSize: 14,
                  minHeight: 72,
                }}
              />
            </View>

            <View style={{ gap: 6 }}>
              <Text style={{ fontSize: 12, fontWeight: "700", color: "#9e9890" }}>
                Visibility
              </Text>
              <View style={{ flexDirection: "row", gap: 8 }}>
                {(["public", "private"] as const).map((v) => {
                  const active = visibility === v;
                  return (
                    <Pressable
                      key={v}
                      onPress={() => setVisibility(v)}
                      style={{
                        flex: 1,
                        paddingVertical: 8,
                        borderRadius: 10,
                        borderWidth: 1.2,
                        borderColor: active ? "#fa8231" : "#2e2c2a",
                        backgroundColor: active ? "rgba(250,130,49,0.14)" : "#0a0a0c",
                        alignItems: "center",
                      }}
                    >
                      <Text
                        style={{
                          fontSize: 13,
                          fontWeight: "700",
                          color: active ? "#fa8231" : "#9e9890",
                          textTransform: "capitalize",
                        }}
                      >
                        {v}
                      </Text>
                    </Pressable>
                  );
                })}
              </View>
            </View>

            <View style={{ gap: 6 }}>
              <Text style={{ fontSize: 12, fontWeight: "700", color: "#9e9890" }}>
                Community Rules (one per line)
              </Text>
              <TextInput
                value={rulesText}
                onChangeText={setRulesText}
                multiline
                placeholder={"Be respectful\nNo spam links\nStay on topic"}
                placeholderTextColor="#6e6a64"
                style={{
                  backgroundColor: "#0a0a0c",
                  borderWidth: 1,
                  borderColor: "#2e2c2a",
                  borderRadius: 10,
                  paddingHorizontal: 12,
                  paddingVertical: 9,
                  color: "#f5f0e6",
                  fontSize: 13.5,
                  minHeight: 90,
                }}
              />
            </View>

            <Pressable
              onPress={() => void handleSave()}
              disabled={saving || !name.trim()}
              style={{
                marginTop: 4,
                backgroundColor: "#fa8231",
                borderRadius: 12,
                paddingVertical: 11,
                alignItems: "center",
              }}
            >
              <Text style={{ fontSize: 14, fontWeight: "800", color: "#111111" }}>
                {saving ? "Saving..." : "Save Changes"}
              </Text>
            </Pressable>
          </ScrollView>
        </Pressable>
      </Pressable>
    </Modal>
  );
}
