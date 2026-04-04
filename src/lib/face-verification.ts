import * as faceapi from "@vladmandic/face-api";
import { supabase } from "@/integrations/supabase/client";

export const REQUIRED_FACE_SAMPLES = 3;

const FACE_SAMPLE_PROMPTS = [
  "Look straight at the camera.",
  "Turn your face slightly to the left.",
  "Turn your face slightly to the right.",
];

const MODEL_URL = "https://cdn.jsdelivr.net/npm/@vladmandic/face-api/model";
const FACE_MATCH_THRESHOLD = 0.6;

let modelsPromise: Promise<void> | null = null;

type StoredFacePayload = {
  version: number;
  type: "multi-angle-face";
  samples: Array<{
    label: string;
    image: string;
  }>;
};

const ensureModelsLoaded = async () => {
  if (!modelsPromise) {
    modelsPromise = (async () => {
      const tf = faceapi.tf as any;
      try {
        if (tf.setBackend) await tf.setBackend("webgl");
      } catch {
        if (tf.setBackend) await tf.setBackend("cpu");
      }

      if (tf.ready) await tf.ready();
      await Promise.all([
        faceapi.nets.tinyFaceDetector.loadFromUri(MODEL_URL),
        faceapi.nets.faceLandmark68Net.loadFromUri(MODEL_URL),
        faceapi.nets.faceRecognitionNet.loadFromUri(MODEL_URL),
      ]);
    })();
  }

  await modelsPromise;
};

const loadImage = (src: string) =>
  new Promise<HTMLImageElement>((resolve, reject) => {
    const image = new Image();
    image.crossOrigin = "anonymous";
    image.onload = () => resolve(image);
    image.onerror = () => reject(new Error("Failed to load face image"));
    image.src = src;
  });

const getDescriptor = async (imageSource: string) => {
  await ensureModelsLoaded();

  const image = await loadImage(imageSource);
  const result = await faceapi
    .detectSingleFace(image, new faceapi.TinyFaceDetectorOptions({ inputSize: 320, scoreThreshold: 0.5 }))
    .withFaceLandmarks()
    .withFaceDescriptor();

  return result?.descriptor ?? null;
};

const getStoredDescriptors = async (storedFaceData: string | null | undefined) => {
  const registeredImages = extractFaceRegistrationImages(storedFaceData);
  const descriptors = await Promise.all(registeredImages.map((image) => getDescriptor(image)));
  return descriptors.filter((descriptor): descriptor is Float32Array => Boolean(descriptor));
};

const getBestDistance = (sourceDescriptors: Float32Array[], targetDescriptors: Float32Array[]) => {
  let bestDistance = Number.POSITIVE_INFINITY;

  for (const sourceDescriptor of sourceDescriptors) {
    for (const targetDescriptor of targetDescriptors) {
      const distance = faceapi.euclideanDistance(sourceDescriptor, targetDescriptor);
      bestDistance = Math.min(bestDistance, distance);
    }
  }

  return bestDistance;
};

export const getFaceSamplePrompt = (sampleCount: number) =>
  FACE_SAMPLE_PROMPTS[Math.min(sampleCount, FACE_SAMPLE_PROMPTS.length - 1)];

export const serializeFaceRegistration = (images: string[]) => {
  const payload: StoredFacePayload = {
    version: 2,
    type: "multi-angle-face",
    samples: images.map((image, index) => ({
      label: FACE_SAMPLE_PROMPTS[index] ?? `Sample ${index + 1}`,
      image,
    })),
  };

  return JSON.stringify(payload);
};

export const extractFaceRegistrationImages = (storedFaceData: string | null | undefined) => {
  if (!storedFaceData) return [];

  if (storedFaceData.startsWith("data:image/")) {
    return [storedFaceData];
  }

  try {
    const parsed = JSON.parse(storedFaceData) as Record<string, unknown>;

    if (Array.isArray(parsed.samples)) {
      return (parsed.samples as Array<{ image?: string }>).map((s) => s.image).filter((i): i is string => Boolean(i));
    }

    if (Array.isArray(parsed.images)) {
      return (parsed.images as string[]).filter((i): i is string => Boolean(i));
    }

    if (typeof parsed.image === "string") {
      return [parsed.image];
    }
  } catch {
    return [];
  }

  return [];
};

export const compareRegisteredFaces = async ({
  firstStoredFaceData,
  secondStoredFaceData,
}: {
  firstStoredFaceData: string | null | undefined;
  secondStoredFaceData: string | null | undefined;
}) => {
  const [firstDescriptors, secondDescriptors] = await Promise.all([
    getStoredDescriptors(firstStoredFaceData),
    getStoredDescriptors(secondStoredFaceData),
  ]);

  if (!firstDescriptors.length || !secondDescriptors.length) {
    return {
      matched: false,
      message: "Both stores must have readable registered admin face data.",
    };
  }

  const bestDistance = getBestDistance(firstDescriptors, secondDescriptors);

  return bestDistance <= FACE_MATCH_THRESHOLD
    ? {
        matched: true,
        message: "Both stores are registered to the same admin face.",
        distance: bestDistance,
      }
    : {
        matched: false,
        message: "The linked stores are registered with different admin faces, so switching is denied.",
        distance: bestDistance,
      };
};

export const verifyFaceMatch = async ({
  capturedImage,
  storedFaceData,
}: {
  capturedImage: string;
  storedFaceData: string | null | undefined;
}) => {
  const registeredImages = extractFaceRegistrationImages(storedFaceData);

  if (!registeredImages.length) {
    return {
      verified: false,
      message: "No registered face data found. Please register again.",
    };
  }

  const [capturedDescriptor, storedDescriptors] = await Promise.all([
    getDescriptor(capturedImage),
    getStoredDescriptors(storedFaceData),
  ]);

  if (!capturedDescriptor) {
    return {
      verified: false,
      message: "No clear face detected. Please face the camera in better lighting.",
    };
  }

  if (!storedDescriptors.length) {
    return {
      verified: false,
      message: "Registered face data could not be read. Please register your face again.",
    };
  }

  const bestDistance = getBestDistance([capturedDescriptor], storedDescriptors);

  return bestDistance <= FACE_MATCH_THRESHOLD
    ? { verified: true, message: "Face verified successfully.", distance: bestDistance }
    : {
        verified: false,
        message: "Face not recognized. Try better lighting or register again with multiple angles.",
        distance: bestDistance,
      };
};

/**
 * Checks that the face samples being registered are not already registered
 * to any other store. Each store must have a unique admin face.
 *
 * @param newFaceImages  Base-64 images captured during registration
 * @param excludeStoreId The store being registered (skip it in the comparison)
 * @returns `{ unique: true }` or `{ unique: false, conflictStoreName }`.
 */
export const checkFaceUniqueness = async ({
  newFaceImages,
  excludeStoreId,
}: {
  newFaceImages: string[];
  excludeStoreId: string;
}): Promise<{ unique: boolean; conflictStoreName?: string }> => {
  // Get descriptors for the new face being registered
  const newDescriptors = (
    await Promise.all(newFaceImages.map((img) => getDescriptor(img)))
  ).filter((d): d is Float32Array => Boolean(d));

  if (!newDescriptors.length) {
    // Can't extract face — let the caller handle that separately
    return { unique: true };
  }

  // Fetch all stores that already have face data (except the current store)
  const { data: otherStores, error } = await supabase
    .from("stores")
    .select("id, name, admin_face_data")
    .neq("id", excludeStoreId)
    .not("admin_face_data", "is", null);

  if (error || !otherStores?.length) {
    return { unique: true };
  }

  for (const store of otherStores) {
    const storedFace = (store as any).admin_face_data as string | null;
    if (!storedFace) continue;

    const storedDescriptors = await getStoredDescriptors(storedFace);
    if (!storedDescriptors.length) continue;

    const bestDistance = getBestDistance(newDescriptors, storedDescriptors);
    if (bestDistance <= FACE_MATCH_THRESHOLD) {
      return { unique: false, conflictStoreName: store.name };
    }
  }

  return { unique: true };
};