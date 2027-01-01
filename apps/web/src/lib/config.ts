const configuredDownloadUrl = (import.meta.env.VITE_APP_DOWNLOAD_URL as string | undefined)?.trim()

export const APP_DOWNLOAD_URL =
  configuredDownloadUrl ||
  'https://expo.dev/accounts/inezayvesdelvo/projects/bz-virtual-lab/builds/8b46494d-9a52-4661-872a-c915e322a278'
