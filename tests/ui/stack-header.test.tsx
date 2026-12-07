import { Stack, router } from 'expo-router';
import { act, fireEvent, renderRouter, screen } from 'expo-router/testing-library';
import { Platform, Text } from 'react-native';
import * as ReactNative from 'react-native';

import { StackHeader } from '@/components/navigation/stack-header';
import { palette } from '@/theme/tokens';

import { nativeScreens, shownHeaders, shownTitles } from '../support/stack-header';

jest.mock('lucide-react-native', () => jest.requireActual('../support/named-icons').namedIcons());

function Child() {
  return (
    <>
      <StackHeader title="Detalhe" parent="/" />
      <Text>detalhe</Text>
    </>
  );
}

async function open(initialUrl: string) {
  return renderRouter(
    {
      _layout: () => (
        <Stack screenOptions={{ headerShown: false }}>
          <Stack.Screen name="index" />
          <Stack.Screen name="child" />
        </Stack>
      ),
      index: () => <Text>raiz</Text>,
      child: Child,
    },
    { initialUrl },
  );
}

afterEach(() => jest.restoreAllMocks());

describe('NAV-06/NAV-07..09: opened without a previous screen', () => {
  it('shows the bar with the title and a "Voltar" button that replaces the route with the parent', async () => {
    await open('/child');
    await screen.findByText('detalhe');

    expect(shownTitles()).toEqual(['Detalhe']);
    const replace = jest.spyOn(router, 'replace');
    const back = jest.spyOn(router, 'back');
    await fireEvent.press(screen.getByRole('button', { name: 'Voltar' }));

    expect(replace).toHaveBeenCalledWith('/');
    expect(back).not.toHaveBeenCalled();
    expect(screen).toHavePathname('/');
  });

  it('NAV-10: on iOS the button has the chevron and the text "Voltar", with a 44pt target', async () => {
    await open('/child');
    const button = await screen.findByRole('button', { name: 'Voltar' });

    expect(Platform.OS).toBe('ios');
    expect(screen.getByText('Voltar')).toBeTruthy();
    expect(screen.getByTestId('icon-ChevronLeft')).toBeTruthy();
    expect(screen.queryByTestId('icon-ArrowLeft')).toBeNull();
    expect(button).toHaveStyle({ minWidth: 44, minHeight: 44 });
  });

  it('NAV-10: on Android the button is the arrow alone, with a 44pt target', async () => {
    jest.replaceProperty(Platform, 'OS', 'android');
    await open('/child');
    const button = await screen.findByRole('button', { name: 'Voltar' });

    expect(screen.queryByText('Voltar')).toBeNull();
    expect(screen.getByTestId('icon-ArrowLeft')).toBeTruthy();
    expect(screen.queryByTestId('icon-ChevronLeft')).toBeNull();
    expect(button).toHaveStyle({ minWidth: 44, minHeight: 44 });
  });
});

describe('NAV-05: pushed over a previous screen', () => {
  it('leaves the native back: no button of its own on the left', async () => {
    await open('/');
    await screen.findByText('raiz');
    await act(async () => router.push('/child' as never));
    await screen.findByText('detalhe');

    expect(shownTitles()).toEqual(['Detalhe']);
    expect(shownHeaders()[0].hideBackButton).toBe(false);
    expect(screen.queryByRole('button', { name: 'Voltar' })).toBeNull();
  });
});

describe('NAV-20: theme tokens', () => {
  it.each(['light', 'dark'] as const)('%s: surface background, primary tint and text title', async (scheme) => {
    jest.spyOn(ReactNative, 'useColorScheme').mockReturnValue(scheme);
    await open('/child');
    await screen.findByText('detalhe');
    const [header] = shownHeaders();

    expect(header.backgroundColor).toBe(palette[scheme].surface);
    expect(header.color).toBe(palette[scheme].primary);
    expect(header.titleColor).toBe(palette[scheme].text);
  });
});

describe('NAV-21: back gesture', () => {
  it('keeps the edge gesture and turns off the full-screen one', async () => {
    await open('/child');
    await screen.findByText('detalhe');
    const child = nativeScreens().find((props) => String(props.screenId).startsWith('child'));

    expect(child?.gestureEnabled).not.toBe(false);
    expect(child?.fullScreenSwipeEnabled).toBe('false');
  });
});
