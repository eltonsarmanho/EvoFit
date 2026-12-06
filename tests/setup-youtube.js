/* global jest */
// Global react-native-youtube-bridge mock (jest setupFile): the real package needs the native WebView.
// `useYouTubePlayer` returns a fake player (videoId, config, emit, destroy) that is destroyed on unmount
// like the real hook does; `useYouTubeEvent` subscribes a callback; `YoutubeView` renders a host View with
// testID "youtube-player" and forwards every prop plus `videoId` so tests can read them and call
// `props.player.emit('error', { code })`.
jest.mock('react-native-youtube-bridge', () => {
  const React = require('react');
  const { View } = require('react-native');

  function useYouTubePlayer(source, config) {
    const ref = React.useRef(null);
    if (!ref.current) {
      const listeners = new Map();
      ref.current = {
        videoId: source,
        config,
        destroy: jest.fn(),
        getVideoId: () => source,
        subscribe(type, callback) {
          listeners.set(type, [...(listeners.get(type) ?? []), callback]);
          return () => listeners.set(type, (listeners.get(type) ?? []).filter((item) => item !== callback));
        },
        emit(type, data) {
          (listeners.get(type) ?? []).forEach((callback) => callback(data));
        },
      };
    }
    React.useEffect(() => () => ref.current.destroy(), []);
    return ref.current;
  }

  function useYouTubeEvent(player, type, callback) {
    const latest = React.useRef(callback);
    latest.current = callback;
    React.useEffect(() => player.subscribe(type, (data) => latest.current(data)), [player, type]);
  }

  function YoutubeView(props) {
    return React.createElement(View, { testID: 'youtube-player', ...props, videoId: props.player.videoId });
  }

  const PlayerState = { UNSTARTED: -1, ENDED: 0, PLAYING: 1, PAUSED: 2, BUFFERING: 3, CUED: 5 };
  return { __esModule: true, YoutubeView, useYouTubePlayer, useYouTubeEvent, PlayerState };
});
