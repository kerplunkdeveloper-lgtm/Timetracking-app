import { requireOptionalNativeModule } from 'expo';

/**
 * Loads native-backed Expo packages only when their native module exists in the
 * running binary (Expo Go, an older APK or a dev build may not include them).
 * We check with `requireOptionalNativeModule` first, which returns null instead
 * of throwing — so a missing module never reaches the JS package's own
 * `requireNativeModule` call and nothing is thrown or logged.
 */
type AppModule = typeof import('expo-application');
type UpdatesModule = typeof import('expo-updates');
type FileSystemModule = typeof import('expo-file-system');
type ImagePickerModule = typeof import('expo-image-picker');

function load<T>(nativeName: string, loader: () => T): T | null {
  try {
    if (!requireOptionalNativeModule(nativeName)) return null;
    return loader();
  } catch {
    return null;
  }
}

let app: AppModule | null | undefined;
let updates: UpdatesModule | null | undefined;
let fs: FileSystemModule | null | undefined;
let picker: ImagePickerModule | null | undefined;

export const getApplication = () =>
  app === undefined ? (app = load('ExpoApplication', () => require('expo-application') as AppModule)) : app;
export const getUpdates = () =>
  updates === undefined ? (updates = load('ExpoUpdates', () => require('expo-updates') as UpdatesModule)) : updates;
export const getFileSystem = () =>
  fs === undefined ? (fs = load('FileSystem', () => require('expo-file-system') as FileSystemModule)) : fs;
export const getImagePicker = () =>
  picker === undefined ? (picker = load('ExponentImagePicker', () => require('expo-image-picker') as ImagePickerModule)) : picker;

type SharingModule = typeof import('expo-sharing');
type DocPickerModule = typeof import('expo-document-picker');
type PrintModule = typeof import('expo-print');

let sharing: SharingModule | null | undefined;
let docPicker: DocPickerModule | null | undefined;
let print: PrintModule | null | undefined;

export const getSharing = () =>
  sharing === undefined ? (sharing = load('ExpoSharing', () => require('expo-sharing') as SharingModule)) : sharing;
export const getDocumentPicker = () =>
  docPicker === undefined ? (docPicker = load('ExpoDocumentPicker', () => require('expo-document-picker') as DocPickerModule)) : docPicker;
export const getPrint = () =>
  print === undefined ? (print = load('ExpoPrint', () => require('expo-print') as PrintModule)) : print;
