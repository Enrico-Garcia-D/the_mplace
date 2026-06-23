import { Redirect, useLocalSearchParams } from "expo-router";

export default function VisualSearchIndex() {
  const params = useLocalSearchParams<Record<string, string | string[]>>();
  const seedImageUri = Array.isArray(params.seedImageUri)
    ? params.seedImageUri[0]
    : params.seedImageUri;

  return (
    <Redirect
      href={
        seedImageUri
          ? { pathname: "/screens/visual-search", params: { seedImageUri } }
          : "/screens/visual-search"
      }
    />
  );
}


