# TODO: Fix TS errors in SelfieStep + functions

- [ ] Update `app/components/verification/SelfieStep.tsx`
  - [ ] Remove `useFaceDetector`/`useFrameProcessor` imports if not exported by installed `vision-camera-face-detector`
  - [ ] Fix `Camera` ref typing error (Camera used as a type)
  - [ ] Remove/replace unsupported `<Camera frameProcessor>` prop usage for installed `react-native-vision-camera`
  - [ ] Ensure face-alignment auto-capture still works (or gracefully degrades) without TS errors

- [ ] Verify `functions/src/matchFaces.ts` has no remaining TS errors
  - [ ] Confirm context/auth usage compiles cleanly

- [ ] Run typecheck once `tsc` prompt is resolved

