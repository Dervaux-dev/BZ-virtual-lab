const configuredDownloadUrl = (import.meta.env.VITE_APP_DOWNLOAD_URL as string | undefined)?.trim()

export const APP_DOWNLOAD_URL =
  configuredDownloadUrl ||
  'https://expo.dev/accounts/inezayvesdelvo/projects/bz-virtual-lab/builds/44294af6-3d5c-4805-9f1e-7a460643417c'
