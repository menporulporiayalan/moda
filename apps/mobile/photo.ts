import { launchImageLibraryAsync } from 'expo-image-picker';
import { manipulateAsync, SaveFormat } from 'expo-image-manipulator';

const JPEG_PREFIX = 'data:image/jpeg;base64,';
const MAX_URL_LENGTH = 6_000_000;

export async function pickDress(): Promise<string | null> {
  const result = await launchImageLibraryAsync({
    mediaTypes: ['images'],
    allowsMultipleSelection: false,
    quality: 1,
  });
  if (result.canceled) return null;

  const asset = result.assets[0];
  if (!asset?.uri) throw new Error('Choose a readable photo.');

  let { width, height } = asset;
  let uri = asset.uri;
  for (const limit of [1800, 1200, 800]) {
    const resize = width >= height ? { width: limit } : { height: limit };
    const image = await manipulateAsync(
      uri,
      Math.max(width, height) > limit ? [{ resize }] : [],
      { format: SaveFormat.JPEG, compress: 0.85, base64: true },
    );
    if (!image.base64) throw new Error('Could not convert this photo to JPEG.');
    if (JPEG_PREFIX.length + image.base64.length <= MAX_URL_LENGTH) {
      return JPEG_PREFIX + image.base64;
    }
    // The picker can return zero dimensions. Retry using the decoded image.
    ({ uri, width, height } = image);
  }
  throw new Error('This photo is too large. Choose a smaller image.');
}
