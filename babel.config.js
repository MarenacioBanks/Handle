module.exports = function (api) {
  api.cache(true);
  return {
    presets: [
      [
        'babel-preset-expo',
        {
          // Force the legacy Hermes transform profile.  babel-preset-expo ≥ 57
          // defaults to 'hermes-stable' (hermes-v1) which assumes a modern
          // Hermes engine that natively supports class syntax and private class
          // fields.  The Hermes binary shipped with this project's RN 0.81
          // (hermesc 0.12.0) does NOT support those features, so we use
          // 'hermes-v0' which down-levels classes, private methods, and class
          // properties via Babel.
          unstable_transformProfile: 'hermes-v0',
        },
      ],
    ],
    overrides: [
      {
        // Include @fastshot/* packages for env var inlining
        // babel-preset-expo skips node_modules, so we need this override
        include: /node_modules\/@fastshot\/(ai|auth)/,
        plugins: [
          [
            'transform-inline-environment-variables',
            {
              include: [
                'EXPO_PUBLIC_PROJECT_ID',
                'EXPO_PUBLIC_NEWELL_API_URL',
                'EXPO_PUBLIC_AUTH_BROKER_URL',
              ],
            },
          ],
        ],
      },
    ],
  };
};
