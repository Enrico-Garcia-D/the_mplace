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

async function blobFromUri(uri: string): Promise<Blob> {
  const response = await fetch(uri);
  if (!response.ok) {
    throw new Error(`Failed to fetch image from URI: ${response.status}`);
  }
  return response.blob();
}

async function prepareUploadUri(
  imageUri: string,
  resizeWidth: number,
  compressQuality: number,
): Promise<string> {
  if (imageUri.startsWith("http://") || imageUri.startsWith("https://") || imageUri.startsWith("data:")) {
    return imageUri;
  }

  const compressed = await ImageManipulator.manipulateAsync(
    imageUri,
    [{ resize: { width: resizeWidth } }],
    { compress: compressQuality, format: IMAGE_FORMAT },
  );

  return compressed.uri;
}

async function uploadImageToStorage(
  uid: string,
  imageUri: string,
  pathPrefix: string,
  resizeWidth: number,
  compressQuality: number,
): Promise<string> {
  if (imageUri.startsWith("http://") || imageUri.startsWith("https://")) {
    return imageUri;
  }

  const preparedUri = await prepareUploadUri(imageUri, resizeWidth, compressQuality);
  const blob = await blobFromUri(preparedUri);
  const storageRef = ref(storage, `verification/${uid}/${pathPrefix}/${Date.now()}.jpeg`);

  await uploadBytes(storageRef, blob, { contentType: "image/jpeg" });
  return getDownloadURL(storageRef);
}

export async function compressAndConvertToBase64(
  imageUri: string,
  resizeWidth: number = RESIZE_WIDTH_SELFIE,
  compressQuality: number = COMPRESS_QUALITY_SELFIE
): Promise<string> {
  if (imageUri.startsWith("data:image/") || imageUri.startsWith("http://") || imageUri.startsWith("https://")) {
    return imageUri;
  }

  const preparedUri = await prepareUploadUri(imageUri, resizeWidth, compressQuality);
  const base64 = await FileSystem.readAsStringAsync(preparedUri, {
    encoding: FileSystem.EncodingType.Base64,
  });

  return `data:image/jpeg;base64,${base64}`;
}

export const uploadGovernmentIdImageToFirestore = async (uid: string, imageUri: string): Promise<string> => {
  const downloadURL = await uploadImageToStorage(
    uid,
    imageUri,
    "id/main",
    RESIZE_WIDTH_ID,
    COMPRESS_QUALITY_ID,
  );

  await updateDoc(doc(db, "users", uid), {
    idPhotoURL: downloadURL,
  });

  return downloadURL;
};

export const uploadGovernmentIdImagesToFirestore = async (
  uid: string,
  frontImageUri: string,
  backImageUri: string
): Promise<{ frontURL: string; backURL: string }> => {
  const [frontURL, backURL] = await Promise.all([
    uploadImageToStorage(uid, frontImageUri, "id/front", RESIZE_WIDTH_ID, COMPRESS_QUALITY_ID),
    uploadImageToStorage(uid, backImageUri, "id/back", RESIZE_WIDTH_ID, COMPRESS_QUALITY_ID),
  ]);

  await updateDoc(doc(db, "users", uid), {
    idPhotoURLFront: frontURL,
    idPhotoURLBack: backURL,
  });

  return { frontURL, backURL };
};

export const updateUserProfilePhoto = async (
  uid: string,
  photoDataUri: string
): Promise<string> => {
  const downloadURL = await uploadImageToStorage(
    uid,
    photoDataUri,
    "profile",
    RESIZE_WIDTH_SELFIE,
    COMPRESS_QUALITY_SELFIE,
  );

  await updateDoc(doc(db, "users", uid), {
    photoURL: downloadURL,
    profilePhotoURL: downloadURL,
  });

  if (auth.currentUser?.uid === uid) {
    await updateProfile(auth.currentUser, { photoURL: downloadURL });
  }

  return downloadURL;
};

export async function uploadImageIfLocal(
  uid: string,
  uriOrUrl: string,
  pathPrefix: string
): Promise<string> {
  return uploadImageToStorage(
    uid,
    uriOrUrl,
    pathPrefix,
    RESIZE_WIDTH_ID,
    COMPRESS_QUALITY_ID,
  );
}
