import { useRouter } from "expo-router";
import React, { useState } from "react";
import {
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
} from "react-native";

import { ConfirmModal } from "@/components/moreum/ConfirmModal";
import { CrisisLinesCard } from "@/components/moreum/CrisisLinesCard";
import { TactileButton } from "@/components/moreum/TactileButton";
import { UndoToast } from "@/components/moreum/UndoToast";
import { ScreenContainer } from "@/components/screen-container";
import { IconSymbol } from "@/components/ui/icon-symbol";
import { useColors } from "@/hooks/use-colors";
import { useColorScheme } from "@/hooks/use-color-scheme";
import { copyToClipboard } from "@/lib/clipboard";
import { useMoreum, type ThemePreference } from "@/lib/moreum-store";
import {
  buildHistoryItems,
  formatBackupJson,
  formatFullPlainText,
  parseBackupJson,
  prettyVaultKey,
  type MoreumData,
} from "@/shared/moreum";

export default function SettingsScreen() {
  const router = useRouter();
  const colors = useColors();
  const scheme = useColorScheme();
  const {
    data,
    syncStatus,
    lastSyncedAt,
    vaultKey,
    themePref,
    setThemePref,
    syncNow,
    enableNewVault,
    connectVaultWithKey,
    disableVault,
    mergeBackup,
    unmarkOddQuestion,
    wipeAll,
  } = useMoreum();

  const [keyInput, setKeyInput] = useState("");
  const [backupInput, setBackupInput] = useState("");
  const [busy, setBusy] = useState(false);
  const [toastMsg, setToastMsg] = useState<string | null>(null);
  const [showWipeModal, setShowWipeModal] = useState(false);
  const [showDisableVaultModal, setShowDisableVaultModal] = useState(false);
  const [pendingBackup, setPendingBackup] = useState<{
    data: MoreumData;
    count: number;
  } | null>(null);

  const softBg = scheme === "dark" ? "#2A253A" : "#ECE7F6";

  const handleEnableVault = async () => {
    setBusy(true);
    const res = await enableNewVault();
    setBusy(false);
    if (res.ok) {
      setToastMsg("28글자 이어보기 열쇠를 만들고 잠가서 저장했어요.");
    } else {
      setToastMsg(res.error || "켜지 못했어요.");
    }
  };

  const handleConnectKey = async () => {
    if (!keyInput.trim()) return;
    setBusy(true);
    const res = await connectVaultWithKey(keyInput);
    setBusy(false);
    if (res.ok) {
      setKeyInput("");
      setToastMsg("다른 기기의 기록과 안전하게 합쳤어요.");
    } else {
      setToastMsg(res.error || "연결하지 못했어요.");
    }
  };

  const handleParseBackup = () => {
    try {
      const parsed = parseBackupJson(backupInput.trim());
      setPendingBackup({
        data: parsed,
        count: buildHistoryItems(parsed).length,
      });
    } catch (e) {
      setToastMsg(
        e instanceof Error
          ? `${e.message} 지금 기록은 그대로예요.`
          : "백업을 읽지 못했어요.",
      );
    }
  };

  const syncLabel =
    syncStatus === "syncing"
      ? "지금 서버와 맞추는 중이에요"
      : syncStatus === "offline"
        ? "이 기기에 안전하게 저장 중이에요 (오프라인)"
        : lastSyncedAt
          ? `서버 DB와 동기화됨 · ${new Date(lastSyncedAt).toLocaleTimeString("ko-KR", { hour: "2-digit", minute: "2-digit" })}`
          : "이 기기와 서버 DB에 자동 저장돼요";

  return (
    <ScreenContainer>
      <ScrollView
        contentContainerStyle={styles.scroll}
        showsVerticalScrollIndicator={false}
      >
        <View style={styles.container}>
          <View style={styles.header}>
            <Text style={[styles.title, { color: colors.foreground }]}>
              돌봄과 설정
            </Text>
            <Text style={[styles.subtitle, { color: colors.muted }]}>
              힘들 때 바로 닿을 수 있는 도움과, 내 기록을 안전하게 지키는 곳이에요.
            </Text>
          </View>

          {/* Care Section */}
          <View
            style={[
              styles.card,
              { backgroundColor: colors.surface, borderColor: colors.border },
            ]}
          >
            <Text style={[styles.cardTitle, { color: colors.primary }]}>
              도움이 필요할 때
            </Text>
            <Text style={[styles.cardDesc, { color: colors.muted }]}>
              지금 스스로를 해칠 것 같거나 너무 버거우면 멈추고 연락해 주세요.
              이유를 길게 설명하지 못해도 괜찮아요.
            </Text>
            <CrisisLinesCard compact />
            <View style={styles.careLinks}>
              <TactileButton
                title="병원에 가 볼 때인가요?"
                subtitle="지난 2주 도움 점검표 (저장되지 않아요)"
                variant="soft"
                align="left"
                onPress={() =>
                  router.push({ pathname: "/care", params: { tab: "check" } })
                }
              />
              <TactileButton
                title="왜 이렇게 만들었나요"
                subtitle="비교·점수·진단이 없는 이유와 참고 연구"
                variant="surface"
                align="left"
                onPress={() =>
                  router.push({ pathname: "/care", params: { tab: "basis" } })
                }
              />
            </View>
          </View>

          {/* Theme Preference */}
          <View
            style={[
              styles.card,
              { backgroundColor: colors.surface, borderColor: colors.border },
            ]}
          >
            <Text style={[styles.cardTitle, { color: colors.foreground }]}>
              화면 분위기
            </Text>
            <View style={styles.themeRow}>
              {(
                [
                  ["system", "기기 설정"],
                  ["light", "밝은 한지"],
                  ["dark", "어두운 밤"],
                ] as Array<[ThemePreference, string]>
              ).map(([pref, label]) => {
                const active = themePref === pref;
                return (
                  <Pressable
                    key={pref}
                    onPress={() => setThemePref(pref)}
                    style={[
                      styles.themeChip,
                      {
                        backgroundColor: active ? softBg : colors.background,
                        borderColor: active ? colors.primary : colors.border,
                      },
                    ]}
                  >
                    <Text
                      style={{
                        fontSize: 13,
                        fontWeight: active ? "700" : "500",
                        color: active ? colors.primary : colors.foreground,
                      }}
                    >
                      {label}
                    </Text>
                  </Pressable>
                );
              })}
            </View>
          </View>

          {/* Cloud Sync & 28-Char Transfer Vault */}
          <View
            style={[
              styles.card,
              { backgroundColor: colors.surface, borderColor: colors.border },
            ]}
          >
            <View style={styles.cardTitleRow}>
              <IconSymbol name="lock.fill" size={18} color={colors.primary} />
              <Text style={[styles.cardTitle, { color: colors.foreground }]}>
                이어보기와 클라우드 보관함
              </Text>
            </View>
            <Text style={[styles.cardDesc, { color: colors.muted }]}>
              {syncLabel}
            </Text>

            <TactileButton
              title="지금 바로 동기화하기"
              variant="surface"
              minHeight={46}
              onPress={async () => {
                const ok = await syncNow();
                setToastMsg(
                  ok
                    ? "서버와 기록을 최신으로 맞췄어요."
                    : "지금은 연결이 어려워요. 기기에는 그대로 남아 있어요.",
                );
              }}
            />

            <View
              style={[
                styles.divider,
                { backgroundColor: colors.border },
              ]}
            />

            {vaultKey && data.sync ? (
              <View style={{ gap: 10 }}>
                <Text style={[styles.subHeading, { color: colors.primary }]}>
                  다른 기기 이어보기: 켜짐
                </Text>
                <Text style={[styles.cardDesc, { color: colors.muted }]}>
                  다른 기기에서 아래 28글자 열쇠를 넣으면 기록이 합쳐져요.
                  기록은 이 기기에서 잠근 뒤 보내므로 서버도 내용을 읽을 수 없어요.
                </Text>
                <View
                  style={[
                    styles.keyBox,
                    {
                      backgroundColor: colors.background,
                      borderColor: colors.border,
                    },
                  ]}
                >
                  <Text
                    selectable
                    style={[styles.keyText, { color: colors.foreground }]}
                  >
                    {prettyVaultKey(vaultKey)}
                  </Text>
                </View>
                <View style={styles.rowBtns}>
                  <TactileButton
                    title="열쇠 복사하기"
                    variant="primary"
                    minHeight={46}
                    style={{ flex: 1 }}
                    onPress={async () => {
                      const ok = await copyToClipboard(prettyVaultKey(vaultKey));
                      setToastMsg(
                        ok
                          ? "열쇠를 복사했어요. 안전한 곳에만 보관해 주세요."
                          : "위 열쇠를 직접 선택해 복사해 주세요.",
                      );
                    }}
                  />
                  <TactileButton
                    title="끄고 서버 삭제"
                    variant="surface"
                    minHeight={46}
                    style={{ flex: 1 }}
                    onPress={() => setShowDisableVaultModal(true)}
                  />
                </View>
              </View>
            ) : (
              <View style={{ gap: 10 }}>
                <Text style={[styles.subHeading, { color: colors.foreground }]}>
                  다른 기기에서도 이어볼까요?
                </Text>
                <Text style={[styles.cardDesc, { color: colors.muted }]}>
                  가입도 이메일도 필요 없어요. 28글자 열쇠로 이 기기에서 잠근 뒤
                  보관함에 저장해요.
                </Text>
                <TactileButton
                  title={busy ? "준비 중…" : "열쇠 만들고 이어보기 켜기"}
                  variant="primary"
                  disabled={busy}
                  minHeight={48}
                  onPress={handleEnableVault}
                />
                <Text style={[styles.inputLabel, { color: colors.muted }]}>
                  이미 다른 기기에서 만든 열쇠가 있다면
                </Text>
                <TextInput
                  value={keyInput}
                  onChangeText={setKeyInput}
                  placeholder="XXXX-XXXX-XXXX-XXXX-XXXX-XXXX-XXXX"
                  placeholderTextColor={colors.muted}
                  autoCapitalize="characters"
                  style={[
                    styles.input,
                    {
                      backgroundColor: colors.background,
                      borderColor: colors.border,
                      color: colors.foreground,
                    },
                  ]}
                />
                <TactileButton
                  title="이 열쇠로 이어보기"
                  variant="soft"
                  disabled={busy || !keyInput.trim()}
                  minHeight={46}
                  onPress={handleConnectKey}
                />
              </View>
            )}
          </View>

          {/* Export & Backup */}
          <View
            style={[
              styles.card,
              { backgroundColor: colors.surface, borderColor: colors.border },
            ]}
          >
            <Text style={[styles.cardTitle, { color: colors.foreground }]}>
              꺼내기와 백업
            </Text>
            <View style={styles.rowBtns}>
              <TactileButton
                title="전체 글 복사"
                variant="surface"
                minHeight={46}
                style={{ flex: 1 }}
                onPress={async () => {
                  const txt = formatFullPlainText(data);
                  if (!txt) {
                    setToastMsg("아직 복사할 기록이 없어요.");
                    return;
                  }
                  const ok = await copyToClipboard(txt);
                  setToastMsg(ok ? "전체 기록 글을 복사했어요." : "복사하지 못했어요.");
                }}
              />
              <TactileButton
                title="백업 JSON 복사"
                variant="surface"
                minHeight={46}
                style={{ flex: 1 }}
                onPress={async () => {
                  const ok = await copyToClipboard(formatBackupJson(data));
                  setToastMsg(ok ? "백업 데이터를 복사했어요." : "복사하지 못했어요.");
                }}
              />
            </View>
            <Text style={[styles.inputLabel, { color: colors.muted }]}>
              백업 불러오기 (지금 기록은 지우지 않고 합쳐요)
            </Text>
            <TextInput
              value={backupInput}
              onChangeText={setBackupInput}
              placeholder="복사해 둔 백업 JSON을 여기에 붙여 넣으세요"
              placeholderTextColor={colors.muted}
              multiline
              style={[
                styles.input,
                styles.multilineInput,
                {
                  backgroundColor: colors.background,
                  borderColor: colors.border,
                  color: colors.foreground,
                },
              ]}
            />
            <TactileButton
              title="붙여넣은 백업 합치기"
              variant="soft"
              disabled={!backupInput.trim()}
              minHeight={46}
              onPress={handleParseBackup}
            />
          </View>

          {/* Odd questions recovery */}
          {data.odd.length > 0 ? (
            <View
              style={[
                styles.card,
                { backgroundColor: colors.surface, borderColor: colors.border },
              ]}
            >
              <Text style={[styles.cardTitle, { color: colors.foreground }]}>
                숨겨 둔 질문 ({data.odd.length})
              </Text>
              <Text style={[styles.cardDesc, { color: colors.muted }]}>
                &apos;질문이 이상해요&apos;로 숨긴 질문이에요. 다시 보고 싶으면
                눌러서 꺼낼 수 있어요.
              </Text>
              {data.odd.map((q) => (
                <View key={q} style={styles.oddRow}>
                  <Text
                    style={[styles.oddText, { color: colors.foreground }]}
                    numberOfLines={2}
                  >
                    {q}
                  </Text>
                  <Pressable onPress={() => unmarkOddQuestion(q)}>
                    <Text style={{ fontSize: 13, color: colors.primary, fontWeight: "600" }}>
                      다시 보기
                    </Text>
                  </Pressable>
                </View>
              ))}
            </View>
          ) : null}

          {/* Danger Zone: Wipe all */}
          <Pressable
            onPress={() => setShowWipeModal(true)}
            style={styles.wipeBtn}
          >
            <Text style={[styles.wipeText, { color: colors.error }]}>
              내 기록 모두 지우기
            </Text>
          </Pressable>
        </View>
      </ScrollView>

      <ConfirmModal
        visible={showWipeModal}
        title="기록을 모두 지울까요?"
        message="되돌릴 수 없어요. 남겨 두고 싶다면 먼저 위에서 백업을 복사해 주세요. 서버와 이 기기의 기록이 모두 지워져요."
        confirmLabel="모두 지우기"
        destructive
        onCancel={() => setShowWipeModal(false)}
        onConfirm={async () => {
          setShowWipeModal(false);
          await wipeAll();
          setToastMsg("모든 기록을 깨끗하게 지웠어요.");
        }}
      />

      <ConfirmModal
        visible={showDisableVaultModal}
        title="이어보기를 끄고 서버 보관함을 지울까요?"
        message="이 기기에 저장된 기록은 그대로 남고, 다른 기기와 나누던 암호화 보관함만 서버에서 지워져요."
        confirmLabel="끄고 서버에서 지우기"
        destructive
        onCancel={() => setShowDisableVaultModal(false)}
        onConfirm={async () => {
          setShowDisableVaultModal(false);
          const res = await disableVault();
          setToastMsg(
            res.ok
              ? "이어보기를 끄고 서버 보관함을 지웠어요."
              : res.error || "끄지 못했어요.",
          );
        }}
      />

      <ConfirmModal
        visible={Boolean(pendingBackup)}
        title="백업을 불러올까요?"
        message={
          pendingBackup
            ? `백업에 기록이 ${pendingBackup.count}개 있어요. 지금 기록은 지우지 않고 합쳐요.`
            : ""
        }
        confirmLabel="합쳐서 불러오기"
        onCancel={() => setPendingBackup(null)}
        onConfirm={() => {
          if (pendingBackup) {
            mergeBackup(pendingBackup.data);
            setBackupInput("");
            setPendingBackup(null);
            setToastMsg("백업 기록을 지금 기록과 합쳤어요.");
          }
        }}
      />

      <UndoToast message={toastMsg} onDismiss={() => setToastMsg(null)} />
    </ScreenContainer>
  );
}

const styles = StyleSheet.create({
  scroll: {
    paddingHorizontal: 20,
    paddingTop: 18,
    paddingBottom: 48,
  },
  container: {
    width: "100%",
    maxWidth: 480,
    alignSelf: "center",
    gap: 14,
  },
  header: {
    gap: 6,
  },
  title: {
    fontSize: 26,
    fontWeight: "700",
  },
  subtitle: {
    fontSize: 14,
    lineHeight: 21,
  },
  card: {
    borderRadius: 22,
    borderWidth: 1,
    padding: 18,
    gap: 12,
  },
  cardTitleRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: 8,
  },
  cardTitle: {
    fontSize: 17,
    fontWeight: "700",
  },
  subHeading: {
    fontSize: 15,
    fontWeight: "700",
  },
  cardDesc: {
    fontSize: 13,
    lineHeight: 20,
  },
  careLinks: {
    gap: 8,
    marginTop: 4,
  },
  themeRow: {
    flexDirection: "row",
    gap: 8,
  },
  themeChip: {
    flex: 1,
    borderRadius: 14,
    borderWidth: 1.2,
    paddingVertical: 11,
    alignItems: "center",
  },
  divider: {
    height: 1,
    marginVertical: 4,
  },
  keyBox: {
    borderRadius: 14,
    borderWidth: 1,
    padding: 14,
  },
  keyText: {
    fontSize: 14,
    fontWeight: "700",
    letterSpacing: 1,
    textAlign: "center",
    lineHeight: 22,
  },
  rowBtns: {
    flexDirection: "row",
    gap: 10,
  },
  inputLabel: {
    fontSize: 12,
    fontWeight: "600",
    marginTop: 4,
  },
  input: {
    borderRadius: 14,
    borderWidth: 1,
    paddingHorizontal: 14,
    paddingVertical: 12,
    fontSize: 14,
  },
  multilineInput: {
    minHeight: 84,
    textAlignVertical: "top",
  },
  oddRow: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    gap: 10,
    paddingVertical: 6,
  },
  oddText: {
    flex: 1,
    fontSize: 14,
  },
  wipeBtn: {
    alignSelf: "center",
    paddingVertical: 14,
    paddingHorizontal: 16,
  },
  wipeText: {
    fontSize: 14,
    fontWeight: "600",
  },
});
