import * as FileSystem from "expo-file-system";
import * as ImageManipulator from "expo-image-manipulator";
import { updateProfile } from "firebase/auth";
import { doc, updateDoc } from "firebase/firestore";
import { ref, uploadBytes, getDownloadURL } from "firebase/storage";
import { auth, db, storage } from "./firebase";

const RESIZE_WIDTH_ID = 800;
const COMPRESS_QUALITY_ID = 0.5;
const RESIZE_WIDTH_SELFIE = 600;
const COMPRESS_QUALITY_SELFIE = 0.4;
const IMAGE_FORMAT = ImageManipulator.SaveFormat.JPEG;
const BASE64_PREFIX = "data:image/jpeg;base64,";

export async function compressAndConvertToBase64(
  imageUri: string,
  resizeWidth: number = RESIZE_WIDTH_SELFIE,
  compressQuality: number = COMPRESS_QUALITY_SELFIE
): Promise<string> {
  const compressed = await ImageManipulator.manipulateAsync(
    imageUri,
    [{ resize: { width: resizeWidth } }],
    { compress: compressQuality, format: IMAGE_FORMAT }
  );

  const base64 = await FileSystem.readAsStringAsync(compressed.uri, {
    encoding: FileSystem.EncodingType.Base64,
  });

  return `${BASE64_PREFIX}${base64}`;
}

async function uriToBlob(uri: string): Promise<Blob> {
  const response = await fetch(uri);
  if (!response.ok) {
    throw new Error(`Failed to fetch image from URI: ${uri}, Status: ${response.status}`);
  }
  return response.blob();
}

export const uploadGovernmentIdImageToFirestore = async (uid: string, imageUri: string): Promise<string> => {
  const base64Image = await compressAndConvertToBase64(
    imageUri,
    RESIZE_WIDTH_ID,
    COMPRESS_QUALITY_ID
  );

  await updateDoc(doc(db, "users", uid), {
    idPhotoURL: base64Image,
  });

  return base64Image;
};

export const uploadGovernmentIdImagesToFirestore = async (
  uid: string,
  frontImageUri: string,
  backImageUri: string
): Promise<{ frontURL: string; backURL: string }> => {
  const [base64Front, base64Back] = await Promise.all([
    compressAndConvertToBase64(frontImageUri, RESIZE_WIDTH_ID, COMPRESS_QUALITY_ID),
    compressAndConvertToBase64(backImageUri, RESIZE_WIDTH_ID, COMPRESS_QUALITY_ID),
  ]);

  await updateDoc(doc(db, "users", uid), {
    idPhotoURLFront: base64Front,
    idPhotoURLBack: base64Back,
  });

  return { frontURL: base64Front, backURL: base64Back };
};

export const updateUserProfilePhoto = async (
  uid: string,
  photoDataUri: string
): Promise<string> => {
  await updateDoc(doc(db, "users", uid), {
    photoURL: photoDataUri,
    profilePhotoURL: photoDataUri,
  });

  if (auth.currentUser?.uid === uid) {
    await updateProfile(auth.currentUser, { photoURL: photoDataUri });
  }

  return photoDataUri;
};

export async function uploadImageIfLocal(
  uid: string,
  uriOrUrl: string,
  pathPrefix: string
): Promise<string> {
  if (uriOrUrl.startsWith("http://") || uriOrUrl.startsWith("https://")) {
    return uriOrUrl;
  }

  const compressed = await ImageManipulator.manipulateAsync(
    uriOrUrl,
    [{ resize: { width: RESIZE_WIDTH_ID } }],
    { compress: COMPRESS_QUALITY_ID, format: IMAGE_FORMAT }
  );

  const blob = await uriToBlob(compressed.uri);

  const storageRef = ref(storage, `verification/${uid}/${pathPrefix}/${Date.now()}.jpeg`);
  await uploadBytes(storageRef, blob, { contentType: "image/jpeg" });
  const downloadURL = await getDownloadURL(storageRef);

  return downloadURL;
}
