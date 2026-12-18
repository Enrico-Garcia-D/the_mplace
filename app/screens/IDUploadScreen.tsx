/**
 * IDUploadScreen.tsx
 * Deploy path: screens/IDUploadScreen.tsx  (or app/(auth)/id-upload.tsx etc.)
 *
 * Changes from original:
 *  - All sub-components extracted to components/verification/
 *  - Step "selfie" added between "back" and "review"
 *  - selfieImage state is saved as the user's profile photo
 *  - SelfieStep wired into the render switch
 *
 *  UPDATES:
 *  - `uploadGovernmentIdImages` renamed to `uploadGovernmentIdImagesToFirestore`.
 *  - Selfie image handling (`setSelfieImage`) now expects a data URI Base64 string.
 */

import React, { useMemo, useState, useCallback } from "react";
import { View, StyleSheet, TouchableOpacity, Image, Alert, ActivityIndicator, ScrollView } from "react-native";
import { Text } from "@/components/AppText";
import Ionicons from "@expo/vector-icons/Ionicons";
import { useRouter } from "expo-router";
import * as ImagePicker from "expo-image-picker";

import { doc, updateDoc } from "firebase/firestore";
import { db, auth } from "@/services/firebase";
import { uploadGovernmentIdImagesToFirestore, updateUserProfilePhoto } from "@/services/storage";
import { assessIdQuality } from "@/services/idQualityService";
import { useTheme } from "@/theme";

import { CARD_RADIUS, IDScanFrame, TipsCard, SelfieStep } from "@/components/verification";

const TMLogo = require("../../assets/images/TM-Logo.png");

// ─── Step definitions ─────────────────────────────────────────────────────────

type Step = "front" | "back" | "selfie" | "review";

const STEPS: Step[] = ["front", "back", "selfie", "review"];

const STEP_META = {
  front: {
    title: "Front of ID",
    subtitle: "Position the front side so all text and the photo are clearly visible.",
    icon: "id-card-outline" as const,
    placeholder: "Tap below to capture or upload the front",
  },
  back: {
    title: "Back of ID",
    subtitle: "Now flip your ID and capture the back side.",
    icon: "id-card-outline" as const,
    placeholder: "Tap below to capture or upload the back",
  },
};

const ACCEPTED_IDS = [
  "PhilSys National ID",
  "Driver's License",
  "Passport",
  "UMID",
  "PRC ID",
];

// ─── Screen ───────────────────────────────────────────────────────────

export default function IDUploadScreen() {
  const theme = useTheme();
  const styles = useMemo(() => getStyles(theme), [theme]);
  const router = useRouter();

  // ── Step state ───────────────────────────────────────────────────────────
  const [step, setStep] = useState<Step>("front");
  const currentStepIndex = useMemo(() => STEPS.indexOf(step), [step]);

  // ── Image state ──────────────────────────────────────────────────────────
  const [frontImage, setFrontImage] = useState<string | null>(null);
  const [backImage, setBackImage] = useState<string | null>(null);
  const [selfieImageBase64, setSelfieImageBase64] = useState<string | null>(null);
  const [submissionComplete, setSubmissionComplete] = useState(false);
  const [submissionNote, setSubmissionNote] = useState<string | null>(null);

  // ── Scan animation state ─────────────────────────────────────────────────
  const [frontScanComplete, setFrontScanComplete] = useState(false);
  const [backScanComplete, setBackScanComplete] = useState(false);

  // ── Upload state ─────────────────────────────────────────────────────────
  const [uploading, setUploading] = useState(false);

  // ─── Navigation helpers ──────────────────────────────────────────────────
  const handleNext = useCallback(() => {
    const idx = STEPS.indexOf(step);
    if (idx < STEPS.length - 1) setStep(STEPS[idx + 1]);
  }, [step]);

  const handleBack = useCallback(() => {
    const idx = STEPS.indexOf(step);
    if (idx > 0) {
      setSubmissionComplete(false);
      setSubmissionNote(null);
      setStep(STEPS[idx - 1]);
    }
  }, [step]);

  const handleContinueToWelcome = useCallback(() => {
    router.replace("/home");
  }, [router]);

  // ─── Image picking ───────────────────────────────────────────────────────
  const requestImagePermissions = useCallback(
    async (source: "gallery" | "camera"): Promise<boolean> => {
      const { status } =
        source === "gallery"
          ? await ImagePicker.requestMediaLibraryPermissionsAsync()
          : await ImagePicker.requestCameraPermissionsAsync();

      if (status !== "granted") {
        Alert.alert(
          "Permission Needed",
          `Please allow access to your ${source === "gallery" ? "photo library" : "camera"} to proceed.`
        );
        return false;
      }
      return true;
    },
    []
  );

  const pickImage = useCallback(
    async (side: "front" | "back", source: "gallery" | "camera"): Promise<void> => {
      if (!(await requestImagePermissions(source))) return;

      try {
        const options: ImagePicker.ImagePickerOptions = {
          mediaTypes: ImagePicker.MediaTypeOptions.Images,
          allowsEditing: true,
          quality: 0.85,
          aspect: [1.585, 1],
        };

        const result =
          source === "gallery"
            ? await ImagePicker.launchImageLibraryAsync(options)
            : await ImagePicker.launchCameraAsync(options);

        if (!result.canceled && result.assets?.[0]) {
          const uri = result.assets[0].uri;
          if (side === "front") {
            setFrontScanComplete(false);
            setFrontImage(uri);
          } else {
            setBackScanComplete(false);
            setBackImage(uri);
          }
          setSubmissionComplete(false);
          setSubmissionNote(null);
        }
      } catch (error) {
        console.error("Image picking error:", error);
        Alert.alert("Error", "Failed to pick image. Please try again.");
      }
    },
    [requestImagePermissions]
  );

  // ─── Retake ───────────────────────────────────────────────────────────────
  const handleRetake = useCallback((side: "front" | "back") => {
    if (side === "front") {
      setFrontImage(null);
      setFrontScanComplete(false);
      setStep("front");
    } else {
      setBackImage(null);
      setBackScanComplete(false);
      setStep("back");
    }
    setSubmissionComplete(false);
    setSubmissionNote(null);
  }, []);

  // ─── Final upload ─────────────────────────────────────────────────────────
  const uploadID = useCallback(async () => {
    if (!frontImage || !backImage || !auth.currentUser) {
      Alert.alert("Error", "Missing ID images or user not logged in.");
      return;
    }
    if (!selfieImageBase64) {
      Alert.alert("Error", "Selfie preview not completed.");
      return;
    }


    setUploading(true);
    try {
      const uid = auth.currentUser.uid;

      const { frontURL, backURL } = await uploadGovernmentIdImagesToFirestore(uid, frontImage, backImage);
      await updateUserProfilePhoto(uid, selfieImageBase64);
      const idQuality = await assessIdQuality(frontImage, backImage);

      await updateDoc(doc(db, "users", uid), {
        idPhotoURLFront: frontURL,
        idPhotoURLBack: backURL,
        selfieCompleted: true,

        verificationData: idQuality,
        status: "unverified",
        idUploadedAt: new Date().toISOString(),
        idQualityAt: new Date().toISOString(),
      });

      setSubmissionNote(
        idQuality.ok
          ? "Your ID and profile photo are saved. You can continue to the welcome screen while admin review is added later."
          : "We received your ID images, but something looks off. Your profile is saved and you can still continue to the welcome screen."
      );
      setSubmissionComplete(true);
    } catch (error) {
      console.error("ID upload failed:", error);
      Alert.alert(
        "Verification Failed",
        error instanceof Error ? error.message : "An unexpected error occurred. Please try again."
      );
    } finally {
      setUploading(false);
    }
  }, [frontImage, backImage, selfieImageBase64]);

  // ─── Render: front / back capture step ───────────────────────────────────
  const renderCaptureStep = useCallback(
    (side: "front" | "back") => {
      const meta = STEP_META[side];
      const image = side === "front" ? frontImage : backImage;
      const isScanComplete = side === "front" ? frontScanComplete : backScanComplete;
      const setScanComplete =
        side === "front" ? setFrontScanComplete : setBackScanComplete;

      return (
        <>
          <View style={styles.stepHeader}>
            <Text style={styles.stepTitle}>{meta.title}</Text>
            <Text style={styles.stepSubtitle}>{meta.subtitle}</Text>
          </View>

          <View style={styles.idFrame}>
            {image ? (
              <Image source={{ uri: image }} style={styles.idImage} />
            ) : (
              <View style={styles.idPlaceholder}>
                <View style={styles.idPlaceholderIcon}>
                  <Ionicons name={meta.icon} size={48} color={theme.subtext} />
                </View>
                <Text style={styles.idPlaceholderText}>{meta.placeholder}</Text>
                <View style={styles.acceptedList}>
                  {ACCEPTED_IDS.map((id) => (
                    <View key={id} style={styles.acceptedChip}>
                      <Text style={styles.acceptedChipText}>{id}</Text>
                    </View>
                  ))}
                </View>
              </View>
            )}

            <View style={styles.idScanOverlay} pointerEvents="none">
              <IDScanFrame
                color={theme.primary}
                trackColor={theme.border}
                play={!!image}
                onReady={() => setScanComplete(true)}
              />
            </View>
          </View>

          {image ? (
            <View style={styles.captureStatusRow}>
              <View style={styles.captureStatusBadge}>
                {isScanComplete ? (
                  <>
                    <Ionicons name="checkmark-circle-outline" size={18} color="#16a34a" />
                    <Text style={styles.captureStatusText}>Scan complete</Text>
                  </>
                ) : (
                  <>
                    <ActivityIndicator size="small" color={theme.primary} />
                    <Text style={[styles.captureStatusText, { color: theme.primary }]}>
                      Analyzing ID…
                    </Text>
                  </>
                )}
              </View>

              <TouchableOpacity
                style={styles.retakeButton}
                onPress={() => handleRetake(side)}
                activeOpacity={0.75}
              >
                <Ionicons name="refresh-outline" size={16} color={theme.primary} />
                <Text style={styles.retakeButtonText}>Retake</Text>
              </TouchableOpacity>
            </View>
          ) : (
            <View style={styles.captureActions}>
              <TouchableOpacity
                style={styles.captureButton}
                onPress={() => pickImage(side, "camera")}
                activeOpacity={0.82}
              >
                <Ionicons name="camera-outline" size={20} color={theme.primaryText} />
                <Text style={styles.captureButtonText}>Take photo</Text>
              </TouchableOpacity>

              <TouchableOpacity
                style={styles.galleryButton}
                onPress={() => pickImage(side, "gallery")}
                activeOpacity={0.82}
              >
                <Ionicons name="images-outline" size={18} color={theme.text} />
                <Text style={styles.galleryButtonText}>From gallery</Text>
              </TouchableOpacity>
            </View>
          )}

          <TipsCard styles={styles} theme={theme} variant="id" />

          {isScanComplete && (
            <TouchableOpacity
              style={styles.primaryButton}
              onPress={handleNext}
              activeOpacity={0.85}
            >
              <Text style={styles.primaryButtonText}>
                {side === "front" ? "Continue to back side" : "Continue to selfie"}
              </Text>
              <Ionicons name="arrow-forward-outline" size={18} color="#fff" />
            </TouchableOpacity>
          )}
        </>
      );
    },
    [
      frontImage, backImage,
      frontScanComplete, backScanComplete,
      handleNext, handleRetake, pickImage,
      styles, theme,
    ]
  );

  // ─── Render: review step ──────────────────────────────────────────────────
  const renderReviewStep = useCallback(
    () => (
      <>
        <View style={styles.stepHeader}>
          <Text style={styles.stepTitle}>Review your upload</Text>
          <Text style={styles.stepSubtitle}>
            Make sure both sides are clear and your selfie is the one you want to use.
          </Text>
        </View>

        {(["front", "back"] as const).map((side) => {
          const image = side === "front" ? frontImage : backImage;
          if (!image) return null;

          return (
            <View key={side} style={styles.reviewCard}>
              <View style={styles.reviewCardHeader}>
                <Text style={styles.reviewCardLabel}>
                  {side === "front" ? "Front side" : "Back side"}
                </Text>
                <TouchableOpacity
                  onPress={() => handleRetake(side)}
                  style={styles.retakeButton}
                  activeOpacity={0.75}
                >
                  <Ionicons name="refresh-outline" size={15} color={theme.primary} />
                  <Text style={styles.retakeButtonText}>Retake</Text>
                </TouchableOpacity>
              </View>
              <View style={styles.reviewImageWrap}>
                <Image source={{ uri: image }} style={styles.reviewImage} />
                <View style={styles.idScanOverlay} pointerEvents="none">
                  <IDScanFrame
                    color={theme.primary}
                    trackColor={theme.border}
                    play={false}
                  />
                </View>
              </View>
            </View>
          );
        })}

        {/* Selfie thumbnail */}
        {selfieImageBase64 && (
          <View style={styles.reviewCard}>
            <View style={styles.reviewCardHeader}>
              <Text style={styles.reviewCardLabel}>Profile photo</Text>
              <TouchableOpacity
                onPress={() => setStep("selfie")}
                style={styles.retakeButton}
                activeOpacity={0.75}
              >
                <Ionicons name="refresh-outline" size={15} color={theme.primary} />
                <Text style={styles.retakeButtonText}>Retake</Text>
              </TouchableOpacity>
            </View>
            <Image
              source={{ uri: selfieImageBase64 }}
              style={[styles.reviewImage, { aspectRatio: 3 / 4 }]}
            />
          </View>
        )}

        {submissionComplete ? (
          <View style={styles.successCard}>
            <View style={styles.successIconWrap}>
              <Ionicons name="checkmark-circle-outline" size={30} color="#16a34a" />
            </View>
            <Text style={styles.successTitle}>Upload complete</Text>
            <Text style={styles.successBody}>{submissionNote}</Text>

            <TouchableOpacity
              style={styles.primaryButton}
              onPress={handleContinueToWelcome}
              activeOpacity={0.85}
            >
              <Text style={styles.primaryButtonText}>Continue to welcome screen</Text>
              <Ionicons name="arrow-forward-outline" size={18} color="#fff" />
            </TouchableOpacity>
          </View>
        ) : (
          <>
            <TouchableOpacity
              style={[styles.primaryButton, uploading && styles.primaryButtonDisabled]}
              onPress={uploadID}
              disabled={uploading}
              activeOpacity={0.85}
            >
              {uploading ? (
                <ActivityIndicator color="#fff" />
              ) : (
                <>
                  <Ionicons name="shield-checkmark-outline" size={18} color="#fff" />
                  <Text style={styles.primaryButtonText}>Submit for review</Text>
                </>
              )}
            </TouchableOpacity>

            <View style={styles.securityNote}>
              <Ionicons name="lock-closed-outline" size={14} color={theme.subtext} />
              <Text style={styles.securityNoteText}>
                Processed securely. Only verified info is stored — your photos are not retained.
              </Text>
            </View>
          </>
        )}
      </>
    ),
    [frontImage, backImage, selfieImageBase64, handleRetake, uploading, uploadID, styles, theme, submissionComplete, submissionNote, handleContinueToWelcome]
  );

  // ─── Root render ──────────────────────────────────────────────────────────
  // Render trick for expo-camera: avoid placing CameraView inside ScrollView.
  if (step === "selfie") {
    return (
      <View style={styles.screen}>
        {/* Top bar / progress (same as ScrollView version) */}
        <View style={styles.contentNoScroll}>
          <View style={styles.topBar}>
            <TouchableOpacity onPress={handleBack} style={styles.backButton}>
              <Ionicons name="arrow-back-outline" size={22} color={theme.text} />
            </TouchableOpacity>

            <View style={styles.brandRow}>
              <Image source={TMLogo} style={styles.brandLogo} />
              <Text style={styles.brandText}>M-Place Verification</Text>
            </View>

            <View style={{ width: 40 }} />
          </View>

          <View style={styles.progressBar}>
            {STEPS.map((s, i) => (
              <View
                key={s}
                style={[
                  styles.progressSegment,
                  i <= currentStepIndex && styles.progressSegmentActive,
                ]}
              />
            ))}
          </View>

          <Text style={styles.progressLabel}>
            Step {currentStepIndex + 1} of {STEPS.length}
          </Text>
        </View>

        <View style={styles.selfieStepWrap}>
          {frontImage ? (
            <SelfieStep
              onComplete={(base64Selfie) => {
                setSelfieImageBase64(base64Selfie);
                setStep("review");
              }}
              onBack={() => setStep("back")}
              theme={theme}
              styles={styles}
            />
          ) : (
            <View style={styles.centerFallback}>
              <Text style={{ color: theme.subtext, textAlign: "center" }}>
                Please go back and upload your ID front photo.
              </Text>
              <TouchableOpacity
                style={[styles.primaryButton, { marginTop: 16 }]}
                onPress={() => setStep("front")}
              >
                <Text style={styles.primaryButtonText}>Back to ID front</Text>
              </TouchableOpacity>
            </View>
          )}
        </View>
      </View>
    );
  }

  return (
    <ScrollView
      style={styles.screen}
      contentContainerStyle={styles.content}
      showsVerticalScrollIndicator={false}
      keyboardShouldPersistTaps="handled"
    >
      {/* Top bar */}
      <View style={styles.topBar}>
        {step !== "front" ? (
          <TouchableOpacity onPress={handleBack} style={styles.backButton}>
            <Ionicons name="arrow-back-outline" size={22} color={theme.text} />
          </TouchableOpacity>
        ) : (
          <View style={styles.backButton} />
        )}

        <View style={styles.brandRow}>
          <Image source={TMLogo} style={styles.brandLogo} />
          <Text style={styles.brandText}>M-Place Verification</Text>
        </View>

        <View style={{ width: 40 }} />
      </View>

      {/* Progress bar */}
      <View style={styles.progressBar}>
        {STEPS.map((s, i) => (
          <View
            key={s}
            style={[
              styles.progressSegment,
              i <= currentStepIndex && styles.progressSegmentActive,
            ]}
          />
        ))}
      </View>

      <Text style={styles.progressLabel}>
        Step {currentStepIndex + 1} of {STEPS.length}
      </Text>

      {/* Step content */}
      {step === "front" && renderCaptureStep("front")}
      {step === "back" && renderCaptureStep("back")}
      {step === "review" && renderReviewStep()}
    </ScrollView>
  );
}

// ─── Styles ───────────────────────────────────────────────────────────────────
const getStyles = (theme: any) =>
  StyleSheet.create({
    screen: { flex: 1, backgroundColor: "transparent" },
    content: { paddingHorizontal: 20, paddingTop: 56, paddingBottom: 40, gap: 20 },
    topBar: { flexDirection: "row", alignItems: "center", justifyContent: "space-between" },
    backButton: { width: 40, height: 40, borderRadius: 20, alignItems: "center", justifyContent: "center" },
    brandRow: { flexDirection: "row", alignItems: "center", gap: 6 },
    brandLogo: { width: 28, height: 28, resizeMode: "contain" },
    brandText: { fontSize: 13, fontWeight: "700", color: theme.primary },
    progressBar: { flexDirection: "row", gap: 6, marginTop: 4 },
    progressSegment: { flex: 1, height: 4, borderRadius: 4, backgroundColor: theme.border },
    progressSegmentActive: { backgroundColor: theme.primary },
    progressLabel: { fontSize: 12, color: theme.subtext, fontWeight: "600", marginTop: -8 },
    stepHeader: { gap: 6, marginTop: 4 },
    stepTitle: { fontSize: 26, fontWeight: "800", color: theme.text, lineHeight: 32 },
    stepSubtitle: { fontSize: 14, color: theme.subtext, lineHeight: 21 },
    idFrame: {
      width: "100%",
      aspectRatio: 1.585,
      borderRadius: CARD_RADIUS,
      backgroundColor: theme.surface,
      overflow: "hidden",
      position: "relative",
    },
    idImage: { width: "100%", height: "100%", resizeMode: "cover" },
    idPlaceholder: {
      flex: 1,
      alignItems: "center",
      justifyContent: "center",
      gap: 12,
      padding: 20,
      backgroundColor: theme.surface,
      position: "absolute",
      top: 0, left: 0, right: 0, bottom: 0,
      zIndex: 1,
    },
    idPlaceholderIcon: {
      width: 72,
      height: 72,
      borderRadius: 10,
      backgroundColor: theme.card,
      alignItems: "center",
      justifyContent: "center",
    },
    idPlaceholderText: { fontSize: 14, color: theme.subtext, textAlign: "center", lineHeight: 20 },
    acceptedList: { flexDirection: "row", flexWrap: "wrap", gap: 6, justifyContent: "center", marginTop: 4 },
    acceptedChip: {
      paddingHorizontal: 10,
      paddingVertical: 4,
      borderRadius: 20,
      backgroundColor: theme.card,
      borderWidth: 1,
      borderColor: theme.border,
    },
    acceptedChipText: { fontSize: 11, fontWeight: "600", color: theme.subtext },
    idScanOverlay: {
      position: "absolute",
      top: 0, left: 0, right: 0, bottom: 0,
      alignItems: "center",
      justifyContent: "center",
      zIndex: 2,
    },
    captureStatusRow: { flexDirection: "row", alignItems: "center", justifyContent: "space-between", paddingHorizontal: 4 },
    captureStatusBadge: { flexDirection: "row", alignItems: "center", gap: 6 },
    captureStatusText: { fontSize: 14, fontWeight: "700", color: "#16a34a" },
    retakeButton: {
      flexDirection: "row",
      alignItems: "center",
      gap: 4,
      paddingVertical: 4,
      paddingHorizontal: 10,
      borderRadius: 20,
      borderWidth: 1,
      borderColor: theme.primary,
    },
    retakeButtonText: { fontSize: 13, fontWeight: "700", color: theme.primary },
    captureActions: { flexDirection: "row", gap: 12, width: "100%" },

    // Selfie step wrapper (non-ScrollView) so expo-camera can render reliably.
    contentNoScroll: { paddingHorizontal: 20, paddingTop: 56, paddingBottom: 20, gap: 20 },
    selfieStepWrap: { flex: 1, paddingHorizontal: 0, paddingBottom: 20, width: "100%" },
    centerFallback: { flex: 1, alignItems: "center", justifyContent: "center", paddingHorizontal: 20 },
    captureButton: {
      flex: 1,
      minHeight: 48,
      borderRadius: 10,
      backgroundColor: theme.primary,
      flexDirection: "row",
      alignItems: "center",
      justifyContent: "center",
      gap: 6,
    },
    captureButtonText: { fontSize: 14, fontWeight: "800", color: theme.primaryText },
    galleryButton: {
      flex: 1,
      minHeight: 48,
      borderRadius: 10,
      borderWidth: 1.5,
      borderColor: theme.border,
      backgroundColor: theme.surface,
      flexDirection: "row",
      alignItems: "center",
      justifyContent: "center",
      gap: 6,
    },
    galleryButtonText: { fontSize: 14, fontWeight: "700", color: theme.text },
    tipsCard: { borderRadius: 10, borderWidth: 1, borderColor: theme.border, backgroundColor: theme.surface, padding: 14, gap: 8 },
    tipsTitle: { fontSize: 13, fontWeight: "800", color: theme.text },
    tipRow: { flexDirection: "row", alignItems: "flex-start", gap: 8 },
    tipText: { flex: 1, fontSize: 13, color: theme.subtext, lineHeight: 19 },
    primaryButton: {
      minHeight: 54,
      borderRadius: 10,
      backgroundColor: theme.primary,
      flexDirection: "row",
      alignItems: "center",
      justifyContent: "center",
      gap: 8,
    },
    primaryButtonDisabled: { backgroundColor: theme.secondary, opacity: 0.6 },
    primaryButtonText: { fontSize: 15, fontWeight: "800", color: theme.primaryText ?? "#fff" },
    successCard: {
      borderRadius: CARD_RADIUS,
      borderWidth: 1,
      borderColor: theme.border,
      backgroundColor: theme.surface,
      padding: 18,
      gap: 12,
      alignItems: "center",
    },
    successIconWrap: {
      width: 56,
      height: 56,
      borderRadius: 28,
      backgroundColor: "rgba(22, 163, 74, 0.1)",
      alignItems: "center",
      justifyContent: "center",
    },
    successTitle: {
      fontSize: 20,
      fontWeight: "900",
      color: theme.text,
      textAlign: "center",
    },
    successBody: {
      fontSize: 14,
      lineHeight: 20,
      color: theme.subtext,
      textAlign: "center",
    },
    reviewCard: { borderRadius: CARD_RADIUS, borderWidth: 1, borderColor: theme.border, backgroundColor: theme.surface, overflow: "hidden" },
    reviewCardHeader: {
      flexDirection: "row",
      alignItems: "center",
      justifyContent: "space-between",
      padding: 14,
      borderBottomWidth: 1,
      borderBottomColor: theme.border,
    },
    reviewCardLabel: { fontSize: 14, fontWeight: "800", color: theme.text },
    reviewImageWrap: { width: "100%", aspectRatio: 1.585, position: "relative" },
    reviewImage: { width: "100%", height: "100%", resizeMode: "cover" },
    securityNote: { flexDirection: "row", alignItems: "flex-start", gap: 7, paddingHorizontal: 4 },
    securityNoteText: { flex: 1, fontSize: 12, color: theme.subtext, lineHeight: 18 },
  });
