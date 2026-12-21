import { ImageManipulator, SaveFormat } from 'expo-image-manipulator'
import * as ImagePicker from 'expo-image-picker'

export interface PickImageResult {
  dataUri: string | null
  error?: string
}

const MAX_DATA_URI_LENGTH = 590000

async function compressToDataUri(
  uri: string,
  width: number,
  compress: number
): Promise<string | null> {
  const context = ImageManipulator.manipulate(uri)
  const rendered = await context.resize({ width }).renderAsync()
  const saved = await rendered.saveAsync({
    compress,
    format: SaveFormat.JPEG,
    base64: true,
  })

  if (!saved.base64) {
    return null
  }

  return `data:image/jpeg;base64,${saved.base64}`
}

export async function pickAndCompressImage(
  source: 'camera' | 'library'
): Promise<PickImageResult> {
  const permission =
    source === 'camera'
      ? await ImagePicker.requestCameraPermissionsAsync()
      : await ImagePicker.requestMediaLibraryPermissionsAsync()

  if (!permission.granted) {
    return {
      dataUri: null,
      error:
        source === 'camera'
          ? 'Izin kamera belum diberikan. Aktifkan di pengaturan emulator.'
          : 'Izin galeri belum diberikan. Aktifkan di pengaturan emulator.',
    }
  }

  const options: ImagePicker.ImagePickerOptions = {
    mediaTypes: ['images'],
    allowsEditing: true,
    aspect: [4, 3],
    quality: 0.7,
  }

  const result =
    source === 'camera'
      ? await ImagePicker.launchCameraAsync(options)
      : await ImagePicker.launchImageLibraryAsync(options)

  if (result.canceled || !result.assets[0]) {
    return { dataUri: null }
  }

  try {
    const rawUri = result.assets[0].uri
    let dataUri = await compressToDataUri(rawUri, 720, 0.5)

    if (dataUri && dataUri.length >= MAX_DATA_URI_LENGTH) {
      dataUri = await compressToDataUri(rawUri, 540, 0.36)
    }

    if (!dataUri) {
      return {
        dataUri: null,
        error: 'Gagal memproses gambar. Coba pilih foto lain.',
      }
    }

    if (dataUri.length >= MAX_DATA_URI_LENGTH) {
      return {
        dataUri: null,
        error: 'Ukuran foto masih terlalu besar. Pilih foto yang lebih ringan.',
      }
    }

    return { dataUri }
  } catch {
    return {
      dataUri: null,
      error: 'Terjadi kendala saat mengompres foto.',
    }
  }
}