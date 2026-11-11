export type GooglePickerConfig = {
  oauthToken: string;
  developerKey: string;
  appId: string;
};

type GooglePickerDoc = {
  id?: string;
};

type GooglePickerResponse = {
  action: string;
  docs?: GooglePickerDoc[];
};

type DocsViewInstance = {
  setMimeTypes: (mimeTypes: string) => DocsViewInstance;
  setIncludeFolders: (include: boolean) => DocsViewInstance;
  setSelectFolderEnabled: (allow: boolean) => DocsViewInstance;
};

type PickerBuilderInstance = {
  addView: (view: DocsViewInstance) => PickerBuilderInstance;
  setOAuthToken: (token: string) => PickerBuilderInstance;
  setDeveloperKey: (key: string) => PickerBuilderInstance;
  setAppId: (appId: string) => PickerBuilderInstance;
  setOrigin: (origin: string) => PickerBuilderInstance;
  setTitle: (title: string) => PickerBuilderInstance;
  setCallback: (callback: (data: GooglePickerResponse) => void) => PickerBuilderInstance;
  build: () => { setVisible: (visible: boolean) => void };
};

type GooglePickerNamespace = {
  Action: { PICKED: string; CANCEL: string };
  ViewId: { DOCS_IMAGES: string };
  DocsView: new (viewId: string) => DocsViewInstance;
  PickerBuilder: new () => PickerBuilderInstance;
};

type PickerWindow = Window & {
  gapi?: {
    load: (
      apiName: string,
      options: { callback: () => void; onerror?: () => void; timeout?: number; ontimeout?: () => void },
    ) => void;
  };
  google?: {
    picker?: GooglePickerNamespace;
  };
};

let pickerSdkPromise: Promise<GooglePickerNamespace> | null = null;

function loadGooglePickerSdk(): Promise<GooglePickerNamespace> {
  const win = window as PickerWindow;
  if (win.google?.picker) {
    return Promise.resolve(win.google.picker);
  }
  if (pickerSdkPromise) {
    return pickerSdkPromise;
  }

  pickerSdkPromise = new Promise<GooglePickerNamespace>((resolve, reject) => {
    const finishLoad = () => {
      if (!win.gapi) {
        pickerSdkPromise = null;
        reject(new Error('Google Picker failed to initialize.'));
        return;
      }
      win.gapi.load('picker', {
        callback: () => {
          if (win.google?.picker) {
            resolve(win.google.picker);
          } else {
            pickerSdkPromise = null;
            reject(new Error('Google Picker library is unavailable.'));
          }
        },
        onerror: () => {
          pickerSdkPromise = null;
          reject(new Error('Could not load Google Picker.'));
        },
        timeout: 15000,
        ontimeout: () => {
          pickerSdkPromise = null;
          reject(new Error('Google Picker timed out while loading.'));
        },
      });
    };

    const existing = document.querySelector<HTMLScriptElement>(
      'script[src="https://apis.google.com/js/api.js"]',
    );
    if (existing) {
      if (win.gapi) {
        finishLoad();
      } else {
        existing.addEventListener('load', finishLoad, { once: true });
        existing.addEventListener(
          'error',
          () => {
            pickerSdkPromise = null;
            reject(new Error('Could not load Google API script.'));
          },
          { once: true },
        );
      }
      return;
    }

    const script = document.createElement('script');
    script.src = 'https://apis.google.com/js/api.js';
    script.async = true;
    script.defer = true;
    script.onload = finishLoad;
    script.onerror = () => {
      pickerSdkPromise = null;
      reject(new Error('Could not load Google API script.'));
    };
    document.head.appendChild(script);
  });

  return pickerSdkPromise;
}

/**
 * Opens Google's official Drive Picker dialog filtered to supported photo
 * formats and resolves with the selected Drive file ID or null if cancelled.
 */
export async function openGoogleDrivePicker(
  config: GooglePickerConfig,
): Promise<string | null> {
  const picker = await loadGooglePickerSdk();
  return new Promise<string | null>((resolve, reject) => {
    try {
      const view = new picker.DocsView(picker.ViewId.DOCS_IMAGES)
        .setMimeTypes('image/jpeg,image/png,image/webp,image/gif')
        .setIncludeFolders(true)
        .setSelectFolderEnabled(false);

      const dialog = new picker.PickerBuilder()
        .addView(view)
        .setOAuthToken(config.oauthToken)
        .setDeveloperKey(config.developerKey)
        .setAppId(config.appId)
        .setOrigin(`${window.location.protocol}//${window.location.host}`)
        .setTitle('Choose a photo from Google Drive')
        .setCallback((data: GooglePickerResponse) => {
          if (data.action === picker.Action.PICKED) {
            resolve(data.docs?.[0]?.id || null);
          } else if (data.action === picker.Action.CANCEL) {
            resolve(null);
          }
        })
        .build();

      dialog.setVisible(true);
    } catch (error) {
      reject(
        error instanceof Error
          ? error
          : new Error('Could not open Google Drive Picker.'),
      );
    }
  });
}
