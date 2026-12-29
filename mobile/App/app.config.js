/* global __dirname */
// Builds on app.json. Push notifications need two things that only the owner of the Expo and
// Firebase projects can create, so each is added when it is present and the app still builds
// without them (notifications then stay off and the Notifications screen says why):
// - the Expo project id, from extra.eas.projectId in app.json or EXPO_PUBLIC_EAS_PROJECT_ID;
// - Firebase's google-services.json for Android, from ./google-services.json or the path in
//   GOOGLE_SERVICES_JSON (an EAS file environment variable). The file is not committed.
const fs = require('fs');
const path = require('path');

module.exports = ({ config }) => {
  const android = { ...config.android };
  const googleServices = process.env.GOOGLE_SERVICES_JSON || './google-services.json';
  if (fs.existsSync(path.resolve(__dirname, googleServices))) {
    android.googleServicesFile = googleServices;
  }

  const extra = { ...config.extra };
  const projectId = process.env.EXPO_PUBLIC_EAS_PROJECT_ID || extra.eas?.projectId;
  if (projectId) extra.eas = { ...extra.eas, projectId };

  return { ...config, android, extra };
};
