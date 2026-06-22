import { Redirect, useLocalSearchParams } from "expo-router";

export default function VisualSearchIndex() {
  const params = useLocalSearchParams<Record<string, string | string[]>>();

  return <Redirect href={{ pathname: "/screens/visual-search", params }} />;
}


