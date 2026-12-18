import React, { useCallback, useRef, useState } from "react";
import { View, TouchableOpacity, Image, StyleSheet, ActivityIndicator, Dimensions } from "react-native";
import { Text } from "@/components/AppText";
import Ionicons from "@expo/vector-icons/Ionicons";
import Svg, { Ellipse, Defs, Mask, Rect } from "react-native-svg";
import { CameraView, CameraType, useCameraPermissions } from "expo-camera";
import { compressAndConvertToBase64 } from "@/services/storage";

const SCREEN_W = Dimensions.get("window").width;
const OVAL_W = SCREEN_W - 64;
const OVAL_H = OVAL_W * 1.3;
const OVAL_RX = OVAL_W / 2;
const OVAL_RY = OVAL_H / 2;

function OvalOverlay({ borderColor }: { borderColor: string }) {
  return (
    <View
      pointerEvents="none"
      style={[
        StyleSheet.absoluteFill,
        {
          alignItems: "center",
          justifyContent: "center",
        },
      ]}
    >
      <Svg width={OVAL_W} height={OVAL_H}>
        <Defs>
          <Mask id="hole">
            <Rect width={OVAL_W} height={OVAL_H} fill="white" />
            <Ellipse
              cx={OVAL_RX}
              cy={OVAL_RY}
              rx={OVAL_RX - 3}
              ry={OVAL_RY - 3}
              fill="black"
            />
          </Mask>
        </Defs>
        <Rect width={OVAL_W} height={OVAL_H} fill="rgba(0,0,0,0.52)" mask="url(#hole)" />
        <Ellipse
          cx={OVAL_RX}
          cy={OVAL_RY}
          rx={OVAL_RX - 3}
          ry={OVAL_RY - 3}
          fill="none"
          stroke={borderColor}
          strokeWidth={3}
        />
      </Svg>
    </View>
  );
}

function OvalImagePreview({ base64, borderColor }: { base64: string; borderColor: string }) {
  return (
    <View
      style={{
        width: OVAL_W,
        height: OVAL_H,
        alignSelf: "center",
        position: "relative",
      }}
    >
      <View style={previewStyles.clip}>
        <Image source={{ uri: base64 }} style={previewStyles.img} />
      </View>
      <Svg width={OVAL_W} height={OVAL_H} style={StyleSheet.absoluteFill} pointerEvents="none">
        <Ellipse
          cx={OVAL_RX}
          cy={OVAL_RY}
          rx={OVAL_RX - 2}
          ry={OVAL_RY - 2}
          fill="none"
          stroke={borderColor}
          strokeWidth={3}
        />
      </Svg>
    </View>
  );
}

const previewStyles = StyleSheet.create({
  clip: {
    width: OVAL_W - 6,
    height: OVAL_H - 6,
    borderRadius: 999,
    overflow: "hidden",
    alignSelf: "center",
    marginTop: 3,
  },
  img: { width: "100%", height: "100%", resizeMode: "cover" },
});

interface SelfieStepProps {
  onComplete: (selfieBase64: string) => void;
  onBack: () => void;
  theme: any;
  styles: any;
}

export function SelfieStep({ onComplete, onBack, theme, styles }: SelfieStepProps) {
  const [phase, setPhase] = useState<"capture" | "preview">("capture");
  const [selfieBase64, setSelfieBase64] = useState<string | null>(null);
  const [capturing, setCapturing] = useState(false);
  const [cameraReady, setCameraReady] = useState(false);
  const [cameraError, setCameraError] = useState<string | null>(null);
  const [cameraKey, setCameraKey] = useState(0);

  const [permission, requestPermission] = useCameraPermissions();
  const cameraRef = useRef<CameraView>(null);
  const capturingRef = useRef(false);

  const takeSelfie = useCallback(async () => {
    if (!cameraRef.current || capturingRef.current) return;

    capturingRef.current = true;
    setCapturing(true);

    try {
      const photo = await cameraRef.current.takePictureAsync({
        base64: true,
        quality: 0.75,
        skipProcessing: false,
      });

      if (!photo) {
        capturingRef.current = false;
        setCapturing(false);
        return;
      }

      const selfieDataUri = photo.base64
        ? `data:image/jpeg;base64,${photo.base64}`
        : await compressAndConvertToBase64(photo.uri, 600, 0.6);

      setSelfieBase64(selfieDataUri);
      setPhase("preview");
    } catch (err) {
      console.error("[SelfieStep] takePictureAsync failed:", err);
      setCameraError("Camera capture failed. Please try again.");
    } finally {
      capturingRef.current = false;
      setCapturing(false);
    }
  }, []);

  const handleRetake = useCallback(() => {
    setSelfieBase64(null);
    setCameraError(null);
    setCameraReady(false);
    setCameraKey((key) => key + 1);
    setPhase("capture");
    capturingRef.current = false;
    setCapturing(false);
  }, []);

  if (!permission) {
    return (
      <View style={local.root}>
        <View style={local.centered}>
          <ActivityIndicator color={theme.primary} />
        </View>
      </View>
    );
  }

  if (!permission.granted) {
    return (
      <View style={local.root}>
        <View style={local.centered}>
          <Text style={[local.infoText, { color: theme.subtext }]}>
            Camera permission is needed to take your selfie.
          </Text>
          <TouchableOpacity style={styles.primaryButton} onPress={requestPermission}>
            <Text style={styles.primaryButtonText}>Grant Permission</Text>
          </TouchableOpacity>
        </View>
      </View>
    );
  }

  if (phase === "preview") {
    return (
      <View style={local.root}>
        <View style={local.captureRoot}>
          <View style={local.navRow}>
            <TouchableOpacity
              onPress={onBack}
              style={local.backButton}
              activeOpacity={0.75}
            >
              <Ionicons name="arrow-back-outline" size={18} color={theme.text} />
              <Text style={[local.backButtonText, { color: theme.text }]}>Previous</Text>
            </TouchableOpacity>
          </View>

          <View style={styles.stepHeader}>
            <Text style={styles.stepTitle}>Preview your selfie</Text>
            <Text style={styles.stepSubtitle}>
              This photo will be used as your profile picture.
            </Text>
          </View>

          {selfieBase64 && (
            <OvalImagePreview
              base64={selfieBase64}
              borderColor={theme.primary}
            />
          )}

          <View style={local.actionRow}>
            <TouchableOpacity
              style={styles.galleryButton}
              onPress={handleRetake}
              activeOpacity={0.75}
            >
              <Ionicons name="refresh-outline" size={16} color={theme.primary} />
              <Text style={styles.galleryButtonText}>Retake</Text>
            </TouchableOpacity>

            {selfieBase64 && (
              <TouchableOpacity
                style={[styles.primaryButton, { flex: 1 }]}
                onPress={() => onComplete(selfieBase64)}
                activeOpacity={0.85}
              >
                <Text style={styles.primaryButtonText}>Continue with this photo</Text>
                <Ionicons name="checkmark-outline" size={18} color="#fff" />
              </TouchableOpacity>
            )}
          </View>
        </View>
      </View>
    );
  }

  return (
    <View style={local.root}>
      <View style={local.captureRoot}>
        <View style={local.navRow}>
          <TouchableOpacity
            onPress={onBack}
            style={local.backButton}
            activeOpacity={0.75}
          >
            <Ionicons name="arrow-back-outline" size={18} color={theme.text} />
            <Text style={[local.backButtonText, { color: theme.text }]}>Previous</Text>
          </TouchableOpacity>
        </View>

        <View style={styles.stepHeader}>
          <Text style={styles.stepTitle}>Take a live selfie</Text>
          <Text style={styles.stepSubtitle}>
            Look straight at the camera, then tap capture.
          </Text>
        </View>

        <View style={local.ovalCamera}>
          <CameraView
            key={cameraKey}
            ref={cameraRef}
            style={StyleSheet.absoluteFill}
            facing={"front" as CameraType}
            onCameraReady={() => setCameraReady(true)}
            onMountError={(error) => {
              console.error("[SelfieStep] camera mount error:", error);
              setCameraError("Camera failed to start. Please retry.");
            }}
          />
          <OvalOverlay borderColor={capturing ? "#fff" : theme.primary} />
          {!cameraReady && !cameraError && (
            <View style={[StyleSheet.absoluteFill, local.statusOverlay]}>
              <ActivityIndicator size="large" color={theme.primaryText ?? "#fff"} />
            </View>
          )}
          {cameraError && (
            <View style={[StyleSheet.absoluteFill, local.statusOverlay]}>
              <Text style={local.errorText}>{cameraError}</Text>
              <TouchableOpacity
                style={[styles.primaryButton, { marginTop: 12, alignSelf: "stretch" }]}
                onPress={() => {
                  setCameraError(null);
                  setCameraReady(false);
                  setCameraKey((key) => key + 1);
                }}
              >
                <Text style={styles.primaryButtonText}>Try again</Text>
              </TouchableOpacity>
            </View>
          )}
          {capturing && (
            <View style={[StyleSheet.absoluteFill, local.statusOverlay]}>
              <ActivityIndicator size="large" color="#fff" />
            </View>
          )}
          <View style={local.liveChip}>
            <View style={local.liveDot} />
            <Text style={[local.liveChipText, { color: theme.primary }]}>Live selfie</Text>
          </View>
        </View>

        <TouchableOpacity
          style={[
            local.shutter,
            { borderColor: theme.primary },
            capturing && local.shutterDisabled,
          ]}
          onPress={takeSelfie}
          activeOpacity={0.8}
          disabled={capturing}
        >
          <View
            style={[
              local.shutterInner,
              { backgroundColor: capturing ? "#ccc" : theme.primary },
            ]}
          />
        </TouchableOpacity>

        <Text style={[local.hintText, { color: theme.subtext }]}>
          Make sure your face is centered and well lit.
        </Text>
      </View>
    </View>
  );
}

const local = StyleSheet.create({
  root: { flex: 1 },
  centered: {
    flex: 1,
    alignItems: "center",
    justifyContent: "center",
    gap: 12,
    paddingHorizontal: 20,
  },
  captureRoot: {
    flex: 1,
    alignItems: "center",
    justifyContent: "center",
    gap: 18,
    paddingBottom: 12,
  },
  ovalCamera: {
    width: OVAL_W,
    height: OVAL_H,
    alignSelf: "center",
    borderRadius: 24,
    overflow: "hidden",
    position: "relative",
    backgroundColor: "#0f172a",
  },
  statusOverlay: {
    alignItems: "center",
    justifyContent: "center",
    paddingHorizontal: 24,
    backgroundColor: "rgba(0,0,0,0.22)",
  },
  errorText: {
    color: "#fff",
    textAlign: "center",
    fontSize: 14,
    lineHeight: 20,
    fontWeight: "600",
  },
  liveChip: {
    position: "absolute",
    top: 14,
    left: 14,
    flexDirection: "row",
    alignItems: "center",
    gap: 6,
    paddingHorizontal: 10,
    paddingVertical: 6,
    borderRadius: 999,
    backgroundColor: "rgba(255,255,255,0.92)",
  },
  liveDot: {
    width: 8,
    height: 8,
    borderRadius: 4,
    backgroundColor: "#16a34a",
  },
  liveChipText: {
    fontSize: 12,
    fontWeight: "800",
  },
  shutter: {
    width: 74,
    height: 74,
    borderRadius: 37,
    borderWidth: 2,
    alignItems: "center",
    justifyContent: "center",
  },
  shutterDisabled: {
    opacity: 0.65,
  },
  shutterInner: {
    width: 58,
    height: 58,
    borderRadius: 29,
  },
  hintText: {
    fontSize: 13,
    fontWeight: "600",
    textAlign: "center",
    paddingHorizontal: 24,
  },
  infoText: {
    fontSize: 14,
    lineHeight: 20,
    textAlign: "center",
  },
  navRow: {
    width: "100%",
    paddingHorizontal: 20,
    paddingTop: 6,
    alignItems: "flex-start",
  },
  backButton: {
    flexDirection: "row",
    alignItems: "center",
    gap: 6,
    paddingVertical: 8,
    paddingHorizontal: 10,
    borderRadius: 999,
    backgroundColor: "rgba(255,255,255,0.75)",
  },
  backButtonText: {
    fontSize: 13,
    fontWeight: "700",
  },
  actionRow: {
    width: "100%",
    flexDirection: "row",
    gap: 12,
    paddingHorizontal: 20,
  },
});

export default SelfieStep;
