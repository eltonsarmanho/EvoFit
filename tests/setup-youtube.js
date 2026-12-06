/* global jest */
// Global react-native-youtube-iframe mock (jest setupFile): the real component needs the native
// WebView. It renders a host View with testID "youtube-player" and forwards every prop (videoId,
// webViewProps, onReady, onError, ...) so tests can read and call them.
jest.mock('react-native-youtube-iframe', () => {
  const React = require('react');
  const { View } = require('react-native');
  function YoutubePlayer(props) {
    return React.createElement(View, { testID: 'youtube-player', ...props });
  }
  return { __esModule: true, default: YoutubePlayer };
});
