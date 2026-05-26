// Electron Forge configuration.
//
// Signing and notarization are opt-in via environment variables. This keeps the
// repository free of personal Developer IDs and lets forks build locally without
// having to edit configuration files.
//
//   APPLE_DEVELOPER_IDENTITY  e.g. "Developer ID Application: Your Name (TEAMID)"
//   APPLE_KEYCHAIN_PROFILE    e.g. "electron-notary" (a `notarytool` keychain profile)
//
// When unset, `npm run make` produces an unsigned build suitable for local use.

const packagerConfig = {
  icon: 'build/icon',
  arch: 'universal',
};

if (process.env.APPLE_DEVELOPER_IDENTITY) {
  packagerConfig.osxSign = {
    identity: process.env.APPLE_DEVELOPER_IDENTITY,
  };

  if (process.env.APPLE_KEYCHAIN_PROFILE) {
    packagerConfig.osxNotarize = {
      tool: 'notarytool',
      keychainProfile: process.env.APPLE_KEYCHAIN_PROFILE,
    };
  }
}

module.exports = {
  packagerConfig,
  makers: [
    {
      name: '@electron-forge/maker-zip',
      platforms: ['darwin'],
    },
    {
      name: '@electron-forge/maker-dmg',
      config: {
        background: 'build/dmg-background.png',
        format: 'ULFO',
      },
    },
  ],
};
