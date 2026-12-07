const { checkApiUrl } = require('./config/check-api-url');

/** The settings stay in `app.json`: this only refuses a build that would not be safe to install. */
module.exports = ({ config }) => {
  checkApiUrl(process.env);
  return config;
};
