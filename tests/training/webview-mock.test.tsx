import { fireEvent, render, screen } from '@testing-library/react-native';
import WebView from 'react-native-webview';

// VID-02: the player is a WebView; jest cannot render the real one, so a global mock stands in.
describe('VID-02: global WebView mock', () => {
  it('renders a View with testID "webview" that exposes the props it received', async () => {
    const onShouldStartLoadWithRequest = jest.fn(() => true);
    const onError = jest.fn();
    const onHttpError = jest.fn();
    const source = { uri: 'https://www.youtube-nocookie.com/embed/abcdefghijk' };

    await render(
      <WebView
        source={source}
        originWhitelist={['https://*']}
        onShouldStartLoadWithRequest={onShouldStartLoadWithRequest}
        onError={onError}
        onHttpError={onHttpError}
      />,
    );

    const view = screen.getByTestId('webview');
    expect(view.props.source).toEqual(source);
    expect(view.props.originWhitelist).toEqual(['https://*']);
    expect(view.props.onShouldStartLoadWithRequest).toBe(onShouldStartLoadWithRequest);
    expect(view.props.onError).toBe(onError);
    expect(view.props.onHttpError).toBe(onHttpError);
  });

  it('lets a test call the received handlers', async () => {
    const onError = jest.fn();
    await render(<WebView source={{ uri: 'https://example.com' }} onError={onError} />);

    await fireEvent(screen.getByTestId('webview'), 'error', { nativeEvent: {} });

    expect(onError).toHaveBeenCalledTimes(1);
  });

  it('exposes the named export too', () => {
    // eslint-disable-next-line @typescript-eslint/no-require-imports
    expect(require('react-native-webview').WebView).toBe(WebView);
  });
});
