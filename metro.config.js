const { getDefaultConfig } = require('expo/metro-config');
const path = require('path');

const config = getDefaultConfig(__dirname);

// Web minification
// Default: keep Expo/Metro defaults (minified in production).
// Set EXPO_PUBLIC_DISABLE_WEB_MINIFY=1 for easier debugging of web bundles.
if (process.env.EXPO_PUBLIC_DISABLE_WEB_MINIFY === '1') {
  config.transformer = {
    ...config.transformer,
    minifierConfig: {
      compress: false,
      mangle: false,
    },
  };
}

// Add support for resolving modules
config.resolver = {
  ...config.resolver,
  nodeModulesPaths: [
    path.resolve(__dirname, 'node_modules'),
    path.resolve(__dirname),
  ],
  // Fix for react-native-svg module resolution
  sourceExts: [...(config.resolver.sourceExts || []), 'svg'],
  resolverMainFields: ['react-native', 'browser', 'main'],
  // Avoid bundler pulling a nested event-target-shim from react-native-webrtc.
  // This removes the "exports" subpath warning on web.
  extraNodeModules: {
    'event-target-shim': path.resolve(__dirname, 'node_modules/event-target-shim'),
  },
};

// Configure Metro for proxy deployment
config.server = {
  ...config.server,
  enhanceMiddleware: (middleware) => {
    return (req, res, next) => {
      // Check if we're being accessed through the proxy
      const proxyPath = req.headers['x-forwarded-prefix'];
      if (proxyPath) {
        // Inject base path into the HTML
        const originalSend = res.send;
        res.send = function(data) {
          if (typeof data === 'string' && data.includes('<head>')) {
            // Add base tag to make all relative URLs work
            data = data.replace(
              '<head>',
              `<head><base href="${proxyPath}/">`
            );
          }
          originalSend.call(this, data);
        };
      }
      return middleware(req, res, next);
    };
  },
};

module.exports = config;