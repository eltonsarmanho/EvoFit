/* global jest */
// Global react-native-webview mock (jest setupFile): the real component needs the native side.
// It renders a host View with testID "webview" and forwards every prop (source, originWhitelist,
// onShouldStartLoadWithRequest, onError, onHttpError, ...) so tests can read and call them.
jest.mock('react-native-webview', () => {
  const React = require('react');
  const { View } = require('react-native');
  function WebView(props) {
    return React.createElement(View, { testID: 'webview', ...props });
  }
  return { __esModule: true, default: WebView, WebView };
});
